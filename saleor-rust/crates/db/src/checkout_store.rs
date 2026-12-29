//! Checkout writes on the Django tables (`checkout_checkout`,
//! `checkout_checkoutline`).
//!
//! Django parity notes (`saleor/checkout/models.py`, settings):
//! - PK of checkout is **`token` (UUID)** — also the public identifier Django
//!   exposes in URLs/APIs, so it doubles as our gRPC id (zero friction).
//! - Line PK is **`id` (UUID)**; `quantity` has `CHECK (quantity >= 0)` plus
//!   the app-level `MinValueValidator(1)` we enforce before insert.
//! - Money columns are `numeric(20,3)`; pre-tax lines store net == gross with
//!   `tax_rate = 0`, exactly like Django's base calculations.
//! - `country` default `"US"`, `language_code` `"en"`,
//!   statuses `"none"`, `metadata`/`private_metadata` `'{}'`.
//! - Same variant added twice **merges** into one line (Django `get_line`
//!   behavior) instead of duplicating rows.
//! - Denormalized `total_*`/`subtotal_*`/`base_*` columns are refreshed on
//!   every write, so Django readers see correct totals without recompute.
//! - All multi-statement flows run inside one transaction; every function
//!   takes `impl ConnectionTrait` so callers pass either a pool connection
//!   or an open transaction.

use chrono::Utc;
use rust_decimal::Decimal;
use saleor_rustify_core::{checkout::Checkout, money::Money};
use sea_orm::{
    sea_query::LockType, ActiveModelTrait, ColumnTrait, ConnectionTrait, DatabaseConnection,
    EntityTrait, QueryFilter, QueryOrder, QuerySelect, Set, TransactionTrait,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    entities::{checkout_checkout, checkout_checkoutdelivery, checkout_checkoutline},
    DbError, Result,
};

fn now() -> chrono::DateTime<Utc> {
    Utc::now()
}

fn empty_meta() -> serde_json::Value {
    json!({})
}

/// Merge metadata update values into a base JSON object (Django update semantics).
pub fn merge_metadata_values(base: &serde_json::Value, upd: &serde_json::Value) -> serde_json::Value {
    let mut map = base.as_object().cloned().unwrap_or_default();
    if let Some(obj) = upd.as_object() {
        for (k, v) in obj {
            map.insert(k.clone(), v.clone());
        }
    }
    serde_json::Value::Object(map)
}

/// One line to add: resolved unit price, validated quantity.
pub struct NewLine {
    pub variant_id: i32,
    pub quantity: i32,
    pub unit_price: Decimal,
    pub price_override: Option<Decimal>,
}

/// Rich line-add payload used by the new checkout GraphQL mutations.
#[derive(Clone, Default)]
pub struct LineAdd {
    pub variant_id: i32,
    pub quantity: i32,
    pub unit_price: Decimal,
    pub price_override: Option<Decimal>,
    pub price_override_reason: Option<String>,
    pub force_new_line: bool,
    pub metadata: Option<serde_json::Value>,
    pub private_metadata: Option<serde_json::Value>,
    pub prior_unit_price: Option<Decimal>,
}

/// Structured line-validation failure (Saleor `CheckoutErrorCode` names +
/// offending variants). Returned by [`validate_lines`]; API layers map it
/// to their own error shapes, `add_lines_tx` funnels it into `DbError`.
#[derive(Debug, Clone)]
pub struct LinesInvalid {
    pub code: &'static str,
    pub message: String,
    pub variants: Vec<i32>,
}

