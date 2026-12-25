//! `rustygod-db`: persistence layer over the **real Saleor PostgreSQL schema**.
//!
//! Entities are generated 1:1 from the live Django-managed database
//! (`sea-orm-cli generate entity`), so Django and Rust can share one database
//! under the Expand-Contract pattern: same tables, same constraints, zero data migration.

pub mod account_writes;
pub mod apps;
pub mod attribute_writes;
pub mod auth;
pub mod cancel;
pub mod catalog;
pub mod catalog_writes;
pub mod channels;
pub mod checkout_store;
pub mod commerce;
pub mod content_writes;
pub mod exports;
pub mod ship_tax_writes;
pub mod complete;
pub mod customer_types;
pub mod drafts;
pub mod embeddings;
pub mod entities;
pub mod fulfillment;
pub mod giftcards;
pub mod granted_refunds;
pub mod groups;
pub mod hot_cache;
pub mod invoices;
pub mod order_promotions;
pub mod order_import;
pub mod order_ops;
pub mod order_store;
pub mod payments;
pub mod plugin_store;
pub mod taxes;
pub mod warehouses;
pub mod promotions;
pub mod promo_recalc;
pub mod hygiene;
pub mod lifecycle;
pub mod order_expiry;
pub mod funds_release;
pub mod promo_writes;
pub mod reconcile;
pub mod relations;
pub mod webhooks;
pub mod marketplace;
pub mod crm;

use sea_orm::{ConnectOptions, Database, DatabaseConnection};

/// Structured promo-code rejection (Saleor `PromoCodeRejectionReason`).
#[derive(Debug, Clone)]
pub struct PromoRejection {
    pub reason: &'static str,
    pub min_spent_amount: Option<rust_decimal::Decimal>,
    pub min_spent_currency: Option<String>,
    pub min_checkout_items_quantity: Option<i32>,
}

/// Error carrying the GraphQL error code + rejection details for a promo code.
#[derive(Debug, Clone)]
pub struct PromoRejected {
    pub code: &'static str,
    pub message: String,
    pub rejection: PromoRejection,
}

impl std::fmt::Display for PromoRejected {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "{}: {} ({})",
            self.code, self.message, self.rejection.reason
        )
    }
}

#[derive(Debug, thiserror::Error)]
pub enum DbError {
    #[error("promo rejected: {0}")]
    PromoRejected(PromoRejected),
    #[error("database error: {0}")]
    SeaOrm(#[from] sea_orm::DbErr),
    #[error("checkout {0} not found")]
    CheckoutNotFound(String),
    #[error("gift card {0} not found")]
    GiftCardNotFound(String),
    #[error("gift card not applicable: {0}")]
    GiftCardNotApplicable(String),
    #[error("gift card conflict: {0}")]
    GiftCardConflict(String),
    #[error("draft order error: {0}")]
    Draft(String),
    #[error("invoice error: {0}")]
    Invoice(String),
    #[error("app error: {0}")]
    App(String),
    #[error("plugin store error: {0}")]
    PluginStore(String),
    #[error("warehouse error: {0}")]
    Warehouse(String),
    #[error("channel error: {0}")]
    Channel(String),
    #[error("group error: {0}")]
    Group(String),
    #[error("complete error: {0}")]
    Complete(String),
    #[error("cancel error: {0}")]
    Cancel(String),
    #[error("order error: {0}")]
    Order(String),
    #[error("catalog error: {0}")]
    Catalog(String),
    #[error("granted refund error: {0}")]
    GrantedRefund(String),
    #[error("lock poisoned: {0}")]
    Lock(String),
}

impl From<sea_orm::TransactionError<sea_orm::DbErr>> for DbError {
    fn from(e: sea_orm::TransactionError<sea_orm::DbErr>) -> Self {
        match e {
            sea_orm::TransactionError::Connection(e)
            | sea_orm::TransactionError::Transaction(e) => Self::SeaOrm(e),
        }
    }
}

pub type Result<T> = std::result::Result<T, DbError>;

/// Connect to the Saleor PostgreSQL. Defaults to the local dev database
/// (Saleor `populatedb` data). The Rust server and Django read the same rows.
pub async fn connect(database_url: &str) -> Result<DatabaseConnection> {
    let mut opt = ConnectOptions::new(database_url);
    let max_conns: u32 = std::env::var("RUSTIFY_DB_MAX_CONNS")
        .ok()
        .and_then(|v| v.parse().ok())
        .filter(|&v| v > 0)
        .unwrap_or(64);
    let min_conns: u32 = std::env::var("RUSTIFY_DB_MIN_CONNS")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8)
        .min(max_conns);
    let acquire_secs: u64 = std::env::var("RUSTIFY_DB_ACQUIRE_TIMEOUT_SECS")
        .ok()
        .and_then(|v| v.parse().ok())
        .filter(|&v| v > 0)
        .unwrap_or(30);
    opt.max_connections(max_conns)
        .min_connections(min_conns)
        .acquire_timeout(std::time::Duration::from_secs(acquire_secs))
        .idle_timeout(std::time::Duration::from_secs(300))
        .max_lifetime(std::time::Duration::from_secs(1800))
        .sqlx_logging(false);
    Ok(Database::connect(opt).await?)
}

