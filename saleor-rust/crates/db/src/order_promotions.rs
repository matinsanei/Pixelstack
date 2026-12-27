//! Order-level promotions on checkouts (T3): subtotal discounts + gifts.
//!
//! Mirrors `saleor/discount/utils/promotion.py` +
//! `saleor/discount/utils/{checkout,order}.py`:
//! - candidates: `type=order` promotions active now, rules with a NON-EMPTY
//!   `order_predicate`, bound to this channel;
//! - money gate: `discountedObjectPredicate.base{Total,Subtotal}Price`
//!   range/eq vs the base subtotal (catalogue-discounted lines, gifts
//!   excluded). Voucher/manual precedence: a `voucher_code` on the checkout
//!   clears order promotions, exactly like Django;
//! - winner = max saving across discount rules AND gift rules (a gift
//!   competes with its channel price — Django's `get_best_rule`). Gift
//!   availability: free stock ≥ 1 + channel listing with a price
//!   (Django also checks purchasable dates — documented boundary);
//! - apply: ONE `discount_checkoutdiscount` row (type ORDER_PROMOTION,
//!   get-or-create + update under a checkout FOR UPDATE lock) XOR ONE gift
//!   line (`is_gift`, qty 1, totals 0 — the line's audit is its zero total;
//!   the ORDER side carries full discount fields). Stale loser cleared both
//!   directions (stricter than Django, which can leave the previous
//!   winner's row when the crown changes hands);
//! - fixed rewards cap at the subtotal, percentages round HALF_UP
//!   (core math, Django's `prices` semantics).

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, QueryOrder,
    QuerySelect, Set, Statement, TransactionTrait, sea_query::LockType,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    entities::{
        checkout_checkout, checkout_checkoutline, discount_checkoutdiscount, discount_checkoutlinediscount, discount_orderdiscount,
        discount_promotion, discount_promotionrule, discount_promotionrule_channels,
        discount_promotionrule_gifts, order_orderline,
        product_productvariantchannellisting, warehouse_stock,
    },
    DbError, Result,
};

fn fail(msg: impl Into<String>) -> DbError {
    DbError::SeaOrm(sea_orm::DbErr::Custom(msg.into()))
}

pub const ORDER_PROMOTION: &str = "order_promotion";

pub struct OrderRule {
    pub rule_id: Uuid,
    pub promotion_id: Uuid,
    pub promotion_name: String,
    pub rule_name: String,
    pub reward_type: String,
    pub reward_value_type: Option<String>,
    pub reward_value: Option<Decimal>,
    pub order_predicate: serde_json::Value,
    pub promotion_end: Option<chrono::DateTime<Utc>>,
}

/// Active order-promotion rules for a channel: promotion live now,
/// rule bound to the channel, non-empty order predicate (Django's
/// `.exclude(order_predicate={})`).
pub async fn active_order_rules(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
) -> Result<Vec<OrderRule>> {
    let now: sea_orm::prelude::DateTimeWithTimeZone = Utc::now().into();
    let promos = discount_promotion::Entity::find()
        .filter(discount_promotion::Column::Type.eq("order"))
        .filter(discount_promotion::Column::StartDate.lte(now))
        .filter(
            discount_promotion::Column::EndDate
                .is_null()
                .or(discount_promotion::Column::EndDate.gt(now)),
        )
        .order_by_asc(discount_promotion::Column::Id)
        .all(db)
        .await?;
    let mut out = Vec::new();
    for p in promos {
        let rules = discount_promotionrule::Entity::find()
            .filter(discount_promotionrule::Column::PromotionId.eq(p.id))
            .filter(
                discount_promotionrule::Column::Id.in_subquery(
                    sea_orm::sea_query::Query::select()
                        .column(discount_promotionrule_channels::Column::PromotionruleId)
                        .from(discount_promotionrule_channels::Entity)
                        .and_where(
                            discount_promotionrule_channels::Column::ChannelId.eq(channel_id),
                        )
                        .to_owned(),
                ),
            )
            .order_by_asc(discount_promotionrule::Column::Id)
            .all(db)
            .await?;
        for r in rules {
            if r.order_predicate.is_null() || r.order_predicate == json!({}) {
                continue;
            }
            out.push(OrderRule {
                rule_id: r.id,
                promotion_id: p.id,
                promotion_name: p.name.clone(),
                rule_name: r.name.clone().unwrap_or_default(),
                reward_type: r.reward_type.clone().unwrap_or_default(),
                reward_value_type: r.reward_value_type.clone(),
                reward_value: r.reward_value,
                order_predicate: r.order_predicate.clone(),
                promotion_end: p.end_date.map(|d| d.with_timezone(&Utc)),
            });
        }
    }
    Ok(out)
}

