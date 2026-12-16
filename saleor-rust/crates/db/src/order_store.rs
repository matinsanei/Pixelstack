//! Order writes on the Django tables (`order_order`, `order_orderline`).
//!
//! Django parity notes (`saleor/order/models.py`, `saleor/order/__init__.py`):
//! - Order PK is **`id` (UUID)**; the human number comes from the Postgres
//!   sequence **`order_order_number_seq`** — Rust calls the same sequence, so
//!   Django and Rust never collide.
//! - Status `"unfulfilled"` for auto-confirm channels
//!   (`automatically_confirm_all_new_orders = true`); authorize/charge `"none"`.
//! - `origin = "checkout"`, `checkout_token` is the checkout UUID string.
//! - Pre-tax lines: net == gross, `tax_rate` NULL (unknown until tax plugins),
//!   discounts zero, `quantity_fulfilled = 0`.
//! - `is_shipping_required` resolves via variant → product → product type,
//!   `is_gift_card` via `product_type.kind == 'gift_card'`.

use chrono::Utc;
use rust_decimal::Decimal;
use saleor_rustify_core::{
    checkout::Checkout,
    money::Money,
    order::{Order, OrderLine, OrderStatus},
};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, EntityTrait, QueryFilter,
    QueryOrder, QuerySelect, Set, Statement,
};
use serde_json::json;
use uuid::Uuid;

use crate::{
    entities::{order_order, order_orderevent, order_orderline, product_product, product_producttype, product_productvariant},
    DbError, Result,
};

/// Same sequence Django's `get_order_number()` uses.
pub async fn next_number(db: &impl sea_orm::ConnectionTrait) -> Result<i32> {
    let row = db
        .query_one(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT nextval('order_order_number_seq') AS n".to_string(),
        ))
        .await?
        .ok_or_else(|| DbError::SeaOrm(sea_orm::DbErr::RecordNotFound("sequence".into())))?;
    row.try_get::<i32>("", "n")
        .or_else(|_| row.try_get::<i64>("", "n").map(|v| v as i32))
        .map_err(DbError::SeaOrm)
}

pub struct NewOrder {
    pub channel_id: i32,
    pub channel_slug: String,
    pub email: String,
    pub currency: String,
    pub language_code: String,
    pub checkout_token: Uuid,
    pub user_id: Option<i32>,
    pub status: OrderStatus,
    pub voucher_id: Option<i32>,
    pub voucher_code: Option<String>,
}

/// Persist the order header. Returns (order_id, number).
pub async fn create_order_row(
    db: &impl sea_orm::ConnectionTrait,
    new: &NewOrder,
    total: Decimal,
    lines_count: i32,
) -> Result<(Uuid, i32)> {
    let id = Uuid::new_v4();
    let number = next_number(db).await?;
    let t = Utc::now();
    let row = order_order::ActiveModel {
        id: Set(id),
        number: Set(number),
        created_at: Set(t.into()),
        updated_at: Set(t.into()),
        status: Set(new.status.as_str().to_string()),
        authorize_status: Set("none".to_string()),
        charge_status: Set("none".to_string()),
        origin: Set("checkout".to_string()),
        checkout_token: Set(new.checkout_token.to_string()),
        channel_id: Set(new.channel_id),
        currency: Set(new.currency.clone()),
        user_email: Set(new.email.clone()),
        user_id: Set(new.user_id),
        voucher_id: Set(new.voucher_id),
        voucher_code: Set(new.voucher_code.clone()),
        language_code: Set(new.language_code.clone()),
        display_gross_prices: Set(true),
        customer_note: Set(String::new()),
        weight: Set(0.0),
        total_net_amount: Set(total),
        total_gross_amount: Set(total),
        undiscounted_total_net_amount: Set(total),
        undiscounted_total_gross_amount: Set(total),
        subtotal_net_amount: Set(total),
        subtotal_gross_amount: Set(total),
        total_charged_amount: Set(Decimal::ZERO),
        total_authorized_amount: Set(Decimal::ZERO),
        shipping_price_net_amount: Set(Decimal::ZERO),
        shipping_price_gross_amount: Set(Decimal::ZERO),
        base_shipping_price_amount: Set(Decimal::ZERO),
        undiscounted_base_shipping_price_amount: Set(Decimal::ZERO),
        base_subtotal_amount: Set(total),
        base_total_amount: Set(total),
        lines_count: Set(lines_count),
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
    };
    row.insert(db).await?;
    Ok((id, number))
}

