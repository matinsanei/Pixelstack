//! Draft orders on Django's `order_order` / `order_orderline` tables.
//!
//! Mirrors `saleor/graphql/order/mutations/draft_order_{create,update,
//! complete,delete}.py` (v1 subset, staff flows):
//! - create: `status = "draft"`, `origin = "draft"`, number from the same
//!   `order_order_number_seq` Django uses; lines priced from the channel
//!   listing unless a custom staff price is given;
//! - edit (add / set-quantity / remove) only on drafts — anything else is
//!   "The order is not draft.";
//! - complete: draft + ≥1 line + sufficient free stock, then allocate
//!   (`warehouse_allocation` rows + `quantity_allocated` bumps, Django's
//!   `allocate_stocks` semantics for `track_inventory` variants) and flip to
//!   `unfulfilled` / `unconfirmed` by the channel flag;
//! - events `draft_created` / `added_products` / `removed_products` /
//!   `placed_from_draft` are written to `order_orderevent`.

use chrono::Utc;
use rust_decimal::Decimal;
use saleor_rustify_core::draft as domain;
use sea_orm::{
    sea_query::LockType, ActiveModelTrait, ColumnTrait, ConnectionTrait, DatabaseConnection,
    EntityTrait, PaginatorTrait, QueryFilter, QueryOrder, QuerySelect, Set, TransactionTrait,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    catalog::{channel_info, checkout_pricing},
    entities::{
        channel_channel, order_order, order_orderevent, order_orderline,
        product_productvariant, product_productvariantchannellisting, warehouse_allocation,
        warehouse_stock,
    },
    order_store::{create_line_row, get_order_rows, next_number, variant_details, OrderHeader},
    DbError, Result,
};

/// Event types — mirrors `OrderEvents` in `saleor/order/__init__.py`.
pub mod events {
    pub const DRAFT_CREATED: &str = "draft_created";
    pub const ADDED_PRODUCTS: &str = "added_products";
    pub const REMOVED_PRODUCTS: &str = "removed_products";
    pub const PLACED_FROM_DRAFT: &str = "placed_from_draft";
}

fn fail(msg: impl Into<String>) -> DbError {
    DbError::Draft(msg.into())
}

pub struct DraftLineInput {
    pub variant_id: i32,
    pub quantity: i32,
    pub custom_price: Option<Decimal>,
    pub force_new_line: bool,
}

#[derive(Debug)]
pub struct DraftOrderView {
    pub id: Uuid,
    pub number: i32,
    pub status: String,
    pub currency: String,
    pub total_gross: Decimal,
    pub lines_count: i32,
}

