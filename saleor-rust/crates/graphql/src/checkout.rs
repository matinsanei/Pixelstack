//! Checkout GraphQL: create / get / addLines / complete + voucher/promotion.
//! Every resolver is a thin call into `db::checkout_store` / `db::promotions`
//! / `db::order_promotions` — the same functions gRPC uses.

use std::collections::HashMap;
use async_graphql::*;
use uuid::Uuid;

use crate::{common::*, context::GqlContext, gen};

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutThumbnail {
    pub url: Option<String>,
    pub alt: Option<String>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutProduct {
    pub id: ID,
    pub name: String,
    pub thumbnail: Option<GqlCheckoutThumbnail>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutVariantPricing {
    pub price: crate::order::GqlTaxedMoney,
    #[graphql(name = "priceUndiscounted")]
    pub price_undiscounted: crate::order::GqlTaxedMoney,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutVariant {
    pub id: ID,
    pub name: String,
    pub product: GqlCheckoutProduct,
    pub pricing: GqlCheckoutVariantPricing,
    #[graphql(name = "quantityAvailable")]
    pub quantity_available: i32,
    #[graphql(name = "quantityLimitPerCustomer")]
    pub quantity_limit_per_customer: Option<i32>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutLine {
    pub id: ID,
    pub variant_id: ID,
    pub quantity: i32,
    #[graphql(name = "unitPrice")]
    pub unit_price: crate::order::GqlTaxedMoney,
    #[graphql(name = "totalPrice")]
    pub total_price: crate::order::GqlTaxedMoney,
    #[graphql(name = "undiscountedUnitPrice")]
    pub undiscounted_unit_price: Money,
    #[graphql(name = "undiscountedTotalPrice")]
    pub undiscounted_total_price: Money,
    #[graphql(name = "priorTotalPrice")]
    pub prior_total_price: Option<Money>,
    #[graphql(name = "priorUnitPrice")]
    pub prior_unit_price: Option<Money>,
    #[graphql(name = "priceOverrideReason")]
    pub price_override_reason: Option<String>,
    pub is_gift: bool,
    pub variant: Option<GqlCheckoutVariant>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutVoucher {
    pub id: ID,
    pub code: String,
    pub name: Option<String>,
    #[graphql(name = "type")]
    pub voucher_type: String,
    #[graphql(name = "discountValueType")]
    pub discount_value_type: String,
    #[graphql(name = "discountValue")]
    pub discount_value: String,
}

/// Checkout-scoped delivery union. Member names mirror Saleor's
/// `DeliveryMethod = Warehouse | ShippingMethod` so caller fragments
/// (`... on ShippingMethod`) validate; the collection-point arm reuses the
/// existing hand type (callers never select it here).
#[derive(Union, Clone)]
pub enum GqlCheckoutDelivery {
    ShippingMethod(Box<gen::ShippingMethod>),
    Warehouse(Box<gen::Warehouse>),
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "Delivery")]
pub struct GqlDelivery {
    pub id: ID,
    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<gen::ShippingMethod>,
}

#[derive(SimpleObject, Clone)]
#[graphql(complex)]
pub struct GqlCheckout {
    pub id: ID,
    #[graphql(skip)]
    pub channel: String,
    pub email: String,
    pub currency: String,
    pub total: Money,
    pub lines: Vec<GqlCheckoutLine>,
    // Saleor-compat surface (custom-API GET_CART_QUERY and friends).
    pub token: String,
    #[graphql(name = "voucherCode")]
    pub voucher_code: Option<String>,
    pub voucher: Option<GqlCheckoutVoucher>,
    pub discount: Option<Money>,
    #[graphql(name = "billingAddress")]
    pub billing_address: Option<crate::order::GqlAddress>,
    #[graphql(name = "shippingAddress")]
    pub shipping_address: Option<crate::order::GqlAddress>,
    #[graphql(name = "availableShippingMethods")]
    pub available_shipping_methods: Vec<gen::ShippingMethod>,
    #[graphql(name = "shippingMethods")]
    pub shipping_methods: Vec<gen::ShippingMethod>,
    #[graphql(name = "deliveryMethod")]
    pub delivery_method: Option<GqlCheckoutDelivery>,
    #[graphql(name = "delivery")]
    pub delivery: Option<GqlDelivery>,
    #[graphql(name = "problems")]
    pub problems: Vec<serde_json::Value>,
    #[graphql(name = "subtotalPrice")]
    pub subtotal_price: crate::order::GqlTaxedMoney,
    #[graphql(name = "shippingPrice")]
    pub shipping_price: crate::order::GqlTaxedMoney,
    #[graphql(name = "totalPrice")]
    pub total_price: crate::order::GqlTaxedMoney,
    pub quantity: i32,
    #[graphql(name = "languageCode")]
    pub language_code: String,
    #[graphql(name = "note")]
    pub note: String,
    #[graphql(name = "customerNote")]
    pub customer_note: String,
    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<gen::ShippingMethod>,
    #[graphql(name = "giftCards")]
    pub gift_cards: Vec<gen::GiftCard>,
    #[graphql(name = "taxExemption")]
    pub tax_exemption: bool,
}

#[async_graphql::ComplexObject]
impl GqlCheckout {
    #[graphql(name = "channel")]
    async fn channel(&self, ctx: &Context<'_>) -> Option<gen::Channel> {
        let db = ctx.data_opt::<GqlContext>().and_then(|g| g.db().ok())?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let (id, slug, name, is_active, currency_code, default_country): (
            i32,
            String,
            String,
            bool,
            String,
            String,
        ) = saleor_rustify_db::entities::channel_channel::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::channel_channel::Column::Id)
            .column(saleor_rustify_db::entities::channel_channel::Column::Slug)
            .column(saleor_rustify_db::entities::channel_channel::Column::Name)
            .column(saleor_rustify_db::entities::channel_channel::Column::IsActive)
            .column(saleor_rustify_db::entities::channel_channel::Column::CurrencyCode)
            .column(saleor_rustify_db::entities::channel_channel::Column::DefaultCountry)
            .filter(saleor_rustify_db::entities::channel_channel::Column::Slug.eq(&self.channel))
            .into_tuple()
            .one(db)
            .await
            .ok()
            .flatten()?;
        let mut c = crate::metadata::lit_channel(
            crate::common::gid("Channel", id),
            vec![],
            vec![],
        );
        c.slug = Some(slug);
        c.name = Some(name);
        c.is_active = Some(is_active);
        c.currency_code = Some(currency_code);
        c.default_country = Some(crate::common::GqlCountryDisplay {
            code: default_country.clone(),
            country: default_country,
        });
        Some(c)
    }

    #[graphql(name = "discountName")]
    async fn discount_name(&self) -> Option<String> {
        self.voucher_code.clone()
    }

    #[graphql(name = "created")]
    async fn created(&self, ctx: &Context<'_>) -> Option<chrono::DateTime<chrono::Utc>> {
        let db = ctx.data_opt::<GqlContext>().and_then(|g| g.db().ok())?;
        let tok = Uuid::parse_str(&self.token).ok()?;
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(tok)
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkout::Column::CreatedAt)
            .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .map(|d| d.with_timezone(&chrono::Utc))
    }

    #[graphql(name = "isShippingRequired")]
    async fn is_shipping_required(&self, ctx: &Context<'_>) -> bool {
        let Some(db) = ctx.data_opt::<GqlContext>().and_then(|g| g.db().ok()) else { return false };
        let Ok(tok) = Uuid::parse_str(&self.token) else { return false };
        saleor_rustify_db::checkout_store::checkout_requires_shipping(db, tok).await.unwrap_or(false)
    }

    #[graphql(name = "chargeStatus")]
    async fn charge_status(&self) -> String {
        "NONE".into()
    }

    #[graphql(name = "authorizeStatus")]
    async fn authorize_status(&self) -> String {
        "NONE".into()
    }

    #[graphql(name = "availableCollectionPoints")]
    async fn available_collection_points(&self) -> Vec<gen::Warehouse> {
        vec![]
    }

    #[graphql(name = "availablePaymentGateways")]
    async fn available_payment_gateways(&self) -> Vec<gen::PaymentGateway> {
        vec![]
    }

    #[graphql(name = "metadata")]
    async fn metadata(&self) -> Vec<crate::common::MetadataItem> {
        vec![]
    }

    #[graphql(name = "user")]
    async fn user(&self, ctx: &Context<'_>) -> Option<gen::User> {
        let db = ctx.data_opt::<GqlContext>().and_then(|g| g.db().ok())?;
        let tok = Uuid::parse_str(&self.token).ok()?;
        use sea_orm::{EntityTrait, QuerySelect};
        let uid: Option<i32> = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(tok)
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkout::Column::UserId)
            .into_tuple::<Option<i32>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten();
        let uid = uid?;
        crate::account::assemble_user(db, uid, &uid.to_string()).await.ok()
    }
}

/// Saleor `checkoutComplete` payload shape (custom-API reconciliation reads
/// `.order` + `.errors`; `confirmationNeeded` is always false — this backend
/// has no redirect/3DS step, coverage is prepaid via transactionCreate).
#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutCompleteOrder {
    pub id: ID,
    pub number: String,
    pub status: String,
    pub token: String,
    pub origin: String,
    pub original: Option<ID>,
    #[graphql(name = "authorizeStatus")]
    pub authorize_status: String,
    #[graphql(name = "chargeStatus")]
    pub charge_status: String,
    pub total: crate::order::GqlTaxedMoney,
    #[graphql(name = "undiscountedTotal")]
    pub undiscounted_total: crate::order::GqlTaxedMoney,
    pub subtotal: crate::order::GqlTaxedMoney,
    #[graphql(name = "deliveryMethod")]
    pub delivery_method: Option<GqlCheckoutDelivery>,
    #[graphql(name = "shippingMethod")]
    pub shipping_method: Option<gen::ShippingMethod>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutComplete")]
pub struct GqlCheckoutCompletePayload {
    pub order: Option<gen::Order>,
    #[graphql(name = "confirmationNeeded")]
    pub confirmation_needed: bool,
    #[graphql(name = "confirmationData")]
    pub confirmation_data: Option<serde_json::Value>,
    pub errors: Vec<GqlCheckoutError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutLinesDelete")]
pub struct GqlCheckoutLinesDelete {
    pub checkout: Option<GqlCheckout>,
    pub errors: Vec<GqlCheckoutError>,
}

fn ckperr(message: String) -> GqlCheckoutError {
    GqlCheckoutError {
        field: None,
        message: Some(message),
        code: None,
        variants: None,
        lines: vec![],
        address_type: None,
        promo_code_details: None,
    }
}

/// Coded checkout failure (Saleor `CheckoutErrorCode` names). The custom
/// API's `classifyCheckoutErrors` keys off `code`, so validation failures
/// must carry one — never collapse to `ckerr` on the write path.
fn ckerr_code(message: String, code: &str) -> GqlCheckoutError {
    GqlCheckoutError {
        field: None,
        message: Some(message),
        code: Some(code.to_string()),
        variants: None,
        lines: vec![],
        address_type: None,
        promo_code_details: None,
    }
}

fn ckerr_code_variants(message: String, code: &str, variants: Vec<ID>) -> GqlCheckoutError {
    GqlCheckoutError {
        field: None,
        message: Some(message),
        code: Some(code.to_string()),
        variants: if variants.is_empty() { None } else { Some(variants) },
        lines: vec![],
        address_type: None,
        promo_code_details: None,
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "DeliveryOptionsCalculateError")]
pub struct GqlDeliveryOptionsCalculateError {
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutPaymentCreate")]
pub struct GqlCheckoutPaymentCreate {
    pub checkout: Option<GqlCheckout>,
    pub payment: Option<gen::Payment>,
    pub errors: Vec<GqlCheckoutError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutCreateFromOrderUnavailableVariant")]
pub struct GqlUnavailableVariant {
    pub message: Option<String>,
    pub code: Option<String>,
    #[graphql(name = "variantId")]
    pub variant_id: Option<ID>,
    #[graphql(name = "lineId")]
    pub line_id: Option<ID>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutCreateFromOrder")]
pub struct GqlCheckoutCreateFromOrder {
    #[graphql(name = "unavailableVariants")]
    pub unavailable_variants: Vec<GqlUnavailableVariant>,
    pub checkout: Option<GqlCheckout>,
    pub errors: Vec<GqlCheckoutError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CollectionPoint")]
pub struct GqlCollectionPoint {
    pub id: ID,
    pub name: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "DeliveryOptionsCalculate")]
pub struct GqlDeliveryOptionsCalculate {
    pub deliveries: Vec<GqlDelivery>,
    pub errors: Vec<GqlDeliveryOptionsCalculateError>,
}

/// Legacy payment row → node (gateway/total/capture state).
fn assemble_legacy_payment(
    row: saleor_rustify_db::entities::payment_payment::Model,
) -> gen::Payment {
    let cur = row.currency.clone();
    gen::Payment {
        id: Some(ID(crate::common::gid("Payment", row.id))),
        private_metadata: vec![],
        metadata: vec![],
        gateway: Some(row.gateway.clone()),
        is_active: Some(row.is_active),
        modified: Some(row.modified_at.into()),
        payment_method_type: Some(row.payment_method_type.clone()),
        actions: vec![],
        total: Some(Money {
            amount: row.total.to_string().parse::<f64>().unwrap_or(0.0),
            currency: cur.clone(),
            fraction_digits: None,
        }),
        captured_amount: Some(Money {
            amount: row.captured_amount.to_string().parse::<f64>().unwrap_or(0.0),
            currency: cur,
            fraction_digits: None,
        }),
        transactions: vec![],
        available_capture_amount: None,
        available_refund_amount: None,
    }
}

fn taxed(amount: rust_decimal::Decimal, currency: &str) -> crate::order::GqlTaxedMoney {
    let m = Money {
        amount: amount.to_string().parse::<f64>().unwrap_or(0.0),
        currency: currency.to_string(),
        fraction_digits: None,
    };
    crate::order::GqlTaxedMoney {
        gross: m.clone(),
        net: m,
        tax: None,
        currency: Some(currency.to_string()),
    }
}

/// Replay response for a checkout token whose order was already minted.
/// Checks the channel is still active (Django raises CHANNEL_INACTIVE before
/// returning the existing order) and returns the order's real totals.
async fn replay_completed_order(
    db: &sea_orm::DatabaseConnection,
    token: Uuid,
) -> Result<Option<std::result::Result<gen::Order, Vec<GqlCheckoutError>>>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let row = saleor_rustify_db::entities::order_order::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::order_order::Column::Id)
        .column(saleor_rustify_db::entities::order_order::Column::Number)
        .column(saleor_rustify_db::entities::order_order::Column::Status)
        .column(saleor_rustify_db::entities::order_order::Column::SubtotalNetAmount)
        .column(saleor_rustify_db::entities::order_order::Column::SubtotalGrossAmount)
        .column(saleor_rustify_db::entities::order_order::Column::TotalNetAmount)
        .column(saleor_rustify_db::entities::order_order::Column::TotalGrossAmount)
        .column(saleor_rustify_db::entities::order_order::Column::UndiscountedTotalNetAmount)
        .column(saleor_rustify_db::entities::order_order::Column::UndiscountedTotalGrossAmount)
        .column(saleor_rustify_db::entities::order_order::Column::Currency)
        .column(saleor_rustify_db::entities::order_order::Column::ChannelId)
        .filter(
            saleor_rustify_db::entities::order_order::Column::CheckoutToken
                .eq(token.to_string()),
        )
        .into_tuple::<(Uuid, i32, String, rust_decimal::Decimal, rust_decimal::Decimal, rust_decimal::Decimal, rust_decimal::Decimal, rust_decimal::Decimal, rust_decimal::Decimal, String, i32)>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some((
        oid,
        number,
        status,
        sub_net,
        sub_gross,
        total_net,
        total_gross,
        und_net,
        und_gross,
        currency,
        channel_id,
    )) = row
    else {
        return Ok(None);
    };
    let taxed_pair = |gross: rust_decimal::Decimal, net: rust_decimal::Decimal| {
        let g = Money {
            amount: gross.to_string().parse::<f64>().unwrap_or(0.0),
            currency: currency.clone(),
            fraction_digits: None,
        };
        let n = Money {
            amount: net.to_string().parse::<f64>().unwrap_or(0.0),
            currency: currency.clone(),
            fraction_digits: None,
        };
        crate::order::GqlTaxedMoney {
            gross: g,
            net: n,
            tax: None,
            currency: Some(currency.clone()),
        }
    };
    let active: bool = saleor_rustify_db::entities::channel_channel::Entity::find_by_id(channel_id)
        .select_only()
        .column(saleor_rustify_db::entities::channel_channel::Column::IsActive)
        .into_tuple::<bool>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .unwrap_or(false);
    if !active {
        return Ok(Some(Err(ckerr_at(
            "channel",
            "Cannot complete checkout with inactive channel.".into(),
            "CHANNEL_INACTIVE",
        ))));
    }
    let _ = (number, status, taxed_pair(total_gross, total_net), taxed_pair(und_gross, und_net), taxed_pair(sub_gross, sub_net));
    let Some(order) = crate::order::order_view(db, oid).await? else {
        return Ok(None);
    };
    Ok(Some(Ok(order)))
}

pub(crate) fn to_gql_checkout(
    co: &saleor_rustify_db::entities::checkout_checkout::Model,
    lines: &[saleor_rustify_db::entities::checkout_checkoutline::Model],
    channel: &str,
) -> GqlCheckout {
    let d = saleor_rustify_db::checkout_store::to_domain(co, lines, channel);
    let total = Money {
        amount: co.total_gross_amount.to_string().parse::<f64>().unwrap_or(0.0),
        currency: co.currency.clone(),
        fraction_digits: None,
    };
    let total_qty: i32 = d.lines.iter().map(|l| l.quantity).sum();
    GqlCheckout {
        id: ID(crate::common::gid("Checkout", &d.id)),
        channel: d.channel,
        email: d.email,
        currency: d.currency.clone(),
        total: total.clone(),
        lines: lines
            .iter()
            .map(|l| {
                let eff_unit = l.price_override.unwrap_or(l.undiscounted_unit_price_amount);
                let tot = if l.is_gift {
                    rust_decimal::Decimal::ZERO
                } else {
                    eff_unit * rust_decimal::Decimal::from(l.quantity)
                };
                let currency = l.currency.clone();
                let unit_display = if l.is_gift { rust_decimal::Decimal::ZERO } else { eff_unit };
                let u_taxed = taxed(unit_display, &currency);
                let _ = eff_unit;
                let t_taxed = taxed(tot, &currency);
                let prior_unit = l.prior_unit_price_amount.map(|p| Money {
                    amount: p.to_string().parse::<f64>().unwrap_or(0.0),
                    currency: currency.clone(),
                    fraction_digits: None,
                });
                let prior_total = l.prior_unit_price_amount.map(|p| Money {
                    amount: (p * rust_decimal::Decimal::from(l.quantity))
                        .to_string()
                        .parse::<f64>()
                        .unwrap_or(0.0),
                    currency: currency.clone(),
                    fraction_digits: None,
                });
                GqlCheckoutLine {
                    id: ID(crate::common::gid("CheckoutLine", l.id)),
                    variant_id: ID(crate::common::gid("ProductVariant", l.variant_id)),
                    quantity: l.quantity,
                    unit_price: u_taxed,
                    total_price: t_taxed,
                    undiscounted_unit_price: Money {
                        amount: eff_unit.to_string().parse::<f64>().unwrap_or(0.0),
                        currency: currency.clone(),
                        fraction_digits: None,
                    },
                    undiscounted_total_price: Money {
                        amount: (eff_unit * rust_decimal::Decimal::from(l.quantity))
                            .to_string()
                            .parse::<f64>()
                            .unwrap_or(0.0),
                        currency: currency.clone(),
                        fraction_digits: None,
                    },
                    prior_total_price: prior_total,
                    prior_unit_price: prior_unit,
                    price_override_reason: l.price_override_reason.clone(),
                    is_gift: l.is_gift,
                    variant: None,
                }
            })
            .collect(),
        token: d.id,
        voucher_code: co.voucher_code.clone(),
        voucher: None,
        discount: Some(Money {
            amount: co.discount_amount.to_string().parse::<f64>().unwrap_or(0.0),
            currency: co.currency.clone(),
            fraction_digits: None,
        }),
        billing_address: None,
        shipping_address: None,
        available_shipping_methods: vec![],
        shipping_methods: vec![],
        delivery_method: None,
        delivery: None,
        problems: vec![],
        subtotal_price: taxed(co.subtotal_gross_amount, &co.currency),
        shipping_price: taxed(co.shipping_price_gross_amount, &co.currency),
        total_price: taxed(co.total_gross_amount, &co.currency),
        quantity: total_qty,
        language_code: co.language_code.to_uppercase(),
        note: co.note.clone(),
        customer_note: co.note.clone(),
        shipping_method: None,
        gift_cards: vec![],
        tax_exemption: co.tax_exemption,
    }
}

#[derive(InputObject)]
pub struct AddLineInput {
    pub variant_id: ID,
    pub quantity: i32,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutLineEdge {
    pub node: Option<GqlCheckoutLine>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutLineConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlCheckoutLineEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: crate::common::PageInfo,
}

#[derive(SimpleObject, Clone)]
pub struct AgentCheckoutResult {
    pub checkout: GqlCheckout,
    pub notes: Vec<String>,
    pub questions: Vec<String>,
}

/// Saleor new-checkout-API error shape (field/message/code-as-string).
/// `variants` carries the offending variant ids for stock/availability
/// failures (the custom API reads `errors { ... variants }` on create).
#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutError {
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
    pub variants: Option<Vec<ID>>,
    pub lines: Vec<ID>,
    #[graphql(name = "addressType")]
    pub address_type: Option<String>,
    #[graphql(name = "promoCodeDetails")]
    pub promo_code_details: Option<gen::PromoCodeRejectionDetails>,
}

macro_rules! new_api_payload {
    ($name:ident) => {
        #[derive(SimpleObject, Clone)]
        pub struct $name {
            pub checkout: Option<GqlCheckout>,
            pub errors: Vec<GqlCheckoutError>,
        }
    };
}

new_api_payload!(CheckoutCreate);
new_api_payload!(CheckoutLinesAdd);
new_api_payload!(CheckoutLinesUpdate);
new_api_payload!(CheckoutLineDelete);
new_api_payload!(CheckoutDelete);
new_api_payload!(CheckoutEmailUpdate);
new_api_payload!(CheckoutCustomerAttach);
new_api_payload!(CheckoutCustomerDetach);
new_api_payload!(CheckoutCustomerNoteUpdate);
new_api_payload!(CheckoutShippingAddressUpdate);
new_api_payload!(CheckoutBillingAddressUpdate);
new_api_payload!(CheckoutShippingMethodUpdate);
new_api_payload!(CheckoutDeliveryMethodUpdate);
new_api_payload!(CheckoutLanguageCodeUpdate);
new_api_payload!(CheckoutAddPromoCode);
new_api_payload!(CheckoutRemovePromoCode);

#[derive(InputObject)]
pub struct CheckoutCreateInput {
    pub channel: Option<String>,
    pub lines: Vec<gen::CheckoutLineInput>,
    pub email: Option<String>,
    #[graphql(name = "shippingAddress")]
    pub shipping_address: Option<gen::AddressInput>,
    #[graphql(name = "billingAddress")]
    pub billing_address: Option<gen::AddressInput>,
    #[graphql(name = "languageCode")]
    pub language_code: Option<gen::LanguageCodeEnum>,
    #[graphql(name = "saveShippingAddress")]
    pub save_shipping_address: Option<bool>,
    #[graphql(name = "saveBillingAddress")]
    pub save_billing_address: Option<bool>,
    #[graphql(name = "validationRules")]
    pub validation_rules: Option<gen::CheckoutValidationRules>,
    pub metadata: Option<Vec<crate::common::MetadataInput>>,
    #[graphql(name = "privateMetadata")]
    pub private_metadata: Option<Vec<crate::common::MetadataInput>>,
}

fn ckerr(message: String) -> Vec<GqlCheckoutError> {
    vec![GqlCheckoutError {
        field: None,
        message: Some(message),
        code: None,
        variants: None,
        lines: vec![],
        address_type: None,
        promo_code_details: None,
    }]
}

fn ckerrs(message: String, code: &str) -> Vec<GqlCheckoutError> {
    vec![ckerr_code(message, code)]
}

fn ckerr_promo(
    field: &str,
    message: String,
    code: &str,
    rejection: &saleor_rustify_db::PromoRejection,
) -> Vec<GqlCheckoutError> {
    let min_spent = rejection.min_spent_amount.map(|a| Money {
        amount: a.to_string().parse::<f64>().unwrap_or(0.0),
        currency: rejection.min_spent_currency.clone().unwrap_or_default(),
        fraction_digits: None,
    });
    vec![GqlCheckoutError {
        field: Some(field.to_string()),
        message: Some(message),
        code: Some(code.to_string()),
        variants: None,
        lines: vec![],
        address_type: None,
        promo_code_details: Some(gen::PromoCodeRejectionDetails {
            reason: Some(rejection.reason.to_string()),
            min_spent,
            min_checkout_items_quantity: rejection.min_checkout_items_quantity,
        }),
    }]
}

fn ckerr_invalid_promo_not_found() -> Vec<GqlCheckoutError> {
    ckerr_promo(
        "promoCode",
        "Promo code is invalid".to_string(),
        "INVALID",
        &saleor_rustify_db::PromoRejection {
            reason: "NOT_FOUND",
            min_spent_amount: None,
            min_spent_currency: None,
            min_checkout_items_quantity: None,
        },
    )
}

fn ckerr_at(field: &str, message: String, code: &str) -> Vec<GqlCheckoutError> {
    vec![GqlCheckoutError {
        field: Some(field.to_string()),
        message: Some(message),
        code: Some(code.to_string()),
        variants: None,
        lines: vec![],
        address_type: None,
        promo_code_details: None,
    }]
}

/// Resolve the checkout token from the new-API id soup (`id` preferred,
/// deprecated `checkoutId`/`token` honored).
fn resolve_token(
    id: Option<ID>,
    checkout_id: Option<ID>,
    token: Option<String>,
) -> std::result::Result<Uuid, String> {
    for cand in [id, checkout_id] {
        if let Some(i) = cand {
            if let Some(t) = crate::common::parse_uuid_gid(&i.0) {
                return Ok(t);
            }
        }
    }
    if let Some(t) = token.and_then(|s| s.parse::<Uuid>().ok()) {
        return Ok(t);
    }
    Err("checkout id is required".to_string())
}

fn parse_price(p: &Option<gen::GenPositiveDecimal>) -> Option<rust_decimal::Decimal> {
    p.as_ref().and_then(|g| g.0.parse().ok())
}

/// Checkout line price override is restricted to apps with HANDLE_CHECKOUTS.
async fn price_override_allowed(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> Result<bool> {
    let token = match crate::account::bearer_token(ctx) {
        Ok(t) => t,
        Err(_) => return Ok(false),
    };
    let app = saleor_rustify_db::apps::verify_app_token(db, &token)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    match app {
        Some(a) => {
            let grants = saleor_rustify_db::apps::app_permissions(db, a.app_id)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if grants.iter().any(|g| g == "handle_checkouts") {
                Ok(true)
            } else {
                Err(crate::common::permission_denied_msg(
                    "Setting the custom price is allowed only for apps with `MANAGE_CHECKOUTS` permission.",
                ))
            }
        }
        None => Err(crate::common::permission_denied_msg(
            "Setting the custom price is allowed only for apps with `MANAGE_CHECKOUTS` permission.",
        )),
    }
}

async fn is_app_handle_checkouts(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> bool {
    let Ok(token) = crate::account::bearer_token(ctx) else {
        return false;
    };
    let Ok(Some(a)) = saleor_rustify_db::apps::verify_app_token(db, &token).await else {
        return false;
    };
    saleor_rustify_db::apps::app_permissions(db, a.app_id)
        .await
        .map(|g| g.iter().any(|x| x == "handle_checkouts"))
        .unwrap_or(false)
}

async fn prior_prices_for(
    db: &sea_orm::DatabaseConnection,
    channel_id: i32,
    vids: &[i32],
) -> HashMap<i32, rust_decimal::Decimal> {
    use saleor_rustify_db::entities::product_productvariantchannellisting;
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let mut out = HashMap::new();
    if vids.is_empty() {
        return out;
    }
    if let Ok(rows) = product_productvariantchannellisting::Entity::find()
        .select_only()
        .column(product_productvariantchannellisting::Column::VariantId)
        .column(product_productvariantchannellisting::Column::PriorPriceAmount)
        .filter(product_productvariantchannellisting::Column::VariantId.is_in(vids.to_vec()))
        .filter(product_productvariantchannellisting::Column::ChannelId.eq(channel_id))
        .into_tuple::<(i32, Option<rust_decimal::Decimal>)>()
        .all(db)
        .await
    {
        for (vid, prior) in rows {
            if let Some(p) = prior {
                out.insert(vid, p);
            }
        }
    }
    out
}

fn metadata_items_to_value(items: &[crate::common::MetadataInput]) -> serde_json::Value {
    let mut map = serde_json::Map::new();
    for m in items {
        map.insert(m.key.clone(), serde_json::Value::String(m.value.clone()));
    }
    serde_json::Value::Object(map)
}

fn invalid_gid_error(field: &str, invalid: &[String], code: &str) -> GqlCheckoutError {
    let list = invalid
        .iter()
        .map(|s| format!("'{s}'"))
        .collect::<Vec<_>>()
        .join(", ");
    let _ = list;
    ckerr_at(
        field,
        format!(
            "Could not resolve to a node with the global id list of '['{}']'.",
            invalid.join("', '")
        ),
        code,
    )
    .remove(0)
}

struct CheckoutLoadOpts {
    skip_refresh: bool,
    lines: bool,
    line_variants: bool,
    billing_address: bool,
    shipping_address: bool,
    shipping: bool,
    gift_cards: bool,
}

impl CheckoutLoadOpts {
    fn full() -> Self {
        Self {
            skip_refresh: false,
            lines: true,
            line_variants: true,
            billing_address: true,
            shipping_address: true,
            shipping: true,
            gift_cards: true,
        }
    }

    fn from_ctx(ctx: &Context<'_>, skip_refresh: bool) -> Self {
        let co = ctx.look_ahead().field("checkout");
        if !co.exists() {
            let mut o = Self::full();
            o.skip_refresh = skip_refresh;
            return o;
        }
        let lines_sel = co.field("lines");
        let lines = lines_sel.exists();
        let line_variants = lines && lines_sel.field("variant").exists();
        let shipping = co.field("availableShippingMethods").exists()
            || co.field("shippingMethods").exists()
            || co.field("shippingMethod").exists()
            || co.field("deliveryMethod").exists()
            || co.field("delivery").exists();
        let gift_cards = co.field("giftCards").exists() || co.field("totalPrice").exists();
        Self {
            skip_refresh,
            lines,
            line_variants,
            billing_address: co.field("billingAddress").exists(),
            shipping_address: co.field("shippingAddress").exists(),
            shipping,
            gift_cards,
        }
    }
}

async fn load_gql(db: &sea_orm::DatabaseConnection, token: Uuid, ch: &str) -> Result<GqlCheckout> {
    assemble_full_checkout(db, token, ch).await
}

async fn load_gql_ctx(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    token: Uuid,
    ch: &str,
    skip_refresh: bool,
) -> Result<GqlCheckout> {
    assemble_full_checkout_opts(db, token, ch, CheckoutLoadOpts::from_ctx(ctx, skip_refresh)).await
}

/// Saleor write-path validation for checkout lines: thin GraphQL map
/// over the shared [`checkout_store::validate_lines`] choke point (same
/// checks serve gRPC writers). Returns a coded error (never codeless)
/// with the offending variant ids attached.
#[allow(dead_code)]
async fn validate_checkout_lines(
    db: &sea_orm::DatabaseConnection,
    ch_id: i32,
    items: &[(i32, i32)],
) -> std::result::Result<(), GqlCheckoutError> {
    validate_checkout_lines_ext(db, ch_id, items, true, None).await
}

async fn validate_checkout_lines_ext(
    db: &sea_orm::DatabaseConnection,
    ch_id: i32,
    items: &[(i32, i32)],
    allow_cc: bool,
    country: Option<&str>,
) -> std::result::Result<(), GqlCheckoutError> {
    match saleor_rustify_db::checkout_store::validate_lines_ext(db, ch_id, items, allow_cc, country).await {
        Ok(()) => Ok(()),
        Err(inv) => {
            let quantity_field = matches!(
                inv.code,
                "INSUFFICIENT_STOCK" | "ZERO_QUANTITY" | "QUANTITY_GREATER_THAN_LIMIT"
            );
            let mut e = ckerr_code_variants(
                inv.message,
                inv.code,
                if quantity_field {
                    vec![]
                } else {
                    inv.variants
                        .into_iter()
                        .map(|v| ID(crate::common::gid("ProductVariant", v)))
                        .collect()
                },
            );
            if quantity_field {
                e.field = Some("quantity".into());
                e.variants = None;
            } else if matches!(inv.code, "UNAVAILABLE_VARIANT_IN_CHANNEL" | "PRODUCT_NOT_PUBLISHED" | "PRODUCT_UNAVAILABLE_FOR_PURCHASE") {
                e.field = Some("lines".into());
            } else {
                e.field = Some("lines".into());
            }
            Err(e)
        }
    }
}

/// Voucher summary for the checkout response (code → voucher + channel
/// listing value). Codes/types are uppercased to Saleor enum wire names.
async fn voucher_summary(
    db: &sea_orm::DatabaseConnection,
    code: &str,
    ch_id: i32,
) -> Option<GqlCheckoutVoucher> {
    use saleor_rustify_db::entities::{
        discount_voucher, discount_voucherchannellisting, discount_vouchercode,
    };
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let code_row = discount_vouchercode::Entity::find()
        .filter(discount_vouchercode::Column::Code.eq(code))
        .one(db)
        .await
        .ok()??;
    let v = discount_voucher::Entity::find_by_id(code_row.voucher_id)
        .one(db)
        .await
        .ok()??;
    let listing = discount_voucherchannellisting::Entity::find()
        .filter(discount_voucherchannellisting::Column::VoucherId.eq(v.id))
        .filter(discount_voucherchannellisting::Column::ChannelId.eq(ch_id))
        .one(db)
        .await
        .ok()??;
    Some(GqlCheckoutVoucher {
        id: ID(crate::common::gid("Voucher", v.id)),
        code: code.to_string(),
        name: v.name.clone(),
        voucher_type: v.r#type.to_uppercase(),
        discount_value_type: v.discount_value_type.to_uppercase(),
        discount_value: listing.discount_value.to_string(),
    })
}

/// Full Saleor-compat checkout assembly: voucher, addresses, shipping
/// methods, delivery method, priced lines with variant data.
async fn assemble_full_checkout(
    db: &sea_orm::DatabaseConnection,
    token: Uuid,
    ch: &str,
) -> Result<GqlCheckout> {
    assemble_full_checkout_opts(db, token, ch, CheckoutLoadOpts::full()).await
}

async fn assemble_full_checkout_opts(
    db: &sea_orm::DatabaseConnection,
    token: Uuid,
    ch: &str,
    opts: CheckoutLoadOpts,
) -> Result<GqlCheckout> {
    use saleor_rustify_db::entities::{
        account_address, product_product, product_productmedia, product_productvariant,
        shipping_shippingmethod, shipping_shippingmethodchannellisting, warehouse_stock,
    };
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    // Ensure active promotions and totals are refreshed in real time
    if !opts.skip_refresh {
        let _ = saleor_rustify_db::checkout_store::refresh_checkout_discounts_and_totals(db, token).await;
    }
    let (co, lines) = saleor_rustify_db::checkout_store::load_checkout(db, token)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("checkout not found"))?;
    let mut out = to_gql_checkout(&co, &lines, ch);
    // Line-level discounts (catalogue promotions / product vouchers) reduce
    // the line's payable unit/total price while keeping undiscounted fields.
    if opts.lines && !lines.is_empty() {
        use saleor_rustify_db::entities::discount_checkoutlinediscount as ld;
        let ids: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
        let rows = ld::Entity::find()
            .filter(ld::Column::LineId.is_in(ids.clone()))
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let mut disc: HashMap<Uuid, rust_decimal::Decimal> = HashMap::new();
        for r in rows {
            if let Some(lid) = r.line_id {
                *disc.entry(lid).or_insert(rust_decimal::Decimal::ZERO) += r.amount_value;
            }
        }
        // Payable after line discounts, then distribute order-level discount.
        let mut payable: HashMap<Uuid, rust_decimal::Decimal> = HashMap::new();
        let mut payable_sum = rust_decimal::Decimal::ZERO;
        for line in lines.iter() {
            if line.is_gift || line.quantity <= 0 {
                continue;
            }
            let eff_unit = line.price_override.unwrap_or(line.undiscounted_unit_price_amount);
            let d = disc.get(&line.id).copied().unwrap_or(rust_decimal::Decimal::ZERO);
            let p = (eff_unit * rust_decimal::Decimal::from(line.quantity) - d).max(rust_decimal::Decimal::ZERO);
            payable.insert(line.id, p);
            payable_sum += p;
        }
        let order_discount = co.discount_amount.max(rust_decimal::Decimal::ZERO);
        for (line, gline) in lines.iter().zip(out.lines.iter_mut()) {
            if line.is_gift || line.quantity <= 0 {
                continue;
            }
            let mut gross = payable.get(&line.id).copied().unwrap_or(rust_decimal::Decimal::ZERO);
            if order_discount > rust_decimal::Decimal::ZERO && payable_sum > rust_decimal::Decimal::ZERO {
                let share = order_discount * gross / payable_sum;
                gross = (gross - share).max(rust_decimal::Decimal::ZERO);
            }
            let eff_unit = line.price_override.unwrap_or(line.undiscounted_unit_price_amount);
            let d = disc.get(&line.id).copied().unwrap_or(rust_decimal::Decimal::ZERO);
            if d > rust_decimal::Decimal::ZERO || order_discount > rust_decimal::Decimal::ZERO {
                let unit = gross / rust_decimal::Decimal::from(line.quantity);
                gline.unit_price = taxed(unit, &line.currency);
                gline.total_price = taxed(gross, &line.currency);
            }
            let _ = eff_unit;
        }
    }
    // Voucher.
    if let Some(code) = co.voucher_code.clone().filter(|c| !c.is_empty()) {
        out.voucher = voucher_summary(db, &code, co.channel_id).await;
    }
    // Addresses.
    for (want, aid, slot) in [
        (opts.billing_address, co.billing_address_id, &mut out.billing_address),
        (opts.shipping_address, co.shipping_address_id, &mut out.shipping_address),
    ] {
        if want {
            if let Some(id) = aid {
                if let Ok(Some(row)) = account_address::Entity::find_by_id(id).one(db).await {
                    *slot = Some(crate::account::to_gql_address(&row));
                }
            }
        }
    }
    // Shipping methods with a listing on this channel.
    if opts.shipping {
    let listings = shipping_shippingmethodchannellisting::Entity::find()
        .filter(shipping_shippingmethodchannellisting::Column::ChannelId.eq(co.channel_id))
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mids: Vec<i32> = listings.iter().map(|l| l.shipping_method_id).collect();
    let methods = if mids.is_empty() {
        vec![]
    } else {
        shipping_shippingmethod::Entity::find()
            .filter(shipping_shippingmethod::Column::Id.is_in(mids))
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
    };
    let mname: std::collections::HashMap<i32, String> =
        methods.into_iter().map(|m| (m.id, m.name)).collect();
    out.available_shipping_methods = listings
        .into_iter()
        .map(|l| gen::ShippingMethod {
            id: Some(ID(crate::common::gid(
                "ShippingMethod",
                l.shipping_method_id,
            ))),
            private_metadata: vec![],
            metadata: vec![],
            name: mname.get(&l.shipping_method_id).cloned(),
            price: Some(crate::common::Money {
                amount: l.price_amount.to_string().parse::<f64>().unwrap_or(0.0),
                currency: l.currency.clone(),
                fraction_digits: None,
            }),
            active: Some(true),
            message: None,
            minimum_order_price: None,
            minimum_delivery_days: None,
        })
        .collect();
    // Delivery method + legacy `shippingMethod` (also inspect `assigned_delivery` row
    // because Saleor 3.23 stores built-in shipping methods on `checkout_checkoutdelivery`).
    let mut resolved_shipping_mid = co.shipping_method_id;
    let mut resolved_shipping_name = co.shipping_method_name.clone();
    if resolved_shipping_mid.is_none() {
        if let Some(did) = co.assigned_delivery_id {
            if let Ok(Some(del)) =
                saleor_rustify_db::entities::checkout_checkoutdelivery::Entity::find_by_id(did)
                    .one(db)
                    .await
            {
                if let Some(bmid) = del.built_in_shipping_method_id {
                    resolved_shipping_mid = Some(bmid);
                    if resolved_shipping_name.is_none() {
                        resolved_shipping_name = Some(del.name);
                    }
                }
            }
        }
    }
    if let Some(mid) = resolved_shipping_mid {
        let mid_gid = crate::common::gid("ShippingMethod", mid);
        let matched = out
            .shipping_methods
            .iter()
            .find(|s| s.id.as_ref().map(|i| i.0.as_str()) == Some(mid_gid.as_str()));
        let name = mname
            .get(&mid)
            .cloned()
            .or_else(|| matched.and_then(|s| s.name.clone()))
            .or(resolved_shipping_name);
        let price = matched.and_then(|s| s.price.clone()).or_else(|| {
            Some(Money {
                amount: co
                    .shipping_price_gross_amount
                    .to_string()
                    .parse::<f64>()
                    .unwrap_or(0.0),
                currency: co.currency.clone(),
                fraction_digits: None,
            })
        });
        let sm = gen::ShippingMethod {
            id: Some(ID(mid_gid)),
            private_metadata: vec![],
            metadata: vec![],
            name,
            price,
            active: Some(true),
            message: None,
            minimum_order_price: None,
            minimum_delivery_days: None,
        };
        out.shipping_method = Some(sm.clone());
        out.delivery_method = Some(GqlCheckoutDelivery::ShippingMethod(Box::new(sm)));
    } else if let Some(wid) = co.collection_point_id {
        out.shipping_method = None;
        out.delivery_method = Some(GqlCheckoutDelivery::Warehouse(Box::new(
            gen::Warehouse {
                id: Some(ID(crate::common::gid("Warehouse", wid))),
                private_metadata: vec![],
                metadata: vec![],
                name: None,
                slug: None,
                email: None,
                is_private: None,
                address: None,
                click_and_collect_option: None,
                company_name: None,
                external_reference: None,
            },
        )));
    }
    }
    // Gift cards attached to this checkout + subtract from totalPrice (clamped at 0).
    if opts.gift_cards {
    if let Ok(cards) = saleor_rustify_db::giftcards::checkout_cards(db, co.token).await {
        if !cards.is_empty() {
            let mut gc_total = rust_decimal::Decimal::ZERO;
            out.gift_cards = cards
                .into_iter()
                .map(|c| {
                    gc_total += c.current_balance_amount;
                    let last4 = c
                        .code
                        .chars()
                        .rev()
                        .take(4)
                        .collect::<String>()
                        .chars()
                        .rev()
                        .collect::<String>();
                    gen::GiftCard {
                        id: Some(ID(crate::common::gid("GiftCard", c.id))),
                        private_metadata: vec![],
                        metadata: vec![],
                        display_code: Some(last4.clone()),
                        last4_code_chars: Some(last4),
                        code: Some(c.code),
                        created: Some(c.created_at.into()),
                        created_by: None,
                        created_by_email: c.created_by_email,
                        assigned_to: None,
                        assigned_to_email: c.assigned_to_email,
                        last_used_on: c.last_used_on.map(|d| d.into()),
                        expiry_date: c
                            .expiry_date
                            .and_then(|d| d.and_hms_opt(0, 0, 0))
                            .map(|dt| chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(dt, chrono::Utc)),
                        app: None,
                        product: None,
                        events: vec![],
                        tags: vec![],
                        bought_in_channel: None,
                        is_active: Some(c.is_active),
                        initial_balance: Some(crate::common::Money {
                            amount: c.initial_balance_amount.to_string().parse::<f64>().unwrap_or(0.0),
                            currency: c.currency.clone(),
                            fraction_digits: None,
                        }),
                        current_balance: Some(crate::common::Money {
                            amount: c.current_balance_amount.to_string().parse::<f64>().unwrap_or(0.0),
                            currency: c.currency.clone(),
                            fraction_digits: None,
                        }),
                    }
                })
                .collect();
            let total_after = (co.total_gross_amount - gc_total).max(rust_decimal::Decimal::ZERO);
            out.total_price = taxed(total_after, &co.currency);
        }
    }
    }
    out.shipping_methods = out.available_shipping_methods.clone();
    out.delivery = if opts.shipping {
        co.assigned_delivery_id.map(|did| GqlDelivery {
            id: ID(crate::common::gid("CheckoutDelivery", did)),
            shipping_method: co.shipping_method_id.map(|mid| gen::ShippingMethod {
                id: Some(ID(crate::common::gid("ShippingMethod", mid))),
                private_metadata: vec![],
                metadata: vec![],
                name: co.shipping_method_name.clone(),
                price: None,
                active: Some(true),
                message: None,
                minimum_order_price: None,
                minimum_delivery_days: None,
            }),
        })
    } else {
        None
    };
    // Line variant data (batched).
    if opts.line_variants && !lines.is_empty() {
        let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
        let vars = product_productvariant::Entity::find()
            .filter(product_productvariant::Column::Id.is_in(vids.clone()))
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let pids: Vec<i32> = vars.iter().map(|v| v.product_id).collect();
        let prods = if pids.is_empty() {
            vec![]
        } else {
            product_product::Entity::find()
                .filter(product_product::Column::Id.is_in(pids.clone()))
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        let pname: std::collections::HashMap<i32, String> =
            prods.into_iter().map(|p| (p.id, p.name)).collect();
        let thumbs: std::collections::HashMap<i32, (String, String)> = if pids.is_empty() {
            Default::default()
        } else {
            use sea_orm::QueryOrder;
            let rows = product_productmedia::Entity::find()
                .filter(product_productmedia::Column::ProductId.is_in(pids))
                .order_by_asc(product_productmedia::Column::SortOrder)
                .order_by_asc(product_productmedia::Column::Id)
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let mut m = std::collections::HashMap::new();
            for r in rows {
                if let Some(pid) = r.product_id {
                    m.entry(pid).or_insert_with(|| {
                        (
                            crate::common::media_url(r.image.as_deref().unwrap_or_default()),
                            r.alt.clone(),
                        )
                    });
                }
            }
            m
        };
        let stock_rows = warehouse_stock::Entity::find()
            .filter(warehouse_stock::Column::ProductVariantId.is_in(vids))
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let mut stock: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
        for s in stock_rows {
            *stock.entry(s.product_variant_id).or_insert(0) +=
                (s.quantity - s.quantity_allocated).max(0);
        }
        let vmap: std::collections::HashMap<
            i32,
            &saleor_rustify_db::entities::product_productvariant::Model,
        > = vars.iter().map(|v| (v.id, v)).collect();
        for (line, gline) in lines.iter().zip(out.lines.iter_mut()) {
            if let Some(v) = vmap.get(&line.variant_id) {
                let eff_unit = if line.quantity > 0 {
                    line.total_price_gross_amount / rust_decimal::Decimal::from(line.quantity)
                } else {
                    line.undiscounted_unit_price_amount
                };
                let cur = line.currency.clone();
                let (thumb_url, thumb_alt) = thumbs
                    .get(&v.product_id)
                    .cloned()
                    .unwrap_or((String::new(), String::new()));
                gline.variant = Some(GqlCheckoutVariant {
                    id: ID(crate::common::gid("ProductVariant", v.id)),
                    name: v.name.clone(),
                    product: GqlCheckoutProduct {
                        id: ID(crate::common::gid("Product", v.product_id)),
                        name: pname.get(&v.product_id).cloned().unwrap_or_default(),
                        thumbnail: if thumb_url.is_empty() {
                            None
                        } else {
                            Some(GqlCheckoutThumbnail {
                                url: Some(thumb_url),
                                alt: Some(thumb_alt),
                            })
                        },
                    },
                    pricing: GqlCheckoutVariantPricing {
                        price: taxed(eff_unit, &cur),
                        price_undiscounted: taxed(line.undiscounted_unit_price_amount, &cur),
                    },
                    quantity_available: stock.get(&v.id).copied().unwrap_or(0),
                    quantity_limit_per_customer: v.quantity_limit_per_customer,
                });
            }
        }
    }
    Ok(out)
}

/// Persist a storefront address input onto a checkout side (Django creates
/// an owned address row; validation/skipping rules honored minimally).
fn postal_code_valid(country: &str, postal: &str) -> bool {
    match country {
        "PL" => postal.len() == 6
            && postal.as_bytes()[2] == b'-'
            && postal[0..2].bytes().all(|b| b.is_ascii_digit())
            && postal[3..6].bytes().all(|b| b.is_ascii_digit()),
        "US" => {
            (postal.len() == 5 && postal.bytes().all(|b| b.is_ascii_digit()))
                || (postal.len() == 10
                    && postal.as_bytes()[5] == b'-'
                    && postal[0..5].bytes().all(|b| b.is_ascii_digit())
                    && postal[6..10].bytes().all(|b| b.is_ascii_digit()))
        }
        "CH" => postal.len() == 4 && postal.bytes().all(|b| b.is_ascii_digit()),
        "DE" | "FR" | "ES" | "IT" | "FI" | "AT" => {
            postal.len() == 5 && postal.bytes().all(|b| b.is_ascii_digit())
        }
        "CA" => {
            let b = postal.as_bytes();
            b.len() == 6
                && b[0].is_ascii_alphabetic()
                && b[1].is_ascii_digit()
                && b[2].is_ascii_alphabetic()
                && b[3].is_ascii_digit()
                && b[4].is_ascii_alphabetic()
                && b[5].is_ascii_digit()
        }
        _ => true,
    }
}

fn us_state_valid(value: &str) -> bool {
    crate::account::us_state_names()
        .iter()
        .any(|(raw, verbose)| value.eq_ignore_ascii_case(raw) || value.eq_ignore_ascii_case(verbose))
}

fn validate_checkout_address(
    a: &gen::AddressInput,
    rules: Option<&gen::CheckoutAddressValidationRules>,
) -> Result<saleor_rustify_db::checkout_store::CheckoutAddressData, Vec<GqlCheckoutError>> {
    let check_required = rules.and_then(|r| r.check_required_fields).unwrap_or(true);
    let check_format = rules.and_then(|r| r.check_fields_format).unwrap_or(true);
    let normalize = rules.and_then(|r| r.enable_fields_normalization).unwrap_or(true);
    let skip = a.skip_validation.unwrap_or(false);
    let format_check = check_format && !skip;
    let country = a.country.as_ref().map(|c| format!("{c:?}")).unwrap_or_default();
    if country.is_empty() {
        return Err(ckerr_at("country", "This field is required.".into(), "REQUIRED"));
    }
    let first = a.first_name.clone().unwrap_or_default();
    let last = a.last_name.clone().unwrap_or_default();
    let company = a.company_name.clone().unwrap_or_default();
    let street1 = a.street_address1.clone().unwrap_or_default();
    let street2 = a.street_address2.clone().unwrap_or_default();
    let city = a.city.clone().unwrap_or_default();
    let city_area = a.city_area.clone().unwrap_or_default();
    let postal = a.postal_code.clone().unwrap_or_default();
    let country_area = a.country_area.clone().unwrap_or_default();
    let phone = a.phone.clone().unwrap_or_default();
    let mut required: Vec<&str> = vec!["streetAddress1", "city", "postalCode"];
    if country == "US" || country == "CA" {
        required.push("countryArea");
    }
    let mut errors: Vec<GqlCheckoutError> = vec![];
    let mut missing_required = false;
    for field in required {
        let val = match field {
            "streetAddress1" => &street1,
            "city" => &city,
            "postalCode" => &postal,
            _ => &country_area,
        };
        if val.trim().is_empty() {
            if check_required {
                errors.push(ckerr_at(field, "This field is required.".into(), "REQUIRED").remove(0));
            } else {
                missing_required = true;
            }
        }
    }
    let mut invalid_format = false;
    let mut invalid_phone = false;
    if !phone.trim().is_empty() && format_check {
        let digits: String = phone.chars().filter(|c| c.is_ascii_digit()).collect();
        if !(9..=15).contains(&digits.len()) {
            invalid_phone = true;
            errors.push(
                ckerr_at(
                    "phone",
                    format!("'{phone}' is not a valid phone number."),
                    "INVALID",
                )
                .remove(0),
            );
        }
    }
    if !postal.trim().is_empty() && !postal_code_valid(&country, &postal) {
        invalid_format = true;
        if format_check {
            errors.push(ckerr_at("postalCode", "Enter a valid postal code.".into(), "INVALID").remove(0));
        }
    }
    if country == "US" && !country_area.trim().is_empty() && !us_state_valid(&country_area) {
        invalid_format = true;
        if format_check {
            errors.push(ckerr_at("countryArea", "This value is not valid for the address.".into(), "INVALID").remove(0));
        }
    }
    if !errors.is_empty() {
        errors.sort_by(|a, b| a.field.cmp(&b.field));
        return Err(errors);
    }
    let mut city = city;
    let mut country_area = country_area;
    if normalize && !invalid_format {
        if country == "PL" || country == "XK" {
            city = city.to_uppercase();
        }
        if country == "CH" {
            // Not an allowed field for CH; Saleor clears it unless
            // preserve_all_address_fields is enabled.
            country_area.clear();
        }
    }
    let mut meta = serde_json::Map::new();
    if let Some(items) = a.metadata.as_ref() {
        for m in items {
            meta.insert(m.key.clone(), serde_json::Value::String(m.value.clone()));
        }
    }
    Ok(saleor_rustify_db::checkout_store::CheckoutAddressData {
        first_name: first,
        last_name: last,
        company_name: company,
        street_address_1: street1,
        street_address_2: street2,
        city,
        city_area,
        postal_code: postal,
        country,
        country_area,
        phone,
        metadata: serde_json::Value::Object(meta),
        validation_skipped: skip
            || invalid_phone && !check_format
            || (!check_format && invalid_format)
            || (!check_required && missing_required),
    })
}

/// Price lines through channel listings; app price overrides honored only
/// with `handle_checkouts` (Django `CheckoutLineInput.price` rule).
async fn unit_prices(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    ch: &str,
    items: &[(i32, Option<rust_decimal::Decimal>)],
) -> Result<std::collections::HashMap<i32, rust_decimal::Decimal>> {
    let vids: Vec<i32> = items.iter().map(|(v, _)| *v).collect();
    let pricing = saleor_rustify_db::catalog::checkout_pricing(db, ch, &vids)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let can_override = crate::account::require_perm(ctx, "handle_checkouts")
        .await
        .is_ok();
    Ok(items
        .iter()
        .map(|(vid, ov)| {
            let unit = match (can_override, ov) {
                (true, Some(p)) => *p,
                _ => pricing
                    .get(vid)
                    .map(|(m, _)| m.amount)
                    .unwrap_or(rust_decimal::Decimal::ZERO),
            };
            (*vid, unit)
        })
        .collect())
}

#[derive(Default)]
pub struct CheckoutQuery;

#[Object]
impl CheckoutQuery {
    async fn checkout(&self, ctx: &Context<'_>, id: ID) -> Result<Option<GqlCheckout>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let token: Uuid =
            crate::common::parse_uuid_gid(&id.0).ok_or_else(|| Error::new("id must be UUID"))?;
        let ch = match saleor_rustify_db::checkout_store::load_checkout(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            Some((co, _)) => {
                saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            }
            None => return Ok(None),
        };
        Ok(Some(assemble_full_checkout(db, token, &ch).await?))
    }

    /// Abandoned/active checkout list (Django `checkouts`; staff only).
    /// Slim select (token + created_at) ordered + paginated in memory, same
    /// pattern as `orders`/`customers`. Supports `channel` slug, `filter`
    /// (customer/search/created/updatedAt/channels/authorize/charge statuses)
    /// and `sortBy` (CREATION_DATE/CUSTOMER; PAYMENT/RANK fall back to
    /// creation date — no payment-rank column exists upstream either).
    /// `metadata` sub-filter stays accepted-ignored (no GIN index; documented).
    async fn checkouts(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::CheckoutSortingInput>,
        filter: Option<gen::CheckoutFilterInput>,
        channel: Option<String>,
        before: Option<String>,
        after: Option<String>,
        first: Option<i32>,
        last: Option<i32>,
    ) -> Result<gen::CheckoutCountableConnection> {
        crate::account::require_any_perm(ctx, &["manage_orders", "manage_checkouts"]).await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let empty = || gen::CheckoutCountableConnection {
            edges: vec![],
            page_info: Some(crate::common::PageInfo {
                has_next_page: false,
                has_previous_page: false,
                start_cursor: None,
                end_cursor: None,
            }),
        };
        use saleor_rustify_db::entities::checkout_checkout::{Column as CCol, Entity as CEnt};
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut cond = Condition::all();
        if let Some(slug) = channel.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            use saleor_rustify_db::entities::channel_channel::{Column as ChCol, Entity as ChEnt};
            let cid: Option<i32> = ChEnt::find()
                .select_only()
                .column(ChCol::Id)
                .filter(ChCol::Slug.eq(slug))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            match cid {
                Some(id) => {
                    cond = cond.add(CCol::ChannelId.eq(id));
                }
                None => return Ok(empty()),
            }
        }
        if let Some(f) = filter.as_ref() {
            if let Some(c) = f
                .customer
                .as_ref()
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
            {
                cond = cond.add(CCol::Email.like(format!("%{c}%")));
            }
            if let Some(s) = f
                .search
                .as_ref()
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
            {
                let mut any = Condition::any().add(CCol::Email.like(format!("%{s}%")));
                if let Ok(u) = s.parse::<Uuid>() {
                    any = any.add(CCol::Token.eq(u));
                }
                cond = cond.add(any);
            }
            if let Some(r) = f.created.as_ref() {
                if let Some(gte) = r.gte {
                    cond = cond.add(CCol::CreatedAt.gte(gte));
                }
                if let Some(lte) = r.lte {
                    cond = cond.add(CCol::CreatedAt.lte(lte));
                }
            }
            if let Some(r) = f.updated_at.as_ref() {
                if let Some(gte) = r.gte {
                    cond = cond.add(CCol::LastChange.gte(gte));
                }
                if let Some(lte) = r.lte {
                    cond = cond.add(CCol::LastChange.lte(lte));
                }
            }
            let ch_ids: Vec<i32> = f
                .channels
                .clone()
                .unwrap_or_default()
                .into_iter()
                .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                .collect();
            if !ch_ids.is_empty() {
                cond = cond.add(CCol::ChannelId.is_in(ch_ids));
            }
            let auth: Vec<String> = f
                .authorize_status
                .clone()
                .unwrap_or_default()
                .into_iter()
                .map(|s| format!("{s:?}").to_lowercase())
                .collect();
            if !auth.is_empty() {
                cond = cond.add(CCol::AuthorizeStatus.is_in(auth));
            }
            let chg: Vec<String> = f
                .charge_status
                .clone()
                .unwrap_or_default()
                .into_iter()
                .map(|s| format!("{s:?}").to_lowercase())
                .collect();
            if !chg.is_empty() {
                cond = cond.add(CCol::ChargeStatus.is_in(chg));
            }
        }
        let asc = sort_by
            .as_ref()
            .map(|s| matches!(s.direction, gen::OrderDirection::ASC))
            .unwrap_or(false);
        let mut q = CEnt::find()
            .select_only()
            .column(CCol::Token)
            .column(CCol::CreatedAt)
            .filter(cond);
        q = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::CheckoutSortField::CUSTOMER) => {
                if asc {
                    q.order_by_asc(CCol::Email)
                } else {
                    q.order_by_desc(CCol::Email)
                }
            }
            _ => {
                if asc {
                    q.order_by_asc(CCol::CreatedAt)
                } else {
                    q.order_by_desc(CCol::CreatedAt)
                }
            }
        };
        let rows: Vec<(Uuid, chrono::DateTime<chrono::FixedOffset>)> = q
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len();
        let edges = rows
            .into_iter()
            .skip(off)
            .take(lim)
            .enumerate()
            .map(|(i, (token, created))| gen::CheckoutCountableEdge {
                node: Some(gen::Checkout {
                    id: Some(ID(crate::common::gid("Checkout", token))),
                    created: Some(created.with_timezone(&chrono::Utc)),
                    tax_exemption: Some(false),
                }),
                cursor: Some(crate::common::encode_cursor(off + i)),
            })
            .collect();
        Ok(gen::CheckoutCountableConnection {
            edges,
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + lim < total,
                has_previous_page: off > 0,
                start_cursor: None,
                end_cursor: None,
            }),
        })
    }

    /// Admin checkout-lines view (paginated across checkouts).
    async fn checkout_lines(
        &self,
        ctx: &Context<'_>,
        first: Option<i32>,
        after: Option<String>,
        before: Option<String>,
        last: Option<i32>,
    ) -> Result<GqlCheckoutLineConnection> {
        crate::account::require_perm(ctx, "manage_orders").await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db.query_all(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT checkout_id, variant_id, quantity, currency, total_price_gross_amount, is_gift, undiscounted_unit_price_amount FROM checkout_checkoutline ORDER BY created_at DESC, id LIMIT 500".to_string(),
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len();
        let edges = rows
            .into_iter()
            .skip(off)
            .take(lim)
            .map(|r| {
                let vid: i32 = r.try_get("", "variant_id").unwrap_or(0);
                let qty: i32 = r.try_get("", "quantity").unwrap_or(0);
                let cur: String = r.try_get("", "currency").unwrap_or_else(|_| "USD".into());
                let unit: rust_decimal::Decimal = r
                    .try_get("", "undiscounted_unit_price_amount")
                    .unwrap_or(rust_decimal::Decimal::ZERO);
                let tot: rust_decimal::Decimal = r
                    .try_get("", "total_price_gross_amount")
                    .unwrap_or(unit * rust_decimal::Decimal::from(qty));
                let gift: bool = r.try_get("", "is_gift").unwrap_or(false);
                GqlCheckoutLineEdge {
                    node: Some(GqlCheckoutLine {
                        id: ID(crate::common::gid("CheckoutLine", format!("{vid}:{qty}"))),
                        variant_id: ID(crate::common::gid("ProductVariant", vid)),
                        quantity: qty,
                        unit_price: taxed(unit, &cur),
                        total_price: taxed(tot, &cur),
                        undiscounted_unit_price: crate::common::Money {
                            amount: unit.to_string().parse::<f64>().unwrap_or(0.0),
                            currency: cur.clone(),
                            fraction_digits: None,
                        },
                        undiscounted_total_price: crate::common::Money {
                            amount: tot.to_string().parse::<f64>().unwrap_or(0.0),
                            currency: cur.clone(),
                            fraction_digits: None,
                        },
                        prior_total_price: None,
                        prior_unit_price: None,
                        price_override_reason: None,
                        is_gift: gift,
                        variant: None,
                    }),
                }
            })
            .collect();
        Ok(GqlCheckoutLineConnection {
            total_count: Some(total as i32),
            edges,
            page_info: crate::common::PageInfo {
                has_next_page: off + lim < total,
                has_previous_page: off > 0,
                start_cursor: None,
                end_cursor: None,
            },
        })
    }
}

async fn user_has_perm_code(
    db: &sea_orm::DatabaseConnection,
    user_id: i32,
    code: &str,
) -> bool {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let active = saleor_rustify_db::entities::account_user::Entity::find_by_id(user_id)
        .one(db)
        .await
        .ok()
        .flatten()
        .map(|u| u.is_active)
        .unwrap_or(false);
    if !active {
        return false;
    }
    let perm = saleor_rustify_db::entities::permission_permission::Entity::find()
        .filter(saleor_rustify_db::entities::permission_permission::Column::Codename.eq(code))
        .one(db)
        .await
        .ok()
        .flatten();
    let Some(perm) = perm else { return false; };
    let direct = saleor_rustify_db::entities::account_user_user_permissions::Entity::find()
        .filter(saleor_rustify_db::entities::account_user_user_permissions::Column::UserId.eq(user_id))
        .filter(saleor_rustify_db::entities::account_user_user_permissions::Column::PermissionId.eq(perm.id))
        .one(db)
        .await
        .ok()
        .flatten()
        .is_some();
    if direct {
        return true;
    }
    let group_ids: Vec<i32> = saleor_rustify_db::entities::account_user_groups::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::account_user_groups::Column::GroupId)
        .filter(saleor_rustify_db::entities::account_user_groups::Column::UserId.eq(user_id))
        .into_tuple()
        .all(db)
        .await
        .unwrap_or_default();
    if group_ids.is_empty() {
        return false;
    }
    saleor_rustify_db::entities::account_group_permissions::Entity::find()
        .filter(saleor_rustify_db::entities::account_group_permissions::Column::GroupId.is_in(group_ids))
        .filter(saleor_rustify_db::entities::account_group_permissions::Column::PermissionId.eq(perm.id))
        .one(db)
        .await
        .ok()
        .flatten()
        .is_some()
}

