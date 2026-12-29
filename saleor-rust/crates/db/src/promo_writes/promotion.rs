//! Promotion and legacy sale lifecycle operations.

use std::collections::{HashMap, HashSet};

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    sea_query::LockType, ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter,
    QueryOrder, QuerySelect, Set, TransactionTrait,
};
use serde_json::{json, Value};
use uuid::Uuid;

use super::common::{
    catalogue_predicate_json, channel_currencies, fail, has_valid_precision, is_percentage_valid,
    is_unique_violation, predicate_ids,
};
use super::rule::{delete_rule_in, insert_rule, NewRule};
use crate::{
    entities::{
        discount_promotion, discount_promotionevent, discount_promotionrule,
        discount_promotionrule_channels, discount_promotiontranslation,
    },
    DbError, Result,
};

/// Create a promotion with its rules (Django `promotionCreate`).
#[allow(clippy::too_many_arguments)]
pub async fn create_promotion(
    db: &sea_orm::DatabaseConnection,
    name: &str,
    promo_type: &str,
    description: Value,
    start: Option<chrono::DateTime<Utc>>,
    end: Option<chrono::DateTime<Utc>>,
    rules: Vec<NewRule>,
    external_reference: Option<String>,
) -> Result<Uuid> {
    if name.trim().is_empty() {
        return Err(fail("name is required"));
    }
    if let (Some(s), Some(e)) = (start, end) {
        if e < s {
            return Err(fail("end date cannot precede start date"));
        }
    }
    let txn = db.begin().await?;
    if let Some(ref ext) = external_reference {
        let dup = discount_promotion::Entity::find()
            .filter(discount_promotion::Column::ExternalReference.eq(ext))
            .one(&txn)
            .await?
            .is_some();
        if dup {
            return Err(fail("Promotion with this External reference already exists."));
        }
    }
    let id = Uuid::new_v4();
    let t = Utc::now();
    discount_promotion::ActiveModel {
        id: Set(id),
        name: Set(name.trim().to_string()),
        description: Set(Some(description)),
        start_date: Set(start.map(|d| d.into()).unwrap_or_else(|| t.into())),
        end_date: Set(end.map(|d| d.into())),
        created_at: Set(t.into()),
        updated_at: Set(t.into()),
        r#type: Set(promo_type.to_string()),
        external_reference: Set(external_reference),
        ..Default::default()
    }
    .insert(&txn)
    .await
    .map_err(|e| {
        if is_unique_violation(&e) {
            fail("Promotion with this External reference already exists.")
        } else {
            DbError::SeaOrm(e)
        }
    })?;
    for r in &rules {
        insert_rule(&txn, id, r).await?;
    }
    txn.commit().await?;
    sync_prices(db).await;
    Ok(id)
}

/// Synchronously refresh rule→variant links and recalculate dirty product/variant
/// discounted prices so callers immediately observe updated `onSale` and pricing.
pub(crate) async fn sync_prices(db: &sea_orm::DatabaseConnection) {
    let _ = crate::promo_recalc::refresh_rule_variant_links(db).await;
    let _ = crate::promo_recalc::recalculate_dirty_listings(db).await;
}

