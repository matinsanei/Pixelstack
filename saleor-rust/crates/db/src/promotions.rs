//! Promotion engine over Django's discount tables.
//!
//! Mirrors `saleor/discount/utils/{promotion,checkout,voucher}.py`:
//! - catalogue rules apply per variant; **best (max-saving) rule wins**
//!   (`get_best_promotion_discount`);
//! - rule↔variant linkage comes from the explicit M2M
//!   (`discount_promotionrule_variants`) **or** catalogue-predicate match;
//! - line discount rows (`discount_checkoutlinediscount`, `unique_type =
//!   "promotion"`, one per line) carry the whole-line amount
//!   (`_get_rule_discount_amount` = per-unit saving × quantity);
//! - vouchers: `entire_order` and `specific_product` write rows;
//!   `shipping` vouchers require a selected delivery method
//!   (VOUCHER_NOT_APPLICABLE otherwise) and reduce the shipping leg.

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    sea_query::{Expr, Func, LockType},
    ActiveModelTrait, ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect, Set,
    Statement,
};
use uuid::Uuid;

use crate::{
    catalog::channel_info,
    entities::{
        checkout_checkout, discount_checkoutdiscount, discount_checkoutlinediscount,
        discount_promotion, discount_promotionrule, discount_promotionrule_channels,
        discount_promotionrule_variants, discount_voucher, discount_voucherchannellisting,
        discount_vouchercode, product_collectionproduct, product_product,
    },
    DbError, PromoRejected, PromoRejection, Result,
};

#[derive(Clone)]
pub struct ActiveRule {
    pub rule_id: Uuid,
    pub reward_value_type: String,
    pub reward_value: Decimal,
    pub promotion_name: String,
    pub rule_name: String,
    pub predicate: serde_json::Value,
    pub promotion_end: Option<chrono::DateTime<Utc>>,
    pub reward_type: String,
}

async fn find_voucher_code(
    db: &impl sea_orm::ConnectionTrait,
    clean_code: &str,
) -> Result<Option<discount_vouchercode::Model>> {
    if let Some(r) = discount_vouchercode::Entity::find()
        .filter(discount_vouchercode::Column::Code.eq(clean_code))
        .one(db)
        .await?
    {
        return Ok(Some(r));
    }
    Ok(discount_vouchercode::Entity::find()
        .filter(
            Expr::expr(Func::lower(Expr::col(discount_vouchercode::Column::Code)))
                .eq(clean_code.to_lowercase()),
        )
        .one(db)
        .await?)
}

async fn clear_order_promotions_for_voucher(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    discount_checkoutdiscount::Entity::delete_many()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq(crate::order_promotions::ORDER_PROMOTION))
        .exec(db)
        .await?;
    let gift_ids: Vec<Uuid> = crate::entities::checkout_checkoutline::Entity::find()
        .select_only()
        .column(crate::entities::checkout_checkoutline::Column::Id)
        .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(crate::entities::checkout_checkoutline::Column::IsGift.eq(true))
        .into_tuple::<Uuid>()
        .all(db)
        .await?;
    if !gift_ids.is_empty() {
        discount_checkoutlinediscount::Entity::delete_many()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(gift_ids))
            .exec(db)
            .await?;
        crate::entities::checkout_checkoutline::Entity::delete_many()
            .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
            .filter(crate::entities::checkout_checkoutline::Column::IsGift.eq(true))
            .exec(db)
            .await?;
    }
    Ok(())
}

/// Active catalogue rules on a channel (date window + channel link),
/// mirroring `get_active_catalogue_promotion_rules`.
pub async fn active_catalogue_rules(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
) -> Result<Vec<ActiveRule>> {
    let now: sea_orm::prelude::DateTimeWithTimeZone = Utc::now().into();
    let promos = discount_promotion::Entity::find()
        .filter(discount_promotion::Column::Type.eq("catalogue"))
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
            // Price-affecting rules only (gifts handled by the gift milestone).
            if r.reward_type.as_deref() == Some("gift") {
                continue;
            }
            let (Some(vt), Some(rv)) = (r.reward_value_type.clone(), r.reward_value) else {
                continue;
            };
            out.push(ActiveRule {
                rule_id: r.id,
                reward_value_type: vt,
                reward_value: rv,
                promotion_name: p.name.clone(),
                rule_name: r.name.clone().unwrap_or_default(),
                predicate: r.catalogue_predicate.clone(),
                promotion_end: p.end_date.map(|d| d.into()),
                reward_type: r.reward_type.clone().unwrap_or_default(),
            });
        }
    }
    Ok(out)
}

#[derive(Clone)]
pub(crate) struct VariantContext {
    pub(crate) product_id: i32,
    pub(crate) category_id: Option<i32>,
    pub(crate) collection_ids: Vec<i32>,
}

pub(crate) async fn variant_context(
    db: &impl sea_orm::ConnectionTrait,
    product_id: i32,
) -> Result<VariantContext> {
    let category_id: Option<i32> = product_product::Entity::find_by_id(product_id)
        .select_only()
        .column(product_product::Column::CategoryId)
        .into_tuple::<Option<i32>>()
        .one(db)
        .await?
        .flatten();
    let collection_ids: Vec<i32> = product_collectionproduct::Entity::find()
        .select_only()
        .column(product_collectionproduct::Column::CollectionId)
        .filter(product_collectionproduct::Column::ProductId.eq(product_id))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    Ok(VariantContext {
        product_id,
        category_id,
        collection_ids,
    })
}

pub(crate) async fn rule_matches_variant(
    db: &impl sea_orm::ConnectionTrait,
    rule: &ActiveRule,
    variant_id: i32,
    ctx: &VariantContext,
) -> Result<bool> {
    // Explicit M2M wins (Django's variants_to_promotion_rules map).
    let linked = discount_promotionrule_variants::Entity::find()
        .filter(discount_promotionrule_variants::Column::PromotionruleId.eq(rule.rule_id))
        .filter(discount_promotionrule_variants::Column::ProductvariantId.eq(variant_id))
        .one(db)
        .await?
        .is_some();
    if linked {
        return Ok(true);
    }
    // Otherwise the catalogue predicate decides.
    Ok(saleor_rustify_core::discount::predicate_matches(
        &rule.predicate,
        variant_id,
        ctx.product_id,
        ctx.category_id,
        &ctx.collection_ids,
    ))
}

pub struct LineEvaluation {
    pub rule_id: Uuid,
    pub promotion_name: String,
    pub rule_name: String,
    pub reward_value_type: String,
    pub reward_value: Decimal,
    /// Whole-line saving (per-unit saving × quantity), like Django's
    /// `rule_discount_amount`.
    pub amount: Decimal,
    pub promotion_end: Option<chrono::DateTime<Utc>>,
}

/// Best-rule evaluation for one checkout line, mirroring
/// `get_best_promotion_discount` + `_get_rule_discount_amount`.
pub async fn evaluate_line(
    db: &impl sea_orm::ConnectionTrait,
    channel_id: i32,
    variant_id: i32,
    product_id: i32,
    unit_price: Decimal,
    quantity: i32,
    currency: &str,
) -> Result<Option<LineEvaluation>> {
    let rules = active_catalogue_rules(db, channel_id).await?;
    if rules.is_empty() {
        return Ok(None);
    }
    let ctx = variant_context(db, product_id).await?;
    let mut applicable = Vec::new();
    for rule in &rules {
        if rule_matches_variant(db, rule, variant_id, &ctx).await? {
            applicable.push((
                rule.rule_id.to_string(),
                rule.reward_value_type.clone(),
                rule.reward_value,
            ));
        }
    }
    if applicable.is_empty() {
        return Ok(None);
    }
    let Some((best_idx, _)) =
        saleor_rustify_core::discount::best_rule(unit_price, &applicable, currency)
    else {
        return Ok(None);
    };
    // Django skips zero-saving "discounts".
    let saving = saleor_rustify_core::discount::saving_for_rule(
        unit_price,
        &applicable[best_idx].1,
        applicable[best_idx].2,
        currency,
    );
    if saving <= Decimal::ZERO {
        return Ok(None);
    }
    let rule = &rules
        .iter()
        .find(|r| r.rule_id.to_string() == applicable[best_idx].0)
        .expect("best rule comes from applicable set");
    Ok(Some(LineEvaluation {
        rule_id: rule.rule_id,
        promotion_name: rule.promotion_name.clone(),
        rule_name: rule.rule_name.clone(),
        reward_value_type: rule.reward_value_type.clone(),
        reward_value: rule.reward_value,
        amount: saving * Decimal::from(quantity),
        promotion_end: rule.promotion_end,
    }))
}