impl std::fmt::Display for LinesInvalid {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

/// Saleor write-path validation for checkout lines (`checkout_create.py`,
/// `checkout_lines_add.py`, `mutations/utils.py`): variant exists, listed
/// on the channel, product published + available for purchase, quantity
/// within limits, stock covers it.
///
/// This is the shared choke point: `add_lines_tx` (GraphQL mutations AND
/// gRPC handlers) runs it, so no writer can mint zero-priced or
/// over-limit lines by skipping the API layer.
pub async fn validate_lines(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
    items: &[(i32, i32)],
) -> std::result::Result<(), LinesInvalid> {
    validate_lines_ext(db, channel_id, items, true, None).await
}

pub async fn validate_lines_ext(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
    items: &[(i32, i32)],
    allow_cc: bool,
    country: Option<&str>,
) -> std::result::Result<(), LinesInvalid> {
    validate_lines_ext_for_checkout(db, channel_id, items, allow_cc, country, None).await
}

pub async fn validate_lines_ext_for_checkout(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
    items: &[(i32, i32)],
    allow_cc: bool,
    country: Option<&str>,
    exclude_line_ids: Option<&[Uuid]>,
) -> std::result::Result<(), LinesInvalid> {
    use crate::entities::{
        product_productchannellisting, product_productvariant,
        product_productvariantchannellisting, shipping_shippingzone_channels,
        site_sitesettings, warehouse_reservation, warehouse_stock,
        warehouse_warehouse_shipping_zones,
    };
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let fail = |code: &'static str, msg: String, vids: Vec<i32>| LinesInvalid {
        code,
        message: msg,
        variants: vids,
    };
    if items.is_empty() {
        return Ok(());
    }
    let mut agg_map: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
    for (v, q) in items {
        *agg_map.entry(*v).or_insert(0) += *q;
    }
    let items_vec: Vec<(i32, i32)> = agg_map.into_iter().collect();
    let items = items_vec.as_slice();
    let vids: Vec<i32> = items.iter().map(|(v, _)| *v).collect();
    let variants: Vec<(i32, Option<String>, bool, Option<i32>, i32)> =
        product_productvariant::Entity::find()
            .select_only()
            .column(product_productvariant::Column::Id)
            .column(product_productvariant::Column::Sku)
            .column(product_productvariant::Column::TrackInventory)
            .column(product_productvariant::Column::QuantityLimitPerCustomer)
            .column(product_productvariant::Column::ProductId)
            .filter(product_productvariant::Column::Id.is_in(vids.clone()))
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
    let found: Vec<i32> = variants.iter().map(|(id, _, _, _, _)| *id).collect();
    let missing: Vec<i32> = vids.iter().filter(|v| !found.contains(v)).cloned().collect();
    if !missing.is_empty() {
        return Err(fail("NOT_FOUND", "variant not found".into(), missing));
    }
    let listed: Vec<i32> = product_productvariantchannellisting::Entity::find()
        .select_only()
        .column(product_productvariantchannellisting::Column::VariantId)
        .filter(product_productvariantchannellisting::Column::VariantId.is_in(vids.clone()))
        .filter(product_productvariantchannellisting::Column::ChannelId.eq(channel_id))
        .filter(product_productvariantchannellisting::Column::PriceAmount.is_not_null())
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
    let unlisted: Vec<i32> = vids.iter().filter(|v| !listed.contains(v)).cloned().collect();
    if !unlisted.is_empty() {
        return Err(fail(
            "UNAVAILABLE_VARIANT_IN_CHANNEL",
            "variant is not available in this channel".into(),
            unlisted,
        ));
    }
    let prod_ids: Vec<i32> = variants
        .iter()
        .map(|(_, _, _, _, p)| *p)
        .collect::<std::collections::HashSet<_>>()
        .into_iter()
        .collect();
    let pubs: Vec<(i32, bool, Option<chrono::DateTime<chrono::FixedOffset>>, Option<chrono::DateTime<chrono::FixedOffset>>)> =
        product_productchannellisting::Entity::find()
            .select_only()
            .column(product_productchannellisting::Column::ProductId)
            .column(product_productchannellisting::Column::IsPublished)
            .column(product_productchannellisting::Column::PublishedAt)
            .column(product_productchannellisting::Column::AvailableForPurchaseAt)
            .filter(product_productchannellisting::Column::ProductId.is_in(prod_ids.clone()))
            .filter(product_productchannellisting::Column::ChannelId.eq(channel_id))
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
    let now = chrono::Utc::now().fixed_offset();
    let pub_map: std::collections::HashMap<i32, (bool, Option<chrono::DateTime<chrono::FixedOffset>>, Option<chrono::DateTime<chrono::FixedOffset>>)> =
        pubs.into_iter().map(|(p, is_pub, published_at, avail)| (p, (is_pub, published_at, avail))).collect();
    let mut missing_listing = Vec::new();
    let mut unpublished = Vec::new();
    let mut unavailable_for_purchase = Vec::new();
    let mut var_prod: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
    for (vid, _, _, _, pid) in &variants {
        var_prod.insert(*vid, *pid);
        let Some((is_pub, published_at, avail_at)) = pub_map.get(pid) else {
            missing_listing.push(*vid);
            continue;
        };
        if !*is_pub || published_at.map(|t| t > now).unwrap_or(false) {
            unpublished.push(*vid);
        } else if avail_at.map(|t| t > now).unwrap_or(true) {
            unavailable_for_purchase.push(*vid);
        }
    }
    if !missing_listing.is_empty() {
        return Err(fail(
            "PRODUCT_UNAVAILABLE_FOR_PURCHASE",
            "product is not available for purchase".into(),
            missing_listing,
        ));
    }
    if !unpublished.is_empty() {
        return Err(fail(
            "PRODUCT_NOT_PUBLISHED",
            "Cannot add lines for unpublished variants.".into(),
            unpublished,
        ));
    }
    if !unavailable_for_purchase.is_empty() {
        return Err(fail(
            "PRODUCT_UNAVAILABLE_FOR_PURCHASE",
            "product is not available for purchase".into(),
            unavailable_for_purchase,
        ));
    }
    let zero: Vec<i32> = items.iter().filter(|(_, q)| *q < 1).map(|(v, _)| *v).collect();
    if !zero.is_empty() {
        return Err(fail(
            "ZERO_QUANTITY",
            "The quantity should be higher than zero.".into(),
            zero,
        ));
    }
    let site: Option<(Option<i32>, bool, bool)> = {
        let rows: Option<(Option<i32>, bool, bool)> = site_sitesettings::Entity::find()
            .select_only()
            .column(site_sitesettings::Column::LimitQuantityPerCheckout)
            .column(site_sitesettings::Column::UseLegacyShippingZoneStockAvailability)
            .column(site_sitesettings::Column::PreserveAllAddressFields)
            .into_tuple()
            .one(db)
            .await
            .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
        rows
    };
    let site_limit = site.and_then(|(l, _, _)| l);
    let legacy_stock = site.map(|(_, l, _)| l).unwrap_or(true);
    let var_map: std::collections::HashMap<i32, (Option<String>, bool, Option<i32>, i32)> =
        variants.into_iter().map(|(id, sku, track, lim, pid)| (id, (sku, track, lim, pid))).collect();
    let mut over = Vec::new();
    let mut limit_msg: Option<String> = None;
    for (v, q) in items {
        if let Some((sku, _, per, _)) = var_map.get(v) {
            let lim = per.or(site_limit);
            if let Some(l) = lim {
                if *q > l {
                    over.push(*v);
                    if limit_msg.is_none() {
                        let mut label = sku.clone().filter(|s| !s.trim().is_empty()).unwrap_or_default();
                        if label.is_empty() {
                            use sea_orm::Statement;
                            if let Ok(Some(row)) = db
                                .query_one(Statement::from_sql_and_values(
                                    sea_orm::DatabaseBackend::Postgres,
                                    "SELECT COALESCE(NULLIF(BTRIM(v.name), ''), p.name, '') AS lbl \
                                     FROM product_productvariant v \
                                     JOIN product_product p ON p.id = v.product_id \
                                     WHERE v.id = $1::int LIMIT 1",
                                    [(*v).into()],
                                ))
                                .await
                            {
                                if let Ok(s) = row.try_get::<String>("", "lbl") {
                                    label = s;
                                }
                            }
                        }
                        limit_msg = Some(format!(
                            "Cannot add more than {} times this item: {}.",
                            l, label
                        ));
                    }
                }
            }
        }
    }
    if !over.is_empty() {
        return Err(fail(
            "QUANTITY_GREATER_THAN_LIMIT",
            limit_msg.unwrap_or_else(|| "quantity is greater than the limit".into()),
            over,
        ));
    }
    // Stock coverage, scoped to the channel's warehouses (legacy mode additionally
    // restricts to warehouses assigned to the channel's shipping zones).
    let stocks = warehouse_stock::Entity::find()
        .filter(warehouse_stock::Column::ProductVariantId.is_in(vids.clone()))
        .all(db)
        .await
        .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
    let ch_warehouses: std::collections::HashSet<uuid::Uuid> = {
        use crate::entities::warehouse_channelwarehouse;
        warehouse_channelwarehouse::Entity::find()
            .select_only()
            .column(warehouse_channelwarehouse::Column::WarehouseId)
            .filter(warehouse_channelwarehouse::Column::ChannelId.eq(channel_id))
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?
            .into_iter()
            .collect()
    };
    let allowed_warehouses: std::collections::HashSet<uuid::Uuid> = if legacy_stock {
        use crate::entities::warehouse_warehouse;
        let mut zone_ids: Vec<i32> = shipping_shippingzone_channels::Entity::find()
            .select_only()
            .column(shipping_shippingzone_channels::Column::ShippingzoneId)
            .filter(shipping_shippingzone_channels::Column::ChannelId.eq(channel_id))
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
        if let Some(ctry) = country {
            use crate::entities::shipping_shippingzone;
            let rows: Vec<(i32, String)> = shipping_shippingzone::Entity::find()
                .select_only()
                .column(shipping_shippingzone::Column::Id)
                .column(shipping_shippingzone::Column::Countries)
                .filter(shipping_shippingzone::Column::Id.is_in(zone_ids.clone()))
                .into_tuple()
                .all(db)
                .await
                .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
            let upper = ctry.to_uppercase();
            zone_ids = rows
                .into_iter()
                .filter(|(_, countries)| {
                    countries
                        .trim_matches(|c| c == '{' || c == '}' || c == '"')
                        .split(',')
                        .any(|c| c.trim().trim_matches('"').eq_ignore_ascii_case(&upper))
                })
                .map(|(id, _)| id)
                .collect();
        }
        let mut allowed: std::collections::HashSet<Uuid> = if zone_ids.is_empty() {
            std::collections::HashSet::new()
        } else {
            warehouse_warehouse_shipping_zones::Entity::find()
                .select_only()
                .column(warehouse_warehouse_shipping_zones::Column::WarehouseId)
                .filter(warehouse_warehouse_shipping_zones::Column::ShippingzoneId.is_in(zone_ids))
                .into_tuple::<uuid::Uuid>()
                .all(db)
                .await
                .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?
                .into_iter()
                .filter(|w| ch_warehouses.contains(w))
                .collect()
        };
        if allow_cc && !ch_warehouses.is_empty() {
            let cc_rows: Vec<(Uuid, String)> = warehouse_warehouse::Entity::find()
                .select_only()
                .column(warehouse_warehouse::Column::Id)
                .column(warehouse_warehouse::Column::ClickAndCollectOption)
                .filter(warehouse_warehouse::Column::Id.is_in(ch_warehouses.iter().copied().collect::<Vec<_>>()))
                .into_tuple()
                .all(db)
                .await
                .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
            for (wid, opt) in cc_rows {
                if opt != "disabled" {
                    allowed.insert(wid);
                }
            }
        }
        allowed
    } else {
        ch_warehouses
    };
    let now_ts: chrono::DateTime<chrono::FixedOffset> = chrono::Utc::now().fixed_offset();
    let stock_ids: Vec<i32> = stocks.iter().map(|s| s.id).collect();
    let allocated_by_stock: std::collections::HashMap<i32, i32> = if stock_ids.is_empty() {
        std::collections::HashMap::new()
    } else {
        use crate::entities::warehouse_allocation;
        let allocs = warehouse_allocation::Entity::find()
            .select_only()
            .column(warehouse_allocation::Column::StockId)
            .column(warehouse_allocation::Column::QuantityAllocated)
            .filter(warehouse_allocation::Column::StockId.is_in(stock_ids.clone()))
            .into_tuple::<(i32, i32)>()
            .all(db)
            .await
            .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?;
        let mut m = std::collections::HashMap::new();
        for (sid, q) in allocs {
            *m.entry(sid).or_insert(0) += q;
        }
        m
    };
    let reservations = if stock_ids.is_empty() {
        vec![]
    } else {
        let mut q = warehouse_reservation::Entity::find()
            .select_only()
            .column(warehouse_reservation::Column::StockId)
            .column(warehouse_reservation::Column::QuantityReserved)
            .filter(warehouse_reservation::Column::StockId.is_in(stock_ids))
            .filter(warehouse_reservation::Column::ReservedUntil.gt(now_ts));
        if let Some(ex) = exclude_line_ids {
            if !ex.is_empty() {
                q = q.filter(warehouse_reservation::Column::CheckoutLineId.is_not_in(ex.to_vec()));
            }
        }
        q.into_tuple::<(i32, i32)>()
            .all(db)
            .await
            .map_err(|e| fail("NOT_FOUND", e.to_string(), vec![]))?
    };
    let mut reserved_by_stock: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
    for (sid, q) in reservations {
        *reserved_by_stock.entry(sid).or_insert(0) += q;
    }
    let mut avail: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
    for s in stocks {
        if allowed_warehouses.contains(&s.warehouse_id) {
            let a = allocated_by_stock.get(&s.id).copied().unwrap_or(0);
            let r = reserved_by_stock.get(&s.id).copied().unwrap_or(0);
            *avail.entry(s.product_variant_id).or_insert(0) +=
                (s.quantity - a - r).max(0);
        }
    }
    let short: Vec<i32> = items
        .iter()
        .filter(|(v, q)| {
            let track = var_map.get(v).map(|(_, t, _, _)| *t).unwrap_or(false);
            if !track {
                return false;
            }
            let a = avail.get(v).copied().unwrap_or(0);
            a < *q
        })
        .map(|(v, _)| *v)
        .collect();
    if !short.is_empty() {
        let first = short[0];
        let mut label = var_map
            .get(&first)
            .and_then(|(s, _, _, _)| s.clone())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_default();
        if label.is_empty() {
            use sea_orm::Statement;
            if let Ok(Some(row)) = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT COALESCE(NULLIF(BTRIM(v.name), ''), p.name, '') AS lbl \
                     FROM product_productvariant v \
                     JOIN product_product p ON p.id = v.product_id \
                     WHERE v.id = $1::int LIMIT 1",
                    [first.into()],
                ))
                .await
            {
                if let Ok(s) = row.try_get::<String>("", "lbl") {
                    label = s;
                }
            }
        }
        let a = avail.get(&first).copied().unwrap_or(0).max(0);
        return Err(fail(
            "INSUFFICIENT_STOCK",
            format!("Could not add items {label}. Only {a} remaining in stock."),
            short,
        ));
    }
    Ok(())
}

/// Insert a `checkout_checkout` row. Returns the Django token (PK).
pub async fn create_checkout_row(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
    channel_currency: &str,
    email: &str,
) -> Result<Uuid> {
    let token = Uuid::new_v4();
    let t = now();
    let row = checkout_checkout::ActiveModel {
        token: Set(token),
        created_at: Set(t.into()),
        last_change: Set(t.into()),
        email: Set(if email.is_empty() {
            None
        } else {
            Some(email.to_string())
        }),
        channel_id: Set(channel_id),
        currency: Set(channel_currency.to_string()),
        country: Set("US".to_string()),
        language_code: Set("en".to_string()),
        note: Set(String::new()),
        metadata: Set(Some(empty_meta())),
        private_metadata: Set(Some(empty_meta())),
        authorize_status: Set("none".to_string()),
        charge_status: Set("none".to_string()),
        price_expiration: Set(t.into()),
        discount_expiration: Set(t.into()),
        discount_amount: Set(Decimal::ZERO),
        total_net_amount: Set(Decimal::ZERO),
        total_gross_amount: Set(Decimal::ZERO),
        base_total_amount: Set(Decimal::ZERO),
        subtotal_net_amount: Set(Decimal::ZERO),
        subtotal_gross_amount: Set(Decimal::ZERO),
        base_subtotal_amount: Set(Decimal::ZERO),
        shipping_price_net_amount: Set(Decimal::ZERO),
        shipping_price_gross_amount: Set(Decimal::ZERO),
        shipping_tax_rate: Set(Decimal::ZERO),
        undiscounted_base_shipping_price_amount: Set(Decimal::ZERO),
        tax_exemption: Set(false),
        automatically_refundable: Set(false),
        is_voucher_usage_increased: Set(false),
        save_billing_address: Set(true),
        save_shipping_address: Set(true),
        search_index_dirty: Set(true),
        ..Default::default()
    };
    row.insert(db).await?;
    Ok(token)
}