struct Candidate {
    rule: OrderRule,
    saving: Decimal,
    gift: Option<GiftOffer>,
}

struct GiftOffer {
    variant_id: i32,
    price: Decimal,
}

/// Best available gift across gift rules: free stock ≥ 1, channel listing
/// with a price; max price wins (Django's `_get_best_gift_reward` picks the
/// top discounted price among purchasable, in-stock gifts).
async fn best_gift(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
    gift_rules: &[OrderRule],
) -> Result<Option<(Uuid, GiftOffer)>> {
    let rule_ids: Vec<Uuid> = gift_rules.iter().map(|r| r.rule_id).collect();
    if rule_ids.is_empty() {
        return Ok(None);
    }
    let gift_rows: Vec<(Uuid, i32)> = discount_promotionrule_gifts::Entity::find()
        .select_only()
        .column(discount_promotionrule_gifts::Column::PromotionruleId)
        .column(discount_promotionrule_gifts::Column::ProductvariantId)
        .filter(discount_promotionrule_gifts::Column::PromotionruleId.is_in(rule_ids))
        .into_tuple::<(Uuid, i32)>()
        .all(db)
        .await?;
    if gift_rows.is_empty() {
        return Ok(None);
    }
    let mut vid_to_rule: std::collections::HashMap<i32, Uuid> = Default::default();
    let mut gift_vids: Vec<i32> = Vec::with_capacity(gift_rows.len());
    for (rid, vid) in gift_rows {
        if vid_to_rule.entry(vid).or_insert(rid) == &rid && !gift_vids.contains(&vid) {
            gift_vids.push(vid);
        }
    }
    // Free stock per variant across channel warehouses (SUM allocations from
    // `warehouse_allocation` rather than stale `stock.quantity_allocated`).
    use crate::entities::{warehouse_allocation, warehouse_channelwarehouse};
    let ch_warehouses: std::collections::HashSet<Uuid> =
        warehouse_channelwarehouse::Entity::find()
            .select_only()
            .column(warehouse_channelwarehouse::Column::WarehouseId)
            .filter(warehouse_channelwarehouse::Column::ChannelId.eq(channel_id))
            .into_tuple::<Uuid>()
            .all(db)
            .await?
            .into_iter()
            .collect();
    let stocks = warehouse_stock::Entity::find()
        .filter(warehouse_stock::Column::ProductVariantId.is_in(gift_vids.clone()))
        .all(db)
        .await?;
    let stock_ids: Vec<i32> = stocks
        .iter()
        .filter(|s| ch_warehouses.contains(&s.warehouse_id))
        .map(|s| s.id)
        .collect();
    let mut alloc_by_stock: std::collections::HashMap<i32, i32> = Default::default();
    if !stock_ids.is_empty() {
        let alloc_rows: Vec<(i32, i32)> = warehouse_allocation::Entity::find()
            .select_only()
            .column(warehouse_allocation::Column::StockId)
            .column(warehouse_allocation::Column::QuantityAllocated)
            .filter(warehouse_allocation::Column::StockId.is_in(stock_ids))
            .into_tuple::<(i32, i32)>()
            .all(db)
            .await?;
        for (sid, q) in alloc_rows {
            *alloc_by_stock.entry(sid).or_insert(0) += q;
        }
    }
    let mut free: std::collections::HashMap<i32, i32> = Default::default();
    for s in stocks {
        if ch_warehouses.contains(&s.warehouse_id) {
            let alloc = alloc_by_stock.get(&s.id).copied().unwrap_or(0);
            *free.entry(s.product_variant_id).or_insert(0) += (s.quantity - alloc).max(0);
        }
    }
    let listings = product_productvariantchannellisting::Entity::find()
        .filter(product_productvariantchannellisting::Column::VariantId.is_in(gift_vids))
        .filter(product_productvariantchannellisting::Column::ChannelId.eq(channel_id))
        .all(db)
        .await?;
    let mut best: Option<(Uuid, Decimal, GiftOffer)> = None;
    for l in listings {
        let (Some(price), vid) = (l.price_amount, l.variant_id) else { continue };
        if free.get(&vid).copied().unwrap_or(0) < 1 {
            continue;
        }
        let Some(&rule_id) = vid_to_rule.get(&vid) else { continue };
        let rank_price = l
            .discounted_price_amount
            .filter(|d| *d > Decimal::ZERO)
            .unwrap_or(price);
        let wins = best
            .as_ref()
            .map(|(_, bp, _)| rank_price > *bp)
            .unwrap_or(true);
        if wins {
            best = Some((rule_id, rank_price, GiftOffer { variant_id: vid, price }));
        }
    }
    Ok(best.map(|(rid, _, offer)| (rid, offer)))
}

