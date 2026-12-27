//! Voucher lifecycle, catalogue assignments, and code management.

use std::collections::{HashMap, HashSet};

use chrono::Utc;
use rust_decimal::Decimal;
use sea_orm::{
    sea_query::{Expr, LockType},
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect, Set,
    TransactionTrait,
};
use uuid::Uuid;

use super::common::{
    channel_currencies, fail, has_valid_precision, is_percentage_valid, is_unique_violation,
    ChannelListingInput,
};
use crate::{
    entities::{
        checkout_checkout, discount_checkoutdiscount, discount_checkoutlinediscount,
        discount_orderdiscount, discount_orderlinediscount, discount_voucher,
        discount_voucher_categories, discount_voucher_collections, discount_voucher_products,
        discount_voucher_variants, discount_voucherchannellisting, discount_vouchercode,
        discount_vouchercustomer, discount_vouchertranslation, giftcard_giftcard, order_order,
        order_orderline,
    },
    DbError, Result,
};

#[derive(Default, Clone)]
pub struct NewVoucher {
    pub name: Option<String>,
    pub voucher_type: String,
    pub discount_value_type: String,
    pub products: Vec<i32>,
    pub variants: Vec<i32>,
    pub categories: Vec<i32>,
    pub collections: Vec<i32>,
    pub min_items: Option<i32>,
    pub countries: Vec<String>,
    pub apply_once_per_order: bool,
    pub apply_once_per_customer: bool,
    pub only_for_staff: bool,
    pub single_use: bool,
    pub usage_limit: Option<i32>,
    pub start: chrono::DateTime<Utc>,
    pub end: Option<chrono::DateTime<Utc>>,
    pub codes: Vec<String>,
    pub listings: Vec<ChannelListingInput>,
    pub external_reference: Option<String>,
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

async fn catalogue_links(
    txn: &impl ConnectionTrait,
    voucher_id: i32,
    products: &[i32],
    variants: &[i32],
    categories: &[i32],
    collections: &[i32],
) -> Result<()> {
    for p in dedup_i32(products) {
        let exists = discount_voucher_products::Entity::find()
            .filter(discount_voucher_products::Column::VoucherId.eq(voucher_id))
            .filter(discount_voucher_products::Column::ProductId.eq(p))
            .one(txn)
            .await?
            .is_some();
        if !exists {
            discount_voucher_products::ActiveModel {
                voucher_id: Set(voucher_id),
                product_id: Set(p),
                ..Default::default()
            }
            .insert(txn)
            .await
            .map_err(DbError::SeaOrm)?;
        }
    }
    for v in dedup_i32(variants) {
        let exists = discount_voucher_variants::Entity::find()
            .filter(discount_voucher_variants::Column::VoucherId.eq(voucher_id))
            .filter(discount_voucher_variants::Column::ProductvariantId.eq(v))
            .one(txn)
            .await?
            .is_some();
        if !exists {
            discount_voucher_variants::ActiveModel {
                voucher_id: Set(voucher_id),
                productvariant_id: Set(v),
                ..Default::default()
            }
            .insert(txn)
            .await
            .map_err(DbError::SeaOrm)?;
        }
    }
    for c in dedup_i32(categories) {
        let exists = discount_voucher_categories::Entity::find()
            .filter(discount_voucher_categories::Column::VoucherId.eq(voucher_id))
            .filter(discount_voucher_categories::Column::CategoryId.eq(c))
            .one(txn)
            .await?
            .is_some();
        if !exists {
            discount_voucher_categories::ActiveModel {
                voucher_id: Set(voucher_id),
                category_id: Set(c),
                ..Default::default()
            }
            .insert(txn)
            .await
            .map_err(DbError::SeaOrm)?;
        }
    }
    for c in dedup_i32(collections) {
        let exists = discount_voucher_collections::Entity::find()
            .filter(discount_voucher_collections::Column::VoucherId.eq(voucher_id))
            .filter(discount_voucher_collections::Column::CollectionId.eq(c))
            .one(txn)
            .await?
            .is_some();
        if !exists {
            discount_voucher_collections::ActiveModel {
                voucher_id: Set(voucher_id),
                collection_id: Set(c),
                ..Default::default()
            }
            .insert(txn)
            .await
            .map_err(DbError::SeaOrm)?;
        }
    }
    Ok(())
}

async fn code_exists(txn: &impl ConnectionTrait, code: &str) -> Result<bool> {
    let in_voucher = discount_vouchercode::Entity::find()
        .filter(discount_vouchercode::Column::Code.eq(code))
        .one(txn)
        .await?
        .is_some();
    if in_voucher {
        return Ok(true);
    }
    let in_gift_card = giftcard_giftcard::Entity::find()
        .filter(giftcard_giftcard::Column::Code.eq(code))
        .one(txn)
        .await?
        .is_some();
    Ok(in_gift_card)
}

async fn add_codes(
    txn: &impl ConnectionTrait,
    voucher_id: i32,
    codes: &[String],
    _currency: &str,
) -> Result<()> {
    let mut seen = HashSet::new();
    for raw in codes {
        let trimmed = raw.trim();
        let code = if trimmed.is_empty() {
            loop {
                let candidate = Uuid::new_v4().simple().to_string()[..12].to_uppercase();
                if !seen.contains(&candidate) && !code_exists(txn, &candidate).await? {
                    seen.insert(candidate.clone());
                    break candidate;
                }
            }
        } else {
            if !seen.insert(trimmed.to_string()) {
                return Err(fail("Duplicated promo codes provided."));
            }
            if code_exists(txn, trimmed).await? {
                return Err(fail(format!("Promo code already exists: {trimmed}")));
            }
            trimmed.to_string()
        };
        discount_vouchercode::ActiveModel {
            id: Set(Uuid::new_v4()),
            code: Set(code),
            voucher_id: Set(voucher_id),
            is_active: Set(true),
            used: Set(0),
            created_at: Set(Utc::now().into()),
            ..Default::default()
        }
        .insert(txn)
        .await
        .map_err(DbError::SeaOrm)?;
    }
    Ok(())
}

async fn validate_listing_inputs(
    txn: &impl ConnectionTrait,
    discount_value_type: &str,
    add: &[ChannelListingInput],
    remove_channel_ids: &[i32],
    fallback_currency: &str,
) -> Result<HashMap<i32, String>> {
    let mut add_seen = HashSet::with_capacity(add.len());
    for l in add {
        if !add_seen.insert(l.channel_id) {
            return Err(fail("Duplicated channel ID in addChannels."));
        }
    }
    let mut rem_seen = HashSet::with_capacity(remove_channel_ids.len());
    for &ch in remove_channel_ids {
        if !rem_seen.insert(ch) {
            return Err(fail("Duplicated channel ID in removeChannels."));
        }
        if add_seen.contains(&ch) {
            return Err(fail("The same object cannot be in both lists."));
        }
    }
    let ch_ids: Vec<i32> = add.iter().map(|l| l.channel_id).collect();
    let currencies: HashMap<i32, String> = channel_currencies(txn, &ch_ids)
        .await?
        .into_iter()
        .collect();
    for l in add {
        let ch_curr = currencies
            .get(&l.channel_id)
            .map(String::as_str)
            .unwrap_or(fallback_currency);
        if l.discount_value <= Decimal::ZERO {
            return Err(fail("Discount value must be greater than 0."));
        }
        if discount_value_type == "percentage" {
            if !is_percentage_valid(l.discount_value) {
                return Err(fail("Percentage discount value must be between 0 and 100."));
            }
        } else if !has_valid_precision(l.discount_value, ch_curr) {
            return Err(fail(format!(
                "Invalid price precision for currency {ch_curr}."
            )));
        }
        if let Some(ms) = l.min_spent {
            if ms < Decimal::ZERO {
                return Err(fail("Minimum amount spent cannot be negative."));
            }
            if !has_valid_precision(ms, ch_curr) {
                return Err(fail(format!(
                    "Invalid price precision for currency {ch_curr}."
                )));
            }
        }
    }
    Ok(currencies)
}

async fn voucher_is_used(txn: &impl ConnectionTrait, voucher_id: i32) -> Result<bool> {
    let code_rows: Vec<(String, i32)> = discount_vouchercode::Entity::find()
        .select_only()
        .column(discount_vouchercode::Column::Code)
        .column(discount_vouchercode::Column::Used)
        .filter(discount_vouchercode::Column::VoucherId.eq(voucher_id))
        .into_tuple::<(String, i32)>()
        .all(txn)
        .await?;
    if code_rows.iter().any(|(_, used)| *used > 0) {
        return Ok(true);
    }
    let used_in_order_fk = order_order::Entity::find()
        .select_only()
        .column(order_order::Column::Id)
        .filter(order_order::Column::VoucherId.eq(voucher_id))
        .into_tuple::<Uuid>()
        .one(txn)
        .await?
        .is_some();
    if used_in_order_fk {
        return Ok(true);
    }
    let codes: Vec<String> = code_rows.into_iter().map(|(c, _)| c).collect();
    if codes.is_empty() {
        return Ok(false);
    }
    if order_order::Entity::find()
        .select_only()
        .column(order_order::Column::Id)
        .filter(order_order::Column::VoucherCode.is_in(codes.clone()))
        .into_tuple::<Uuid>()
        .one(txn)
        .await?
        .is_some()
    {
        return Ok(true);
    }
    if order_orderline::Entity::find()
        .select_only()
        .column(order_orderline::Column::Id)
        .filter(order_orderline::Column::VoucherCode.is_in(codes.clone()))
        .into_tuple::<Uuid>()
        .one(txn)
        .await?
        .is_some()
    {
        return Ok(true);
    }
    if checkout_checkout::Entity::find()
        .select_only()
        .column(checkout_checkout::Column::Token)
        .filter(checkout_checkout::Column::VoucherCode.is_in(codes))
        .into_tuple::<Uuid>()
        .one(txn)
        .await?
        .is_some()
    {
        return Ok(true);
    }
    Ok(false)
}

/// Create a voucher with catalogue, codes and listings (Django `voucherCreate`).
pub async fn create_voucher(
    db: &sea_orm::DatabaseConnection,
    v: &NewVoucher,
    currency: &str,
) -> Result<i32> {
    if let Some(e) = v.end {
        if e < v.start {
            return Err(fail("end date cannot precede start date"));
        }
    }
    if let Some(limit) = v.usage_limit {
        if limit < 0 {
            return Err(fail("usageLimit cannot be negative."));
        }
    }
    let txn = db.begin().await?;
    if let Some(ref ext) = v.external_reference {
        let dup = discount_voucher::Entity::find()
            .filter(discount_voucher::Column::ExternalReference.eq(ext))
            .one(&txn)
            .await?
            .is_some();
        if dup {
            return Err(fail("Voucher with this External reference already exists."));
        }
    }
    let currencies = validate_listing_inputs(
        &txn,
        &v.discount_value_type,
        &v.listings,
        &[],
        currency,
    )
    .await?;
    let row = discount_voucher::ActiveModel {
        r#type: Set(v.voucher_type.clone()),
        name: Set(v.name.clone()),
        usage_limit: Set(v.usage_limit),
        start_date: Set(v.start.into()),
        end_date: Set(v.end.map(|d| d.into())),
        discount_value_type: Set(v.discount_value_type.clone()),
        apply_once_per_order: Set(v.apply_once_per_order),
        countries: Set(v.countries.join(",")),
        min_checkout_items_quantity: Set(v.min_items),
        apply_once_per_customer: Set(v.apply_once_per_customer),
        only_for_staff: Set(v.only_for_staff),
        single_use: Set(v.single_use),
        external_reference: Set(v.external_reference.clone()),
        ..Default::default()
    }
    .insert(&txn)
    .await
    .map_err(|e| {
        if is_unique_violation(&e) {
            fail("Voucher with this External reference already exists.")
        } else {
            DbError::SeaOrm(e)
        }
    })?;
    catalogue_links(&txn, row.id, &v.products, &v.variants, &v.categories, &v.collections).await?;
    add_codes(&txn, row.id, &v.codes, currency).await?;
    for l in &v.listings {
        let ch_curr = currencies
            .get(&l.channel_id)
            .cloned()
            .unwrap_or_else(|| currency.to_string());
        discount_voucherchannellisting::ActiveModel {
            discount_value: Set(l.discount_value),
            currency: Set(ch_curr),
            min_spent_amount: Set(l.min_spent),
            channel_id: Set(l.channel_id),
            voucher_id: Set(row.id),
            ..Default::default()
        }
        .insert(&txn)
        .await
        .map_err(DbError::SeaOrm)?;
    }
    txn.commit().await?;
    Ok(row.id)
}

#[derive(Default)]
pub struct UpdateVoucher {
    pub name: Option<Option<String>>,
    pub discount_value_type: Option<String>,
    pub usage_limit: Option<Option<i32>>,
    pub start: Option<chrono::DateTime<Utc>>,
    pub end: Option<Option<chrono::DateTime<Utc>>>,
    pub min_items: Option<Option<i32>>,
    pub countries: Option<Vec<String>>,
    pub apply_once_per_order: Option<bool>,
    pub apply_once_per_customer: Option<bool>,
    pub only_for_staff: Option<bool>,
    pub single_use: Option<bool>,
    pub add_codes: Vec<String>,
    pub external_reference: Option<Option<String>>,
}

/// Update voucher header + append codes (Django `voucherUpdate`; catalogue
/// edits ride the catalogues mutations, listings ride channel-listing).
pub async fn update_voucher(
    db: &sea_orm::DatabaseConnection,
    id: i32,
    upd: &UpdateVoucher,
    currency: &str,
) -> Result<()> {
    let txn = db.begin().await?;
    let v = discount_voucher::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("voucher {id} not found")))?;
    let eff_start: chrono::DateTime<Utc> = upd.start.unwrap_or_else(|| v.start_date.with_timezone(&Utc));
    let eff_end: Option<chrono::DateTime<Utc>> = match upd.end {
        Some(e) => e,
        None => v.end_date.map(|d| d.with_timezone(&Utc)),
    };
    if let Some(e) = eff_end {
        if e < eff_start {
            return Err(fail("end date cannot precede start date"));
        }
    }
    if let Some(Some(limit)) = upd.usage_limit {
        if limit < 0 {
            return Err(fail("usageLimit cannot be negative."));
        }
    }
    let single_use_changed = upd.single_use.is_some_and(|x| x != v.single_use);
    let usage_limit_changed = upd.usage_limit.is_some_and(|x| x != v.usage_limit);
    if (single_use_changed || usage_limit_changed) && voucher_is_used(&txn, id).await? {
        if single_use_changed {
            return Err(fail(
                "Cannot change the 'singleUse' value for a voucher that has already been used.",
            ));
        }
        return Err(fail(
            "Cannot change the 'usageLimit' value for a voucher that has already been used.",
        ));
    }
    if let Some(Some(ref ext_val)) = upd.external_reference {
        let dup = discount_voucher::Entity::find()
            .filter(discount_voucher::Column::ExternalReference.eq(ext_val))
            .filter(discount_voucher::Column::Id.ne(id))
            .one(&txn)
            .await?
            .is_some();
        if dup {
            return Err(fail("Voucher with this External reference already exists."));
        }
    }
    let mut am: discount_voucher::ActiveModel = v.into();
    if let Some(n) = upd.name.clone() {
        am.name = Set(n);
    }
    if let Some(t) = upd.discount_value_type.clone() {
        am.discount_value_type = Set(t);
    }
    if let Some(u) = upd.usage_limit {
        am.usage_limit = Set(u);
    }
    if let Some(s) = upd.start {
        am.start_date = Set(s.into());
    }
    if let Some(e) = upd.end {
        am.end_date = Set(e.map(|d| d.into()));
    }
    if let Some(m) = upd.min_items {
        am.min_checkout_items_quantity = Set(m);
    }
    if let Some(c) = upd.countries.clone() {
        am.countries = Set(c.join(","));
    }
    if let Some(x) = upd.apply_once_per_order {
        am.apply_once_per_order = Set(x);
    }
    if let Some(x) = upd.apply_once_per_customer {
        am.apply_once_per_customer = Set(x);
    }
    if let Some(x) = upd.only_for_staff {
        am.only_for_staff = Set(x);
    }
    if let Some(x) = upd.single_use {
        am.single_use = Set(x);
    }
    if let Some(ext) = upd.external_reference.clone() {
        am.external_reference = Set(ext);
    }
    am.update(&txn).await.map_err(|e| {
        if is_unique_violation(&e) {
            fail("Voucher with this External reference already exists.")
        } else {
            DbError::SeaOrm(e)
        }
    })?;
    add_codes(&txn, id, &upd.add_codes, currency).await?;
    txn.commit().await?;
    Ok(())
}

