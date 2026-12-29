//! Channel + listing writes on Django's tables.
//!
//! Mirrors `saleor/graphql/channel/mutations.py` and the listing inputs
//! (`ProductChannelListingUpdate`, variant `ChannelListingUpdate`):
//! - create fills Django's model defaults (60-day expiry, 6-hour fund TTL,
//!   payment-flow strategies) so a Rust-made channel behaves identically;
//! - allocation strategy is a closed set; currency is a 3-letter code;
//! - delete refuses channels with orders (never orphan financial history);
//! - listing upserts carry the channel currency, like Django's listings.

use rust_decimal::Decimal;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, DatabaseConnection, EntityTrait,
    QueryFilter, QuerySelect, Set, TransactionTrait,
    sea_query::LockType,
};
use serde_json::json;

use crate::{
    catalog::channel_info,
    entities::{
        channel_channel, checkout_checkout, order_order, product_product,
        product_productchannellisting, product_productvariant,
        product_productvariantchannellisting, shipping_shippingzone_channels,
    },
    DbError, Result,
};

fn fail(msg: impl Into<String>) -> DbError {
    DbError::Channel(msg.into())
}

/// Closed set — mirrors `AllocationStrategy`.
pub fn valid_allocation_strategy(s: &str) -> bool {
    matches!(s, "prioritize-sorting-order" | "prioritize-high-stock")
}

pub struct NewChannel {
    pub name: String,
    pub slug: String,
    pub currency_code: String,
    pub default_country: String,
    pub allocation_strategy: String,
}

/// Slim view (never SELECT * — INTERVAL columns mistype, like tsvector).
#[derive(Debug)]
pub struct ChannelView {
    pub id: i32,
    pub name: String,
    pub slug: String,
    pub currency_code: String,
    pub default_country: String,
    pub allocation_strategy: String,
    pub is_active: bool,
}

async fn channel_view(
    db: &impl ConnectionTrait,
    id: i32,
) -> Result<ChannelView> {
    let row: Option<(i32, String, String, String, String, String, bool)> =
        channel_channel::Entity::find_by_id(id)
            .select_only()
            .column(channel_channel::Column::Id)
            .column(channel_channel::Column::Name)
            .column(channel_channel::Column::Slug)
            .column(channel_channel::Column::CurrencyCode)
            .column(channel_channel::Column::DefaultCountry)
            .column(channel_channel::Column::AllocationStrategy)
            .column(channel_channel::Column::IsActive)
            .into_tuple()
            .one(db)
            .await?;
    row.map(|(id, name, slug, currency_code, default_country, allocation_strategy, is_active)| {
        ChannelView { id, name, slug, currency_code, default_country, allocation_strategy, is_active }
    })
    .ok_or_else(|| fail("channel vanished after write"))
}