fn order_money_cond_matches(cond: &serde_json::Value, actual: Decimal) -> bool {
    let dec = |v: &serde_json::Value| -> Option<Decimal> {
        match v {
            serde_json::Value::Number(n) => n.to_string().parse().ok(),
            serde_json::Value::String(s) => s.parse().ok(),
            _ => None,
        }
    };
    if let Some(eq) = cond.get("eq") {
        let Some(x) = dec(eq) else { return false };
        if actual != x {
            return false;
        }
    }
    if let Some(range) = cond.get("range").and_then(|v| v.as_object()) {
        for (op, bound) in range {
            let Some(x) = dec(bound) else { return false };
            let pass = match op.as_str() {
                "gte" => actual >= x,
                "lte" => actual <= x,
                "gt" => actual > x,
                "lt" => actual < x,
                _ => return false,
            };
            if !pass {
                return false;
            }
        }
    }
    if let Some(one_of) = cond.get("oneOf").and_then(|v| v.as_array()) {
        let hit = one_of.iter().filter_map(dec).any(|x| actual == x);
        if !hit {
            return false;
        }
    }
    true
}

fn order_predicate_matches_amounts(
    predicate: &serde_json::Value,
    subtotal: Decimal,
    total: Decimal,
) -> bool {
    let Some(root) = predicate.as_object() else {
        return false;
    };
    if root.is_empty() {
        return false;
    }
    let mut has_clause = false;
    if let Some(and_arr) = root.get("AND").and_then(|v| v.as_array()) {
        if and_arr.is_empty() {
            return false;
        }
        has_clause = true;
        if !and_arr
            .iter()
            .all(|sub| order_predicate_matches_amounts(sub, subtotal, total))
        {
            return false;
        }
    }
    if let Some(or_arr) = root.get("OR").and_then(|v| v.as_array()) {
        if or_arr.is_empty() {
            return false;
        }
        has_clause = true;
        if !or_arr
            .iter()
            .any(|sub| order_predicate_matches_amounts(sub, subtotal, total))
        {
            return false;
        }
    }
    if let Some(obj) = root
        .get("discountedObjectPredicate")
        .and_then(|v| v.as_object())
    {
        has_clause = true;
        // Empty `discountedObjectPredicate: {}` matches all orders (Saleor parity).
        if !obj.is_empty() {
            let mut matched_any = false;
            for (key, cond) in obj {
                match key.as_str() {
                    "baseSubtotalPrice" => {
                        if !order_money_cond_matches(cond, subtotal) {
                            return false;
                        }
                        matched_any = true;
                    }
                    "baseTotalPrice" => {
                        if !order_money_cond_matches(cond, total) {
                            return false;
                        }
                        matched_any = true;
                    }
                    _ => return false,
                }
            }
            if !matched_any {
                return false;
            }
        }
    }
    has_clause
}

#[derive(Debug)]
pub enum RefreshOutcome {
    Cleared,
    Discount { rule_id: Uuid, amount: Decimal },
    Gift { rule_id: Uuid, variant_id: i32, line_id: Uuid },
}

/// Re-evaluate order promotions for a checkout: lock, gate, pick, apply,
/// clear the loser. Idempotent — safe to run after every line mutation
/// (Django recomputes on checkout refresh; `refresh_totals` calls this).
/// NOTE: updates discount/gift rows only — callers recompute the
/// denormalized checkout totals afterwards (`refresh_totals` does).
pub async fn refresh_order_promotion(
    db: &DatabaseConnection,
    checkout_token: Uuid,
) -> Result<RefreshOutcome> {
    let txn = db.begin().await?;
    let out = refresh_order_promotion_in(&txn, checkout_token).await?;
    txn.commit().await?;
    Ok(out)
}