/// Insert one `checkout_checkoutline` row. Totals are pre-tax (net == gross),
/// mirroring Django's base line calculation before tax plugins run.
pub async fn add_line_row(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    variant_id: i32,
    quantity: i32,
    unit_price: Decimal,
    currency: &str,
    price_override: Option<Decimal>,
) -> Result<Uuid> {
    validate_quantity(quantity)?;
    let line_total = unit_price * Decimal::from(quantity);
    let id = Uuid::new_v4();
    let row = checkout_checkoutline::ActiveModel {
        id: Set(id),
        checkout_id: Set(checkout_token),
        variant_id: Set(variant_id),
        quantity: Set(quantity),
        currency: Set(currency.to_string()),
        price_override: Set(price_override),
        undiscounted_unit_price_amount: Set(unit_price),
        total_price_net_amount: Set(line_total),
        total_price_gross_amount: Set(line_total),
        tax_rate: Set(Decimal::ZERO),
        is_gift: Set(false),
        metadata: Set(empty_meta()),
        private_metadata: Set(empty_meta()),
        created_at: Set(now().into()),
        ..Default::default()
    };
    row.insert(db).await?;
    Ok(id)
}

fn validate_quantity(quantity: i32) -> Result<()> {
    if quantity < 1 {
        return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(
            "quantity must be >= 1 (MinValueValidator)".to_string(),
        )));
    }
    Ok(())
}

/// Add lines **transactionally**: same-variant lines merge (quantity bump +
/// totals recompute, Django `get_line` semantics), new variants insert,
/// catalogue promotions evaluate per line (best rule wins, discount rows
/// written), and denormalized checkout totals refresh — all atomically.
pub async fn add_lines_tx(
    db: &DatabaseConnection,
    checkout_token: Uuid,
    channel_id: i32,
    currency: &str,
    items: &[NewLine],
) -> Result<()> {
    let rich: Vec<LineAdd> = items
        .iter()
        .map(|i| LineAdd {
            variant_id: i.variant_id,
            quantity: i.quantity,
            unit_price: i.unit_price,
            price_override: i.price_override,
            ..Default::default()
        })
        .collect();
    add_lines_rich(db, checkout_token, channel_id, currency, &rich).await
}

/// Rich add-lines transaction: merge/create lines, honor custom price,
/// forceNewLine, metadata and prior price, evaluate promotions, refresh totals.
pub async fn add_lines_rich(
    db: &DatabaseConnection,
    checkout_token: Uuid,
    channel_id: i32,
    currency: &str,
    items: &[LineAdd],
) -> Result<()> {
    use sea_orm::{sea_query::LockType, TransactionTrait};
    for item in items {
        validate_quantity(item.quantity)?;
    }
    let txn = db.begin().await?;
    // Serialize concurrent line adds on the same checkout so identical variants
    // merge cleanly into one line and stock/limit checks see the committed total.
    let _co = checkout_checkout::Entity::find_by_id(checkout_token)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| DbError::CheckoutNotFound(checkout_token.to_string()))?;
    // Combined validation: existing checkout lines for the same variant count
    // toward stock/limit checks (Django validates the resulting quantities).
    let existing_lines = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .all(&txn)
        .await?;
    let own_line_ids: Vec<Uuid> = existing_lines.iter().map(|l| l.id).collect();
    let allow_cc = _co.assigned_delivery_id.is_none() && _co.shipping_method_id.is_none();
    let ship_country: Option<String> = match _co.shipping_address_id {
        Some(aid) => crate::entities::account_address::Entity::find_by_id(aid)
            .select_only()
            .column(crate::entities::account_address::Column::Country)
            .into_tuple::<String>()
            .one(&txn)
            .await?
            .filter(|c| !c.is_empty()),
        None => None,
    };
    let mut totals: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
    for item in items {
        let entry = totals.entry(item.variant_id).or_insert_with(|| {
            existing_lines
                .iter()
                .filter(|l| !l.is_gift && l.variant_id == item.variant_id)
                .map(|l| l.quantity)
                .sum()
        });
        *entry += item.quantity;
    }
    let checks: Vec<(i32, i32)> = totals.into_iter().collect();
    if let Err(inv) = validate_lines_ext_for_checkout(
        &txn,
        channel_id,
        &checks,
        allow_cc,
        ship_country.as_deref(),
        if own_line_ids.is_empty() {
            None
        } else {
            Some(&own_line_ids)
        },
    )
    .await
    {
        return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(inv.to_string())));
    }
    add_lines_rich_in(&txn, checkout_token, channel_id, currency, items, false, true).await?;
    txn.commit().await?;
    Ok(())
}

/// Insert/merge lines inside an existing transaction (caller validates stock
/// and optionally refreshes totals once at the end of the enclosing txn).
pub async fn add_lines_rich_in(
    txn: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    channel_id: i32,
    currency: &str,
    items: &[LineAdd],
    is_brand_new_checkout: bool,
    run_refresh: bool,
) -> Result<()> {
    let has_cat_promos = crate::hot_cache::promo_flags(txn)
        .await
        .map(|f| f.has_catalogue_active)
        .unwrap_or(true);
    let mut seen_variants: std::collections::HashSet<i32> = std::collections::HashSet::new();
    for item in items {
        let skip_merge_query =
            item.force_new_line || (is_brand_new_checkout && !seen_variants.contains(&item.variant_id));
        seen_variants.insert(item.variant_id);
        let merge = if skip_merge_query {
            None
        } else {
            let existing: Vec<checkout_checkoutline::Model> = checkout_checkoutline::Entity::find()
                .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
                .filter(checkout_checkoutline::Column::VariantId.eq(item.variant_id))
                .filter(checkout_checkoutline::Column::IsGift.eq(false))
                .order_by_asc(checkout_checkoutline::Column::CreatedAt)
                .all(txn)
                .await?;
            if existing.len() == 1 {
                existing.into_iter().next()
            } else {
                None
            }
        };
        let line_id = match merge {
            Some(line) => {
                let qty = line.quantity + item.quantity;
                let override_price = item.price_override.or(line.price_override);
                let effective = override_price.unwrap_or(line.undiscounted_unit_price_amount);
                let total = effective * Decimal::from(qty);
                let lid = line.id;
                let mut meta = line.metadata.clone();
                if let Some(m) = item.metadata.as_ref() {
                    meta = merge_metadata_values(&meta, m);
                }
                let mut am: checkout_checkoutline::ActiveModel = line.into();
                am.quantity = Set(qty);
                am.price_override = Set(override_price);
                let clean_reason = item
                    .price_override_reason
                    .as_deref()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(|s| s.chars().take(255).collect::<String>());
                if override_price.is_some() {
                    if clean_reason.is_some() || item.price_override.is_some() {
                        am.price_override_reason = Set(clean_reason);
                    }
                } else {
                    am.price_override_reason = Set(None);
                }
                am.total_price_net_amount = Set(total);
                am.total_price_gross_amount = Set(total);
                am.metadata = Set(meta);
                if item.prior_unit_price.is_some() {
                    am.prior_unit_price_amount = Set(item.prior_unit_price);
                }
                am.update(txn).await?;
                lid
            }
            None => {
                let effective = item.price_override.unwrap_or(item.unit_price);
                let line_total = effective * Decimal::from(item.quantity);
                let id = Uuid::new_v4();
                let meta = item.metadata.clone().unwrap_or_else(empty_meta);
                let private = item.private_metadata.clone().unwrap_or_else(empty_meta);
                checkout_checkoutline::ActiveModel {
                    id: Set(id),
                    checkout_id: Set(checkout_token),
                    variant_id: Set(item.variant_id),
                    quantity: Set(item.quantity),
                    currency: Set(currency.to_string()),
                    price_override: Set(item.price_override),
                    price_override_reason: Set(item
                        .price_override_reason
                        .as_deref()
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(|s| s.chars().take(255).collect::<String>())),
                    prior_unit_price_amount: Set(item.prior_unit_price),
                    undiscounted_unit_price_amount: Set(item.unit_price),
                    total_price_net_amount: Set(line_total),
                    total_price_gross_amount: Set(line_total),
                    tax_rate: Set(Decimal::ZERO),
                    is_gift: Set(false),
                    metadata: Set(meta),
                    private_metadata: Set(private),
                    created_at: Set(now().into()),
                    ..Default::default()
                }
                .insert(txn)
                .await?;
                id
            }
        };
        if has_cat_promos {
            evaluate_line_promotion(txn, channel_id, line_id, currency).await?;
        }
    }
    if run_refresh {
        refresh_totals(txn, checkout_token).await?;
    }
    Ok(())
}