pub async fn create_channel(
    db: &DatabaseConnection,
    new: NewChannel,
) -> Result<ChannelView> {
    let name = new.name.trim().to_string();
    let slug = new.slug.trim().to_string();
    let currency_code = new.currency_code.trim().to_ascii_uppercase();
    let default_country = new.default_country.trim().to_ascii_uppercase();
    if slug.is_empty() || name.is_empty() {
        return Err(fail("channel needs a name and a slug"));
    }
    if currency_code.len() != 3 || !currency_code.chars().all(|c| c.is_ascii_alphabetic()) {
        return Err(fail("currency_code must be a 3-letter ISO code"));
    }
    if default_country.len() != 2 || !default_country.chars().all(|c| c.is_ascii_alphabetic()) {
        return Err(fail("default_country must be a 2-letter ISO code"));
    }
    let strategy = if new.allocation_strategy.is_empty() {
        "prioritize-sorting-order".to_string()
    } else {
        new.allocation_strategy
    };
    if !valid_allocation_strategy(&strategy) {
        return Err(fail("unknown allocation strategy"));
    }
    let txn = db.begin().await?;
    let taken: bool = channel_channel::Entity::find()
        .select_only()
        .column(channel_channel::Column::Id)
        .filter(channel_channel::Column::Slug.eq(&slug))
        .into_tuple::<i32>()
        .one(&txn)
        .await?
        .is_some();
    if taken {
        return Err(fail(format!(
            "channel with this slug already exists ('{}' is taken)",
            slug
        )));
    }
    let row = channel_channel::ActiveModel {
        name: Set(name),
        slug: Set(slug.clone()),
        is_active: Set(true),
        currency_code: Set(currency_code),
        default_country: Set(default_country),
        allocation_strategy: Set(strategy),
        automatically_confirm_all_new_orders: Set(Some(true)),
        automatically_fulfill_non_shippable_gift_card: Set(Some(true)),
        order_mark_as_paid_strategy: Set("payment_flow".to_string()),
        default_transaction_flow_strategy: Set("charge".to_string()),
        expire_orders_after: Set(None),
        // INTERVAL columns use the DB defaults ('60 days', '6 hours' — the
        // Django model defaults). Never send text: Postgres rejects it.
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        allow_unpaid_orders: Set(false),
        use_legacy_error_flow_for_checkout: Set(false),
        include_draft_order_in_voucher_usage: Set(false),
        automatically_complete_fully_paid_checkouts: Set(false),
        draft_order_line_price_freeze_period: Set(None),
        use_legacy_line_discount_propagation_for_order: Set(false),
        checkout_release_funds_cut_off_date: Set(None),
        // DB default ('6 hours') — see above.
        release_funds_for_expired_checkouts: Set(true),
        automatic_completion_delay: Set(None),
        automatic_completion_cut_off_date: Set(None),
        allow_legacy_gift_card_use: Set(true),
        ..Default::default()
    };
    // exec, not insert: no RETURNING * — INTERVAL columns can't decode
    // (same class of problem as tsvector). Re-read the slim view instead.
    channel_channel::Entity::insert(row).exec(&txn).await?;
    let id: i32 = channel_channel::Entity::find()
        .select_only()
        .column(channel_channel::Column::Id)
        .filter(channel_channel::Column::Slug.eq(&slug))
        .into_tuple()
        .one(&txn)
        .await?
        .ok_or_else(|| fail("channel vanished after insert"))?;
    // Django creates a default TaxConfiguration for every new channel.
    crate::entities::tax_taxconfiguration::Entity::insert(
        crate::entities::tax_taxconfiguration::ActiveModel {
            channel_id: Set(id),
            charge_taxes: Set(true),
            tax_calculation_strategy: Set(Some("FLAT_RATES".to_string())),
            display_gross_prices: Set(true),
            prices_entered_with_tax: Set(true),
            use_weighted_tax_for_shipping: Set(false),
            metadata: Set(json!({})),
            private_metadata: Set(json!({})),
            ..Default::default()
        },
    )
    .exec(&txn)
    .await?;
    txn.commit().await?;
    channel_view(db, id).await
}

pub struct ChannelPatch {
    pub name: Option<String>,
    pub is_active: Option<bool>,
    pub default_country: Option<String>,
    pub allocation_strategy: Option<String>,
    pub auto_confirm: Option<bool>,
}

async fn lock_channel_id_by_slug(txn: &impl ConnectionTrait, slug: &str) -> Result<i32> {
    // Raw SELECT id ... FOR UPDATE — never decode full channel_channel (INTERVAL column).
    let row = txn
        .query_one(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id FROM channel_channel WHERE slug = $1 FOR UPDATE",
            [slug.into()],
        ))
        .await?;
    match row {
        Some(r) => Ok(r.try_get::<i32>("", "id")?),
        None => Err(fail(format!("channel '{slug}' not found"))),
    }
}

pub async fn update_channel(
    db: &DatabaseConnection,
    slug: &str,
    patch: ChannelPatch,
) -> Result<ChannelView> {
    let txn = db.begin().await?;
    let row = lock_channel_id_by_slug(&txn, slug).await?;
    if let Some(s) = &patch.allocation_strategy {
        if !valid_allocation_strategy(s) {
            return Err(fail("unknown allocation strategy"));
        }
    }
    if let Some(c) = &patch.default_country {
        let trimmed = c.trim();
        if trimmed.len() != 2 || !trimmed.chars().all(|ch| ch.is_ascii_alphabetic()) {
            return Err(fail("default_country must be a 2-letter ISO code"));
        }
    }
    let mut sets: Vec<String> = vec![];
    let mut vals: Vec<sea_orm::Value> = vec![];
    let mut push = |col: &str, v: sea_orm::Value| {
        vals.push(v);
        sets.push(format!("{col} = ${}", vals.len()));
    };
    if let Some(n) = patch.name {
        let trimmed = n.trim().to_string();
        if trimmed.is_empty() {
            return Err(fail("channel name cannot be empty"));
        }
        push("name", trimmed.into());
    }
    if let Some(a) = patch.is_active {
        push("is_active", a.into());
    }
    if let Some(c) = patch.default_country {
        push("default_country", c.trim().to_ascii_uppercase().into());
    }
    if let Some(s) = patch.allocation_strategy {
        push("allocation_strategy", s.into());
    }
    if let Some(c) = patch.auto_confirm {
        push("automatically_confirm_all_new_orders", c.into());
    }
    if sets.is_empty() {
        return Err(fail("nothing to update"));
    }
    vals.push(row.into());
    let sql = format!(
        "UPDATE channel_channel SET {} WHERE id = ${}",
        sets.join(", "),
        vals.len()
    );
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        sql,
        vals,
    ))
    .await?;
    txn.commit().await?;
    channel_view(db, row).await
}