/// Write (or replace) the single catalogue line-discount row
/// (`unique(line_id, unique_type)`), mirroring Django's bulk
/// create/update with `ignore_conflicts`.
pub async fn write_line_promotion_discount(
    db: &impl sea_orm::ConnectionTrait,
    line_id: Uuid,
    currency: &str,
    eval: &LineEvaluation,
) -> Result<()> {
    let name = if !eval.promotion_name.is_empty() && !eval.rule_name.is_empty() {
        format!("{}: {}", eval.promotion_name, eval.rule_name)
    } else if !eval.rule_name.is_empty() {
        eval.rule_name.clone()
    } else {
        eval.promotion_name.clone()
    };
    let existing = discount_checkoutlinediscount::Entity::find()
        .filter(discount_checkoutlinediscount::Column::LineId.eq(line_id))
        .filter(
            discount_checkoutlinediscount::Column::Type
                .eq("promotion")
                .or(discount_checkoutlinediscount::Column::UniqueType.eq("promotion")),
        )
        .all(db)
        .await?;
    if let Some(first) = existing.first() {
        let extra_ids: Vec<Uuid> = existing.iter().skip(1).map(|r| r.id).collect();
        if !extra_ids.is_empty() {
            discount_checkoutlinediscount::Entity::delete_many()
                .filter(discount_checkoutlinediscount::Column::Id.is_in(extra_ids))
                .exec(db)
                .await?;
        }
        let mut am: discount_checkoutlinediscount::ActiveModel = first.clone().into();
        am.value_type = Set(eval.reward_value_type.clone());
        am.value = Set(eval.reward_value);
        am.amount_value = Set(eval.amount);
        am.currency = Set(currency.to_string());
        am.name = Set(Some(name));
        am.promotion_rule_id = Set(Some(eval.rule_id));
        am.unique_type = Set(Some("promotion".to_string()));
        am.update(db).await?;
    } else {
        discount_checkoutlinediscount::ActiveModel {
            id: Set(Uuid::new_v4()),
            created_at: Set(Utc::now().into()),
            r#type: Set("promotion".to_string()),
            value_type: Set(eval.reward_value_type.clone()),
            value: Set(eval.reward_value),
            amount_value: Set(eval.amount),
            currency: Set(currency.to_string()),
            name: Set(Some(name)),
            line_id: Set(Some(line_id)),
            promotion_rule_id: Set(Some(eval.rule_id)),
            unique_type: Set(Some("promotion".to_string())),
            ..Default::default()
        }
        .insert(db)
        .await?;
    }
    Ok(())
}

/// Remove catalogue line-discounts (line no longer discounted — mirrors
/// Django deleting stale discounts).
pub async fn clear_line_promotion_discounts(
    db: &impl sea_orm::ConnectionTrait,
    line_id: Uuid,
) -> Result<()> {
    discount_checkoutlinediscount::Entity::delete_many()
        .filter(discount_checkoutlinediscount::Column::LineId.eq(line_id))
        .filter(
            discount_checkoutlinediscount::Column::Type
                .eq("promotion")
                .or(discount_checkoutlinediscount::Column::UniqueType.eq("promotion")),
        )
        .exec(db)
        .await?;
    Ok(())
}

/// Sum of promotion line-discounts for a checkout (whole-line amounts).
pub async fn checkout_promotion_total(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<Decimal> {
    use crate::entities::checkout_checkoutline;
    let line_ids: Vec<Uuid> = checkout_checkoutline::Entity::find()
        .select_only()
        .column(checkout_checkoutline::Column::Id)
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .into_tuple::<Uuid>()
        .all(db)
        .await?;
    if line_ids.is_empty() {
        return Ok(Decimal::ZERO);
    }
    let rows = discount_checkoutlinediscount::Entity::find()
        .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids))
        .filter(
            discount_checkoutlinediscount::Column::Type
                .eq("promotion")
                .or(discount_checkoutlinediscount::Column::UniqueType.eq("promotion")),
        )
        .all(db)
        .await?;
    Ok(rows.iter().map(|r| r.amount_value).sum())
}

// ---------- Vouchers ----------

pub struct VoucherApplication {
    pub voucher_id: i32,
    pub code: String,
    pub voucher_type: String,
    pub value_type: String,
    pub value: Decimal,
    pub currency: String,
    pub amount: Decimal,
}

