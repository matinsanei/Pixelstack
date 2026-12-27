//! Fulfillment lifecycle over Django's tables
//! (`order_fulfillment`, `order_fulfillmentline`).
//!
//! Mirrors `saleor/order/actions.py` + `saleor/order/utils.py` +
//! `saleor/warehouse/management.py::decrease_stock`:
//! - `fulfillment_order` auto-increments per order (1, 2, 3…);
//! - lines may not exceed the unfulfilled remainder;
//! - fulfilling decreases warehouse stock, canceling/refunding restores it;
//! - order status refreshes from fulfillment quantities
//!   (`determine_order_status` — exact Django branches).
//! - everything runs inside one transaction per operation.

use chrono::Utc;
use sea_orm::{
    sea_query::LockType, ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait,
    QueryFilter, QueryOrder, QuerySelect, Set,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    entities::{
        order_fulfillment, order_fulfillmentline, order_order, order_orderline,
        product_productvariant, warehouse_stock,
    },
    DbError, Result,
};

/// Track-inventory flag for the variants on these order lines (one query).
/// Missing variants default to tracked (safe side: stock still moves).
async fn tracked_map(
    db: &impl sea_orm::ConnectionTrait,
    variant_ids: &[i32],
) -> Result<std::collections::HashMap<i32, bool>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    if variant_ids.is_empty() {
        return Ok(Default::default());
    }
    Ok(product_productvariant::Entity::find()
        .select_only()
        .column(product_productvariant::Column::Id)
        .column(product_productvariant::Column::TrackInventory)
        .filter(product_productvariant::Column::Id.is_in(variant_ids.to_vec()))
        .into_tuple::<(i32, bool)>()
        .all(db)
        .await?
        .into_iter()
        .collect())
}

fn fail(msg: impl Into<String>) -> DbError {
    DbError::SeaOrm(sea_orm::DbErr::Custom(msg.into()))
}

pub struct FulfillItem {
    pub order_line_id: Uuid,
    pub quantity: i32,
    pub stock_id: Option<i32>,
}

pub struct FulfillmentView {
    pub id: i32,
    pub order_id: Uuid,
    pub fulfillment_order: i32,
    pub status: String,
    pub tracking_number: String,
    pub lines: Vec<FulfillmentLineView>,
}

pub struct FulfillmentLineView {
    pub order_line_id: Uuid,
    pub quantity: i32,
    pub stock_id: Option<i32>,
}

/// Next `fulfillment_order` for the order (max + 1, Django `save()` logic).
async fn next_fulfillment_order(
    db: &impl sea_orm::ConnectionTrait,
    order_id: Uuid,
) -> Result<i32> {
    let max: Option<i32> = order_fulfillment::Entity::find()
        .select_only()
        .column(order_fulfillment::Column::FulfillmentOrder)
        .filter(order_fulfillment::Column::OrderId.eq(order_id))
        .order_by_desc(order_fulfillment::Column::FulfillmentOrder)
        .into_tuple()
        .one(db)
        .await?;
    Ok(max.map(|m| m + 1).unwrap_or(1))
}

/// Quantity fulfilled: lines in `fulfilled` fulfillments only (refunds and
/// cancels never count — Django tracks this on the order line counter,
/// incremented solely by fulfilling).
async fn fulfilled_qty(
    db: &impl sea_orm::ConnectionTrait,
    order_line_id: Uuid,
) -> Result<i32> {
    let rows = order_fulfillmentline::Entity::find()
        .filter(order_fulfillmentline::Column::OrderLineId.eq(order_line_id))
        .all(db)
        .await?;
    let mut total = 0;
    for fl in rows {
        let f = order_fulfillment::Entity::find_by_id(fl.fulfillment_id)
            .one(db)
            .await?
            .ok_or_else(|| fail("fulfillment row missing"))?;
        if f.status == "fulfilled" {
            total += fl.quantity;
        }
    }
    Ok(total)
}

/// Pick the stock with most free quantity for a variant, using live
/// `warehouse_allocation` sums and locking rows deterministically `FOR UPDATE`.
async fn pick_stock(
    db: &impl sea_orm::ConnectionTrait,
    variant_id: i32,
    quantity: i32,
) -> Result<i32> {
    let stocks = warehouse_stock::Entity::find()
        .filter(warehouse_stock::Column::ProductVariantId.eq(variant_id))
        .order_by_asc(warehouse_stock::Column::Id)
        .lock(LockType::Update)
        .all(db)
        .await?;
    let stock_ids: Vec<i32> = stocks.iter().map(|s| s.id).collect();
    let mut alloc_sums: std::collections::HashMap<i32, i32> = Default::default();
    if !stock_ids.is_empty() {
        let rows = crate::entities::warehouse_allocation::Entity::find()
            .filter(crate::entities::warehouse_allocation::Column::StockId.is_in(stock_ids))
            .select_only()
            .column(crate::entities::warehouse_allocation::Column::StockId)
            .column(crate::entities::warehouse_allocation::Column::QuantityAllocated)
            .into_tuple::<(i32, i32)>()
            .all(db)
            .await?;
        for (sid, q) in rows {
            *alloc_sums.entry(sid).or_insert(0) += q;
        }
    }
    let mut best: Option<(i32, i32)> = None;
    for s in &stocks {
        let live_alloc = alloc_sums.get(&s.id).copied().unwrap_or(0);
        let free = s.quantity - live_alloc;
        if free >= quantity && best.map(|(_, bf)| free > bf).unwrap_or(true) {
            best = Some((s.id, free));
        }
    }
    best.map(|(id, _)| id)
        .ok_or_else(|| fail(format!("insufficient stock for variant {variant_id}")))
}