#[derive(Default)]
pub struct CheckoutMutation;

#[Object]
impl CheckoutMutation {
    /// Legacy payment create on a checkout (Django `checkoutPaymentCreate`):
    /// book a gateway payment row for the checkout total (or the given
    /// amount). The transaction-based flows supersede this; the row stays
    /// queryable for legacy readers.
    async fn checkout_payment_create(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        input: gen::PaymentInput,
        token: Option<String>,
    ) -> Result<GqlCheckoutPaymentCreate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| GqlCheckoutPaymentCreate {
            checkout: None,
            payment: None,
            errors: vec![ckperr(m)],
        };
        let ctoken = checkout_id
            .as_ref()
            .and_then(|c| crate::common::parse_uuid_gid(&c.0))
            .or_else(|| {
                id.as_ref()
                    .and_then(|c| crate::common::parse_uuid_gid(&c.0))
            })
            .or_else(|| token.as_ref().and_then(|t| t.parse::<Uuid>().ok()));
        let Some(ctoken) = ctoken else {
            return Ok(err("checkout id is required".into()));
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, ctoken)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        if input.gateway.trim().is_empty() {
            return Ok(err("gateway is required".into()));
        }
        let amount = match input
            .amount
            .as_ref()
            .map(|a| a.0.parse::<rust_decimal::Decimal>())
        {
            Some(Ok(a)) if a > rust_decimal::Decimal::ZERO => a,
            Some(_) => return Ok(err("amount must be positive".into())),
            None => co.total_gross_amount,
        };
        let row = saleor_rustify_db::entities::payment_payment::ActiveModel {
            gateway: sea_orm::Set(input.gateway.clone()),
            is_active: sea_orm::Set(true),
            created_at: sea_orm::Set(chrono::Utc::now().into()),
            modified_at: sea_orm::Set(chrono::Utc::now().into()),
            charge_status: sea_orm::Set("not-charged".to_string()),
            billing_first_name: sea_orm::Set(String::new()),
            billing_last_name: sea_orm::Set(String::new()),
            billing_company_name: sea_orm::Set(String::new()),
            billing_address_1: sea_orm::Set(String::new()),
            billing_address_2: sea_orm::Set(String::new()),
            billing_city: sea_orm::Set(String::new()),
            billing_city_area: sea_orm::Set(String::new()),
            billing_postal_code: sea_orm::Set(String::new()),
            billing_country_code: sea_orm::Set(String::new()),
            billing_country_area: sea_orm::Set(String::new()),
            billing_email: sea_orm::Set(co.email.clone().unwrap_or_default()),
            cc_brand: sea_orm::Set(String::new()),
            cc_first_digits: sea_orm::Set(String::new()),
            cc_last_digits: sea_orm::Set(String::new()),
            extra_data: sea_orm::Set(String::new()),
            token: sea_orm::Set(input.token.clone().unwrap_or_default()),
            currency: sea_orm::Set(co.currency.clone()),
            total: sea_orm::Set(amount),
            captured_amount: sea_orm::Set(rust_decimal::Decimal::ZERO),
            checkout_id: sea_orm::Set(Some(ctoken)),
            to_confirm: sea_orm::Set(false),
            payment_method_type: sea_orm::Set(String::new()),
            return_url: sea_orm::Set(input.return_url.clone()),
            partial: sea_orm::Set(false),
            metadata: sea_orm::Set(serde_json::json!({})),
            private_metadata: sea_orm::Set(serde_json::json!({})),
            store_payment_method: sea_orm::Set("none".to_string()),
            ..Default::default()
        };
        use sea_orm::ActiveModelTrait;
        let inserted = row
            .insert(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let checkout = load_gql(db, ctoken, &ch).await?;
        Ok(GqlCheckoutPaymentCreate {
            checkout: Some(checkout),
            payment: Some(assemble_legacy_payment(inserted)),
            errors: vec![],
        })
    }