/// Apply a voucher to a checkout (entire_order + specific_product).
/// Writes `voucher_code` on the checkout row and the discount rows Django
/// writes; shipping vouchers return NOT_APPLICABLE (no shipping price in v1).
pub async fn apply_voucher(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    code: &str,
    channel_slug: &str,
) -> Result<VoucherApplication> {
    let (ch_id, _) = channel_info(db, channel_slug).await?;
    let clean_code = code.trim();
    let code_row = find_voucher_code(db, clean_code)
        .await?
        .ok_or_else(|| DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(clean_code.into())))?;
    let rejected = |code: &'static str,
                    reason: &'static str,
                    message: &str,
                    min_spent: Option<Decimal>,
                    min_currency: Option<String>,
                    min_qty: Option<i32>| {
        DbError::PromoRejected(PromoRejected {
            code,
            message: message.to_string(),
            rejection: PromoRejection {
                reason,
                min_spent_amount: min_spent,
                min_spent_currency: min_currency,
                min_checkout_items_quantity: min_qty,
            },
        })
    };
    let invalid_not_found = || rejected("INVALID", "NOT_FOUND", "Promo code is invalid", None, None, None);
    let not_applicable = |reason: &'static str| {
        rejected(
            "VOUCHER_NOT_APPLICABLE",
            reason,
            "Voucher is not applicable to this checkout.",
            None,
            None,
            None,
        )
    };

    let v = discount_voucher::Entity::find_by_id(code_row.voucher_id)
        .one(db)
        .await?
        .ok_or_else(invalid_not_found)?;
    let now: sea_orm::prelude::DateTimeWithTimeZone = Utc::now().into();
    // Channel listing and launch window come before disclosure of other
    // states: a hidden/unlaunched campaign reports NOT_FOUND (Django
    // `diagnose_inactive_voucher`).
    let listing_opt = discount_voucherchannellisting::Entity::find()
        .filter(discount_voucherchannellisting::Column::VoucherId.eq(v.id))
        .filter(discount_voucherchannellisting::Column::ChannelId.eq(ch_id))
        .one(db)
        .await?;
    if listing_opt.is_none() {
        return Err(invalid_not_found());
    }
    let listing = listing_opt.unwrap();
    if v.start_date > now {
        return Err(invalid_not_found());
    }
    if let Some(end) = v.end_date {
        if end < now {
            return Err(rejected(
                "INVALID",
                "EXPIRED",
                "Promo code is invalid",
                None,
                None,
                None,
            ));
        }
    }
    if let Some(limit) = v.usage_limit {
        let codes = discount_vouchercode::Entity::find()
            .filter(discount_vouchercode::Column::VoucherId.eq(v.id))
            .all(db)
            .await?;
        let used: i32 = codes.iter().map(|c| c.used).sum();
        if used >= limit {
            return Err(rejected(
                "INVALID",
                "USAGE_LIMIT_REACHED",
                "Promo code usage limit reached",
                None,
                None,
                None,
            ));
        }
    }
    if !code_row.is_active || (v.single_use && code_row.used >= 1) {
        // A deactivated or already-used single-use code was redeemed.
        return Err(rejected(
            "INVALID",
            "USAGE_LIMIT_REACHED",
            "Promo code usage limit reached",
            None,
            None,
            None,
        ));
    }

    // Lock checkout row to serialize concurrent promo code applications.
    let co = checkout_checkout::Entity::find_by_id(checkout_token)
        .lock(LockType::Update)
        .one(db)
        .await?
        .ok_or_else(|| DbError::CheckoutNotFound(checkout_token.to_string()))?;
    let lines = crate::entities::checkout_checkoutline::Entity::find()
        .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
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
    let promo = checkout_promotion_total(db, checkout_token).await?;
    let subtotal: Decimal = (lines_sum - promo).max(Decimal::ZERO);
    let quantity: i32 = lines
        .iter()
        .filter(|l| !l.is_gift)
        .map(|l| l.quantity)
        .sum();

    // Minimum spent (first, like Django `validate_voucher`).
    if let Some(min_spent) = listing.min_spent_amount {
        if min_spent > Decimal::ZERO && subtotal < min_spent {
            return Err(rejected(
                "VOUCHER_NOT_APPLICABLE",
                "MIN_SPENT_NOT_REACHED",
                "Voucher is not applicable to this checkout.",
                Some(min_spent),
                Some(listing.currency.clone()),
                None,
            ));
        }
    }
    // Minimum quantity.
    if let Some(min_qty) = v.min_checkout_items_quantity {
        if min_qty > 0 && quantity < min_qty {
            return Err(rejected(
                "VOUCHER_NOT_APPLICABLE",
                "MIN_QUANTITY_NOT_REACHED",
                "Voucher is not applicable to this checkout.",
                None,
                None,
                Some(min_qty),
            ));
        }
    }

    // Customer email resolution: linked user's email first, checkout email next.
    let customer_email: Option<String> = if let Some(uid) = co.user_id {
        crate::entities::account_user::Entity::find_by_id(uid)
            .one(db)
            .await?
            .and_then(|u| Some(u.email))
            .or_else(|| co.email.clone())
    } else {
        co.email.clone()
    };
    let customer_email = customer_email
        .as_deref()
        .map(str::trim)
        .filter(|e| !e.is_empty())
        .map(|e| e.to_string());

    // Single-use per customer (any code of this voucher).
    if v.apply_once_per_customer {
        if let Some(ref clean_email) = customer_email {
            use crate::entities::discount_vouchercustomer;
            let codes = discount_vouchercode::Entity::find()
                .select_only()
                .column(discount_vouchercode::Column::Id)
                .filter(discount_vouchercode::Column::VoucherId.eq(v.id))
                .into_tuple::<Uuid>()
                .all(db)
                .await?;
            if !codes.is_empty() {
                let used_before = discount_vouchercustomer::Entity::find()
                    .filter(discount_vouchercustomer::Column::VoucherCodeId.is_in(codes))
                    .filter(discount_vouchercustomer::Column::CustomerEmail.eq(clean_email))
                    .one(db)
                    .await?
                    .is_some();
                if used_before {
                    return Err(not_applicable("NOT_APPLICABLE"));
                }
            }
        }
    }
    // Staff-only voucher (staff means linked user.is_staff).
    if v.only_for_staff {
        let is_staff = if let Some(uid) = co.user_id {
            crate::entities::account_user::Entity::find_by_id(uid)
                .select_only()
                .column(crate::entities::account_user::Column::IsStaff)
                .into_tuple::<bool>()
                .one(db)
                .await?
                .unwrap_or(false)
        } else {
            false
        };
        if !is_staff {
            return Err(not_applicable("NOT_APPLICABLE"));
        }
    }

    match v.r#type.as_str() {
        "shipping" => {
            // Shipping voucher requires shipping lines and a selected delivery
            // method, then rejects non-eligible countries.
            let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
            let pids: Vec<i32> = if vids.is_empty() {
                vec![]
            } else {
                crate::entities::product_productvariant::Entity::find()
                    .select_only()
                    .column(crate::entities::product_productvariant::Column::ProductId)
                    .filter(crate::entities::product_productvariant::Column::Id.is_in(vids))
                    .into_tuple::<i32>()
                    .all(db)
                    .await?
            };
            let type_ids: Vec<i32> = if pids.is_empty() {
                vec![]
            } else {
                crate::entities::product_product::Entity::find()
                    .select_only()
                    .column(crate::entities::product_product::Column::ProductTypeId)
                    .filter(crate::entities::product_product::Column::Id.is_in(pids))
                    .into_tuple::<i32>()
                    .all(db)
                    .await?
            };
            let needs_shipping = if type_ids.is_empty() {
                false
            } else {
                crate::entities::product_producttype::Entity::find()
                    .filter(crate::entities::product_producttype::Column::Id.is_in(type_ids))
                    .filter(crate::entities::product_producttype::Column::IsShippingRequired.eq(true))
                    .one(db)
                    .await?
                    .is_some()
            };
            if !needs_shipping {
                return Err(not_applicable("SHIPPING_NOT_REQUIRED"));
            }
            if v.countries.trim().is_empty() == false {
                let raw = v.countries.trim().trim_matches(|c| c == '{' || c == '}');
                let countries: Vec<String> = raw
                    .split(',')
                    .map(|s| {
                        s.trim()
                            .trim_matches('"')
                            .trim_matches('\'')
                            .to_string()
                    })
                    .filter(|s| !s.is_empty())
                    .collect();
                if !countries.is_empty() {
                    let addr_id = co.shipping_address_id.or(co.billing_address_id);
                    let country = if let Some(aid) = addr_id {
                        crate::entities::account_address::Entity::find_by_id(aid)
                            .one(db)
                            .await?
                            .map(|a| a.country)
                    } else if !co.country.trim().is_empty() {
                        Some(co.country.trim().to_string())
                    } else {
                        None
                    };
                    if let Some(c) = country {
                        if !countries.iter().any(|x| x.eq_ignore_ascii_case(&c)) {
                            return Err(not_applicable("NOT_APPLICABLE"));
                        }
                    }
                }
            }
            let has_delivery = co.assigned_delivery_id.is_some()
                || co.shipping_method_id.is_some()
                || co.collection_point_id.is_some();
            if !has_delivery {
                return Err(not_applicable("DELIVERY_METHOD_NOT_SET"));
            }
            let ship: Decimal = if let Some(did) = co.assigned_delivery_id {
                crate::entities::checkout_checkoutdelivery::Entity::find_by_id(did)
                    .one(db)
                    .await?
                    .map(|d| d.price_amount)
                    .unwrap_or(Decimal::ZERO)
            } else {
                match co.shipping_method_id {
                    Some(mid) => crate::checkout_store::shipping_method_price(db, mid, ch_id)
                        .await?
                        .unwrap_or(Decimal::ZERO),
                    None => Decimal::ZERO,
                }
            };
            let discount = match v.discount_value_type.as_str() {
                "fixed" => listing.discount_value.min(ship),
                "percentage" => {
                    let after = saleor_rustify_core::discount::apply_percentage(
                        ship,
                        listing.discount_value,
                        &listing.currency,
                    );
                    (ship - after).max(Decimal::ZERO)
                }
                _ => Decimal::ZERO,
            };
            let mut co_am: checkout_checkout::ActiveModel = co.into();
            co_am.voucher_code = Set(Some(code_row.code.clone()));
            co_am.update(db).await?;
            // Strictly one voucher per checkout & voucher precedes order promotions.
            clear_voucher_discounts(db, checkout_token).await?;
            clear_order_promotions_for_voucher(db, checkout_token).await?;
            discount_checkoutdiscount::ActiveModel {
                id: Set(Uuid::new_v4()),
                created_at: Set(Utc::now().into()),
                r#type: Set("voucher".to_string()),
                value_type: Set(v.discount_value_type.clone()),
                value: Set(listing.discount_value),
                amount_value: Set(discount),
                currency: Set(listing.currency.clone()),
                voucher_code: Set(Some(code_row.code.clone())),
                checkout_id: Set(Some(checkout_token)),
                voucher_id: Set(Some(v.id)),
                ..Default::default()
            }
            .insert(db)
            .await?;
            Ok(VoucherApplication {
                voucher_id: v.id,
                code: code_row.code.clone(),
                voucher_type: v.r#type,
                value_type: v.discount_value_type,
                value: listing.discount_value,
                currency: listing.currency,
                amount: discount,
            })
        }
        "entire_order" => {
            if v.apply_once_per_order {
                use crate::entities::{checkout_checkoutline, discount_checkoutlinediscount};
                // Saleor `entire_order` + `apply_once_per_order`: discount ONLY
                // one unit of the cheapest non-gift line on the checkout.
                let co_lines = checkout_checkoutline::Entity::find()
                    .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
                    .all(db)
                    .await?;
                let vids: Vec<i32> = co_lines.iter().map(|l| l.variant_id).collect();
                let pricing = crate::catalog::checkout_pricing(db, channel_slug, &vids).await?;
                let mut cheapest: Option<(checkout_checkoutline::Model, Decimal)> = None;
                for line in co_lines {
                    if line.is_gift {
                        continue;
                    }
                    let vid = line.variant_id;
                    let unit = line
                        .price_override
                        .or_else(|| pricing.get(&vid).map(|(m, _)| m.amount))
                        .unwrap_or(Decimal::ZERO);
                    if unit <= Decimal::ZERO {
                        continue;
                    }
                    if cheapest.as_ref().map(|(_, best)| unit < *best).unwrap_or(true) {
                        cheapest = Some((line, unit));
                    }
                }
                let Some((line, unit)) = cheapest else {
                    return Err(not_applicable("NO_ELIGIBLE_PRODUCTS"));
                };
                let discounted = match v.discount_value_type.as_str() {
                    "fixed" => saleor_rustify_core::discount::apply_fixed(unit, listing.discount_value),
                    "percentage" => saleor_rustify_core::discount::apply_percentage(
                        unit,
                        listing.discount_value,
                        &listing.currency,
                    ),
                    other => {
                        return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(format!(
                            "unknown discount value type {other}"
                        ))))
                    }
                };
                let amount = (unit - discounted).max(Decimal::ZERO);
                let mut co_am: checkout_checkout::ActiveModel = co.into();
                co_am.voucher_code = Set(Some(code_row.code.clone()));
                co_am.update(db).await?;
                clear_voucher_discounts(db, checkout_token).await?;
                clear_order_promotions_for_voucher(db, checkout_token).await?;
                if amount > Decimal::ZERO {
                    discount_checkoutlinediscount::ActiveModel {
                        id: Set(Uuid::new_v4()),
                        created_at: Set(Utc::now().into()),
                        r#type: Set("voucher".to_string()),
                        value_type: Set(v.discount_value_type.clone()),
                        value: Set(listing.discount_value),
                        amount_value: Set(amount),
                        currency: Set(listing.currency.clone()),
                        line_id: Set(Some(line.id)),
                        voucher_id: Set(Some(v.id)),
                        voucher_code: Set(Some(code_row.code.clone())),
                        unique_type: Set(Some("voucher".to_string())),
                        ..Default::default()
                    }
                    .insert(db)
                    .await?;
                }
                return Ok(VoucherApplication {
                    voucher_id: v.id,
                    code: code_row.code.clone(),
                    voucher_type: v.r#type,
                    value_type: v.discount_value_type,
                    value: listing.discount_value,
                    currency: listing.currency,
                    amount,
                });
            }
            // Entire-order voucher applies to subtotal (excluding shipping and gifts),
            // never total_gross_amount (which may include shipping or a prior voucher).
            let base: Decimal = subtotal;
            let discounted = match v.discount_value_type.as_str() {
                "fixed" => saleor_rustify_core::discount::apply_fixed(base, listing.discount_value),
                "percentage" => saleor_rustify_core::discount::apply_percentage(
                    base,
                    listing.discount_value,
                    &listing.currency,
                ),
                other => {
                    return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(format!(
                        "unknown discount value type {other}"
                    ))))
                }
            };
            let amount = (base - discounted).max(Decimal::ZERO);
            let mut co_am: checkout_checkout::ActiveModel = co.into();
            co_am.voucher_code = Set(Some(code_row.code.clone()));
            co_am.update(db).await?;
            // Strictly one voucher per checkout & voucher precedes order promotions.
            clear_voucher_discounts(db, checkout_token).await?;
            clear_order_promotions_for_voucher(db, checkout_token).await?;
            discount_checkoutdiscount::ActiveModel {
                id: Set(Uuid::new_v4()),
                created_at: Set(Utc::now().into()),
                r#type: Set("voucher".to_string()),
                value_type: Set(v.discount_value_type.clone()),
                value: Set(listing.discount_value),
                amount_value: Set(amount),
                currency: Set(listing.currency.clone()),
                voucher_code: Set(Some(code_row.code.clone())),
                checkout_id: Set(Some(checkout_token)),
                voucher_id: Set(Some(v.id)),
                ..Default::default()
            }
            .insert(db)
            .await?;
            Ok(VoucherApplication {
                voucher_id: v.id,
                code: code_row.code.clone(),
                voucher_type: v.r#type,
                value_type: v.discount_value_type,
                value: listing.discount_value,
                currency: listing.currency,
                amount,
            })
        }
        "specific_product" => {
            // Per-line discounts on matching variants (Django: line discounts
            // with voucher FK). Scope spans variants, products, collections,
            // and categories (including descendant categories via MPTT).
            use crate::entities::{
                checkout_checkoutline, discount_voucher_categories, discount_voucher_collections,
                discount_voucher_products, discount_voucher_variants, product_category,
                product_collectionproduct, product_product, product_productvariant,
                product_productvariantchannellisting,
            };
            let lines = checkout_checkoutline::Entity::find()
                .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
                .all(db)
                .await?;
            let var_ids: Vec<i32> = discount_voucher_variants::Entity::find()
                .select_only()
                .column(discount_voucher_variants::Column::ProductvariantId)
                .filter(discount_voucher_variants::Column::VoucherId.eq(v.id))
                .into_tuple::<i32>()
                .all(db)
                .await?;
            let prod_ids: Vec<i32> = discount_voucher_products::Entity::find()
                .select_only()
                .column(discount_voucher_products::Column::ProductId)
                .filter(discount_voucher_products::Column::VoucherId.eq(v.id))
                .into_tuple::<i32>()
                .all(db)
                .await?;
            let col_ids: Vec<i32> = discount_voucher_collections::Entity::find()
                .select_only()
                .column(discount_voucher_collections::Column::CollectionId)
                .filter(discount_voucher_collections::Column::VoucherId.eq(v.id))
                .into_tuple::<i32>()
                .all(db)
                .await?;
            let cat_ids: Vec<i32> = discount_voucher_categories::Entity::find()
                .select_only()
                .column(discount_voucher_categories::Column::CategoryId)
                .filter(discount_voucher_categories::Column::VoucherId.eq(v.id))
                .into_tuple::<i32>()
                .all(db)
                .await?;
            let has_scope =
                !var_ids.is_empty() || !prod_ids.is_empty() || !col_ids.is_empty() || !cat_ids.is_empty();
            let cat_bounds: Vec<(i32, i32, i32)> = if cat_ids.is_empty() {
                vec![]
            } else {
                product_category::Entity::find()
                    .select_only()
                    .column(product_category::Column::TreeId)
                    .column(product_category::Column::Lft)
                    .column(product_category::Column::Rght)
                    .filter(product_category::Column::Id.is_in(cat_ids.clone()))
                    .into_tuple::<(i32, i32, i32)>()
                    .all(db)
                    .await?
            };
            let line_ids_for_promo: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
            let mut line_promo_map: std::collections::HashMap<Uuid, Decimal> =
                std::collections::HashMap::new();
            if !line_ids_for_promo.is_empty() {
                let promo_rows = discount_checkoutlinediscount::Entity::find()
                    .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids_for_promo))
                    .filter(
                        discount_checkoutlinediscount::Column::Type
                            .eq("promotion")
                            .or(discount_checkoutlinediscount::Column::UniqueType.eq("promotion")),
                    )
                    .all(db)
                    .await?;
                for r in promo_rows {
                    if let Some(lid) = r.line_id {
                        *line_promo_map.entry(lid).or_insert(Decimal::ZERO) += r.amount_value;
                    }
                }
            }
            let mut eligible: Vec<(&checkout_checkoutline::Model, Decimal, Decimal)> = Vec::new();
            for line in &lines {
                if line.is_gift || line.quantity <= 0 {
                    continue;
                }
                let mut is_match = var_ids.contains(&line.variant_id);
                let prod_opt: Option<(i32, Option<i32>)> = if !is_match && has_scope {
                    if let Some(pid) = product_productvariant::Entity::find_by_id(line.variant_id)
                        .select_only()
                        .column(product_productvariant::Column::ProductId)
                        .into_tuple::<i32>()
                        .one(db)
                        .await?
                    {
                        let cid: Option<i32> = product_product::Entity::find_by_id(pid)
                            .select_only()
                            .column(product_product::Column::CategoryId)
                            .into_tuple::<Option<i32>>()
                            .one(db)
                            .await?
                            .flatten();
                        Some((pid, cid))
                    } else {
                        None
                    }
                } else {
                    None
                };
                if !is_match {
                    if let Some((pid, cid)) = prod_opt {
                        if prod_ids.contains(&pid) {
                            is_match = true;
                        }
                        if !is_match && !col_ids.is_empty() {
                            is_match = product_collectionproduct::Entity::find()
                                .filter(product_collectionproduct::Column::ProductId.eq(pid))
                                .filter(product_collectionproduct::Column::CollectionId.is_in(col_ids.clone()))
                                .one(db)
                                .await?
                                .is_some();
                        }
                        if !is_match && !cat_bounds.is_empty() {
                            if let Some(cat_id) = cid {
                                if cat_ids.contains(&cat_id) {
                                    is_match = true;
                                } else if let Some((tree, lft, rght)) = product_category::Entity::find_by_id(cat_id)
                                    .select_only()
                                    .column(product_category::Column::TreeId)
                                    .column(product_category::Column::Lft)
                                    .column(product_category::Column::Rght)
                                    .into_tuple::<(i32, i32, i32)>()
                                    .one(db)
                                    .await?
                                {
                                    is_match = cat_bounds
                                        .iter()
                                        .any(|(t, l, r)| *t == tree && lft >= *l && rght <= *r);
                                }
                            }
                        }
                    }
                }
                if !is_match {
                    continue;
                }
                // Voucher stacks on top of price_override or catalogue discounted price.
                let unit = if let Some(ov) = line.price_override {
                    ov
                } else {
                    let listing_disc = product_productvariantchannellisting::Entity::find()
                        .select_only()
                        .column(product_productvariantchannellisting::Column::DiscountedPriceAmount)
                        .filter(product_productvariantchannellisting::Column::VariantId.eq(line.variant_id))
                        .filter(product_productvariantchannellisting::Column::ChannelId.eq(ch_id))
                        .into_tuple::<Option<Decimal>>()
                        .one(db)
                        .await?
                        .flatten();
                    match listing_disc {
                        Some(dp) if dp > Decimal::ZERO && dp < line.undiscounted_unit_price_amount => dp,
                        _ => {
                            let promo_amt = line_promo_map.get(&line.id).copied().unwrap_or(Decimal::ZERO);
                            if promo_amt > Decimal::ZERO && line.quantity > 0 {
                                let per_unit = promo_amt / Decimal::from(line.quantity);
                                (line.undiscounted_unit_price_amount - per_unit).max(Decimal::ZERO)
                            } else {
                                line.undiscounted_unit_price_amount
                            }
                        }
                    }
                };
                let discounted = match v.discount_value_type.as_str() {
                    "fixed" => {
                        saleor_rustify_core::discount::apply_fixed(unit, listing.discount_value)
                    }
                    "percentage" => saleor_rustify_core::discount::apply_percentage(
                        unit,
                        listing.discount_value,
                        &listing.currency,
                    ),
                    _ => unit,
                };
                let unit_disc = (unit - discounted).max(Decimal::ZERO);
                if unit_disc > Decimal::ZERO {
                    eligible.push((line, unit, unit_disc));
                }
            }
            if v.apply_once_per_order && eligible.len() > 1 {
                if let Some((best_idx, _)) = eligible
                    .iter()
                    .enumerate()
                    .min_by_key(|(_, (_, unit, _))| *unit)
                {
                    let chosen = eligible.swap_remove(best_idx);
                    eligible.clear();
                    eligible.push(chosen);
                }
            }
            if eligible.is_empty() {
                return Err(not_applicable("NO_ELIGIBLE_PRODUCTS"));
            }
            clear_voucher_discounts(db, checkout_token).await?;
            clear_order_promotions_for_voucher(db, checkout_token).await?;
            let mut total = Decimal::ZERO;
            let mut matched = 0;
            for (line, _, unit_disc) in eligible {
                let qty_mult = if v.apply_once_per_order {
                    Decimal::ONE
                } else {
                    Decimal::from(line.quantity)
                };
                let amount = unit_disc * qty_mult;
                if amount > Decimal::ZERO {
                    matched += 1;
                    total += amount;
                    discount_checkoutlinediscount::ActiveModel {
                        id: Set(Uuid::new_v4()),
                        created_at: Set(Utc::now().into()),
                        r#type: Set("voucher".to_string()),
                        value_type: Set(v.discount_value_type.clone()),
                        value: Set(listing.discount_value),
                        amount_value: Set(amount),
                        currency: Set(listing.currency.clone()),
                        line_id: Set(Some(line.id)),
                        voucher_id: Set(Some(v.id)),
                        voucher_code: Set(Some(code_row.code.clone())),
                        unique_type: Set(Some("voucher".to_string())),
                        ..Default::default()
                    }
                    .insert(db)
                    .await?;
                }
            }
            if matched == 0 {
                return Err(not_applicable("NO_ELIGIBLE_PRODUCTS"));
            }
            let mut co_am: checkout_checkout::ActiveModel = co.into();
            co_am.voucher_code = Set(Some(code_row.code.clone()));
            co_am.update(db).await?;
            Ok(VoucherApplication {
                voucher_id: v.id,
                code: code_row.code.clone(),
                voucher_type: v.r#type,
                value_type: v.discount_value_type,
                value: listing.discount_value,
                currency: listing.currency,
                amount: total,
            })
        }
        other => Err(DbError::SeaOrm(sea_orm::DbErr::Custom(format!(
            "unknown voucher type {other}"
        )))),
    }
}

