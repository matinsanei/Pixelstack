//! Staff order operations (Django `saleor/graphql/order/mutations/*` parity).
//!
//! Django references (`saleor-core/saleor/graphql/order/mutations/`):
//! - Editable guard: `ORDER_EDITABLE_STATUS = (DRAFT, UNCONFIRMED)` —
//!   `orderLinesCreate/Update/Delete`, `orderDiscount*`, `orderLineDiscount*`
//!   reject anything else with `NOT_EDITABLE` ("Only draft and unconfirmed
//!   orders can be edited.").
//! - `orderConfirm`: unconfirmed + has lines → unfulfilled (`update_order_status`).
//! - `orderUpdate` rejects DRAFT; `orderUpdateShipping` clears on None.
//! - `orderMarkAsPaid` books a manual transaction for the remainder.
//! - `orderCapture/Refund/Void` are legacy-payment in Django; here they run
//!   the modern equivalent — CHARGE/REFUND/CANCEL request-actions across the
//!   order's transactions via the manual PSP (same ledger `transactionUpdate`
//!   uses), so money math never diverges between the two surfaces.
//! - Bucket semantics (match `payments::execute_via` guards): `authorized`
//!   is the REMAINING authorized (charge/cancel already decrement it),
//!   `charged` is NET of refunds. So capture/void take from `authorized`,
//!   refunds take from `charged` — never `authorized-charged` or
//!   `charged-refunded` (both double-count).
//! - Event type strings mirror `saleor/order/__init__.py::OrderEvents`
//!   (lowercase: `confirmed`, `order_marked_as_paid`, ...).

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, PaginatorTrait,
    QueryFilter, QuerySelect, Set, TransactionTrait,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    catalog::{channel_info, channel_slug_for_id, checkout_pricing},
    entities::{
        account_address, discount_orderdiscount, discount_orderlinediscount,
        order_order, order_orderevent, order_orderline, payment_transactionitem,
        shipping_shippingmethod, shipping_shippingmethodchannellisting,
    },
    order_store::{create_line_row, variant_details},
    DbError, Result,
};

fn fail(msg: impl Into<String>) -> DbError {
    DbError::Order(msg.into())
}

/// Django `ORDER_EDITABLE_STATUS`.
fn require_editable(status: &str) -> Result<()> {
    if status != "draft" && status != "unconfirmed" {
        return Err(fail("Only draft and unconfirmed orders can be edited."));
    }
    Ok(())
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

async fn lock_order(txn: &impl ConnectionTrait, order_id: Uuid) -> Result<order_order::Model> {
    order_order::Entity::find_by_id(order_id)
        .lock(sea_orm::sea_query::LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))
}

/// Recompute header totals from lines and persisted order discounts (pre-tax: net == gross).
async fn recalc_totals(txn: &impl ConnectionTrait, order_id: Uuid) -> Result<()> {
    use std::collections::HashMap;
    let order = lock_order(txn, order_id).await?;
    let lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(txn)
        .await?;
    let lines_total_net: Decimal = lines.iter().map(|l| l.total_price_net_amount).sum();
    let lines_total_gross: Decimal = lines.iter().map(|l| l.total_price_gross_amount).sum();
    let undiscounted_subtotal_net: Decimal = lines
        .iter()
        .map(|l| l.undiscounted_total_price_net_amount)
        .sum();
    let undiscounted_subtotal_gross: Decimal = lines
        .iter()
        .map(|l| l.undiscounted_total_price_gross_amount)
        .sum();
    let count = lines.len() as i32;

    let line_map: HashMap<Uuid, &order_orderline::Model> = lines
        .iter()
        .map(|l| (l.id, l))
        .collect();
    let line_ids: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
    let mut line_discounts = Decimal::ZERO;
    if !line_ids.is_empty() {
        let discounts = discount_orderlinediscount::Entity::find()
            .filter(discount_orderlinediscount::Column::LineId.is_in(line_ids))
            .all(txn)
            .await?;
        for d in discounts {
            let line = d.line_id.and_then(|id| line_map.get(&id).copied());
            let line_total = line
                .map(|l| l.total_price_gross_amount)
                .unwrap_or(Decimal::ZERO);
            let is_per_unit = d.voucher_id.is_some()
                || d.promotion_rule_id.is_some()
                || matches!(d.unique_type.as_deref(), Some("voucher") | Some("promotion"));
            // Manual line discounts are already baked into `line.total_price_*`
            // by `line_discount_update` / `line_discount_remove`.
            if d.r#type == "manual" {
                continue;
            }
            let amount = if d.value_type.eq_ignore_ascii_case("percentage") && is_per_unit {
                if let Some(l) = line {
                    let unit = l.undiscounted_unit_price_gross_amount;
                    let discounted = saleor_rustify_core::discount::apply_percentage(
                        unit,
                        d.value,
                        &d.currency,
                    );
                    ((unit - discounted).max(Decimal::ZERO) * Decimal::from(l.quantity))
                        .min(line_total)
                } else {
                    Decimal::ZERO
                }
            } else if d.value_type.eq_ignore_ascii_case("percentage") {
                (line_total * d.value / Decimal::from(100)).min(line_total)
            } else if is_per_unit {
                if let Some(l) = line {
                    (d.value.max(Decimal::ZERO) * Decimal::from(l.quantity)).min(line_total)
                } else {
                    Decimal::ZERO
                }
            } else {
                let base = if d.value > Decimal::ZERO { d.value } else { d.amount_value };
                base.min(line_total)
            };
            line_discounts += amount;
            if amount != d.amount_value {
                let mut dam: discount_orderlinediscount::ActiveModel = d.into();
                dam.amount_value = Set(amount);
                dam.update(txn).await?;
            }
        }
    }
    let subtotal_net = (lines_total_net - line_discounts).max(Decimal::ZERO);
    let subtotal_gross = (lines_total_gross - line_discounts).max(Decimal::ZERO);
    let subtotal = subtotal_gross;

    let order_discounts = discount_orderdiscount::Entity::find()
        .filter(discount_orderdiscount::Column::OrderId.eq(order_id))
        .all(txn)
        .await?;
    let mut order_promo_total = Decimal::ZERO;
    for d in &order_discounts {
        if d.r#type == "order_promotion" {
            order_promo_total += d.amount_value;
        }
    }
    let voucher_basis = (subtotal - order_promo_total).max(Decimal::ZERO);

    let mut order_discount_total = Decimal::ZERO;
    for d in order_discounts {
        match d.r#type.as_str() {
            "voucher" => {
                let is_shipping = if let Some(vid) = d.voucher_id {
                    crate::entities::discount_voucher::Entity::find_by_id(vid)
                        .select_only()
                        .column(crate::entities::discount_voucher::Column::Type)
                        .into_tuple::<String>()
                        .one(txn)
                        .await?
                        .as_deref()
                        == Some("shipping")
                } else {
                    false
                };
                if !is_shipping {
                    let amt = if d.value_type.eq_ignore_ascii_case("percentage") {
                        let after = saleor_rustify_core::discount::apply_percentage(
                            voucher_basis,
                            d.value,
                            &d.currency,
                        );
                        (voucher_basis - after).max(Decimal::ZERO)
                    } else if d.value_type.eq_ignore_ascii_case("fixed") {
                        d.value.min(voucher_basis).max(Decimal::ZERO)
                    } else {
                        d.amount_value
                    };
                    if amt != d.amount_value {
                        let mut dam: discount_orderdiscount::ActiveModel = d.into();
                        dam.amount_value = Set(amt);
                        dam.update(txn).await?;
                    }
                    order_discount_total += amt;
                }
            }
            "order_promotion" => {
                order_discount_total += d.amount_value;
            }
            "manual" => {
                let basis = (subtotal_gross + order.shipping_price_gross_amount).max(Decimal::ZERO);
                let amt = if d.value_type.eq_ignore_ascii_case("percentage") {
                    let after = saleor_rustify_core::discount::apply_percentage(
                        basis,
                        d.value,
                        &d.currency,
                    );
                    (basis - after).max(Decimal::ZERO)
                } else {
                    d.value.min(basis).max(Decimal::ZERO)
                };
                if amt != d.amount_value {
                    let mut dam: discount_orderdiscount::ActiveModel = d.into();
                    dam.amount_value = Set(amt);
                    dam.update(txn).await?;
                }
                order_discount_total += amt;
            }
            _ => {
                order_discount_total += d.amount_value;
            }
        }
    }

    let total_net = ((subtotal_net - order_discount_total).max(Decimal::ZERO)
        + order.shipping_price_net_amount)
        .max(Decimal::ZERO);
    let total_gross = ((subtotal_gross - order_discount_total).max(Decimal::ZERO)
        + order.shipping_price_gross_amount)
        .max(Decimal::ZERO);
    let undiscounted_total_net =
        (undiscounted_subtotal_net + order.shipping_price_net_amount).max(Decimal::ZERO);
    let undiscounted_total_gross =
        (undiscounted_subtotal_gross + order.shipping_price_gross_amount).max(Decimal::ZERO);
    let mut am: order_order::ActiveModel = order.into();
    am.total_net_amount = Set(total_net);
    am.total_gross_amount = Set(total_gross);
    am.base_total_amount = Set(total_gross);
    am.undiscounted_total_net_amount = Set(undiscounted_total_net);
    am.undiscounted_total_gross_amount = Set(undiscounted_total_gross);
    am.subtotal_net_amount = Set(subtotal_net);
    am.subtotal_gross_amount = Set(subtotal_gross);
    am.base_subtotal_amount = Set(subtotal_gross);
    am.lines_count = Set(count);
    am.updated_at = Set(Utc::now().into());
    am.update(txn).await?;
    apply_flat_rate_order_taxes(txn, order_id, order_discount_total + line_discounts).await?;
    Ok(())
}