/// Sync warehouse reservations for all lines of a checkout when the site has
/// reservation durations configured (Django `reserve_stock_for_checkout`).
pub async fn sync_checkout_reservations(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    channel_id: i32,
) -> Result<()> {
    use crate::entities::{
        site_sitesettings, warehouse_channelwarehouse, warehouse_reservation, warehouse_stock,
    };
    use sea_orm::{
        sea_query::LockType, ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect,
    };
    let settings: Option<(Option<i32>, Option<i32>)> = site_sitesettings::Entity::find()
        .select_only()
        .column(site_sitesettings::Column::ReserveStockDurationAnonymousUser)
        .column(site_sitesettings::Column::ReserveStockDurationAuthenticatedUser)
        .into_tuple()
        .one(db)
        .await?;
    let Some((anon, auth)) = settings else {
        return Ok(());
    };
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token)
        .one(db)
        .await?
    else {
        return Ok(());
    };
    let duration = if co.user_id.is_some() { auth } else { anon };
    let Some(secs) = duration else {
        return Ok(());
    };
    let lines = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .all(db)
        .await?;
    let line_ids: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
    if line_ids.is_empty() {
        return Ok(());
    }
    let existing_reservations = warehouse_reservation::Entity::find()
        .filter(warehouse_reservation::Column::CheckoutLineId.is_in(line_ids.clone()))
        .order_by_asc(warehouse_reservation::Column::Id)
        .all(db)
        .await?;
    let mut by_line: std::collections::HashMap<Uuid, Vec<warehouse_reservation::Model>> =
        std::collections::HashMap::new();
    for r in existing_reservations {
        by_line.entry(r.checkout_line_id).or_default().push(r);
    }
    let ch_warehouses: std::collections::HashSet<Uuid> = warehouse_channelwarehouse::Entity::find()
        .select_only()
        .column(warehouse_channelwarehouse::Column::WarehouseId)
        .filter(warehouse_channelwarehouse::Column::ChannelId.eq(channel_id))
        .into_tuple()
        .all(db)
        .await?
        .into_iter()
        .collect();
    let now_ts = Utc::now();
    let expires: sea_orm::prelude::DateTimeWithTimeZone =
        (now_ts + chrono::Duration::seconds(secs as i64)).into();
    for line in &lines {
        if line.is_gift || line.quantity <= 0 {
            continue;
        }
        let stocks = warehouse_stock::Entity::find()
            .filter(warehouse_stock::Column::ProductVariantId.eq(line.variant_id))
            .order_by_asc(warehouse_stock::Column::Id)
            .lock(LockType::Update)
            .all(db)
            .await?;
        let mut remaining = line.quantity;
        let mut allocs: Vec<(i32, i32)> = Vec::new();
        for st in stocks {
            if remaining <= 0 {
                break;
            }
            if !ch_warehouses.contains(&st.warehouse_id) {
                continue;
            }
            let active: i64 = warehouse_reservation::Entity::find()
                .select_only()
                .expr(sea_orm::sea_query::Expr::cust(
                    "COALESCE(SUM(quantity_reserved), 0)::bigint",
                ))
                .filter(warehouse_reservation::Column::StockId.eq(st.id))
                .filter(warehouse_reservation::Column::ReservedUntil.gt(now_ts))
                .filter(warehouse_reservation::Column::CheckoutLineId.ne(line.id))
                .into_tuple::<i64>()
                .one(db)
                .await?
                .unwrap_or(0);
            let free = i64::from(st.quantity) - i64::from(st.quantity_allocated) - active;
            if free <= 0 {
                continue;
            }
            let take = std::cmp::min(free, i64::from(remaining)) as i32;
            allocs.push((st.id, take));
            remaining -= take;
        }
        let existing = by_line.remove(&line.id).unwrap_or_default();
        for (idx, (stock_id, take)) in allocs.iter().enumerate() {
            if idx < existing.len() {
                let mut am: warehouse_reservation::ActiveModel =
                    existing[idx].clone().into();
                am.stock_id = Set(*stock_id);
                am.quantity_reserved = Set(*take);
                am.reserved_until = Set(expires);
                am.update(db).await?;
            } else {
                warehouse_reservation::ActiveModel {
                    quantity_reserved: Set(*take),
                    reserved_until: Set(expires),
                    stock_id: Set(*stock_id),
                    checkout_line_id: Set(line.id),
                    ..Default::default()
                }
                .insert(db)
                .await?;
            }
        }
        if existing.len() > allocs.len() {
            let extra_ids: Vec<i32> = existing
                .iter()
                .skip(allocs.len())
                .map(|r| r.id)
                .collect();
            warehouse_reservation::Entity::delete_many()
                .filter(warehouse_reservation::Column::Id.is_in(extra_ids))
                .exec(db)
                .await?;
        }
    }
    Ok(())
}

/// Evaluate catalogue promotions for one line and sync its discount row.
async fn evaluate_line_promotion(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
    line_id: Uuid,
    currency: &str,
) -> Result<()> {
    use crate::entities::product_productvariant;
    let line = checkout_checkoutline::Entity::find_by_id(line_id)
        .one(db)
        .await?
        .ok_or_else(|| DbError::CheckoutNotFound(line_id.to_string()))?;
    let product_id: Option<i32> = product_productvariant::Entity::find_by_id(line.variant_id)
        .select_only()
        .column(product_productvariant::Column::ProductId)
        .into_tuple::<i32>()
        .one(db)
        .await?;
    let Some(pid) = product_id else {
        crate::promotions::clear_line_promotion_discounts(db, line_id).await?;
        return Ok(());
    };
    let unit = line
        .price_override
        .unwrap_or(line.undiscounted_unit_price_amount);
    match crate::promotions::evaluate_line(
        db,
        channel_id,
        line.variant_id,
        pid,
        unit,
        line.quantity,
        currency,
    )
    .await?
    {
        Some(eval) => {
            crate::promotions::write_line_promotion_discount(db, line_id, currency, &eval).await?
        }
        None => {
            use crate::entities::discount_checkoutlinediscount;
            let existing = discount_checkoutlinediscount::Entity::find()
                .filter(discount_checkoutlinediscount::Column::LineId.eq(line_id))
                .filter(discount_checkoutlinediscount::Column::Type.eq("promotion"))
                .all(db)
                .await?;
            if existing.is_empty() {
                crate::promotions::clear_line_promotion_discounts(db, line_id).await?;
            } else {
                for row in existing {
                    if row.amount_value != Decimal::ZERO {
                        let mut am: discount_checkoutlinediscount::ActiveModel = row.into();
                        am.amount_value = Set(Decimal::ZERO);
                        am.update(db).await?;
                    }
                }
            }
        }
    }
    Ok(())
}

/// Channel-listing price of a shipping method (Django resolves the
/// checkout's shipping price from the method's listing on the channel).
/// `None` when the method has no listing on the channel.
pub async fn shipping_method_price(
    db: &impl sea_orm::ConnectionTrait,
    method_id: i32,
    channel_id: i32,
) -> Result<Option<Decimal>> {
    use crate::entities::shipping_shippingmethodchannellisting;
    Ok(shipping_shippingmethodchannellisting::Entity::find()
        .filter(shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(method_id))
        .filter(shipping_shippingmethodchannellisting::Column::ChannelId.eq(channel_id))
        .one(db)
        .await?
        .map(|l| l.price_amount))
}

/// Recompute denormalized totals from lines (pre-tax: net == gross),
/// subtracting catalogue promotion, order promotion (T3), and voucher
/// discounts — the totals Django recalculates after line mutations.
/// Floored at zero like Django's `max(total - discounts, zero)`.
/// Gift lines total 0 by construction, so they need no term.
///
/// Django-shaped books (post shipping support):
/// - `subtotal` = lines − line-level discounts (catalogue promos,
///   specific-product vouchers). Order-level discounts do NOT touch it.
/// - `shipping` = selected method's channel-listing price (0 when none),
///   net of shipping-type voucher discounts.
/// - `total` = subtotal − order promotions − order-level vouchers + shipping.
pub async fn refresh_totals(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    // Single check using L1 hot_cache promo flag when enabled; avoids scanning
    // discount_promotion on every checkout mutation.
    let has_any_discounts = {
        let has_promos = crate::hot_cache::promo_flags(db)
            .await
            .map(|f| f.has_any_active)
            .unwrap_or(true);
        if has_promos {
            true
        } else {
            use sea_orm::Statement;
            match db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT \
                       EXISTS(SELECT 1 FROM discount_checkoutdiscount WHERE checkout_id = $1) AS has_cd, \
                       EXISTS(SELECT 1 FROM discount_checkoutlinediscount ld JOIN checkout_checkoutline cl ON cl.id = ld.line_id WHERE cl.checkout_id = $1) AS has_ld, \
                       EXISTS(SELECT 1 FROM checkout_checkoutline WHERE checkout_id = $1 AND is_gift = true) AS has_gift",
                    [checkout_token.into()],
                ))
                .await?
            {
                Some(r) => {
                    r.try_get::<bool>("", "has_cd").unwrap_or(true)
                        || r.try_get::<bool>("", "has_ld").unwrap_or(true)
                        || r.try_get::<bool>("", "has_gift").unwrap_or(true)
                }
                None => true,
            }
        }
    };

    if has_any_discounts {
        // Order promotions re-evaluate on every totals refresh (single choke
        // point: every line mutation lands here, like Django's checkout
        // recalculation on refresh). Errors propagate — a broken promotion
        // must fail the mutation loudly, never charge a stale total.
        crate::order_promotions::refresh_order_promotion_in(db, checkout_token).await?;
    }
    let co = checkout_checkout::Entity::find_by_id(checkout_token)
        .one(db)
        .await?
        .ok_or_else(|| DbError::CheckoutNotFound(checkout_token.to_string()))?;
    let lines = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .all(db)
        .await?;
    let lines_sum: Decimal = lines
        .iter()
        .filter(|l| !l.is_gift && l.quantity > 0)
        .map(|l| {
            l.price_override
                .unwrap_or(l.undiscounted_unit_price_amount)
                * Decimal::from(l.quantity)
        })
        .sum();
    let promo = if has_any_discounts {
        crate::promotions::checkout_promotion_total(db, checkout_token).await?
    } else {
        Decimal::ZERO
    };
    let shipping = if let Some(did) = co.assigned_delivery_id {
        match checkout_checkoutdelivery::Entity::find_by_id(did)
            .one(db)
            .await?
        {
            Some(d) => d.price_amount,
            None => Decimal::ZERO,
        }
    } else {
        match co.shipping_method_id {
            Some(mid) => shipping_method_price(db, mid, co.channel_id)
                .await?
                .unwrap_or(Decimal::ZERO),
            None => Decimal::ZERO,
        }
    };

    // Dynamically re-evaluate active voucher against new subtotal and shipping price
    let subtotal_before_voucher = (lines_sum - promo).max(Decimal::ZERO);
    let has_voucher = co
        .voucher_code
        .as_deref()
        .map(|s| !s.is_empty())
        .unwrap_or(false);
    let (order_vouchers, ship_voucher) = if has_voucher || has_any_discounts {
        crate::promotions::revalidate_and_refresh_voucher(
            db,
            checkout_token,
            subtotal_before_voucher,
            shipping,
        )
        .await?
    } else {
        (Decimal::ZERO, Decimal::ZERO)
    };
    let line_vouchers = if has_voucher || has_any_discounts {
        crate::promotions::lines_voucher_total(db, checkout_token).await?
    } else {
        Decimal::ZERO
    };
    let subtotal = (lines_sum - promo - line_vouchers).max(Decimal::ZERO);

    let order_promo = if has_any_discounts {
        crate::order_promotions::order_promotion_total(db, checkout_token).await?
    } else {
        Decimal::ZERO
    };
    let shipping_net = (shipping - ship_voucher).max(Decimal::ZERO);
    let lines_discount = (order_promo + order_vouchers).max(Decimal::ZERO);
    let subtotal_after = (subtotal - lines_discount).max(Decimal::ZERO);
    // Allocate order-level discount to line totals with ROUND_HALF_UP and
    // last-line-gets-remainder (mirrors Saleor's allocate_discount_to_lines).
    // Always recompute from undiscounted base minus line discounts so stale
    // allocations never persist or double-subtract across refreshes.
    if !lines.is_empty() {
        use crate::entities::discount_checkoutlinediscount;
        use rust_decimal::RoundingStrategy::MidpointAwayFromZero;
        let precision = saleor_rustify_core::discount::currency_precision(&co.currency);
        let line_ids: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
        let disc_rows = discount_checkoutlinediscount::Entity::find()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids))
            .all(db)
            .await?;
        let mut line_disc: std::collections::HashMap<Uuid, Decimal> =
            std::collections::HashMap::new();
        for r in disc_rows {
            if let Some(lid) = r.line_id {
                *line_disc.entry(lid).or_insert(Decimal::ZERO) += r.amount_value;
            }
        }
        let mut shares: Vec<(Uuid, Decimal)> = Vec::new();
        let mut zero_lines: Vec<Uuid> = Vec::new();
        let mut payable_sum = Decimal::ZERO;
        for l in &lines {
            if l.is_gift || l.quantity <= 0 {
                continue;
            }
            let base = l
                .price_override
                .unwrap_or(l.undiscounted_unit_price_amount)
                * Decimal::from(l.quantity);
            let d = line_disc.get(&l.id).copied().unwrap_or(Decimal::ZERO);
            let payable = (base - d).max(Decimal::ZERO);
            if payable > Decimal::ZERO {
                payable_sum += payable;
                shares.push((l.id, payable));
            } else {
                zero_lines.push(l.id);
            }
        }
        for lid in zero_lines {
            db.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE checkout_checkoutline SET total_price_net_amount = 0, total_price_gross_amount = 0 WHERE id = $1",
                [lid.into()],
            ))
            .await?;
        }
        let alloc_total = if lines_discount > Decimal::ZERO && payable_sum > Decimal::ZERO {
            lines_discount.min(payable_sum)
        } else {
            Decimal::ZERO
        };
        let mut remaining = alloc_total;
        let n = shares.len();
        for (idx, (lid, payable)) in shares.into_iter().enumerate() {
            let share = if alloc_total <= Decimal::ZERO {
                Decimal::ZERO
            } else if idx + 1 == n {
                remaining.min(payable).max(Decimal::ZERO)
            } else {
                let raw = (alloc_total * payable / payable_sum)
                    .round_dp_with_strategy(precision, MidpointAwayFromZero)
                    .min(payable)
                    .min(remaining)
                    .max(Decimal::ZERO);
                remaining -= raw;
                raw
            };
            let final_total = (payable - share)
                .round_dp_with_strategy(precision, MidpointAwayFromZero)
                .max(Decimal::ZERO);
            db.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE checkout_checkoutline SET total_price_net_amount = $1, total_price_gross_amount = $1 WHERE id = $2",
                [final_total.into(), lid.into()],
            ))
            .await?;
        }
    }
    let subtotal = subtotal_after;
    let total = (subtotal + shipping_net).max(Decimal::ZERO);
    let discount_amt = order_promo + order_vouchers + line_vouchers;
    let now_ts: sea_orm::prelude::DateTimeWithTimeZone = now().into();
    let exp_stale = co.discount_expiration <= now_ts;
    let bump_exp = exp_stale;
    if !bump_exp
        && co.total_net_amount == total
        && co.total_gross_amount == total
        && co.base_total_amount == total
        && co.subtotal_net_amount == subtotal
        && co.subtotal_gross_amount == subtotal
        && co.base_subtotal_amount == subtotal
        && co.shipping_price_net_amount == shipping_net
        && co.shipping_price_gross_amount == shipping_net
        && co.undiscounted_base_shipping_price_amount == shipping
        && co.discount_amount == discount_amt
    {
        return Ok(());
    }
    let mut am: checkout_checkout::ActiveModel = co.into();
    am.total_net_amount = Set(total);
    am.total_gross_amount = Set(total);
    am.base_total_amount = Set(total);
    am.subtotal_net_amount = Set(subtotal);
    am.subtotal_gross_amount = Set(subtotal);
    am.base_subtotal_amount = Set(subtotal);
    am.shipping_price_net_amount = Set(shipping_net);
    am.shipping_price_gross_amount = Set(shipping_net);
    am.undiscounted_base_shipping_price_amount = Set(shipping);
    am.discount_amount = Set(discount_amt);
    if bump_exp {
        am.discount_expiration = Set((now() + chrono::Duration::minutes(10)).into());
    }
    am.last_change = Set(now_ts);
    am.update(db).await?;
    Ok(())
}