/// Checkout-level voucher total (entire_order discounts).
pub async fn checkout_voucher_total(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<Decimal> {
    // Voucher discounts are not stored as CheckoutDiscount rows; checkout.discount_amount
    // holds order promotion + order voucher + specific_product line vouchers.
    // Subtract both order_promo and line_vouchers so callers never double-count line vouchers.
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token).one(db).await? else {
        return Ok(Decimal::ZERO);
    };
    if co.voucher_code.as_deref().map(str::trim).unwrap_or("").is_empty() {
        return Ok(Decimal::ZERO);
    }
    let order_promo = crate::order_promotions::order_promotion_total(db, checkout_token).await?;
    let line_vouchers = lines_voucher_total(db, checkout_token).await?;
    Ok((co.discount_amount - order_promo - line_vouchers).max(Decimal::ZERO))
}

/// Shipping-leg voucher total: only rows whose voucher is
/// type = `shipping`. Subtracted from the method price in `refresh_totals`.
pub async fn shipping_voucher_total(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<Decimal> {
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token).one(db).await? else {
        return Ok(Decimal::ZERO);
    };
    let Some(code) = co.voucher_code.as_deref().map(str::trim).filter(|s| !s.is_empty()) else {
        return Ok(Decimal::ZERO);
    };
    let Some(code_row) = find_voucher_code(db, code).await? else {
        return Ok(Decimal::ZERO);
    };
    let Some(v) = discount_voucher::Entity::find_by_id(code_row.voucher_id).one(db).await? else {
        return Ok(Decimal::ZERO);
    };
    if v.r#type != "shipping" {
        return Ok(Decimal::ZERO);
    }
    let Some(listing) = discount_voucherchannellisting::Entity::find()
        .filter(discount_voucherchannellisting::Column::VoucherId.eq(v.id))
        .filter(discount_voucherchannellisting::Column::ChannelId.eq(co.channel_id))
        .one(db)
        .await?
    else {
        return Ok(Decimal::ZERO);
    };
    let shipping = co.undiscounted_base_shipping_price_amount;
    let discount = match v.discount_value_type.as_str() {
        "fixed" => listing.discount_value.min(shipping),
        "percentage" => {
            let after = saleor_rustify_core::discount::apply_percentage(
                shipping,
                listing.discount_value,
                &listing.currency,
            );
            (shipping - after).max(Decimal::ZERO)
        }
        _ => Decimal::ZERO,
    };
    Ok(discount)
}