/// Idempotently compute FLAT_RATES taxes for an order from its `base_*` prices,
/// respecting channel `tax_taxconfiguration` and per-country overrides.
/// No-op when `charge_taxes` is false or `tax_calculation_strategy` is `TAX_APP`.
pub(crate) async fn apply_flat_rate_order_taxes(
    txn: &impl ConnectionTrait,
    order_id: Uuid,
    non_shipping_discount_total: Decimal,
) -> Result<()> {
    let Some(order) = order_order::Entity::find_by_id(order_id).one(txn).await? else {
        return Ok(());
    };
    let tc = crate::entities::tax_taxconfiguration::Entity::find()
        .filter(crate::entities::tax_taxconfiguration::Column::ChannelId.eq(order.channel_id))
        .one(txn)
        .await?;
    let (mut charge_taxes, prices_with_tax, mut strategy, tc_id) = match tc {
        Some(r) => (
            r.charge_taxes,
            r.prices_entered_with_tax,
            r.tax_calculation_strategy,
            Some(r.id),
        ),
        None => (true, false, Some("FLAT_RATES".to_string()), None),
    };
    let country = {
        let mut c: Option<String> = None;
        if let Some(aid) = order.shipping_address_id.or(order.billing_address_id) {
            c = account_address::Entity::find_by_id(aid)
                .select_only()
                .column(account_address::Column::Country)
                .into_tuple::<String>()
                .one(txn)
                .await?
                .filter(|s| !s.trim().is_empty());
        }
        match c {
            Some(code) => code,
            None => crate::entities::channel_channel::Entity::find_by_id(order.channel_id)
                .select_only()
                .column(crate::entities::channel_channel::Column::DefaultCountry)
                .into_tuple::<String>()
                .one(txn)
                .await?
                .unwrap_or_default(),
        }
    };
    if country.trim().is_empty() {
        return Ok(());
    }
    if let Some(id) = tc_id {
        if let Some(pc) = crate::entities::tax_taxconfigurationpercountry::Entity::find()
            .filter(crate::entities::tax_taxconfigurationpercountry::Column::TaxConfigurationId.eq(id))
            .filter(crate::entities::tax_taxconfigurationpercountry::Column::Country.eq(&country))
            .one(txn)
            .await?
        {
            charge_taxes = pc.charge_taxes;
            if pc.tax_calculation_strategy.is_some() {
                strategy = pc.tax_calculation_strategy;
            }
        }
    }
    if !charge_taxes || matches!(strategy.as_deref(), Some("TAX_APP") | Some("tax_app")) {
        return Ok(());
    }
    let lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(txn)
        .await?;
    let mut sub_net = Decimal::ZERO;
    let mut sub_gross = Decimal::ZERO;
    let mut undisc_sub_net = Decimal::ZERO;
    let mut undisc_sub_gross = Decimal::ZERO;
    let hundred = Decimal::from(100);
    let zero = Decimal::ZERO;
    for l in lines {
        let rate_pct = if let Some(vid) = l.variant_id {
            let class = crate::taxes::class_for_variant(txn, vid).await.unwrap_or(None);
            crate::taxes::rate_for_class(txn, class, &country).await.unwrap_or(zero)
        } else {
            crate::taxes::rate_for_class(txn, None, &country).await.unwrap_or(zero)
        };
        let qty = Decimal::from(l.quantity);
        let base_unit = if l.base_unit_price_amount == zero && l.unit_price_gross_amount > zero {
            l.unit_price_gross_amount
        } else {
            l.base_unit_price_amount
        };
        let undisc_base_unit = if l.undiscounted_base_unit_price_amount == zero
            && l.undiscounted_unit_price_gross_amount > zero
        {
            l.undiscounted_unit_price_gross_amount
        } else {
            l.undiscounted_base_unit_price_amount
        };
        let (u_net, u_gross) =
            saleor_rustify_core::tax::flat_rate_tax(base_unit, rate_pct, prices_with_tax);
        let (uu_net, uu_gross) = saleor_rustify_core::tax::flat_rate_tax(
            undisc_base_unit,
            rate_pct,
            prices_with_tax,
        );
        let (t_net, _) = saleor_rustify_core::tax::flat_rate_tax(u_net * qty, zero, false);
        let (t_gross, _) = saleor_rustify_core::tax::flat_rate_tax(u_gross * qty, zero, false);
        let (ut_net, _) = saleor_rustify_core::tax::flat_rate_tax(uu_net * qty, zero, false);
        let (ut_gross, _) = saleor_rustify_core::tax::flat_rate_tax(uu_gross * qty, zero, false);
        sub_net += t_net;
        sub_gross += t_gross;
        undisc_sub_net += ut_net;
        undisc_sub_gross += ut_gross;
        let mut lam: order_orderline::ActiveModel = l.into();
        lam.tax_rate = Set(Some((rate_pct / hundred).round_dp(4)));
        lam.unit_price_net_amount = Set(u_net);
        lam.unit_price_gross_amount = Set(u_gross);
        lam.total_price_net_amount = Set(t_net);
        lam.total_price_gross_amount = Set(t_gross);
        lam.undiscounted_unit_price_net_amount = Set(uu_net);
        lam.undiscounted_unit_price_gross_amount = Set(uu_gross);
        lam.undiscounted_total_price_net_amount = Set(ut_net);
        lam.undiscounted_total_price_gross_amount = Set(ut_gross);
        lam.update(txn).await?;
    }
    // Apply non-shipping order/line discounts proportionally (never shipping vouchers).
    let odisc = non_shipping_discount_total.max(zero);
    if odisc > zero && sub_gross > zero {
        let ratio = ((sub_gross - odisc).max(zero) / sub_gross).min(Decimal::ONE);
        let (adj_n, _) = saleor_rustify_core::tax::flat_rate_tax(sub_net * ratio, zero, false);
        let (adj_g, _) = saleor_rustify_core::tax::flat_rate_tax(sub_gross * ratio, zero, false);
        sub_net = adj_n;
        sub_gross = adj_g;
    }
    let ship_rate_pct = crate::taxes::rate_for_class(txn, order.shipping_tax_class_id, &country)
        .await
        .unwrap_or(zero);
    let (ship_net, ship_gross) = saleor_rustify_core::tax::flat_rate_tax(
        order.base_shipping_price_amount,
        ship_rate_pct,
        prices_with_tax,
    );
    let mut am: order_order::ActiveModel = order.into();
    am.shipping_tax_rate = Set(Some((ship_rate_pct / hundred).round_dp(4)));
    am.shipping_price_net_amount = Set(ship_net);
    am.shipping_price_gross_amount = Set(ship_gross);
    am.subtotal_net_amount = Set(sub_net);
    am.subtotal_gross_amount = Set(sub_gross);
    am.total_net_amount = Set((sub_net + ship_net).max(zero));
    am.total_gross_amount = Set((sub_gross + ship_gross).max(zero));
    am.undiscounted_total_net_amount = Set((undisc_sub_net + ship_net).max(zero));
    am.undiscounted_total_gross_amount = Set((undisc_sub_gross + ship_gross).max(zero));
    am.update(txn).await?;
    Ok(())
}

