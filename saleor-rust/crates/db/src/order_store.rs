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
    subtotal: Decimal,
    shipping: Decimal,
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
        subtotal_net_amount: Set(subtotal),
        subtotal_gross_amount: Set(subtotal),
        total_charged_amount: Set(Decimal::ZERO),
        total_authorized_amount: Set(Decimal::ZERO),
        shipping_price_net_amount: Set(shipping),
        shipping_price_gross_amount: Set(shipping),
        base_shipping_price_amount: Set(shipping),
        undiscounted_base_shipping_price_amount: Set(shipping),
        base_subtotal_amount: Set(subtotal),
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
        is_price_overridden: Set(Some(false)),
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
async fn line_price_overrides(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<std::collections::HashMap<Uuid, Decimal>> {
    use crate::entities::checkout_checkoutline;
    let rows = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::PriceOverride.is_not_null())
        .all(db)
        .await?;
    Ok(rows
        .into_iter()
        .filter_map(|r| r.price_override.map(|p| (r.id, p)))
        .collect())
}

async fn line_price_override_reasons(
    db: &impl sea_orm::ConnectionTrait,
    checkout_token: Uuid,
) -> Result<std::collections::HashMap<Uuid, String>> {
    use crate::entities::checkout_checkoutline;
    let rows = checkout_checkoutline::Entity::find()
        .filter(checkout_checkoutline::Column::CheckoutId.eq(checkout_token))
        .filter(checkout_checkoutline::Column::PriceOverrideReason.is_not_null())
        .all(db)
        .await?;
    Ok(rows
        .into_iter()
        .filter_map(|r| {
            r.price_override_reason
                .filter(|s| !s.trim().is_empty())
                .map(|s| (r.id, s))
        })
        .collect())
}

/// Single payable-total calculation shared by the completion payment gate and
/// [`mint_from_checkout`] so both evaluate the exact same amount (respecting
/// explicit `price_override` values, `ORDER_PROMOTION`, catalog promotions, and voucher discounts).
pub async fn checkout_payable_total(
    db: &impl sea_orm::ConnectionTrait,
    checkout: &Checkout,
    pricing: &std::collections::HashMap<i32, (Money, String)>,
) -> Result<Decimal> {
    let token = checkout.id.parse::<Uuid>().ok();
    let overrides = match token {
        Some(t) => line_price_overrides(db, t).await?,
        None => std::collections::HashMap::new(),
    };
    let mut total_amount = Decimal::ZERO;
    for line in &checkout.lines {
        if line.is_gift {
            continue;
        }
        let unit_amount = match line.id.as_deref().and_then(|s| s.parse::<Uuid>().ok()).and_then(|id| overrides.get(&id).copied()) {
            Some(ov) => ov,
            None => {
                let vid: i32 = line.variant_id.parse().map_err(|_| {
                    DbError::SeaOrm(sea_orm::DbErr::Custom(format!("bad variant {}", line.variant_id)))
                })?;
                let (unit, _) = pricing.get(&vid).ok_or_else(|| {
                    DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!("variant {vid}")))
                })?;
                unit.amount
            }
        };
        total_amount += unit_amount * Decimal::from(line.quantity);
    }
    if let Some(token) = token {
        let promo = crate::order_promotions::order_promotion_total(db, token).await?;
        let cat_promo = crate::promotions::checkout_promotion_total(db, token).await?;
        let voucher = crate::promotions::checkout_voucher_total(db, token).await?;
        let line_voucher = crate::promotions::lines_voucher_total(db, token).await?;
        let shipping: Decimal = crate::entities::checkout_checkout::Entity::find_by_id(token)
            .select_only()
            .column(crate::entities::checkout_checkout::Column::ShippingPriceGrossAmount)
            .into_tuple::<Decimal>()
            .one(db)
            .await?
            .unwrap_or(Decimal::ZERO);
        total_amount = (total_amount - promo - cat_promo - voucher - line_voucher + shipping)
            .max(Decimal::ZERO);
    }
    Ok(total_amount)
}