pub(crate) async fn voucher_rows_by_kind(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    shipping: bool,
) -> Result<Vec<crate::entities::discount_checkoutdiscount::Model>> {
    use crate::entities::{discount_checkoutdiscount, discount_voucher};
    let rows = discount_checkoutdiscount::Entity::find()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq("voucher"))
        .all(db)
        .await?;
    if rows.is_empty() {
        return Ok(rows);
    }
    let vids: Vec<i32> = rows.iter().filter_map(|r| r.voucher_id).collect();
    let ship_ids: std::collections::HashSet<i32> = if vids.is_empty() {
        Default::default()
    } else {
        discount_voucher::Entity::find()
            .select_only()
            .column(discount_voucher::Column::Id)
            .filter(discount_voucher::Column::Id.is_in(vids))
            .filter(discount_voucher::Column::Type.eq("shipping"))
            .into_tuple::<i32>()
            .all(db)
            .await?
            .into_iter()
            .collect()
    };
    Ok(rows
        .into_iter()
        .filter(|r| {
            let is_ship = r.voucher_id.map(|v| ship_ids.contains(&v)).unwrap_or(false);
            is_ship == shipping
        })
        .collect())
}

/// Line-level voucher total (specific_product discounts).
pub async fn lines_voucher_total(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<Decimal> {
    use crate::entities::checkout_checkoutline;
    let line_ids: Vec<Uuid> = checkout_checkoutline::Entity::find()
        .select_only()
        .column(checkout_checkoutline::Column::Id)
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .into_tuple::<Uuid>()
        .all(db)
        .await?;
    if line_ids.is_empty() {
        return Ok(Decimal::ZERO);
    }
    let rows = discount_checkoutlinediscount::Entity::find()
        .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids))
        .filter(discount_checkoutlinediscount::Column::UniqueType.eq("voucher"))
        .all(db)
        .await?;
    Ok(rows.iter().map(|r| r.amount_value).sum())
}