    /// Create a checkout from an order's lines (Django
    /// `checkoutCreateFromOrder`): variants that can't be listed are
    /// reported, the rest land on a fresh checkout.
    async fn checkout_create_from_order(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<GqlCheckoutCreateFromOrder> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| GqlCheckoutCreateFromOrder {
            unavailable_variants: vec![],
            checkout: None,
            errors: vec![ckperr(m)],
        };
        let oid = crate::common::parse_uuid_gid(&id.0).ok_or_else(|| Error::new("bad order id"))?;
        let (h, ls) = saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("order not found"))?;
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, h.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (ch_id, currency) = saleor_rustify_db::catalog::channel_info(db, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let token = saleor_rustify_db::checkout_store::create_checkout_row(
            db,
            ch_id,
            &currency,
            &h.user_email,
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        let vids: Vec<i32> = ls.iter().filter_map(|l| l.variant_id).collect();
        let pricing = saleor_rustify_db::catalog::checkout_pricing(db, &ch, &vids)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let mut unavailable = vec![];
        let mut items = vec![];
        for l in &ls {
            match l
                .variant_id
                .and_then(|v| pricing.get(&v).map(|(m, _)| (v, m.amount)))
            {
                Some((vid, unit)) => items.push(saleor_rustify_db::checkout_store::NewLine {
                    variant_id: vid,
                    quantity: l.quantity,
                    unit_price: unit,
                    price_override: None,
                }),
                None => unavailable.push(GqlUnavailableVariant {
                    message: Some("variant is not available in this channel".to_string()),
                    code: None,
                    variant_id: l
                        .variant_id
                        .map(|v| ID(crate::common::gid("ProductVariant", v))),
                    line_id: Some(ID(crate::common::gid("OrderLine", l.id))),
                }),
            }
        }
        if !items.is_empty() {
            if let Err(e) =
                saleor_rustify_db::checkout_store::add_lines_tx(db, token, ch_id, &currency, &items)
                    .await
            {
                return Ok(err(e.to_string()));
            }
        }
        let checkout = load_gql(db, token, &ch).await?;
        Ok(GqlCheckoutCreateFromOrder {
            unavailable_variants: unavailable,
            checkout: Some(checkout),
            errors: vec![],
        })
    }

    /// Delivery options for a checkout (Django `deliveryOptionsCalculate`):
    /// channel shipping methods + pickup-enabled warehouses.
    async fn delivery_options_calculate(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<GqlDeliveryOptionsCalculate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let ctoken =
            crate::common::parse_uuid_gid(&id.0).ok_or_else(|| Error::new("bad checkout id"))?;
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, ctoken)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        let mut deliveries = vec![];
        // Shipping methods with a listing on this channel.
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let methods = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        for m in methods {
            let listed = saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Entity::find()
                .filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(m.id))
                .filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::ChannelId.eq(co.channel_id))
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some();
            if listed {
                match crate::commerce::assemble_method(db, m.id).await {
                    Ok(_) => {
                        deliveries.push(GqlDelivery {
                            id: ID(crate::common::gid("ShippingMethod", m.id)),
                            shipping_method: Some(gen::ShippingMethod {
                                id: Some(ID(crate::common::gid("ShippingMethod", m.id))),
                                private_metadata: vec![],
                                metadata: vec![],
                                name: Some(m.name.clone()),
                                price: None,
                                active: Some(true),
                                message: None,
                                minimum_order_price: None,
                                minimum_delivery_days: m.minimum_delivery_days,
                            }),
                        })
                    }
                    Err(_) => {}
                }
            }
        }
        // Pickup points: channel warehouses with click&collect enabled.
        let whs = saleor_rustify_db::entities::warehouse_warehouse::Entity::find()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        for w in whs {
            if w.click_and_collect_option == "disabled" {
                continue;
            }
            let linked = saleor_rustify_db::entities::warehouse_channelwarehouse::Entity::find()
                .filter(
                    saleor_rustify_db::entities::warehouse_channelwarehouse::Column::WarehouseId
                        .eq(w.id),
                )
                .filter(
                    saleor_rustify_db::entities::warehouse_channelwarehouse::Column::ChannelId
                        .eq(co.channel_id),
                )
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some();
            if linked {
                deliveries.push(GqlDelivery {
                    id: ID(crate::common::gid("Warehouse", w.id)),
                    shipping_method: None,
                });
            }
        }
        Ok(GqlDeliveryOptionsCalculate {
            deliveries,
            errors: vec![],
        })
    }

    /// Delete several checkout lines (Django `checkoutLinesDelete`).
    async fn checkout_lines_delete(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "linesIds")] lines_ids: Vec<ID>,
        token: Option<String>,
    ) -> Result<GqlCheckoutLinesDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| GqlCheckoutLinesDelete {
            checkout: None,
            errors: vec![ckperr(m)],
        };
        let ctoken = id
            .as_ref()
            .and_then(|c| crate::common::parse_uuid_gid(&c.0))
            .or_else(|| token.as_ref().and_then(|t| t.parse::<Uuid>().ok()));
        let Some(ctoken) = ctoken else {
            return Ok(err("checkout id is required".into()));
        };
        let Some((co, existing_lines)) =
            saleor_rustify_db::checkout_store::load_checkout(db, ctoken)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(GqlCheckoutLinesDelete {
                checkout: None,
                errors: ckerr_at(
                    "id",
                    "Couldn't resolve to a node: checkout".into(),
                    "NOT_FOUND",
                ),
            });
        };
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Validate every line before deleting anything (atomic mutation).
        let mut to_delete: Vec<Uuid> = Vec::new();
        for lid in &lines_ids {
            let Some(line_id) = crate::common::parse_uuid_gid(&lid.0) else {
                return Err(crate::common::graphql_error(&format!(
                    "Invalid ID: {}",
                    lid.0
                )));
            };
            let Some(row) = existing_lines.iter().find(|r| r.id == line_id) else {
                return Ok(GqlCheckoutLinesDelete {
                    checkout: None,
                    errors: vec![GqlCheckoutError {
                        field: Some("lineId".into()),
                        message: Some(format!("Couldn't resolve to a node: {}", lid.0)),
                        code: Some("INVALID".into()),
                        variants: None,
                        lines: vec![ID(lid.0.clone())],
                        address_type: None,
                        promo_code_details: None,
                    }],
                });
            };
            if row.is_gift {
                return Ok(GqlCheckoutLinesDelete {
                    checkout: None,
                    errors: vec![GqlCheckoutError {
                        field: Some("lineIds".into()),
                        message: Some("Cannot delete a gift line.".into()),
                        code: Some("NON_REMOVABLE_GIFT_LINE".into()),
                        variants: None,
                        lines: vec![ID(lid.0.clone())],
                        address_type: None,
                        promo_code_details: None,
                    }],
                });
            }
            to_delete.push(line_id);
        }
        for line_id in to_delete {
            if let Err(e) =
                saleor_rustify_db::checkout_store::delete_line(db, ctoken, line_id).await
            {
                return Ok(err(e.to_string()));
            }
        }
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, ctoken).await {
            return Ok(err(format!("failed to refresh checkout totals: {e}")));
        }
        let checkout = load_gql(db, ctoken, &ch).await?;
        Ok(GqlCheckoutLinesDelete {
            checkout: Some(checkout),
            errors: vec![],
        })
    }

    async fn create_checkout(
        &self,
        ctx: &Context<'_>,
        channel: Option<String>,
        email: String,
    ) -> Result<GqlCheckout> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let ch = channel.unwrap_or_else(saleor_rustify_db::catalog::fallback_channel_slug);
        let (ch_id, currency) = saleor_rustify_db::catalog::channel_info(db, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let token =
            saleor_rustify_db::checkout_store::create_checkout_row(db, ch_id, &currency, &email)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
        let (co, lines) = saleor_rustify_db::checkout_store::load_checkout(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("just-inserted checkout missing"))?;
        Ok(to_gql_checkout(&co, &lines, &ch))
    }

    async fn checkout_add_lines(
        &self,
        ctx: &Context<'_>,
        checkout_id: ID,
        lines: Vec<AddLineInput>,
    ) -> Result<GqlCheckout> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let token: Uuid = crate::common::parse_uuid_gid(&checkout_id.0)
            .ok_or_else(|| Error::new("checkoutId must be UUID"))?;
        let Some((co, _)) = saleor_rustify_db::checkout_store::load_checkout(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Err(Error::new("checkout not found"));
        };
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (ch_id, currency) = saleor_rustify_db::catalog::channel_info(db, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Price from channel listings (same as gRPC AddLines).
        let vids: Vec<i32> = lines
            .iter()
            .filter_map(|l| saleor_rustify_db::catalog::parse_gid(&l.variant_id.0))
            .collect();
        let pricing = saleor_rustify_db::catalog::checkout_pricing(db, &ch, &vids)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let items: Vec<saleor_rustify_db::checkout_store::NewLine> = lines
            .into_iter()
            .map(|l| {
                let vid: i32 = saleor_rustify_db::catalog::parse_gid(&l.variant_id.0).unwrap_or(0);
                let unit = pricing
                    .get(&vid)
                    .map(|(m, _)| m.amount)
                    .unwrap_or(rust_decimal::Decimal::ZERO);
                saleor_rustify_db::checkout_store::NewLine {
                    variant_id: vid,
                    quantity: l.quantity,
                    unit_price: unit,
                    price_override: None,
                }
            })
            .collect();
        saleor_rustify_db::checkout_store::add_lines_tx(db, token, ch_id, &currency, &items)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (co2, ls2) = saleor_rustify_db::checkout_store::load_checkout(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout vanished"))?;
        Ok(to_gql_checkout(&co2, &ls2, &ch))
    }

    /// Saleor `checkoutComplete(id, paymentData, redirectUrl)` compat: gates
    /// (email, lines, active channel, full payment coverage) then mints via
    /// the shared atomic `complete_checkout`. Returns `{order errors}` —
    /// never a bare id — plus `confirmationNeeded: false` (no 3DS step).
    async fn checkout_complete(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        token: Option<String>,
        #[graphql(name = "paymentData")] payment_data: Option<gen::GenJSONString>,
        #[graphql(name = "redirectUrl")] redirect_url: Option<String>,
        metadata: Option<Vec<crate::common::MetadataInput>>,
    ) -> Result<GqlCheckoutCompletePayload> {
        let _ = (payment_data, redirect_url, metadata);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let fail = |code: &str, msg: String| GqlCheckoutCompletePayload {
            order: None,
            confirmation_needed: false,
            confirmation_data: None,
            errors: vec![ckerr_code(msg, code)],
        };
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => return Ok(fail("NOT_FOUND", e)),
        };
        let Some((co, lines)) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            if let Some(replayed) = replay_completed_order(db, t).await? {
                return match replayed {
                    Ok(order) => Ok(GqlCheckoutCompletePayload {
                        order: Some(order),
                        confirmation_needed: false,
                        confirmation_data: None,
                        errors: vec![],
                    }),
                    Err(errors) => Ok(GqlCheckoutCompletePayload {
                        order: None,
                        confirmation_needed: false,
                        confirmation_data: None,
                        errors,
                    }),
                };
            }
            return Ok(fail("NOT_FOUND", "checkout not found".into()));
        };
        if co.email.clone().unwrap_or_default().trim().is_empty() {
            return Ok(fail(
                "EMAIL_NOT_SET",
                "email is required to complete checkout".into(),
            ));
        }
        if lines.is_empty() {
            return Ok(fail("NO_LINES", "checkout has no lines".into()));
        }
        // Active channel gate (Django CHANNEL_INACTIVE).
        let ch_active: bool = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::channel_channel::Entity::find_by_id(co.channel_id)
                .select_only()
                .column(saleor_rustify_db::entities::channel_channel::Column::IsActive)
                .into_tuple::<bool>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .unwrap_or(false)
        };
        if !ch_active {
            return Ok(fail("CHANNEL_INACTIVE", "channel is inactive".into()));
        }
        saleor_rustify_db::checkout_store::refresh_checkout_discounts_and_totals(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (co, lines) = match saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            Some(pair) => pair,
            None => {
                // A concurrent completion can delete the checkout between
                // the refresh and this reload. Answer the retry with the
                // minted order instead of a spurious 404.
                if let Some(replayed) = replay_completed_order(db, t).await? {
                    return match replayed {
                        Ok(order) => Ok(GqlCheckoutCompletePayload {
                            order: Some(order),
                            confirmation_needed: false,
                            confirmation_data: None,
                            errors: vec![],
                        }),
                        Err(errors) => Ok(GqlCheckoutCompletePayload {
                            order: None,
                            confirmation_needed: false,
                            confirmation_data: None,
                            errors,
                        }),
                    };
                }
                return Ok(fail("NOT_FOUND", "checkout not found".into()));
            }
        };
        // Re-check attached gift cards at completion time (Django
        // `_validate_gift_cards`): expired cards report EXPIRED; cards
        // restricted to another customer report NOT_APPLICABLE. Both use
        // field `giftCards` with code INVALID.
        {
            let cards = saleor_rustify_db::giftcards::checkout_cards(db, t)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let today = chrono::Utc::now().date_naive();
            let expired = cards.iter().any(|c| {
                !saleor_rustify_core::giftcard::is_active_card(
                    c.is_active,
                    c.expiry_date,
                    today,
                )
            });
            if expired {
                return Ok(GqlCheckoutCompletePayload {
                    order: None,
                    confirmation_needed: false,
                    confirmation_data: None,
                    errors: ckerr_promo(
                        "giftCards",
                        "Gift card has expired. Order placement cancelled.".into(),
                        "INVALID",
                        &saleor_rustify_db::PromoRejection {
                            reason: "EXPIRED",
                            min_spent_amount: None,
                            min_spent_currency: None,
                            min_checkout_items_quantity: None,
                        },
                    ),
                });
            }
            let restricted = cards.iter().any(|c| {
                c.assigned_to_email
                    .as_deref()
                    .map(|e| !e.trim().is_empty())
                    .unwrap_or(false)
                    && match co.user_id {
                        Some(uid) => c.assigned_to_id != Some(uid),
                        None => true,
                    }
            });
            if restricted {
                return Ok(GqlCheckoutCompletePayload {
                    order: None,
                    confirmation_needed: false,
                    confirmation_data: None,
                    errors: ckerr_promo(
                        "giftCards",
                        "Gift card cannot be used. Order placement cancelled.".into(),
                        "INVALID",
                        &saleor_rustify_db::PromoRejection {
                            reason: "NOT_APPLICABLE",
                            min_spent_amount: None,
                            min_spent_currency: None,
                            min_checkout_items_quantity: None,
                        },
                    ),
                });
            }
        }
        // Full-coverage gate (Django CHECKOUT_NOT_FULLY_PAID): sum of charged
        // across this checkout's items must cover the total, unless the
        // channel allows unpaid orders or the total is zero.
        let total = co.total_gross_amount;
        if total > rust_decimal::Decimal::ZERO {
            let allow_unpaid: bool = {
                use sea_orm::{EntityTrait, QuerySelect};
                saleor_rustify_db::entities::channel_channel::Entity::find_by_id(co.channel_id)
                    .select_only()
                    .column(saleor_rustify_db::entities::channel_channel::Column::AllowUnpaidOrders)
                    .into_tuple::<bool>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .unwrap_or(false)
            };
            if !allow_unpaid {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                let covered: rust_decimal::Decimal =
                    saleor_rustify_db::entities::payment_transactionitem::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::payment_transactionitem::Column::ChargedValue)
                    .column(saleor_rustify_db::entities::payment_transactionitem::Column::AuthorizedValue)
                    .filter(saleor_rustify_db::entities::payment_transactionitem::Column::CheckoutId.eq(t))
                    .into_tuple::<(rust_decimal::Decimal, rust_decimal::Decimal)>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .into_iter()
                    .map(|(c, a)| c + a)
                    .sum();
                if covered < total {
                    return Ok(fail(
                        "CHECKOUT_NOT_FULLY_PAID",
                        format!("checkout is not fully paid: covered {covered} of {total}"),
                    ));
                }
            }
        }
        // Address + delivery gates (Django BILLING/SHIPPING_ADDRESS_NOT_SET,
        // SHIPPING_METHOD_NOT_SET): billing is always required; shipping
        // address and a delivery method are required when any line's product
        // type needs shipment.
        if co.billing_address_id.is_none() {
            return Ok(fail(
                "BILLING_ADDRESS_NOT_SET",
                "billing address is required to complete checkout".into(),
            ));
        }
        {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            let vids: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
            let mut needs_shipping = false;
            if !vids.is_empty() {
                let pids: Vec<i32> =
                    saleor_rustify_db::entities::product_productvariant::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productvariant::Column::ProductId)
                    .filter(saleor_rustify_db::entities::product_productvariant::Column::Id.is_in(vids))
                    .into_tuple()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                if !pids.is_empty() {
                    let tids: Vec<i32> =
                        saleor_rustify_db::entities::product_product::Entity::find()
                        .select_only()
                        .column(saleor_rustify_db::entities::product_product::Column::ProductTypeId)
                        .filter(saleor_rustify_db::entities::product_product::Column::Id.is_in(pids))
                        .into_tuple()
                        .all(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    if !tids.is_empty() {
                        needs_shipping = saleor_rustify_db::entities::product_producttype::Entity::find()
                            .filter(saleor_rustify_db::entities::product_producttype::Column::Id.is_in(tids))
                            .filter(saleor_rustify_db::entities::product_producttype::Column::IsShippingRequired.eq(true))
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .is_some();
                    }
                }
            }
            if needs_shipping {
                if co.shipping_address_id.is_none() {
                    return Ok(GqlCheckoutCompletePayload {
                        order: None,
                        confirmation_needed: false,
                        confirmation_data: None,
                        errors: ckerr_at(
                            "shipping_address",
                            "shipping address is required to complete checkout".into(),
                            "SHIPPING_ADDRESS_NOT_SET",
                        ),
                    });
                }
                // Delivery method comes from the assigned CheckoutDelivery
                // (Saleor 3.23 delivery model), a collection point, or the
                // deprecated shipping_method_id.
                let delivery: Option<bool> = if let Some(did) = co.assigned_delivery_id {
                    use sea_orm::{EntityTrait, QuerySelect};
                    saleor_rustify_db::entities::checkout_checkoutdelivery::Entity::find_by_id(did)
                        .select_only()
                        .column(saleor_rustify_db::entities::checkout_checkoutdelivery::Column::Active)
                        .column(saleor_rustify_db::entities::checkout_checkoutdelivery::Column::IsValid)
                        .into_tuple::<(bool, bool)>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .map(|(active, valid)| active && valid)
                } else if co.collection_point_id.is_some() {
                    Some(true)
                } else if co.shipping_method_id.is_some() {
                    Some(true)
                } else {
                    None
                };
                match delivery {
                    None => {
                        return Ok(GqlCheckoutCompletePayload {
                            order: None,
                            confirmation_needed: false,
                            confirmation_data: None,
                            errors: ckerr_at(
                                "shipping_method",
                                "delivery method is required to complete checkout".into(),
                                "SHIPPING_METHOD_NOT_SET",
                            ),
                        });
                    }
                    Some(false) => {
                        return Ok(GqlCheckoutCompletePayload {
                            order: None,
                            confirmation_needed: false,
                            confirmation_data: None,
                            errors: ckerr_at(
                                "shipping_method",
                                "Delivery method is not valid for your shipping address".into(),
                                "INVALID_SHIPPING_METHOD",
                            ),
                        });
                    }
                    Some(true) => {}
                }
            }
        }
        let out = match saleor_rustify_db::complete::complete_checkout(db, t).await {
            Ok(o) => o,
            Err(e) => {
                let msg = e.to_string();
                // Map the atomic minter's failures to caller-readable codes.
                let code =
                    if msg.contains("INSUFFICIENT_STOCK") || msg.contains("insufficient stock") {
                        "INSUFFICIENT_STOCK"
                    } else if msg.contains("not found") {
                        "NOT_FOUND"
                    } else {
                        "CHECKOUT_NOT_FULLY_PAID"
                    };
                // Default branch is intentionally the payment code: any other
                // mint failure after the gates above is money-adjacent, and
                // the reconciler must retry rather than drop the order.
                return Ok(fail(code, msg));
            }
        };
        let _ = (out.status.clone(), co.currency.clone());
        // Order confirmation mail (Django `send_order_confirmation` on the
        // completed-checkout path): best-effort, never fails completion.
        crate::mail::notify_order(db, out.order_id, crate::mail::OrderNotice::Confirmation).await;
        let order = crate::order::order_view(db, out.order_id).await?;
        Ok(GqlCheckoutCompletePayload {
            order,
            confirmation_needed: false,
            confirmation_data: None,
            errors: vec![],
        })
    }

    async fn checkout_apply_voucher(
        &self,
        ctx: &Context<'_>,
        checkout_id: ID,
        code: String,
    ) -> Result<GqlCheckout> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let token: Uuid = crate::common::parse_uuid_gid(&checkout_id.0)
            .ok_or_else(|| Error::new("checkoutId must be UUID"))?;
        let ch = {
            let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, token)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .ok_or_else(|| Error::new("checkout not found"))?;
            saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        saleor_rustify_db::promotions::apply_voucher(db, token, &code, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        saleor_rustify_db::checkout_store::refresh_totals(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (co2, ls2) = saleor_rustify_db::checkout_store::load_checkout(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout vanished"))?;
        Ok(to_gql_checkout(&co2, &ls2, &ch))
    }

    async fn refresh_order_promotion(&self, ctx: &Context<'_>, checkout_id: ID) -> Result<String> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let token: Uuid = crate::common::parse_uuid_gid(&checkout_id.0)
            .ok_or_else(|| Error::new("checkoutId must be UUID"))?;
        let out = saleor_rustify_db::order_promotions::refresh_order_promotion(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        Ok(match out {
            saleor_rustify_db::order_promotions::RefreshOutcome::Cleared => "none".into(),
            saleor_rustify_db::order_promotions::RefreshOutcome::Discount { rule_id, amount } => {
                format!("discount:{rule_id}:{amount}")
            }
            saleor_rustify_db::order_promotions::RefreshOutcome::Gift {
                rule_id,
                variant_id,
                ..
            } => format!("gift:{rule_id}:{variant_id}"),
        })
    }

    /// Agentic buying: natural-language text → a real checkout with lines.
    /// Deterministic (no LLM): quantities + product phrases resolve against
    /// the catalog; unmatched phrases come back as `questions`, never as
    /// hallucinated lines. Custom root (not in the Saleor schema, so
    /// codegen never touches it).
    // ------------------------------------------------------------------
    // Saleor new-checkout-API names (storefront parity; same tables/logic
    // as the old-style roots above). All public (Django leaves checkout
    // mutations permission-free); price overrides need handle_checkouts.
    // ------------------------------------------------------------------

    async fn checkout_create(
        &self,
        ctx: &Context<'_>,
        input: CheckoutCreateInput,
    ) -> Result<CheckoutCreate> {
        use saleor_rustify_db::entities::channel_channel;
        use sea_orm::{ActiveModelTrait, EntityTrait, QueryOrder, QuerySelect};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let all_channels: Vec<(i32, String, bool, String, String)> =
            channel_channel::Entity::find()
                .select_only()
                .column(channel_channel::Column::Id)
                .column(channel_channel::Column::Slug)
                .column(channel_channel::Column::IsActive)
                .column(channel_channel::Column::CurrencyCode)
                .column(channel_channel::Column::DefaultCountry)
                .order_by_asc(channel_channel::Column::Id)
                .into_tuple()
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
        let channel_row = if let Some(slug) = input.channel.as_ref() {
            match all_channels.iter().find(|(_, s, _, _, _)| s == slug) {
                Some(c) if c.2 => c.clone(),
                Some(_) => {
                    return Ok(CheckoutCreate {
                        checkout: None,
                        errors: ckerr_at("channel", "Channel is inactive.".into(), "CHANNEL_INACTIVE"),
                    })
                }
                None => {
                    return Ok(CheckoutCreate {
                        checkout: None,
                        errors: ckerr_at(
                            "channel",
                            format!("Channel {slug} not found."),
                            "NOT_FOUND",
                        ),
                    })
                }
            }
        } else {
            let active: Vec<_> = all_channels.iter().filter(|c| c.2).collect();
            if active.len() == 1 {
                active[0].clone()
            } else if active.is_empty() && all_channels.len() == 1 {
                all_channels[0].clone()
            } else {
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr_at(
                        "channel",
                        "Channel slug is required when multiple channels exist.".into(),
                        "MISSING_CHANNEL_SLUG",
                    ),
                });
            }
        };
        let ch_id = channel_row.0;
        let ch = channel_row.1.clone();
        let currency = channel_row.3.clone();

        // Custom price overrides: app with HANDLE_CHECKOUTS only.
        let wants_price = input
            .lines
            .iter()
            .any(|l| l.price.is_some() || l.price_override_reason.is_some());
        let can_override_price = if wants_price {
            price_override_allowed(ctx, db).await?
        } else {
            false
        };
        // Private metadata requires MANAGE_CHECKOUTS.
        let has_private_meta = input
            .private_metadata
            .as_ref()
            .map(|m| !m.is_empty())
            .unwrap_or(false);
        if has_private_meta {
            crate::account::require_any_perm(ctx, &["manage_checkouts"]).await?;
        }
        // Lines validation (only when lines are provided).
        let mut raw: Vec<(i32, i32)> = Vec::with_capacity(input.lines.len());
        let mut invalid: Vec<String> = Vec::new();
        for l in &input.lines {
            match saleor_rustify_db::catalog::parse_gid(&l.variant_id.0) {
                Some(v) => {
                    if l.quantity < 1 {
                        return Ok(CheckoutCreate {
                            checkout: None,
                            errors: ckerr_at(
                                "quantity",
                                "The quantity should be higher than zero.".into(),
                                "ZERO_QUANTITY",
                            ),
                        });
                    }
                    raw.push((v, l.quantity));
                }
                None => invalid.push(l.variant_id.0.clone()),
            }
        }
        if !invalid.is_empty() {
            return Ok(CheckoutCreate {
                checkout: None,
                errors: vec![invalid_gid_error("variantId", &invalid, "GRAPHQL_ERROR")],
            });
        }
        if !raw.is_empty() {
            let mut agg: HashMap<i32, i32> = HashMap::new();
            for (v, q) in &raw {
                *agg.entry(*v).or_insert(0) += *q;
            }
            let checks: Vec<(i32, i32)> = agg.into_iter().collect();
            let ship_country = input
                .shipping_address
                .as_ref()
                .and_then(|a| a.country.as_ref())
                .or_else(|| input.billing_address.as_ref().and_then(|a| a.country.as_ref()))
                .map(|c| format!("{:?}", c));
            if let Err(e) = validate_checkout_lines_ext(db, ch_id, &checks, true, ship_country.as_deref()).await {
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: vec![e],
                });
            }
        }
        // Validate addresses before creating the checkout row (no orphan rows).
        if input.save_shipping_address.is_some() && input.shipping_address.is_none() {
            return Ok(CheckoutCreate {
                checkout: None,
                errors: ckerr_at(
                    "saveShippingAddress",
                    "Shipping address is required when saveShippingAddress is provided.".into(),
                    "MISSING_ADDRESS_DATA",
                ),
            });
        }
        if input.save_billing_address.is_some() && input.billing_address.is_none() {
            return Ok(CheckoutCreate {
                checkout: None,
                errors: ckerr_at(
                    "saveBillingAddress",
                    "Billing address is required when saveBillingAddress is provided.".into(),
                    "MISSING_ADDRESS_DATA",
                ),
            });
        }
        let shipping_rules = input
            .validation_rules
            .as_ref()
            .and_then(|r| r.shipping_address.as_ref());
        let billing_rules = input
            .validation_rules
            .as_ref()
            .and_then(|r| r.billing_address.as_ref());
        let mut shipping_data = None;
        if let Some(a) = input.shipping_address.as_ref() {
            if a.skip_validation.unwrap_or(false) {
                crate::account::require_any_perm(ctx, &["handle_checkouts"]).await?;
            }
            match validate_checkout_address(a, shipping_rules) {
                Ok(d) => shipping_data = Some(d),
                Err(mut errs) => {
                    for e in errs.iter_mut() {
                        e.address_type = Some("SHIPPING".into());
                    }
                    return Ok(CheckoutCreate { checkout: None, errors: errs });
                }
            }
        }
        let mut billing_data = None;
        if let Some(a) = input.billing_address.as_ref() {
            if a.skip_validation.unwrap_or(false) {
                crate::account::require_any_perm(ctx, &["handle_checkouts"]).await?;
            }
            match validate_checkout_address(a, billing_rules) {
                Ok(d) => billing_data = Some(d),
                Err(mut errs) => {
                    for e in errs.iter_mut() {
                        e.address_type = Some("BILLING".into());
                    }
                    return Ok(CheckoutCreate { checkout: None, errors: errs });
                }
            }
        }
        // Logged-in customer association + default email.
        let mut user_id: Option<i32> = None;
        let mut email = input.email.clone();
        if let Ok((uid, _)) = crate::account::requester(ctx, db).await {
            user_id = Some(uid);
            if email.as_deref().unwrap_or("").is_empty() {
                if let Ok(Some(u)) = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                    .one(db)
                    .await
                {
                    email = Some(u.email);
                }
            }
        }
        let token = saleor_rustify_db::checkout_store::create_checkout_row(
            db,
            ch_id,
            &currency,
            email.as_deref().unwrap_or(""),
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        // Apply channel default country and customer link.
        {
            use saleor_rustify_db::entities::checkout_checkout;
            if let Some(co) = checkout_checkout::Entity::find_by_id(token).one(db).await.map_err(|e| Error::new(e.to_string()))? {
                let mut am: checkout_checkout::ActiveModel = co.into();
                am.country = sea_orm::Set(channel_row.4.clone());
                am.user_id = sea_orm::Set(user_id);
                if let Some(em) = email.as_ref() {
                    am.email = sea_orm::Set(Some(em.clone()));
                }
                am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            }
        }
        // Lines through the rich add path (merge/create, override, metadata, prior).
        if !raw.is_empty() {
            let items: Vec<(i32, i32, Option<rust_decimal::Decimal>)> = input
                .lines
                .iter()
                .zip(raw.iter())
                .map(|(l, (v, q))| {
                    (
                        *v,
                        *q,
                        if can_override_price { parse_price(&l.price) } else { None },
                    )
                })
                .collect();
            let units = unit_prices(
                ctx,
                db,
                &ch,
                &items.iter().map(|(v, _, p)| (*v, *p)).collect::<Vec<_>>(),
            )
            .await?;
            let vids: Vec<i32> = raw.iter().map(|(v, _)| *v).collect();
            let priors = prior_prices_for(db, ch_id, &vids).await;
            let rich: Vec<saleor_rustify_db::checkout_store::LineAdd> = input
                .lines
                .iter()
                .zip(items.iter())
                .map(|(l, (vid, qty, price))| saleor_rustify_db::checkout_store::LineAdd {
                    variant_id: *vid,
                    quantity: *qty,
                    unit_price: units
                        .get(vid)
                        .copied()
                        .unwrap_or(rust_decimal::Decimal::ZERO),
                    price_override: *price,
                    price_override_reason: l.price_override_reason.clone(),
                    force_new_line: l.force_new_line.unwrap_or(false),
                    metadata: l
                        .metadata
                        .as_ref()
                        .filter(|m| !m.is_empty())
                        .map(|m| metadata_items_to_value(m)),
                    private_metadata: None,
                    prior_unit_price: priors.get(vid).copied(),
                })
                .collect();
            if let Err(e) = saleor_rustify_db::checkout_store::add_lines_rich(
                db, token, ch_id, &currency, &rich,
            )
            .await
            {
                let _ = saleor_rustify_db::checkout_store::delete_checkout_row(db, token).await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if let Some(data) = shipping_data {
            if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full(
                db,
                token,
                false,
                &data,
                input.save_shipping_address.unwrap_or(true),
            )
            .await
            {
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if let Some(data) = billing_data {
            if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full(
                db,
                token,
                true,
                &data,
                input.save_billing_address.unwrap_or(true),
            )
            .await
            {
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if let Some(l) = input.language_code.as_ref() {
            let _ = saleor_rustify_db::checkout_store::set_language_code(
                db,
                token,
                crate::gen::language_code_value(l).to_string(),
            )
            .await;
        }
        let meta_value = input
            .metadata
            .as_ref()
            .filter(|m| !m.is_empty())
            .map(|m| metadata_items_to_value(m))
            .unwrap_or_else(|| serde_json::json!({}));
        let private_value = input
            .private_metadata
            .as_ref()
            .filter(|m| !m.is_empty())
            .map(|m| metadata_items_to_value(m))
            .unwrap_or_else(|| serde_json::json!({}));
        if input.metadata.as_ref().map(|m| !m.is_empty()).unwrap_or(false) {
            let _ = saleor_rustify_db::checkout_store::set_metadata_opt(
                db,
                token,
                Some(meta_value.clone()),
            )
            .await;
        }
        if has_private_meta {
            let _ = saleor_rustify_db::checkout_store::set_private_metadata_opt(
                db,
                token,
                Some(private_value.clone()),
            )
            .await;
        }
        // Django metadata_storage row.
        {
            use saleor_rustify_db::entities::checkout_checkoutmetadata;
            let _ = checkout_checkoutmetadata::ActiveModel {
                metadata: sea_orm::Set(meta_value),
                private_metadata: sea_orm::Set(private_value),
                checkout_id: sea_orm::Set(token),
                ..Default::default()
            }
            .insert(db)
            .await;
        }
        if let Err(e) = saleor_rustify_db::checkout_store::sync_checkout_reservations(db, token, ch_id).await {
            eprintln!("sync reservations failed: {e}");
        }
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, token).await {
            return Ok(CheckoutCreate {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutCreate {
            checkout: Some(load_gql_ctx(ctx, db, token, &ch, true).await?),
            errors: vec![],
        })
    }

    async fn checkout_lines_add(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        lines: Vec<gen::CheckoutLineInput>,
        token: Option<String>,
    ) -> Result<CheckoutLinesAdd> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: ckerr_at("id", e, "INVALID"),
                })
            }
        };
        let (co, existing) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (ch_id, currency) = saleor_rustify_db::catalog::channel_info(db, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let wants_price = lines
            .iter()
            .any(|l| l.price.is_some() || l.price_override_reason.is_some());
        let can_override_price = if wants_price {
            price_override_allowed(ctx, db).await?
        } else {
            false
        };
        for l in &lines {
            if let Some(items) = l.metadata.as_ref() {
                if items.iter().any(|m| m.key.trim().is_empty()) {
                    return Ok(CheckoutLinesAdd {
                        checkout: None,
                        errors: ckerr_at(
                            "metadata",
                            "Metadata key cannot be empty.".into(),
                            "REQUIRED",
                        ),
                    });
                }
            }
        }
        let mut invalid = Vec::new();
        let mut raw: Vec<Option<(i32, i32)>> = Vec::new();
        for l in &lines {
            match saleor_rustify_db::catalog::parse_gid(&l.variant_id.0) {
                Some(v) => raw.push(Some((v, l.quantity))),
                None => {
                    invalid.push(l.variant_id.0.clone());
                    raw.push(None);
                }
            }
        }
        if !invalid.is_empty() {
            return Ok(CheckoutLinesAdd {
                checkout: None,
                errors: vec![invalid_gid_error("variantId", &invalid, "GRAPHQL_ERROR")],
            });
        }
        let raw: Vec<(i32, i32)> = raw.into_iter().flatten().collect();
        // Validate added variants only, counting existing lines of the same variant.
        let mut totals: HashMap<i32, i32> = HashMap::new();
        for (v, q) in &raw {
            let existing_qty: i32 = existing
                .iter()
                .filter(|l| !l.is_gift && l.variant_id == *v)
                .map(|l| l.quantity)
                .sum();
            *totals.entry(*v).or_insert(0) += existing_qty + *q;
        }
        let checks: Vec<(i32, i32)> = totals.into_iter().collect();
        let allow_cc = co.assigned_delivery_id.is_none() && co.shipping_method_id.is_none();
        if let Err(e) = validate_checkout_lines_ext(db, ch_id, &checks, allow_cc, None).await {
            return Ok(CheckoutLinesAdd {
                checkout: None,
                errors: vec![e],
            });
        }
        let items: Vec<(i32, i32, Option<rust_decimal::Decimal>)> = lines
            .iter()
            .zip(raw.iter())
            .map(|(l, (v, q))| (*v, *q, if can_override_price { parse_price(&l.price) } else { None }))
            .collect();
        let units = unit_prices(
            ctx,
            db,
            &ch,
            &items.iter().map(|(v, _, p)| (*v, *p)).collect::<Vec<_>>(),
        )
        .await?;
        let vids: Vec<i32> = raw.iter().map(|(v, _)| *v).collect();
        let priors = prior_prices_for(db, ch_id, &vids).await;
        let rich: Vec<saleor_rustify_db::checkout_store::LineAdd> = lines
            .iter()
            .zip(items.iter())
            .map(|(l, (vid, qty, price))| saleor_rustify_db::checkout_store::LineAdd {
                variant_id: *vid,
                quantity: *qty,
                unit_price: units
                    .get(vid)
                    .copied()
                    .unwrap_or(rust_decimal::Decimal::ZERO),
                price_override: *price,
                price_override_reason: l.price_override_reason.clone(),
                force_new_line: l.force_new_line.unwrap_or(false),
                metadata: l
                    .metadata
                    .as_ref()
                    .filter(|m| !m.is_empty())
                    .map(|m| metadata_items_to_value(m)),
                private_metadata: None,
                prior_unit_price: priors.get(vid).copied(),
            })
            .collect();
        if let Err(e) = saleor_rustify_db::checkout_store::add_lines_rich(
            db, t, ch_id, &currency, &rich,
        )
        .await
        {
            return Ok(CheckoutLinesAdd {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        if let Err(e) = saleor_rustify_db::checkout_store::sync_checkout_reservations(db, t, ch_id).await {
            eprintln!("sync reservations failed: {e}");
        }
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, t).await {
            return Ok(CheckoutLinesAdd {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutLinesAdd {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_lines_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        lines: Vec<gen::CheckoutLineUpdateInput>,
        token: Option<String>,
    ) -> Result<CheckoutLinesUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerr_at("id", e.to_string(), "INVALID"),
                })
            }
        };
        let (co, existing) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (ch_id, _) = saleor_rustify_db::catalog::channel_info(db, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Custom price overrides are app-only (`HANDLE_CHECKOUTS`).
        let targets_overridden_line = lines.iter().any(|l| {
            if l.price.is_some() || l.price_override_reason.is_some() {
                return false;
            }
            let target_vid = l
                .variant_id
                .as_ref()
                .and_then(|v| saleor_rustify_db::catalog::parse_gid(&v.0));
            let target_lid = l.line_id.as_ref().and_then(|i| crate::common::parse_uuid_gid(&i.0));
            existing.iter().any(|r| {
                r.price_override.is_some()
                    && (target_lid == Some(r.id)
                        || target_vid.map(|v| v == r.variant_id).unwrap_or(false))
            })
        });
        let wants_price = lines
            .iter()
            .any(|l| l.price.is_some() || l.price_override_reason.is_some())
            || targets_overridden_line;
        let can_override_price = if wants_price {
            price_override_allowed(ctx, db).await?
        } else {
            is_app_handle_checkouts(ctx, db).await
        };
        // Resolve line ids to variants up front so quantity increases get
        // the same stock/limit validation as adds (Django revalidates).
        let mut to_check: Vec<(i32, i32)> = vec![];
        let mut resolved: Vec<(Uuid, i32, Option<rust_decimal::Decimal>, Option<String>, Option<Vec<crate::common::MetadataInput>>)> = vec![];
        for l in &lines {
            if l.line_id.is_some() && l.variant_id.is_some() {
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerr_at(
                        "",
                        "Argument 'line_id' cannot be combined with 'variant_id'".into(),
                        "GRAPHQL_ERROR",
                    ),
                });
            }
            let lid = if let Some(li) = l.line_id.as_ref() {
                match crate::common::parse_uuid_gid(&li.0) {
                    Some(v) => v,
                    None => {
                        return Ok(CheckoutLinesUpdate {
                            checkout: None,
                            errors: ckerr_at("lineId", format!("Invalid ID: {}", li.0), "INVALID"),
                        })
                    }
                }
            } else if let Some(vi) = l.variant_id.as_ref() {
                let Some(vid) = saleor_rustify_db::catalog::parse_gid(&vi.0) else {
                    return Ok(CheckoutLinesUpdate {
                        checkout: None,
                        errors: ckerr_at("variantId", format!("Invalid ID: {}", vi.0), "INVALID"),
                    });
                };
                let matches: Vec<_> = existing.iter().filter(|r| r.variant_id == vid).collect();
                if matches.len() > 1 {
                    return Ok(CheckoutLinesUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "variantId",
                            "Variant is present in more than one line.".into(),
                            "INVALID",
                        ),
                    });
                }
                match matches.first() {
                    Some(row) => row.id,
                    None => {
                        return Ok(CheckoutLinesUpdate {
                            checkout: None,
                            errors: ckerr_at(
                                "variantId",
                                "Variant not found in checkout.".into(),
                                "NOT_FOUND",
                            ),
                        })
                    }
                }
            } else {
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerrs("lineId is required".into(), "NOT_FOUND"),
                });
            };
            let row = existing.iter().find(|r| r.id == lid);
            let qty = match l.quantity {
                Some(q) => q.max(0),
                None => {
                    if l.price.is_none() && l.price_override_reason.is_none() {
                        return Ok(CheckoutLinesUpdate {
                            checkout: None,
                            errors: ckerr_at(
                                "quantity",
                                "This field is required.".into(),
                                "REQUIRED",
                            ),
                        });
                    }
                    row.map(|r| r.quantity).unwrap_or(1)
                }
            };
            if let Some(row) = row {
                if row.is_gift {
                    return Ok(CheckoutLinesUpdate {
                        checkout: None,
                        errors: vec![GqlCheckoutError {
                            field: Some("lineId".into()),
                            message: Some("Cannot edit a gift line.".into()),
                            code: Some("NON_EDITABLE_GIFT_LINE".into()),
                            variants: None,
                            lines: vec![ID(crate::common::gid("CheckoutLine", lid))],
                            address_type: None,
                            promo_code_details: None,
                        }],
                    });
                }
            }
            if let Some(items) = l.metadata.as_ref() {
                if items.iter().any(|m| m.key.trim().is_empty()) {
                    return Ok(CheckoutLinesUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "metadata",
                            "Metadata key cannot be empty.".into(),
                            "REQUIRED",
                        ),
                    });
                }
            }
            if qty > 0 {
                if let Some(row) = row {
                    to_check.push((row.variant_id, qty));
                }
            }
            resolved.push((
                lid,
                qty,
                parse_price(&l.price),
                l.price_override_reason.clone(),
                l.metadata.clone(),
            ));
        }
        if !to_check.is_empty() {
            let allow_cc = co.assigned_delivery_id.is_none() && co.shipping_method_id.is_none();
            if let Err(e) = validate_checkout_lines_ext(db, ch_id, &to_check, allow_cc, None).await {
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: vec![e],
                });
            }
        }
        let deleted_ids: std::collections::HashSet<Uuid> = resolved
            .iter()
            .filter(|(_, qty, _, _, _)| *qty <= 0)
            .map(|(lid, _, _, _, _)| *lid)
            .collect();
        for (lid, qty, price, reason, metadata) in resolved {
            if qty > 0 && deleted_ids.contains(&lid) {
                continue;
            }
            if let Err(e) =
                saleor_rustify_db::checkout_store::update_line_quantity(db, t, lid, qty).await
            {
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
            if qty > 0 {
                let row = existing.iter().find(|r| r.id == lid);
                let should_apply_price = price.is_some()
                    || reason.is_some()
                    || (can_override_price && row.and_then(|r| r.price_override).is_some() && price.is_none());
                if should_apply_price {
                    if let Err(e) = saleor_rustify_db::checkout_store::set_line_price_override(
                        db,
                        t,
                        lid,
                        price,
                        reason,
                    )
                    .await
                    {
                        return Ok(CheckoutLinesUpdate {
                            checkout: None,
                            errors: ckerr(e.to_string()),
                        });
                    }
                }
                if let Some(items) = metadata.as_ref() {
                    if !items.is_empty() {
                        let base = row
                            .map(|r| r.metadata.clone())
                            .unwrap_or(serde_json::json!({}));
                        let merged = crate::common::merge_metadata(&base, items);
                        if let Err(e) = saleor_rustify_db::checkout_store::set_line_metadata(
                            db, t, lid, merged,
                        )
                        .await
                        {
                            return Ok(CheckoutLinesUpdate {
                                checkout: None,
                                errors: ckerr(e.to_string()),
                            });
                        }
                    }
                }
            }
        }
        if let Err(e) =
            saleor_rustify_db::checkout_store::sync_checkout_reservations(db, t, ch_id).await
        {
            eprintln!("sync reservations failed: {e}");
        }
        // Totals failures fail the mutation loudly (store contract):
        // serving a stale total would charge the wrong amount downstream.
        // The full refresh also re-evaluates line promotions for the new
        // quantities (a plain totals refresh would keep the old discount).
        if let Err(e) =
            saleor_rustify_db::checkout_store::refresh_checkout_discounts_and_totals(db, t).await
        {
            return Ok(CheckoutLinesUpdate {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutLinesUpdate {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_line_delete(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        #[graphql(name = "lineId")] line_id: Option<ID>,
        token: Option<String>,
    ) -> Result<CheckoutLineDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutLineDelete {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let Some(lid) = line_id
            .as_ref()
            .and_then(|i| crate::common::parse_uuid_gid(&i.0))
        else {
            return Ok(CheckoutLineDelete {
                checkout: None,
                errors: ckerr("lineId is required".into()),
            });
        };
        // Saleor 3.23 parity: gift lines cannot be deleted directly.
        {
            use saleor_rustify_db::entities::checkout_checkoutline::{
                Column as CLCol, Entity as CLEnt,
            };
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            if let Ok(Some(line)) = CLEnt::find()
                .filter(CLCol::Id.eq(lid))
                .filter(CLCol::CheckoutId.eq(t))
                .one(db)
                .await
            {
                if line.is_gift {
                    return Ok(CheckoutLineDelete {
                        checkout: None,
                        errors: vec![GqlCheckoutError {
                            field: Some("lineId".into()),
                            message: Some("Cannot delete a gift line.".into()),
                            code: Some("NON_REMOVABLE_GIFT_LINE".into()),
                            variants: None,
                            lines: vec![ID(crate::common::gid("CheckoutLine", lid))],
                            address_type: None,
                            promo_code_details: None,
                        }],
                    });
                }
            }
        }
        if let Err(e) = saleor_rustify_db::checkout_store::delete_line(db, t, lid).await {
            return Ok(CheckoutLineDelete {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        // Totals failures fail the mutation loudly (store contract):
        // serving a stale total would charge the wrong amount downstream.
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, t).await {
            return Ok(CheckoutLineDelete {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutLineDelete {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_delete(&self, ctx: &Context<'_>, id: ID) -> Result<CheckoutDelete> {
        crate::account::require_any_perm(ctx, &["manage_checkouts"]).await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let raw_gid = id.0.as_str();
        // GID type validation (Django `get_node_or_error`):
        if let Some((ty, _)) = crate::common::split_gid(raw_gid) {
            if ty != "Checkout" {
                return Ok(CheckoutDelete {
                    checkout: None,
                    errors: ckerr_at(
                        "id",
                        format!(
                            "Invalid ID: {raw_gid}. Expected: Checkout, received: {ty}."
                        ),
                        "GRAPHQL_ERROR",
                    ),
                });
            }
        }
        let Some(t) = crate::common::parse_uuid_gid(raw_gid) else {
            return Ok(CheckoutDelete {
                checkout: None,
                errors: ckerr_at("id", format!("Invalid ID: {raw_gid}"), "GRAPHQL_ERROR"),
            });
        };
        let exists = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .is_some();
        if !exists {
            return Ok(CheckoutDelete {
                checkout: None,
                errors: ckerr_at(
                    "id",
                    format!("Couldn't resolve to a node: {raw_gid}"),
                    "NOT_FOUND",
                ),
            });
        }
        {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            let has_tx = saleor_rustify_db::entities::payment_transactionitem::Entity::find()
                .filter(
                    saleor_rustify_db::entities::payment_transactionitem::Column::CheckoutId
                        .eq(t),
                )
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some();
            if has_tx {
                return Ok(CheckoutDelete {
                    checkout: None,
                    errors: ckerr_at(
                        "id",
                        "Cannot delete checkout with attached transactions.".into(),
                        "INVALID",
                    ),
                });
            }
        }
        if let Err(e) = saleor_rustify_db::checkout_store::delete_checkout_row(db, t).await {
            return Ok(CheckoutDelete {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        Ok(CheckoutDelete {
            checkout: None,
            errors: vec![],
        })
    }

    async fn checkout_email_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        email: String,
        id: Option<ID>,
        token: Option<String>,
    ) -> Result<CheckoutEmailUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutEmailUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        // Django validates blank vs invalid email separately (checkout_email_update.py).
        if email.trim().is_empty() {
            return Ok(CheckoutEmailUpdate {
                checkout: None,
                errors: vec![GqlCheckoutError {
                    field: Some("email".into()),
                    message: Some("This field cannot be blank.".into()),
                    code: Some("REQUIRED".into()),
                    variants: None,
                    lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                }],
            });
        }
        if !email.contains('@') {
            return Ok(CheckoutEmailUpdate {
                checkout: None,
                errors: vec![GqlCheckoutError {
                    field: Some("email".into()),
                    message: Some("Enter a valid email address.".into()),
                    code: Some("INVALID".into()),
                    variants: None,
                    lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                }],
            });
        }
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(e) = saleor_rustify_db::checkout_store::set_email_opt(db, t, Some(email)).await {
            return Ok(CheckoutEmailUpdate {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        Ok(CheckoutEmailUpdate {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_customer_attach(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        #[graphql(name = "customerId")] customer_id: Option<ID>,
        id: Option<ID>,
        token: Option<String>,
    ) -> Result<CheckoutCustomerAttach> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutCustomerAttach {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        if co.user_id.is_some() {
            return Err(crate::common::permission_denied_msg(
                "You cannot reassign a checkout that is already attached to a user.",
            ));
        }
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let req = crate::account::requester(ctx, db).await.ok();
        let customer_uid: i32 = if let Some(cid) = customer_id.as_ref() {
            let parsed = saleor_rustify_db::catalog::parse_gid(&cid.0)
                .ok_or_else(|| Error::new("invalid customer id"))?;
            let req_gid = req.as_ref().map(|(_, g)| g.clone());
            if req_gid.as_deref() != Some(cid.0.as_str()) {
                if let Some((uid, _)) = req {
                    let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .ok_or_else(|| Error::new("user not found"))?;
                    if !user.is_superuser
                        && !user_has_perm_code(db, uid, "impersonate_user").await
                    {
                        return Err(crate::common::permission_denied(&["impersonate_user"]));
                    }
                } else if crate::account::app_caller(ctx, db).await.is_ok() {
                    let app_id = crate::account::app_caller(ctx, db).await.unwrap();
                    let perms = saleor_rustify_db::apps::app_permissions(db, app_id)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    if !perms.iter().any(|p| p == "impersonate_user") {
                        return Err(crate::common::permission_denied(&["impersonate_user"]));
                    }
                } else {
                    return Err(crate::common::permission_denied(&["impersonate_user"]));
                }
            }
            parsed
        } else if let Some((uid, _)) = req {
            uid
        } else if crate::account::app_caller(ctx, db).await.is_ok() {
            return Ok(CheckoutCustomerAttach {
                checkout: None,
                errors: ckerr_at(
                    "customerId",
                    "The customerId value must be provided when running mutation as app.".into(),
                    "REQUIRED",
                ),
            });
        } else {
            return Err(crate::common::permission_denied(&[]));
        };
        use sea_orm::EntityTrait;
        let customer = saleor_rustify_db::entities::account_user::Entity::find_by_id(customer_uid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        if let Err(e) = saleor_rustify_db::checkout_store::set_customer_opt(db, t, Some(customer_uid)).await {
            return Ok(CheckoutCustomerAttach {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        if let Err(e) = saleor_rustify_db::checkout_store::set_email_opt(db, t, Some(customer.email.clone())).await {
            return Ok(CheckoutCustomerAttach {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        Ok(CheckoutCustomerAttach {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_customer_detach(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        token: Option<String>,
    ) -> Result<CheckoutCustomerDetach> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutCustomerDetach {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        if let Some(owner) = co.user_id {
            let req_uid = crate::account::requester(ctx, db).await.ok().map(|(u, _)| u);
            let app_ok = match crate::account::app_caller(ctx, db).await {
                Ok(aid) => saleor_rustify_db::apps::app_permissions(db, aid)
                    .await
                    .map(|ps| ps.iter().any(|p| p == "impersonate_user"))
                    .unwrap_or(false),
                Err(_) => false,
            };
            if let Some(uid) = req_uid {
                if uid != owner {
                    return Err(crate::common::permission_denied(&[]));
                }
            } else if !app_ok {
                return Err(crate::common::permission_denied(&[]));
            }
        }
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(e) = saleor_rustify_db::checkout_store::set_customer_opt(db, t, None).await {
            return Ok(CheckoutCustomerDetach {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        Ok(CheckoutCustomerDetach {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_customer_note_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "customerNote")] customer_note: String,
        id: ID,
    ) -> Result<CheckoutCustomerNoteUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(Some(id), None, None) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutCustomerNoteUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(e) = saleor_rustify_db::checkout_store::set_note_text(db, t, customer_note).await
        {
            return Ok(CheckoutCustomerNoteUpdate {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        Ok(CheckoutCustomerNoteUpdate {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_shipping_address_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        #[graphql(name = "shippingAddress")] shipping_address: gen::AddressInput,
        #[graphql(name = "validationRules")] validation_rules: Option<gen::CheckoutAddressValidationRules>,
        #[graphql(name = "saveAddress")] save_address: Option<bool>,
        token: Option<String>,
    ) -> Result<CheckoutShippingAddressUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutShippingAddressUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if co.collection_point_id.is_some() {
            return Ok(CheckoutShippingAddressUpdate {
                checkout: None,
                errors: ckerr_at(
                    "shippingAddress",
                    "Shipping address cannot be changed for click and collect.".into(),
                    "SHIPPING_CHANGE_FORBIDDEN",
                ),
            });
        }
        // Legacy stock calculation excludes stock when the channel has no
        // shipping zones; Saleor reports insufficient stock for the lines.
        {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            let legacy = saleor_rustify_db::entities::site_sitesettings::Entity::find()
                .one(db)
                .await
                .ok()
                .flatten()
                .map(|s| s.use_legacy_shipping_zone_stock_availability)
                .unwrap_or(false);
            if legacy {
                let zones = saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
                    .filter(
                        saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId
                            .eq(co.channel_id),
                    )
                    .all(db)
                    .await
                    .map(|v| v.len())
                    .unwrap_or(1);
                if zones == 0 {
                    return Ok(CheckoutShippingAddressUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "quantity",
                            "Insufficient stock.".into(),
                            "INSUFFICIENT_STOCK",
                        ),
                    });
                }
            }
        }
        if shipping_address.skip_validation.unwrap_or(false) {
            crate::account::require_any_perm(ctx, &["handle_checkouts"]).await?;
        }
        let data = match validate_checkout_address(&shipping_address, validation_rules.as_ref()) {
            Ok(d) => d,
            Err(errs) => {
                return Ok(CheckoutShippingAddressUpdate {
                    checkout: None,
                    errors: errs,
                })
            }
        };
        if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full(
            db, t, false, &data, save_address.unwrap_or(true),
        ).await {
            return Ok(CheckoutShippingAddressUpdate {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        let _ = saleor_rustify_db::checkout_store::clear_inapplicable_voucher(
            db, t, &data.country,
        )
        .await;
        Ok(CheckoutShippingAddressUpdate {
            checkout: Some(load_gql_ctx(ctx, db, t, &ch, true).await?),
            errors: vec![],
        })
    }

    async fn checkout_billing_address_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "billingAddress")] billing_address: gen::AddressInput,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        #[graphql(name = "validationRules")] validation_rules: Option<gen::CheckoutAddressValidationRules>,
        #[graphql(name = "saveAddress")] save_address: Option<bool>,
        token: Option<String>,
    ) -> Result<CheckoutBillingAddressUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutBillingAddressUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if billing_address.skip_validation.unwrap_or(false) {
            crate::account::require_any_perm(ctx, &["handle_checkouts"]).await?;
        }
        let data = match validate_checkout_address(&billing_address, validation_rules.as_ref()) {
            Ok(d) => d,
            Err(errs) => {
                return Ok(CheckoutBillingAddressUpdate {
                    checkout: None,
                    errors: errs,
                })
            }
        };
        if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full(
            db, t, true, &data, save_address.unwrap_or(true),
        ).await {
            return Ok(CheckoutBillingAddressUpdate {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        Ok(CheckoutBillingAddressUpdate {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_shipping_method_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        #[graphql(name = "shippingMethodId")] shipping_method_id: Option<ID>,
        token: Option<String>,
    ) -> Result<CheckoutShippingMethodUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutShippingMethodUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let Some((co, _)) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(CheckoutShippingMethodUpdate {
                checkout: None,
                errors: ckerr_at("id", format!("Couldn't resolve to a node: {t}"), "NOT_FOUND"),
            });
        };
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let mid = shipping_method_id
            .as_ref()
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0));
        // Unavailable variant check.
        let line_items: Vec<(i32, i32)> = {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::checkout_checkoutline::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::VariantId)
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Quantity)
                .filter(saleor_rustify_db::entities::checkout_checkoutline::Column::CheckoutId.eq(t))
                .into_tuple()
                .all(db)
                .await
                .unwrap_or_default()
        };
        if !line_items.is_empty() {
            if let Err(e) = saleor_rustify_db::checkout_store::validate_lines_ext(
                db,
                co.channel_id,
                &line_items,
                true,
                None,
            )
            .await
            {
                if e.code == "UNAVAILABLE_VARIANT_IN_CHANNEL" {
                    return Ok(CheckoutShippingMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("lines", e.message, e.code),
                    });
                }
            }
        }
        if mid.is_some()
            && !saleor_rustify_db::checkout_store::checkout_requires_shipping(db, t)
                .await
                .unwrap_or(true)
        {
            return Ok(CheckoutShippingMethodUpdate {
                checkout: None,
                errors: ckerr_at(
                    "shippingMethod",
                    "This checkout doesn't need shipping".into(),
                    "SHIPPING_NOT_REQUIRED",
                ),
            });
        }
        // Zone applicability check.
        if let Some(m) = mid {
            use sea_orm::EntityTrait;
            let method = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(m)
                .one(db)
                .await
                .ok()
                .flatten();
            if let Some(method) = method {
                let zone_in_channel = {
                    use sea_orm::{ColumnTrait, QueryFilter};
                    saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
                        .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ShippingzoneId.eq(method.shipping_zone_id))
                        .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId.eq(co.channel_id))
                        .one(db)
                        .await
                        .ok()
                        .flatten()
                        .is_some()
                };
                if !zone_in_channel {
                    return Ok(CheckoutShippingMethodUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "shippingMethod",
                            "This shipping method is not applicable.".into(),
                            "SHIPPING_METHOD_NOT_APPLICABLE",
                        ),
                    });
                }
                let zone = saleor_rustify_db::entities::shipping_shippingzone::Entity::find_by_id(
                    method.shipping_zone_id,
                )
                .one(db)
                .await
                .ok()
                .flatten();
                let addr_country = if let Some(aid) = co.shipping_address_id {
                    saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                        .one(db)
                        .await
                        .ok()
                        .flatten()
                        .map(|a| a.country.clone())
                } else {
                    None
                };
                if let (Some(zone), Some(country)) = (zone, addr_country) {
                    let countries = zone.countries.clone();
                    let contains = countries
                        .trim_matches(|c| c == '{' || c == '}')
                        .split(',')
                        .map(|s| s.trim().trim_matches('"'))
                        .any(|c| c.eq_ignore_ascii_case(&country));
                    if !contains {
                        return Ok(CheckoutShippingMethodUpdate {
                            checkout: None,
                            errors: ckerr_at(
                                "shippingMethod",
                                "This shipping method is not applicable.".into(),
                                "SHIPPING_METHOD_NOT_APPLICABLE",
                            ),
                        });
                    }
                }
            }
        }
        let set_res = match mid {
            Some(m) => saleor_rustify_db::checkout_store::set_assigned_delivery_shipping_method(db, t, m)
                .await
                .map(|_| ()),
            None => {
                let _ = saleor_rustify_db::checkout_store::set_shipping_method_opt(db, t, None).await;
                let _ = saleor_rustify_db::checkout_store::set_shipping_method_name_opt(db, t, None).await;
                saleor_rustify_db::checkout_store::set_assigned_delivery_opt(db, t, None).await
            }
        };
        if let Err(e) = set_res {
            return Ok(CheckoutShippingMethodUpdate {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        // Totals failures fail the mutation loudly (store contract):
        // serving a stale total would charge the wrong amount downstream.
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, t).await {
            return Ok(CheckoutShippingMethodUpdate {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutShippingMethodUpdate {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_delivery_method_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "deliveryMethodId")] delivery_method_id: Option<ID>,
        id: Option<ID>,
        token: Option<String>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
    ) -> Result<CheckoutDeliveryMethodUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutDeliveryMethodUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let Some((co, _)) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(CheckoutDeliveryMethodUpdate {
                checkout: None,
                errors: ckerr_at("id", format!("Couldn't resolve to a node: {t}"), "NOT_FOUND"),
            });
        };
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Validate checkout lines have channel listings.
        let line_items: Vec<(i32, i32)> = {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::checkout_checkoutline::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::VariantId)
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Quantity)
                .filter(saleor_rustify_db::entities::checkout_checkoutline::Column::CheckoutId.eq(t))
                .into_tuple()
                .all(db)
                .await
                .unwrap_or_default()
        };
        if !line_items.is_empty() {
            if let Err(e) = saleor_rustify_db::checkout_store::validate_lines_ext(
                db,
                co.channel_id,
                &line_items,
                true,
                None,
            )
            .await
            {
                if matches!(
                    e.code,
                    "UNAVAILABLE_VARIANT_IN_CHANNEL" | "PRODUCT_UNAVAILABLE_FOR_PURCHASE"
                ) {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("lines", e.message, "UNAVAILABLE_VARIANT_IN_CHANNEL"),
                    });
                }
            }
        }
        let prev_was_cc = co.collection_point_id.is_some();
        if let Some(dm) = delivery_method_id.as_ref() {
            // Decode base64 Global ID strictly so wrong node types return `deliveryMethodId`.
            use base64::Engine;
            let decoded_type = base64::engine::general_purpose::STANDARD
                .decode(dm.0.as_bytes())
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .and_then(|s| s.split_once(':').map(|(t, _)| t.to_string()));
            if matches!(decoded_type.as_deref(), Some("ShippingMethod") | Some("ShippingMethodType")) {
                let Some(mid) = saleor_rustify_db::catalog::parse_gid(&dm.0) else {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("deliveryMethodId", "Invalid shipping method ID.".into(), "INVALID"),
                    });
                };
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
                let method = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
                    .one(db)
                    .await
                    .ok()
                    .flatten();
                let Some(method) = method else {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "deliveryMethodId",
                            "This shipping method is not applicable.".into(),
                            "DELIVERY_METHOD_NOT_APPLICABLE",
                        ),
                    });
                };
                let zone_in_channel = saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
                    .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ShippingzoneId.eq(method.shipping_zone_id))
                    .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId.eq(co.channel_id))
                    .one(db)
                    .await
                    .ok()
                    .flatten()
                    .is_some();
                if !zone_in_channel {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "deliveryMethodId",
                            "This shipping method is not applicable.".into(),
                            "DELIVERY_METHOD_NOT_APPLICABLE",
                        ),
                    });
                }
                if let Err(e) = saleor_rustify_db::checkout_store::set_assigned_delivery_shipping_method(
                    db,
                    t,
                    mid,
                )
                .await
                {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("deliveryMethodId", e.to_string(), "INVALID"),
                    });
                }
                if prev_was_cc {
                    let _ = saleor_rustify_db::checkout_store::set_shipping_address_id_opt(db, t, None).await;
                }
            } else if decoded_type.as_deref() == Some("Warehouse") {
                let Some(wid) = crate::common::parse_uuid_gid(&dm.0) else {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("deliveryMethodId", "Invalid warehouse ID.".into(), "INVALID"),
                    });
                };
                use sea_orm::EntityTrait;
                let wh = saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(wid)
                    .one(db)
                    .await
                    .ok()
                    .flatten();
                let Some(wh) = wh else {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "deliveryMethodId",
                            "This collection point is not applicable.".into(),
                            "DELIVERY_METHOD_NOT_APPLICABLE",
                        ),
                    });
                };
                if wh.click_and_collect_option.eq_ignore_ascii_case("disabled") {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "deliveryMethodId",
                            "This collection point is not applicable.".into(),
                            "DELIVERY_METHOD_NOT_APPLICABLE",
                        ),
                    });
                }
                if let Err(e) =
                    saleor_rustify_db::checkout_store::set_collection_point_opt(db, t, Some(wid))
                        .await
                {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("deliveryMethodId", e.to_string(), "INVALID"),
                    });
                }
                // Clone the warehouse address (Saleor never links checkout.shipping_address
                // directly to warehouse.address, so editing either won't mutate the other).
                let cloned_addr_id = {
                    use sea_orm::{ActiveModelTrait, Set};
                    if let Ok(Some(wa)) = saleor_rustify_db::entities::account_address::Entity::find_by_id(wh.address_id)
                        .one(db)
                        .await
                    {
                        saleor_rustify_db::entities::account_address::ActiveModel {
                            first_name: Set(wa.first_name),
                            last_name: Set(wa.last_name),
                            company_name: Set(wa.company_name),
                            street_address_1: Set(wa.street_address_1),
                            street_address_2: Set(wa.street_address_2),
                            city: Set(wa.city),
                            city_area: Set(wa.city_area),
                            postal_code: Set(wa.postal_code),
                            country: Set(wa.country),
                            country_area: Set(wa.country_area),
                            phone: Set(wa.phone),
                            validation_skipped: Set(wa.validation_skipped),
                            metadata: Set(wa.metadata),
                            private_metadata: Set(wa.private_metadata),
                            ..Default::default()
                        }
                        .insert(db)
                        .await
                        .ok()
                        .map(|a| a.id)
                    } else {
                        None
                    }
                };
                if let Some(aid) = cloned_addr_id {
                    let _ = saleor_rustify_db::checkout_store::set_shipping_address_id_opt(db, t, Some(aid)).await;
                }
                let _ =
                    saleor_rustify_db::checkout_store::set_shipping_method_opt(db, t, None).await;
                let _ = saleor_rustify_db::checkout_store::set_shipping_method_name_opt(db, t, None).await;
                let _ = saleor_rustify_db::checkout_store::set_assigned_delivery_opt(db, t, None)
                    .await;
            } else {
                // Distinguish a valid non-delivery Global ID (e.g. `Address:123` -> INVALID)
                // from an unparseable/nonexistent ID (`App:1234:some-id` -> DELIVERY_METHOD_NOT_APPLICABLE).
                let is_well_formed_int_gid = base64::engine::general_purpose::STANDARD
                    .decode(dm.0.as_bytes())
                    .ok()
                    .and_then(|b| String::from_utf8(b).ok())
                    .and_then(|s| s.split_once(':').map(|(_, pk)| pk.parse::<i32>().is_ok()))
                    .unwrap_or(false);
                let code = if is_well_formed_int_gid {
                    "INVALID"
                } else {
                    "DELIVERY_METHOD_NOT_APPLICABLE"
                };
                return Ok(CheckoutDeliveryMethodUpdate {
                    checkout: None,
                    errors: ckerr_at("deliveryMethodId", "Invalid delivery method ID.".into(), code),
                });
            }
        } else {
            let _ = saleor_rustify_db::checkout_store::set_shipping_method_opt(db, t, None).await;
            let _ = saleor_rustify_db::checkout_store::set_shipping_method_name_opt(db, t, None).await;
            let _ = saleor_rustify_db::checkout_store::set_collection_point_opt(db, t, None).await;
            let _ = saleor_rustify_db::checkout_store::set_assigned_delivery_opt(db, t, None).await;
            if prev_was_cc {
                let _ = saleor_rustify_db::checkout_store::set_shipping_address_id_opt(db, t, None).await;
            }
        }
        // Totals failures fail the mutation loudly (store contract):
        // serving a stale total would charge the wrong amount downstream.
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, t).await {
            return Ok(CheckoutDeliveryMethodUpdate {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutDeliveryMethodUpdate {
            checkout: Some(load_gql_ctx(ctx, db, t, &ch, true).await?),
            errors: vec![],
        })
    }

    async fn checkout_language_code_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        #[graphql(name = "languageCode")] language_code: gen::LanguageCodeEnum,
        token: Option<String>,
    ) -> Result<CheckoutLanguageCodeUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutLanguageCodeUpdate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(e) = saleor_rustify_db::checkout_store::set_language_code(
            db,
            t,
            crate::gen::language_code_value(&language_code).to_string(),
        )
        .await
        {
            return Ok(CheckoutLanguageCodeUpdate {
                checkout: None,
                errors: ckerr(e.to_string()),
            });
        }
        Ok(CheckoutLanguageCodeUpdate {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_add_promo_code(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        #[graphql(name = "promoCode")] promo_code: String,
        token: Option<String>,
    ) -> Result<CheckoutAddPromoCode> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutAddPromoCode {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let Some((co, _)) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(CheckoutAddPromoCode {
                checkout: None,
                errors: ckerr_at("id", format!("Couldn't resolve to a node: {t}"), "NOT_FOUND"),
            });
        };
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Validate checkout lines have channel listings.
        let line_items: Vec<(i32, i32)> = {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::checkout_checkoutline::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::VariantId)
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Quantity)
                .filter(saleor_rustify_db::entities::checkout_checkoutline::Column::CheckoutId.eq(t))
                .into_tuple()
                .all(db)
                .await
                .unwrap_or_default()
        };
        if !line_items.is_empty() {
            if let Err(e) = saleor_rustify_db::checkout_store::validate_lines_ext(
                db,
                co.channel_id,
                &line_items,
                true,
                None,
            )
            .await
            {
                if matches!(
                    e.code,
                    "UNAVAILABLE_VARIANT_IN_CHANNEL" | "PRODUCT_UNAVAILABLE_FOR_PURCHASE"
                ) {
                    return Ok(CheckoutAddPromoCode {
                        checkout: None,
                        errors: ckerr_at("lines", e.message, "UNAVAILABLE_VARIANT_IN_CHANNEL"),
                    });
                }
            }
        }
        // Django dispatches on code existence: an existing voucher code always
        // takes the voucher path (even when rejected); otherwise a gift card
        // is tried. An unknown/unusable code reports INVALID/NOT_FOUND.
        let clean_code = promo_code.trim();
        let voucher_exists = {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            saleor_rustify_db::entities::discount_vouchercode::Entity::find()
                .filter(saleor_rustify_db::entities::discount_vouchercode::Column::Code.eq(clean_code))
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some()
        };
        if voucher_exists {
            match saleor_rustify_db::promotions::apply_voucher(db, t, clean_code, &ch).await {
                Ok(_) => {}
                Err(saleor_rustify_db::DbError::PromoRejected(r)) => {
                    return Ok(CheckoutAddPromoCode {
                        checkout: None,
                        errors: ckerr_promo("promoCode", r.message.clone(), r.code, &r.rejection),
                    });
                }
                Err(e) => {
                    return Ok(CheckoutAddPromoCode {
                        checkout: None,
                        errors: ckerrs(e.to_string(), "INVALID"),
                    });
                }
            }
        } else {
            // Respect channel's `allow_legacy_gift_card_use` setting (Saleor 3.23).
            let allow_gc: bool = {
                use sea_orm::{EntityTrait, QuerySelect};
                saleor_rustify_db::entities::channel_channel::Entity::find_by_id(co.channel_id)
                    .select_only()
                    .column(saleor_rustify_db::entities::channel_channel::Column::AllowLegacyGiftCardUse)
                    .into_tuple::<bool>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .unwrap_or(true)
            };
            if !allow_gc {
                return Ok(CheckoutAddPromoCode {
                    checkout: None,
                    errors: ckerr_at(
                        "promoCode",
                        "Adding gift card to checkout in this channel is not allowed.".into(),
                        "GIFT_CARD_NOT_APPLICABLE",
                    ),
                });
            }
            if saleor_rustify_db::giftcards::attach_to_checkout(
                db,
                t,
                clean_code,
                &co.currency,
                co.user_id,
            )
            .await
            .is_err()
            {
                return Ok(CheckoutAddPromoCode {
                    checkout: None,
                    errors: ckerr_invalid_promo_not_found(),
                });
            }
        }
        // Totals failures fail the mutation loudly (store contract):
        // serving a stale total would charge the wrong amount downstream.
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, t).await {
            return Ok(CheckoutAddPromoCode {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutAddPromoCode {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn checkout_remove_promo_code(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "checkoutId")] checkout_id: Option<ID>,
        id: Option<ID>,
        #[graphql(name = "promoCode")] promo_code: Option<String>,
        #[graphql(name = "promoCodeId")] promo_code_id: Option<ID>,
        token: Option<String>,
    ) -> Result<CheckoutRemovePromoCode> {
        let _ = promo_code_id;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let t = match resolve_token(id, checkout_id, token) {
            Ok(t) => t,
            Err(e) => {
                return Ok(CheckoutRemovePromoCode {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                })
            }
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        // Never hardcode channel slugs (multi-channel correctness):
        // resolve the checkout's real channel from the database.
        // The checkout's own channel — resolved, never defaulted: a
        // missing channel row is data corruption and must error loudly,
        // not silently serve another shop's catalog.
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let code = promo_code.clone().unwrap_or_default();
        let cleared = saleor_rustify_db::checkout_store::remove_voucher_code(
            db,
            t,
            if code.is_empty() { None } else { Some(&code) },
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        if !cleared && !code.is_empty() {
            // Maybe a gift card: detach is idempotent, missing → error.
            if let Err(e) = saleor_rustify_db::giftcards::detach_from_checkout(db, t, &code).await {
                return Ok(CheckoutRemovePromoCode {
                    checkout: None,
                    errors: ckerr(format!("promo code not found: {e}")),
                });
            }
        }
        // Totals failures fail the mutation loudly (store contract):
        // serving a stale total would charge the wrong amount downstream.
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(db, t).await {
            return Ok(CheckoutRemovePromoCode {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        Ok(CheckoutRemovePromoCode {
            checkout: Some(load_gql(db, t, &ch).await?),
            errors: vec![],
        })
    }

    async fn agent_checkout(
        &self,
        ctx: &Context<'_>,
        message: String,
        channel: Option<String>,
        email: Option<String>,
    ) -> Result<AgentCheckoutResult> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let ch = channel.unwrap_or_else(saleor_rustify_db::catalog::fallback_channel_slug);
        let plan = saleor_rustify_ai::agent::plan_checkout(db, &ch, &message)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if plan.lines.is_empty() {
            return Err(Error::new(
                plan.questions
                    .first()
                    .cloned()
                    .unwrap_or_else(|| "no purchasable items found".into()),
            ));
        }
        let (ch_id, currency) = saleor_rustify_db::catalog::channel_info(db, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let token = saleor_rustify_db::checkout_store::create_checkout_row(
            db,
            ch_id,
            &currency,
            email.as_deref().unwrap_or(""),
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        let vids: Vec<i32> = plan.lines.iter().map(|l| l.variant_id).collect();
        let pricing = saleor_rustify_db::catalog::checkout_pricing(db, &ch, &vids)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let items: Vec<saleor_rustify_db::checkout_store::NewLine> = plan
            .lines
            .iter()
            .map(|l| {
                let unit = pricing
                    .get(&l.variant_id)
                    .map(|(m, _)| m.amount)
                    .unwrap_or(rust_decimal::Decimal::ZERO);
                saleor_rustify_db::checkout_store::NewLine {
                    variant_id: l.variant_id,
                    quantity: l.quantity,
                    unit_price: unit,
                    price_override: None,
                }
            })
            .collect();
        saleor_rustify_db::checkout_store::add_lines_tx(db, token, ch_id, &currency, &items)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        saleor_rustify_db::checkout_store::refresh_totals(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (co, lines) = saleor_rustify_db::checkout_store::load_checkout(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout vanished"))?;
        Ok(AgentCheckoutResult {
            checkout: to_gql_checkout(&co, &lines, &ch),
            notes: plan.notes,
            questions: plan.questions,
        })
    }
}