/// Variant details needed for faithful order lines.
pub struct VariantDetail {
    pub variant_id: i32,
    pub sku: Option<String>,
    pub product_name: String,
    pub variant_name: String,
    pub product_type_id: i32,
    pub is_shipping_required: bool,
    pub is_gift_card: bool,
}

pub async fn variant_details(
    db: &impl sea_orm::ConnectionTrait,
    variant_ids: &[i32],
) -> Result<std::collections::HashMap<i32, VariantDetail>> {
    use std::collections::HashMap;
    let mut out = HashMap::new();
    if variant_ids.is_empty() {
        return Ok(out);
    }
    let variants = product_productvariant::Entity::find()
        .filter(product_productvariant::Column::Id.is_in(variant_ids.to_vec()))
        .all(db)
        .await?;
    let product_ids: Vec<i32> = variants.iter().map(|v| v.product_id).collect();
    let products = product_product::Entity::find()
        .select_only()
        .column(product_product::Column::Id)
        .column(product_product::Column::Name)
        .column(product_product::Column::ProductTypeId)
        .filter(product_product::Column::Id.is_in(product_ids))
        .into_tuple::<(i32, String, i32)>()
        .all(db)
        .await?;
    let pmap: HashMap<i32, (String, i32)> =
        products.into_iter().map(|(id, n, t)| (id, (n, t))).collect();
    let type_ids: Vec<i32> = pmap.values().map(|(_, t)| *t).collect();
    let types = product_producttype::Entity::find()
        .select_only()
        .column(product_producttype::Column::Id)
        .column(product_producttype::Column::IsShippingRequired)
        .column(product_producttype::Column::Kind)
        .filter(product_producttype::Column::Id.is_in(type_ids))
        .into_tuple::<(i32, bool, String)>()
        .all(db)
        .await?;
    let tmap: HashMap<i32, (bool, String)> =
        types.into_iter().map(|(id, s, k)| (id, (s, k))).collect();

    for v in variants {
        if let Some((pname, tid)) = pmap.get(&v.product_id) {
            let (ship, kind) = tmap.get(tid).cloned().unwrap_or((true, "normal".into()));
            out.insert(
                v.id,
                VariantDetail {
                    variant_id: v.id,
                    sku: v.sku.clone(),
                    product_name: pname.clone(),
                    variant_name: v.name.clone(),
                    product_type_id: *tid,
                    is_shipping_required: ship,
                    is_gift_card: kind == "gift_card",
                },
            );
        }
    }
    Ok(out)
}