/// Update promotion header fields (Django `promotionUpdate`).
pub async fn update_promotion(
    db: &sea_orm::DatabaseConnection,
    id: Uuid,
    name: Option<String>,
    description: Option<Value>,
    start: Option<chrono::DateTime<Utc>>,
    end: Option<Option<chrono::DateTime<Utc>>>,
    external_reference: Option<Option<String>>,
) -> Result<()> {
    let txn = db.begin().await?;
    let p = discount_promotion::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("promotion {id} not found")))?;
    let new_start: chrono::DateTime<Utc> = start.unwrap_or_else(|| p.start_date.with_timezone(&Utc));
    let new_end: Option<chrono::DateTime<Utc>> = match end {
        Some(e) => e,
        None => p.end_date.map(|d| d.with_timezone(&Utc)),
    };
    if let Some(e) = new_end {
        if e < new_start {
            return Err(fail("end date cannot precede start date"));
        }
    }
    if let Some(Some(ref ext_val)) = external_reference {
        let dup = discount_promotion::Entity::find()
            .filter(discount_promotion::Column::ExternalReference.eq(ext_val))
            .filter(discount_promotion::Column::Id.ne(id))
            .one(&txn)
            .await?
            .is_some();
        if dup {
            return Err(fail("Promotion with this External reference already exists."));
        }
    }
    let mut am: discount_promotion::ActiveModel = p.into();
    if let Some(n) = name {
        if n.trim().is_empty() {
            return Err(fail("name cannot be empty"));
        }
        am.name = Set(n.trim().to_string());
    }
    if let Some(d) = description {
        am.description = Set(Some(d));
    }
    if let Some(s) = start {
        am.start_date = Set(s.into());
    }
    if let Some(e) = end {
        am.end_date = Set(e.map(|d| d.into()));
    }
    if let Some(ext) = external_reference {
        am.external_reference = Set(ext);
    }
    am.updated_at = Set(Utc::now().into());
    am.update(&txn).await.map_err(|e| {
        if is_unique_violation(&e) {
            fail("Promotion with this External reference already exists.")
        } else {
            DbError::SeaOrm(e)
        }
    })?;
    // Date/type edits change rule activity → re-scan links.
    crate::promo_recalc::mark_promotion_rules_dirty(&txn, id).await?;
    crate::promo_recalc::mark_promotion_products_dirty(&txn, id).await?;
    txn.commit().await?;
    sync_prices(db).await;
    Ok(())
}

/// Delete a promotion with rules + links (Django `promotionDelete`).
pub async fn delete_promotion(db: &sea_orm::DatabaseConnection, id: Uuid) -> Result<()> {
    let txn = db.begin().await?;
    if discount_promotion::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("promotion {id} not found")));
    }
    let rules: Vec<Uuid> = discount_promotionrule::Entity::find()
        .select_only()
        .column(discount_promotionrule::Column::Id)
        .filter(discount_promotionrule::Column::PromotionId.eq(id))
        .into_tuple()
        .all(&txn)
        .await?;
    // Mark BEFORE the M2M rows vanish below (product set is M2M-sourced).
    crate::promo_recalc::mark_promotion_products_dirty(&txn, id).await?;
    for r in rules {
        delete_rule_in(&txn, r).await?;
    }
    discount_promotionevent::Entity::delete_many()
        .filter(discount_promotionevent::Column::PromotionId.eq(id))
        .exec(&txn)
        .await?;
    discount_promotiontranslation::Entity::delete_many()
        .filter(discount_promotiontranslation::Column::PromotionId.eq(id))
        .exec(&txn)
        .await?;
    if let Some(p) = discount_promotion::Entity::find_by_id(id).one(&txn).await? {
        let am: discount_promotion::ActiveModel = p.into();
        am.delete(&txn).await?;
    }
    txn.commit().await?;
    sync_prices(db).await;
    Ok(())
}

/// Bulk promotion delete (Django `promotionBulkDelete`): survivors commit.
pub async fn bulk_delete_promotions(db: &sea_orm::DatabaseConnection, ids: &[Uuid]) -> Result<i32> {
    let mut n = 0;
    for id in ids {
        if delete_promotion(db, *id).await.is_ok() {
            n += 1;
        }
    }
    Ok(n)
}