/// Recalculate all line promotions and checkout totals for an active checkout in real time.
/// Guarantees that newly created, edited, or expired promotions in the store
/// are instantly and automatically applied to the active checkout without
/// needing external webhooks or waiting for stale cache TTLs.
///
/// Also prevents stale prices (e.g. cart opened after 1 month):
/// Dynamically re-synchronizes line prices against current channel catalog listings
/// so no customer can checkout with an outdated, lower price.
pub async fn refresh_checkout_discounts_and_totals(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    let (co, lines) = match load_checkout(db, checkout_token).await? {
        Some(pair) => pair,
        None => return Ok(()),
    };

    // Check once whether any promotions (catalogue OR order/gift, L1 cached),
    // existing line/checkout discounts, gift lines, or stale discount expiration
    // require a full recalculation.
    let now_ts: sea_orm::prelude::DateTimeWithTimeZone = now().into();
    let has_gift_line = lines.iter().any(|l| l.is_gift);
    let discount_expired = co.discount_expiration <= now_ts;
    let (need_line_promos, need_order_refresh) = {
        let flags = crate::hot_cache::promo_flags(db).await.ok();
        let has_cat = flags.as_ref().map(|f| f.has_catalogue_active).unwrap_or(true);
        let has_any = flags.as_ref().map(|f| f.has_any_active).unwrap_or(true);
        let has_line_disc = if lines.is_empty() || has_cat {
            false
        } else {
            use sea_orm::Statement;
            match db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT EXISTS(SELECT 1 FROM discount_checkoutlinediscount ld JOIN checkout_checkoutline cl ON cl.id = ld.line_id WHERE cl.checkout_id = $1) AS has_ld",
                    [checkout_token.into()],
                ))
                .await?
            {
                Some(r) => r.try_get::<bool>("", "has_ld").unwrap_or(true),
                None => true,
            }
        };
        (
            !lines.is_empty() && (has_cat || has_line_disc),
            has_any || has_gift_line || discount_expired,
        )
    };

    // Stale price prevention (e.g. cart opened after 1 month):
    // Re-synchronize line prices against current channel catalog listings
    let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
    let live_pricing = if vids.is_empty() {
        Default::default()
    } else {
        let ch_slug = crate::catalog::channel_slug_for_id(db, co.channel_id).await?;
        crate::catalog::checkout_pricing(db, &ch_slug, &vids).await?
    };

    let mut any_price_changed = false;
    for line in &lines {
        if !line.is_gift {
            // Re-sync unit + line totals only when the price actually drifted,
            // avoiding wasted row writes and WALSync fsyncs on hot checkout paths.
            let unit = if let Some(ov) = line.price_override {
                Some(Money::new(ov, line.currency.clone()))
            } else {
                live_pricing.get(&line.variant_id).map(|(m, _)| m.clone())
            };
            if let Some(u) = unit {
                let expected_total = u.amount * Decimal::from(line.quantity);
                if line.undiscounted_unit_price_amount != u.amount
                    || line.total_price_net_amount != expected_total
                    || line.total_price_gross_amount != expected_total
                {
                    any_price_changed = true;
                    db.execute(sea_orm::Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "UPDATE checkout_checkoutline SET \
                           undiscounted_unit_price_amount = $1, \
                           total_price_net_amount = $1 * quantity, \
                           total_price_gross_amount = $1 * quantity \
                         WHERE id = $2 AND NOT is_gift",
                        [u.amount.into(), line.id.into()],
                    ))
                    .await?;
                }
            }
        }
        if need_line_promos {
            evaluate_line_promotion(db, co.channel_id, line.id, &co.currency).await?;
        }
    }
    if any_price_changed || need_line_promos || need_order_refresh {
        refresh_totals(db, checkout_token).await?;
    } else {
        // Still verify checkout header matches lines + shipping if a caller
        // updated shipping or voucher directly.
        let has_voucher = co
            .voucher_code
            .as_deref()
            .map(|s| !s.is_empty())
            .unwrap_or(false);
        let lines_sum: Decimal = lines
        .iter()
        .filter(|l| !l.is_gift && l.quantity > 0)
        .map(|l| {
            l.price_override
                .unwrap_or(l.undiscounted_unit_price_amount)
                * Decimal::from(l.quantity)
        })
        .sum();
        let expected_total = (lines_sum + co.shipping_price_gross_amount).max(Decimal::ZERO);
        if has_voucher
            || co.subtotal_gross_amount != lines_sum
            || co.total_gross_amount != expected_total
        {
            refresh_totals(db, checkout_token).await?;
        }
    }
    Ok(())
}

/// Load a checkout + its lines in Django ordering (`created_at`, `id`).
/// Missing token -> `Ok(None)` (mirrors `Checkout.DoesNotExist` handling).
pub async fn checkout_requires_shipping(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<bool> {
    use crate::entities::{product_product, product_producttype, product_productvariant};
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let lines: Vec<i32> = checkout_checkoutline::Entity::find()
        .select_only()
        .column(checkout_checkoutline::Column::VariantId)
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| DbError::SeaOrm(e))?;
    if lines.is_empty() {
        return Ok(false);
    }
    let variants: Vec<(i32, i32)> = product_productvariant::Entity::find()
        .select_only()
        .column(product_productvariant::Column::Id)
        .column(product_productvariant::Column::ProductId)
        .filter(product_productvariant::Column::Id.is_in(lines.clone()))
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| DbError::SeaOrm(e))?;
    let prod_ids: Vec<i32> = variants.iter().map(|(_, p)| *p).collect();
    let types: Vec<(i32, i32)> = product_product::Entity::find()
        .select_only()
        .column(product_product::Column::Id)
        .column(product_product::Column::ProductTypeId)
        .filter(product_product::Column::Id.is_in(prod_ids))
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| DbError::SeaOrm(e))?;
    let type_ids: Vec<i32> = types.iter().map(|(_, t)| *t).collect();
    let flags: Vec<bool> = product_producttype::Entity::find()
        .select_only()
        .column(product_producttype::Column::IsShippingRequired)
        .filter(product_producttype::Column::Id.is_in(type_ids))
        .into_tuple::<(bool,)>()
        .all(db)
        .await
        .map_err(|e| DbError::SeaOrm(e))?
        .into_iter()
        .map(|(b,)| b)
        .collect();
    Ok(flags.into_iter().any(|b| b))
}