/// Confirm an unconfirmed order (must hold lines) → unfulfilled.
pub async fn confirm_order(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    actor_id: Option<i32>,
) -> Result<()> {
    let txn = db.begin().await?;
    let order = lock_order(&txn, order_id).await?;
    if order.status != "unconfirmed" {
        return Err(fail(
            "Provided order id belongs to an order with status different than unconfirmed.",
        ));
    }
    let n = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .count(&txn)
        .await?;
    if n == 0 {
        return Err(fail(
            "Provided order id belongs to an order without products.",
        ));
    }
    let order_channel_id = order.channel_id;
    let display_gross: Option<bool> = crate::entities::tax_taxconfiguration::Entity::find()
        .filter(crate::entities::tax_taxconfiguration::Column::ChannelId.eq(order_channel_id))
        .select_only()
        .column(crate::entities::tax_taxconfiguration::Column::DisplayGrossPrices)
        .into_tuple::<bool>()
        .one(&txn)
        .await?;
    let mut am: order_order::ActiveModel = order.into();
    am.status = Set("unfulfilled".to_string());
    if let Some(dg) = display_gross {
        am.display_gross_prices = Set(dg);
    }
    am.updated_at = Set(Utc::now().into());
    am.update(&txn).await?;
    write_event(&txn, order_id, "confirmed", json!({}), actor_id).await?;
    let slug = channel_slug_for_id(&txn, order_channel_id).await.unwrap_or_default();
    let payload = json!({"order_id": order_id.to_string()}).to_string();
    crate::webhooks::trigger_event_tx(&txn, "ORDER_CONFIRMED", Some(&slug), &payload).await?;
    txn.commit().await?;
    Ok(())
}

/// Refresh the order's money columns from its transaction sums (Django's
/// `update_order_charge_status` also writes these, not just the statuses).
pub async fn refresh_order_money(db: &impl ConnectionTrait, order_id: Uuid) -> Result<()> {
    let txns = payment_transactionitem::Entity::find()
        .filter(payment_transactionitem::Column::OrderId.eq(order_id))
        .all(db)
        .await?;
    let authorized: Decimal = txns.iter().map(|t| t.authorized_value).sum();
    let charged: Decimal = txns.iter().map(|t| t.charged_value).sum();
    if let Some(order) = order_order::Entity::find_by_id(order_id).one(db).await? {
        let mut am: order_order::ActiveModel = order.into();
        am.total_authorized_amount = Set(authorized);
        am.total_charged_amount = Set(charged);
        am.updated_at = Set(Utc::now().into());
        am.update(db).await?;
    }
    crate::payments::refresh_order_statuses(db, Some(order_id)).await?;
    Ok(())
}

/// Monotonic per-order operation sequence derived from immutable
/// `order_orderevent` rows inside the order row-lock transaction (so user-editable
/// `private_metadata` cannot reset it). A failed transaction rolls back the
/// event insert, while committed partial operations advance the sequence.
async fn next_op_seq(txn: &impl ConnectionTrait, order_id: Uuid) -> Result<u64> {
    let count = order_orderevent::Entity::find()
        .filter(order_orderevent::Column::OrderId.eq(order_id))
        .filter(order_orderevent::Column::Type.is_in([
            "payment_captured",
            "payment_refunded",
            "payment_voided",
        ]))
        .count(txn)
        .await?;
    Ok(count + 1)
}