/// Legacy-sale bridge: a `sale*` call becomes one promotion + one rule
/// (Saleor ≥3.9 stores legacy sales as promotions; the `Sale` node resolves
/// from the promotion row, tagged `legacy_sale` so the sales list only
/// shows legacy-origin rows like Django's `Sale` manager).
#[allow(clippy::too_many_arguments)]
pub async fn create_sale_as_promotion(
    db: &sea_orm::DatabaseConnection,
    name: Option<String>,
    discount_type: &str,
    value: Decimal,
    products: Vec<i32>,
    variants: Vec<i32>,
    categories: Vec<i32>,
    collections: Vec<i32>,
    start: Option<chrono::DateTime<Utc>>,
    channel_ids: Vec<i32>,
) -> Result<Uuid> {
    let pred = catalogue_predicate_json(&products, &variants, &categories, &collections);
    let vt = if discount_type.eq_ignore_ascii_case("percentage") { "percentage" } else { "fixed" };
    let pid = create_promotion(
        db,
        &name.unwrap_or_else(|| "Sale".to_string()),
        "catalogue",
        json!({}),
        start,
        None,
        vec![NewRule {
            name: None,
            description: json!({}),
            catalogue_predicate: pred,
            order_predicate: json!({}),
            reward_value_type: Some(vt.to_string()),
            reward_value: if value > Decimal::ZERO { Some(value) } else { None },
            reward_type: Some("subtotal_discount".to_string()),
            channel_ids,
            gift_variant_ids: vec![],
        }],
        None,
    )
    .await?;
    // Legacy-origin tag for the sales list.
    if let Some(p) = discount_promotion::Entity::find_by_id(pid).one(db).await? {
        let mut am: discount_promotion::ActiveModel = p.into();
        am.metadata = Set(json!({"legacy_sale": true}));
        am.update(db).await?;
    }
    Ok(pid)
}

/// First rule id of a promotion (legacy sales start with one rule).
pub async fn sale_rule_id(db: &impl ConnectionTrait, promotion_id: Uuid) -> Result<Uuid> {
    let id: Option<Uuid> = discount_promotionrule::Entity::find()
        .select_only()
        .column(discount_promotionrule::Column::Id)
        .filter(discount_promotionrule::Column::PromotionId.eq(promotion_id))
        .order_by_asc(discount_promotionrule::Column::Id)
        .into_tuple::<Uuid>()
        .one(db)
        .await?;
    id.ok_or_else(|| fail("sale has no rule"))
}

/// Merge catalogue rows into/out of a sale's rules' predicates (Django
/// `saleCataloguesAdd/Remove`).
#[allow(clippy::too_many_arguments)]
pub async fn sale_catalogues(
    db: &sea_orm::DatabaseConnection,
    promotion_id: Uuid,
    add: bool,
    products: &[i32],
    variants: &[i32],
    categories: &[i32],
    collections: &[i32],
) -> Result<()> {
    let txn = db.begin().await?;
    let rules = discount_promotionrule::Entity::find()
        .filter(discount_promotionrule::Column::PromotionId.eq(promotion_id))
        .lock(LockType::Update)
        .all(&txn)
        .await?;
    if rules.is_empty() {
        return Err(fail("sale has no rule"));
    }
    let merge = |cur: &mut Vec<i32>, delta: &[i32]| {
        if add {
            cur.extend(delta.iter().copied());
            cur.sort_unstable();
            cur.dedup();
        } else {
            cur.retain(|x| !delta.contains(x));
        }
    };
    for rule in rules {
        let rid = rule.id;
        crate::promo_recalc::mark_rule_products_dirty(&txn, rid).await?;
        let (mut p, mut v, mut c, mut co) = predicate_ids(&rule.catalogue_predicate);
        merge(&mut p, products);
        merge(&mut v, variants);
        merge(&mut c, categories);
        merge(&mut co, collections);
        let mut am: discount_promotionrule::ActiveModel = rule.into();
        am.catalogue_predicate = Set(catalogue_predicate_json(&p, &v, &c, &co));
        am.variants_dirty = Set(Some(true));
        am.update(&txn).await?;
    }
    txn.commit().await?;
    sync_prices(db).await;
    Ok(())
}