/// Increase voucher + code usage, mirroring
/// `increase_voucher_usage`/`increase_voucher_code_usage_value` with atomic
/// increments (Django uses F() — same here, no lost updates).
pub async fn increase_usage(
    db: &impl sea_orm::ConnectionTrait,
    code: &str,
    customer_email: Option<&str>,
) -> Result<()> {
    let clean_code = code.trim();
    let Some(code_row) = find_voucher_code(db, clean_code).await? else {
        return Ok(());
    };
    // Lock parent voucher + code row for the remainder of the transaction so
    // concurrent completions cannot bypass usage_limit, single_use, or
    // apply_once_per_customer across multiple codes of the same voucher.
    let _ = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id FROM discount_voucher WHERE id = $1 FOR UPDATE",
            vec![code_row.voucher_id.into()],
        ))
        .await?;
    let locked_code = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT used, is_active FROM discount_vouchercode WHERE id = $1 FOR UPDATE",
            vec![code_row.id.into()],
        ))
        .await?;
    let (cur_used, cur_active) = match locked_code {
        Some(r) => (
            r.try_get::<i32>("", "used").unwrap_or(code_row.used),
            r.try_get::<bool>("", "is_active").unwrap_or(code_row.is_active),
        ),
        None => return Ok(()),
    };

    let v = discount_voucher::Entity::find_by_id(code_row.voucher_id)
        .one(db)
        .await?;

    if let Some(ref voucher) = v {
        if voucher.apply_once_per_customer {
            if let Some(email) = customer_email.map(str::trim).filter(|e| !e.is_empty()) {
                use crate::entities::discount_vouchercustomer;
                let all_code_ids: Vec<Uuid> = discount_vouchercode::Entity::find()
                    .select_only()
                    .column(discount_vouchercode::Column::Id)
                    .filter(discount_vouchercode::Column::VoucherId.eq(voucher.id))
                    .into_tuple::<Uuid>()
                    .all(db)
                    .await?;
                if !all_code_ids.is_empty() {
                    let exists = discount_vouchercustomer::Entity::find()
                        .filter(discount_vouchercustomer::Column::VoucherCodeId.is_in(all_code_ids))
                        .filter(discount_vouchercustomer::Column::CustomerEmail.eq(email))
                        .one(db)
                        .await?
                        .is_some();
                    if exists {
                        return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(
                            "VOUCHER_ALREADY_USED: You have already used this voucher".into(),
                        )));
                    }
                }
            }
        }
        if voucher.single_use && (!cur_active || cur_used >= 1) {
            return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(
                "voucher usage limit reached".into(),
            )));
        }
        if let Some(limit) = voucher.usage_limit {
            let total_used_row = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT COALESCE(SUM(used), 0)::bigint AS total_used FROM discount_vouchercode WHERE voucher_id = $1",
                    vec![voucher.id.into()],
                ))
                .await?;
            let total_used = total_used_row
                .and_then(|r| r.try_get::<i64>("", "total_used").ok())
                .unwrap_or(cur_used as i64);
            if total_used >= limit as i64 {
                return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(
                    "voucher usage limit reached".into(),
                )));
            }
        }
        if voucher.single_use {
            let res = db
                .execute(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "UPDATE discount_vouchercode SET used = used + 1, is_active = FALSE WHERE id = $1 AND is_active = TRUE AND used = 0",
                    vec![code_row.id.into()],
                ))
                .await?;
            if res.rows_affected() == 0 {
                return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(
                    "voucher usage limit reached".into(),
                )));
            }
        } else {
            increment_code_used(db, &code_row.code).await?;
        }
    } else {
        increment_code_used(db, &code_row.code).await?;
    }

    if let Some(email) = customer_email.map(str::trim).filter(|e| !e.is_empty()) {
        use crate::entities::discount_vouchercustomer;
        let exists = discount_vouchercustomer::Entity::find()
            .filter(discount_vouchercustomer::Column::VoucherCodeId.eq(code_row.id))
            .filter(discount_vouchercustomer::Column::CustomerEmail.eq(email))
            .one(db)
            .await?
            .is_some();
        if !exists {
            discount_vouchercustomer::ActiveModel {
                customer_email: Set(email.to_string()),
                voucher_code_id: Set(code_row.id),
                ..Default::default()
            }
            .insert(db)
            .await?;
        }
    }
    Ok(())
}

async fn increment_code_used(db: &impl sea_orm::ConnectionTrait, code: &str) -> Result<()> {
    db.execute(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE discount_vouchercode SET used = used + 1 WHERE code = $1",
        vec![code.into()],
    ))
    .await?;
    Ok(())
}

/// Delete all checkout-level and line-level voucher discount rows for a checkout.
pub async fn clear_voucher_discounts(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    use crate::entities::checkout_checkoutline;
    discount_checkoutdiscount::Entity::delete_many()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq("voucher"))
        .exec(db)
        .await?;

    let line_ids: Vec<Uuid> = checkout_checkoutline::Entity::find()
        .select_only()
        .column(checkout_checkoutline::Column::Id)
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .into_tuple::<Uuid>()
        .all(db)
        .await?;
    if !line_ids.is_empty() {
        discount_checkoutlinediscount::Entity::delete_many()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids))
            .filter(
                discount_checkoutlinediscount::Column::Type
                    .eq("voucher")
                    .or(discount_checkoutlinediscount::Column::UniqueType.eq("voucher")),
            )
            .exec(db)
            .await?;
    }
    Ok(())
}