/// Create a `fulfilled` fulfillment: validates remainders, writes rows,
/// bumps `quantity_fulfilled`, decreases stock — one transaction.
pub async fn create_fulfillment(
    db: &DatabaseConnection,
    order_id: Uuid,
    items: &[FulfillItem],
    tracking_number: &str,
) -> Result<FulfillmentView> {
    create_fulfillment_ext(db, order_id, items, tracking_number, false).await
}

/// Extended [`create_fulfillment`] supporting `allow_stock_to_be_exceeded`
/// (Saleor `OrderFulfillInput.allowStockToBeExceeded`).
pub async fn create_fulfillment_ext(
    db: &DatabaseConnection,
    order_id: Uuid,
    items: &[FulfillItem],
    tracking_number: &str,
    allow_stock_to_be_exceeded: bool,
) -> Result<FulfillmentView> {
    use sea_orm::{sea_query::LockType, TransactionTrait};
    if items.is_empty() {
        return Err(fail("fulfillment needs at least one line"));
    }
    let txn = db.begin().await?;
    // Order must exist and be fulfillable (lock order first to match cancel/refund lock order).
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    if matches!(order.status.as_str(), "canceled" | "draft" | "expired") {
        return Err(fail(format!("order in status {} cannot be fulfilled", order.status)));
    }
    let seq = next_fulfillment_order(&txn, order_id).await?;
    let f = order_fulfillment::ActiveModel {
        fulfillment_order: Set(seq),
        order_id: Set(order_id),
        status: Set("fulfilled".to_string()),
        tracking_number: Set(tracking_number.to_string()),
        created_at: Set(Utc::now().into()),
        reason: Set(String::new()),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        ..Default::default()
    }
    .insert(&txn)
    .await?;

    // Pre-load and lock lines in deterministic UUID order (prevents AB-BA deadlocks).
    let mut line_by_id = std::collections::HashMap::new();
    let mut unique_lids: Vec<Uuid> = Vec::with_capacity(items.len());
    for item in items {
        if item.quantity < 1 {
            return Err(fail("fulfillment quantity must be positive"));
        }
        unique_lids.push(item.order_line_id);
    }
    unique_lids.sort();
    unique_lids.dedup();
    for lid in unique_lids {
        let line = order_orderline::Entity::find_by_id(lid)
            .lock(LockType::Update)
            .one(&txn)
            .await?
            .ok_or_else(|| fail("order line not found"))?;
        if line.order_id != order_id {
            return Err(fail("order line does not belong to this order"));
        }
        line_by_id.insert(lid, line);
    }
    let vids: Vec<i32> = line_by_id.values().filter_map(|l| l.variant_id).collect();
    let tracked = tracked_map(&txn, &vids).await?;

    for item in items {
        let line = line_by_id
            .get(&item.order_line_id)
            .cloned()
            .ok_or_else(|| fail("order line not found"))?;
        let is_tracked = line
            .variant_id
            .map(|v| tracked.get(&v).copied().unwrap_or(true))
            .unwrap_or(false);
        let done = fulfilled_qty(&txn, item.order_line_id).await?;
        if done + item.quantity > line.quantity {
            return Err(fail(format!(
                "cannot fulfill {}: only {} of {} remaining",
                item.quantity,
                line.quantity - done,
                line.quantity
            )));
        }
        // An explicit stock selection must exist and belong to the line's
        // variant, even for untracked variants where stock movement is skipped
        // (#326). Validate it before the `is_tracked` branch can discard it.
        let explicit_stock = match item.stock_id {
            Some(sid) => {
                let vid = line.variant_id.ok_or_else(|| fail("line has no variant"))?;
                let s = warehouse_stock::Entity::find_by_id(sid)
                    .one(&txn)
                    .await?
                    .ok_or_else(|| fail("stock not found"))?;
                if s.product_variant_id != vid {
                    return Err(fail("stock does not belong to the order line's variant"));
                }
                Some((sid, s))
            }
            None => None,
        };
        // Resolve stock: explicit or auto-pick. Untracked variants (digital
        // goods) skip stock entirely — Q8, the classic Saleor bug.
        let stock_id = if !is_tracked {
            None
        } else {
            match explicit_stock {
                Some((sid, s)) => {
                    if !allow_stock_to_be_exceeded && s.quantity - s.quantity_allocated < item.quantity {
                        return Err(fail("Insufficient product stock."));
                    }
                    Some(sid)
                }
                None => match line.variant_id {
                    None if allow_stock_to_be_exceeded => None,
                    None => return Err(fail("line has no variant")),
                    Some(vid) => match pick_stock(&txn, vid, item.quantity).await {
                        Ok(sid) => Some(sid),
                        Err(_) if allow_stock_to_be_exceeded => {
                            warehouse_stock::Entity::find()
                                .filter(warehouse_stock::Column::ProductVariantId.eq(vid))
                                .order_by_asc(warehouse_stock::Column::Id)
                                .one(&txn)
                                .await?
                                .map(|s| s.id)
                        }
                        Err(_) => return Err(fail("Insufficient product stock.")),
                    },
                },
            }
        };
        order_fulfillmentline::ActiveModel {
            order_line_id: Set(item.order_line_id),
            fulfillment_id: Set(f.id),
            quantity: Set(item.quantity),
            stock_id: Set(stock_id),
            reason: Set(String::new()),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
        // Bump fulfilled; decrease stock only for tracked variants
        // (Django decrease_stock semantics).
        let mut lam: order_orderline::ActiveModel = line.into();
        lam.quantity_fulfilled = Set(lam.quantity_fulfilled.clone().unwrap() + item.quantity);
        let updated_line = lam.update(&txn).await?;
        line_by_id.insert(item.order_line_id, updated_line);
        if let Some(sid) = stock_id {
            if allow_stock_to_be_exceeded {
                let s = warehouse_stock::Entity::find_by_id(sid)
                    .lock(LockType::Update)
                    .one(&txn)
                    .await?
                    .ok_or_else(|| fail("stock not found"))?;
                let mut am: warehouse_stock::ActiveModel = s.into();
                am.quantity = Set(am.quantity.clone().unwrap() - item.quantity);
                am.update(&txn).await?;
            } else {
                decrease_stock_qty(&txn, sid, item.quantity).await?;
            }
        }
    }
    refresh_order_status(&txn, order_id).await?;
    txn.commit().await?;
    view(db, f.id).await
}

async fn decrease_stock_qty(
    db: &impl sea_orm::ConnectionTrait,
    stock_id: i32,
    quantity: i32,
) -> Result<()> {
    let s = warehouse_stock::Entity::find_by_id(stock_id)
        .lock(LockType::Update)
        .one(db)
        .await?
        .ok_or_else(|| fail("stock not found"))?;
    if s.quantity - s.quantity_allocated < quantity {
        return Err(fail("insufficient stock"));
    }
    let mut am: warehouse_stock::ActiveModel = s.into();
    am.quantity = Set(am.quantity.clone().unwrap() - quantity);
    am.update(db).await?;
    Ok(())
}

async fn increase_stock_qty(
    db: &impl sea_orm::ConnectionTrait,
    stock_id: i32,
    quantity: i32,
) -> Result<()> {
    let s = warehouse_stock::Entity::find_by_id(stock_id)
        .lock(LockType::Update)
        .one(db)
        .await?
        .ok_or_else(|| fail("stock not found"))?;
    let mut am: warehouse_stock::ActiveModel = s.into();
    am.quantity = Set(am.quantity.clone().unwrap() + quantity);
    am.update(db).await?;
    Ok(())
}

/// Cancel a fulfillment: status → canceled, stock restored, line counters
/// rolled back, order status refreshed. Mirrors Django's cancel_fulfillment.
pub async fn cancel_fulfillment(
    db: &DatabaseConnection,
    fulfillment_id: i32,
) -> Result<FulfillmentView> {
    cancel_fulfillment_to(db, fulfillment_id, None).await
}

/// Refund/return lines: creates a `refunded` fulfillment, restores stock,
/// refreshes status (→ returned / partially_returned via Django branches).
pub async fn refund_fulfillment(
    db: &DatabaseConnection,
    order_id: Uuid,
    items: &[FulfillItem],
    reason: &str,
) -> Result<FulfillmentView> {
    use sea_orm::{sea_query::LockType, QuerySelect, TransactionTrait};
    let txn = db.begin().await?;
    order_order::Entity::find_by_id(order_id)
        .select_only()
        .column(order_order::Column::Id)
        .lock(LockType::Update)
        .into_tuple::<Uuid>()
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    let id = refund_fulfillment_in(&txn, order_id, items, reason, true).await?;
    txn.commit().await?;
    view(db, id).await
}

/// Transactional core of [`refund_fulfillment`]: same validation, no
/// transaction management. `restock=false` books the return without
/// putting units back on the shelf (damaged/lost goods still leave
/// `quantity_fulfilled` accounting to the caller — Django's return flow
/// separates the stock move from the money the same way).
pub async fn refund_fulfillment_in(
    txn: &impl sea_orm::ConnectionTrait,
    order_id: Uuid,
    items: &[FulfillItem],
    reason: &str,
    restock: bool,
) -> Result<i32> {
    if items.is_empty() {
        return Err(fail("refund needs at least one line"));
    }
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    if matches!(order.status.as_str(), "canceled" | "draft" | "expired") {
        return Err(fail(format!("order in status {} cannot be refunded", order.status)));
    }
    let seq = next_fulfillment_order(txn, order_id).await?;
    let f = order_fulfillment::ActiveModel {
        fulfillment_order: Set(seq),
        order_id: Set(order_id),
        status: Set("refunded".to_string()),
        tracking_number: Set(String::new()),
        created_at: Set(Utc::now().into()),
        reason: Set(reason.to_string()),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    for item in items {
        if item.quantity < 1 {
            return Err(fail("refund quantity must be positive"));
        }
        let line = order_orderline::Entity::find_by_id(item.order_line_id)
            .lock(LockType::Update)
            .one(txn)
            .await?
            .ok_or_else(|| fail("order line not found"))?;
        if line.order_id != order_id {
            return Err(fail("order line does not belong to this order"));
        }
        // Refundable = fulfilled (non-canceled) minus already returned.
        let done = fulfilled_qty(txn, item.order_line_id).await?;
        let returned = returned_qty(txn, item.order_line_id).await?;
        if done - returned < item.quantity {
            return Err(fail(format!(
                "cannot refund {}: only {} fulfilled and unreturned",
                item.quantity,
                done - returned
            )));
        }
        // Default to the fulfilled lines' stock (Django restores the stock
        // the units were taken from).
        let stock_id = match item.stock_id {
            Some(sid) => {
                let vid = line.variant_id.ok_or_else(|| fail("line has no variant"))?;
                let s = warehouse_stock::Entity::find_by_id(sid)
                    .one(txn)
                    .await?
                    .ok_or_else(|| fail("stock not found"))?;
                if s.product_variant_id != vid {
                    return Err(fail("stock does not belong to the order line's variant"));
                }
                Some(sid)
            }
            None => stock_of_fulfilled_line(txn, item.order_line_id).await?,
        };
        order_fulfillmentline::ActiveModel {
            order_line_id: Set(item.order_line_id),
            fulfillment_id: Set(f.id),
            quantity: Set(item.quantity),
            stock_id: Set(stock_id),
            reason: Set(reason.to_string()),
            ..Default::default()
        }
        .insert(txn)
        .await?;
        // Damaged/lost returns (restock=false) book the return without
        // putting units back on the shelf.
        if restock {
            if let Some(sid) = stock_id {
                increase_stock_qty(txn, sid, item.quantity).await?;
            }
        }
    }
    refresh_order_status(txn, order_id).await?;
    Ok(f.id)
}

/// Stock the units were fulfilled from (latest non-canceled fulfillment
/// line carrying a stock id).
async fn stock_of_fulfilled_line(
    db: &impl sea_orm::ConnectionTrait,
    order_line_id: Uuid,
) -> Result<Option<i32>> {
    let rows = order_fulfillmentline::Entity::find()
        .filter(order_fulfillmentline::Column::OrderLineId.eq(order_line_id))
        .order_by_desc(order_fulfillmentline::Column::Id)
        .all(db)
        .await?;
    for fl in rows {
        if fl.stock_id.is_none() {
            continue;
        }
        let f = order_fulfillment::Entity::find_by_id(fl.fulfillment_id)
            .one(db)
            .await?
            .ok_or_else(|| fail("fulfillment row missing"))?;
        if f.status != "canceled" {
            return Ok(fl.stock_id);
        }
    }
    Ok(None)
}

async fn returned_qty(    db: &impl sea_orm::ConnectionTrait,
    order_line_id: Uuid,
) -> Result<i32> {
    let rows = order_fulfillmentline::Entity::find()
        .filter(order_fulfillmentline::Column::OrderLineId.eq(order_line_id))
        .all(db)
        .await?;
    let mut total = 0;
    for fl in rows {
        let f = order_fulfillment::Entity::find_by_id(fl.fulfillment_id)
            .one(db)
            .await?
            .ok_or_else(|| fail("fulfillment row missing"))?;
        if f.status == "refunded" || f.status == "returned" || f.status == "refunded_and_returned" {
            total += fl.quantity;
        }
    }
    Ok(total)
}

/// Exact port of `determine_order_status` (v1 scope: no replacements /
/// awaiting-approval variants — approval flow is its own milestone).
pub fn determine_status(total: i32, fulfilled: i32, returned: i32) -> &'static str {
    if fulfilled <= 0 {
        "unfulfilled"
    } else if 0 < returned && returned < total {
        "partially_returned"
    } else if returned >= total && total > 0 {
        "returned"
    } else if fulfilled < total {
        "partially fulfilled"
    } else {
        "fulfilled"
    }
}

pub async fn refresh_order_status(
    db: &impl sea_orm::ConnectionTrait,
    order_id: Uuid,
) -> Result<String> {
    let lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(db)
        .await?;
    let total: i32 = lines.iter().map(|l| l.quantity).sum();
    let mut fulfilled = 0;
    let mut returned = 0;
    for l in &lines {
        fulfilled += fulfilled_qty(db, l.id).await?.max(l.quantity_fulfilled);
        returned += returned_qty(db, l.id).await?;
    }
    let status = determine_status(total, fulfilled, returned).to_string();
    if let Some(o) = order_order::Entity::find_by_id(order_id).one(db).await? {
        let mut am: order_order::ActiveModel = o.into();
        am.status = Set(status.clone());
        am.update(db).await?;
    }
    Ok(status)
}

pub async fn view(db: &impl sea_orm::ConnectionTrait, fulfillment_id: i32) -> Result<FulfillmentView> {
    let f = order_fulfillment::Entity::find_by_id(fulfillment_id)
        .one(db)
        .await?
        .ok_or_else(|| fail("fulfillment not found"))?;
    let lines = order_fulfillmentline::Entity::find()
        .filter(order_fulfillmentline::Column::FulfillmentId.eq(fulfillment_id))
        .all(db)
        .await?;
    Ok(FulfillmentView {
        id: f.id,
        order_id: f.order_id,
        fulfillment_order: f.fulfillment_order,
        status: f.status,
        tracking_number: f.tracking_number,
        lines: lines
            .into_iter()
            .map(|l| FulfillmentLineView {
                order_line_id: l.order_line_id,
                quantity: l.quantity,
                stock_id: l.stock_id,
            })
            .collect(),
    })
}

pub async fn list_fulfillments(
    db: &impl sea_orm::ConnectionTrait,
    order_id: Uuid,
) -> Result<Vec<FulfillmentView>> {
    let rows = order_fulfillment::Entity::find()
        .filter(order_fulfillment::Column::OrderId.eq(order_id))
        .order_by_asc(order_fulfillment::Column::FulfillmentOrder)
        .all(db)
        .await?;
    let mut out = Vec::with_capacity(rows.len());
    for r in rows {
        out.push(view(db, r.id).await?);
    }
    Ok(out)
}

#[derive(Debug)]
pub struct ReturnRefundView {
    pub fulfillment_id: i32,
    pub granted_refund_id: i32,
    pub amount: rust_decimal::Decimal,
}

/// Return lines AND refund their money, atomically: a `refunded`
/// fulfillment (optional restock) + a line-based granted refund (amount
/// derived from unit gross × qty) executed on one transaction.
///
/// Django links a grant to a single transaction and leaves multi-payment
/// orders to staff judgment — same here: pass `transaction_item_id`
/// explicitly when the order has several charged transactions, otherwise
/// the sole charged one is used (error if there isn't exactly one).
pub async fn return_and_refund(
    db: &DatabaseConnection,
    order_id: Uuid,
    items: &[FulfillItem],
    reason: &str,
    restock: bool,
    transaction_item_id: Option<i32>,
) -> Result<ReturnRefundView> {
    return_and_refund_full(db, order_id, items, reason, restock, transaction_item_id, false, None).await
}

/// Full variant: `include_shipping` adds the order's shipping price into the
/// granted amount (Django `includeShippingCosts`), `amount_override` books
/// an explicit figure instead (Django `amountToRefund`).
#[allow(clippy::too_many_arguments)]
pub async fn return_and_refund_full(
    db: &DatabaseConnection,
    order_id: Uuid,
    items: &[FulfillItem],
    reason: &str,
    restock: bool,
    transaction_item_id: Option<i32>,
    include_shipping: bool,
    amount_override: Option<rust_decimal::Decimal>,
) -> Result<ReturnRefundView> {
    return_and_refund_ext(
        db,
        order_id,
        items,
        reason,
        restock,
        transaction_item_id,
        include_shipping,
        amount_override,
        false,
    )
    .await
}

/// Extended variant of [`return_and_refund_full`] allowing empty `reason`
/// (used by `orderFulfillmentRefundProducts`, which has no reason argument).
#[allow(clippy::too_many_arguments)]
pub async fn return_and_refund_ext(
    db: &DatabaseConnection,
    order_id: Uuid,
    items: &[FulfillItem],
    reason: &str,
    restock: bool,
    transaction_item_id: Option<i32>,
    include_shipping: bool,
    amount_override: Option<rust_decimal::Decimal>,
    allow_empty_reason: bool,
) -> Result<ReturnRefundView> {
    use sea_orm::{sea_query::LockType, TransactionTrait};
    let txn = db.begin().await?;
    // Shared lock contract: the order row first.
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    match order.status.as_str() {
        "canceled" | "draft" | "expired" => {
            return Err(fail(format!("order in status {} cannot be returned", order.status)))
        }
        _ => {}
    }
    if !allow_empty_reason && reason.is_empty() {
        return Err(fail("reason is required"));
    }
    let fulfillment_id = refund_fulfillment_in(&txn, order_id, items, reason, restock).await?;

    // Resolve the single money source for the line-based grant.
    // Net buckets: `charged_value` is already net of refunds.
    let charged: Vec<(i32, rust_decimal::Decimal, String)> =
        crate::entities::payment_transactionitem::Entity::find()
            .filter(crate::entities::payment_transactionitem::Column::OrderId.eq(order_id))
            .all(&txn)
            .await?
            .into_iter()
            .map(|t| (t.id, t.charged_value, t.currency))
            .filter(|(_, avail, _)| *avail > rust_decimal::Decimal::ZERO)
            .collect();
    let txn_id = match transaction_item_id {
        Some(id) => {
            if !charged.iter().any(|(i, _, _)| *i == id) {
                return Err(fail(format!(
                    "transaction {id} has no unrefunded charge on order {order_id}"
                )));
            }
            id
        }
        None => match charged.as_slice() {
            [(id, _, _)] => *id,
            [] => return Err(fail("order has no charged transaction to refund from")),
            _ => {
                return Err(fail(
                    "order has several charged transactions; pass transaction_item_id explicitly",
                ))
            }
        },
    };
    let grant_id = crate::granted_refunds::create_granted_refund_in(
        &txn,
        &crate::granted_refunds::NewGrant {
            order_id,
            transaction_item_id: Some(txn_id),
            amount: amount_override,
            lines: items
                .iter()
                .map(|i| crate::granted_refunds::GrantLineInput {
                    order_line_id: i.order_line_id,
                    quantity: i.quantity,
                })
                .collect(),
            reason: reason.to_string(),
            shipping_costs_included: include_shipping,
            user_id: None,
            app_id: None,
        },
    )
    .await?;
    let amount = crate::granted_refunds::view(&txn, grant_id).await?.amount;
    crate::payments::refund_in(&txn, txn_id, amount, &format!("return-{fulfillment_id}"), Some(grant_id))
        .await?;
    crate::granted_refunds::refresh_grant_status(&txn, grant_id).await?;
    crate::payments::refresh_order_statuses(&txn, Some(order_id)).await?;
    let payload = serde_json::json!({
        "id": order_id.to_string(),
        "fulfillment_id": fulfillment_id,
        "granted_refund_id": grant_id,
    })
    .to_string();
    let ch_slug = crate::catalog::channel_slug_for_id(&txn, order.channel_id).await.ok();
    let mut delivery_ids = crate::webhooks::trigger_event_tx(&txn, "order_updated", ch_slug.as_deref(), &payload).await?;
    delivery_ids.extend(
        crate::webhooks::trigger_event_tx(&txn, "fulfillment_returned", ch_slug.as_deref(), &payload).await?,
    );
    txn.commit().await?;
    crate::order_ops::refresh_order_money(db, order_id).await?;
    Ok(ReturnRefundView { fulfillment_id, granted_refund_id: grant_id, amount })
}

/// Resolve the dashboard-chosen warehouse to the variant's stock row in it
/// (Saleor's `OrderFulfillStockInput.warehouse`). None when the variant has
/// no stock there — callers fall back to auto-pick, never fail.
pub async fn stock_for_variant_warehouse(
    db: &impl sea_orm::ConnectionTrait,
    variant_id: i32,
    warehouse_id: Uuid,
) -> Result<Option<i32>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    Ok(warehouse_stock::Entity::find()
        .filter(warehouse_stock::Column::ProductVariantId.eq(variant_id))
        .filter(warehouse_stock::Column::WarehouseId.eq(warehouse_id))
        .one(db)
        .await?
        .map(|s| s.id))
}