pub async fn refresh_order_promotion_in(
    txn: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<RefreshOutcome> {
    // Fast lock-free pre-check: use L1 hot_cache when enabled; if no active
    // promotions exist, only check per-checkout discount/gift rows.
    {
        let has_promos = crate::hot_cache::promo_flags(txn)
            .await
            .map(|f| f.has_any_active)
            .unwrap_or(true);
        if !has_promos {
            let check = txn
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT \
                       EXISTS(SELECT 1 FROM discount_checkoutdiscount WHERE checkout_id = $1) AS has_disc, \
                       EXISTS(SELECT 1 FROM checkout_checkoutline WHERE checkout_id = $1 AND is_gift = true) AS has_gift",
                    [checkout_token.into()],
                ))
                .await?;
            if let Some(r) = check {
                let has_disc = r.try_get::<bool>("", "has_disc").unwrap_or(true);
                let has_gift = r.try_get::<bool>("", "has_gift").unwrap_or(true);
                if !has_disc && !has_gift {
                    return Ok(RefreshOutcome::Cleared);
                }
            }
        }
    }

    // Django's _lock_order_or_checkout: serialize concurrent appliers so no
    // duplicate discount rows or twin gift lines appear.
    let co = checkout_checkout::Entity::find_by_id(checkout_token)
        .lock(LockType::Update)
        .one(txn)
        .await?
        .ok_or_else(|| DbError::CheckoutNotFound(checkout_token.to_string()))?;

    // Voucher precedence (Django: voucher or manual discount skips order
    // promotions entirely, clearing stale ones).
    if co.voucher_code.as_deref().map(|s| !s.is_empty()).unwrap_or(false) {
        clear_all(txn, checkout_token).await?;
        return Ok(RefreshOutcome::Cleared);
    }

    // Base subtotal: undiscounted line base minus catalogue line discounts, gifts out.
    // Never sum `l.total_price_gross_amount` (it already has prior discounts applied).
    let lines = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .all(txn)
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
    let catalogue = crate::promotions::checkout_promotion_total(txn, checkout_token).await?;
    let subtotal = (lines_sum - catalogue).max(Decimal::ZERO);
    let shipping = if let Some(did) = co.assigned_delivery_id {
        crate::entities::checkout_checkoutdelivery::Entity::find_by_id(did)
            .one(txn)
            .await?
            .map(|d| d.price_amount)
            .unwrap_or(Decimal::ZERO)
    } else {
        match co.shipping_method_id {
            Some(mid) => crate::checkout_store::shipping_method_price(txn, mid, co.channel_id)
                .await?
                .unwrap_or(Decimal::ZERO),
            None => Decimal::ZERO,
        }
    };
    let base_total = (subtotal + shipping).max(Decimal::ZERO);

    let rules = active_order_rules(txn, co.channel_id).await?;
    let mut cands: Vec<Candidate> = vec![];
    let mut gift_rules: Vec<OrderRule> = vec![];
    for rule in rules {
        if !order_predicate_matches_amounts(&rule.order_predicate, subtotal, base_total) {
            continue;
        }
        match rule.reward_type.as_str() {
            "subtotal_discount" => {
                let (Some(vt), Some(rv)) = (rule.reward_value_type.clone(), rule.reward_value)
                else {
                    continue;
                };
                let saving =
                    saleor_rustify_core::discount::saving_for_rule(subtotal, &vt, rv, &co.currency);
                if saving > Decimal::ZERO {
                    cands.push(Candidate { rule, saving, gift: None });
                }
            }
            "gift" => gift_rules.push(rule),
            _ => {}
        }
    }
    if !gift_rules.is_empty() {
        if let Some((rule_id, offer)) = best_gift(txn, co.channel_id, &gift_rules).await? {
            if let Some(rule) = gift_rules.into_iter().find(|r| r.rule_id == rule_id) {
                cands.push(Candidate { rule, saving: offer.price, gift: Some(offer) });
            }
        }
    }
    // Winner = max saving (Django's max() — first wins ties, same here by
    // stable sort + last-max... note: max_by returns the LAST max; Django's
    // max() also returns the last maximal element. Identical semantics).
    let winner = cands.into_iter().max_by(|a, b| a.saving.cmp(&b.saving));
    let now_dt = Utc::now();
    let default_exp = now_dt + chrono::Duration::minutes(10);
    let Some(w) = winner else {
        clear_all(txn, checkout_token).await?;
        if co.discount_expiration.with_timezone(&Utc) <= now_dt {
            txn.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE checkout_checkout SET discount_expiration = $1 WHERE token = $2",
                vec![default_exp.into(), checkout_token.into()],
            ))
            .await?;
        }
        return Ok(RefreshOutcome::Cleared);
    };
    let next_exp = match w.rule.promotion_end {
        Some(end) if end > now_dt && end < default_exp => end,
        _ => default_exp,
    };
    if co.discount_expiration.with_timezone(&Utc) <= now_dt || next_exp < co.discount_expiration.with_timezone(&Utc) {
        txn.execute(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "UPDATE checkout_checkout SET discount_expiration = $1 WHERE token = $2",
            vec![next_exp.into(), checkout_token.into()],
        ))
        .await?;
    }
    if let Some(offer) = w.gift {
        clear_discount_row(txn, checkout_token).await?;
        let line_id = ensure_gift_line(txn, checkout_token, &co.currency, w.rule.rule_id, offer.variant_id, offer.price).await?;
        Ok(RefreshOutcome::Gift { rule_id: w.rule.rule_id, variant_id: offer.variant_id, line_id })
    } else {
        clear_gift_lines(txn, checkout_token).await?;
        upsert_discount_row(
            txn,
            checkout_token,
            &co.currency,
            &w.rule,
            w.saving.min(subtotal),
        )
        .await?;
        Ok(RefreshOutcome::Discount { rule_id: w.rule.rule_id, amount: w.saving.min(subtotal) })
    }
}

