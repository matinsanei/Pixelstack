//! Granted refunds: the DECISION record behind a money refund.
//! (`order_ordergrantedrefund` + `order_ordergrantedrefundline`.)
//!
//! Mirrors `saleor/graphql/order/mutations/order_grant_refund_create.py`
//! and `saleor/order/utils.py::calculate_order_granted_refund_status`:
//! - create validates (amount xor lines/shipping, lines belong to the
//!   order, quantities fit, amount covered by the transaction's charged);
//! - the decision moves NO money by itself; `execute` runs the transaction
//!   refund and links the money event back via
//!   `payment_transactionevent.related_granted_refund_id`;
//! - `status` derives ONLY from the last refund-family event on the linked
//!   transaction (success/pending/failure/none) — never set by hand.
//!
//! This is the missing RC2 piece: decision vs money are separate rows,
//! which unblocks cancel-after-payment (E14) and the return flow (E7).

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    sea_query::LockType, ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait,
    QueryFilter, QueryOrder, QuerySelect, Set, TransactionTrait,
};

use crate::{
    entities::{
        order_order, order_ordergrantedrefund, order_ordergrantedrefundline, order_orderline,
        payment_transactionitem,
    },
    payments, webhooks, DbError, Result,
};

fn fail(msg: impl Into<String>) -> DbError {
    DbError::SeaOrm(sea_orm::DbErr::Custom(msg.into()))
}

pub struct GrantLineInput {
    pub order_line_id: uuid::Uuid,
    pub quantity: i32,
}

pub struct GrantLineReasonInput {
    pub order_line_id: uuid::Uuid,
    pub quantity: i32,
    pub reason: Option<String>,
    pub reason_reference_id: Option<i32>,
}

pub struct NewGrant {
    pub order_id: uuid::Uuid,
    pub transaction_item_id: Option<i32>,
    pub amount: Option<Decimal>,
    pub lines: Vec<GrantLineInput>,
    pub reason: String,
    pub shipping_costs_included: bool,
    pub user_id: Option<i32>,
    pub app_id: Option<i32>,
}

pub struct NewGrantDetailed {
    pub order_id: uuid::Uuid,
    pub transaction_item_id: Option<i32>,
    pub amount: Option<Decimal>,
    pub lines: Vec<GrantLineReasonInput>,
    pub reason: String,
    pub reason_reference_id: Option<i32>,
    pub shipping_costs_included: bool,
    pub user_id: Option<i32>,
    pub app_id: Option<i32>,
}

#[derive(Debug)]
pub struct GrantLineView {
    pub order_line_id: uuid::Uuid,
    pub quantity: i32,
}

#[derive(Debug)]
pub struct GrantView {
    pub id: i32,
    pub order_id: uuid::Uuid,
    pub amount: Decimal,
    pub currency: String,
    pub status: String,
    pub reason: String,
    pub transaction_item_id: Option<i32>,
    pub lines: Vec<GrantLineView>,
}

/// Sum of already-decided quantities per order line across all grants on the
/// order (optionally excluding specific `OrderGrantedRefundLine` PKs, used by
/// `orderGrantRefundUpdate` when lines are simultaneously removed and added).
pub async fn granted_qty_for_lines(
    db: &impl sea_orm::ConnectionTrait,
    order_id: uuid::Uuid,
    exclude_grant_line_ids: &[i32],
) -> Result<std::collections::HashMap<uuid::Uuid, i32>> {
    let grant_ids: Vec<i32> = order_ordergrantedrefund::Entity::find()
        .select_only()
        .column(order_ordergrantedrefund::Column::Id)
        .filter(order_ordergrantedrefund::Column::OrderId.eq(order_id))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    let mut map = std::collections::HashMap::new();
    if grant_ids.is_empty() {
        return Ok(map);
    }
    let mut q = order_ordergrantedrefundline::Entity::find()
        .filter(order_ordergrantedrefundline::Column::GrantedRefundId.is_in(grant_ids));
    if !exclude_grant_line_ids.is_empty() {
        q = q.filter(
            order_ordergrantedrefundline::Column::Id.is_not_in(exclude_grant_line_ids.to_vec()),
        );
    }
    for row in q.all(db).await? {
        *map.entry(row.order_line_id).or_insert(0) += row.quantity;
    }
    Ok(map)
}