async fn write_event(
    txn: &impl ConnectionTrait,
    order_id: Uuid,
    event_type: &str,
    parameters: serde_json::Value,
    user_id: Option<i32>,
) -> Result<()> {
    order_orderevent::ActiveModel {
        date: Set(Utc::now().into()),
        r#type: Set(event_type.to_string()),
        user_id: Set(user_id),
        parameters: Set(parameters),
        order_id: Set(order_id),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    Ok(())
}

async fn draft_row(
    txn: &impl ConnectionTrait,
    order_id: Uuid,
) -> Result<order_order::Model> {
    let row = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    domain::require_draft(&row.status).map_err(|e| fail(e.to_string()))?;
    Ok(row)
}

/// Recompute header totals from lines + shipping prices.
async fn recalc_totals(txn: &impl ConnectionTrait, order_id: Uuid) -> Result<Decimal> {
    let lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(txn)
        .await?;
    let subtotal_net: Decimal = lines.iter().map(|l| l.total_price_net_amount).sum();
    let subtotal_gross: Decimal = lines.iter().map(|l| l.total_price_gross_amount).sum();
    let undisc_sub_net: Decimal = lines
        .iter()
        .map(|l| l.undiscounted_total_price_net_amount)
        .sum();
    let undisc_sub_gross: Decimal = lines
        .iter()
        .map(|l| l.undiscounted_total_price_gross_amount)
        .sum();
    let count = lines.len() as i32;
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    let ship_net = order.shipping_price_net_amount;
    let ship_gross = order.shipping_price_gross_amount;
    let undisc_ship_net = if order.undiscounted_base_shipping_price_amount == Decimal::ZERO
        && ship_net > Decimal::ZERO
    {
        ship_net
    } else {
        order.undiscounted_base_shipping_price_amount
    };
    let undisc_ship_gross = if order.undiscounted_base_shipping_price_amount == Decimal::ZERO
        && ship_gross > Decimal::ZERO
    {
        ship_gross
    } else {
        order.undiscounted_base_shipping_price_amount
    };
    let total_net = subtotal_net + ship_net;
    let total_gross = subtotal_gross + ship_gross;
    let mut am: order_order::ActiveModel = order.into();
    am.total_net_amount = Set(total_net);
    am.total_gross_amount = Set(total_gross);
    am.undiscounted_total_net_amount = Set(undisc_sub_net + undisc_ship_net);
    am.undiscounted_total_gross_amount = Set(undisc_sub_gross + undisc_ship_gross);
    am.subtotal_net_amount = Set(subtotal_net);
    am.subtotal_gross_amount = Set(subtotal_gross);
    am.base_subtotal_amount = Set(subtotal_net);
    am.base_total_amount = Set(total_net);
    am.lines_count = Set(count);
    am.updated_at = Set(Utc::now().into());
    am.update(txn).await?;
    let non_ship_disc: Decimal = {
        use crate::entities::{discount_orderdiscount, discount_voucher};
        let ds = discount_orderdiscount::Entity::find()
            .filter(discount_orderdiscount::Column::OrderId.eq(order_id))
            .all(txn)
            .await?;
        let mut sum = Decimal::ZERO;
        for d in ds {
            let is_ship = if let Some(vid) = d.voucher_id {
                discount_voucher::Entity::find_by_id(vid)
                    .select_only()
                    .column(discount_voucher::Column::Type)
                    .into_tuple::<String>()
                    .one(txn)
                    .await?
                    .as_deref()
                    == Some("shipping")
            } else {
                false
            };
            if !is_ship {
                sum += d.amount_value;
            }
        }
        sum
    };
    crate::order_ops::apply_flat_rate_order_taxes(txn, order_id, non_ship_disc).await?;
    let taxed_total = order_order::Entity::find_by_id(order_id)
        .select_only()
        .column(order_order::Column::TotalGrossAmount)
        .into_tuple::<Decimal>()
        .one(txn)
        .await?
        .unwrap_or(total_gross);
    Ok(taxed_total)
}

/// Insert one draft line, resolving the unit price (custom staff price wins,
/// otherwise the channel listing — Django's `OrderLineData` price logic).
async fn insert_line(
    txn: &impl ConnectionTrait,
    order_id: Uuid,
    channel_id: i32,
    currency: &str,
    input: &DraftLineInput,
    pricing: &std::collections::HashMap<i32, (saleor_rustify_core::money::Money, String)>,
    details: &std::collections::HashMap<i32, crate::order_store::VariantDetail>,
) -> Result<Uuid> {
    if input.quantity < 1 {
        return Err(fail("line quantity must be positive"));
    }
    let detail = details
        .get(&input.variant_id)
        .ok_or_else(|| fail(format!("variant {} not found", input.variant_id)))?;
    let unit = match input.custom_price {
        // A staff-supplied price is authoritative, including for a variant
        // listed in the channel with a NULL price (omitted from `pricing`),
        // but the variant must still have a listing in the order channel.
        Some(custom) => {
            if !pricing.contains_key(&input.variant_id) {
                let listed = product_productvariantchannellisting::Entity::find()
                    .select_only()
                    .column(product_productvariantchannellisting::Column::Id)
                    .filter(
                        product_productvariantchannellisting::Column::VariantId
                            .eq(input.variant_id),
                    )
                    .filter(
                        product_productvariantchannellisting::Column::ChannelId.eq(channel_id),
                    )
                    .into_tuple::<i32>()
                    .one(txn)
                    .await?
                    .is_some();
                if !listed {
                    return Err(fail(format!(
                        "variant {} is not listed in this channel",
                        input.variant_id
                    )));
                }
            }
            custom
        }
        None => {
            let (listed, _) = pricing.get(&input.variant_id).ok_or_else(|| {
                fail(format!(
                    "variant {} is not listed in this channel",
                    input.variant_id
                ))
            })?;
            listed.amount
        }
    };
    if unit < Decimal::ZERO {
        return Err(fail("line price cannot be negative"));
    }
    create_line_row(txn, order_id, detail, input.quantity, unit, currency).await
}

/// Create a draft order with lines. Returns the view.
pub async fn create_draft(
    db: &DatabaseConnection,
    channel_slug: &str,
    email: &str,
    user_id: Option<i32>,
    lines: Vec<DraftLineInput>,
    actor_id: Option<i32>,
) -> Result<DraftOrderView> {
    if lines.is_empty() {
        return Err(fail("draft order needs at least one line"));
    }
    let (ch_id, currency) = channel_info(db, channel_slug).await?;
    let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
    let pricing = checkout_pricing(db, channel_slug, &vids).await?;
    let details = variant_details(db, &vids).await?;

    let txn = db.begin().await?;
    let id = Uuid::new_v4();
    let number = next_number(&txn).await?;
    let t = Utc::now();
    order_order::ActiveModel {
        id: Set(id),
        number: Set(number),
        created_at: Set(t.into()),
        updated_at: Set(t.into()),
        status: Set("draft".to_string()),
        authorize_status: Set("none".to_string()),
        charge_status: Set("none".to_string()),
        origin: Set("draft".to_string()),
        checkout_token: Set(String::new()),
        channel_id: Set(ch_id),
        currency: Set(currency.clone()),
        user_email: Set(email.to_string()),
        user_id: Set(user_id),
        language_code: Set("en".to_string()),
        display_gross_prices: Set(true),
        customer_note: Set(String::new()),
        weight: Set(0.0),
        total_net_amount: Set(Decimal::ZERO),
        total_gross_amount: Set(Decimal::ZERO),
        undiscounted_total_net_amount: Set(Decimal::ZERO),
        undiscounted_total_gross_amount: Set(Decimal::ZERO),
        subtotal_net_amount: Set(Decimal::ZERO),
        subtotal_gross_amount: Set(Decimal::ZERO),
        total_charged_amount: Set(Decimal::ZERO),
        total_authorized_amount: Set(Decimal::ZERO),
        base_subtotal_amount: Set(Decimal::ZERO),
        base_total_amount: Set(Decimal::ZERO),
        shipping_price_net_amount: Set(Decimal::ZERO),
        shipping_price_gross_amount: Set(Decimal::ZERO),
        base_shipping_price_amount: Set(Decimal::ZERO),
        undiscounted_base_shipping_price_amount: Set(Decimal::ZERO),
        lines_count: Set(0),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        shipping_tax_class_metadata: Set(json!({})),
        shipping_tax_class_private_metadata: Set(json!({})),
        search_document: Set(String::new()),
        use_old_id: Set(false),
        should_refresh_prices: Set(true),
        tax_exemption: Set(false),
        tracking_client_id: Set(String::new()),
        ..Default::default()
    }
    .insert(&txn)
    .await?;

    for line in &lines {
        // Draft create merges same-variant lines (no force flag on create).
        insert_line(&txn, id, ch_id, &currency, line, &pricing, &details).await?;
    }
    let total = recalc_totals(&txn, id).await?;
    write_event(&txn, id, events::DRAFT_CREATED, json!({}), actor_id).await?;
    txn.commit().await?;
    Ok(DraftOrderView {
        id,
        number,
        status: "draft".to_string(),
        currency,
        total_gross: total,
        lines_count: lines.len() as i32,
    })
}

/// Add lines to a draft (merges same-variant lines unless `force_new_line`).
pub async fn add_lines(
    db: &DatabaseConnection,
    order_id: Uuid,
    channel_slug: &str,
    lines: Vec<DraftLineInput>,
    actor_id: Option<i32>,
) -> Result<DraftOrderView> {
    if lines.is_empty() {
        return Err(fail("no lines to add"));
    }
    let (ch_id, _) = channel_info(db, channel_slug).await?;
    let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
    let pricing = checkout_pricing(db, channel_slug, &vids).await?;
    let details = variant_details(db, &vids).await?;

    let txn = db.begin().await?;
    let row = draft_row(&txn, order_id).await?;
    if row.channel_id != ch_id {
        return Err(fail("order belongs to a different channel"));
    }
    for input in &lines {
        if input.quantity < 1 {
            return Err(fail("line quantity must be positive"));
        }
        let mut merged = false;
        if !input.force_new_line && input.custom_price.is_none() {
            // Merge into the first same-variant line (Django's default matching).
            let existing = order_orderline::Entity::find()
                .filter(order_orderline::Column::OrderId.eq(order_id))
                .filter(order_orderline::Column::VariantId.eq(input.variant_id))
                .order_by_asc(order_orderline::Column::CreatedAt)
                .one(&txn)
                .await?;
            if let Some(line) = existing {
                let qty = line.quantity + input.quantity;
                let qty_d = Decimal::from(qty);
                let unit_net = line.unit_price_net_amount;
                let unit_gross = line.unit_price_gross_amount;
                let undisc_net = line.undiscounted_unit_price_net_amount;
                let undisc_gross = line.undiscounted_unit_price_gross_amount;
                let mut lam: order_orderline::ActiveModel = line.into();
                lam.quantity = Set(qty);
                lam.total_price_net_amount = Set(unit_net * qty_d);
                lam.total_price_gross_amount = Set(unit_gross * qty_d);
                lam.undiscounted_total_price_net_amount = Set(undisc_net * qty_d);
                lam.undiscounted_total_price_gross_amount = Set(undisc_gross * qty_d);
                lam.update(&txn).await?;
                merged = true;
            }
        }
        if !merged {
            insert_line(&txn, order_id, ch_id, &row.currency, input, &pricing, &details).await?;
        }
    }
    let total = recalc_totals(&txn, order_id).await?;
    write_event(
        &txn,
        order_id,
        events::ADDED_PRODUCTS,
        json!({"lines_added": lines.len()}),
        actor_id,
    )
    .await?;
    txn.commit().await?;
    view_of(db, order_id, total).await
}

/// Set a draft line's quantity.
pub async fn set_line_quantity(
    db: &DatabaseConnection,
    order_id: Uuid,
    line_id: Uuid,
    quantity: i32,
) -> Result<DraftOrderView> {
    if quantity < 1 {
        return Err(fail("line quantity must be positive"));
    }
    let txn = db.begin().await?;
    draft_row(&txn, order_id).await?;
    let line = order_orderline::Entity::find_by_id(line_id)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order line not found"))?;
    if line.order_id != order_id {
        return Err(fail("order line does not belong to this order"));
    }
    let qty_d = Decimal::from(quantity);
    let unit_net = line.unit_price_net_amount;
    let unit_gross = line.unit_price_gross_amount;
    let undisc_net = line.undiscounted_unit_price_net_amount;
    let undisc_gross = line.undiscounted_unit_price_gross_amount;
    let mut lam: order_orderline::ActiveModel = line.into();
    lam.quantity = Set(quantity);
    lam.total_price_net_amount = Set(unit_net * qty_d);
    lam.total_price_gross_amount = Set(unit_gross * qty_d);
    lam.undiscounted_total_price_net_amount = Set(undisc_net * qty_d);
    lam.undiscounted_total_price_gross_amount = Set(undisc_gross * qty_d);
    lam.update(&txn).await?;
    let total = recalc_totals(&txn, order_id).await?;
    txn.commit().await?;
    view_of(db, order_id, total).await
}

/// Remove a line from a draft.
pub async fn remove_line(
    db: &DatabaseConnection,
    order_id: Uuid,
    line_id: Uuid,
    actor_id: Option<i32>,
) -> Result<DraftOrderView> {
    let txn = db.begin().await?;
    draft_row(&txn, order_id).await?;
    let line = order_orderline::Entity::find_by_id(line_id)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order line not found"))?;
    if line.order_id != order_id {
        return Err(fail("order line does not belong to this order"));
    }
    // Delete line discounts, preorder allocations, and release stock allocations before deleting the line.
    crate::entities::discount_orderlinediscount::Entity::delete_many()
        .filter(crate::entities::discount_orderlinediscount::Column::LineId.eq(line_id))
        .exec(&txn)
        .await?;
    crate::entities::warehouse_preorderallocation::Entity::delete_many()
        .filter(crate::entities::warehouse_preorderallocation::Column::OrderLineId.eq(line_id))
        .exec(&txn)
        .await?;
    let allocs = warehouse_allocation::Entity::find()
        .filter(warehouse_allocation::Column::OrderLineId.eq(line_id))
        .all(&txn)
        .await?;
    for a in &allocs {
        if let Some(s) = warehouse_stock::Entity::find_by_id(a.stock_id)
            .lock(LockType::Update)
            .one(&txn)
            .await?
        {
            let mut sam: warehouse_stock::ActiveModel = s.clone().into();
            sam.quantity_allocated = Set((s.quantity_allocated - a.quantity_allocated).max(0));
            sam.update(&txn).await?;
        }
        warehouse_allocation::Entity::delete_by_id(a.id)
            .exec(&txn)
            .await?;
    }
    order_orderline::Entity::delete_by_id(line_id).exec(&txn).await?;
    // If no remaining line requires shipping, clear shipping method and prices before recalculating totals.
    let still_needs_shipping = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .filter(order_orderline::Column::IsShippingRequired.eq(true))
        .count(&txn)
        .await?
        > 0;
    if !still_needs_shipping {
        if let Some(order) = order_order::Entity::find_by_id(order_id)
            .lock(LockType::Update)
            .one(&txn)
            .await?
        {
            let mut am: order_order::ActiveModel = order.into();
            am.shipping_method_id = Set(None);
            am.shipping_method_name = Set(None);
            am.shipping_method_metadata = Set(None);
            am.shipping_method_private_metadata = Set(None);
            am.base_shipping_price_amount = Set(Decimal::ZERO);
            am.shipping_price_net_amount = Set(Decimal::ZERO);
            am.shipping_price_gross_amount = Set(Decimal::ZERO);
            am.undiscounted_base_shipping_price_amount = Set(Decimal::ZERO);
            am.update(&txn).await?;
        }
    }
    let total = recalc_totals(&txn, order_id).await?;
    write_event(&txn, order_id, events::REMOVED_PRODUCTS, json!({}), actor_id).await?;
    txn.commit().await?;
    view_of(db, order_id, total).await
}

async fn view_of(db: &DatabaseConnection, order_id: Uuid, total: Decimal) -> Result<DraftOrderView> {
    let (header, _) = get_order_rows(db, order_id)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    Ok(DraftOrderView {
        id: header.id,
        number: header.number,
        status: header.status,
        currency: header.currency,
        total_gross: total,
        lines_count: header_lines_count(db, order_id).await?,
    })
}

async fn header_lines_count(db: &impl sea_orm::ConnectionTrait, order_id: Uuid) -> Result<i32> {
    Ok(order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(db)
        .await?
        .len() as i32)
}

/// Allocate stock for one line across warehouses, most-free first.
/// Mirrors `allocate_stocks`: writes `warehouse_allocation` rows and bumps
/// `quantity_allocated`; raises when free stock falls short.
/// When `allowed_warehouses` is `Some`, only stocks in those warehouses are
/// eligible (matching `use_legacy_shipping_zone_stock_availability`).
async fn allocate_line(
    txn: &impl ConnectionTrait,
    line: &order_orderline::Model,
    track_inventory: bool,
    allowed_warehouses: Option<&std::collections::HashSet<Uuid>>,
) -> Result<()> {
    if !track_inventory {
        return Ok(());
    }
    let vid = match line.variant_id {
        Some(v) => v,
        None => return Ok(()), // lines without variants carry no stock
    };
    let mut stocks = warehouse_stock::Entity::find()
        .filter(warehouse_stock::Column::ProductVariantId.eq(vid))
        .order_by_asc(warehouse_stock::Column::Id)
        .lock(LockType::Update)
        .all(txn)
        .await?;
    if let Some(allowed) = allowed_warehouses {
        stocks.retain(|s| allowed.contains(&s.warehouse_id));
    }
    // Compute live allocated quantities from `warehouse_allocation` (matching
    // Django `saleor/warehouse/management.py::allocate_stocks`, avoiding drift
    // from stale `warehouse_stock.quantity_allocated` values).
    let stock_ids: Vec<i32> = stocks.iter().map(|s| s.id).collect();
    let mut alloc_sums: std::collections::HashMap<i32, i32> = Default::default();
    if !stock_ids.is_empty() {
        let rows = warehouse_allocation::Entity::find()
            .filter(warehouse_allocation::Column::StockId.is_in(stock_ids))
            .select_only()
            .column(warehouse_allocation::Column::StockId)
            .column(warehouse_allocation::Column::QuantityAllocated)
            .into_tuple::<(i32, i32)>()
            .all(txn)
            .await?;
        for (sid, q) in rows {
            *alloc_sums.entry(sid).or_insert(0) += q;
        }
    }
    let mut stocks: Vec<(warehouse_stock::Model, i32)> = stocks
        .into_iter()
        .map(|s| {
            let live_alloc = alloc_sums.get(&s.id).copied().unwrap_or(0);
            (s, live_alloc)
        })
        .collect();
    // Most-free first, deterministic by stock id on ties.
    stocks.sort_by(|(a, aa), (b, ba)| {
        (b.quantity - ba)
            .cmp(&(a.quantity - aa))
            .then(a.id.cmp(&b.id))
    });
    let mut need = line.quantity;
    for (s, live_alloc) in &stocks {
        if need <= 0 {
            break;
        }
        let free = s.quantity - *live_alloc;
        if free <= 0 {
            continue;
        }
        let take = free.min(need);
        warehouse_allocation::ActiveModel {
            quantity_allocated: Set(take),
            stock_id: Set(s.id),
            order_line_id: Set(line.id),
            ..Default::default()
        }
        .insert(txn)
        .await?;
        let mut sam: warehouse_stock::ActiveModel = s.clone().into();
        sam.quantity_allocated = Set(*live_alloc + take);
        sam.update(txn).await?;
        need -= take;
    }
    if need > 0 {
        return Err(DbError::Draft(format!(
            "insufficient stock for variant {vid} line {}: short by {need}",
            line.id
        )));
    }
    Ok(())
}

fn same_address(
    a: &crate::entities::account_address::Model,
    b: &crate::entities::account_address::Model,
) -> bool {
    a.first_name == b.first_name
        && a.last_name == b.last_name
        && a.company_name == b.company_name
        && a.street_address_1 == b.street_address_1
        && a.street_address_2 == b.street_address_2
        && a.city == b.city
        && a.postal_code == b.postal_code
        && a.country == b.country
        && a.country_area == b.country_area
        && a.phone == b.phone
        && a.city_area == b.city_area
}

/// Copy an address row without re-validation and attach it to `user_id`
/// via `account_user_addresses` (mirrors Django `store_user_address`).
async fn save_address_copy_for_user(
    txn: &impl ConnectionTrait,
    user_id: i32,
    src: &crate::entities::account_address::Model,
) -> Result<()> {
    let copied = crate::entities::account_address::ActiveModel {
        first_name: Set(src.first_name.clone()),
        last_name: Set(src.last_name.clone()),
        company_name: Set(src.company_name.clone()),
        street_address_1: Set(src.street_address_1.clone()),
        street_address_2: Set(src.street_address_2.clone()),
        city: Set(src.city.clone()),
        city_area: Set(src.city_area.clone()),
        postal_code: Set(src.postal_code.clone()),
        country: Set(src.country.clone()),
        country_area: Set(src.country_area.clone()),
        phone: Set(src.phone.clone()),
        metadata: Set(src.metadata.clone()),
        private_metadata: Set(src.private_metadata.clone()),
        validation_skipped: Set(src.validation_skipped),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    crate::entities::account_user_addresses::ActiveModel {
        user_id: Set(user_id),
        address_id: Set(copied.id),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    Ok(())
}

/// Complete a draft: validate channel, voucher, variant availability,
/// shipping zone, product purchase availability, allocate stock / preorders,
/// denormalize shipping method metadata, save draft addresses, record
/// once-per-customer voucher usage, flip status, emit placed/confirmed events,
/// update search_vector, deactivate single-use voucher, and clear draft price
/// expiry. Mirrors `DraftOrderComplete.perform_mutation`.
pub async fn complete_draft(
    db: &DatabaseConnection,
    order_id: Uuid,
    actor_id: Option<i32>,
) -> Result<OrderHeader> {
    use sea_orm::Statement;
    let txn = db.begin().await?;
    let mut row = draft_row(&txn, order_id).await?;
    let lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(&txn)
        .await?;
    if lines.is_empty() {
        return Err(fail("cannot complete a draft order with no lines"));
    }
    // Validate channel active BEFORE stock allocation (matches Django order).
    // Slim select: avoid decoding `channel_channel.delete_expired_orders_after` (INTERVAL).
    let (ch_is_active, ch_auto_confirm): (bool, Option<bool>) =
        channel_channel::Entity::find_by_id(row.channel_id)
            .select_only()
            .column(channel_channel::Column::IsActive)
            .column(channel_channel::Column::AutomaticallyConfirmAllNewOrders)
            .into_tuple::<(bool, Option<bool>)>()
            .one(&txn)
            .await?
            .ok_or_else(|| fail("channel not found"))?;
    if !ch_is_active {
        return Err(fail("Cannot complete order with inactive channel."));
    }
    // Resolve customer email (fall back to linked user's email if order.user_email is blank).
    let customer_email = if !row.user_email.trim().is_empty() {
        row.user_email.trim().to_string()
    } else if let Some(uid) = row.user_id {
        crate::entities::account_user::Entity::find_by_id(uid)
            .select_only()
            .column(crate::entities::account_user::Column::Email)
            .into_tuple::<String>()
            .one(&txn)
            .await?
            .unwrap_or_default()
            .trim()
            .to_string()
    } else {
        String::new()
    };
    // Validate voucher BEFORE stock allocation.
    let mut once_per_customer_code_id: Option<Uuid> = None;
    if let Some(code) = row.voucher_code.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        // Check channel listing first, then check apply_once_per_customer email requirement.
        let code_row = crate::entities::discount_vouchercode::Entity::find()
            .filter(crate::entities::discount_vouchercode::Column::Code.eq(code))
            .lock(LockType::Update)
            .one(&txn)
            .await?;
        let Some(code_row) = code_row else {
            return Err(fail(format!("invalid voucher: voucher code {code} not found")));
        };
        let in_ch = crate::entities::discount_voucherchannellisting::Entity::find()
            .filter(crate::entities::discount_voucherchannellisting::Column::VoucherId.eq(code_row.voucher_id))
            .filter(crate::entities::discount_voucherchannellisting::Column::ChannelId.eq(row.channel_id))
            .one(&txn)
            .await?;
        if in_ch.is_none() {
            return Err(fail("invalid voucher: voucher not available on channel"));
        }
        let v_meta: Option<(bool, bool)> = crate::entities::discount_voucher::Entity::find_by_id(code_row.voucher_id)
            .select_only()
            .column(crate::entities::discount_voucher::Column::SingleUse)
            .column(crate::entities::discount_voucher::Column::ApplyOncePerCustomer)
            .into_tuple::<(bool, bool)>()
            .one(&txn)
            .await?;
        let (is_single_use, once_per_customer) = v_meta.unwrap_or((false, false));
        if once_per_customer {
            if customer_email.is_empty() {
                return Err(fail("invalid voucher: customer email required"));
            }
            once_per_customer_code_id = Some(code_row.id);
        }
        // Single-use codes may already be deactivated when reserved by this draft.
        if !code_row.is_active && !is_single_use {
            return Err(fail("invalid voucher: voucher code inactive"));
        }
        let v_dates: Option<(chrono::DateTime<chrono::FixedOffset>, Option<chrono::DateTime<chrono::FixedOffset>>, Option<i32>)> =
            crate::entities::discount_voucher::Entity::find_by_id(code_row.voucher_id)
                .select_only()
                .column(crate::entities::discount_voucher::Column::StartDate)
                .column(crate::entities::discount_voucher::Column::EndDate)
                .column(crate::entities::discount_voucher::Column::UsageLimit)
                .into_tuple()
                .one(&txn)
                .await?;
        if let Some((start, end, limit)) = v_dates {
            let now: chrono::DateTime<chrono::FixedOffset> = Utc::now().into();
            if start > now {
                return Err(fail("invalid voucher: voucher not started"));
            }
            if let Some(end) = end {
                if end < now {
                    return Err(fail("invalid voucher: voucher expired"));
                }
            }
            if !is_single_use {
                if let Some(limit) = limit {
                    if code_row.used >= limit {
                        return Err(fail("invalid voucher: voucher usage limit reached"));
                    }
                }
            }
        }
    } else if let Some(vid) = row.voucher_id {
        let in_ch = crate::entities::discount_voucherchannellisting::Entity::find()
            .filter(crate::entities::discount_voucherchannellisting::Column::VoucherId.eq(vid))
            .filter(crate::entities::discount_voucherchannellisting::Column::ChannelId.eq(row.channel_id))
            .one(&txn)
            .await?;
        if in_ch.is_none() {
            return Err(fail("invalid voucher: voucher not available on channel"));
        }
        let v_meta: Option<(
            bool,
            chrono::DateTime<chrono::FixedOffset>,
            Option<chrono::DateTime<chrono::FixedOffset>>,
        )> = crate::entities::discount_voucher::Entity::find_by_id(vid)
            .select_only()
            .column(crate::entities::discount_voucher::Column::ApplyOncePerCustomer)
            .column(crate::entities::discount_voucher::Column::StartDate)
            .column(crate::entities::discount_voucher::Column::EndDate)
            .into_tuple()
            .one(&txn)
            .await?;
        if let Some((once_per_customer, start, end)) = v_meta {
            if once_per_customer && customer_email.is_empty() {
                return Err(fail("invalid voucher: customer email required"));
            }
            let now: chrono::DateTime<chrono::FixedOffset> = Utc::now().into();
            if start > now {
                return Err(fail("invalid voucher: voucher not started"));
            }
            if let Some(end) = end {
                if end < now {
                    return Err(fail("invalid voucher: voucher expired"));
                }
            }
        }
    }
    let vids: Vec<i32> = lines.iter().filter_map(|l| l.variant_id).collect();
    // Validate every variant is listed in this channel BEFORE stock allocation.
    let mut listing_info_by_variant: std::collections::HashMap<i32, (i32, Option<i32>)> =
        Default::default();
    if !vids.is_empty() {
        let listed_rows: Vec<(i32, i32, Option<i32>)> =
            product_productvariantchannellisting::Entity::find()
                .filter(product_productvariantchannellisting::Column::ChannelId.eq(row.channel_id))
                .filter(product_productvariantchannellisting::Column::VariantId.is_in(vids.clone()))
                .select_only()
                .column(product_productvariantchannellisting::Column::VariantId)
                .column(product_productvariantchannellisting::Column::Id)
                .column(product_productvariantchannellisting::Column::PreorderQuantityThreshold)
                .into_tuple::<(i32, i32, Option<i32>)>()
                .all(&txn)
                .await?;
        for (vid, lid, threshold) in listed_rows {
            listing_info_by_variant.insert(vid, (lid, threshold));
        }
        for v in &vids {
            if !listing_info_by_variant.contains_key(v) {
                return Err(fail(format!("variant {v} is not available in channel")));
            }
        }
    }
    // Load variant track_inventory, preorder flags, and product_id.
    struct VarMeta {
        track_inventory: bool,
        is_preorder: bool,
        preorder_end_date: Option<chrono::DateTime<chrono::FixedOffset>>,
        preorder_global_threshold: Option<i32>,
        product_id: i32,
    }
    let var_meta: std::collections::HashMap<i32, VarMeta> = if vids.is_empty() {
        Default::default()
    } else {
        product_productvariant::Entity::find()
            .filter(product_productvariant::Column::Id.is_in(vids.clone()))
            .select_only()
            .column(product_productvariant::Column::Id)
            .column(product_productvariant::Column::TrackInventory)
            .column(product_productvariant::Column::IsPreorder)
            .column(product_productvariant::Column::PreorderEndDate)
            .column(product_productvariant::Column::PreorderGlobalThreshold)
            .column(product_productvariant::Column::ProductId)
            .into_tuple::<(
                i32,
                bool,
                bool,
                Option<chrono::DateTime<chrono::FixedOffset>>,
                Option<i32>,
                i32,
            )>()
            .all(&txn)
            .await?
            .into_iter()
            .map(
                |(
                    id,
                    track_inventory,
                    is_preorder,
                    preorder_end_date,
                    preorder_global_threshold,
                    product_id,
                )| {
                    (
                        id,
                        VarMeta {
                            track_inventory,
                            is_preorder,
                            preorder_end_date,
                            preorder_global_threshold,
                            product_id,
                        },
                    )
                },
            )
            .collect()
    };
    // Validate products are available for purchase in this channel.
    let now_dt: chrono::DateTime<chrono::FixedOffset> = Utc::now().into();
    let pids: Vec<i32> = var_meta.values().map(|m| m.product_id).collect();
    if !pids.is_empty() {
        let avail_map: std::collections::HashMap<i32, Option<chrono::DateTime<chrono::FixedOffset>>> =
            crate::entities::product_productchannellisting::Entity::find()
                .filter(crate::entities::product_productchannellisting::Column::ChannelId.eq(row.channel_id))
                .filter(crate::entities::product_productchannellisting::Column::ProductId.is_in(pids))
                .select_only()
                .column(crate::entities::product_productchannellisting::Column::ProductId)
                .column(crate::entities::product_productchannellisting::Column::AvailableForPurchaseAt)
                .into_tuple::<(i32, Option<chrono::DateTime<chrono::FixedOffset>>)>()
                .all(&txn)
                .await?
                .into_iter()
                .collect();
        for line in &lines {
            if let Some(vid) = line.variant_id {
                if let Some(vm) = var_meta.get(&vid) {
                    if let Some(Some(avail_at)) = avail_map.get(&vm.product_id) {
                        if *avail_at > now_dt {
                            return Err(fail(format!(
                                "product unavailable for purchase: line {}",
                                line.id
                            )));
                        }
                    }
                }
            }
        }
    }
    let shipping_required = lines.iter().any(|l| l.is_shipping_required);
    let mut multi_errs: Vec<String> = vec![];
    // Validate shipping method belongs to a shipping zone assigned to this channel,
    // and capture metadata for denormalization.
    let mut denorm_shipping: Option<(String, serde_json::Value, serde_json::Value)> = None;
    if shipping_required {
        if let Some(smid) = row.shipping_method_id {
            if let Some(sm) = crate::entities::shipping_shippingmethod::Entity::find_by_id(smid)
                .one(&txn)
                .await?
            {
                let in_zone = crate::entities::shipping_shippingzone_channels::Entity::find()
                    .filter(
                        crate::entities::shipping_shippingzone_channels::Column::ShippingzoneId
                            .eq(sm.shipping_zone_id),
                    )
                    .filter(
                        crate::entities::shipping_shippingzone_channels::Column::ChannelId
                            .eq(row.channel_id),
                    )
                    .one(&txn)
                    .await?
                    .is_some();
                if !in_zone {
                    multi_errs.push("shipping method is not applicable".to_string());
                } else {
                    denorm_shipping = Some((sm.name, sm.metadata, sm.private_metadata));
                }
            }
        }
    }
    // Check `use_legacy_shipping_zone_stock_availability` (defaults to true in Saleor 3.23).
    let use_legacy_sz_stock: bool = crate::entities::site_sitesettings::Entity::find()
        .order_by_asc(crate::entities::site_sitesettings::Column::Id)
        .select_only()
        .column(crate::entities::site_sitesettings::Column::UseLegacyShippingZoneStockAvailability)
        .into_tuple::<bool>()
        .one(&txn)
        .await?
        .unwrap_or(true);
    let allowed_warehouses: Option<std::collections::HashSet<Uuid>> = if use_legacy_sz_stock {
        let zone_ids: Vec<i32> = crate::entities::shipping_shippingzone_channels::Entity::find()
            .filter(
                crate::entities::shipping_shippingzone_channels::Column::ChannelId
                    .eq(row.channel_id),
            )
            .select_only()
            .column(crate::entities::shipping_shippingzone_channels::Column::ShippingzoneId)
            .into_tuple::<i32>()
            .all(&txn)
            .await?;
        let set: std::collections::HashSet<Uuid> = if zone_ids.is_empty() {
            std::collections::HashSet::new()
        } else {
            crate::entities::warehouse_warehouse_shipping_zones::Entity::find()
                .filter(
                    crate::entities::warehouse_warehouse_shipping_zones::Column::ShippingzoneId
                        .is_in(zone_ids),
                )
                .select_only()
                .column(crate::entities::warehouse_warehouse_shipping_zones::Column::WarehouseId)
                .into_tuple::<Uuid>()
                .all(&txn)
                .await?
                .into_iter()
                .collect()
        };
        Some(set)
    } else {
        None
    };
    for line in &lines {
        let vm = line.variant_id.and_then(|v| var_meta.get(&v));
        let is_active_preorder = vm
            .map(|m| {
                m.is_preorder
                    && m.preorder_end_date
                        .map(|d| d > now_dt)
                        .unwrap_or(true)
            })
            .unwrap_or(false);
        if is_active_preorder {
            if let Some(vid) = line.variant_id {
                if let Some(&(vcl_id, ch_threshold)) = listing_info_by_variant.get(&vid) {
                    // Serialize concurrent preorder allocations (lock order: variant -> channel listing).
                    if vm.and_then(|m| m.preorder_global_threshold).is_some() {
                        let _ = product_productvariant::Entity::find_by_id(vid)
                            .select_only()
                            .column(product_productvariant::Column::Id)
                            .lock(LockType::Update)
                            .into_tuple::<i32>()
                            .one(&txn)
                            .await?;
                    }
                    let _ = product_productvariantchannellisting::Entity::find_by_id(vcl_id)
                        .select_only()
                        .column(product_productvariantchannellisting::Column::Id)
                        .lock(LockType::Update)
                        .into_tuple::<i32>()
                        .one(&txn)
                        .await?;
                    if let Some(limit) = ch_threshold {
                        let used_ch: i32 =
                            crate::entities::warehouse_preorderallocation::Entity::find()
                                .filter(
                                    crate::entities::warehouse_preorderallocation::Column::ProductVariantChannelListingId
                                        .eq(vcl_id),
                                )
                                .select_only()
                                .column(crate::entities::warehouse_preorderallocation::Column::Quantity)
                                .into_tuple::<i32>()
                                .all(&txn)
                                .await?
                                .into_iter()
                                .sum();
                        if used_ch + line.quantity > limit {
                            multi_errs.push(format!(
                                "insufficient stock for variant {vid} line {}: preorder threshold exceeded",
                                line.id
                            ));
                            continue;
                        }
                    }
                    if let Some(global_limit) = vm.and_then(|m| m.preorder_global_threshold) {
                        let all_vcl_ids: Vec<i32> =
                            product_productvariantchannellisting::Entity::find()
                                .filter(product_productvariantchannellisting::Column::VariantId.eq(vid))
                                .select_only()
                                .column(product_productvariantchannellisting::Column::Id)
                                .into_tuple::<i32>()
                                .all(&txn)
                                .await?;
                        let used_global: i32 = if all_vcl_ids.is_empty() {
                            0
                        } else {
                            crate::entities::warehouse_preorderallocation::Entity::find()
                                .filter(
                                    crate::entities::warehouse_preorderallocation::Column::ProductVariantChannelListingId
                                        .is_in(all_vcl_ids),
                                )
                                .select_only()
                                .column(crate::entities::warehouse_preorderallocation::Column::Quantity)
                                .into_tuple::<i32>()
                                .all(&txn)
                                .await?
                                .into_iter()
                                .sum()
                        };
                        if used_global + line.quantity > global_limit {
                            multi_errs.push(format!(
                                "insufficient stock for variant {vid} line {}: preorder global threshold exceeded",
                                line.id
                            ));
                            continue;
                        }
                    }
                    crate::entities::warehouse_preorderallocation::ActiveModel {
                        quantity: Set(line.quantity),
                        product_variant_channel_listing_id: Set(vcl_id),
                        order_line_id: Set(line.id),
                        ..Default::default()
                    }
                    .insert(&txn)
                    .await?;
                }
            }
        } else {
            let tracked = vm.map(|m| m.track_inventory).unwrap_or(false);
            if let Err(e) = allocate_line(&txn, line, tracked, allowed_warehouses.as_ref()).await {
                multi_errs.push(e.to_string());
                continue;
            }
        }
        // Clear draft base-price expiry (Django does this per line on complete).
        let mut lam: order_orderline::ActiveModel = line.clone().into();
        lam.draft_base_price_expire_at = Set(None);
        lam.update(&txn).await?;
    }
    if !multi_errs.is_empty() {
        return Err(fail(multi_errs.join("\n---ERR---\n")));
    }
    // Sync user_id from user_email if user is not linked (Django `update_user_fields`).
    if row.user_id.is_none() && !row.user_email.trim().is_empty() {
        if let Some(uid) = crate::entities::account_user::Entity::find()
            .filter(crate::entities::account_user::Column::Email.eq(row.user_email.trim()))
            .select_only()
            .column(crate::entities::account_user::Column::Id)
            .into_tuple::<i32>()
            .one(&txn)
            .await?
        {
            row.user_id = Some(uid);
        }
    }
    // Persist once-per-customer voucher usage record.
    if let Some(vc_id) = once_per_customer_code_id {
        if !customer_email.is_empty() {
            let exists = crate::entities::discount_vouchercustomer::Entity::find()
                .filter(
                    crate::entities::discount_vouchercustomer::Column::VoucherCodeId.eq(vc_id),
                )
                .filter(
                    crate::entities::discount_vouchercustomer::Column::CustomerEmail
                        .eq(&customer_email),
                )
                .one(&txn)
                .await?
                .is_some();
            if !exists {
                crate::entities::discount_vouchercustomer::ActiveModel {
                    customer_email: Set(customer_email.clone()),
                    voucher_code_id: Set(vc_id),
                    ..Default::default()
                }
                .insert(&txn)
                .await?;
            }
        }
    }
    // Deactivate single-use voucher code when completing the draft.
    if let Some(code) = row.voucher_code.clone().filter(|c| !c.trim().is_empty()) {
        if let Some(vc) = crate::entities::discount_vouchercode::Entity::find()
            .filter(crate::entities::discount_vouchercode::Column::Code.eq(code))
            .lock(LockType::Update)
            .one(&txn)
            .await?
        {
            let vid = row.voucher_id.unwrap_or(vc.voucher_id);
            let is_single_use: bool = crate::entities::discount_voucher::Entity::find_by_id(vid)
                .select_only()
                .column(crate::entities::discount_voucher::Column::SingleUse)
                .into_tuple::<bool>()
                .one(&txn)
                .await?
                .unwrap_or(false);
            if is_single_use && vc.is_active {
                let mut vcam: crate::entities::discount_vouchercode::ActiveModel = vc.into();
                vcam.is_active = Set(false);
                vcam.update(&txn).await?;
            }
        }
    }
    // Save copies of draft billing/shipping addresses to user's address book if flagged.
    let linked_user_id = row.user_id;
    let save_billing = row.draft_save_billing_address.unwrap_or(false);
    let save_shipping = row.draft_save_shipping_address.unwrap_or(false);
    let orig_billing_id = row.billing_address_id;
    let orig_shipping_id = row.shipping_address_id;
    if let Some(uid) = linked_user_id {
        let mut saved: Vec<crate::entities::account_address::Model> = vec![];
        if save_billing {
            if let Some(bid) = orig_billing_id {
                if let Some(addr) = crate::entities::account_address::Entity::find_by_id(bid)
                    .one(&txn)
                    .await?
                {
                    save_address_copy_for_user(&txn, uid, &addr).await?;
                    saved.push(addr);
                }
            }
        }
        if save_shipping {
            if let Some(sid) = orig_shipping_id {
                if let Some(addr) = crate::entities::account_address::Entity::find_by_id(sid)
                    .one(&txn)
                    .await?
                {
                    if !saved.iter().any(|s| same_address(s, &addr)) {
                        save_address_copy_for_user(&txn, uid, &addr).await?;
                    }
                }
            }
        }
    }
    let order_number = row.number;
    let order_email = row.user_email.clone();
    let order_channel_id = row.channel_id;
    let display_gross: Option<bool> = crate::entities::tax_taxconfiguration::Entity::find()
        .filter(crate::entities::tax_taxconfiguration::Column::ChannelId.eq(order_channel_id))
        .select_only()
        .column(crate::entities::tax_taxconfiguration::Column::DisplayGrossPrices)
        .into_tuple::<bool>()
        .one(&txn)
        .await?;
    let had_shipping_price = row.shipping_price_net_amount != Decimal::ZERO
        || row.shipping_price_gross_amount != Decimal::ZERO;
    let status = domain::complete_status(ch_auto_confirm.unwrap_or(true));
    let mut am: order_order::ActiveModel = row.into();
    am.status = Set(status.to_string());
    am.user_id = Set(linked_user_id);
    am.draft_save_billing_address = Set(None);
    am.draft_save_shipping_address = Set(None);
    if let Some(dg) = display_gross {
        am.display_gross_prices = Set(dg);
    }
    if let Some((sm_name, sm_meta, sm_priv_meta)) = denorm_shipping {
        am.shipping_method_name = Set(Some(sm_name));
        am.shipping_method_metadata = Set(Some(sm_meta));
        am.shipping_method_private_metadata = Set(Some(sm_priv_meta));
    }
    if !shipping_required {
        am.shipping_method_id = Set(None);
        am.shipping_method_name = Set(None);
        am.shipping_method_metadata = Set(None);
        am.shipping_method_private_metadata = Set(None);
        am.shipping_address_id = Set(None);
        am.shipping_price_net_amount = Set(Decimal::ZERO);
        am.shipping_price_gross_amount = Set(Decimal::ZERO);
        am.base_shipping_price_amount = Set(Decimal::ZERO);
        am.undiscounted_base_shipping_price_amount = Set(Decimal::ZERO);
    }
    am.updated_at = Set(Utc::now().into());
    am.update(&txn).await?;
    if !shipping_required && had_shipping_price {
        recalc_totals(&txn, order_id).await?;
    }
    let search_text = format!("#{order_number} {order_email}");
    let _ = txn
        .execute(Statement::from_sql_and_values(
            txn.get_database_backend(),
            "UPDATE order_order SET search_vector = to_tsvector('simple', $1) WHERE id = $2",
            [search_text.into(), order_id.into()],
        ))
        .await;
    write_event(&txn, order_id, events::PLACED_FROM_DRAFT, json!({}), actor_id).await?;
    if status == "unfulfilled" {
        write_event(&txn, order_id, "confirmed", json!({}), actor_id).await?;
    }
    txn.commit().await?;
    Ok(get_order_rows(db, order_id)
        .await?
        .map(|(h, _)| h)
        .ok_or_else(|| fail(format!("order {order_id} not found")))?)
}

/// Delete a draft order with its lines, allocations and events.
/// Anything non-draft is rejected — completed orders are never deletable.
pub async fn delete_draft(db: &DatabaseConnection, order_id: Uuid) -> Result<()> {
    let txn = db.begin().await?;
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    if order.status != "draft" {
        return Err(fail("The order is not draft."));
    }
    // Reject drafts with payments or transaction items attached (avoid raw PG FK error).
    let has_txns = crate::entities::payment_transactionitem::Entity::find()
        .filter(crate::entities::payment_transactionitem::Column::OrderId.eq(order_id))
        .count(&txn)
        .await?
        > 0;
    let has_payments = crate::entities::payment_payment::Entity::find()
        .filter(crate::entities::payment_payment::Column::OrderId.eq(order_id))
        .count(&txn)
        .await?
        > 0;
    if has_txns || has_payments {
        return Err(fail(
            "Cannot delete order with payments or transactions attached to it.",
        ));
    }
    let voucher_code = order.voucher_code.clone();
    let lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(&txn)
        .await?;
    for line in &lines {
        // Delete line-level discounts and preorder allocations referencing this line before deleting the line.
        crate::entities::discount_orderlinediscount::Entity::delete_many()
            .filter(crate::entities::discount_orderlinediscount::Column::LineId.eq(line.id))
            .exec(&txn)
            .await?;
        crate::entities::warehouse_preorderallocation::Entity::delete_many()
            .filter(crate::entities::warehouse_preorderallocation::Column::OrderLineId.eq(line.id))
            .exec(&txn)
            .await?;
        // Roll back allocations (Django's delete path releases them).
        let allocs = warehouse_allocation::Entity::find()
            .filter(warehouse_allocation::Column::OrderLineId.eq(line.id))
            .all(&txn)
            .await?;
        for a in &allocs {
            if let Some(s) = warehouse_stock::Entity::find_by_id(a.stock_id)
                .lock(LockType::Update)
                .one(&txn)
                .await?
            {
                let mut sam: warehouse_stock::ActiveModel = s.clone().into();
                sam.quantity_allocated =
                    Set((s.quantity_allocated - a.quantity_allocated).max(0));
                sam.update(&txn).await?;
            }
            warehouse_allocation::Entity::delete_by_id(a.id).exec(&txn).await?;
        }
        order_orderline::Entity::delete_by_id(line.id).exec(&txn).await?;
    }
    crate::entities::discount_orderdiscount::Entity::delete_many()
        .filter(crate::entities::discount_orderdiscount::Column::OrderId.eq(order_id))
        .exec(&txn)
        .await?;
    order_orderevent::Entity::delete_many()
        .filter(order_orderevent::Column::OrderId.eq(order_id))
        .exec(&txn)
        .await?;
    order_order::Entity::delete_by_id(order_id).exec(&txn).await?;
    // Release voucher code usage (and re-activate single-use codes) if this draft reserved one.
    if let Some(code) = voucher_code.filter(|c| !c.trim().is_empty()) {
        if let Some(vc) = crate::entities::discount_vouchercode::Entity::find()
            .filter(crate::entities::discount_vouchercode::Column::Code.eq(code))
            .lock(LockType::Update)
            .one(&txn)
            .await?
        {
            let is_single_use = crate::entities::discount_voucher::Entity::find_by_id(vc.voucher_id)
                .select_only()
                .column(crate::entities::discount_voucher::Column::SingleUse)
                .into_tuple::<bool>()
                .one(&txn)
                .await?
                .unwrap_or(false);
            let next_used = (vc.used - 1).max(0);
            let mut vcam: crate::entities::discount_vouchercode::ActiveModel = vc.into();
            vcam.used = Set(next_used);
            if is_single_use {
                vcam.is_active = Set(true);
            }
            vcam.update(&txn).await?;
        }
    }
    txn.commit().await?;
    Ok(())
}

/// Full draft-create options (Django `DraftOrderCreateInput` parity).
/// Voucher codes are validated (active, dated, channel-listed) and stored;
/// percentage/fixed math runs through `orderDiscount*` like Django's
/// manual-discount path. Metadata lands on the order row.
#[derive(Default)]
pub struct DraftCreateOptions {
    pub user_id: Option<i32>,
    pub billing: Option<crate::order_ops::OrderAddressInput>,
    pub shipping: Option<crate::order_ops::OrderAddressInput>,
    pub save_billing: bool,
    pub save_shipping: bool,
    pub customer_note: Option<String>,
    pub shipping_method_id: Option<i32>,
    pub voucher_code: Option<String>,
    pub redirect_url: Option<String>,
    pub external_reference: Option<String>,
    pub metadata: serde_json::Value,
    pub private_metadata: serde_json::Value,
    pub language_code: Option<String>,
}

/// Validate a voucher code for a channel (Django `clean_voucher_code` core:
/// active, dated, usage, channel listing). Returns the voucher id.
pub async fn validate_voucher_code(
    db: &impl sea_orm::ConnectionTrait,
    code: &str,
    channel_id: i32,
) -> Result<i32> {
    use crate::entities::{discount_voucher, discount_vouchercode, discount_voucherchannellisting};
    let code_row = discount_vouchercode::Entity::find()
        .filter(discount_vouchercode::Column::Code.eq(code))
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("voucher code {code} not found")))?;
    // Channel listing check FIRST (matches Django: voucher not in channel is NOT_FOUND
    // regardless of expiry/exhaustion/deactivation).
    let v_id = code_row.voucher_id;
    let in_ch = discount_voucherchannellisting::Entity::find()
        .filter(discount_voucherchannellisting::Column::VoucherId.eq(v_id))
        .filter(discount_voucherchannellisting::Column::ChannelId.eq(channel_id))
        .one(db)
        .await?;
    if in_ch.is_none() {
        return Err(fail("voucher not available on channel"));
    }
    if !code_row.is_active {
        return Err(fail("voucher code inactive"));
    }
    let v = discount_voucher::Entity::find_by_id(v_id)
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("voucher code {code} not found")))?;
    let now: chrono::DateTime<chrono::FixedOffset> = Utc::now().into();
    if v.start_date > now {
        return Err(fail("voucher not started"));
    }
    if let Some(end) = v.end_date {
        if end < now {
            return Err(fail("voucher expired"));
        }
    }
    if let Some(limit) = v.usage_limit {
        if code_row.used >= limit {
            return Err(fail("voucher usage limit reached"));
        }
    }
    Ok(v.id)
}