/// Persist one order line (pre-tax: net == gross).
#[allow(clippy::too_many_arguments)]
pub async fn create_line_row(
    db: &impl sea_orm::ConnectionTrait,
    order_id: Uuid,
    detail: &VariantDetail,
    quantity: i32,
    unit_price: Decimal,
    currency: &str,
) -> Result<Uuid> {
    let id = Uuid::new_v4();
    let total = unit_price * Decimal::from(quantity);
    let row = order_orderline::ActiveModel {
        id: Set(id),
        order_id: Set(order_id),
        variant_id: Set(Some(detail.variant_id)),
        product_name: Set(detail.product_name.clone()),
        variant_name: Set(detail.variant_name.clone()),
        translated_product_name: Set(String::new()),
        translated_variant_name: Set(String::new()),
        product_sku: Set(detail.sku.clone()),
        product_type_id: Set(Some(detail.product_type_id)),
        is_shipping_required: Set(detail.is_shipping_required),
        is_gift_card: Set(detail.is_gift_card),
        quantity: Set(quantity),
        quantity_fulfilled: Set(0),
        currency: Set(currency.to_string()),
        unit_price_net_amount: Set(unit_price),
        unit_price_gross_amount: Set(unit_price),
        total_price_net_amount: Set(total),
        total_price_gross_amount: Set(total),
        undiscounted_unit_price_net_amount: Set(unit_price),
        undiscounted_unit_price_gross_amount: Set(unit_price),
        undiscounted_total_price_net_amount: Set(total),
        undiscounted_total_price_gross_amount: Set(total),
        base_unit_price_amount: Set(unit_price),
        undiscounted_base_unit_price_amount: Set(unit_price),
        unit_discount_amount: Set(Decimal::ZERO),
        unit_discount_value: Set(Decimal::ZERO),
        is_gift: Set(false),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        tax_class_metadata: Set(json!({})),
        tax_class_private_metadata: Set(json!({})),
        created_at: Set(Utc::now().into()),
        ..Default::default()
    };
    row.insert(db).await?;
    Ok(id)
}

/// Slim order header (never SELECT * — `search_vector` tsvector mistype).
#[derive(Debug)]
pub struct OrderHeader {
    pub id: Uuid,
    pub number: i32,
    pub user_email: String,
    pub status: String,
    pub currency: String,
    pub total_gross_amount: Decimal,
    pub created_at: chrono::DateTime<chrono::Utc>,
    pub shipping_price_net_amount: Decimal,
    pub shipping_price_gross_amount: Decimal,
    pub shipping_method_name: Option<String>,
    pub authorize_status: String,
    pub charge_status: String,
    pub billing_address_id: Option<i32>,
    pub shipping_address_id: Option<i32>,
    pub channel_id: i32,
    pub customer_note: String,
}

pub async fn get_order_rows(
    db: &impl sea_orm::ConnectionTrait,
    id: Uuid,
) -> Result<Option<(OrderHeader, Vec<order_orderline::Model>)>> {
    let row: Option<(
        Uuid,
        i32,
        String,
        String,
        String,
        Decimal,
        chrono::DateTime<chrono::Utc>,
        Decimal,
        Decimal,
        Option<String>,
        String,
    )> = order_order::Entity::find_by_id(id)
        .select_only()
        .column(order_order::Column::Id)
        .column(order_order::Column::Number)
        .column(order_order::Column::UserEmail)
        .column(order_order::Column::Status)
        .column(order_order::Column::Currency)
        .column(order_order::Column::TotalGrossAmount)
        .column(order_order::Column::CreatedAt)
        .column(order_order::Column::ShippingPriceNetAmount)
        .column(order_order::Column::ShippingPriceGrossAmount)
        .column(order_order::Column::ShippingMethodName)
        .column(order_order::Column::CustomerNote)
        .into_tuple()
        .one(db)
        .await?;
    let Some((oid, number, user_email, status, currency, total, created_at, ship_net, ship_gross, ship_name, note)) =
        row
    else {
        return Ok(None);
    };
    // Second slim select: SeaORM tuples cap at 12 columns.
    let extra: Option<(String, String, Option<i32>, Option<i32>, i32)> =
        order_order::Entity::find_by_id(id)
            .select_only()
            .column(order_order::Column::AuthorizeStatus)
            .column(order_order::Column::ChargeStatus)
            .column(order_order::Column::BillingAddressId)
            .column(order_order::Column::ShippingAddressId)
            .column(order_order::Column::ChannelId)
            .into_tuple()
            .one(db)
            .await?;
    let (auth_status, charge_status, bill_id, ship_id, ch_id) =
        extra.unwrap_or(("none".to_string(), "none".to_string(), None, None, 0));
    let lines = order_orderline::Entity::find()
        .filter(order_orderline::Column::OrderId.eq(id))
        .order_by_asc(order_orderline::Column::CreatedAt)
        .all(db)
        .await?;
    Ok(Some((
        OrderHeader {
            id: oid,
            number,
            user_email,
            status,
            currency,
            total_gross_amount: total,
            created_at,
            shipping_price_net_amount: ship_net,
            shipping_price_gross_amount: ship_gross,
            shipping_method_name: ship_name,
            authorize_status: auth_status,
            charge_status,
            billing_address_id: bill_id,
            shipping_address_id: ship_id,
            channel_id: ch_id,
            customer_note: note,
        },
        lines,
    )))
}

