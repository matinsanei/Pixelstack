//! Optional in-process L1 hot cache for rarely-changing commerce metadata.
//!
//! Disabled by default (`RUSTIFY_CACHE_TTL_MS=0`) so strict real-time parity
//! tests always see fresh Postgres commits immediately.
//! In production / high-concurrency benchmarks set e.g. `RUSTIFY_CACHE_TTL_MS=5000`
//! to serve channels, active-promotion flags, and channel shipping listings from
//! RAM in sub-microsecond time — keeping ALL stock, allocation, and order writes
//! 100% live and atomic in PostgreSQL.

use std::collections::HashMap;
use std::sync::{OnceLock, RwLock};
use std::time::{Duration, Instant};

use rust_decimal::Decimal;
use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect, Statement};

use crate::entities::{channel_channel, shipping_shippingmethod, shipping_shippingmethodchannellisting};
use crate::Result;

#[derive(Clone, Debug)]
pub struct CachedChannel {
    pub id: i32,
    pub slug: String,
    pub name: String,
    pub is_active: bool,
    pub currency_code: String,
    pub default_country: String,
    pub allow_unpaid_orders: bool,
}

#[derive(Clone, Copy, Debug)]
pub struct PromoFlags {
    pub has_any_active: bool,
    pub has_catalogue_active: bool,
}

struct Entry<T> {
    val: T,
    expires_at: Instant,
}

struct HotCache {
    ttl: Duration,
    channels: RwLock<Option<Entry<Vec<CachedChannel>>>>,
    promo_flags: RwLock<Option<Entry<PromoFlags>>>,
    shipping_methods: RwLock<HashMap<i32, Entry<Vec<(i32, String, Decimal, String)>>>>,
}

fn instance() -> &'static HotCache {
    static CACHE: OnceLock<HotCache> = OnceLock::new();
    CACHE.get_or_init(|| {
        let ms: u64 = std::env::var("RUSTIFY_CACHE_TTL_MS")
            .ok()
            .and_then(|v| v.parse().ok())
            .unwrap_or(0);
        HotCache {
            ttl: Duration::from_millis(ms),
            channels: RwLock::new(None),
            promo_flags: RwLock::new(None),
            shipping_methods: RwLock::new(HashMap::new()),
        }
    })
}

pub fn enabled() -> bool {
    !instance().ttl.is_zero()
}

pub fn invalidate_all() {
    let c = instance();
    if let Ok(mut g) = c.channels.write() { *g = None; }
    if let Ok(mut g) = c.promo_flags.write() { *g = None; }
    if let Ok(mut g) = c.shipping_methods.write() { g.clear(); }
}

pub fn invalidate_promos() {
    if let Ok(mut g) = instance().promo_flags.write() { *g = None; }
}

pub fn invalidate_channels() {
    if let Ok(mut g) = instance().channels.write() { *g = None; }
}

/// All channels (cached in L1 when `RUSTIFY_CACHE_TTL_MS > 0`).
pub async fn all_channels(db: &impl ConnectionTrait) -> Result<Vec<CachedChannel>> {
    let c = instance();
    let now = Instant::now();
    if !c.ttl.is_zero() {
        if let Ok(g) = c.channels.read() {
            if let Some(e) = g.as_ref() {
                if now < e.expires_at {
                    return Ok(e.val.clone());
                }
            }
        }
    }
    let rows: Vec<(i32, String, String, bool, String, String, bool)> =
        channel_channel::Entity::find()
            .select_only()
            .column(channel_channel::Column::Id)
            .column(channel_channel::Column::Slug)
            .column(channel_channel::Column::Name)
            .column(channel_channel::Column::IsActive)
            .column(channel_channel::Column::CurrencyCode)
            .column(channel_channel::Column::DefaultCountry)
            .column(channel_channel::Column::AllowUnpaidOrders)
            .order_by_asc(channel_channel::Column::Id)
            .into_tuple()
            .all(db)
            .await?;
    let val: Vec<CachedChannel> = rows
        .into_iter()
        .map(|(id, slug, name, is_active, currency_code, default_country, allow_unpaid_orders)| {
            CachedChannel { id, slug, name, is_active, currency_code, default_country, allow_unpaid_orders }
        })
        .collect();
    if !c.ttl.is_zero() {
        if let Ok(mut g) = c.channels.write() {
            *g = Some(Entry { val: val.clone(), expires_at: now + c.ttl });
        }
    }
    Ok(val)
}

/// Active promotion flags (cached in L1 when `RUSTIFY_CACHE_TTL_MS > 0`).
pub async fn promo_flags(db: &impl ConnectionTrait) -> Result<PromoFlags> {
    let c = instance();
    let now = Instant::now();
    if !c.ttl.is_zero() {
        if let Ok(g) = c.promo_flags.read() {
            if let Some(e) = g.as_ref() {
                if now < e.expires_at {
                    return Ok(e.val);
                }
            }
        }
    }
    let row = db
        .query_one(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT \
               EXISTS(SELECT 1 FROM discount_promotion WHERE start_date <= now() AND (end_date IS NULL OR end_date > now())) AS has_any, \
               EXISTS(SELECT 1 FROM discount_promotion WHERE type = 'catalogue' AND start_date <= now() AND (end_date IS NULL OR end_date > now())) AS has_cat"
                .to_string(),
        ))
        .await?;
    let val = match row {
        Some(r) => PromoFlags {
            has_any_active: r.try_get::<bool>("", "has_any").unwrap_or(true),
            has_catalogue_active: r.try_get::<bool>("", "has_cat").unwrap_or(true),
        },
        None => PromoFlags { has_any_active: true, has_catalogue_active: true },
    };
    if !c.ttl.is_zero() {
        if let Ok(mut g) = c.promo_flags.write() {
            *g = Some(Entry { val, expires_at: now + c.ttl });
        }
    }
    Ok(val)
}

/// Channel shipping methods `(method_id, name, price_amount, currency)` cached in L1.
pub async fn shipping_methods(
    db: &impl ConnectionTrait,
    channel_id: i32,
) -> Result<Vec<(i32, String, Decimal, String)>> {
    let c = instance();
    let now = Instant::now();
    if !c.ttl.is_zero() {
        if let Ok(g) = c.shipping_methods.read() {
            if let Some(e) = g.get(&channel_id) {
                if now < e.expires_at {
                    return Ok(e.val.clone());
                }
            }
        }
    }
    let listings = shipping_shippingmethodchannellisting::Entity::find()
        .filter(shipping_shippingmethodchannellisting::Column::ChannelId.eq(channel_id))
        .all(db)
        .await?;
    let mids: Vec<i32> = listings.iter().map(|l| l.shipping_method_id).collect();
    let methods = if mids.is_empty() {
        vec![]
    } else {
        shipping_shippingmethod::Entity::find()
            .filter(shipping_shippingmethod::Column::Id.is_in(mids))
            .all(db)
            .await?
    };
    let mname: HashMap<i32, String> = methods.into_iter().map(|m| (m.id, m.name)).collect();
    let val: Vec<(i32, String, Decimal, String)> = listings
        .into_iter()
        .map(|l| {
            let name = mname.get(&l.shipping_method_id).cloned().unwrap_or_default();
            (l.shipping_method_id, name, l.price_amount, l.currency)
        })
        .collect();
    if !c.ttl.is_zero() {
        if let Ok(mut g) = c.shipping_methods.write() {
            g.insert(channel_id, Entry { val: val.clone(), expires_at: now + c.ttl });
        }
    }
    Ok(val)
}