/// Draft create with the full input surface. `channel_id` is the numeric
/// channel pk (dashboard sends `Channel` gids).
#[allow(clippy::too_many_arguments)]
pub async fn create_draft_full(
    db: &DatabaseConnection,
    channel_id: i32,
    channel_slug: &str,
    email: &str,
    lines: Vec<DraftLineInput>,
    opts: DraftCreateOptions,
    actor_id: Option<i32>,
) -> Result<DraftOrderView> {
    use sea_orm::TransactionTrait;
    let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
    let (pricing, details) = if vids.is_empty() {
        (Default::default(), Default::default())
    } else {
        (
            checkout_pricing(db, channel_slug, &vids).await?,
            variant_details(db, &vids).await?,
        )
    };
    let currency = channel_currency(db, channel_id).await?;

    let txn = db.begin().await?;
    let voucher_id = match opts.voucher_code.clone().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
        Some(code) => Some(validate_voucher_code(&txn, &code, channel_id).await?),
        None => None,
    };
    let billing_id = match opts.billing.as_ref() {
        Some(b) => Some(crate::order_ops::insert_address(&txn, b).await?),
        None => None,
    };
    let shipping_id = match opts.shipping.as_ref() {
        Some(s) => Some(crate::order_ops::insert_address(&txn, s).await?),
        None => None,
    };
    let shipping_price = match opts.shipping_method_id {
        Some(mid) => shipping_price_for(&txn, mid, channel_id).await?,
        None => Decimal::ZERO,
    };
    let shipping_name = match opts.shipping_method_id {
        Some(mid) => Some(shipping_name_for(&txn, mid).await?),
        None => None,
    };
    let id = Uuid::new_v4();
    let number = next_number(&txn).await?;
    let t = Utc::now();
    order_order::ActiveModel {
        id: Set(id),
        number: Set(number),
        created_at: Set(t.into()),
        updated_at: Set(t.into()),
        status: Set("draft".to_string()),
        authorize_status: Set("none".to_string()),
        charge_status: Set("none".to_string()),
        origin: Set("draft".to_string()),
        checkout_token: Set(String::new()),
        channel_id: Set(channel_id),
        currency: Set(currency.clone()),
        user_email: Set(email.to_string()),
        user_id: Set(opts.user_id),
        language_code: Set(opts.language_code.unwrap_or_else(|| "en".to_string())),
        display_gross_prices: Set(true),
        customer_note: Set(opts.customer_note.unwrap_or_default()),
        billing_address_id: Set(billing_id),
        shipping_address_id: Set(shipping_id),
        draft_save_billing_address: Set(Some(opts.save_billing)),
        draft_save_shipping_address: Set(Some(opts.save_shipping)),
        shipping_method_id: Set(opts.shipping_method_id),
        shipping_method_name: Set(shipping_name),
        base_shipping_price_amount: Set(shipping_price),
        shipping_price_net_amount: Set(shipping_price),
        shipping_price_gross_amount: Set(shipping_price),
        undiscounted_base_shipping_price_amount: Set(shipping_price),
        weight: Set(0.0),
        total_net_amount: Set(Decimal::ZERO),
        total_gross_amount: Set(Decimal::ZERO),
        undiscounted_total_net_amount: Set(Decimal::ZERO),
        undiscounted_total_gross_amount: Set(Decimal::ZERO),
        subtotal_net_amount: Set(Decimal::ZERO),
        subtotal_gross_amount: Set(Decimal::ZERO),
        total_charged_amount: Set(Decimal::ZERO),
        total_authorized_amount: Set(Decimal::ZERO),
        base_subtotal_amount: Set(Decimal::ZERO),
        base_total_amount: Set(Decimal::ZERO),
        lines_count: Set(0),
        metadata: Set(opts.metadata),
        private_metadata: Set(opts.private_metadata),
        voucher_id: Set(voucher_id),
        voucher_code: Set(opts.voucher_code.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())),
        redirect_url: Set(opts.redirect_url),
        external_reference: Set(opts.external_reference),
        shipping_tax_class_metadata: Set(json!({})),
        shipping_tax_class_private_metadata: Set(json!({})),
        search_document: Set(String::new()),
        use_old_id: Set(false),
        should_refresh_prices: Set(true),
        tax_exemption: Set(false),
        tracking_client_id: Set(String::new()),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    for line in &lines {
        insert_line(&txn, id, channel_id, &currency, line, &pricing, &details).await?;
    }
    let total = recalc_totals(&txn, id).await?;
    write_event(&txn, id, events::DRAFT_CREATED, json!({}), actor_id).await?;
    txn.commit().await?;
    Ok(DraftOrderView { id, number, status: "draft".to_string(), currency, total_gross: total, lines_count: lines.len() as i32 })
}