/// Approve a waiting-for-approval fulfillment (Django `approve_fulfillment`):
/// guard status, decrease tracked stock now (approval is when Django moves
/// inventory for waiting rows), status → fulfilled, order status refreshed.
///
/// Our `create_fulfillment` books `fulfilled` directly, so waiting rows only
/// arrive from Django-shared flows — no double-decrease inside our paths.
pub async fn approve_fulfillment(
    db: &DatabaseConnection,
    fulfillment_id: i32,
    allow_exceeded: bool,
) -> Result<FulfillmentView> {
    use sea_orm::{sea_query::LockType, QuerySelect, TransactionTrait};
    let txn = db.begin().await?;
    let order_id: Uuid = order_fulfillment::Entity::find_by_id(fulfillment_id)
        .select_only()
        .column(order_fulfillment::Column::OrderId)
        .into_tuple::<Uuid>()
        .one(&txn)
        .await?
        .ok_or_else(|| fail("fulfillment not found"))?;
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    if matches!(order.status.as_str(), "canceled" | "draft" | "expired") {
        return Err(fail(format!("order in status {} cannot be approved", order.status)));
    }
    let f = order_fulfillment::Entity::find_by_id(fulfillment_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("fulfillment not found"))?;
    if f.status != "waiting_for_approval" {
        return Err(fail("only fulfillments waiting for approval can be approved"));
    }
    let lines = order_fulfillmentline::Entity::find()
        .filter(order_fulfillmentline::Column::FulfillmentId.eq(fulfillment_id))
        .all(&txn)
        .await?;
    // Preorder check (Saleor `FulfillmentApprove.clean_input` runs BEFORE unpaid & stock).
    let now = Utc::now();
    for fl in &lines {
        if let Some(l) = order_orderline::Entity::find_by_id(fl.order_line_id).one(&txn).await? {
            if let Some(vid) = l.variant_id {
                if let Some(v) = product_productvariant::Entity::find_by_id(vid)
                    .one(&txn)
                    .await?
                {
                    let preorder_active = v.is_preorder
                        && v.preorder_end_date
                            .map(|d| d.with_timezone(&Utc) > now)
                            .unwrap_or(true);
                    if preorder_active {
                        return Err(fail(format!(
                            "Can not fulfill preorder variant. order_line_id={}",
                            l.id
                        )));
                    }
                }
            }
        }
    }
    // Unpaid check (Saleor `FulfillmentApprove.clean_input` checks site settings BEFORE stock).
    let allow_unpaid: bool = crate::entities::site_sitesettings::Entity::find()
        .order_by_asc(crate::entities::site_sitesettings::Column::Id)
        .select_only()
        .column(crate::entities::site_sitesettings::Column::FulfillmentAllowUnpaid)
        .into_tuple::<bool>()
        .one(&txn)
        .await?
        .unwrap_or(true);
    if !allow_unpaid && order.total_gross_amount > rust_decimal::Decimal::ZERO {
        let txn_charged: rust_decimal::Decimal =
            crate::entities::payment_transactionitem::Entity::find()
                .select_only()
                .column(crate::entities::payment_transactionitem::Column::ChargedValue)
                .filter(crate::entities::payment_transactionitem::Column::OrderId.eq(order.id))
                .into_tuple::<rust_decimal::Decimal>()
                .all(&txn)
                .await?
                .into_iter()
                .sum();
        let paid = order.total_charged_amount.max(txn_charged);
        let fully_paid = paid >= order.total_gross_amount
            || matches!(order.charge_status.as_str(), "full" | "overcharged");
        if !fully_paid {
            return Err(fail("Cannot fulfill unpaid order."));
        }
    }
    let vids: Vec<i32> = {
        let mut v = vec![];
        for fl in &lines {
            if let Some(l) = order_orderline::Entity::find_by_id(fl.order_line_id).one(&txn).await? {
                if let Some(vid) = l.variant_id {
                    v.push(vid);
                }
            }
        }
        v
    };
    let tracked = tracked_map(&txn, &vids).await?;
    for fl in &lines {
        let Some(l) = order_orderline::Entity::find_by_id(fl.order_line_id).one(&txn).await? else {
            continue;
        };
        let Some(vid) = l.variant_id else { continue };
        if !tracked.get(&vid).copied().unwrap_or(true) {
            continue;
        }
        let sid = match fl.stock_id {
            Some(s) => Some(s),
            None => match pick_stock(&txn, vid, fl.quantity).await {
                Ok(s) => Some(s),
                Err(_) if allow_exceeded => warehouse_stock::Entity::find()
                    .filter(warehouse_stock::Column::ProductVariantId.eq(vid))
                    .order_by_asc(warehouse_stock::Column::Id)
                    .one(&txn)
                    .await?
                    .map(|s| s.id),
                Err(e) => return Err(e),
            },
        };
        if let Some(sid) = sid {
            if allow_exceeded {
                let s = warehouse_stock::Entity::find_by_id(sid)
                    .lock(LockType::Update)
                    .one(&txn)
                    .await?
                    .ok_or_else(|| fail("stock not found"))?;
                let mut am: warehouse_stock::ActiveModel = s.into();
                am.quantity = Set(am.quantity.clone().unwrap() - fl.quantity);
                am.update(&txn).await?;
            } else {
                decrease_stock_qty(&txn, sid, fl.quantity).await?;
            }
        }
    }
    let mut fam: order_fulfillment::ActiveModel = f.into();
    fam.status = Set("fulfilled".to_string());
    fam.update(&txn).await?;
    refresh_order_status(&txn, order_id).await?;
    txn.commit().await?;
    view(db, fulfillment_id).await
}