pub async fn load_checkout(
    db: &impl sea_orm::ConnectionTrait,
    token: Uuid,
) -> Result<Option<(checkout_checkout::Model, Vec<checkout_checkoutline::Model>)>> {
    let Some(co) = checkout_checkout::Entity::find_by_id(token).one(db).await? else {
        return Ok(None);
    };
    let lines = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(token))
        .order_by_asc(checkout_checkoutline::Column::CreatedAt)
        .order_by_asc(checkout_checkoutline::Column::Id)
        .all(db)
        .await?;
    Ok(Some((co, lines)))
}

/// Delete the checkout, its lines, and its discount rows. Django's FKs have
/// no DB-level `ON DELETE CASCADE` (the ORM collector deletes dependents
/// first), so the order is: line discounts → checkout discounts → lines →
/// checkout — same end state as `checkout.delete()`.
pub async fn delete_checkout_row(db: &impl sea_orm::ConnectionTrait, token: Uuid) -> Result<()> {
    use crate::entities::{discount_checkoutdiscount, discount_checkoutlinediscount};
    // Saleor `SET_NULL` on TransactionItem.checkout / Payment.checkout: the
    // money trail survives its checkout, detached (Django collector NULLs
    // instead of cascading).
    use crate::entities::{payment_payment, payment_transactionitem};
    payment_transactionitem::Entity::update_many()
        .col_expr(
            payment_transactionitem::Column::CheckoutId,
            sea_orm::sea_query::Expr::value(None::<Uuid>),
        )
        .filter(payment_transactionitem::Column::CheckoutId.eq(token))
        .exec(db)
        .await?;
    payment_payment::Entity::update_many()
        .col_expr(
            payment_payment::Column::CheckoutId,
            sea_orm::sea_query::Expr::value(None::<Uuid>),
        )
        .filter(payment_payment::Column::CheckoutId.eq(token))
        .exec(db)
        .await?;
    let line_ids: Vec<Uuid> = checkout_checkoutline::Entity::find()
        .select_only()
        .column(checkout_checkoutline::Column::Id)
        .filter(checkout_checkoutline::Column::CheckoutId.eq(token))
        .into_tuple::<Uuid>()
        .all(db)
        .await?;
    if !line_ids.is_empty() {
        discount_checkoutlinediscount::Entity::delete_many()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids.clone()))
            .exec(db)
            .await?;
        // Reservations reference lines (FK, no cascade): release them with
        // the checkout, or they rot and pin stock math forever.
        crate::entities::warehouse_reservation::Entity::delete_many()
            .filter(crate::entities::warehouse_reservation::Column::CheckoutLineId.is_in(line_ids))
            .exec(db)
            .await?;
    }
    discount_checkoutdiscount::Entity::delete_many()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(token))
        .exec(db)
        .await?;
    crate::entities::checkout_checkoutmetadata::Entity::delete_many()
        .filter(crate::entities::checkout_checkoutmetadata::Column::CheckoutId.eq(token))
        .exec(db)
        .await?;
    // CheckoutDelivery rows and the gift-card join table reference the
    // checkout without ON DELETE CASCADE (Django collector deletes them).
    checkout_checkoutdelivery::Entity::delete_many()
        .filter(checkout_checkoutdelivery::Column::CheckoutId.eq(token))
        .exec(db)
        .await?;
    crate::entities::checkout_checkout_gift_cards::Entity::delete_many()
        .filter(crate::entities::checkout_checkout_gift_cards::Column::CheckoutId.eq(token))
        .exec(db)
        .await?;
    checkout_checkoutline::Entity::delete_many()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(token))
        .exec(db)
        .await?;
    checkout_checkout::Entity::delete_by_id(token)
        .exec(db)
        .await?;
    Ok(())
}

/// Delete expired checkouts — Saleor `delete_expired_checkouts` parity (E10).
/// Inactivity is `last_change`-based with Saleor's three buckets:
/// anonymous (no email AND no user) after 30d, user checkouts after 90d,
/// empty (no lines) checkouts after 6h — all configurable via
/// `RUSTIFY_{ANONYMOUS,USER}_CHECKOUT_DAYS` / `RUSTIFY_EMPTY_CHECKOUT_HOURS`
/// (Saleor reads the same from Django settings env). Checkouts holding
/// TransactionItem money (authorized/pending/charged/...) are never touched.
/// Deletes reuse `delete_checkout_row` (discounts + reservations + lines +
/// header, FK-safe order); each row is locked `FOR UPDATE` first like
/// Django's `delete_checkouts`. Batched 2000 x up to 5 passes per run.
pub async fn sweep_expired_checkouts(db: &DatabaseConnection) -> Result<u64> {
    fn env_u64(name: &str, dflt: u64) -> u64 {
        std::env::var(name)
            .ok()
            .and_then(|s| s.parse().ok())
            .unwrap_or(dflt)
    }
    let anon_cut =
        Utc::now() - chrono::Duration::days(env_u64("RUSTIFY_ANONYMOUS_CHECKOUT_DAYS", 30) as i64);
    let user_cut =
        Utc::now() - chrono::Duration::days(env_u64("RUSTIFY_USER_CHECKOUT_DAYS", 90) as i64);
    let empty_cut =
        Utc::now() - chrono::Duration::hours(env_u64("RUSTIFY_EMPTY_CHECKOUT_HOURS", 6) as i64);
    let mut total: u64 = 0;
    for _ in 0..5 {
        let sel = sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT c.token FROM checkout_checkout c WHERE ( \
               (c.last_change < $1 AND c.email IS NULL AND c.user_id IS NULL) \
               OR (c.last_change < $2 AND (c.email IS NOT NULL OR c.user_id IS NOT NULL)) \
               OR (c.last_change < $3 AND NOT EXISTS \
                 (SELECT 1 FROM checkout_checkoutline l WHERE l.checkout_id = c.token)) \
             ) AND NOT EXISTS ( \
               SELECT 1 FROM payment_transactionitem t WHERE t.checkout_id = c.token \
               AND (t.authorized_value > 0 OR t.authorize_pending_value > 0 \
                 OR t.charged_value > 0 OR t.charge_pending_value > 0 \
                 OR t.refund_pending_value > 0 OR t.cancel_pending_value > 0) \
             ) ORDER BY c.last_change LIMIT 2000",
            [anon_cut.into(), user_cut.into(), empty_cut.into()],
        );
        let rows = db.query_all(sel).await?;
        if rows.is_empty() {
            break;
        }
        let mut batch: u64 = 0;
        for r in rows {
            let token: Uuid = r.try_get("", "token")?;
            let txn = db.begin().await?;
            // FOR UPDATE lock parity with Django's delete_checkouts.
            let locked = checkout_checkout::Entity::find_by_id(token)
                .lock(LockType::Update)
                .one(&txn)
                .await?;
            if locked.is_none() {
                txn.rollback().await?;
                continue;
            }
            delete_checkout_row(&txn, token).await?;
            txn.commit().await?;
            batch += 1;
        }
        total += batch;
        if batch < 2000 {
            break;
        }
    }
    Ok(total)
}

/// Outcome of one automatic-completion beat run.
#[derive(Debug, Default)]
pub struct AutoCompleteReport {
    pub attempted: u64,
    pub completed: u64,
    pub failed: u64,
}

