//! Shared scalars & page type.

use async_graphql::*;

/// Saleor `Permission.code` is the `PermissionEnum` NAME
/// (`format_permissions_for_display` does
/// `PermissionEnum.get(f"{app_label}.{codename}")`), NOT the raw DB codename.
/// Map extracted verbatim from
/// `saleor-core/saleor/permission/enums.py`; unknown codenames fall back to
/// uppercased codename (Saleor's naming convention). The Dashboard gates every
/// sidebar section on these values (`MANAGE_PRODUCTS`, ...), so lowercase
/// codes hide the whole menu.
pub fn permission_enum_code(codename: &str) -> String {
    match codename {
        "handle_checkouts" => "HANDLE_CHECKOUTS",
        "handle_payments" => "HANDLE_PAYMENTS",
        "handle_taxes" => "HANDLE_TAXES",
        "impersonate_user" => "IMPERSONATE_USER",
        "manage_apps" => "MANAGE_APPS",
        "manage_channels" => "MANAGE_CHANNELS",
        "manage_checkouts" => "MANAGE_CHECKOUTS",
        "manage_customer_types_and_attributes" => "MANAGE_CUSTOMER_TYPES_AND_ATTRIBUTES",
        "manage_discounts" => "MANAGE_DISCOUNTS",
        "manage_gift_card" => "MANAGE_GIFT_CARD",
        "manage_menus" => "MANAGE_MENUS",
        "manage_observability" => "MANAGE_OBSERVABILITY",
        "manage_orders" => "MANAGE_ORDERS",
        "manage_orders_import" => "MANAGE_ORDERS_IMPORT",
        "manage_pages" => "MANAGE_PAGES",
        "manage_page_types_and_attributes" => "MANAGE_PAGE_TYPES_AND_ATTRIBUTES",
        "manage_plugins" => "MANAGE_PLUGINS",
        "manage_products" => "MANAGE_PRODUCTS",
        "manage_product_types_and_attributes" => "MANAGE_PRODUCT_TYPES_AND_ATTRIBUTES",
        "manage_settings" => "MANAGE_SETTINGS",
        "manage_shipping" => "MANAGE_SHIPPING",
        "manage_staff" => "MANAGE_STAFF",
        "manage_taxes" => "MANAGE_TAXES",
        "manage_translations" => "MANAGE_TRANSLATIONS",
        "manage_users" => "MANAGE_USERS",
        other => return other.to_uppercase(),
    }
    .to_string()
}

/// Convert a `PermissionEnum` variant to its canonical DB permission codename
/// (e.g. `PermissionEnum::MANAGEORDERS` -> `"manage_orders"`).
pub fn permission_enum_codename(p: crate::gen::PermissionEnum) -> &'static str {
    use crate::gen::PermissionEnum::*;
    match p {
        MANAGEUSERS => "manage_users",
        MANAGESTAFF => "manage_staff",
        IMPERSONATEUSER => "impersonate_user",
        MANAGEAPPS => "manage_apps",
        MANAGEOBSERVABILITY => "manage_observability",
        MANAGECHECKOUTS => "manage_checkouts",
        HANDLECHECKOUTS => "handle_checkouts",
        HANDLETAXES => "handle_taxes",
        MANAGETAXES => "manage_taxes",
        MANAGECHANNELS => "manage_channels",
        MANAGECUSTOMERTYPESANDATTRIBUTES => "manage_customer_types_and_attributes",
        MANAGEDISCOUNTS => "manage_discounts",
        MANAGEGIFTCARD => "manage_gift_card",
        MANAGEMENUS => "manage_menus",
        MANAGEORDERS => "manage_orders",
        MANAGEORDERSIMPORT => "manage_orders_import",
        MANAGEPAGES => "manage_pages",
        MANAGEPAGETYPESANDATTRIBUTES => "manage_page_types_and_attributes",
        HANDLEPAYMENTS => "handle_payments",
        MANAGEPLUGINS => "manage_plugins",
        MANAGEPRODUCTS => "manage_products",
        MANAGEPRODUCTTYPESANDATTRIBUTES => "manage_product_types_and_attributes",
        MANAGESHIPPING => "manage_shipping",
        MANAGESETTINGS => "manage_settings",
        MANAGETRANSLATIONS => "manage_translations",
    }
}