async fn channel_currency(db: &impl sea_orm::ConnectionTrait, channel_id: i32) -> Result<String> {
    Ok(channel_channel::Entity::find_by_id(channel_id)
        .select_only()
        .column(channel_channel::Column::CurrencyCode)
        .into_tuple::<String>()
        .one(db)
        .await?
        .unwrap_or_else(|| "USD".to_string()))
}

async fn shipping_price_for(db: &impl sea_orm::ConnectionTrait, method_id: i32, channel_id: i32) -> Result<Decimal> {
    use crate::entities::shipping_shippingmethodchannellisting;
    Ok(shipping_shippingmethodchannellisting::Entity::find()
        .filter(shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(method_id))
        .filter(shipping_shippingmethodchannellisting::Column::ChannelId.eq(channel_id))
        .one(db)
        .await?
        .ok_or_else(|| fail("shipping method is not listed in this channel"))?
        .price_amount)
}

async fn shipping_name_for(db: &impl sea_orm::ConnectionTrait, method_id: i32) -> Result<String> {
    use crate::entities::shipping_shippingmethod;
    Ok(shipping_shippingmethod::Entity::find_by_id(method_id)
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("shipping method {method_id} not found")))?
        .name)
}

/// Draft update (Django `draftOrderUpdate`): customer, addresses, note,
/// shipping method, voucher, redirect, external ref, metadata. Draft-only.
#[allow(clippy::too_many_arguments)]
pub async fn update_draft(
    db: &DatabaseConnection,
    order_id: Uuid,
    user_id: Option<Option<i32>>,
    user_email: Option<String>,
    customer_note: Option<String>,
    billing: Option<crate::order_ops::OrderAddressInput>,
    shipping: Option<crate::order_ops::OrderAddressInput>,
    shipping_method_id: Option<Option<i32>>,
    voucher_code: Option<Option<String>>,
    redirect_url: Option<String>,
    external_reference: Option<String>,
    metadata: Option<serde_json::Value>,
    private_metadata: Option<serde_json::Value>,
    language_code: Option<String>,
    actor_id: Option<i32>,
) -> Result<DraftOrderView> {
    use sea_orm::{Statement, TransactionTrait};
    let txn = db.begin().await?;
    let row = draft_row(&txn, order_id).await?;
    let prev_channel_id = row.channel_id;
    let prev_voucher_code = row.voucher_code.clone();
    let order_number = row.number;
    let mut next_email = row.user_email.clone();
    let mut am: order_order::ActiveModel = row.into();
    if let Some(u) = user_id {
        am.user_id = Set(u);
    }
    if let Some(e) = user_email.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
        // When user_id was not explicitly supplied, sync user_id from the updated email
        // (matching Django DraftOrderUpdate: link existing user or clear if unknown).
        if user_id.is_none() {
            let matched_uid: Option<i32> = crate::entities::account_user::Entity::find()
                .filter(crate::entities::account_user::Column::Email.eq(&e))
                .select_only()
                .column(crate::entities::account_user::Column::Id)
                .into_tuple::<i32>()
                .one(&txn)
                .await?;
            am.user_id = Set(matched_uid);
        }
        next_email = e.clone();
        am.user_email = Set(e);
    }
    if let Some(n) = customer_note {
        am.customer_note = Set(n);
    }
    if let Some(b) = billing.as_ref() {
        am.billing_address_id = Set(Some(crate::order_ops::insert_address(&txn, b).await?));
    }
    if let Some(s) = shipping.as_ref() {
        am.shipping_address_id = Set(Some(crate::order_ops::insert_address(&txn, s).await?));
    }
    if let Some(m) = shipping_method_id {
        match m {
            None => {
                am.shipping_method_id = Set(None);
                am.shipping_method_name = Set(None);
                am.shipping_method_metadata = Set(None);
                am.shipping_method_private_metadata = Set(None);
                am.base_shipping_price_amount = Set(Decimal::ZERO);
                am.shipping_price_net_amount = Set(Decimal::ZERO);
                am.shipping_price_gross_amount = Set(Decimal::ZERO);
                am.undiscounted_base_shipping_price_amount = Set(Decimal::ZERO);
            }
            Some(mid) => {
                let price = shipping_price_for(&txn, mid, prev_channel_id).await?;
                let name = shipping_name_for(&txn, mid).await?;
                am.shipping_method_id = Set(Some(mid));
                am.shipping_method_name = Set(Some(name));
                am.base_shipping_price_amount = Set(price);
                am.shipping_price_net_amount = Set(price);
                am.shipping_price_gross_amount = Set(price);
                am.undiscounted_base_shipping_price_amount = Set(price);
            }
        }
    }
    if let Some(v) = voucher_code {
        match v.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
            None => {
                am.voucher_id = Set(None);
                am.voucher_code = Set(None);
                crate::entities::discount_orderdiscount::Entity::delete_many()
                    .filter(crate::entities::discount_orderdiscount::Column::OrderId.eq(order_id))
                    .filter(crate::entities::discount_orderdiscount::Column::Type.eq("voucher"))
                    .exec(&txn)
                    .await?;
                if let Some(old_code) = prev_voucher_code.filter(|c| !c.trim().is_empty()) {
                    let include_drafts: bool = channel_channel::Entity::find_by_id(prev_channel_id)
                        .select_only()
                        .column(channel_channel::Column::IncludeDraftOrderInVoucherUsage)
                        .into_tuple::<bool>()
                        .one(&txn)
                        .await?
                        .unwrap_or(false);
                    if include_drafts {
                        if let Some(vc) = crate::entities::discount_vouchercode::Entity::find()
                            .filter(crate::entities::discount_vouchercode::Column::Code.eq(old_code))
                            .lock(LockType::Update)
                            .one(&txn)
                            .await?
                        {
                            let is_single_use: bool =
                                crate::entities::discount_voucher::Entity::find_by_id(vc.voucher_id)
                                    .select_only()
                                    .column(crate::entities::discount_voucher::Column::SingleUse)
                                    .into_tuple::<bool>()
                                    .one(&txn)
                                    .await?
                                    .unwrap_or(false);
                            let next_used = (vc.used - 1).max(0);
                            let mut vcam: crate::entities::discount_vouchercode::ActiveModel =
                                vc.into();
                            vcam.used = Set(next_used);
                            if is_single_use {
                                vcam.is_active = Set(true);
                            }
                            vcam.update(&txn).await?;
                        }
                    }
                }
            }
            Some(code) => {
                let vid = validate_voucher_code(&txn, &code, prev_channel_id).await?;
                am.voucher_id = Set(Some(vid));
                am.voucher_code = Set(Some(code));
            }
        }
    }
    if let Some(r) = redirect_url {
        am.redirect_url = Set(Some(r));
    }
    if let Some(r) = external_reference {
        am.external_reference = Set(Some(r));
    }
    if let Some(m) = metadata {
        am.metadata = Set(m);
    }
    if let Some(m) = private_metadata {
        am.private_metadata = Set(m);
    }
    if let Some(l) = language_code {
        am.language_code = Set(l.to_lowercase().replace('_', "-"));
    }
    am.updated_at = Set(Utc::now().into());
    am.update(&txn).await?;
    let total = recalc_totals(&txn, order_id).await?;
    let search_text = format!("#{order_number} {next_email}");
    let _ = txn
        .execute(Statement::from_sql_and_values(
            txn.get_database_backend(),
            "UPDATE order_order SET search_vector = to_tsvector('simple', $1) WHERE id = $2",
            [search_text.into(), order_id.into()],
        ))
        .await;
    let _ = actor_id;
    txn.commit().await?;
    let (h, _) = get_order_rows(db, order_id).await?.ok_or_else(|| fail("order vanished"))?;
    Ok(DraftOrderView { id: order_id, number: h.number, status: h.status, currency: h.currency, total_gross: total, lines_count: h_lines(db, order_id).await? })
}

async fn h_lines(db: &impl sea_orm::ConnectionTrait, order_id: Uuid) -> Result<i32> {
    Ok(order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .count(db)
        .await? as i32)
}