/// Percent-encode a URL component. Only RFC 3986 unreserved characters are
/// passed through, so credentials containing reserved characters (`#`, `@`,
/// `/`, `:`, `%`, `?`, …) produce a parseable connection URL.
fn percent_encode_component(value: &str) -> String {
    const HEX: &[u8; 16] = b"0123456789ABCDEF";
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => {
                out.push(byte as char);
            }
            _ => {
                out.push('%');
                out.push(HEX[(byte >> 4) as usize] as char);
                out.push(HEX[(byte & 0x0f) as usize] as char);
            }
        }
    }
    out
}

/// Build the connection URL from individual `POSTGRES_*` variables, encoding
/// each component. Returns `None` when `POSTGRES_USER` or `POSTGRES_PASSWORD`
/// is missing or blank.
///
/// # Panics
/// Panics if `POSTGRES_PORT` is non-blank and not a valid `u16`, or if
/// `POSTGRES_DB` is `"."` or `".."`.
fn database_url_from_parts() -> Option<String> {
    let non_blank = |key: &str| {
        std::env::var(key)
            .ok()
            .filter(|v| !v.trim().is_empty())
    };
    let user = non_blank("POSTGRES_USER")?;
    let password = non_blank("POSTGRES_PASSWORD")?;
    let host = non_blank("POSTGRES_HOST").unwrap_or_else(|| "db".to_string());
    // Bare IPv6 literals (e.g. ::1) must be bracketed in a URL authority.
    // DNS names, IPv4 addresses and already-bracketed literals stay unchanged.
    let host = if host.contains(':') && !(host.starts_with('[') && host.ends_with(']')) {
        format!("[{host}]")
    } else {
        host
    };
    let port: u16 = non_blank("POSTGRES_PORT")
        .map(|v| {
            v.trim()
                .parse::<u16>()
                .expect("POSTGRES_PORT must be a valid TCP port (0..=65535)")
        })
        .unwrap_or(5432);
    let database = non_blank("POSTGRES_DB").unwrap_or_else(|| "saleor".to_string());
    if database == "." || database == ".." {
        panic!("POSTGRES_DB must not be a URL dot segment ('.' or '..')");
    }

    Some(format!(
        "postgres://{}:{}@{}:{}/{}",
        percent_encode_component(&user),
        percent_encode_component(&password),
        host,
        port,
        percent_encode_component(&database),
    ))
}

/// Resolve the Saleor PostgreSQL connection URL from environment overrides or
/// `POSTGRES_*` variables, falling back to the local dev default.
///
/// # Panics
/// Propagates panics from [`database_url_from_parts`] when `POSTGRES_PORT` is
/// invalid or `POSTGRES_DB` is `"."` or `".."`.
pub fn database_url() -> String {
    // Ignore blank/whitespace-only overrides so an empty DATABASE_URL cannot
    // mask a valid POSTGRES_* set (or the derived URL).
    let non_blank = |key: &str| {
        std::env::var(key)
            .ok()
            .filter(|v| !v.trim().is_empty())
    };
    non_blank("RUSTIFY_DATABASE_URL")
        .or_else(|| non_blank("DATABASE_URL"))
        .or_else(|| non_blank("SALEOR_DATABASE_URL"))
        .or_else(database_url_from_parts)
        .unwrap_or_else(|| "postgres://saleor:saleor@localhost:5434/saleor".to_string())
}
