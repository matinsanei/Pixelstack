//! Promotion rule CRUD operations.

use std::collections::HashSet;

use rust_decimal::Decimal;
use sea_orm::{
    sea_query::{Expr, LockType},
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect, Set,
    TransactionTrait,
};
use serde_json::Value;
use uuid::Uuid;

use super::common::{
    channel_currencies, fail, has_valid_precision, is_empty_predicate, is_percentage_valid,
    order_predicate_has_price_condition, validate_order_predicate,
};
use crate::{
    entities::{
        discount_checkoutdiscount, discount_checkoutlinediscount, discount_orderdiscount,
        discount_orderlinediscount, discount_promotion, discount_promotionrule,
        discount_promotionrule_channels, discount_promotionrule_gifts,
        discount_promotionrule_variants, discount_promotionruletranslation,
    },
    DbError, Result,
};

#[derive(Default, Clone)]
pub struct NewRule {
    pub name: Option<String>,
    pub description: Value,
    pub catalogue_predicate: Value,
    pub order_predicate: Value,
    pub reward_value_type: Option<String>,
    pub reward_value: Option<Decimal>,
    pub reward_type: Option<String>,
    pub channel_ids: Vec<i32>,
    pub gift_variant_ids: Vec<i32>,
}

fn dedup_i32(ids: &[i32]) -> Vec<i32> {
    let mut seen = HashSet::with_capacity(ids.len());
    let mut out = Vec::with_capacity(ids.len());
    for &id in ids {
        if seen.insert(id) {
            out.push(id);
        }
    }
    out
}

async fn validate_rule_currencies(
    txn: &impl ConnectionTrait,
    promo_type: &str,
    channel_ids: &[i32],
    reward_value_type: Option<&str>,
    reward_value: Option<Decimal>,
    order_predicate: &Value,
) -> Result<()> {
    if channel_ids.is_empty() {
        return Ok(());
    }
    let ch_rows = channel_currencies(txn, channel_ids).await?;
    let mut distinct: HashSet<&str> = HashSet::new();
    for (_, curr) in &ch_rows {
        distinct.insert(curr.as_str());
    }
    if reward_value_type == Some("fixed") {
        if distinct.len() > 1 {
            return Err(fail(
                "Multiple currencies are not allowed for fixed reward value.",
            ));
        }
        if let (Some(val), Some((_, curr))) = (reward_value, ch_rows.first()) {
            if !has_valid_precision(val, curr) {
                return Err(fail(format!(
                    "Invalid price precision for currency {curr}."
                )));
            }
        }
    }
    if promo_type == "order"
        && order_predicate_has_price_condition(order_predicate)
        && distinct.len() > 1
    {
        return Err(fail(
            "Multiple currencies are not allowed for price-based order predicate.",
        ));
    }
    Ok(())
}