/// Sum of ORDER_PROMOTION checkout discounts (the totals term).
pub async fn order_promotion_total(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<Decimal> {
    let rows = discount_checkoutdiscount::Entity::find()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq(ORDER_PROMOTION))
        .all(db)
        .await?;
    Ok(rows.iter().map(|r| r.amount_value).sum())
}

async fn clear_discount_row(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    discount_checkoutdiscount::Entity::delete_many()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq(ORDER_PROMOTION))
        .exec(db)
        .await?;
    Ok(())
}

async fn clear_gift_lines(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    let ids: Vec<Uuid> = checkout_checkoutline::Entity::find()
        .select_only()
        .column(checkout_checkoutline::Column::Id)
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::IsGift.eq(true))
        .into_tuple()
        .all(db)
        .await?;
    if !ids.is_empty() {
        discount_checkoutlinediscount::Entity::delete_many()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(ids))
            .exec(db)
            .await?;
    }
    checkout_checkoutline::Entity::delete_many()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::IsGift.eq(true))
        .exec(db)
        .await?;
    Ok(())
}

async fn clear_all(db: &impl sea_orm::ConnectionTrait, checkout_token: Uuid) -> Result<()> {
    clear_discount_row(db, checkout_token).await?;
    clear_gift_lines(db, checkout_token).await?;
    Ok(())
}

/// get_or_create + update under the checkout lock (Django's
/// `_handle_order_promotion` — no unique constraint, lock prevents twins).
async fn upsert_discount_row(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    currency: &str,
    rule: &OrderRule,
    amount: Decimal,
) -> Result<()> {
    let reason = format!("Promotion: {}", rule.promotion_name);
    let existing = discount_checkoutdiscount::Entity::find()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq(ORDER_PROMOTION))
        .all(db)
        .await?;
    if let Some(first) = existing.first() {
        let extra_ids: Vec<Uuid> = existing.iter().skip(1).map(|r| r.id).collect();
        if !extra_ids.is_empty() {
            discount_checkoutdiscount::Entity::delete_many()
                .filter(discount_checkoutdiscount::Column::Id.is_in(extra_ids))
                .exec(db)
                .await?;
        }
        let mut am: discount_checkoutdiscount::ActiveModel = first.clone().into();
        am.value_type = Set(rule.reward_value_type.clone().unwrap_or_else(|| "fixed".into()));
        am.value = Set(rule.reward_value.unwrap_or(amount));
        am.amount_value = Set(amount);
        am.currency = Set(currency.to_string());
        am.name = Set(Some(rule.promotion_name.clone()));
        am.reason = Set(Some(reason));
        am.promotion_rule_id = Set(Some(rule.rule_id));
        am.update(db).await?;
        return Ok(());
    }
    discount_checkoutdiscount::ActiveModel {
        id: Set(Uuid::new_v4()),
        created_at: Set(Utc::now().into()),
        r#type: Set(ORDER_PROMOTION.to_string()),
        value_type: Set(rule.reward_value_type.clone().unwrap_or_else(|| "fixed".into())),
        value: Set(rule.reward_value.unwrap_or(amount)),
        amount_value: Set(amount),
        currency: Set(currency.to_string()),
        name: Set(Some(rule.promotion_name.clone())),
        reason: Set(Some(reason)),
        voucher_code: Set(None),
        checkout_id: Set(Some(checkout_token)),
        promotion_rule_id: Set(Some(rule.rule_id)),
        voucher_id: Set(None),
        ..Default::default()
    }
    .insert(db)
    .await?;
    Ok(())
}