pub async fn mint_from_checkout(
    db: &impl sea_orm::ConnectionTrait,
    checkout: &Checkout,
    channel_id: i32,
    channel_slug: &str,
    pricing: &std::collections::HashMap<i32, (Money, String)>,
) -> Result<Order> {
    let total_amount = checkout_payable_total(db, checkout, pricing).await?;
    mint_from_checkout_with_total(db, checkout, channel_id, channel_slug, pricing, total_amount).await
}

/// Mint using a payable total already computed by the caller (the completion
/// payment gate), so validation and minting share one snapshot.
pub async fn mint_from_checkout_with_total(
    db: &impl sea_orm::ConnectionTrait,
    checkout: &Checkout,
    channel_id: i32,
    channel_slug: &str,
    pricing: &std::collections::HashMap<i32, (Money, String)>,
    total_amount: Decimal,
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
    let overrides = match checkout.id.parse::<Uuid>() {
        Ok(t) => line_price_overrides(db, t).await?,
        Err(_) => std::collections::HashMap::new(),
    };
    let override_reasons = match checkout.id.parse::<Uuid>() {
        Ok(t) => line_price_override_reasons(db, t).await?,
        Err(_) => std::collections::HashMap::new(),
    };
    // Use checkout line unit_price (preserving any price_override) for non-gift lines,
    // falling back to catalog pricing only when the override/unit price is absent.
    let mut undiscounted_total = Decimal::ZERO;
    for line in &checkout.lines {
        if line.is_gift {
            undiscounted_total += line.unit_price.amount * Decimal::from(line.quantity);
            continue;
        }
        let vid: i32 = line.variant_id.parse().map_err(|_| {
            DbError::SeaOrm(sea_orm::DbErr::Custom(format!("bad variant {}", line.variant_id)))
        })?;
        let (catalog_unit, _) = pricing.get(&vid).ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!("variant {vid}")))
        })?;
        let checkout_line_id = line.id.as_deref().and_then(|s| s.parse::<Uuid>().ok());
        let unit_amount = checkout_line_id
            .and_then(|clid| overrides.get(&clid).copied())
            .or_else(|| {
                if line.unit_price.amount > Decimal::ZERO {
                    Some(line.unit_price.amount)
                } else {
                    None
                }
            })
            .unwrap_or(catalog_unit.amount);
        undiscounted_total += unit_amount * Decimal::from(line.quantity);
    }
    let mut total_amount = total_amount;
    let mut subtotal_amount = total_amount;
    let mut shipping_amount = Decimal::ZERO;
    let mut voucher_code: Option<String> = None;
    let mut voucher_id: Option<i32> = None;
    let mut order_voucher_rows: Vec<discount_checkoutdiscount::Model> = Vec::new();
    let mut line_voucher_by_line_id: HashMap<Uuid, discount_checkoutlinediscount::Model> =
        HashMap::new();
    let mut line_voucher_by_variant: HashMap<i32, VecDeque<(Option<Uuid>, discount_checkoutlinediscount::Model)>> =
        HashMap::new();
    let mut undiscounted_shipping = Decimal::ZERO;

    if let Ok(token) = checkout.id.parse::<Uuid>() {
        if let Some(co_row) = checkout_checkout::Entity::find_by_id(token).one(db).await? {
            let co_voucher_code = co_row
                .voucher_code
                .clone()
                .filter(|s| !s.trim().is_empty());
            if let Some(ref code) = co_voucher_code {
                if !co_row.is_voucher_usage_increased {
                    crate::promotions::increase_usage(db, code, Some(&checkout.email)).await?;
                    let mut co_am: checkout_checkout::ActiveModel = co_row.into();
                    co_am.is_voucher_usage_increased = Set(true);
                    co_am.update(db).await?;
                }
            }
            voucher_code = co_voucher_code;
        }
        // Prefer the checkout row's refreshed total/subtotal/shipping: the total
        // already carries line and order promotion/voucher discounts, and the
        // header keeps shipping separate from subtotal. Fall back to the payable
        // total passed by the caller when the checkout row is already gone.
        let stored = checkout_checkout::Entity::find_by_id(token)
            .select_only()
            .column(checkout_checkout::Column::TotalGrossAmount)
            .column(checkout_checkout::Column::SubtotalGrossAmount)
            .column(checkout_checkout::Column::ShippingPriceGrossAmount)
            .column(checkout_checkout::Column::UndiscountedBaseShippingPriceAmount)
            .into_tuple::<(Decimal, Decimal, Decimal, Decimal)>()
            .one(db)
            .await?;
        if let Some((amount, _subtotal, shipping, und_shipping)) = stored {
            total_amount = amount;
            shipping_amount = shipping;
            undiscounted_shipping = und_shipping;
        } else {
            crate::promotions::sync_checkout_voucher_discounts(db, token).await?;
        }
        // Order header subtotal includes order-level discounts (Django's
        // Order.subtotal_net_amount = total - net shipping).
        subtotal_amount = (total_amount - shipping_amount).max(Decimal::ZERO);

        if let Some(ref code) = voucher_code {
            order_voucher_rows = discount_checkoutdiscount::Entity::find()
                .filter(discount_checkoutdiscount::Column::CheckoutId.eq(token))
                .filter(discount_checkoutdiscount::Column::Type.eq("voucher"))
                .filter(discount_checkoutdiscount::Column::VoucherCode.eq(code.clone()))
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
                        line_voucher_by_variant
                            .entry(vid)
                            .or_default()
                            .push_back((d.line_id, d));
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
    let (auto_confirm, allow_unpaid): (Option<bool>, bool) =
        channel_channel::Entity::find_by_id(channel_id)
            .select_only()
            .column(channel_channel::Column::AutomaticallyConfirmAllNewOrders)
            .column(channel_channel::Column::AllowUnpaidOrders)
            .into_tuple::<(Option<bool>, bool)>()
            .one(db)
            .await?
            .unwrap_or((None, false));
    let auto_confirm = auto_confirm.unwrap_or(true);
    let token_opt = checkout.id.parse::<Uuid>().ok();
    let has_tx = match token_opt {
        Some(t) => crate::entities::payment_transactionitem::Entity::find()
            .filter(crate::entities::payment_transactionitem::Column::CheckoutId.eq(t))
            .one(db)
            .await?
            .is_some(),
        None => false,
    };
    let (tx_flow_auth, tx_flow_charge, checkout_user_id) = match token_opt {
        Some(t) => checkout_checkout::Entity::find_by_id(t)
            .select_only()
            .column(checkout_checkout::Column::AuthorizeStatus)
            .column(checkout_checkout::Column::ChargeStatus)
            .column(checkout_checkout::Column::UserId)
            .into_tuple::<(String, String, Option<i32>)>()
            .one(db)
            .await?
            .unwrap_or((String::new(), String::new(), None)),
        None => (String::new(), String::new(), None),
    };
    let transaction_flow = has_tx
        || allow_unpaid
        || tx_flow_auth == "full"
        || matches!(tx_flow_charge.as_str(), "full" | "overcharged");
    let status = if total_amount == Decimal::ZERO && !has_tx {
        // Saleor 3.23: 0-total checkouts completed without a transaction start UNCONFIRMED.
        OrderStatus::Unconfirmed
    } else if transaction_flow {
        if auto_confirm && has_tx {
            OrderStatus::Unfulfilled
        } else {
            OrderStatus::Unconfirmed
        }
    } else if auto_confirm {
        OrderStatus::Unfulfilled
    } else {
        OrderStatus::Unconfirmed
    };
    let new = NewOrder {
        channel_id,
        channel_slug: channel_slug.to_string(),
        email,
        currency: currency.clone(),
        language_code: "en".to_string(),
        checkout_token: checkout.id.parse().unwrap_or(Uuid::nil()),
        user_id: checkout_user_id,
        status,
        voucher_id,
        voucher_code: voucher_code.clone(),
    };
    // All domain lines incl. gifts (carry_to_order adds the gift rows next).
    let (id, number) = create_order_row(
        db,
        &new,
        total_amount,
        subtotal_amount,
        shipping_amount,
        checkout.lines.len() as i32,
    )
    .await?;

    if subtotal_amount != total.amount || undiscounted_total + undiscounted_shipping != total.amount {
        let undiscounted_with_shipping = undiscounted_total + undiscounted_shipping;
        if let Some(orow) = order_order::Entity::find_by_id(id).one(db).await? {
            let mut am: order_order::ActiveModel = orow.into();
            am.undiscounted_total_net_amount = Set(undiscounted_with_shipping);
            am.undiscounted_total_gross_amount = Set(undiscounted_with_shipping);
            am.subtotal_net_amount = Set(subtotal_amount);
            am.subtotal_gross_amount = Set(subtotal_amount);
            am.base_subtotal_amount = Set(subtotal_amount);
            am.update(db).await?;
        }
    }

    // Non-shipping vouchers are carried into order discounts by
    // `order_promotions::carry_to_order`; only shipping-type voucher rows
    // are inserted here to avoid duplicate OrderDiscount rows.
    let voucher_ids: Vec<i32> = order_voucher_rows
        .iter()
        .filter_map(|d| d.voucher_id)
        .collect();
    let shipping_voucher_ids: std::collections::HashSet<i32> = if voucher_ids.is_empty() {
        Default::default()
    } else {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        crate::entities::discount_voucher::Entity::find()
            .select_only()
            .column(crate::entities::discount_voucher::Column::Id)
            .filter(crate::entities::discount_voucher::Column::Id.is_in(voucher_ids))
            .filter(crate::entities::discount_voucher::Column::Type.eq("shipping"))
            .into_tuple::<i32>()
            .all(db)
            .await?
            .into_iter()
            .collect()
    };
    for d in order_voucher_rows {
        let is_shipping = d
            .voucher_id
            .map(|v| shipping_voucher_ids.contains(&v))
            .unwrap_or(false);
        if !is_shipping {
            continue;
        }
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

    // Gather line-level discounts and post-discount line bases first so
    // order-level discounts (order promotions, entire-order vouchers) can be
    // allocated across lines the way Django's OrderLine fields expect them.
    let mut line_discount_rows: HashMap<Uuid, Vec<discount_checkoutlinediscount::Model>> = HashMap::new();
    let mut base_line_totals: HashMap<Uuid, Decimal> = HashMap::new();
    for line in &checkout.lines {
        if line.is_gift {
            continue;
        }
        let Some(clid) = line.id.as_deref().and_then(|s| s.parse::<Uuid>().ok()) else {
            continue;
        };
        let Ok(vid) = line.variant_id.parse::<i32>() else {
            continue;
        };
        let Some((listed_unit, _)) = pricing.get(&vid) else {
            continue;
        };
        let undiscounted_unit = overrides
            .get(&clid)
            .copied()
            .or_else(|| {
                if line.unit_price.amount > Decimal::ZERO {
                    Some(line.unit_price.amount)
                } else {
                    None
                }
            })
            .unwrap_or(listed_unit.amount);
        let lds = discount_checkoutlinediscount::Entity::find()
            .filter(discount_checkoutlinediscount::Column::LineId.eq(clid))
            .filter(
                discount_checkoutlinediscount::Column::UniqueType
                    .is_in(["voucher", "promotion"]),
            )
            .all(db)
            .await?;
        let disc_sum: Decimal = lds.iter().map(|d| d.amount_value).sum();
        let base_total = (undiscounted_unit * Decimal::from(line.quantity) - disc_sum)
            .max(Decimal::ZERO);
        base_line_totals.insert(clid, base_total);
        line_discount_rows.insert(clid, lds);
    }
    let total_base: Decimal = base_line_totals.values().copied().sum();
    let order_level_discount = match checkout.id.parse::<Uuid>() {
        Ok(t) => (crate::order_promotions::order_promotion_total(db, t).await?
            + crate::promotions::checkout_voucher_total(db, t).await?)
            .max(Decimal::ZERO),
        Err(_) => Decimal::ZERO,
    };
    let non_gift_count = checkout.lines.iter().filter(|l| !l.is_gift).count();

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
        let (listed_unit, name) = pricing.get(&vid).ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!("variant {vid}")))
        })?;
        let checkout_line_id = line.id.as_deref().and_then(|s| s.parse::<Uuid>().ok());
        let unit_amount = checkout_line_id
            .and_then(|clid| overrides.get(&clid).copied())
            .or_else(|| {
                if line.unit_price.amount > Decimal::ZERO {
                    Some(line.unit_price.amount)
                } else {
                    None
                }
            })
            .unwrap_or(listed_unit.amount);
        let qty_dec = Decimal::from(line.quantity.max(1));
        let line_discounts = checkout_line_id
            .and_then(|clid| line_discount_rows.get(&clid).cloned())
            .unwrap_or_default();
        let line_discount_total: Decimal = line_discounts.iter().map(|d| d.amount_value).sum();
        let undiscounted_line_total = unit_amount * Decimal::from(line.quantity);
        let base_line_total =
            (undiscounted_line_total - line_discount_total).max(Decimal::ZERO);
        let base_unit_price = base_line_total / qty_dec;
        let order_share = if order_level_discount > Decimal::ZERO
            && total_base > Decimal::ZERO
        {
            if non_gift_count <= 1 {
                order_level_discount.min(base_line_total)
            } else {
                (base_line_total * order_level_discount / total_base)
                    .min(base_line_total)
            }
        } else {
            Decimal::ZERO
        };
        let final_line_total = (base_line_total - order_share).max(Decimal::ZERO);
        let final_unit = final_line_total / qty_dec;
        let unit_discount =
            ((undiscounted_line_total - final_line_total) / qty_dec).max(Decimal::ZERO);
        let unit = Money::new(final_unit, currency.clone());
        let detail = details.get(&vid).ok_or_else(|| {
            DbError::SeaOrm(sea_orm::DbErr::RecordNotFound(format!("variant {vid}")))
        })?;
        let order_line_id =
            create_line_row(db, id, detail, line.quantity, unit_amount, &currency).await?;
        if let Some(row) = order_orderline::Entity::find_by_id(order_line_id).one(db).await? {
            let mut am: order_orderline::ActiveModel = row.into();
            am.is_price_overridden = Set(Some(
                checkout_line_id
                    .and_then(|clid| overrides.get(&clid).copied())
                    .is_some(),
            ));
            am.price_override_reason = Set(
                checkout_line_id.and_then(|clid| override_reasons.get(&clid).cloned()),
            );
            am.undiscounted_base_unit_price_amount = Set(unit_amount);
            am.base_unit_price_amount = Set(base_unit_price);
            am.unit_price_net_amount = Set(final_unit);
            am.unit_price_gross_amount = Set(final_unit);
            am.total_price_net_amount = Set(final_line_total);
            am.total_price_gross_amount = Set(final_line_total);
            am.undiscounted_unit_price_net_amount = Set(unit_amount);
            am.undiscounted_unit_price_gross_amount = Set(unit_amount);
            am.undiscounted_total_price_net_amount = Set(undiscounted_line_total);
            am.undiscounted_total_price_gross_amount = Set(undiscounted_line_total);
            am.unit_discount_amount = Set(unit_discount);
            if unit_discount > Decimal::ZERO {
                am.unit_discount_value = Set(unit_discount);
                am.unit_discount_type = Set(Some("fixed".to_string()));
                let mut reason_parts: Vec<String> = vec![];
                for ld in &line_discounts {
                    if let Some(r) = ld.reason.as_ref().filter(|s| !s.trim().is_empty()) {
                        reason_parts.push(r.clone());
                    } else if let Some(rid) = ld.promotion_rule_id {
                        if let Ok(Some(pid)) =
                            crate::entities::discount_promotionrule::Entity::find_by_id(rid)
                                .select_only()
                                .column(crate::entities::discount_promotionrule::Column::PromotionId)
                                .into_tuple::<Uuid>()
                                .one(db)
                                .await
                        {
                            let is_legacy_sale =
                                crate::entities::discount_promotion::Entity::find_by_id(pid)
                                    .select_only()
                                    .column(crate::entities::discount_promotion::Column::OldSaleId)
                                    .into_tuple::<Option<i32>>()
                                    .one(db)
                                    .await
                                    .ok()
                                    .flatten()
                                    .flatten()
                                    .is_some();
                            use base64::Engine;
                            if is_legacy_sale {
                                let gid = base64::engine::general_purpose::STANDARD
                                    .encode(format!("Sale:{pid}"));
                                reason_parts.push(format!("Sale: {gid}"));
                            } else {
                                let gid = base64::engine::general_purpose::STANDARD
                                    .encode(format!("Promotion:{pid}"));
                                reason_parts.push(format!("Promotion: {gid}"));
                            }
                        }
                    } else if let Some(sid) = ld.sale_id {
                        use base64::Engine;
                        let gid = base64::engine::general_purpose::STANDARD
                            .encode(format!("Sale:{sid}"));
                        reason_parts.push(format!("Sale: {gid}"));
                    } else if let Some(vid) = ld.voucher_id {
                        use base64::Engine;
                        let gid = base64::engine::general_purpose::STANDARD
                            .encode(format!("Voucher:{vid}"));
                        reason_parts.push(format!("Voucher: {gid}"));
                    }
                }
                if order_share > Decimal::ZERO {
                    if let Some(ref vc) = voucher_code {
                        if !vc.is_empty() {
                            let part = format!("Entire order voucher code: {vc}");
                            if !reason_parts.iter().any(|p| p == &part) {
                                reason_parts.push(part);
                            }
                        }
                    }
                }
                if !reason_parts.is_empty() {
                    am.unit_discount_reason = Set(Some(reason_parts.join("; ")));
                }
            }
            am.update(db).await?;
        }
        for ld in line_discounts {
            discount_orderlinediscount::ActiveModel {
                id: Set(Uuid::new_v4()),
                created_at: Set(Utc::now().into()),
                r#type: Set(ld.r#type),
                value_type: Set(ld.value_type),
                value: Set(ld.value),
                amount_value: Set(ld.amount_value),
                currency: Set(ld.currency),
                name: Set(ld.name),
                translated_name: Set(ld.translated_name),
                reason: Set(ld.reason),
                line_id: Set(Some(order_line_id)),
                promotion_rule_id: Set(ld.promotion_rule_id),
                sale_id: Set(ld.sale_id),
                voucher_id: Set(ld.voucher_id),
                voucher_code: Set(ld.voucher_code),
                unique_type: Set(ld.unique_type),
            }
            .insert(db)
            .await?;
        }
        domain_lines.push(OrderLine {
            variant_id: line.variant_id.clone(),
            product_name: name.clone(),
            quantity: line.quantity,
            unit_price: unit,
            total_price: Money::new(final_line_total, currency.clone()),
        });
    }
    // Keep the line-voucher maps referenced (used for apply_once_per_order bookkeeping).
    let _ = (&line_voucher_by_line_id, &line_voucher_by_variant);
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
) -> Result<i32> {
    use chrono::Utc;
    use sea_orm::{ActiveModelTrait, EntityTrait, Set};
    if order_order::Entity::find_by_id(order_id).one(db).await?.is_none() {
        return Err(DbError::App("order not found".into()));
    }
    let ev = order_orderevent::ActiveModel {
        date: Set(Utc::now().into()),
        r#type: Set("note_added".to_string()),
        user_id: Set(user_id),
        parameters: Set(serde_json::json!({"message": message})),
        order_id: Set(order_id),
        ..Default::default()
    }
    .insert(db)
    .await?;
    Ok(ev.id)
}