/// Returns true if any granted refund on `order_id` (other than
/// `exclude_grant_id`) already includes shipping costs.
pub async fn shipping_costs_already_granted(
    db: &impl sea_orm::ConnectionTrait,
    order_id: uuid::Uuid,
    exclude_grant_id: Option<i32>,
) -> Result<bool> {
    let mut q = order_ordergrantedrefund::Entity::find()
        .select_only()
        .column(order_ordergrantedrefund::Column::Id)
        .filter(order_ordergrantedrefund::Column::OrderId.eq(order_id))
        .filter(order_ordergrantedrefund::Column::ShippingCostsIncluded.eq(true));
    if let Some(ex) = exclude_grant_id {
        q = q.filter(order_ordergrantedrefund::Column::Id.ne(ex));
    }
    Ok(q.into_tuple::<i32>().one(db).await?.is_some())
}

/// Create the decision row + lines. Moves no money (status starts `none`).
pub async fn create_granted_refund(db: &DatabaseConnection, new: &NewGrant) -> Result<GrantView> {
    let txn = db.begin().await?;
    let id = create_granted_refund_in(&txn, new).await?;
    txn.commit().await?;
    view(db, id).await
}

/// Create a granted refund with optional per-grant and per-line reason
/// references and reasons (full Saleor 3.23 GraphQL parity).
pub async fn create_granted_refund_detailed(
    db: &DatabaseConnection,
    new: &NewGrantDetailed,
) -> Result<GrantView> {
    let txn = db.begin().await?;
    let id = create_granted_refund_detailed_in(&txn, new).await?;
    txn.commit().await?;
    view(db, id).await
}

/// Transactional core of [`create_granted_refund`]: same Saleor validation,
/// no transaction management. Returns the new grant id; read the view with
/// [`view`] on the caller's transaction.
pub async fn create_granted_refund_in(
    txn: &impl sea_orm::ConnectionTrait,
    new: &NewGrant,
) -> Result<i32> {
    let detailed = NewGrantDetailed {
        order_id: new.order_id,
        transaction_item_id: new.transaction_item_id,
        amount: new.amount,
        lines: new
            .lines
            .iter()
            .map(|l| GrantLineReasonInput {
                order_line_id: l.order_line_id,
                quantity: l.quantity,
                reason: None,
                reason_reference_id: None,
            })
            .collect(),
        reason: new.reason.clone(),
        reason_reference_id: None,
        shipping_costs_included: new.shipping_costs_included,
        user_id: new.user_id,
        app_id: new.app_id,
    };
    create_granted_refund_detailed_in(txn, &detailed).await
}