/// Automatically complete fully-paid checkouts — Saleor
/// `trigger_automatic_checkout_completion_task` parity (E10 final).
///
/// Django-faithful selection: channel opted in
/// (`automatically_complete_fully_paid_checkouts`), checkout fully
/// authorized, idle past the channel's `automatic_completion_delay`
/// (minutes, default 0), created after the channel's cut-off date,
/// modified within the safety window (30d default — very old checkouts are
/// never auto-completed), has email or user, has a billing address, has a
/// positive total and at least one line. Ordering is attempt-time
/// nulls-first (never-tried wins) then `last_change`, like Django's
/// `order_by(F(attempt).asc(nulls_first=True), "last_change")`.
///
/// Each candidate stamps `last_automatic_completion_attempt` in its own
/// transaction BEFORE trying (Django does the same), then runs the shared
/// `complete::complete_checkout` — idempotent via the order's checkout
/// token, so a replayed beat never double-mints. One bad checkout never
/// aborts the batch; failures are counted and retried after the retry
/// window (24h default). Tunables: `RUSTIFY_AUTO_COMPLETE_BATCH` (20),
/// `RUSTIFY_AUTO_COMPLETE_MAX_AGE_DAYS` (30),
/// `RUSTIFY_AUTO_COMPLETE_RETRY_HOURS` (24).
pub async fn auto_complete_expired_checkouts(
    db: &DatabaseConnection,
) -> Result<AutoCompleteReport> {
    fn env_u64(name: &str, dflt: u64) -> u64 {
        std::env::var(name)
            .ok()
            .and_then(|s| s.parse().ok())
            .unwrap_or(dflt)
    }
    let batch = env_u64("RUSTIFY_AUTO_COMPLETE_BATCH", 20).clamp(1, 500) as i64;
    let oldest_cut = Utc::now()
        - chrono::Duration::days(env_u64("RUSTIFY_AUTO_COMPLETE_MAX_AGE_DAYS", 30) as i64);
    let retry_cut = Utc::now()
        - chrono::Duration::hours(env_u64("RUSTIFY_AUTO_COMPLETE_RETRY_HOURS", 24) as i64);
    let sel = sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT c.token FROM checkout_checkout c \
         JOIN channel_channel ch ON ch.id = c.channel_id \
         WHERE ch.automatically_complete_fully_paid_checkouts \
           AND c.authorize_status = 'full' \
           AND c.last_change < now() - make_interval(mins => COALESCE(ch.automatic_completion_delay, 0)) \
           AND c.last_change >= $1 \
           AND (c.email IS NOT NULL OR c.user_id IS NOT NULL) \
           AND c.billing_address_id IS NOT NULL \
           AND c.total_gross_amount > 0 \
           AND EXISTS (SELECT 1 FROM checkout_checkoutline l WHERE l.checkout_id = c.token) \
           AND (ch.automatic_completion_cut_off_date IS NULL OR c.created_at >= ch.automatic_completion_cut_off_date) \
           AND (c.last_automatic_completion_attempt IS NULL OR c.last_automatic_completion_attempt < $2) \
         ORDER BY c.last_automatic_completion_attempt NULLS FIRST, c.last_change \
         LIMIT $3",
        [oldest_cut.into(), retry_cut.into(), batch.into()],
    );
    let mut report = AutoCompleteReport::default();
    for r in db.query_all(sel).await? {
        let token: Uuid = r.try_get("", "token")?;
        // Stamp the attempt first, in its own transaction — a crash between
        // stamp and completion still leaves the audit trail, and the retry
        // window (not a lock) paces the next try.
        let txn = db.begin().await?;
        let locked = checkout_checkout::Entity::find_by_id(token)
            .lock(LockType::Update)
            .one(&txn)
            .await?;
        let Some(m) = locked else {
            txn.rollback().await?;
            continue;
        };
        let mut am: checkout_checkout::ActiveModel = m.into();
        am.last_automatic_completion_attempt = Set(Some(Utc::now().into()));
        am.update(&txn).await?;
        txn.commit().await?;
        report.attempted += 1;
        match crate::complete::complete_checkout(db, token).await {
            Ok(_) => report.completed += 1,
            // One bad checkout never aborts the batch; the stamped attempt
            // paces the retry (RETRY_HOURS) and `failed` is surfaced by the
            // beat log line.
            Err(_) => report.failed += 1,
        }
    }
    Ok(report)
}
/// Rebuild the pure domain `Checkout` from Django rows. The line unit price
/// follows Saleor precedence: `price_override` wins over the stored
/// (undiscounted) unit price — same rule as
/// `calculate_base_line_unit_price`.
pub fn to_domain(
    co: &checkout_checkout::Model,
    lines: &[checkout_checkoutline::Model],
    channel_slug: &str,
) -> Checkout {
    let mut out = Checkout {
        id: co.token.to_string(),
        channel: channel_slug.to_string(),
        email: co.email.clone().unwrap_or_default(),
        currency: co.currency.clone(),
        lines: Vec::with_capacity(lines.len()),
    };
    for l in lines {
        let unit = l.price_override.unwrap_or(l.undiscounted_unit_price_amount);
        out.lines.push(saleor_rustify_core::checkout::CheckoutLine {
            variant_id: l.variant_id.to_string(),
            quantity: l.quantity,
            unit_price: Money::new(unit, l.currency.clone()),
            is_gift: l.is_gift,
            id: Some(l.id.to_string()),
        });
    }
    out
}

/// New-checkout-API row writers (Saleor `checkout*` mutations parity).
/// Every writer refreshes totals via the caller (GQL layer calls
/// `refresh_totals` once per mutation, like Django's recalculation).

/// Update a line's quantity (0 deletes the line, like Django).
pub async fn update_line_quantity(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    line_id: Uuid,
    quantity: i32,
) -> Result<()> {
    if quantity <= 0 {
        return delete_line(db, checkout_token, line_id).await;
    }
    // Single statement: the unit price read and the total write are atomic,
    // so a concurrent price refresh cannot pair an old total with a new
    // unit price. Gift lines always total zero.
    let updated = db
        .query_one(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "UPDATE checkout_checkoutline SET \
               quantity = $1, \
               total_price_net_amount = CASE WHEN is_gift THEN 0 \
                 ELSE COALESCE(price_override, undiscounted_unit_price_amount) * $1 END, \
               total_price_gross_amount = CASE WHEN is_gift THEN 0 \
                 ELSE COALESCE(price_override, undiscounted_unit_price_amount) * $1 END \
             WHERE id = $2 AND checkout_id = $3 \
             RETURNING id",
            [quantity.into(), line_id.into(), checkout_token.into()],
        ))
        .await?;
    if updated.is_none() {
        return Err(DbError::CheckoutNotFound(format!("line {line_id}")));
    }
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE checkout_checkout SET last_change = $1 WHERE token = $2",
        [now().into(), checkout_token.into()],
    ))
    .await?;
    Ok(())
}

/// Delete one line (no-op when missing — Django is idempotent here).
pub async fn delete_line(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    line_id: Uuid,
) -> Result<()> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    crate::entities::warehouse_reservation::Entity::delete_many()
        .filter(crate::entities::warehouse_reservation::Column::CheckoutLineId.eq(line_id))
        .exec(db)
        .await?;
    crate::entities::discount_checkoutlinediscount::Entity::delete_many()
        .filter(crate::entities::discount_checkoutlinediscount::Column::LineId.eq(line_id))
        .exec(db)
        .await?;
    let res = checkout_checkoutline::Entity::delete_many()
        .filter(checkout_checkoutline::Column::Id.eq(line_id))
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .exec(db)
        .await?;
    if res.rows_affected > 0 {
        db.execute(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "UPDATE checkout_checkout SET last_change = $1 WHERE token = $2",
            [now().into(), checkout_token.into()],
        ))
        .await?;
    }
    Ok(())
}

/// Update a line's quantity by variant ID.
/// If quantity <= 0, deletes the line.
/// Atomically updates quantity, line totals, and recalculates all promotion discounts.
pub async fn update_line_quantity_by_variant(
    db: &DatabaseConnection,
    checkout_token: Uuid,
    channel_id: i32,
    variant_id: i32,
    quantity: i32,
) -> Result<()> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, Set, TransactionTrait};

    if quantity <= 0 {
        return delete_line_by_variant(db, checkout_token, channel_id, variant_id).await;
    }

    validate_quantity(quantity)?;

    let txn = db.begin().await?;
    let co = checkout_checkout::Entity::find_by_id(checkout_token)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| DbError::CheckoutNotFound(checkout_token.to_string()))?;
    let Some(line) = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::VariantId.eq(variant_id))
        .filter(checkout_checkoutline::Column::IsGift.eq(false))
        .one(&txn)
        .await?
    else {
        return Err(DbError::CheckoutNotFound(format!("variant {variant_id}")));
    };
    let allow_cc = co.assigned_delivery_id.is_none() && co.shipping_method_id.is_none();
    let ship_country: Option<String> = match co.shipping_address_id {
        Some(aid) => crate::entities::account_address::Entity::find_by_id(aid)
            .select_only()
            .column(crate::entities::account_address::Column::Country)
            .into_tuple::<String>()
            .one(&txn)
            .await?
            .filter(|c| !c.is_empty()),
        None => None,
    };
    if let Err(inv) = validate_lines_ext_for_checkout(
        &txn,
        channel_id,
        &[(variant_id, quantity)],
        allow_cc,
        ship_country.as_deref(),
        Some(&[line.id]),
    )
    .await
    {
        return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(inv.to_string())));
    }

    let unit = line
        .price_override
        .unwrap_or(line.undiscounted_unit_price_amount);
    let total = unit * Decimal::from(quantity);
    let mut am: checkout_checkoutline::ActiveModel = line.into();
    am.quantity = Set(quantity);
    am.total_price_net_amount = Set(total);
    am.total_price_gross_amount = Set(total);
    am.update(&txn).await?;

    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE checkout_checkout SET last_change = $1 WHERE token = $2",
        [now().into(), checkout_token.into()],
    ))
    .await?;

    refresh_checkout_discounts_and_totals(&txn, checkout_token).await?;
    txn.commit().await?;
    Ok(())
}

/// Delete a line by variant ID.
/// Automatically cleans up line discounts, deletes the row, and refreshes totals.
pub async fn delete_line_by_variant(
    db: &DatabaseConnection,
    checkout_token: Uuid,
    _channel_id: i32,
    variant_id: i32,
) -> Result<()> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, TransactionTrait};

    let txn = db.begin().await?;
    let lines = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::VariantId.eq(variant_id))
        .all(&txn)
        .await?;

    for l in lines {
        crate::entities::discount_checkoutlinediscount::Entity::delete_many()
            .filter(crate::entities::discount_checkoutlinediscount::Column::LineId.eq(l.id))
            .exec(&txn)
            .await?;
        checkout_checkoutline::Entity::delete_by_id(l.id)
            .exec(&txn)
            .await?;
    }

    refresh_checkout_discounts_and_totals(&txn, checkout_token).await?;
    txn.commit().await?;
    Ok(())
}

macro_rules! checkout_setter {
    ($name:ident, $col:ident, $ty:ty) => {
        pub async fn $name(
            db: &impl sea_orm::ConnectionTrait,
            checkout_token: Uuid,
            value: $ty,
        ) -> Result<()> {
            use sea_orm::EntityTrait;
            let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token)
                .one(db)
                .await?
            else {
                return Err(DbError::CheckoutNotFound(checkout_token.to_string()));
            };
            let mut am: checkout_checkout::ActiveModel = co.into();
            am.$col = Set(value);
            am.search_index_dirty = Set(true);
            am.last_change = Set(now().into());
            am.update(db).await?;
            Ok(())
        }
    };
}

checkout_setter!(set_email_opt, email, Option<String>);
checkout_setter!(set_note_text, note, String);
checkout_setter!(set_language_code, language_code, String);
checkout_setter!(set_customer_opt, user_id, Option<i32>);
checkout_setter!(set_shipping_method_opt, shipping_method_id, Option<i32>);
checkout_setter!(set_shipping_method_name_opt, shipping_method_name, Option<String>);
checkout_setter!(set_collection_point_opt, collection_point_id, Option<Uuid>);
checkout_setter!(set_assigned_delivery_opt, assigned_delivery_id, Option<Uuid>);
checkout_setter!(set_shipping_address_id_opt, shipping_address_id, Option<i32>);