async fn recalc_specific_product_voucher_lines(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    v: &discount_voucher::Model,
    code: &str,
    listing: &discount_voucherchannellisting::Model,
) -> Result<(usize, Decimal)> {
    use crate::entities::{
        checkout_checkoutline, discount_voucher_categories, discount_voucher_collections,
        discount_voucher_products, discount_voucher_variants, product_category,
        product_collectionproduct, product_product, product_productvariant,
        product_productvariantchannellisting,
    };
    let lines = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .all(db)
        .await?;
    let line_ids: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
    let mut line_promo_map: std::collections::HashMap<Uuid, Decimal> =
        std::collections::HashMap::new();
    if !line_ids.is_empty() {
        discount_checkoutlinediscount::Entity::delete_many()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids.clone()))
            .filter(
                discount_checkoutlinediscount::Column::Type
                    .eq("voucher")
                    .or(discount_checkoutlinediscount::Column::UniqueType.eq("voucher")),
            )
            .exec(db)
            .await?;
        let rows = discount_checkoutlinediscount::Entity::find()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids))
            .all(db)
            .await?;
        for r in rows {
            if r.r#type == "promotion" || r.unique_type.as_deref() == Some("promotion") {
                if let Some(lid) = r.line_id {
                    *line_promo_map.entry(lid).or_insert(Decimal::ZERO) += r.amount_value;
                }
            }
        }
    }
    let var_ids: Vec<i32> = discount_voucher_variants::Entity::find()
        .select_only()
        .column(discount_voucher_variants::Column::ProductvariantId)
        .filter(discount_voucher_variants::Column::VoucherId.eq(v.id))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    let prod_ids: Vec<i32> = discount_voucher_products::Entity::find()
        .select_only()
        .column(discount_voucher_products::Column::ProductId)
        .filter(discount_voucher_products::Column::VoucherId.eq(v.id))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    let col_ids: Vec<i32> = discount_voucher_collections::Entity::find()
        .select_only()
        .column(discount_voucher_collections::Column::CollectionId)
        .filter(discount_voucher_collections::Column::VoucherId.eq(v.id))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    let cat_ids: Vec<i32> = discount_voucher_categories::Entity::find()
        .select_only()
        .column(discount_voucher_categories::Column::CategoryId)
        .filter(discount_voucher_categories::Column::VoucherId.eq(v.id))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    let has_scope =
        !var_ids.is_empty() || !prod_ids.is_empty() || !col_ids.is_empty() || !cat_ids.is_empty();
    let cat_bounds: Vec<(i32, i32, i32)> = if cat_ids.is_empty() {
        vec![]
    } else {
        product_category::Entity::find()
            .select_only()
            .column(product_category::Column::TreeId)
            .column(product_category::Column::Lft)
            .column(product_category::Column::Rght)
            .filter(product_category::Column::Id.is_in(cat_ids.clone()))
            .into_tuple::<(i32, i32, i32)>()
            .all(db)
            .await?
    };

    let mut eligible: Vec<(&checkout_checkoutline::Model, Decimal, Decimal)> = Vec::new();
    for line in &lines {
        if line.is_gift || line.quantity <= 0 {
            continue;
        }
        let mut is_match = var_ids.contains(&line.variant_id);
        if !is_match && has_scope {
            if let Some(pid) = product_productvariant::Entity::find_by_id(line.variant_id)
                .select_only()
                .column(product_productvariant::Column::ProductId)
                .into_tuple::<i32>()
                .one(db)
                .await?
            {
                if prod_ids.contains(&pid) {
                    is_match = true;
                }
                if !is_match && !col_ids.is_empty() {
                    is_match = product_collectionproduct::Entity::find()
                        .filter(product_collectionproduct::Column::ProductId.eq(pid))
                        .filter(product_collectionproduct::Column::CollectionId.is_in(col_ids.clone()))
                        .one(db)
                        .await?
                        .is_some();
                }
                if !is_match && !cat_bounds.is_empty() {
                    if let Some(cat_id) = product_product::Entity::find_by_id(pid)
                        .select_only()
                        .column(product_product::Column::CategoryId)
                        .into_tuple::<Option<i32>>()
                        .one(db)
                        .await?
                        .flatten()
                    {
                        if cat_ids.contains(&cat_id) {
                            is_match = true;
                        } else if let Some((tree, lft, rght)) = product_category::Entity::find_by_id(cat_id)
                            .select_only()
                            .column(product_category::Column::TreeId)
                            .column(product_category::Column::Lft)
                            .column(product_category::Column::Rght)
                            .into_tuple::<(i32, i32, i32)>()
                            .one(db)
                            .await?
                        {
                            is_match = cat_bounds
                                .iter()
                                .any(|(t, l, r)| *t == tree && lft >= *l && rght <= *r);
                        }
                    }
                }
            }
        }
        if !is_match {
            continue;
        }
        let unit = if let Some(ov) = line.price_override {
            ov
        } else {
            let listing_disc = product_productvariantchannellisting::Entity::find()
                .select_only()
                .column(product_productvariantchannellisting::Column::DiscountedPriceAmount)
                .filter(product_productvariantchannellisting::Column::VariantId.eq(line.variant_id))
                .filter(product_productvariantchannellisting::Column::ChannelId.eq(listing.channel_id))
                .into_tuple::<Option<Decimal>>()
                .one(db)
                .await?
                .flatten();
            match listing_disc {
                Some(dp) if dp > Decimal::ZERO && dp < line.undiscounted_unit_price_amount => dp,
                _ => {
                    let promo_amt = line_promo_map.get(&line.id).copied().unwrap_or(Decimal::ZERO);
                    if promo_amt > Decimal::ZERO && line.quantity > 0 {
                        let per_unit = promo_amt / Decimal::from(line.quantity);
                        (line.undiscounted_unit_price_amount - per_unit).max(Decimal::ZERO)
                    } else {
                        line.undiscounted_unit_price_amount
                    }
                }
            }
        };
        let discounted = match v.discount_value_type.as_str() {
            "fixed" => saleor_rustify_core::discount::apply_fixed(unit, listing.discount_value),
            "percentage" => saleor_rustify_core::discount::apply_percentage(
                unit,
                listing.discount_value,
                &listing.currency,
            ),
            _ => unit,
        };
        let unit_disc = (unit - discounted).max(Decimal::ZERO);
        if unit_disc > Decimal::ZERO {
            eligible.push((line, unit, unit_disc));
        }
    }
    if v.apply_once_per_order && eligible.len() > 1 {
        if let Some((best_idx, _)) = eligible
            .iter()
            .enumerate()
            .min_by_key(|(_, (_, unit, _))| *unit)
        {
            let chosen = eligible.swap_remove(best_idx);
            eligible.clear();
            eligible.push(chosen);
        }
    }
    let mut total = Decimal::ZERO;
    let mut matched = 0usize;
    for (line, _, unit_disc) in eligible {
        let qty_mult = if v.apply_once_per_order {
            Decimal::ONE
        } else {
            Decimal::from(line.quantity)
        };
        let amount = unit_disc * qty_mult;
        if amount > Decimal::ZERO {
            matched += 1;
            total += amount;
            discount_checkoutlinediscount::ActiveModel {
                id: Set(Uuid::new_v4()),
                created_at: Set(Utc::now().into()),
                r#type: Set("voucher".to_string()),
                value_type: Set(v.discount_value_type.clone()),
                value: Set(listing.discount_value),
                amount_value: Set(amount),
                currency: Set(listing.currency.clone()),
                line_id: Set(Some(line.id)),
                voucher_id: Set(Some(v.id)),
                voucher_code: Set(Some(code.to_string())),
                unique_type: Set(Some("voucher".to_string())),
                ..Default::default()
            }
            .insert(db)
            .await?;
        }
    }
    Ok((matched, total))
}

/// Synchronize active voucher discounts against current checkout lines and voucher_code.
pub async fn sync_checkout_voucher_discounts(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token).one(db).await? else {
        return Ok(());
    };
    if co.voucher_code.as_deref().map(str::trim).unwrap_or("").is_empty() {
        clear_voucher_discounts(db, checkout_token).await?;
        return Ok(());
    }
    let lines = crate::entities::checkout_checkoutline::Entity::find()
        .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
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
    let promo = checkout_promotion_total(db, checkout_token).await?;
    let subtotal = (lines_sum - promo).max(Decimal::ZERO);
    let shipping = if let Some(did) = co.assigned_delivery_id {
        crate::entities::checkout_checkoutdelivery::Entity::find_by_id(did)
            .one(db)
            .await?
            .map(|d| d.price_amount)
            .unwrap_or(Decimal::ZERO)
    } else {
        match co.shipping_method_id {
            Some(mid) => crate::checkout_store::shipping_method_price(db, mid, co.channel_id)
                .await?
                .unwrap_or(Decimal::ZERO),
            None => Decimal::ZERO,
        }
    };
    revalidate_and_refresh_voucher(db, checkout_token, subtotal, shipping).await?;
    Ok(())
}