/// Transactional core of [`create_granted_refund_detailed`]. Locks the order
/// row (`FOR UPDATE`) so concurrent grants cannot over-grant line quantities
/// or double-grant shipping costs.
pub async fn create_granted_refund_detailed_in(
    txn: &impl sea_orm::ConnectionTrait,
    new: &NewGrantDetailed,
) -> Result<i32> {
    let order = order_order::Entity::find_by_id(new.order_id)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| fail(format!("order {} not found", new.order_id)))?;

    // Rule 1 (Saleor): at least one of amount / lines / shipping.
    if new.amount.is_none() && new.lines.is_empty() && !new.shipping_costs_included {
        return Err(fail(
            "provide at least one of amount, lines, or shipping_costs_included",
        ));
    }

    if new.shipping_costs_included
        && shipping_costs_already_granted(txn, order.id, None).await?
    {
        return Err(fail("shipping costs have already been granted"));
    }

    // Rule 3 (Saleor clean_grant_refund_lines): lines belong to this order
    // and quantities fit the not-yet-granted remainder.
    let existing_qty = granted_qty_for_lines(txn, new.order_id, &[]).await?;
    let mut seen_qty: std::collections::HashMap<uuid::Uuid, i32> = std::collections::HashMap::new();
    let mut auto_amount = Decimal::ZERO;
    for l in &new.lines {
        if l.quantity <= 0 {
            return Err(fail("line quantity must be positive"));
        }
        let ol = order_orderline::Entity::find_by_id(l.order_line_id)
            .one(txn)
            .await?
            .ok_or_else(|| fail(format!("order line {} not found", l.order_line_id)))?;
        if ol.order_id != new.order_id {
            return Err(fail(format!(
                "order line {} does not belong to order {}",
                l.order_line_id, new.order_id
            )));
        }
        let already = existing_qty.get(&l.order_line_id).copied().unwrap_or(0)
            + seen_qty.get(&l.order_line_id).copied().unwrap_or(0);
        if l.quantity > ol.quantity - already {
            return Err(fail(format!(
                "line {} only has {} grantable units left",
                l.order_line_id,
                ol.quantity - already
            )));
        }
        *seen_qty.entry(l.order_line_id).or_insert(0) += l.quantity;
        auto_amount += ol.unit_price_gross_amount * Decimal::from(l.quantity);
    }
    if new.shipping_costs_included {
        auto_amount += order.shipping_price_gross_amount;
    }

    // Rule 2 (Saleor): validate linked transaction before finalizing amount
    // so auto-calculated amount is capped by `min(calculated, charged_value)`.
    let mut max_grant_amount: Option<Decimal> = None;
    if let Some(txn_id) = new.transaction_item_id {
        let t = payment_transactionitem::Entity::find_by_id(txn_id)
            .lock(LockType::Update)
            .one(txn)
            .await?
            .ok_or_else(|| fail(format!("transaction {txn_id} not found")))?;
        if t.order_id != Some(order.id) {
            return Err(fail(format!(
                "transaction {txn_id} does not belong to order {}",
                order.id
            )));
        }
        if t.currency != order.currency {
            return Err(fail("transaction currency must match the order"));
        }
        max_grant_amount = Some(t.charged_value);
    }

    let amount = match new.amount {
        Some(a) => {
            if a <= Decimal::ZERO {
                return Err(fail("amount must be positive"));
            }
            if let Some(max_a) = max_grant_amount {
                if a > max_a {
                    return Err(fail(format!(
                        "cannot grant {a}: only {max_a} charged on transaction {}",
                        new.transaction_item_id.unwrap_or_default()
                    )));
                }
            }
            a
        }
        None => match max_grant_amount {
            Some(max_a) => auto_amount.min(max_a).max(Decimal::ZERO),
            None => {
                if auto_amount <= Decimal::ZERO {
                    return Err(fail(
                        "calculated amount is zero; provide amount explicitly",
                    ));
                }
                auto_amount
            }
        },
    };

    let t = Utc::now();
    let row = order_ordergrantedrefund::ActiveModel {
        created_at: Set(t.into()),
        updated_at: Set(t.into()),
        amount_value: Set(amount),
        currency: Set(order.currency.clone()),
        reason: Set(new.reason.clone()),
        app_id: Set(new.app_id),
        order_id: Set(new.order_id),
        user_id: Set(new.user_id),
        shipping_costs_included: Set(new.shipping_costs_included),
        transaction_item_id: Set(new.transaction_item_id),
        status: Set("none".to_string()),
        reason_reference_id: Set(new.reason_reference_id),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    for l in &new.lines {
        order_ordergrantedrefundline::ActiveModel {
            quantity: Set(l.quantity),
            granted_refund_id: Set(row.id),
            order_line_id: Set(l.order_line_id),
            reason: Set(l.reason.clone()),
            reason_reference_id: Set(l.reason_reference_id),
            ..Default::default()
        }
        .insert(txn)
        .await?;
    }
    payments::refresh_order_statuses(txn, Some(order.id)).await?;
    Ok(row.id)
}

/// Recompute status from the last refund-family event on the linked
/// transaction — exact port of Django's
/// `calculate_order_granted_refund_status`. No event yet → keep `none`.
pub async fn refresh_grant_status(
    db: &impl sea_orm::ConnectionTrait,
    grant_id: i32,
) -> Result<String> {
    use crate::entities::payment_transactionevent;
    let grant = order_ordergrantedrefund::Entity::find_by_id(grant_id)
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("granted refund {grant_id} not found")))?;
    let Some(txn_id) = grant.transaction_item_id else {
        return Ok(grant.status);
    };
    let last = payment_transactionevent::Entity::find()
        .filter(payment_transactionevent::Column::TransactionId.eq(txn_id))
        // Completion evidence must belong to THIS grant: an unrelated refund
        // on the same transaction must not mark this grant successful.
        .filter(
            payment_transactionevent::Column::RelatedGrantedRefundId.eq(Some(grant_id)),
        )
        .filter(
            payment_transactionevent::Column::Type.is_in(vec![
                "refund_request".to_string(),
                "refund_success".to_string(),
                "refund_reverse".to_string(),
                "refund_failure".to_string(),
            ]),
        )
        .order_by_asc(payment_transactionevent::Column::CreatedAt)
        .order_by_asc(payment_transactionevent::Column::Id)
        .all(db)
        .await?
        .pop();
    let Some(ev) = last else {
        return Ok(grant.status);
    };
    let next = match ev.r#type.as_str() {
        "refund_success" => "success",
        "refund_request" => "pending",
        "refund_failure" => "failure",
        _ => "none",
    };
    if next != grant.status {
        let mut am: order_ordergrantedrefund::ActiveModel = grant.into();
        am.status = Set(next.to_string());
        am.updated_at = Set(Utc::now().into());
        am.update(db).await?;
    }
    Ok(next.to_string())
}