/// Capture `amount` across the order's transactions (charge authorized
/// remainders). Payment events, order events and totals commit atomically in
/// one transaction under the order row lock. Returns the captured total.
pub async fn capture_order(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    amount: Decimal,
    actor_id: Option<i32>,
) -> Result<Decimal> {
    if amount <= Decimal::ZERO {
        return Err(fail("capture amount must be positive"));
    }
    let txn = db.begin().await?;
    let order = order_order::Entity::find_by_id(order_id)
        .lock(sea_orm::sea_query::LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    let ids: Vec<i32> = payment_transactionitem::Entity::find()
        .select_only()
        .column(payment_transactionitem::Column::Id)
        .filter(payment_transactionitem::Column::OrderId.eq(order_id))
        .into_tuple()
        .all(&txn)
        .await?;
    if ids.is_empty() {
        txn.rollback().await?;
        return Err(fail("order has no transactions to capture"));
    }
    let seq = next_op_seq(&txn, order_id).await?;
    let mut left = amount;
    let mut captured = Decimal::ZERO;
    for tid in ids {
        if left <= Decimal::ZERO {
            break;
        }
        let v = crate::payments::view(&txn, tid).await?;
        let avail = v.authorized;
        if avail <= Decimal::ZERO {
            continue;
        }
        let take = avail.min(left);
        let key = format!("order-capture-{order_id}-{tid}-{seq}");
        crate::payments::charge_in(&txn, tid, take, &key).await?;
        captured += take;
        left -= take;
    }
    if captured <= Decimal::ZERO {
        txn.rollback().await?;
        return Err(fail("nothing available to capture"));
    }
    write_event(
        &txn,
        order_id,
        "payment_captured",
        json!({"amount": captured.to_string()}),
        actor_id,
    )
    .await?;
    let fresh: Decimal = payment_transactionitem::Entity::find()
        .select_only()
        .column(payment_transactionitem::Column::ChargedValue)
        .filter(payment_transactionitem::Column::OrderId.eq(order_id))
        .into_tuple::<Decimal>()
        .all(&txn)
        .await?
        .into_iter()
        .sum();
    if fresh >= order.total_gross_amount {
        write_event(&txn, order_id, "order_fully_paid", json!({}), actor_id).await?;
    }
    refresh_order_money(&txn, order_id).await?;
    txn.commit().await?;
    Ok(captured)
}

/// Refund `amount` across the order's transactions (refund charged remainders).
pub async fn refund_order(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    amount: Decimal,
    actor_id: Option<i32>,
) -> Result<Decimal> {
    if amount <= Decimal::ZERO {
        return Err(fail("refund amount must be positive"));
    }
    let txn = db.begin().await?;
    let _order = order_order::Entity::find_by_id(order_id)
        .lock(sea_orm::sea_query::LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    let has_gift_card = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .filter(order_orderline::Column::IsGiftCard.eq(true))
        .one(&txn)
        .await?
        .is_some();
    if has_gift_card {
        return Err(fail("Cannot refund order containing gift cards."));
    }
    let ids: Vec<i32> = payment_transactionitem::Entity::find()
        .select_only()
        .column(payment_transactionitem::Column::Id)
        .filter(payment_transactionitem::Column::OrderId.eq(order_id))
        .into_tuple()
        .all(&txn)
        .await?;
    let seq = next_op_seq(&txn, order_id).await?;
    let mut left = amount;
    let mut refunded = Decimal::ZERO;
    for tid in ids {
        if left <= Decimal::ZERO {
            break;
        }
        let v = crate::payments::view(&txn, tid).await?;
        let avail = v.charged;
        if avail <= Decimal::ZERO {
            continue;
        }
        let take = avail.min(left);
        let key = format!("order-refund-{order_id}-{tid}-{seq}");
        crate::payments::refund_in(&txn, tid, take, &key, None).await?;
        refunded += take;
        left -= take;
    }
    if refunded <= Decimal::ZERO {
        txn.rollback().await?;
        return Err(fail("nothing available to refund"));
    }
    write_event(
        &txn,
        order_id,
        "payment_refunded",
        json!({"amount": refunded.to_string()}),
        actor_id,
    )
    .await?;
    refresh_order_money(&txn, order_id).await?;
    txn.commit().await?;
    Ok(refunded)
}

/// Void = cancel every authorized remainder on the order's transactions.
pub async fn void_order(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    actor_id: Option<i32>,
) -> Result<()> {
    let txn = db.begin().await?;
    let _order = order_order::Entity::find_by_id(order_id)
        .lock(sea_orm::sea_query::LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    let ids: Vec<i32> = payment_transactionitem::Entity::find()
        .select_only()
        .column(payment_transactionitem::Column::Id)
        .filter(payment_transactionitem::Column::OrderId.eq(order_id))
        .into_tuple()
        .all(&txn)
        .await?;
    let seq = next_op_seq(&txn, order_id).await?;
    let mut n = 0;
    for tid in ids {
        let v = crate::payments::view(&txn, tid).await?;
        let avail = v.authorized;
        if avail > Decimal::ZERO {
            let key = format!("order-void-{order_id}-{tid}-{seq}");
            crate::payments::cancel_in(&txn, tid, avail, &key).await?;
            n += 1;
        }
    }
    if n == 0 {
        txn.rollback().await?;
        return Err(fail("nothing available to void"));
    }
    write_event(&txn, order_id, "payment_voided", json!({}), actor_id).await?;
    refresh_order_money(&txn, order_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Mark as paid: book one manual transaction for the outstanding remainder
/// (Django `mark_order_as_paid_with_transaction`).
pub async fn mark_order_as_paid(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    transaction_reference: Option<String>,
    actor_id: Option<i32>,
) -> Result<()> {
    let order = order_order::Entity::find_by_id(order_id)
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    if order.status == "draft" {
        return Err(fail("cannot mark a draft order as paid"));
    }
    let charged: Decimal = payment_transactionitem::Entity::find()
        .select_only()
        .column(payment_transactionitem::Column::ChargedValue)
        .filter(payment_transactionitem::Column::OrderId.eq(order_id))
        .into_tuple::<Decimal>()
        .all(db)
        .await?
        .into_iter()
        .sum();
    let outstanding = order.total_gross_amount - charged;
    if outstanding <= Decimal::ZERO {
        return Err(fail("order is already paid"));
    }
    let key = format!("mark-paid-{order_id}");
    let created = crate::payments::create_transaction(
        db,
        &crate::payments::NewTransaction {
            checkout_id: None,
            order_id: Some(order_id),
            currency: order.currency.clone(),
            name: String::new(),
            app_identifier: None,
            idempotency_key: Some(key.clone()),
            available_actions: vec!["refund".into()],
        },
    )
    .await?;
    crate::payments::authorize(db, created.id, outstanding, &format!("{key}-auth")).await?;
    crate::payments::charge(db, created.id, outstanding, &format!("{key}-charge")).await?;
    if let Some(r) = transaction_reference.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
        if let Some(row) = payment_transactionitem::Entity::find_by_id(created.id).one(db).await? {
            let mut am: payment_transactionitem::ActiveModel = row.into();
            am.psp_reference = Set(Some(r));
            am.update(db).await?;
        }
    }
    let txn = db.begin().await?;
    write_event(
        &txn,
        order_id,
        "order_marked_as_paid",
        json!({"amount": outstanding.to_string()}),
        actor_id,
    )
    .await?;
    txn.commit().await?;
    refresh_order_money(db, order_id).await?;
    Ok(())
}

pub struct OrderAddressInput {
    pub first_name: String,
    pub last_name: String,
    pub street1: String,
    pub street2: String,
    pub city: String,
    pub postal_code: String,
    pub country: String,
    pub country_area: String,
    pub phone: String,
    pub company_name: String,
    pub validation_skipped: bool,
}

pub async fn insert_address(
    txn: &impl ConnectionTrait,
    a: &OrderAddressInput,
) -> Result<i32> {
    let city = if matches!(
        a.country.to_ascii_uppercase().as_str(),
        "US" | "PL" | "DE" | "XK" | "CZ"
    ) {
        a.city.to_uppercase()
    } else {
        a.city.clone()
    };
    let row = account_address::ActiveModel {
        first_name: Set(a.first_name.clone()),
        last_name: Set(a.last_name.clone()),
        company_name: Set(a.company_name.clone()),
        street_address_1: Set(a.street1.clone()),
        street_address_2: Set(a.street2.clone()),
        city: Set(city),
        city_area: Set(String::new()),
        postal_code: Set(a.postal_code.clone()),
        country: Set(a.country.clone()),
        country_area: Set(a.country_area.clone()),
        phone: Set(a.phone.clone()),
        metadata: Set(serde_json::json!({})),
        private_metadata: Set(serde_json::json!({})),
        validation_skipped: Set(a.validation_skipped),
        ..Default::default()
    }
    .insert(txn)
    .await?;
    Ok(row.id)
}

/// Staff order update (Django `orderUpdate`): addresses, email, language,
/// external reference. Rejects DRAFT (drafts go through `draftOrderUpdate`).
#[allow(clippy::too_many_arguments)]
pub async fn update_order(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    user_email: Option<String>,
    external_reference: Option<String>,
    language_code: Option<String>,
    billing: Option<OrderAddressInput>,
    shipping: Option<OrderAddressInput>,
    actor_id: Option<i32>,
) -> Result<()> {
    let txn = db.begin().await?;
    let order = lock_order(&txn, order_id).await?;
    if order.status == "draft" {
        return Err(fail("draft orders are edited via draftOrderUpdate"));
    }
    let mut am: order_order::ActiveModel = order.into();
    if let Some(e) = user_email.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
        // Link matching account user by email (case-insensitive, Saleor `order_update` parity).
        let matched_uid: Option<i32> = crate::entities::account_user::Entity::find()
            .select_only()
            .column(crate::entities::account_user::Column::Id)
            .filter(
                sea_orm::sea_query::Expr::expr(sea_orm::sea_query::Func::lower(
                    sea_orm::sea_query::Expr::col(crate::entities::account_user::Column::Email),
                ))
                .eq(e.to_lowercase()),
            )
            .into_tuple::<i32>()
            .one(&txn)
            .await?;
        am.user_email = Set(e);
        am.user_id = Set(matched_uid);
    }
    if let Some(r) = external_reference {
        let r_trimmed = r.trim().to_string();
        if !r_trimmed.is_empty() {
            let clash = order_order::Entity::find()
                .select_only()
                .column(order_order::Column::Id)
                .filter(order_order::Column::ExternalReference.eq(&r_trimmed))
                .filter(order_order::Column::Id.ne(order_id))
                .into_tuple::<Uuid>()
                .one(&txn)
                .await?;
            if clash.is_some() {
                return Err(fail("Order with this External reference already exists."));
            }
            am.external_reference = Set(Some(r_trimmed));
        } else {
            am.external_reference = Set(None);
        }
    }
    if let Some(l) = language_code {
        am.language_code = Set(l);
    }
    if let Some(b) = billing.as_ref() {
        am.billing_address_id = Set(Some(insert_address(&txn, b).await?));
        am.should_refresh_prices = Set(true);
    }
    if let Some(s) = shipping.as_ref() {
        am.shipping_address_id = Set(Some(insert_address(&txn, s).await?));
        am.should_refresh_prices = Set(true);
    }
    am.updated_at = Set(Utc::now().into());
    am.update(&txn).await?;
    write_event(&txn, order_id, "updated_address", json!({}), actor_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Change (or clear with None) the shipping method, repricing from the
/// channel listing (Django `ShippingMethodUpdateMixin`).
pub async fn update_order_shipping(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    shipping_method_id: Option<i32>,
    actor_id: Option<i32>,
) -> Result<()> {
    let txn = db.begin().await?;
    let order = lock_order(&txn, order_id).await?;
    require_editable(&order.status)?;
    let ch_id = order.channel_id;
    let shipping_addr_id = order.shipping_address_id;
    let mut am: order_order::ActiveModel = order.into();
    match shipping_method_id {
        None => {
            let needs_shipping = order_orderline::Entity::find()
                .filter(order_orderline::Column::OrderId.eq(order_id))
                .filter(order_orderline::Column::IsShippingRequired.eq(true))
                .count(&txn)
                .await?;
            if needs_shipping > 0 {
                return Err(fail("Shipping method is required for this order."));
            }
            am.shipping_method_id = Set(None);
            am.shipping_method_name = Set(None);
            am.shipping_price_net_amount = Set(Decimal::ZERO);
            am.shipping_price_gross_amount = Set(Decimal::ZERO);
            am.base_shipping_price_amount = Set(Decimal::ZERO);
            am.undiscounted_base_shipping_price_amount = Set(Decimal::ZERO);
            am.shipping_tax_rate = Set(Some(Decimal::ZERO));
            am.shipping_tax_class_id = Set(None);
            am.shipping_tax_class_name = Set(None);
            am.shipping_tax_class_metadata = Set(json!({}));
            am.shipping_tax_class_private_metadata = Set(json!({}));
        }
        Some(mid) => {
            let Some(addr_id) = shipping_addr_id else {
                return Err(fail(
                    "Cannot choose a shipping method for an order without the shipping address.",
                ));
            };
            let sm = shipping_shippingmethod::Entity::find_by_id(mid)
                .one(&txn)
                .await?
                .ok_or_else(|| fail(format!("shipping method {mid} not found")))?;
            let listing = shipping_shippingmethodchannellisting::Entity::find()
                .filter(shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(mid))
                .filter(shipping_shippingmethodchannellisting::Column::ChannelId.eq(ch_id))
                .one(&txn)
                .await?
                .ok_or_else(|| fail("Shipping method is not available in this channel."))?;
            // Validate shipping zone covers the order's channel and shipping country.
            let zone_ok = txn
                .query_one(sea_orm::Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT sz.countries FROM shipping_shippingzone sz \
                     JOIN shipping_shippingzone_channels szc ON szc.shippingzone_id = sz.id \
                     WHERE sz.id = $1 AND szc.channel_id = $2",
                    [sm.shipping_zone_id.into(), ch_id.into()],
                ))
                .await?;
            let Some(zone_row) = zone_ok else {
                return Err(fail("Shipping method is not applicable."));
            };
            let addr = account_address::Entity::find_by_id(addr_id)
                .one(&txn)
                .await?;
            let mut ship_country = String::new();
            if let Some(addr) = addr {
                let countries: String = zone_row.try_get("", "countries").unwrap_or_default();
                let country = addr.country.trim().to_uppercase();
                ship_country = country.clone();
                if !country.is_empty()
                    && !countries.split(',').any(|c| {
                        c.trim_matches(|ch: char| {
                            ch.is_whitespace() || ch == '{' || ch == '}' || ch == '"'
                        })
                        .eq_ignore_ascii_case(&country)
                    })
                {
                    return Err(fail("Shipping method cannot be used with this order."));
                }
                // Check shipping method postal code rules.
                let rules = crate::entities::shipping_shippingmethodpostalcoderule::Entity::find()
                    .filter(
                        crate::entities::shipping_shippingmethodpostalcoderule::Column::ShippingMethodId
                            .eq(mid),
                    )
                    .all(&txn)
                    .await?;
                if !rules.is_empty() {
                    let pc = addr.postal_code.trim();
                    let matches_rule = |start: &str, end: &Option<String>| -> bool {
                        let s = start.trim();
                        match end.as_deref().map(str::trim).filter(|e| !e.is_empty()) {
                            Some(e) => pc >= s && pc <= e,
                            None => pc == s || pc.starts_with(s),
                        }
                    };
                    let has_include = rules.iter().any(|r| r.inclusion_type == "include");
                    let excluded = rules
                        .iter()
                        .any(|r| r.inclusion_type == "exclude" && matches_rule(&r.start, &r.end));
                    let included = rules
                        .iter()
                        .any(|r| r.inclusion_type == "include" && matches_rule(&r.start, &r.end));
                    if excluded || (has_include && !included) {
                        return Err(fail("Shipping method cannot be used with this order."));
                    }
                }
            }
            let price = listing.price_amount;
            let mut ship_net = price;
            let mut ship_gross = price;
            let mut ship_rate = Decimal::ZERO;
            // Denormalize shipping tax class (clear when method uses default tax).
            match sm.tax_class_id {
                Some(tc_id) => {
                    if let Some(tc) = crate::entities::tax_taxclass::Entity::find_by_id(tc_id)
                        .one(&txn)
                        .await?
                    {
                        am.shipping_tax_class_id = Set(Some(tc.id));
                        am.shipping_tax_class_name = Set(Some(tc.name));
                        am.shipping_tax_class_metadata = Set(tc.metadata);
                        am.shipping_tax_class_private_metadata = Set(tc.private_metadata);
                    } else {
                        am.shipping_tax_class_id = Set(None);
                        am.shipping_tax_class_name = Set(None);
                        am.shipping_tax_class_metadata = Set(json!({}));
                        am.shipping_tax_class_private_metadata = Set(json!({}));
                    }
                }
                None => {
                    am.shipping_tax_class_id = Set(None);
                    am.shipping_tax_class_name = Set(None);
                    am.shipping_tax_class_metadata = Set(json!({}));
                    am.shipping_tax_class_private_metadata = Set(json!({}));
                }
            }
            // Apply flat-rate shipping tax if configured on channel.
            if let Some(tconf) = crate::entities::tax_taxconfiguration::Entity::find()
                .filter(crate::entities::tax_taxconfiguration::Column::ChannelId.eq(ch_id))
                .one(&txn)
                .await?
            {
                if tconf.charge_taxes
                    && tconf.tax_calculation_strategy.as_deref() == Some("FLAT_RATES")
                    && !ship_country.is_empty()
                {
                    let rate_opt: Option<Decimal> = if let Some(tc_id) = sm.tax_class_id {
                        crate::entities::tax_taxclasscountryrate::Entity::find()
                            .filter(
                                crate::entities::tax_taxclasscountryrate::Column::TaxClassId
                                    .eq(tc_id),
                            )
                            .filter(
                                crate::entities::tax_taxclasscountryrate::Column::Country
                                    .eq(&ship_country),
                            )
                            .select_only()
                            .column(crate::entities::tax_taxclasscountryrate::Column::Rate)
                            .into_tuple::<Decimal>()
                            .one(&txn)
                            .await?
                    } else {
                        None
                    };
                    if let Some(pct) = rate_opt {
                        if pct > Decimal::ZERO {
                            let r = pct / Decimal::from(100);
                            ship_rate = r;
                            if tconf.prices_entered_with_tax {
                                ship_gross = price;
                                ship_net = (price / (Decimal::ONE + r)).round_dp(2);
                            } else {
                                ship_net = price;
                                ship_gross = (price * (Decimal::ONE + r)).round_dp(2);
                            }
                        }
                    }
                }
            }
            am.shipping_method_id = Set(Some(mid));
            am.shipping_method_name = Set(Some(sm.name));
            am.shipping_price_net_amount = Set(ship_net);
            am.shipping_price_gross_amount = Set(ship_gross);
            am.base_shipping_price_amount = Set(price);
            am.undiscounted_base_shipping_price_amount = Set(price);
            am.shipping_tax_rate = Set(Some(ship_rate));
        }
    }
    am.should_refresh_prices = Set(true);
    am.updated_at = Set(Utc::now().into());
    am.update(&txn).await?;
    recalc_totals(&txn, order_id).await?;
    write_event(&txn, order_id, "updated_shipping_method", json!({}), actor_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Edit a staff note's text (Django `orderNoteUpdate` — must be `note_added`).
pub use update_order_note as update_note;
pub async fn update_order_note(
    db: &sea_orm::DatabaseConnection,
    event_id: i32,
    message: &str,
) -> Result<Uuid> {
    let ev = order_orderevent::Entity::find_by_id(event_id)
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("note event {event_id} not found")))?;
    if ev.r#type != "note_added" {
        return Err(fail("only staff notes can be edited"));
    }
    let oid = ev.order_id;
    let mut am: order_orderevent::ActiveModel = ev.into();
    am.parameters = Set(json!({"message": message}));
    am.update(db).await?;
    Ok(oid)
}

pub struct NewOrderLine {
    pub variant_id: i32,
    pub quantity: i32,
}

pub struct NewOrderLineDetailed {
    pub variant_id: i32,
    pub quantity: i32,
    pub force_new_line: bool,
    pub price: Option<Decimal>,
}

/// Add lines to a draft/unconfirmed order (Django `orderLinesCreate`).
pub async fn create_lines(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    lines: Vec<NewOrderLine>,
    actor_id: Option<i32>,
) -> Result<()> {
    create_lines_detailed(
        db,
        order_id,
        lines
            .into_iter()
            .map(|l| NewOrderLineDetailed {
                variant_id: l.variant_id,
                quantity: l.quantity,
                force_new_line: false,
                price: None,
            })
            .collect(),
        actor_id,
    )
    .await
}

/// Add lines with optional `force_new_line` and custom `price` override.
pub async fn create_lines_detailed(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    lines: Vec<NewOrderLineDetailed>,
    actor_id: Option<i32>,
) -> Result<()> {
    if lines.is_empty() {
        return Err(fail("no lines to add"));
    }
    let probe = order_order::Entity::find_by_id(order_id)
        .one(db)
        .await?
        .ok_or_else(|| fail(format!("order {order_id} not found")))?;
    require_editable(&probe.status)?;
    let channel_slug = channel_slug_for_id(db, probe.channel_id).await?;
    let (ch_id, _) = channel_info(db, &channel_slug).await?;
    let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
    let pricing = checkout_pricing(db, &channel_slug, &vids).await?;
    let details = variant_details(db, &vids).await?;
    let txn = db.begin().await?;
    let order = lock_order(&txn, order_id).await?;
    require_editable(&order.status)?;
    if order.channel_id != ch_id {
        return Err(fail("order belongs to a different channel"));
    }
    let currency = order.currency.clone();
    let mut existing_lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(order_id))
        .all(&txn)
        .await?;
    for l in &lines {
        if l.quantity < 1 {
            return Err(fail("line quantity must be positive"));
        }
        let detail = details
            .get(&l.variant_id)
            .ok_or_else(|| fail(format!("variant {} not found", l.variant_id)))?;
        let (listed, _) = pricing
            .get(&l.variant_id)
            .ok_or_else(|| fail(format!("variant {} is not listed in this channel", l.variant_id)))?;
        let unit = l.price.unwrap_or(listed.amount);
        let merge_idx = if !l.force_new_line && l.price.is_none() {
            existing_lines.iter().position(|el| {
                el.variant_id == Some(l.variant_id)
                    && !el.is_gift
                    && el.unit_price_gross_amount == unit
                    && el.undiscounted_unit_price_gross_amount == unit
            })
        } else {
            None
        };
        if let Some(idx) = merge_idx {
            let el = existing_lines.remove(idx);
            let new_qty = el.quantity + l.quantity;
            let u_net = el.unit_price_net_amount;
            let u_gross = el.unit_price_gross_amount;
            let uu_net = el.undiscounted_unit_price_net_amount;
            let uu_gross = el.undiscounted_unit_price_gross_amount;
            let mut lam: order_orderline::ActiveModel = el.into();
            lam.quantity = Set(new_qty);
            lam.total_price_net_amount = Set(u_net * Decimal::from(new_qty));
            lam.total_price_gross_amount = Set(u_gross * Decimal::from(new_qty));
            lam.undiscounted_total_price_net_amount = Set(uu_net * Decimal::from(new_qty));
            lam.undiscounted_total_price_gross_amount = Set(uu_gross * Decimal::from(new_qty));
            let updated = lam.update(&txn).await?;
            existing_lines.push(updated);
        } else {
            create_line_row(&txn, order_id, detail, l.quantity, unit, &currency).await?;
        }
    }
    let mut oam: order_order::ActiveModel = order.into();
    oam.should_refresh_prices = Set(true);
    oam.update(&txn).await?;
    recalc_totals(&txn, order_id).await?;
    write_event(&txn, order_id, "added_products", json!({"lines_added": lines.len()}), actor_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Change a line's quantity (draft/unconfirmed only).
pub async fn update_line_quantity(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    line_id: Uuid,
    quantity: i32,
    actor_id: Option<i32>,
) -> Result<()> {
    if quantity < 1 {
        return Err(fail("line quantity must be positive"));
    }
    let txn = db.begin().await?;
    let order = lock_order(&txn, order_id).await?;
    require_editable(&order.status)?;
    let line = order_orderline::Entity::find_by_id(line_id)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order line not found"))?;
    if line.order_id != order_id {
        return Err(fail("order line does not belong to this order"));
    }
    if line.is_gift {
        return Err(fail("non_editable_gift_line: Cannot edit a gift line."));
    }
    let unit = line.unit_price_gross_amount;
    let undiscounted_unit = line.undiscounted_unit_price_gross_amount;
    let mut lam: order_orderline::ActiveModel = line.into();
    lam.quantity = Set(quantity);
    lam.total_price_net_amount = Set(unit * Decimal::from(quantity));
    lam.total_price_gross_amount = Set(unit * Decimal::from(quantity));
    lam.undiscounted_total_price_net_amount = Set(undiscounted_unit * Decimal::from(quantity));
    lam.undiscounted_total_price_gross_amount = Set(undiscounted_unit * Decimal::from(quantity));
    lam.update(&txn).await?;
    let mut oam: order_order::ActiveModel = order.into();
    oam.should_refresh_prices = Set(true);
    oam.update(&txn).await?;
    let line_vouchers = discount_orderlinediscount::Entity::find()
        .filter(discount_orderlinediscount::Column::LineId.eq(line_id))
        .filter(discount_orderlinediscount::Column::Type.eq("voucher"))
        .all(&txn)
        .await?;
    let new_disc_amt = ((undiscounted_unit - unit).max(Decimal::ZERO)) * Decimal::from(quantity);
    for lv in line_vouchers {
        if lv.amount_value != new_disc_amt {
            let mut dvam: discount_orderlinediscount::ActiveModel = lv.into();
            dvam.amount_value = Set(new_disc_amt);
            dvam.update(&txn).await?;
        }
    }
    recalc_totals(&txn, order_id).await?;
    write_event(&txn, order_id, "added_products", json!({"line_updated": line_id.to_string()}), actor_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Delete a line (draft/unconfirmed only).
pub async fn delete_line(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    line_id: Uuid,
    actor_id: Option<i32>,
) -> Result<()> {
    let txn = db.begin().await?;
    let order = lock_order(&txn, order_id).await?;
    require_editable(&order.status)?;
    let line = order_orderline::Entity::find_by_id(line_id)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order line not found"))?;
    if line.order_id != order_id {
        return Err(fail("order line does not belong to this order"));
    }
    if line.is_gift {
        return Err(fail("non_removable_gift_line: Cannot delete a gift line."));
    }
    discount_orderlinediscount::Entity::delete_many()
        .filter(discount_orderlinediscount::Column::LineId.eq(line_id))
        .exec(&txn)
        .await?;
    let lam: order_orderline::ActiveModel = line.into();
    lam.delete(&txn).await?;
    recalc_totals(&txn, order_id).await?;
    write_event(&txn, order_id, "removed_products", json!({"line_deleted": line_id.to_string()}), actor_id).await?;
    txn.commit().await?;
    Ok(())
}

fn parse_discount_value(value_type: &str, value: Decimal) -> Result<Decimal> {
    if value <= Decimal::ZERO {
        return Err(fail("discount value must be positive"));
    }
    if value_type.eq_ignore_ascii_case("percentage") && value > Decimal::from(100) {
        return Err(fail("percentage discount cannot exceed 100"));
    }
    Ok(value)
}

/// Manual order-level discount (draft/unconfirmed; Django `orderDiscountAdd`).
pub async fn discount_add(
    db: &sea_orm::DatabaseConnection,
    order_id: Uuid,
    reason: Option<String>,
    value_type: &str,
    value: Decimal,
    actor_id: Option<i32>,
) -> Result<Uuid> {
    let value = parse_discount_value(value_type, value)?;
    let txn = db.begin().await?;
    let order = lock_order(&txn, order_id).await?;
    require_editable(&order.status)?;
    let currency = order.currency.clone();
    let basis = order.undiscounted_total_gross_amount.max(order.total_gross_amount);
    let amount = if value_type.eq_ignore_ascii_case("percentage") {
        let after = saleor_rustify_core::discount::apply_percentage(basis, value, &currency);
        (basis - after).max(Decimal::ZERO)
    } else {
        if value > basis {
            return Err(fail("The value cannot be higher than the order total."));
        }
        value.max(Decimal::ZERO)
    };
    // Saleor `orderDiscountAdd` replaces existing manual, voucher, and order_promotion discounts.
    discount_orderdiscount::Entity::delete_many()
        .filter(discount_orderdiscount::Column::OrderId.eq(order_id))
        .filter(discount_orderdiscount::Column::Type.is_in(["manual", "voucher", "order_promotion"]))
        .exec(&txn)
        .await?;
    let id = Uuid::new_v4();
    let vt_lower = value_type.to_lowercase();
    discount_orderdiscount::ActiveModel {
        id: Set(id),
        r#type: Set("manual".to_string()),
        value_type: Set(vt_lower.clone()),
        value: Set(value),
        amount_value: Set(amount),
        currency: Set(currency),
        reason: Set(reason),
        order_id: Set(Some(order_id)),
        created_at: Set(Utc::now().into()),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    let mut oam: order_order::ActiveModel = order.into();
    oam.should_refresh_prices = Set(true);
    oam.update(&txn).await?;
    recalc_totals(&txn, order_id).await?;
    write_event(
        &txn,
        order_id,
        "order_discount_added",
        json!({
            "discount_id": id.to_string(),
            "discount": {
                "value": value.to_string(),
                "value_type": vt_lower,
                "amount_value": amount.to_string(),
            }
        }),
        actor_id,
    )
    .await?;
    txn.commit().await?;
    Ok(id)
}

/// Update a manual order discount's value/reason.
pub async fn discount_update(
    db: &sea_orm::DatabaseConnection,
    discount_id: Uuid,
    reason: Option<String>,
    value_type: Option<String>,
    value: Option<Decimal>,
    actor_id: Option<i32>,
) -> Result<Uuid> {
    let txn = db.begin().await?;
    let d = discount_orderdiscount::Entity::find()
        .filter(discount_orderdiscount::Column::Id.eq(discount_id))
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("discount {discount_id} not found")))?;
    let oid = d.order_id.ok_or_else(|| fail("discount is not attached to an order"))?;
    let order = lock_order(&txn, oid).await?;
    require_editable(&order.status)?;
    if d.r#type != "manual" {
        return Err(fail("only manual discounts can be edited"));
    }
    let vt = value_type.as_deref().unwrap_or(&d.value_type).to_string();
    let vt_lower = vt.to_lowercase();
    let vv = value.unwrap_or(d.value);
    parse_discount_value(&vt, vv)?;
    let basis = order.undiscounted_total_gross_amount.max(order.total_gross_amount);
    let amount = if vt.eq_ignore_ascii_case("percentage") {
        let after = saleor_rustify_core::discount::apply_percentage(basis, vv, &order.currency);
        (basis - after).max(Decimal::ZERO)
    } else {
        if vv > basis {
            return Err(fail("The value cannot be higher than the order total."));
        }
        vv.max(Decimal::ZERO)
    };
    let mut am: discount_orderdiscount::ActiveModel = d.into();
    am.value_type = Set(vt_lower.clone());
    am.value = Set(vv);
    am.amount_value = Set(amount);
    if reason.is_some() {
        am.reason = Set(reason);
    }
    am.update(&txn).await?;
    let mut oam: order_order::ActiveModel = order.into();
    oam.should_refresh_prices = Set(true);
    oam.update(&txn).await?;
    recalc_totals(&txn, oid).await?;
    write_event(
        &txn,
        oid,
        "order_discount_updated",
        json!({
            "discount_id": discount_id.to_string(),
            "discount": {
                "value": vv.to_string(),
                "value_type": vt_lower,
                "amount_value": amount.to_string(),
            }
        }),
        actor_id,
    )
    .await?;
    txn.commit().await?;
    Ok(oid)
}

/// Delete a manual order discount.
pub async fn discount_delete(
    db: &sea_orm::DatabaseConnection,
    discount_id: Uuid,
    actor_id: Option<i32>,
) -> Result<Uuid> {
    let txn = db.begin().await?;
    let d = discount_orderdiscount::Entity::find()
        .filter(discount_orderdiscount::Column::Id.eq(discount_id))
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("discount {discount_id} not found")))?;
    let oid = d.order_id.ok_or_else(|| fail("discount is not attached to an order"))?;
    let order = lock_order(&txn, oid).await?;
    require_editable(&order.status)?;
    if d.r#type != "manual" {
        return Err(fail("only manual discounts can be deleted"));
    }
    let am: discount_orderdiscount::ActiveModel = d.into();
    am.delete(&txn).await?;
    let mut oam: order_order::ActiveModel = order.into();
    oam.should_refresh_prices = Set(true);
    oam.update(&txn).await?;
    recalc_totals(&txn, oid).await?;
    write_event(&txn, oid, "order_discount_deleted", json!({"discount_id": discount_id.to_string()}), actor_id).await?;
    txn.commit().await?;
    Ok(oid)
}

/// Create-or-update the manual line discount (Django `orderLineDiscountUpdate`).
pub async fn line_discount_update(
    db: &sea_orm::DatabaseConnection,
    order_line_id: Uuid,
    value_type: &str,
    value: Decimal,
    reason: Option<String>,
    actor_id: Option<i32>,
) -> Result<Uuid> {
    let value = parse_discount_value(value_type, value)?;
    let txn = db.begin().await?;
    let line = order_orderline::Entity::find_by_id(order_line_id)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order line not found"))?;
    let order = lock_order(&txn, line.order_id).await?;
    require_editable(&order.status)?;
    let order_id = line.order_id;
    let qty = Decimal::from(line.quantity.max(1));
    let base_unit_net = line.undiscounted_unit_price_net_amount;
    let base_unit_gross = line.undiscounted_unit_price_gross_amount;
    let unit_disc_net = if value_type.eq_ignore_ascii_case("percentage") {
        let after =
            saleor_rustify_core::discount::apply_percentage(base_unit_net, value, &order.currency);
        (base_unit_net - after).max(Decimal::ZERO)
    } else {
        value.min(base_unit_net).max(Decimal::ZERO)
    };
    let unit_disc_gross = if value_type.eq_ignore_ascii_case("percentage") {
        let after = saleor_rustify_core::discount::apply_percentage(
            base_unit_gross,
            value,
            &order.currency,
        );
        (base_unit_gross - after).max(Decimal::ZERO)
    } else {
        value.min(base_unit_gross).max(Decimal::ZERO)
    };
    let new_unit_net = (base_unit_net - unit_disc_net).max(Decimal::ZERO);
    let new_unit_gross = (base_unit_gross - unit_disc_gross).max(Decimal::ZERO);
    let amount = (unit_disc_gross * qty).min(line.undiscounted_total_price_gross_amount);
    let vt_lower = value_type.to_lowercase();
    let existing = discount_orderlinediscount::Entity::find()
        .filter(discount_orderlinediscount::Column::LineId.eq(order_line_id))
        .filter(discount_orderlinediscount::Column::Type.eq("manual"))
        .one(&txn)
        .await?;
    match existing {
        Some(d) => {
            let mut am: discount_orderlinediscount::ActiveModel = d.into();
            am.value_type = Set(vt_lower.clone());
            am.value = Set(value);
            am.amount_value = Set(amount);
            if reason.is_some() {
                am.reason = Set(reason.clone());
            }
            am.update(&txn).await?;
        }
        None => {
            discount_orderlinediscount::ActiveModel {
                id: Set(Uuid::new_v4()),
                r#type: Set("manual".to_string()),
                value_type: Set(vt_lower.clone()),
                value: Set(value),
                amount_value: Set(amount),
                currency: Set(order.currency.clone()),
                reason: Set(reason.clone()),
                line_id: Set(Some(order_line_id)),
                created_at: Set(Utc::now().into()),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    let mut lam: order_orderline::ActiveModel = line.into();
    lam.unit_discount_type = Set(Some(vt_lower));
    lam.unit_discount_value = Set(value);
    lam.unit_discount_amount = Set(unit_disc_gross);
    if reason.is_some() {
        lam.unit_discount_reason = Set(reason);
    }
    lam.unit_price_net_amount = Set(new_unit_net);
    lam.unit_price_gross_amount = Set(new_unit_gross);
    lam.total_price_net_amount = Set(new_unit_net * qty);
    lam.total_price_gross_amount = Set(new_unit_gross * qty);
    lam.update(&txn).await?;
    let mut oam: order_order::ActiveModel = order.into();
    oam.should_refresh_prices = Set(true);
    oam.update(&txn).await?;
    recalc_totals(&txn, order_id).await?;
    write_event(&txn, order_id, "order_line_discount_updated", json!({"line_id": order_line_id.to_string()}), actor_id).await?;
    txn.commit().await?;
    Ok(order_id)
}

/// Remove the manual line discount (Django `orderLineDiscountRemove`).
pub async fn line_discount_remove(
    db: &sea_orm::DatabaseConnection,
    order_line_id: Uuid,
    actor_id: Option<i32>,
) -> Result<Uuid> {
    let txn = db.begin().await?;
    let line = order_orderline::Entity::find_by_id(order_line_id)
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order line not found"))?;
    let order = lock_order(&txn, line.order_id).await?;
    require_editable(&order.status)?;
    let order_id = line.order_id;
    let existing = discount_orderlinediscount::Entity::find()
        .filter(discount_orderlinediscount::Column::LineId.eq(order_line_id))
        .filter(discount_orderlinediscount::Column::Type.eq("manual"))
        .one(&txn)
        .await?
        .ok_or_else(|| fail("order line has no manual discount"))?;
    let am: discount_orderlinediscount::ActiveModel = existing.into();
    am.delete(&txn).await?;
    let uu_net = line.undiscounted_unit_price_net_amount;
    let uu_gross = line.undiscounted_unit_price_gross_amount;
    let qty = Decimal::from(line.quantity.max(1));
    let mut lam: order_orderline::ActiveModel = line.into();
    lam.unit_discount_type = Set(None);
    lam.unit_discount_value = Set(Decimal::ZERO);
    lam.unit_discount_amount = Set(Decimal::ZERO);
    lam.unit_discount_reason = Set(None);
    lam.unit_price_net_amount = Set(uu_net);
    lam.unit_price_gross_amount = Set(uu_gross);
    lam.total_price_net_amount = Set(uu_net * qty);
    lam.total_price_gross_amount = Set(uu_gross * qty);
    lam.update(&txn).await?;
    let mut oam: order_order::ActiveModel = order.into();
    oam.should_refresh_prices = Set(true);
    oam.update(&txn).await?;
    recalc_totals(&txn, order_id).await?;
    write_event(&txn, order_id, "order_line_discount_removed", json!({"line_id": order_line_id.to_string()}), actor_id).await?;
    txn.commit().await?;
    Ok(order_id)
}

/// Variant price lookup for order-line creation (channel listing).
pub async fn variant_unit_price(
    db: &sea_orm::DatabaseConnection,
    channel_slug: &str,
    variant_id: i32,
) -> Result<Decimal> {
    let pricing = checkout_pricing(db, channel_slug, &[variant_id]).await?;
    pricing
        .get(&variant_id)
        .map(|(m, _)| m.amount)
        .ok_or_else(|| fail(format!("variant {variant_id} is not listed in this channel")))
}