/// Dynamically re-validates and re-calculates active voucher discount when cart lines change.
/// If minimum spend is no longer met, or voucher expired, drops the voucher cleanly.
/// If percentage discount, recalculates amount against current subtotal.
pub async fn revalidate_and_refresh_voucher(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
    subtotal: Decimal,
    shipping_price: Decimal,
) -> Result<(Decimal, Decimal)> {
    // Saleor stores voucher discounts on checkout totals / line discounts,
    // never as CheckoutDiscount rows (those are order promotions only).
    discount_checkoutdiscount::Entity::delete_many()
        .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
        .filter(discount_checkoutdiscount::Column::Type.eq("voucher"))
        .exec(db)
        .await?;
    let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token).one(db).await? else {
        return Ok((Decimal::ZERO, Decimal::ZERO));
    };
    let Some(ref code) = co.voucher_code.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_string) else {
        clear_voucher_discounts(db, checkout_token).await?;
        return Ok((Decimal::ZERO, Decimal::ZERO));
    };

    let Some(code_row) = find_voucher_code(db, code).await? else {
        clear_voucher_from_checkout(db, checkout_token).await?;
        return Ok((Decimal::ZERO, Decimal::ZERO));
    };

    if !code_row.is_active {
        clear_voucher_from_checkout(db, checkout_token).await?;
        return Ok((Decimal::ZERO, Decimal::ZERO));
    }

    let Some(v) = discount_voucher::Entity::find_by_id(code_row.voucher_id).one(db).await? else {
        clear_voucher_from_checkout(db, checkout_token).await?;
        return Ok((Decimal::ZERO, Decimal::ZERO));
    };

    let now: sea_orm::prelude::DateTimeWithTimeZone = Utc::now().into();
    if v.start_date > now || v.end_date.map(|e| e < now).unwrap_or(false) {
        clear_voucher_from_checkout(db, checkout_token).await?;
        return Ok((Decimal::ZERO, Decimal::ZERO));
    }

    if !co.is_voucher_usage_increased {
        if v.single_use && code_row.used >= 1 {
            clear_voucher_from_checkout(db, checkout_token).await?;
            return Ok((Decimal::ZERO, Decimal::ZERO));
        }
        if let Some(limit) = v.usage_limit {
            let total_used_row = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT COALESCE(SUM(used), 0)::bigint AS total_used FROM discount_vouchercode WHERE voucher_id = $1",
                    vec![v.id.into()],
                ))
                .await?;
            let total_used = total_used_row
                .and_then(|r| r.try_get::<i64>("", "total_used").ok())
                .unwrap_or(code_row.used as i64);
            if total_used >= limit as i64 {
                clear_voucher_from_checkout(db, checkout_token).await?;
                return Ok((Decimal::ZERO, Decimal::ZERO));
            }
        }
    }

    let Some(listing) = discount_voucherchannellisting::Entity::find()
        .filter(discount_voucherchannellisting::Column::VoucherId.eq(v.id))
        .filter(discount_voucherchannellisting::Column::ChannelId.eq(co.channel_id))
        .one(db)
        .await?
    else {
        clear_voucher_from_checkout(db, checkout_token).await?;
        return Ok((Decimal::ZERO, Decimal::ZERO));
    };

    // Re-check minimum spent requirement against the new subtotal
    if let Some(min_spent) = listing.min_spent_amount {
        if subtotal < min_spent {
            clear_voucher_from_checkout(db, checkout_token).await?;
            return Ok((Decimal::ZERO, Decimal::ZERO));
        }
    }

    // Re-check minimum checkout items quantity requirement against current non-gift lines
    if let Some(min_qty) = v.min_checkout_items_quantity {
        if min_qty > 0 {
            let qty_row = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT COALESCE(SUM(quantity), 0)::bigint AS total_qty FROM checkout_checkoutline WHERE checkout_id = $1 AND is_gift = FALSE",
                    vec![checkout_token.into()],
                ))
                .await?;
            let total_qty = qty_row
                .and_then(|r| r.try_get::<i64>("", "total_qty").ok())
                .unwrap_or(0);
            if total_qty < min_qty as i64 {
                clear_voucher_from_checkout(db, checkout_token).await?;
                return Ok((Decimal::ZERO, Decimal::ZERO));
            }
        }
    }

    // Dynamic re-calculation of discount amount
    match v.r#type.as_str() {
        "entire_order" => {
            if v.apply_once_per_order {
                clear_line_voucher_discounts(db, checkout_token).await?;
                let co_lines = crate::entities::checkout_checkoutline::Entity::find()
                    .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
                    .all(db)
                    .await?;
                let mut cheapest: Option<(crate::entities::checkout_checkoutline::Model, Decimal)> = None;
                for line in co_lines {
                    if line.is_gift || line.quantity <= 0 {
                        continue;
                    }
                    let unit = line.price_override.unwrap_or(line.undiscounted_unit_price_amount);
                    if unit <= Decimal::ZERO {
                        continue;
                    }
                    if cheapest.as_ref().map(|(_, best)| unit < *best).unwrap_or(true) {
                        cheapest = Some((line, unit));
                    }
                }
                let Some((line, unit)) = cheapest else {
                    return Ok((Decimal::ZERO, Decimal::ZERO));
                };
                let discounted = match v.discount_value_type.as_str() {
                    "fixed" => saleor_rustify_core::discount::apply_fixed(unit, listing.discount_value),
                    "percentage" => saleor_rustify_core::discount::apply_percentage(
                        unit,
                        listing.discount_value,
                        &listing.currency,
                    ),
                    _ => unit,
                };
                let amount = (unit - discounted).max(Decimal::ZERO);
                if amount > Decimal::ZERO {
                    crate::entities::discount_checkoutlinediscount::ActiveModel {
                        id: Set(Uuid::new_v4()),
                        created_at: Set(Utc::now().into()),
                        r#type: Set("voucher".to_string()),
                        value_type: Set(v.discount_value_type.clone()),
                        value: Set(listing.discount_value),
                        amount_value: Set(amount),
                        currency: Set(listing.currency.clone()),
                        line_id: Set(Some(line.id)),
                        voucher_id: Set(Some(v.id)),
                        voucher_code: Set(Some(code.clone())),
                        unique_type: Set(Some("voucher".to_string())),
                        ..Default::default()
                    }
                    .insert(db)
                    .await?;
                }
                return Ok((amount, Decimal::ZERO));
            }
            clear_line_voucher_discounts(db, checkout_token).await?;
            let order_promo = crate::order_promotions::order_promotion_total(db, checkout_token).await?;
            let voucher_basis = (subtotal - order_promo).max(Decimal::ZERO);
            let amount = match v.discount_value_type.as_str() {
                "fixed" => listing.discount_value.min(voucher_basis),
                "percentage" => {
                    let after = saleor_rustify_core::discount::apply_percentage(
                        voucher_basis,
                        listing.discount_value,
                        &listing.currency,
                    );
                    (voucher_basis - after).max(Decimal::ZERO)
                }
                _ => Decimal::ZERO,
            };
            let discount_value = if v.discount_value_type == "fixed" {
                amount
            } else {
                listing.discount_value
            };

            let _ = discount_value;
            return Ok((amount, Decimal::ZERO));
        }
        "shipping" => {
            clear_line_voucher_discounts(db, checkout_token).await?;
            let discount = match v.discount_value_type.as_str() {
                "fixed" => listing.discount_value.min(shipping_price),
                "percentage" => {
                    let after = saleor_rustify_core::discount::apply_percentage(
                        shipping_price,
                        listing.discount_value,
                        &listing.currency,
                    );
                    (shipping_price - after).max(Decimal::ZERO)
                }
                _ => Decimal::ZERO,
            };

            return Ok((Decimal::ZERO, discount));
        }
        "specific_product" => {
            discount_checkoutdiscount::Entity::delete_many()
                .filter(discount_checkoutdiscount::Column::CheckoutId.eq(checkout_token))
                .filter(discount_checkoutdiscount::Column::Type.eq("voucher"))
                .filter(discount_checkoutdiscount::Column::VoucherCode.eq(code_row.code.clone()))
                .exec(db)
                .await?;
            let _ = recalc_specific_product_voucher_lines(
                db,
                checkout_token,
                &v,
                &code_row.code,
                &listing,
            )
            .await?;
        }
        _ => {}
    }

    Ok((Decimal::ZERO, Decimal::ZERO))
}

async fn clear_line_voucher_discounts(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    let line_ids: Vec<Uuid> = crate::entities::checkout_checkoutline::Entity::find()
        .select_only()
        .column(crate::entities::checkout_checkoutline::Column::Id)
        .filter(crate::entities::checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .into_tuple::<Uuid>()
        .all(db)
        .await?;
    if !line_ids.is_empty() {
        discount_checkoutlinediscount::Entity::delete_many()
            .filter(discount_checkoutlinediscount::Column::LineId.is_in(line_ids))
            .filter(
                discount_checkoutlinediscount::Column::Type
                    .eq("voucher")
                    .or(discount_checkoutlinediscount::Column::UniqueType.eq("voucher")),
            )
            .exec(db)
            .await?;
    }
    Ok(())
}

async fn clear_voucher_from_checkout(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<()> {
    clear_voucher_discounts(db, checkout_token).await?;

    if let Some(co) = checkout_checkout::Entity::find_by_id(checkout_token).one(db).await? {
        let mut am: checkout_checkout::ActiveModel = co.into();
        am.voucher_code = Set(None);
        am.update(db).await?;
    }
    Ok(())
}