pub(crate) async fn insert_rule(
    txn: &impl ConnectionTrait,
    promotion_id: Uuid,
    r: &NewRule,
) -> Result<Uuid> {
    let promo_type: String = discount_promotion::Entity::find_by_id(promotion_id)
        .select_only()
        .column(discount_promotion::Column::Type)
        .into_tuple::<String>()
        .one(txn)
        .await?
        .ok_or_else(|| fail(format!("promotion {promotion_id} not found")))?;

    let has_cat = !is_empty_predicate(&r.catalogue_predicate);
    let has_ord = !is_empty_predicate(&r.order_predicate);
    if has_cat && has_ord {
        return Err(fail(if promo_type == "catalogue" {
            "`Order` predicate cannot be provided for promotion rule with `catalogue` predicate type."
        } else {
            "`Catalogue` predicate cannot be provided for promotion rule with `order` predicate type."
        }));
    }
    if promo_type == "catalogue" && has_ord {
        return Err(fail(
            "orderPredicate cannot be used with a catalogue promotion.",
        ));
    }
    if promo_type == "order" && has_cat {
        return Err(fail(
            "cataloguePredicate cannot be used with an order promotion.",
        ));
    }
    if has_ord {
        validate_order_predicate(&r.order_predicate)?;
    }

    let channel_ids = dedup_i32(&r.channel_ids);
    let gift_variant_ids = dedup_i32(&r.gift_variant_ids);
    if promo_type == "catalogue" && !has_cat && !channel_ids.is_empty() {
        return Err(fail("cataloguePredicate is required for catalogue promotion rules."));
    }

    let is_gift = r.reward_type.as_deref() == Some("gift");
    if is_gift {
        if promo_type != "order" {
            return Err(fail("Gift reward is only allowed for order promotions."));
        }
        if r.reward_value.is_some() {
            return Err(fail("Gift reward rule cannot have rewardValue."));
        }
        if r.reward_value_type.is_some() {
            return Err(fail("Gift reward rule cannot have rewardValueType."));
        }
        if gift_variant_ids.is_empty() {
            return Err(fail("gifts is required for gift reward rules."));
        }
    } else if let Some(v) = r.reward_value {
        if v <= Decimal::ZERO {
            return Err(fail("reward value must be positive"));
        }
        if r.reward_value_type.as_deref() == Some("percentage") && !is_percentage_valid(v) {
            return Err(fail("Percentage reward value must be between 0 and 100."));
        }
    }

    validate_rule_currencies(
        txn,
        &promo_type,
        &channel_ids,
        r.reward_value_type.as_deref(),
        r.reward_value,
        &r.order_predicate,
    )
    .await?;

    let id = Uuid::new_v4();
    discount_promotionrule::ActiveModel {
        id: Set(id),
        name: Set(r.name.clone()),
        description: Set(Some(r.description.clone())),
        catalogue_predicate: Set(r.catalogue_predicate.clone()),
        order_predicate: Set(r.order_predicate.clone()),
        reward_value_type: Set(r.reward_value_type.clone()),
        reward_value: Set(r.reward_value),
        promotion_id: Set(promotion_id),
        reward_type: Set(r.reward_type.clone()),
        // New rules must be link-scanned by the beat pass (Django's
        // `post_save` marks them dirty the same way).
        variants_dirty: Set(Some(true)),
        ..Default::default()
    }
    .insert(txn)
    .await
    .map_err(DbError::SeaOrm)?;
    for ch in &channel_ids {
        discount_promotionrule_channels::ActiveModel {
            promotionrule_id: Set(id),
            channel_id: Set(*ch),
            ..Default::default()
        }
        .insert(txn)
        .await
        .map_err(DbError::SeaOrm)?;
    }
    for gv in &gift_variant_ids {
        discount_promotionrule_gifts::ActiveModel {
            promotionrule_id: Set(id),
            productvariant_id: Set(*gv),
            ..Default::default()
        }
        .insert(txn)
        .await
        .map_err(DbError::SeaOrm)?;
    }
    Ok(id)
}

pub(crate) async fn delete_rule_in(txn: &impl ConnectionTrait, id: Uuid) -> Result<()> {
    // Products leaving the rule keep stale promo prices unless dirtied now
    // (their M2M rows disappear below).
    crate::promo_recalc::mark_rule_products_dirty(txn, id).await?;
    discount_promotionrule_channels::Entity::delete_many()
        .filter(discount_promotionrule_channels::Column::PromotionruleId.eq(id))
        .exec(txn)
        .await?;
    discount_promotionrule_gifts::Entity::delete_many()
        .filter(discount_promotionrule_gifts::Column::PromotionruleId.eq(id))
        .exec(txn)
        .await?;
    // Listing↔rule denormalization rows (no DB cascade; Django's collector
    // removes these with the rule).
    crate::entities::product_variantchannellistingpromotionrule::Entity::delete_many()
        .filter(
            crate::entities::product_variantchannellistingpromotionrule::Column::PromotionRuleId
                .eq(id),
        )
        .exec(txn)
        .await?;
    discount_promotionrule_variants::Entity::delete_many()
        .filter(discount_promotionrule_variants::Column::PromotionruleId.eq(id))
        .exec(txn)
        .await?;
    discount_promotionruletranslation::Entity::delete_many()
        .filter(discount_promotionruletranslation::Column::PromotionRuleId.eq(id))
        .exec(txn)
        .await?;
    // Mirror Django's `on_delete=models.SET_NULL` on discount audit rows so
    // deleting a rule never fails on FK constraints.
    discount_checkoutdiscount::Entity::update_many()
        .col_expr(
            discount_checkoutdiscount::Column::PromotionRuleId,
            Expr::value(None::<Uuid>),
        )
        .filter(discount_checkoutdiscount::Column::PromotionRuleId.eq(id))
        .exec(txn)
        .await?;
    discount_checkoutlinediscount::Entity::update_many()
        .col_expr(
            discount_checkoutlinediscount::Column::PromotionRuleId,
            Expr::value(None::<Uuid>),
        )
        .filter(discount_checkoutlinediscount::Column::PromotionRuleId.eq(id))
        .exec(txn)
        .await?;
    discount_orderdiscount::Entity::update_many()
        .col_expr(
            discount_orderdiscount::Column::PromotionRuleId,
            Expr::value(None::<Uuid>),
        )
        .filter(discount_orderdiscount::Column::PromotionRuleId.eq(id))
        .exec(txn)
        .await?;
    discount_orderlinediscount::Entity::update_many()
        .col_expr(
            discount_orderlinediscount::Column::PromotionRuleId,
            Expr::value(None::<Uuid>),
        )
        .filter(discount_orderlinediscount::Column::PromotionRuleId.eq(id))
        .exec(txn)
        .await?;
    if let Some(r) = discount_promotionrule::Entity::find_by_id(id).one(txn).await? {
        let am: discount_promotionrule::ActiveModel = r.into();
        am.delete(txn).await?;
    }
    Ok(())
}