#[derive(SimpleObject, Clone)]
pub struct PageInfo {
    #[graphql(name = "hasNextPage")]
    pub has_next_page: bool,
    #[graphql(name = "hasPreviousPage")]
    pub has_previous_page: bool,
    #[graphql(name = "startCursor")]
    pub start_cursor: Option<String>,
    #[graphql(name = "endCursor")]
    pub end_cursor: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CountryDisplay")]
pub struct GqlCountryDisplay { pub code: String, pub country: String }

#[derive(SimpleObject, Clone)]
#[graphql(name = "StockSettings")]
pub struct GqlStockSettings {
    #[graphql(name = "allocationStrategy")]
    pub allocation_strategy: String,
}

#[derive(SimpleObject, Clone)]
pub struct Money {
    pub amount: f64,
    pub currency: String,
    #[graphql(name = "fractionDigits")]
    pub fraction_digits: Option<i32>,
}

impl From<saleor_rustify_core::money::Money> for Money {
    fn from(m: saleor_rustify_core::money::Money) -> Self {
        Self { amount: m.amount.to_string().parse::<f64>().unwrap_or(0.0), currency: m.currency, fraction_digits: None }
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "MetadataItem")]
pub struct MetadataItem { pub key: String, pub value: String }

#[derive(InputObject, Clone, Debug)]
pub struct MetadataInput {
    pub key: String,
    pub value: String,
}

/// `metadata` JSON (`JsonBinary` dict) → `[MetadataItem]`. Saleor stores
/// metadata as a JSON object; empty/missing → `[]`.
pub fn json_to_metadata_items(v: &serde_json::Value) -> Vec<MetadataItem> {
    v.as_object().map(|m| m.iter().map(|(k, val)| MetadataItem {
        key: k.clone(),
        value: val.as_str().map(|s| s.to_string()).unwrap_or_else(|| val.to_string()),
    }).collect()).unwrap_or_default()
}

/// Transliterate unicode to ASCII using the system Python `text_unidecode`
/// (Saleor uses the same library). Falls back to the input on failure.
pub fn unidecode(s: &str) -> String {
    use std::io::Write;
    use std::process::{Command, Stdio};
    let mut child = match Command::new("python3")
        .args(["-c", "import sys; from text_unidecode import unidecode; sys.stdout.write(unidecode(sys.stdin.read()))"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
    {
        Ok(c) => c,
        Err(_) => return s.to_string(),
    };
    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(s.as_bytes());
    }
    match child.wait_with_output() {
        Ok(out) if out.status.success() => String::from_utf8_lossy(&out.stdout).to_string(),
        _ => s.to_string(),
    }
}

/// Saleor-style slugify (unidecode + Django slugify).
pub fn slugify(s: &str) -> String {
    let s = unidecode(s).to_lowercase();
    let mut filtered = String::new();
    for c in s.chars() {
        if c.is_alphanumeric() || c == '_' || c == '-' || c.is_whitespace() {
            filtered.push(c);
        }
    }
    let mut out = String::new();
    let mut prev_dash = false;
    for c in filtered.chars() {
        if c == '-' || c.is_whitespace() {
            if !prev_dash {
                out.push('-');
            }
            prev_dash = true;
        } else {
            out.push(c);
            prev_dash = false;
        }
    }
    let out = out.trim_matches(|c| c == '-' || c == '_').to_string();
    if out.is_empty() { "x".to_string() } else { out }
}

/// Merge `[{key, value}]` inputs into a metadata JSON object (upsert by key).
pub fn merge_metadata(base: &serde_json::Value, inputs: &[MetadataInput]) -> serde_json::Value {
    let mut map = base.as_object().cloned().unwrap_or_default();
    for i in inputs {
        map.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
    }
    serde_json::Value::Object(map)
}

#[derive(SimpleObject, Clone)]
pub struct GqlError {
    pub field: Option<String>,
    pub message: String,
    pub code: String,
}

pub fn to_gql_errors(err: String) -> Vec<GqlError> {
    vec![GqlError { field: None, message: err, code: "UNKNOWN".into() }]
}

pub fn encode_cursor(i: usize) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD.encode(format!("cursor:{i}"))
}
/// Public media URL. Browsers resolve relative URLs against the DASHBOARD
/// origin (:80), not the API (:8000) — so the default is absolute.
/// Base comes from `crate::storage::public_base()`: S3 custom domain when
/// object storage is on, else `SALEOR_MEDIA_URL`, else localhost.
pub fn media_url(path: &str) -> String {
    if path.starts_with("http://") || path.starts_with("https://") {
        return path.to_string();
    }
    let base = crate::storage::public_base();
    format!("{}/{}", base.trim_end_matches('/'), encode_url_path(path))
}

/// Percent-encode the characters that would change the meaning of a URL path
/// (`#` fragment, `?` query, `%` escape) and leave everything else, including
/// `/` and non-ASCII, as it is. Keys stored before sanitisation still resolve.
fn encode_url_path(path: &str) -> String {
    let mut out = String::with_capacity(path.len());
    for c in path.chars() {
        match c {
            '#' | '?' | '%' | '"' | '<' | '>' | '\\' | '|' | '{' | '}' | '^' | '[' | ']'
            | '`' | ' ' => out.push_str(&format!("%{:02X}", c as u32)),
            _ => out.push(c),
        }
    }
    out
}

pub fn decode_cursor(s: &str) -> Option<usize> {
    use base64::Engine;
    let b = base64::engine::general_purpose::STANDARD.decode(s).ok()?;
    let t = String::from_utf8(b).ok()?;
    t.strip_prefix("cursor:")?.parse().ok()
}

/// Saleor global ID: base64(`Type:pk`), e.g. `UHJvZHVjdDoyOA==`.
/// We mint these on every object id so dashboard round-trips carry their
/// type (required for `updateMetadata` and all ID-taking writes).
pub fn gid(typename: &str, pk: impl std::fmt::Display) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD.encode(format!("{typename}:{pk}"))
}