/// Single gift slot (`get_or_create(is_gift=True)`): reuse the row when the
/// same variant wins again, replace it when the crown changes hands, totals
/// stay 0 with the listing price kept as the audit trail.
async fn ensure_gift_line(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    currency: &str,
    rule_id: Uuid,
    variant_id: i32,
    price: Decimal,
) -> Result<Uuid> {
    let existing = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::IsGift.eq(true))
        .all(db)
        .await?;
    let mut kept_id: Option<Uuid> = None;
    let mut kept_row: Option<checkout_checkoutline::Model> = None;
    for row in existing {
        if row.variant_id == variant_id && kept_id.is_none() {
            kept_id = Some(row.id);
            kept_row = Some(row);
        } else {
            discount_checkoutlinediscount::Entity::delete_many()
                .filter(discount_checkoutlinediscount::Column::LineId.eq(row.id))
                .exec(db)
                .await?;
            checkout_checkoutline::Entity::delete_by_id(row.id).exec(db).await?;
        }
    }
    if let Some(row) = kept_row {
        let row_id = row.id;
        if row.quantity != 1 || row.undiscounted_unit_price_amount != price {
            let mut am: checkout_checkoutline::ActiveModel = row.into();
            am.quantity = Set(1);
            am.undiscounted_unit_price_amount = Set(price);
            am.total_price_net_amount = Set(Decimal::ZERO);
            am.total_price_gross_amount = Set(Decimal::ZERO);
            am.update(db).await?;
        }
        ensure_gift_discount(db, row_id, currency, rule_id, price).await?;
        return Ok(row_id);
    }
    let id = Uuid::new_v4();
    checkout_checkoutline::ActiveModel {
        id: Set(id),
        checkout_id: Set(checkout_token),
        variant_id: Set(variant_id),
        quantity: Set(1),
        currency: Set(currency.to_string()),
        price_override: Set(None),
        undiscounted_unit_price_amount: Set(price),
        total_price_net_amount: Set(Decimal::ZERO),
        total_price_gross_amount: Set(Decimal::ZERO),
        tax_rate: Set(Decimal::ZERO),
        is_gift: Set(true),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        created_at: Set(Utc::now().into()),
        ..Default::default()
    }
    .insert(db)
    .await?;
    ensure_gift_discount(db, id, currency, rule_id, price).await?;
    Ok(id)
}

async fn ensure_gift_discount(
    db: &impl sea_orm::ConnectionTrait,
    line_id: Uuid,
    currency: &str,
    rule_id: Uuid,
    price: Decimal,
) -> Result<()> {
    use crate::entities::{discount_checkoutlinediscount, discount_promotionrule};
    let rule = discount_promotionrule::Entity::find_by_id(rule_id).one(db).await?;
    let value_type = rule
        .as_ref()
        .and_then(|r| r.reward_value_type.clone())
        .unwrap_or_else(|| "fixed".to_string());
    let value = rule
        .as_ref()
        .and_then(|r| r.reward_value)
        .unwrap_or(price);
    let existing = discount_checkoutlinediscount::Entity::find()
        .filter(discount_checkoutlinediscount::Column::LineId.eq(line_id))
        .filter(discount_checkoutlinediscount::Column::Type.eq("order_promotion"))
        .one(db)
        .await?;
    if let Some(row) = existing {
        let mut am: discount_checkoutlinediscount::ActiveModel = row.into();
        am.value_type = Set(value_type);
        am.value = Set(value);
        am.amount_value = Set(price);
        am.currency = Set(currency.to_string());
        am.promotion_rule_id = Set(Some(rule_id));
        am.unique_type = Set(Some("order_promotion".to_string()));
        am.update(db).await?;
    } else {
        discount_checkoutlinediscount::ActiveModel {
            id: Set(Uuid::new_v4()),
            created_at: Set(Utc::now().into()),
            r#type: Set("order_promotion".to_string()),
            value_type: Set(value_type),
            value: Set(value),
            amount_value: Set(price),
            currency: Set(currency.to_string()),
            line_id: Set(Some(line_id)),
            promotion_rule_id: Set(Some(rule_id)),
            unique_type: Set(Some("order_promotion".to_string())),
            ..Default::default()
        }
        .insert(db)
        .await?;
    }
    Ok(())
}