#[derive(Debug)]
pub struct ExecuteOutcome {
    pub view: GrantView,
    pub replayed: bool,
    pub delivery_ids: Vec<i32>,
}

/// Execute the decision: run the money refund (guarded, idempotent on the
/// key) with the event linked back to this grant, then flip status.
/// Replay (already `success`) returns the view without touching money.
pub async fn execute_granted_refund(
    db: &DatabaseConnection,
    grant_id: i32,
    idempotency_key: &str,
) -> Result<ExecuteOutcome> {
    use sea_orm::TransactionTrait;
    let txn = db.begin().await?;
    let replayed = execute_granted_refund_in(&txn, grant_id, idempotency_key).await?;
    txn.commit().await?;
    let current = view(db, grant_id).await?;
    crate::order_ops::refresh_order_money(db, current.order_id).await?;
    if replayed {
        return Ok(ExecuteOutcome { view: current, replayed: true, delivery_ids: vec![] });
    }

    // Outbox, same contract as complete/cancel (post-commit send by caller).
    let channel_id: Option<i32> = order_order::Entity::find_by_id(current.order_id)
        .select_only()
        .column(order_order::Column::ChannelId)
        .into_tuple::<i32>()
        .one(db)
        .await?;
    let ch_slug = match channel_id {
        Some(cid) => match crate::catalog::channel_slug_for_id(db, cid).await {
            Ok(s) => Some(s),
            Err(DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(_))) => None,
            Err(e) => return Err(e),
        },
        None => None,
    };
    let payload = serde_json::json!({
        "id": current.order_id.to_string(),
        "granted_refund_id": grant_id,
        "status": "success",
    })
    .to_string();
    let delivery_ids =
        webhooks::trigger_event(db, "order_updated", ch_slug.as_deref(), &payload).await?;
    Ok(ExecuteOutcome {
        view: view(db, grant_id).await?,
        replayed: false,
        delivery_ids,
    })
}

/// Transactional core of [`execute_granted_refund`]: guarded money move +
/// status flip, no transaction management, no outbox (the caller emits
/// events on its own transaction). Returns `replayed`.
pub async fn execute_granted_refund_in(
    txn: &impl sea_orm::ConnectionTrait,
    grant_id: i32,
    idempotency_key: &str,
) -> Result<bool> {
    let row = order_ordergrantedrefund::Entity::find_by_id(grant_id)
        .lock(LockType::NoKeyUpdate)
        .one(txn)
        .await?
        .ok_or_else(|| fail(format!("granted refund {grant_id} not found")))?;
    if row.status == "success" {
        return Ok(true);
    }
    if row.amount_value <= Decimal::ZERO {
        return Err(fail("granted refund amount must be positive"));
    }
    let Some(txn_id) = row.transaction_item_id else {
        return Err(fail("granted refund has no transaction linked"));
    };
    // Scope the key to the grant so a generic refund with the same key cannot
    // collide with this grant's events.
    let scoped_key = format!("grant-{grant_id}:{idempotency_key}");
    payments::refund_in(txn, txn_id, row.amount_value, &scoped_key, Some(grant_id)).await?;
    refresh_grant_status(txn, grant_id).await?;
    Ok(false)
}

pub async fn view(db: &impl sea_orm::ConnectionTrait, grant_id: i32) -> Result<GrantView> {
    let row = order_ordergrantedrefund::Entity::find_by_id(grant_id)
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("granted refund {grant_id} not found")))?;
    let lines = order_ordergrantedrefundline::Entity::find()
        .filter(order_ordergrantedrefundline::Column::GrantedRefundId.eq(grant_id))
        .all(db)
        .await?;
    Ok(GrantView {
        id: row.id,
        order_id: row.order_id,
        amount: row.amount_value,
        currency: row.currency,
        status: row.status,
        reason: row.reason,
        transaction_item_id: row.transaction_item_id,
        lines: lines
            .into_iter()
            .map(|l| GrantLineView {
                order_line_id: l.order_line_id,
                quantity: l.quantity,
            })
            .collect(),
    })
}