/// Create one rule on a promotion (Django `promotionRuleCreate`).
pub async fn create_rule(
    db: &sea_orm::DatabaseConnection,
    promotion_id: Uuid,
    rule: &NewRule,
) -> Result<Uuid> {
    let txn = db.begin().await?;
    if discount_promotion::Entity::find_by_id(promotion_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("promotion {promotion_id} not found")));
    }
    let id = insert_rule(&txn, promotion_id, rule).await?;
    txn.commit().await?;
    super::promotion::sync_prices(db).await;
    Ok(id)
}

#[derive(Default)]
pub struct UpdateRule {
    pub name: Option<String>,
    pub description: Option<Value>,
    pub catalogue_predicate: Option<Value>,
    pub order_predicate: Option<Value>,
    pub reward_value_type: Option<Option<String>>,
    pub reward_value: Option<Option<Decimal>>,
    pub reward_type: Option<Option<String>>,
    pub add_channels: Vec<i32>,
    pub remove_channels: Vec<i32>,
    pub add_gifts: Vec<i32>,
    pub remove_gifts: Vec<i32>,
}

/// Update a rule (Django `promotionRuleUpdate`): header + channel/gift links.
pub async fn update_rule(
    db: &sea_orm::DatabaseConnection,
    id: Uuid,
    upd: &UpdateRule,
) -> Result<()> {
    let txn = db.begin().await?;
    let r = discount_promotionrule::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("promotion rule {id} not found")))?;
    let promo_type: String = discount_promotion::Entity::find_by_id(r.promotion_id)
        .select_only()
        .column(discount_promotion::Column::Type)
        .into_tuple::<String>()
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("promotion {} not found", r.promotion_id)))?;

    let eff_cat = upd
        .catalogue_predicate
        .as_ref()
        .unwrap_or(&r.catalogue_predicate);
    let eff_ord = upd.order_predicate.as_ref().unwrap_or(&r.order_predicate);
    let has_cat = !is_empty_predicate(eff_cat);
    let has_ord = !is_empty_predicate(eff_ord);
    if has_cat && has_ord {
        return Err(fail(if promo_type == "catalogue" {
            "`Order` predicate cannot be provided for promotion rule with `catalogue` predicate type."
        } else {
            "`Catalogue` predicate cannot be provided for promotion rule with `order` predicate type."
        }));
    }
    if promo_type == "catalogue" && has_ord {
        return Err(fail(
            "orderPredicate cannot be used with a catalogue promotion.",
        ));
    }
    if promo_type == "order" && has_cat {
        return Err(fail(
            "cataloguePredicate cannot be used with an order promotion.",
        ));
    }
    if has_ord {
        validate_order_predicate(eff_ord)?;
    }

    let eff_reward_type = match &upd.reward_type {
        Some(v) => v.as_deref(),
        None => r.reward_type.as_deref(),
    };
    let eff_reward_value_type = match &upd.reward_value_type {
        Some(v) => v.as_deref(),
        None => r.reward_value_type.as_deref(),
    };
    let eff_reward_value = match upd.reward_value {
        Some(v) => v,
        None => r.reward_value,
    };

    if eff_reward_type == Some("gift") {
        if promo_type != "order" {
            return Err(fail("Gift reward is only allowed for order promotions."));
        }
        if eff_reward_value.is_some() {
            return Err(fail("Gift reward rule cannot have rewardValue."));
        }
        if eff_reward_value_type.is_some() {
            return Err(fail("Gift reward rule cannot have rewardValueType."));
        }
    } else if let Some(v) = eff_reward_value {
        if v <= Decimal::ZERO {
            return Err(fail("reward value must be positive"));
        }
        if eff_reward_value_type == Some("percentage") && !is_percentage_valid(v) {
            return Err(fail("Percentage reward value must be between 0 and 100."));
        }
    }

    let mut eff_channels: HashSet<i32> = discount_promotionrule_channels::Entity::find()
        .select_only()
        .column(discount_promotionrule_channels::Column::ChannelId)
        .filter(discount_promotionrule_channels::Column::PromotionruleId.eq(id))
        .into_tuple::<i32>()
        .all(&txn)
        .await?
        .into_iter()
        .collect();
    for ch in &upd.remove_channels {
        eff_channels.remove(ch);
    }
    for ch in &upd.add_channels {
        eff_channels.insert(*ch);
    }
    let eff_channel_vec: Vec<i32> = eff_channels.into_iter().collect();
    validate_rule_currencies(
        &txn,
        &promo_type,
        &eff_channel_vec,
        eff_reward_value_type,
        eff_reward_value,
        eff_ord,
    )
    .await?;
    let is_gift = eff_reward_type == Some("gift");

    let mut am: discount_promotionrule::ActiveModel = r.into();
    if let Some(n) = upd.name.clone() {
        am.name = Set(Some(n));
    }
    if let Some(d) = upd.description.clone() {
        am.description = Set(Some(d));
    }
    if let Some(p) = upd.catalogue_predicate.clone() {
        am.catalogue_predicate = Set(p);
    }
    if let Some(p) = upd.order_predicate.clone() {
        am.order_predicate = Set(p);
    }
    if let Some(v) = upd.reward_value_type.clone() {
        am.reward_value_type = Set(v);
    }
    if let Some(v) = upd.reward_value {
        am.reward_value = Set(v);
    }
    if let Some(v) = upd.reward_type.clone() {
        am.reward_type = Set(v);
    }
    // Any rule edit invalidates its variant links (Django `post_save`).
    am.variants_dirty = Set(Some(true));
    am.update(&txn).await?;
    for ch in dedup_i32(&upd.add_channels) {
        let exists = discount_promotionrule_channels::Entity::find()
            .filter(discount_promotionrule_channels::Column::PromotionruleId.eq(id))
            .filter(discount_promotionrule_channels::Column::ChannelId.eq(ch))
            .one(&txn)
            .await?
            .is_some();
        if !exists {
            discount_promotionrule_channels::ActiveModel {
                promotionrule_id: Set(id),
                channel_id: Set(ch),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    if !upd.remove_channels.is_empty() {
        discount_promotionrule_channels::Entity::delete_many()
            .filter(discount_promotionrule_channels::Column::PromotionruleId.eq(id))
            .filter(discount_promotionrule_channels::Column::ChannelId.is_in(upd.remove_channels.clone()))
            .exec(&txn)
            .await?;
    }
    for gv in dedup_i32(&upd.add_gifts) {
        let exists = discount_promotionrule_gifts::Entity::find()
            .filter(discount_promotionrule_gifts::Column::PromotionruleId.eq(id))
            .filter(discount_promotionrule_gifts::Column::ProductvariantId.eq(gv))
            .one(&txn)
            .await?
            .is_some();
        if !exists {
            discount_promotionrule_gifts::ActiveModel {
                promotionrule_id: Set(id),
                productvariant_id: Set(gv),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    if !upd.remove_gifts.is_empty() {
        discount_promotionrule_gifts::Entity::delete_many()
            .filter(discount_promotionrule_gifts::Column::PromotionruleId.eq(id))
            .filter(discount_promotionrule_gifts::Column::ProductvariantId.is_in(upd.remove_gifts.clone()))
            .exec(&txn)
            .await?;
    }
    if is_gift {
        let remaining = discount_promotionrule_gifts::Entity::find()
            .filter(discount_promotionrule_gifts::Column::PromotionruleId.eq(id))
            .one(&txn)
            .await?
            .is_some();
        if !remaining {
            return Err(fail("gifts is required for gift reward rules."));
        }
    }
    txn.commit().await?;
    super::promotion::sync_prices(db).await;
    Ok(())
}

/// Delete one rule (Django `promotionRuleDelete`).
pub async fn delete_rule(db: &sea_orm::DatabaseConnection, id: Uuid) -> Result<()> {
    let txn = db.begin().await?;
    if discount_promotionrule::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("promotion rule {id} not found")));
    }
    delete_rule_in(&txn, id).await?;
    txn.commit().await?;
    super::promotion::sync_prices(db).await;
    Ok(())
}