/// Carry order promotions into the minted order: the ORDER_PROMOTION
/// discount row → `discount_orderdiscount`, the gift line → a zero-priced
/// `is_gift` order line with full discount audit (Django's
/// `_get_defaults_for_gift_line` for orders). Gift stock allocates with the
/// rest at complete (real units, real allocation).
pub async fn carry_to_order(
    txn: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    order_id: Uuid,
) -> Result<()> {
    if let Some(d) = discount_checkoutdiscount::Entity::find()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq(ORDER_PROMOTION))
        .one(txn)
        .await?
    {
        discount_orderdiscount::ActiveModel {
            id: Set(Uuid::new_v4()),
            order_id: Set(Some(order_id)),
            r#type: Set(ORDER_PROMOTION.to_string()),
            value_type: Set(d.value_type.clone()),
            value: Set(d.value),
            amount_value: Set(d.amount_value),
            currency: Set(d.currency.clone()),
            name: Set(d.name.clone()),
            translated_name: Set(None),
            reason: Set(d.reason.clone()),
            created_at: Set(Utc::now().into()),
            old_id: Set(None),
            sale_id: Set(None),
            voucher_id: Set(None),
            promotion_rule_id: Set(d.promotion_rule_id),
            voucher_code: Set(None),
        }
        .insert(txn)
        .await?;
    }
    let existing_voucher_rows =
        crate::promotions::voucher_rows_by_kind(txn, checkout_token, false).await?;
    let had_voucher_row = !existing_voucher_rows.is_empty();
    for v in existing_voucher_rows {
        discount_orderdiscount::ActiveModel {
            id: Set(Uuid::new_v4()),
            order_id: Set(Some(order_id)),
            r#type: Set(v.r#type),
            value_type: Set(v.value_type),
            value: Set(v.value),
            amount_value: Set(v.amount_value),
            currency: Set(v.currency),
            name: Set(v.name),
            translated_name: Set(v.translated_name),
            reason: Set(v.reason),
            created_at: Set(Utc::now().into()),
            old_id: Set(None),
            sale_id: Set(None),
            voucher_id: Set(v.voucher_id),
            promotion_rule_id: Set(v.promotion_rule_id),
            voucher_code: Set(v.voucher_code),
        }
        .insert(txn)
        .await?;
    }
    // Saleor does not persist voucher discounts in `discount_checkoutdiscount`,
    // so synthesize the `OrderDiscount` row for entire_order / shipping vouchers
    // directly from the checkout's voucher code and channel listing.
    if !had_voucher_row {
        if let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token)
            .one(txn)
            .await?
        {
            if let Some(code) = co
                .voucher_code
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                use crate::entities::{
                    discount_voucher, discount_voucherchannellisting, discount_vouchercode,
                };
                let code_row = match discount_vouchercode::Entity::find()
                    .filter(discount_vouchercode::Column::Code.eq(code))
                    .one(txn)
                    .await?
                {
                    Some(r) => Some(r),
                    None => discount_vouchercode::Entity::find()
                        .filter(
                            sea_orm::sea_query::Expr::expr(sea_orm::sea_query::Func::lower(
                                sea_orm::sea_query::Expr::col(discount_vouchercode::Column::Code),
                            ))
                            .eq(code.to_lowercase()),
                        )
                        .one(txn)
                        .await?,
                };
                if let Some(code_row) = code_row {
                    if let Some(v) = discount_voucher::Entity::find_by_id(code_row.voucher_id)
                        .one(txn)
                        .await?
                    {
                        if v.r#type == "entire_order" || v.r#type == "shipping" {
                            if let Some(listing) = discount_voucherchannellisting::Entity::find()
                                .filter(
                                    discount_voucherchannellisting::Column::VoucherId.eq(v.id),
                                )
                                .filter(
                                    discount_voucherchannellisting::Column::ChannelId
                                        .eq(co.channel_id),
                                )
                                .one(txn)
                                .await?
                            {
                                let amount = if v.r#type == "shipping" {
                                    (co.undiscounted_base_shipping_price_amount
                                        - co.shipping_price_gross_amount)
                                        .max(Decimal::ZERO)
                                } else {
                                    crate::promotions::checkout_voucher_total(txn, checkout_token)
                                        .await?
                                };
                                if amount > Decimal::ZERO {
                                    let reason = if v.r#type == "shipping" {
                                        format!("Shipping voucher code: {code}")
                                    } else {
                                        format!("Entire order voucher code: {code}")
                                    };
                                    let (val_type, val) = if v.r#type == "shipping"
                                        || v.discount_value_type == "fixed"
                                    {
                                        ("fixed".to_string(), amount)
                                    } else {
                                        (v.discount_value_type.clone(), listing.discount_value)
                                    };
                                    discount_orderdiscount::ActiveModel {
                                        id: Set(Uuid::new_v4()),
                                        order_id: Set(Some(order_id)),
                                        r#type: Set("voucher".to_string()),
                                        value_type: Set(val_type),
                                        value: Set(val),
                                        amount_value: Set(amount),
                                        currency: Set(listing.currency.clone()),
                                        name: Set(v.name.clone()),
                                        translated_name: Set(None),
                                        reason: Set(Some(reason)),
                                        created_at: Set(Utc::now().into()),
                                        old_id: Set(None),
                                        sale_id: Set(None),
                                        voucher_id: Set(Some(v.id)),
                                        promotion_rule_id: Set(None),
                                        voucher_code: Set(Some(code.to_string())),
                                    }
                                    .insert(txn)
                                    .await?;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    let gifts = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::IsGift.eq(true))
        .all(txn)
        .await?;
    for g in gifts {
        let detail = crate::order_store::variant_details(txn, &[g.variant_id])
            .await?
            .remove(&g.variant_id)
            .ok_or_else(|| fail(format!("gift variant {} missing", g.variant_id)))?;
        let price = g.undiscounted_unit_price_amount;
        order_orderline::ActiveModel {
            id: Set(Uuid::new_v4()),
            order_id: Set(order_id),
            variant_id: Set(Some(g.variant_id)),
            product_name: Set(detail.product_name.clone()),
            variant_name: Set(detail.variant_name.clone()),
            translated_product_name: Set(String::new()),
            translated_variant_name: Set(String::new()),
            product_sku: Set(detail.sku.clone()),
            product_type_id: Set(Some(detail.product_type_id)),
            is_shipping_required: Set(detail.is_shipping_required),
            is_gift_card: Set(detail.is_gift_card),
            quantity: Set(1),
            quantity_fulfilled: Set(0),
            currency: Set(g.currency.clone()),
            unit_price_net_amount: Set(Decimal::ZERO),
            unit_price_gross_amount: Set(Decimal::ZERO),
            total_price_net_amount: Set(Decimal::ZERO),
            total_price_gross_amount: Set(Decimal::ZERO),
            undiscounted_unit_price_net_amount: Set(price),
            undiscounted_unit_price_gross_amount: Set(price),
            undiscounted_total_price_net_amount: Set(price),
            undiscounted_total_price_gross_amount: Set(price),
            base_unit_price_amount: Set(Decimal::ZERO),
            undiscounted_base_unit_price_amount: Set(price),
            unit_discount_amount: Set(price),
            unit_discount_value: Set(price),
            unit_discount_reason: Set(Some("Promotion gift".to_string())),
            unit_discount_type: Set(Some("promotion".to_string())),
            is_gift: Set(true),
            metadata: Set(json!({})),
            private_metadata: Set(json!({})),
            tax_class_metadata: Set(json!({})),
            tax_class_private_metadata: Set(json!({})),
            created_at: Set(Utc::now().into()),
            ..Default::default()
        }
        .insert(txn)
        .await?;
    }
    Ok(())
}