/// Delete a channel. Refuses when orders or checkouts reference it —
/// financial history is never orphaned (Django blocks this too).
pub async fn delete_channel(db: &DatabaseConnection, slug: &str) -> Result<()> {
    let txn = db.begin().await?;
    let row = lock_channel_id_by_slug(&txn, slug).await?;
    if order_order::Entity::find()
        .select_only()
        .column(order_order::Column::Id)
        .filter(order_order::Column::ChannelId.eq(row))
        .into_tuple::<uuid::Uuid>()
        .one(&txn)
        .await?
        .is_some()
    {
        return Err(fail("cannot delete a channel with orders"));
    }
    if checkout_checkout::Entity::find()
        .select_only()
        .column(checkout_checkout::Column::Token)
        .filter(checkout_checkout::Column::ChannelId.eq(row))
        .into_tuple::<uuid::Uuid>()
        .one(&txn)
        .await?
        .is_some()
    {
        return Err(fail("cannot delete a channel with checkouts"));
    }
    // Drop warehouse-to-shipping-zone links that would lose their last common
    // channel when this channel is removed (Django channel_delete parity).
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM warehouse_warehouse_shipping_zones wz \
         WHERE wz.warehouse_id IN (SELECT warehouse_id FROM warehouse_channelwarehouse WHERE channel_id = $1) \
           AND wz.shippingzone_id IN (SELECT shippingzone_id FROM shipping_shippingzone_channels WHERE channel_id = $1) \
           AND NOT EXISTS ( \
             SELECT 1 FROM warehouse_channelwarehouse cw \
             JOIN shipping_shippingzone_channels szc ON szc.channel_id = cw.channel_id \
             WHERE cw.warehouse_id = wz.warehouse_id \
               AND szc.shippingzone_id = wz.shippingzone_id \
               AND cw.channel_id <> $1 \
           )",
        [row.into()],
    ))
    .await?;
    // Delete FK children before deleting channel_channel.
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM tax_taxconfigurationpercountry WHERE tax_configuration_id IN \
         (SELECT id FROM tax_taxconfiguration WHERE channel_id = $1)",
        [row.into()],
    ))
    .await?;
    for sql in [
        "DELETE FROM tax_taxconfiguration WHERE channel_id = $1",
        "DELETE FROM product_collectionchannellisting WHERE channel_id = $1",
        "DELETE FROM shipping_shippingmethodchannellisting WHERE channel_id = $1",
        "DELETE FROM shipping_shippingzone_channels WHERE channel_id = $1",
        "DELETE FROM warehouse_channelwarehouse WHERE channel_id = $1",
        "DELETE FROM discount_voucherchannellisting WHERE channel_id = $1",
        "DELETE FROM discount_promotionrule_channels WHERE channel_id = $1",
        "DELETE FROM account_group_channels WHERE channel_id = $1",
        "DELETE FROM plugins_pluginconfiguration WHERE channel_id = $1",
    ] {
        txn.execute(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            [row.into()],
        ))
        .await?;
    }
    product_productchannellisting::Entity::delete_many()
        .filter(product_productchannellisting::Column::ChannelId.eq(row))
        .exec(&txn)
        .await?;
    product_productvariantchannellisting::Entity::delete_many()
        .filter(product_productvariantchannellisting::Column::ChannelId.eq(row))
        .exec(&txn)
        .await?;
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM channel_channel WHERE id = $1",
        [row.into()],
    ))
    .await?;
    txn.commit().await?;
    Ok(())
}