/// Update the tracking number (Django `orderFulfillmentUpdateTracking`;
/// the customer email is an SMTP-side effect, out of scope — recorded
/// in the fulfillment row only).
pub async fn update_tracking(
    db: &DatabaseConnection,
    fulfillment_id: i32,
    tracking_number: &str,
) -> Result<FulfillmentView> {
    use sea_orm::TransactionTrait;
    let txn = db.begin().await?;
    let f = order_fulfillment::Entity::find_by_id(fulfillment_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("fulfillment not found"))?;
    if f.status == "canceled" {
        return Err(fail("canceled fulfillments cannot be updated"));
    }
    let mut am: order_fulfillment::ActiveModel = f.into();
    am.tracking_number = Set(tracking_number.to_string());
    am.update(&txn).await?;
    txn.commit().await?;
    view(db, fulfillment_id).await
}

pub struct ReturnItem {
    pub order_line_id: Uuid,
    pub quantity: i32,
    pub stock_id: Option<i32>,
    pub is_fulfilled: bool,
}

/// Return unfulfilled order lines and/or fulfilled fulfillment lines without
/// issuing a payment refund (mirrors Django `create_return_fulfillment` with
/// `refund=False`, creating a fulfillment in `status` — typically `"returned"`).
pub async fn return_products(
    db: &DatabaseConnection,
    order_id: Uuid,
    items: &[ReturnItem],
    reason: &str,
    status: &str,
) -> Result<FulfillmentView> {
    use sea_orm::{sea_query::LockType, TransactionTrait};
    if items.is_empty() {
        return Err(fail("return needs at least one line"));
    }
    let txn = db.begin().await?;
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    if matches!(order.status.as_str(), "canceled" | "draft" | "expired") {
        return Err(fail(format!("order in status {} cannot be returned", order.status)));
    }
    let seq = next_fulfillment_order(&txn, order_id).await?;
    let f = order_fulfillment::ActiveModel {
        fulfillment_order: Set(seq),
        order_id: Set(order_id),
        status: Set(status.to_string()),
        tracking_number: Set(String::new()),
        created_at: Set(Utc::now().into()),
        reason: Set(reason.to_string()),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    for item in items {
        if item.quantity < 1 {
            return Err(fail("return quantity must be positive"));
        }
        let line = order_orderline::Entity::find_by_id(item.order_line_id)
            .lock(LockType::Update)
            .one(&txn)
            .await?
            .ok_or_else(|| fail("order line not found"))?;
        if line.order_id != order_id {
            return Err(fail("order line does not belong to this order"));
        }
        if item.is_fulfilled {
            let done = fulfilled_qty(&txn, item.order_line_id).await?;
            let returned = returned_qty(&txn, item.order_line_id).await?;
            if done - returned < item.quantity {
                return Err(fail(format!(
                    "cannot return {}: only {} fulfilled and unreturned",
                    item.quantity,
                    done - returned
                )));
            }
        } else {
            // Mirror Django `_move_order_lines_to_target_fulfillment`:
            // validate against locked `quantity_unfulfilled` and bump
            // `quantity_fulfilled` atomically so duplicate/concurrent
            // requests cannot over-return unfulfilled units.
            let unfulfilled = (line.quantity - line.quantity_fulfilled).max(0);
            if item.quantity > unfulfilled {
                return Err(fail("Cannot return more lines than unfulfilled."));
            }
            let next_fulfilled = line.quantity_fulfilled + item.quantity;
            let mut lam: order_orderline::ActiveModel = line.clone().into();
            lam.quantity_fulfilled = Set(next_fulfilled);
            lam.update(&txn).await?;
        }
        let stock_id = match item.stock_id {
            Some(sid) => {
                let vid = line.variant_id.ok_or_else(|| fail("line has no variant"))?;
                let s = warehouse_stock::Entity::find_by_id(sid)
                    .one(&txn)
                    .await?
                    .ok_or_else(|| fail("stock not found"))?;
                if s.product_variant_id != vid {
                    return Err(fail("stock does not belong to the order line's variant"));
                }
                Some(sid)
            }
            None if item.is_fulfilled => stock_of_fulfilled_line(&txn, item.order_line_id).await?,
            None => None,
        };
        order_fulfillmentline::ActiveModel {
            order_line_id: Set(item.order_line_id),
            fulfillment_id: Set(f.id),
            quantity: Set(item.quantity),
            stock_id: Set(stock_id),
            reason: Set(reason.to_string()),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    refresh_order_status(&txn, order_id).await?;
    txn.commit().await?;
    view(db, f.id).await
}

/// Cancel with an optional restock-warehouse override (Django
/// `FulfillmentCancelInput.warehouseId`): credits that warehouse's stock
/// row for each tracked variant (creating the stock row and allocation if
/// missing, matching Django `increase_stock(..., allocate=True)`), else
/// credits the line's original stock.
pub async fn cancel_fulfillment_to(
    db: &DatabaseConnection,
    fulfillment_id: i32,
    warehouse_id: Option<Uuid>,
) -> Result<FulfillmentView> {
    use sea_orm::{sea_query::LockType, QuerySelect, TransactionTrait};
    let txn = db.begin().await?;
    let order_id: Uuid = order_fulfillment::Entity::find_by_id(fulfillment_id)
        .select_only()
        .column(order_fulfillment::Column::OrderId)
        .into_tuple::<Uuid>()
        .one(&txn)
        .await?
        .ok_or_else(|| fail("fulfillment not found"))?;
    order_order::Entity::find_by_id(order_id)
        .select_only()
        .column(order_order::Column::Id)
        .lock(LockType::Update)
        .into_tuple::<Uuid>()
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    let f = order_fulfillment::Entity::find_by_id(fulfillment_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("fulfillment not found"))?;
    if f.status == "canceled" {
        txn.commit().await?;
        return view(db, fulfillment_id).await;
    }
    if matches!(f.status.as_str(), "refunded" | "returned" | "refunded_and_returned") {
        return Err(fail(format!("{} fulfillments cannot be canceled", f.status)));
    }
    let was_waiting = f.status == "waiting_for_approval";
    let lines = order_fulfillmentline::Entity::find()
        .filter(order_fulfillmentline::Column::FulfillmentId.eq(fulfillment_id))
        .all(&txn)
        .await?;
    for fl in &lines {
        let line = order_orderline::Entity::find_by_id(fl.order_line_id)
            .lock(LockType::Update)
            .one(&txn)
            .await?
            .ok_or_else(|| fail("order line not found"))?;
        let vid = line.variant_id;
        let is_gift_card = line.is_gift_card;
        let mut lam: order_orderline::ActiveModel = line.into();
        lam.quantity_fulfilled = Set((lam.quantity_fulfilled.clone().unwrap() - fl.quantity).max(0));
        lam.update(&txn).await?;
        // Waiting-for-approval fulfillments never deducted stock, so skip restock.
        if was_waiting || is_gift_card {
            continue;
        }
        let is_tracked = match vid {
            Some(v) => product_productvariant::Entity::find_by_id(v)
                .select_only()
                .column(product_productvariant::Column::TrackInventory)
                .into_tuple::<bool>()
                .one(&txn)
                .await?
                .unwrap_or(true),
            None => false,
        };
        if !is_tracked {
            continue;
        }
        match (warehouse_id, vid) {
            (Some(wid), Some(vid)) => {
                // Mirror Django `increase_stock(order_line, warehouse, qty, allocate=True)`:
                // create the Stock row if absent, bump quantity & quantity_allocated,
                // and upsert the Allocation row for this order line + stock.
                let stock = warehouse_stock::Entity::find()
                    .filter(warehouse_stock::Column::ProductVariantId.eq(vid))
                    .filter(warehouse_stock::Column::WarehouseId.eq(wid))
                    .lock(LockType::Update)
                    .one(&txn)
                    .await?;
                let sid = match stock {
                    Some(s) => {
                        let next_qty = s.quantity + fl.quantity;
                        let next_alloc = s.quantity_allocated + fl.quantity;
                        let sid = s.id;
                        let mut am: warehouse_stock::ActiveModel = s.into();
                        am.quantity = Set(next_qty);
                        am.quantity_allocated = Set(next_alloc);
                        am.update(&txn).await?;
                        sid
                    }
                    None => {
                        let created = warehouse_stock::ActiveModel {
                            warehouse_id: Set(wid),
                            product_variant_id: Set(vid),
                            quantity: Set(fl.quantity),
                            quantity_allocated: Set(fl.quantity),
                            ..Default::default()
                        }
                        .insert(&txn)
                        .await?;
                        created.id
                    }
                };
                if let Some(existing_alloc) = crate::entities::warehouse_allocation::Entity::find()
                    .filter(crate::entities::warehouse_allocation::Column::OrderLineId.eq(fl.order_line_id))
                    .filter(crate::entities::warehouse_allocation::Column::StockId.eq(sid))
                    .lock(LockType::Update)
                    .one(&txn)
                    .await?
                {
                    let next_alloc = existing_alloc.quantity_allocated + fl.quantity;
                    let mut aam: crate::entities::warehouse_allocation::ActiveModel = existing_alloc.into();
                    aam.quantity_allocated = Set(next_alloc);
                    aam.update(&txn).await?;
                } else {
                    crate::entities::warehouse_allocation::ActiveModel {
                        order_line_id: Set(fl.order_line_id),
                        stock_id: Set(sid),
                        quantity_allocated: Set(fl.quantity),
                        ..Default::default()
                    }
                    .insert(&txn)
                    .await?;
                }
            }
            _ => match fl.stock_id {
                Some(s) => increase_stock_qty(&txn, s, fl.quantity).await?,
                None => continue,
            },
        }
    }
    let mut fam: order_fulfillment::ActiveModel = f.into();
    fam.status = Set("canceled".to_string());
    fam.update(&txn).await?;
    refresh_order_status(&txn, order_id).await?;
    txn.commit().await?;
    view(db, fulfillment_id).await
}