pub struct PaidRefund {
    pub grant_id: i32,
    pub transaction_id: i32,
    pub amount: Decimal,
}

/// Refund `amount` across the order's charged transactions, oldest first.
/// One grant per touched transaction (each a complete decision: amount +
/// link + execution + success status), all inside the caller's transaction.
///
/// Django links a grant to a single transaction and never auto-distributes;
/// distribution here is our paid-cancel/return improvement (staff picks
/// nothing, money still traces per-transaction). Sync manual settlement
/// only: an async PSP would leave the business operation half-done.
pub async fn refund_across_charged_in(
    txn: &impl sea_orm::ConnectionTrait,
    order_id: uuid::Uuid,
    amount: Decimal,
    reason: &str,
    key_prefix: &str,
) -> Result<Vec<PaidRefund>> {
    if amount <= Decimal::ZERO {
        return Err(fail("refund amount must be positive"));
    }
    let txns = payment_transactionitem::Entity::find()
        .filter(payment_transactionitem::Column::OrderId.eq(order_id))
        .order_by_asc(payment_transactionitem::Column::Id)
        .lock(LockType::Update)
        .all(txn)
        .await?;
    // Net buckets: `charged_value` is already net of refunds, so it alone
    // is the per-transaction unrefunded remainder.
    let avail: Decimal = txns.iter().map(|t| t.charged_value).sum();
    if avail < amount {
        return Err(fail(format!(
            "cannot refund {amount}: only {avail} charged and unrefunded on order {order_id}"
        )));
    }
    let mut remaining = amount;
    let mut out = Vec::new();
    for t in &txns {
        if remaining <= Decimal::ZERO {
            break;
        }
        let take = t.charged_value.min(remaining);
        if take <= Decimal::ZERO {
            continue;
        }
        let grant_id = create_granted_refund_in(
            txn,
            &NewGrant {
                order_id,
                transaction_item_id: Some(t.id),
                amount: Some(take),
                lines: vec![],
                reason: reason.to_string(),
                shipping_costs_included: false,
                user_id: None,
                app_id: None,
            },
        )
        .await?;
        payments::refund_in(txn, t.id, take, &format!("{key_prefix}-t{}", t.id), Some(grant_id))
            .await?;
        refresh_grant_status(txn, grant_id).await?;
        remaining -= take;
        out.push(PaidRefund { grant_id, transaction_id: t.id, amount: take });
    }
    debug_assert!(remaining <= Decimal::ZERO);
    Ok(out)
}

pub struct UpdateGrant {
    pub amount: Option<Decimal>,
    pub reason: Option<String>,
    pub transaction_item_id: Option<Option<i32>>,
    pub grant_refund_for_shipping: bool,
    pub add_lines: Vec<GrantLineInput>,
    pub remove_line_ids: Vec<i32>,
}

pub struct UpdateGrantDetailed {
    pub amount: Option<Decimal>,
    pub reason: Option<String>,
    pub reason_reference_id: Option<i32>,
    pub transaction_item_id: Option<Option<i32>>,
    pub grant_refund_for_shipping: Option<bool>,
    pub add_lines: Vec<GrantLineReasonInput>,
    pub remove_line_ids: Vec<i32>,
}

/// Update a granted refund (Django `orderGrantRefundUpdate`):
/// - at least one field required;
/// - status pending/success → only reason editable;
/// - remove_lines are `OrderGrantedRefundLine` pks of THIS grant;
/// - added lines re-run the grantable-remainder guard.
pub async fn update_granted_refund(
    db: &DatabaseConnection,
    grant_id: i32,
    upd: &UpdateGrant,
) -> Result<GrantView> {
    let detailed = UpdateGrantDetailed {
        amount: upd.amount,
        reason: upd.reason.clone(),
        reason_reference_id: None,
        transaction_item_id: upd.transaction_item_id,
        grant_refund_for_shipping: if upd.grant_refund_for_shipping {
            Some(true)
        } else {
            None
        },
        add_lines: upd
            .add_lines
            .iter()
            .map(|l| GrantLineReasonInput {
                order_line_id: l.order_line_id,
                quantity: l.quantity,
                reason: None,
                reason_reference_id: None,
            })
            .collect(),
        remove_line_ids: upd.remove_line_ids.clone(),
    };
    update_granted_refund_detailed(db, grant_id, &detailed).await
}