/// Delete a voucher with catalogue, listings, translations, customer usage,
/// and codes (Django `voucherDelete`).
pub async fn delete_voucher(db: &sea_orm::DatabaseConnection, id: i32) -> Result<()> {
    let txn = db.begin().await?;
    if discount_voucher::Entity::find_by_id(id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("voucher {id} not found")));
    }
    discount_voucher_products::Entity::delete_many()
        .filter(discount_voucher_products::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_voucher_variants::Entity::delete_many()
        .filter(discount_voucher_variants::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_voucher_categories::Entity::delete_many()
        .filter(discount_voucher_categories::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_voucher_collections::Entity::delete_many()
        .filter(discount_voucher_collections::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_voucherchannellisting::Entity::delete_many()
        .filter(discount_voucherchannellisting::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_vouchertranslation::Entity::delete_many()
        .filter(discount_vouchertranslation::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    let code_ids: Vec<Uuid> = discount_vouchercode::Entity::find()
        .select_only()
        .column(discount_vouchercode::Column::Id)
        .filter(discount_vouchercode::Column::VoucherId.eq(id))
        .into_tuple::<Uuid>()
        .all(&txn)
        .await?;
    if !code_ids.is_empty() {
        discount_vouchercustomer::Entity::delete_many()
            .filter(discount_vouchercustomer::Column::VoucherCodeId.is_in(code_ids))
            .exec(&txn)
            .await?;
    }
    discount_vouchercode::Entity::delete_many()
        .filter(discount_vouchercode::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    // Mirror Django's `on_delete=models.SET_NULL` on discount/order references.
    discount_checkoutdiscount::Entity::update_many()
        .col_expr(
            discount_checkoutdiscount::Column::VoucherId,
            Expr::value(None::<i32>),
        )
        .filter(discount_checkoutdiscount::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_checkoutlinediscount::Entity::update_many()
        .col_expr(
            discount_checkoutlinediscount::Column::VoucherId,
            Expr::value(None::<i32>),
        )
        .filter(discount_checkoutlinediscount::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_orderdiscount::Entity::update_many()
        .col_expr(
            discount_orderdiscount::Column::VoucherId,
            Expr::value(None::<i32>),
        )
        .filter(discount_orderdiscount::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    discount_orderlinediscount::Entity::update_many()
        .col_expr(
            discount_orderlinediscount::Column::VoucherId,
            Expr::value(None::<i32>),
        )
        .filter(discount_orderlinediscount::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    order_order::Entity::update_many()
        .col_expr(order_order::Column::VoucherId, Expr::value(None::<i32>))
        .filter(order_order::Column::VoucherId.eq(id))
        .exec(&txn)
        .await?;
    if let Some(v) = discount_voucher::Entity::find_by_id(id).one(&txn).await? {
        let am: discount_voucher::ActiveModel = v.into();
        am.delete(&txn).await?;
    }
    txn.commit().await?;
    Ok(())
}

/// Add/remove catalogue rows (Django `voucherCataloguesAdd/Remove`).
#[allow(clippy::too_many_arguments)]
pub async fn voucher_catalogues(
    db: &sea_orm::DatabaseConnection,
    voucher_id: i32,
    add: bool,
    products: &[i32],
    variants: &[i32],
    categories: &[i32],
    collections: &[i32],
) -> Result<()> {
    let txn = db.begin().await?;
    if discount_voucher::Entity::find_by_id(voucher_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .is_none()
    {
        return Err(fail(format!("voucher {voucher_id} not found")));
    }
    if add {
        catalogue_links(&txn, voucher_id, products, variants, categories, collections).await?;
    } else {
        if !products.is_empty() {
            discount_voucher_products::Entity::delete_many()
                .filter(discount_voucher_products::Column::VoucherId.eq(voucher_id))
                .filter(discount_voucher_products::Column::ProductId.is_in(products.to_vec()))
                .exec(&txn)
                .await?;
        }
        if !variants.is_empty() {
            discount_voucher_variants::Entity::delete_many()
                .filter(discount_voucher_variants::Column::VoucherId.eq(voucher_id))
                .filter(discount_voucher_variants::Column::ProductvariantId.is_in(variants.to_vec()))
                .exec(&txn)
                .await?;
        }
        if !categories.is_empty() {
            discount_voucher_categories::Entity::delete_many()
                .filter(discount_voucher_categories::Column::VoucherId.eq(voucher_id))
                .filter(discount_voucher_categories::Column::CategoryId.is_in(categories.to_vec()))
                .exec(&txn)
                .await?;
        }
        if !collections.is_empty() {
            discount_voucher_collections::Entity::delete_many()
                .filter(discount_voucher_collections::Column::VoucherId.eq(voucher_id))
                .filter(discount_voucher_collections::Column::CollectionId.is_in(collections.to_vec()))
                .exec(&txn)
                .await?;
        }
    }
    txn.commit().await?;
    Ok(())
}

/// Channel listings add/remove (Django `voucherChannelListingUpdate`).
pub async fn voucher_channel_listings(
    db: &sea_orm::DatabaseConnection,
    voucher_id: i32,
    add: &[ChannelListingInput],
    remove_channel_ids: &[i32],
    currency: &str,
) -> Result<()> {
    let txn = db.begin().await?;
    let v = discount_voucher::Entity::find_by_id(voucher_id)
        .lock(LockType::Update)
        .one(&txn)
        .await?
        .ok_or_else(|| fail(format!("voucher {voucher_id} not found")))?;
    let currencies = validate_listing_inputs(
        &txn,
        &v.discount_value_type,
        add,
        remove_channel_ids,
        currency,
    )
    .await?;
    for l in add {
        let ch_curr = currencies
            .get(&l.channel_id)
            .cloned()
            .unwrap_or_else(|| currency.to_string());
        let existing = discount_voucherchannellisting::Entity::find()
            .filter(discount_voucherchannellisting::Column::VoucherId.eq(voucher_id))
            .filter(discount_voucherchannellisting::Column::ChannelId.eq(l.channel_id))
            .one(&txn)
            .await?;
        match existing {
            Some(row) => {
                let mut am: discount_voucherchannellisting::ActiveModel = row.into();
                am.discount_value = Set(l.discount_value);
                am.min_spent_amount = Set(l.min_spent);
                am.currency = Set(ch_curr);
                am.update(&txn).await?;
            }
            None => {
                discount_voucherchannellisting::ActiveModel {
                    discount_value: Set(l.discount_value),
                    currency: Set(ch_curr),
                    min_spent_amount: Set(l.min_spent),
                    channel_id: Set(l.channel_id),
                    voucher_id: Set(voucher_id),
                    ..Default::default()
                }
                .insert(&txn)
                .await?;
            }
        }
    }
    if !remove_channel_ids.is_empty() {
        discount_voucherchannellisting::Entity::delete_many()
            .filter(discount_voucherchannellisting::Column::VoucherId.eq(voucher_id))
            .filter(discount_voucherchannellisting::Column::ChannelId.is_in(remove_channel_ids.to_vec()))
            .exec(&txn)
            .await?;
    }
    txn.commit().await?;
    Ok(())
}

/// Bulk code delete by code-row ids (Django `voucherCodeBulkDelete`).
pub async fn delete_voucher_codes(db: &sea_orm::DatabaseConnection, ids: &[Uuid]) -> Result<i32> {
    if ids.is_empty() {
        return Ok(0);
    }
    let txn = db.begin().await?;
    discount_vouchercustomer::Entity::delete_many()
        .filter(discount_vouchercustomer::Column::VoucherCodeId.is_in(ids.to_vec()))
        .exec(&txn)
        .await?;
    let r = discount_vouchercode::Entity::delete_many()
        .filter(discount_vouchercode::Column::Id.is_in(ids.to_vec()))
        .exec(&txn)
        .await?;
    txn.commit().await?;
    Ok(r.rows_affected as i32)
}

/// Bulk voucher delete (Django `voucherBulkDelete`): survivors commit.
pub async fn bulk_delete_vouchers(db: &sea_orm::DatabaseConnection, ids: &[i32]) -> Result<i32> {
    let mut n = 0;
    for id in ids {
        if delete_voucher(db, *id).await.is_ok() {
            n += 1;
        }
    }
    Ok(n)
}