/// Sale channel listings (Django `saleChannelListingUpdate`): supports
/// multiple rules per sale (one per distinct reward value), validates
/// duplicates/overlaps/percentage bounds/currency precision, and removes
/// channels across all rules of the sale.
pub async fn sale_channel_listing(
    db: &sea_orm::DatabaseConnection,
    promotion_id: Uuid,
    add: &[(i32, Decimal)],
    remove: &[i32],
) -> Result<()> {
    let mut add_seen = HashSet::with_capacity(add.len());
    for (ch, val) in add {
        if !add_seen.insert(*ch) {
            return Err(fail("Duplicated channel ID in addChannels."));
        }
        if *val <= Decimal::ZERO {
            return Err(fail("reward value must be positive"));
        }
    }
    let mut rem_seen = HashSet::with_capacity(remove.len());
    for ch in remove {
        if !rem_seen.insert(*ch) {
            return Err(fail("Duplicated channel ID in removeChannels."));
        }
        if add_seen.contains(ch) {
            return Err(fail("The same object cannot be in both lists."));
        }
    }

    let txn = db.begin().await?;
    if discount_promotion::Entity::find_by_id(promotion_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("promotion {promotion_id} not found")));
    }
    let rules = discount_promotionrule::Entity::find()
        .filter(discount_promotionrule::Column::PromotionId.eq(promotion_id))
        .order_by_asc(discount_promotionrule::Column::Id)
        .lock(LockType::Update)
        .all(&txn)
        .await?;
    if rules.is_empty() {
        return Err(fail("sale has no rule"));
    }

    let template = rules[0].clone();
    let is_pct = template.reward_value_type.as_deref() == Some("percentage");
    let add_ch_ids: Vec<i32> = add.iter().map(|(c, _)| *c).collect();
    let ch_curr: HashMap<i32, String> = channel_currencies(&txn, &add_ch_ids)
        .await?
        .into_iter()
        .collect();
    for (ch, val) in add {
        if is_pct {
            if !is_percentage_valid(*val) {
                return Err(fail("Percentage reward value must be between 0 and 100."));
            }
        } else if let Some(curr) = ch_curr.get(ch) {
            if !has_valid_precision(*val, curr) {
                return Err(fail(format!(
                    "Invalid price precision for currency {curr}."
                )));
            }
        }
    }

    let mut rule_ids: Vec<Uuid> = rules.iter().map(|r| r.id).collect();
    let mut rule_map: HashMap<Uuid, discount_promotionrule::Model> =
        rules.into_iter().map(|r| (r.id, r)).collect();
    let links = discount_promotionrule_channels::Entity::find()
        .filter(discount_promotionrule_channels::Column::PromotionruleId.is_in(rule_ids.clone()))
        .all(&txn)
        .await?;
    let mut ch_to_rule: HashMap<i32, Uuid> = HashMap::new();
    for l in links {
        ch_to_rule.insert(l.channel_id, l.promotionrule_id);
    }

    // Add channels: existing channel updates its rule; missing channel always
    // creates a new rule (Django `SaleChannelListingUpdate.add_channels`).
    for (ch, val) in add {
        if let Some(&existing_rid) = ch_to_rule.get(ch) {
            if let Some(rm) = rule_map.get(&existing_rid).cloned() {
                if rm.reward_value != Some(*val) {
                    let mut am: discount_promotionrule::ActiveModel = rm.clone().into();
                    am.reward_value = Set(Some(*val));
                    am.variants_dirty = Set(Some(true));
                    let updated = am.update(&txn).await?;
                    rule_map.insert(existing_rid, updated);
                }
            }
            continue;
        }
        let old_listing_id: i32 = {
            use sea_orm::ConnectionTrait;
            txn.query_one(sea_orm::Statement::from_string(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT nextval('discount_promotionrule_old_channel_listing_id_seq')::int AS id".to_string(),
            ))
            .await?
            .and_then(|r| r.try_get::<i32>("", "id").ok())
            .unwrap_or(0)
        };
        let new_id = Uuid::new_v4();
        let inserted = discount_promotionrule::ActiveModel {
            id: Set(new_id),
            name: Set(None),
            description: Set(None),
            catalogue_predicate: Set(template.catalogue_predicate.clone()),
            order_predicate: Set(json!({})),
            reward_value_type: Set(template.reward_value_type.clone()),
            reward_value: Set(Some(*val)),
            promotion_id: Set(promotion_id),
            reward_type: Set(None),
            old_channel_listing_id: Set(Some(old_listing_id)),
            variants_dirty: Set(Some(true)),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
        rule_ids.push(new_id);
        rule_map.insert(new_id, inserted);
        discount_promotionrule_channels::ActiveModel {
            promotionrule_id: Set(new_id),
            channel_id: Set(*ch),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
        ch_to_rule.insert(*ch, new_id);
    }

    // Remove channels: delete affected rules, keeping at least one rule on the
    // promotion when all rules would be removed (Django parity).
    let mut deleted_rules: HashSet<Uuid> = HashSet::new();
    if !remove.is_empty() {
        let current_links = discount_promotionrule_channels::Entity::find()
            .filter(discount_promotionrule_channels::Column::PromotionruleId.is_in(rule_ids.clone()))
            .all(&txn)
            .await?;
        let mut affected: Vec<Uuid> = vec![];
        for l in &current_links {
            if remove.contains(&l.channel_id) {
                if !affected.contains(&l.promotionrule_id) {
                    affected.push(l.promotionrule_id);
                }
            }
        }
        // Dirty products before any rule (and its variants) is deleted.
        for rid in &rule_ids {
            crate::promo_recalc::mark_rule_products_dirty(&txn, *rid).await?;
        }
        if !affected.is_empty() {
            discount_promotionrule_channels::Entity::delete_many()
                .filter(discount_promotionrule_channels::Column::PromotionruleId.is_in(rule_ids.clone()))
                .filter(discount_promotionrule_channels::Column::ChannelId.is_in(remove.to_vec()))
                .exec(&txn)
                .await?;
            // Re-check which rules still have any channel linked after removal.
            // If none remain, keep exactly one rule (`rule_ids[0]`) and delete the
            // rest — including any rule already emptied on a prior call.
            let remaining_linked: HashSet<Uuid> = discount_promotionrule_channels::Entity::find()
                .filter(discount_promotionrule_channels::Column::PromotionruleId.is_in(rule_ids.clone()))
                .all(&txn)
                .await?
                .into_iter()
                .map(|l| l.promotionrule_id)
                .collect();
            let mut to_delete: Vec<Uuid> = if remaining_linked.is_empty() {
                rule_ids.iter().copied().skip(1).collect()
            } else {
                affected
                    .into_iter()
                    .filter(|rid| !remaining_linked.contains(rid))
                    .collect()
            };
            to_delete.sort();
            to_delete.dedup();
            if !to_delete.is_empty() {
                discount_promotionrule_channels::Entity::delete_many()
                    .filter(discount_promotionrule_channels::Column::PromotionruleId.is_in(to_delete.clone()))
                    .exec(&txn)
                    .await?;
                crate::entities::discount_promotionrule_gifts::Entity::delete_many()
                    .filter(crate::entities::discount_promotionrule_gifts::Column::PromotionruleId.is_in(to_delete.clone()))
                    .exec(&txn)
                    .await?;
                crate::entities::product_variantchannellistingpromotionrule::Entity::delete_many()
                    .filter(crate::entities::product_variantchannellistingpromotionrule::Column::PromotionRuleId.is_in(to_delete.clone()))
                    .exec(&txn)
                    .await?;
                crate::entities::discount_promotionrule_variants::Entity::delete_many()
                    .filter(crate::entities::discount_promotionrule_variants::Column::PromotionruleId.is_in(to_delete.clone()))
                    .exec(&txn)
                    .await?;
                crate::entities::discount_promotionruletranslation::Entity::delete_many()
                    .filter(crate::entities::discount_promotionruletranslation::Column::PromotionRuleId.is_in(to_delete.clone()))
                    .exec(&txn)
                    .await?;
                for rid in &to_delete {
                    deleted_rules.insert(*rid);
                }
                discount_promotionrule::Entity::delete_many()
                    .filter(discount_promotionrule::Column::Id.is_in(to_delete))
                    .exec(&txn)
                    .await?;
            }
        }
    }

    for rid in &rule_ids {
        if deleted_rules.contains(rid) {
            continue;
        }
        if let Some(rm) = rule_map.get(rid).cloned() {
            if rm.variants_dirty != Some(true) {
                let mut am: discount_promotionrule::ActiveModel = rm.into();
                am.variants_dirty = Set(Some(true));
                am.update(&txn).await?;
            }
        }
        crate::promo_recalc::mark_rule_products_dirty(&txn, *rid).await?;
    }
    txn.commit().await?;
    sync_prices(db).await;
    Ok(())
}