/// Split a global ID into `(Type, raw_pk)`; plain ints/UUIDs return None.
pub fn split_gid(s: &str) -> Option<(String, String)> {
    use base64::Engine;
    let b = base64::engine::general_purpose::STANDARD.decode(s.trim()).ok()?;
    let t = String::from_utf8(b).ok()?;
    let (ty, pk) = t.split_once(':')?;
    if ty.is_empty() || pk.is_empty() || ty.contains(|c: char| !c.is_alphanumeric()) {
        return None;
    }
    Some((ty.to_string(), pk.to_string()))
}

/// Lenient ID split: global IDs, legacy raw `Type:pk` mintings (Shop:1,
/// Channel:5 — predating the global-ID migration), but never bare ints
/// (typeless ids would risk writing the wrong table).
pub fn split_gid_or_raw(s: &str) -> Option<(String, String)> {
    if let Some(t) = split_gid(s) {
        return Some(t);
    }
    let s = s.trim();
    let (ty, pk) = s.split_once(':')?;
    if ty.is_empty() || pk.is_empty() || ty.contains(|c: char| !c.is_alphanumeric()) {
        return None;
    }
    Some((ty.to_string(), pk.to_string()))
}

/// Undo one layer of accidental double-encoding (`base64("User:<global>")`,
/// seen live from dashboard round-trips of old-cached ids). Returns the
/// inner `(Type, pk)` when the raw part itself decodes to one.
pub fn unsplit_double(raw: &str) -> Option<(String, String)> {
    split_gid(raw)
}

/// Django `PermissionDenied` GraphQL error shape:
/// message `To access this path, you need one of the following permissions: ...`
/// and `extensions.exception.code = "PermissionDenied"`.
pub fn permission_denied(codenames: &[&str]) -> Error {
    let message = if codenames.is_empty() {
        "You do not have permission to perform this action".to_string()
    } else {
        let names: Vec<String> = codenames
            .iter()
            .map(|c| permission_enum_code(c))
            .collect();
        format!(
            "To access this path, you need one of the following permissions: {}",
            names.join(", ")
        )
    };
    use async_graphql::{ErrorExtensions, Name, Value};
    (&message).extend_with(|_, ext| {
        let mut exc = async_graphql::indexmap::IndexMap::<Name, Value>::new();
        exc.insert(
            Name::new("code"),
            Value::String("PermissionDenied".to_string()),
        );
        ext.set("exception", Value::Object(exc));
    })
}

/// Django `PermissionDenied` with a custom message and the
/// `extensions.exception.code = "PermissionDenied"` shape.
pub fn permission_denied_msg(message: &str) -> Error {
    use async_graphql::{ErrorExtensions, Name, Value};
    Error::new(message).extend_with(|_, ext| {
        let mut exc = async_graphql::indexmap::IndexMap::<Name, Value>::new();
        exc.insert(Name::new("code"), Value::String("PermissionDenied".to_string()));
        ext.set("exception", Value::Object(exc));
    })
}

/// Django `GraphQLError` GraphQL error shape:
/// message and `extensions.exception.code = "GraphQLError"`.
pub fn graphql_error(message: &str) -> Error {
    use async_graphql::{ErrorExtensions, Name, Value};
    message.extend_with(|_, ext| {
        let mut exc = async_graphql::indexmap::IndexMap::<Name, Value>::new();
        exc.insert(Name::new("code"), Value::String("GraphQLError".to_string()));
        ext.set("exception", Value::Object(exc));
    })
}

/// Parse a UUID-typed ID: plain UUID or global (`T3JkZXI6...`).
pub fn parse_uuid_gid(s: &str) -> Option<uuid::Uuid> {
    let s = s.trim();
    if let Ok(u) = s.parse::<uuid::Uuid>() {
        return Some(u);
    }
    let (_, pk) = split_gid(s)?;
    pk.parse::<uuid::Uuid>().ok()
}