/// Publish/unpublish a product on a channel (upserts the listing row).
pub async fn set_product_listing(
    db: &DatabaseConnection,
    channel_slug: &str,
    product_id: i32,
    is_published: bool,
    visible_in_listings: bool,
) -> Result<()> {
    let txn = db.begin().await?;
    let (ch_id, currency) = channel_info(&txn, channel_slug).await?;
    let exists = product_product::Entity::find_by_id(product_id)
        .select_only()
        .column(product_product::Column::Id)
        .into_tuple::<i32>()
        .one(&txn)
        .await?
        .is_some();
    if !exists {
        return Err(fail(format!("product {product_id} not found")));
    }
    let existing = product_productchannellisting::Entity::find()
        .filter(product_productchannellisting::Column::ChannelId.eq(ch_id))
        .filter(product_productchannellisting::Column::ProductId.eq(product_id))
        .lock(LockType::Update)
        .one(&txn)
        .await?;
    match existing {
        Some(row) => {
            let mut am: product_productchannellisting::ActiveModel = row.into();
            am.is_published = Set(is_published);
            am.visible_in_listings = Set(visible_in_listings);
            if is_published {
                am.published_at = Set(Some(chrono::Utc::now().into()));
            }
            am.update(&txn).await?;
        }
        None => {
            product_productchannellisting::ActiveModel {
                published_at: Set(is_published.then(|| chrono::Utc::now().into())),
                is_published: Set(is_published),
                currency: Set(currency),
                channel_id: Set(ch_id),
                product_id: Set(product_id),
                visible_in_listings: Set(visible_in_listings),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    txn.commit().await?;
    Ok(())
}

/// Set a variant's channel price (upserts the listing row, channel currency).
pub async fn set_variant_price(
    db: &DatabaseConnection,
    channel_slug: &str,
    variant_id: i32,
    price: Option<Decimal>,
    cost_price: Option<Decimal>,
) -> Result<()> {
    if let Some(p) = price {
        if p < Decimal::ZERO {
            return Err(fail("price cannot be negative"));
        }
    }
    if let Some(cp) = cost_price {
        if cp < Decimal::ZERO {
            return Err(fail("cost price cannot be negative"));
        }
    }
    let txn = db.begin().await?;
    let (ch_id, currency) = channel_info(&txn, channel_slug).await?;
    let exists = product_productvariant::Entity::find_by_id(variant_id)
        .select_only()
        .column(product_productvariant::Column::Id)
        .into_tuple::<i32>()
        .one(&txn)
        .await?
        .is_some();
    if !exists {
        return Err(fail(format!("variant {variant_id} not found")));
    }
    let existing = product_productvariantchannellisting::Entity::find()
        .filter(product_productvariantchannellisting::Column::ChannelId.eq(ch_id))
        .filter(product_productvariantchannellisting::Column::VariantId.eq(variant_id))
        .lock(LockType::Update)
        .one(&txn)
        .await?;
    match existing {
        Some(row) => {
            let mut am: product_productvariantchannellisting::ActiveModel = row.into();
            if price.is_some() {
                am.price_amount = Set(price);
            }
            if cost_price.is_some() {
                am.cost_price_amount = Set(cost_price);
            }
            am.currency = Set(currency);
            am.update(&txn).await?;
        }
        None => {
            product_productvariantchannellisting::ActiveModel {
                currency: Set(currency),
                channel_id: Set(ch_id),
                variant_id: Set(variant_id),
                price_amount: Set(price),
                cost_price_amount: Set(cost_price),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    txn.commit().await?;
    Ok(())
}

/// Test cleanup: delete a channel created by tests (listings first).
/// Refuses channels that gained orders/checkouts since creation.
pub async fn delete_channel_deep(db: &DatabaseConnection, slug: &str) -> Result<()> {
    delete_channel(db, slug).await
}

/// Full settings patch (Django `ChannelUpdateInput` order/stock/checkout/
/// payment settings + metadata). Column-direct; validated like the header
/// patch. Zones/warehouses ride the link helpers.
#[derive(Default)]
pub struct ChannelSettingsPatch {
    pub auto_confirm: Option<bool>,
    pub auto_fulfill_gift: Option<bool>,
    pub mark_as_paid_strategy: Option<String>,
    pub allow_unpaid_orders: Option<bool>,
    pub expire_orders_after: Option<Option<i32>>,
    pub delete_expired_after: Option<String>,
    pub allocation_strategy: Option<String>,
    pub default_transaction_flow: Option<String>,
    pub use_legacy_checkout_errors: Option<bool>,
    pub auto_complete_checkouts: Option<bool>,
    pub allow_legacy_gift_card: Option<bool>,
    pub release_funds_expired: Option<bool>,
}

/// Apply settings to a channel by slug (Django `channelUpdate` settings).
pub async fn update_channel_settings(
    db: &DatabaseConnection,
    slug: &str,
    patch: ChannelSettingsPatch,
) -> Result<ChannelView> {
    let txn = db.begin().await?;
    let row = lock_channel_id_by_slug(&txn, slug).await?;
    if let Some(s) = &patch.allocation_strategy {
        if !valid_allocation_strategy(s) {
            return Err(fail("unknown allocation strategy"));
        }
    }
    if let Some(s) = &patch.mark_as_paid_strategy {
        if !s.eq_ignore_ascii_case("payment_flow") && !s.eq_ignore_ascii_case("transaction_flow") {
            return Err(fail("unknown mark_as_paid strategy"));
        }
    }
    if let Some(s) = &patch.default_transaction_flow {
        if s != "AUTHORIZATION" && s != "CHARGE" {
            return Err(fail("unknown transaction flow strategy"));
        }
    }
    let mut sets: Vec<String> = vec![];
    let mut vals: Vec<sea_orm::Value> = vec![];
    let mut push = |col: &str, v: sea_orm::Value| {
        vals.push(v);
        if col == "delete_expired_orders_after" {
            sets.push(format!("{col} = ${}::interval", vals.len()));
        } else {
            sets.push(format!("{col} = ${}", vals.len()));
        }
    };
    if let Some(x) = patch.auto_confirm {
        push("automatically_confirm_all_new_orders", x.into());
    }
    if let Some(x) = patch.auto_fulfill_gift {
        push("automatically_fulfill_non_shippable_gift_card", x.into());
    }
    if let Some(s) = patch.mark_as_paid_strategy {
        push("order_mark_as_paid_strategy", s.to_ascii_lowercase().into());
    }
    if let Some(x) = patch.allow_unpaid_orders {
        push("allow_unpaid_orders", x.into());
    }
    if let Some(x) = patch.expire_orders_after {
        match x {
            Some(v) if v < 0 => {
                return Err(fail("expireOrdersAfter cannot be negative"));
            }
            Some(0) | None => push("expire_orders_after", Option::<i32>::None.into()),
            Some(v) => push("expire_orders_after", Some(v).into()),
        }
    }
    if let Some(s) = patch.delete_expired_after {
        let trimmed = s.trim();
        let interval_str = if let Ok(days) = trimmed.parse::<i32>() {
            if !(1..=120).contains(&days) {
                return Err(fail(
                    "deleteExpiredOrdersAfter must be between 1 and 120 days",
                ));
            }
            format!("{days} days")
        } else {
            if trimmed.is_empty() {
                return Err(fail("deleteExpiredOrdersAfter cannot be empty"));
            }
            trimmed.to_string()
        };
        push("delete_expired_orders_after", interval_str.into());
    }
    if let Some(s) = patch.allocation_strategy {
        push("allocation_strategy", s.into());
    }
    if let Some(s) = patch.default_transaction_flow {
        push("default_transaction_flow_strategy", s.into());
    }
    if let Some(x) = patch.use_legacy_checkout_errors {
        push("use_legacy_error_flow_for_checkout", x.into());
    }
    if let Some(x) = patch.auto_complete_checkouts {
        push("automatically_complete_fully_paid_checkouts", x.into());
    }
    if let Some(x) = patch.allow_legacy_gift_card {
        push("allow_legacy_gift_card_use", x.into());
    }
    if let Some(x) = patch.release_funds_expired {
        push("release_funds_for_expired_checkouts", x.into());
    }
    if sets.is_empty() {
        return Err(fail("nothing to update"));
    }
    vals.push(row.into());
    let sql = format!(
        "UPDATE channel_channel SET {} WHERE id = ${}",
        sets.join(", "),
        vals.len()
    );
    txn.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        sql,
        vals,
    ))
    .await?;
    txn.commit().await?;
    channel_view(db, row).await
}

/// Attach shipping zones to a channel (Django `addShippingZones`).
pub async fn add_channel_zones(
    db: &DatabaseConnection,
    channel_id: i32,
    zone_ids: &[i32],
) -> Result<()> {
    let txn = db.begin().await?;
    let ch_exists = txn
        .query_one(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id FROM channel_channel WHERE id = $1 FOR UPDATE",
            [channel_id.into()],
        ))
        .await?
        .is_some();
    if !ch_exists {
        return Err(fail(format!("channel {channel_id} not found")));
    }
    let mut seen = std::collections::HashSet::new();
    for zid in zone_ids {
        if !seen.insert(*zid) {
            continue;
        }
        let z_exists = txn
            .query_one(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id FROM shipping_shippingzone WHERE id = $1",
                [(*zid).into()],
            ))
            .await?
            .is_some();
        if !z_exists {
            return Err(fail(format!("shipping zone {zid} not found")));
        }
        let exists = shipping_shippingzone_channels::Entity::find()
            .filter(shipping_shippingzone_channels::Column::ShippingzoneId.eq(*zid))
            .filter(shipping_shippingzone_channels::Column::ChannelId.eq(channel_id))
            .one(&txn)
            .await?
            .is_some();
        if !exists {
            shipping_shippingzone_channels::ActiveModel {
                shippingzone_id: Set(*zid),
                channel_id: Set(channel_id),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    txn.commit().await?;
    Ok(())
}