/// Rebuild the domain Order from Django rows.
pub fn to_domain(
    o: &OrderHeader,
    lines: &[order_orderline::Model],
    channel_slug: &str,
) -> Order {
    Order {
        id: o.id.to_string(),
        number: o.number.to_string(),
        channel: channel_slug.to_string(),
        email: o.user_email.clone(),
        status: OrderStatus::from_str(&o.status),
        lines: lines
            .iter()
            .map(|l| OrderLine {
                variant_id: l.variant_id.map(|v| v.to_string()).unwrap_or_default(),
                product_name: format!("{} ({})", l.product_name, l.variant_name),
                quantity: l.quantity,
                unit_price: Money::new(l.unit_price_net_amount, l.currency.clone()),
                total_price: Money::new(l.total_price_net_amount, l.currency.clone()),
            })
            .collect(),
        total: Money::new(o.total_gross_amount, o.currency.clone()),
        currency: o.currency.clone(),
        created_at: o.created_at.into(),
    }
}

/// Mint a persisted order from a domain checkout. Returns the domain Order
/// (id == Django row id, number == sequence value).
///
/// Status mirrors Django's order creation: channels with
/// `automatically_confirm_all_new_orders` (default true) mint
/// `unfulfilled`, others mint `unconfirmed`.
pub async fn mint_from_checkout(
    db: &impl sea_orm::ConnectionTrait,
    checkout: &Checkout,
    channel_id: i32,
    channel_slug: &str,
    pricing: &std::collections::HashMap<i32, (Money, String)>,
) -> Result<Order> {
    use crate::entities::channel_channel;
    use std::collections::{HashMap, VecDeque};
    use crate::entities::{
        checkout_checkout, checkout_checkoutline, discount_checkoutdiscount,
        discount_checkoutlinediscount, discount_orderdiscount, discount_orderlinediscount,
        discount_vouchercode,
    };

    let email = checkout.email.clone();
    let currency = checkout.currency.clone();
    // Use checkout line unit_price consistently (falling back to catalog pricing if unset).
    let mut undiscounted_total = Decimal::ZERO;
    for line in &checkout.lines {
        if line.is_gift {
            continue;
        }
        let vid: i32 = line.variant_id.parse().map_err(|_| {
            DbError::SeaOrm(sea_orm::DbErr::Custom(format!("bad variant {}", line.variant_id)))
        })?;
        let (unit, _) = pricing.get(&vid).ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!("variant {vid}")))
        })?;
        let base_unit = if line.unit_price.amount > Decimal::ZERO {
            line.unit_price.amount
        } else {
            unit.amount
        };
        undiscounted_total += base_unit * Decimal::from(line.quantity);
    }
    let mut subtotal_amount = undiscounted_total;
    let mut total_amount = undiscounted_total;
    let mut voucher_code: Option<String> = None;
    let mut voucher_id: Option<i32> = None;
    let mut order_voucher_rows: Vec<discount_checkoutdiscount::Model> = Vec::new();
    let mut line_voucher_by_line_id: HashMap<Uuid, discount_checkoutlinediscount::Model> =
        HashMap::new();
    let mut line_voucher_by_variant: HashMap<i32, VecDeque<discount_checkoutlinediscount::Model>> =
        HashMap::new();

    if let Ok(token) = checkout.id.parse::<Uuid>() {
        if let Some(co_row) = checkout_checkout::Entity::find_by_id(token).one(db).await? {
            if let Some(ref code) = co_row.voucher_code.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                use sea_orm::{sea_query::LockType, QuerySelect};
                if let Some(code_row) = discount_vouchercode::Entity::find()
                    .filter(discount_vouchercode::Column::Code.eq(*code))
                    .lock(LockType::Update)
                    .one(db)
                    .await?
                {
                    if let Some(v) = crate::entities::discount_voucher::Entity::find_by_id(code_row.voucher_id)
                        .one(db)
                        .await?
                    {
                        if let Some(limit) = v.usage_limit {
                            if code_row.used >= limit {
                                return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(
                                    "voucher usage limit reached".into(),
                                )));
                            }
                        }
                        if v.apply_once_per_customer {
                            let clean_email = checkout.email.trim();
                            if !clean_email.is_empty() {
                                let used_before = crate::entities::discount_vouchercustomer::Entity::find()
                                    .filter(
                                        crate::entities::discount_vouchercustomer::Column::VoucherCodeId
                                            .eq(code_row.id),
                                    )
                                    .filter(
                                        crate::entities::discount_vouchercustomer::Column::CustomerEmail
                                            .eq(clean_email),
                                    )
                                    .one(db)
                                    .await?
                                    .is_some();
                                if used_before {
                                    return Err(DbError::SeaOrm(sea_orm::DbErr::Custom(
                                        "voucher already used by this customer".into(),
                                    )));
                                }
                            }
                        }
                    }
                }
            }
        }
        crate::promotions::sync_checkout_voucher_discounts(db, token).await?;
        let promo = crate::order_promotions::order_promotion_total(db, token).await?;
        let order_voucher = crate::promotions::checkout_voucher_total(db, token).await?;
        let line_voucher = crate::promotions::lines_voucher_total(db, token).await?;
        subtotal_amount = (undiscounted_total - line_voucher).max(Decimal::ZERO);
        total_amount =
            (undiscounted_total - promo - order_voucher - line_voucher).max(Decimal::ZERO);

        if let Some(co_row) = checkout_checkout::Entity::find_by_id(token).one(db).await? {
            voucher_code = co_row
                .voucher_code
                .filter(|s| !s.trim().is_empty());
        }
        if voucher_code.is_some() {
            order_voucher_rows = discount_checkoutdiscount::Entity::find()
                .filter(discount_checkoutdiscount::Column::CheckoutId.eq(token))
                .filter(discount_checkoutdiscount::Column::Type.eq("voucher"))
                .all(db)
                .await?;
            voucher_id = order_voucher_rows.iter().find_map(|r| r.voucher_id);

            let co_lines = checkout_checkoutline::Entity::find()
                .filter(checkout_checkoutline::Column::CheckoutId.eq(token))
                .filter(checkout_checkoutline::Column::IsGift.eq(false))
                .all(db)
                .await?;
            let line_id_to_vid: HashMap<Uuid, i32> =
                co_lines.iter().map(|l| (l.id, l.variant_id)).collect();
            let co_line_ids: Vec<Uuid> = co_lines.iter().map(|l| l.id).collect();
            if !co_line_ids.is_empty() {
                let ldiscs = discount_checkoutlinediscount::Entity::find()
                    .filter(discount_checkoutlinediscount::Column::LineId.is_in(co_line_ids))
                    .filter(
                        discount_checkoutlinediscount::Column::Type
                            .eq("voucher")
                            .or(discount_checkoutlinediscount::Column::UniqueType.eq("voucher")),
                    )
                    .all(db)
                    .await?;
                for d in ldiscs {
                    if voucher_id.is_none() {
                        voucher_id = d.voucher_id;
                    }
                    if let Some(lid) = d.line_id {
                        line_voucher_by_line_id.insert(lid, d.clone());
                    }
                    if let Some(vid) = d.line_id.and_then(|lid| line_id_to_vid.get(&lid).copied()) {
                        line_voucher_by_variant.entry(vid).or_default().push_back(d);
                    }
                }
            }
            if voucher_id.is_none() {
                if let Some(ref code) = voucher_code {
                    voucher_id = discount_vouchercode::Entity::find()
                        .select_only()
                        .column(discount_vouchercode::Column::VoucherId)
                        .filter(discount_vouchercode::Column::Code.eq(code))
                        .into_tuple::<i32>()
                        .one(db)
                        .await?;
                }
            }
        }
    }
    let total = Money::new(total_amount, currency.clone());
    let auto_confirm: Option<bool> = channel_channel::Entity::find_by_id(channel_id)
        .select_only()
        .column(channel_channel::Column::AutomaticallyConfirmAllNewOrders)
        .into_tuple::<Option<bool>>()
        .one(db)
        .await?
        .flatten();
    let status = match auto_confirm {
        Some(false) => OrderStatus::Unconfirmed,
        _ => OrderStatus::Unfulfilled,
    };
    let new = NewOrder {
        channel_id,
        channel_slug: channel_slug.to_string(),
        email,
        currency: currency.clone(),
        language_code: "en".to_string(),
        checkout_token: checkout.id.parse().unwrap_or(Uuid::nil()),
        user_id: None,
        status,
        voucher_id,
        voucher_code: voucher_code.clone(),
    };
    // All domain lines incl. gifts (carry_to_order adds the gift rows next).
    let (id, number) =
        create_order_row(db, &new, total_amount, checkout.lines.len() as i32).await?;

    if subtotal_amount != total.amount || undiscounted_total != total.amount {
        if let Some(orow) = order_order::Entity::find_by_id(id).one(db).await? {
            let mut am: order_order::ActiveModel = orow.into();
            am.undiscounted_total_net_amount = Set(undiscounted_total);
            am.undiscounted_total_gross_amount = Set(undiscounted_total);
            am.subtotal_net_amount = Set(subtotal_amount);
            am.subtotal_gross_amount = Set(subtotal_amount);
            am.base_subtotal_amount = Set(subtotal_amount);
            am.update(db).await?;
        }
    }

    for d in order_voucher_rows {
        discount_orderdiscount::ActiveModel {
            id: Set(Uuid::new_v4()),
            order_id: Set(Some(id)),
            r#type: Set("voucher".to_string()),
            value_type: Set(d.value_type),
            value: Set(d.value),
            amount_value: Set(d.amount_value),
            currency: Set(d.currency),
            name: Set(d.name),
            translated_name: Set(d.translated_name),
            reason: Set(d.reason),
            created_at: Set(Utc::now().into()),
            old_id: Set(None),
            sale_id: Set(None),
            voucher_id: Set(d.voucher_id),
            promotion_rule_id: Set(None),
            voucher_code: Set(d.voucher_code),
        }
        .insert(db)
        .await?;
    }

    let vids: Vec<i32> = checkout
        .lines
        .iter()
        .filter_map(|l| l.variant_id.parse::<i32>().ok())
        .collect();
    let details = variant_details(db, &vids).await?;
    let mut domain_lines = Vec::new();
    for line in &checkout.lines {
        // Gift lines are minted separately (zero-priced with discount audit
        // — `order_promotions::carry_to_order`), never as priced lines.
        if line.is_gift {
            continue;
        }
        let vid: i32 = line.variant_id.parse().map_err(|_| {
            DbError::SeaOrm(sea_orm::DbErr::Custom(format!("bad variant {}", line.variant_id)))
        })?;
        let (unit, name) = pricing.get(&vid).ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!("variant {vid}")))
        })?;
        let detail = details.get(&vid).ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!("variant {vid}")))
        })?;
        let base_unit = if line.unit_price.amount > Decimal::ZERO {
            line.unit_price.amount
        } else {
            unit.amount
        };
        let line_disc = line
            .id
            .as_deref()
            .and_then(|s| s.parse::<Uuid>().ok())
            .and_then(|lid| line_voucher_by_line_id.remove(&lid))
            .map(|d| {
                if let Some(q) = line_voucher_by_variant.get_mut(&vid) {
                    q.retain(|x| x.id != d.id);
                }
                d
            })
            .or_else(|| {
                line_voucher_by_variant
                    .get_mut(&vid)
                    .and_then(|q| q.pop_front())
            });
        let order_line_id = create_line_row(db, id, detail, line.quantity, base_unit, &currency).await?;
        let mut line_unit = base_unit;
        let mut line_total = base_unit * Decimal::from(line.quantity);
        if let Some(d) = line_disc {
            let disc_amt = d.amount_value.min(line_total).max(Decimal::ZERO);
            line_total = (line_total - disc_amt).max(Decimal::ZERO);
            line_unit = if line.quantity > 0 {
                line_total / Decimal::from(line.quantity)
            } else {
                base_unit
            };
            let unit_disc_amt = (base_unit - line_unit).max(Decimal::ZERO);
            if let Some(lrow) = order_orderline::Entity::find_by_id(order_line_id).one(db).await? {
                let mut lam: order_orderline::ActiveModel = lrow.into();
                lam.unit_price_net_amount = Set(line_unit);
                lam.unit_price_gross_amount = Set(line_unit);
                lam.total_price_net_amount = Set(line_total);
                lam.total_price_gross_amount = Set(line_total);
                lam.base_unit_price_amount = Set(line_unit);
                lam.unit_discount_amount = Set(unit_disc_amt);
                lam.unit_discount_value = Set(d.value);
                lam.unit_discount_type = Set(Some(d.value_type.clone()));
                lam.unit_discount_reason = Set(d.reason.clone().or_else(|| Some("Voucher".to_string())));
                lam.voucher_code = Set(d.voucher_code.clone());
                lam.update(db).await?;
            }
            discount_orderlinediscount::ActiveModel {
                id: Set(Uuid::new_v4()),
                created_at: Set(Utc::now().into()),
                r#type: Set("voucher".to_string()),
                value_type: Set(d.value_type),
                value: Set(d.value),
                amount_value: Set(disc_amt),
                currency: Set(d.currency),
                name: Set(d.name),
                translated_name: Set(d.translated_name),
                reason: Set(d.reason),
                line_id: Set(Some(order_line_id)),
                promotion_rule_id: Set(None),
                sale_id: Set(None),
                voucher_id: Set(d.voucher_id),
                voucher_code: Set(d.voucher_code),
                unique_type: Set(Some("voucher".to_string())),
            }
            .insert(db)
            .await?;
        }
        domain_lines.push(OrderLine {
            variant_id: line.variant_id.clone(),
            product_name: name.clone(),
            quantity: line.quantity,
            unit_price: Money::new(line_unit, currency.clone()),
            total_price: Money::new(line_total, currency.clone()),
        });
    }
    Ok(Order {
        id: id.to_string(),
        number: number.to_string(),
        channel: channel_slug.to_string(),
        email: new.email,
        status,
        lines: domain_lines,
        total,
        currency,
        created_at: Utc::now(),
    })
}

/// Append a staff note event (Django `orderAddNote` → `NOTE_ADDED` event).
pub async fn add_order_note(
    db: &impl sea_orm::ConnectionTrait,
    order_id: uuid::Uuid,
    user_id: Option<i32>,
    message: &str,
) -> Result<()> {
    use chrono::Utc;
    use sea_orm::{ActiveModelTrait, EntityTrait, Set};
    if order_order::Entity::find_by_id(order_id).one(db).await?.is_none() {
        return Err(DbError::App("order not found".into()));
    }
    order_orderevent::ActiveModel {
        date: Set(Utc::now().into()),
        r#type: Set("note_added".to_string()),
        user_id: Set(user_id),
        parameters: Set(serde_json::json!({"message": message})),
        order_id: Set(order_id),
        ..Default::default()
    }
    .insert(db)
    .await?;
    Ok(())
}