/// Create a `CheckoutDelivery` snapshot row for a shipping method on this
/// checkout and assign it (`checkout.assigned_delivery`), mirroring Django's
/// `convert_shipping_method_data_to_checkout_delivery` + save.
pub async fn set_assigned_delivery_shipping_method(
    db: &impl ConnectionTrait,
    checkout_token: Uuid,
    method_id: i32,
) -> Result<Uuid> {
    use crate::entities::{
        shipping_shippingmethod, shipping_shippingmethodchannellisting, tax_taxclass,
    };
    let co = checkout_checkout::Entity::find_by_id(checkout_token)
        .one(db)
        .await?
        .ok_or_else(|| DbError::CheckoutNotFound(checkout_token.to_string()))?;
    let method = shipping_shippingmethod::Entity::find_by_id(method_id)
        .one(db)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!(
                "shipping method {method_id}"
            )))
        })?;
    let listing = shipping_shippingmethodchannellisting::Entity::find()
        .filter(shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(method_id))
        .filter(shipping_shippingmethodchannellisting::Column::ChannelId.eq(co.channel_id))
        .one(db)
        .await?
        .ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!(
                "shipping method listing {method_id}"
            )))
        })?;
    let (tax_class_name, tax_class_metadata, tax_class_private_metadata) =
        if let Some(tcid) = method.tax_class_id {
            if let Some(tc) = tax_taxclass::Entity::find_by_id(tcid).one(db).await? {
                (
                    Some(tc.name),
                    tc.metadata,
                    tc.private_metadata,
                )
            } else {
                (None, json!({}), json!({}))
            }
        } else {
            (None, json!({}), json!({}))
        };
    let description = method.description.as_ref().and_then(|v| {
        v.as_str()
            .map(|s| s.to_string())
            .or_else(|| if v.is_null() { None } else { Some(v.to_string()) })
    });
    let now_tz = Utc::now().into();
    let delivery_id = Uuid::new_v4();
    checkout_checkoutdelivery::ActiveModel {
        id: Set(delivery_id),
        external_shipping_method_id: Set(None),
        built_in_shipping_method_id: Set(Some(method_id)),
        name: Set(method.name.clone()),
        description: Set(description),
        price_amount: Set(listing.price_amount),
        currency: Set(listing.currency.clone()),
        maximum_delivery_days: Set(method.maximum_delivery_days),
        minimum_delivery_days: Set(method.minimum_delivery_days),
        metadata: Set(method.metadata.clone()),
        private_metadata: Set(method.private_metadata.clone()),
        active: Set(true),
        message: Set(None),
        is_external: Set(false),
        is_valid: Set(true),
        created_at: Set(now_tz),
        updated_at: Set(now_tz),
        tax_class_id: Set(method.tax_class_id),
        tax_class_name: Set(tax_class_name),
        tax_class_private_metadata: Set(tax_class_private_metadata),
        tax_class_metadata: Set(tax_class_metadata),
        checkout_id: Set(checkout_token),
    }
    .insert(db)
    .await?;
    let mut am: checkout_checkout::ActiveModel = co.into();
    am.assigned_delivery_id = Set(Some(delivery_id));
    am.shipping_method_id = Set(Some(method_id));
    am.shipping_method_name = Set(Some(method.name.clone()));
    am.collection_point_id = Set(None);
    am.search_index_dirty = Set(true);
    am.last_change = Set(now().into());
    am.update(db).await?;
    Ok(delivery_id)
}
checkout_setter!(set_metadata_opt, metadata, Option<serde_json::Value>);
checkout_setter!(set_private_metadata_opt, private_metadata, Option<serde_json::Value>);

pub async fn set_line_metadata(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    line_id: Uuid,
    metadata: serde_json::Value,
) -> Result<()> {
    use sea_orm::EntityTrait;
    let Some(row) = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::Id.eq(line_id))
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .one(db)
        .await?
    else {
        return Err(DbError::CheckoutNotFound(line_id.to_string()));
    };
    let mut am: checkout_checkoutline::ActiveModel = row.into();
    am.metadata = Set(metadata);
    am.update(db).await?;
    Ok(())
}

pub async fn set_line_price_override(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    line_id: Uuid,
    price: Option<Decimal>,
    reason: Option<String>,
) -> Result<()> {
    use sea_orm::EntityTrait;
    let Some(row) = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::Id.eq(line_id))
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .one(db)
        .await?
    else {
        return Err(DbError::CheckoutNotFound(line_id.to_string()));
    };
    let effective = price.unwrap_or(row.undiscounted_unit_price_amount);
    let total = if row.is_gift {
        Decimal::ZERO
    } else {
        effective * Decimal::from(row.quantity)
    };
    let mut am: checkout_checkoutline::ActiveModel = row.into();
    if let Some(p) = price {
        am.price_override = Set(Some(p));
        let clean_reason = reason
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.chars().take(255).collect::<String>());
        am.price_override_reason = Set(clean_reason);
    } else {
        am.price_override = Set(None);
        am.price_override_reason = Set(None);
    }
    am.total_price_net_amount = Set(total);
    am.total_price_gross_amount = Set(total);
    am.update(db).await?;
    Ok(())
}

/// Standalone address row for a checkout side (Django checkout addresses
/// are owned rows, not address-book links).
#[derive(Default, Clone)]
pub struct CheckoutAddressData {
    pub first_name: String,
    pub last_name: String,
    pub company_name: String,
    pub street_address_1: String,
    pub street_address_2: String,
    pub city: String,
    pub city_area: String,
    pub postal_code: String,
    pub country: String,
    pub country_area: String,
    pub phone: String,
    pub metadata: serde_json::Value,
    pub validation_skipped: bool,
}

pub async fn set_checkout_address(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    billing: bool,
    first_name: &str,
    last_name: &str,
    street_1: &str,
    city: &str,
    postal_code: &str,
    country: &str,
) -> Result<i32> {
    let data = CheckoutAddressData {
        first_name: first_name.to_string(),
        last_name: last_name.to_string(),
        street_address_1: street_1.to_string(),
        city: city.to_string(),
        postal_code: postal_code.to_string(),
        country: country.to_string(),
        metadata: serde_json::json!({}),
        ..Default::default()
    };
    set_checkout_address_full(db, checkout_token, billing, &data, true).await
}

pub async fn set_checkout_address_full(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    billing: bool,
    data: &CheckoutAddressData,
    save_address: bool,
) -> Result<i32> {
    set_checkout_address_full_norm(
        db,
        checkout_token,
        billing,
        data,
        save_address,
        !data.validation_skipped,
    )
    .await
}

pub async fn set_checkout_address_full_norm(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    billing: bool,
    data: &CheckoutAddressData,
    save_address: bool,
    normalize: bool,
) -> Result<i32> {
    use sea_orm::EntityTrait;
    let city = if normalize
        && !data.validation_skipped
        && matches!(
            data.country.to_ascii_uppercase().as_str(),
            "US" | "PL" | "DE" | "XK" | "CZ"
        )
    {
        data.city.to_uppercase()
    } else {
        data.city.clone()
    };
    let aid = crate::entities::account_address::ActiveModel {
        first_name: Set(data.first_name.clone()),
        last_name: Set(data.last_name.clone()),
        company_name: Set(data.company_name.clone()),
        street_address_1: Set(data.street_address_1.clone()),
        street_address_2: Set(data.street_address_2.clone()),
        city: Set(city),
        postal_code: Set(data.postal_code.clone()),
        country: Set(data.country.clone()),
        country_area: Set(data.country_area.clone()),
        city_area: Set(data.city_area.clone()),
        phone: Set(data.phone.clone()),
        metadata: Set(data.metadata.clone()),
        private_metadata: Set(serde_json::json!({})),
        validation_skipped: Set(data.validation_skipped),
        ..Default::default()
    }
    .insert(db)
    .await?
    .id;
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token)
        .one(db)
        .await?
    else {
        return Err(DbError::CheckoutNotFound(checkout_token.to_string()));
    };
    let mut am: checkout_checkout::ActiveModel = co.into();
    if billing {
        am.billing_address_id = Set(Some(aid));
        am.save_billing_address = Set(save_address);
    } else {
        am.shipping_address_id = Set(Some(aid));
        am.save_shipping_address = Set(save_address);
        am.country = Set(data.country.clone());
    }
    am.search_index_dirty = Set(true);
    am.last_change = Set(now().into());
    am.update(db).await?;
    Ok(aid)
}

/// Drop the checkout voucher when its shipping-country restriction no longer
/// matches the checkout's shipping address (Django `change_shipping_address_in_checkout`).
pub async fn clear_inapplicable_voucher(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    country: &str,
) -> Result<bool> {
    use sea_orm::EntityTrait;
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token)
        .one(db)
        .await?
    else {
        return Ok(false);
    };
    let Some(code) = co.voucher_code.clone() else {
        return Ok(false);
    };
    let Some(vid) = crate::entities::discount_vouchercode::Entity::find()
        .filter(crate::entities::discount_vouchercode::Column::Code.eq(code.clone()))
        .select_only()
        .column(crate::entities::discount_vouchercode::Column::VoucherId)
        .into_tuple::<i32>()
        .one(db)
        .await?
    else {
        return Ok(false);
    };
    let Some(v) = crate::entities::discount_voucher::Entity::find_by_id(vid)
        .one(db)
        .await?
    else {
        return Ok(false);
    };
    let raw = v
        .countries
        .trim()
        .trim_start_matches('{')
        .trim_end_matches('}')
        .replace('"', "");
    let allowed: Vec<String> = raw
        .split(',')
        .map(|s| s.trim().trim_matches('\'').trim_matches('"').to_string())
        .filter(|s| !s.is_empty())
        .collect();
    if allowed.is_empty() || allowed.iter().any(|c| c.eq_ignore_ascii_case(country)) {
        return Ok(false);
    }
    remove_voucher_code(db, checkout_token, Some(&code)).await?;
    Ok(true)
}

/// Clear the voucher code (Django `removePromoCode` for vouchers; usage is
/// only increased at completion, so nothing else unwinds).
pub async fn remove_voucher_code(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    code: Option<&str>,
) -> Result<bool> {
    use sea_orm::EntityTrait;
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token)
        .one(db)
        .await?
    else {
        return Err(DbError::CheckoutNotFound(checkout_token.to_string()));
    };
    let cur = co.voucher_code.clone().unwrap_or_default();
    if code.is_some_and(|c| !cur.eq_ignore_ascii_case(c)) {
        return Ok(false);
    }
    if co.voucher_code.is_none() {
        crate::promotions::clear_voucher_discounts(db, checkout_token).await?;
        return Ok(false);
    }
    let mut am: checkout_checkout::ActiveModel = co.into();
    am.voucher_code = Set(None);
    am.update(db).await?;
    crate::promotions::clear_voucher_discounts(db, checkout_token).await?;
    Ok(true)
}