/// Full Saleor 3.23 `orderGrantRefundUpdate` implementation: locks the order
/// then the grant (`FOR UPDATE`), supports `grant_refund_for_shipping: Some(false)`,
/// `reason_reference_id`, per-line `reason`/`reason_reference_id`, recalculates
/// `amount_value` when lines or shipping change without an explicit amount, and
/// validates transaction charged coverage.
pub async fn update_granted_refund_detailed(
    db: &DatabaseConnection,
    grant_id: i32,
    upd: &UpdateGrantDetailed,
) -> Result<GrantView> {
    let touched = upd.amount.is_some()
        || upd.reason.is_some()
        || upd.reason_reference_id.is_some()
        || upd.transaction_item_id.is_some()
        || upd.grant_refund_for_shipping.is_some()
        || !upd.add_lines.is_empty()
        || !upd.remove_line_ids.is_empty();
    if !touched {
        return Err(fail("at least one field needs to be provided to process update"));
    }
    let txn = db.begin().await?;
    let order_id: uuid::Uuid = order_ordergrantedrefund::Entity::find_by_id(grant_id)
        .select_only()
        .column(order_ordergrantedrefund::Column::OrderId)
        .into_tuple::<uuid::Uuid>()
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("granted refund {grant_id} not found")))?;
    // Lock order first, then grant — matches creation lock order to prevent deadlocks.
    let order = order_order::Entity::find_by_id(order_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order not found"))?;
    let g = order_ordergrantedrefund::Entity::find_by_id(grant_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("granted refund {grant_id} not found")))?;
    let locked = g.status == "pending" || g.status == "success";
    let non_reason_change = upd.amount.is_some()
        || upd.reason_reference_id.is_some()
        || upd.transaction_item_id.is_some()
        || upd.grant_refund_for_shipping.is_some()
        || !upd.add_lines.is_empty()
        || !upd.remove_line_ids.is_empty();
    if locked && non_reason_change {
        return Err(fail(
            "only reason can be updated when status is pending or success",
        ));
    }
    if upd.grant_refund_for_shipping == Some(true)
        && shipping_costs_already_granted(&txn, order.id, Some(grant_id)).await?
    {
        return Err(fail("shipping costs have already been granted"));
    }

    let current_amount = g.amount_value;
    let current_shipping = g.shipping_costs_included;
    let mut effective_txn_id = g.transaction_item_id;
    let mut effective_txn_charged: Option<Decimal> = None;

    if let Some(t) = upd.transaction_item_id {
        if let Some(tid) = t {
            let row = payment_transactionitem::Entity::find_by_id(tid)
                .lock(LockType::Update)
                .one(&txn)
                .await?
                .ok_or_else(|| fail(format!("transaction {tid} not found")))?;
            if row.order_id != Some(order.id) {
                return Err(fail(format!(
                    "transaction {tid} does not belong to order {}",
                    order.id
                )));
            }
            if row.currency != order.currency {
                return Err(fail("transaction currency must match the order"));
            }
            effective_txn_charged = Some(row.charged_value);
        }
        effective_txn_id = t;
    } else if let Some(tid) = effective_txn_id {
        if let Some(row) = payment_transactionitem::Entity::find_by_id(tid)
            .lock(LockType::Update)
            .one(&txn)
            .await?
        {
            effective_txn_charged = Some(row.charged_value);
        }
    }

    let amount_not_changed = upd.add_lines.is_empty()
        && upd.remove_line_ids.is_empty()
        && upd.amount.is_none()
        && upd.grant_refund_for_shipping.is_none();

    if let Some(a) = upd.amount {
        if a <= Decimal::ZERO {
            return Err(fail("amount must be positive"));
        }
        if let Some(charged) = effective_txn_charged {
            if a > charged {
                return Err(fail(format!(
                    "amount cannot be greater than the charged amount ({charged})"
                )));
            }
        }
    } else if upd.transaction_item_id.is_some() && amount_not_changed {
        if let Some(charged) = effective_txn_charged {
            if current_amount > charged {
                return Err(fail(format!(
                    "provided transaction does not have enough charged amount ({charged}) to cover {current_amount}"
                )));
            }
        }
    }

    // Validate all removed lines (deduplicated, deterministic order) before
    // deleting so freed quantity is immediately available for add_lines
    // (matches upstream exclude logic).
    let unique_remove_ids: std::collections::BTreeSet<i32> =
        upd.remove_line_ids.iter().copied().collect();
    let mut lines_to_delete = Vec::with_capacity(unique_remove_ids.len());
    for lid in unique_remove_ids {
        let l = order_ordergrantedrefundline::Entity::find_by_id(lid)
            .one(&txn)
            .await?
            .ok_or_else(|| fail(format!("granted refund line {lid} not found")))?;
        if l.granted_refund_id != grant_id {
            return Err(fail(format!(
                "line {lid} does not belong to this granted refund"
            )));
        }
        lines_to_delete.push(l);
    }
    for l in lines_to_delete {
        let dam: order_ordergrantedrefundline::ActiveModel = l.into();
        dam.delete(&txn).await?;
    }

    let existing_qty = granted_qty_for_lines(&txn, order.id, &[]).await?;
    let mut seen_qty: std::collections::HashMap<uuid::Uuid, i32> = std::collections::HashMap::new();
    for l in &upd.add_lines {
        if l.quantity <= 0 {
            return Err(fail("line quantity must be positive"));
        }
        let ol = order_orderline::Entity::find_by_id(l.order_line_id)
            .one(&txn)
            .await?
            .ok_or_else(|| fail(format!("order line {} not found", l.order_line_id)))?;
        if ol.order_id != order.id {
            return Err(fail("order line does not belong to this order"));
        }
        let already = existing_qty.get(&l.order_line_id).copied().unwrap_or(0)
            + seen_qty.get(&l.order_line_id).copied().unwrap_or(0);
        if l.quantity > ol.quantity - already {
            return Err(fail(format!(
                "line {} only has {} grantable units left",
                l.order_line_id,
                ol.quantity - already
            )));
        }
        *seen_qty.entry(l.order_line_id).or_insert(0) += l.quantity;
        order_ordergrantedrefundline::ActiveModel {
            quantity: Set(l.quantity),
            granted_refund_id: Set(grant_id),
            order_line_id: Set(l.order_line_id),
            reason: Set(l.reason.clone()),
            reason_reference_id: Set(l.reason_reference_id),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }

    let next_shipping = upd.grant_refund_for_shipping.unwrap_or(current_shipping);
    let mut am: order_ordergrantedrefund::ActiveModel = g.into();
    if let Some(r) = upd.reason.clone() {
        am.reason = Set(r);
    }
    if let Some(rr) = upd.reason_reference_id {
        am.reason_reference_id = Set(Some(rr));
    }
    if upd.transaction_item_id.is_some() {
        am.transaction_item_id = Set(effective_txn_id);
    }
    if let Some(ship) = upd.grant_refund_for_shipping {
        am.shipping_costs_included = Set(ship);
    }
    if let Some(a) = upd.amount {
        am.amount_value = Set(a);
    } else if !upd.add_lines.is_empty()
        || !upd.remove_line_ids.is_empty()
        || upd.grant_refund_for_shipping.is_some()
    {
        // Recalculate from remaining lines + shipping, capped by transaction charged_value.
        let remaining_lines = order_ordergrantedrefundline::Entity::find()
            .filter(order_ordergrantedrefundline::Column::GrantedRefundId.eq(grant_id))
            .all(&txn)
            .await?;
        let mut recalc = Decimal::ZERO;
        for rl in &remaining_lines {
            if let Some(ol) = order_orderline::Entity::find_by_id(rl.order_line_id)
                .one(&txn)
                .await?
            {
                recalc += ol.unit_price_gross_amount * Decimal::from(rl.quantity);
            }
        }
        if next_shipping {
            recalc += order.shipping_price_gross_amount;
        }
        if let Some(charged) = effective_txn_charged {
            recalc = recalc.min(charged);
        }
        am.amount_value = Set(recalc.max(Decimal::ZERO));
    }
    am.updated_at = Set(Utc::now().into());
    am.update(&txn).await?;
    payments::refresh_order_statuses(&txn, Some(order.id)).await?;
    txn.commit().await?;
    view(db, grant_id).await
}
