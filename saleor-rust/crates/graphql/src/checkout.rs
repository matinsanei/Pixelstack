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
pub struct GqlCheckoutTaxedMoneyRange {
    pub start: Option<crate::order::GqlTaxedMoney>,
    pub stop: Option<crate::order::GqlTaxedMoney>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutProductPricing {
    #[graphql(name = "onSale")]
    pub on_sale: Option<bool>,
    pub discount: Option<crate::order::GqlTaxedMoney>,
    #[graphql(name = "discountPrior")]
    pub discount_prior: Option<crate::order::GqlTaxedMoney>,
    #[graphql(name = "priceRange")]
    pub price_range: Option<GqlCheckoutTaxedMoneyRange>,
    #[graphql(name = "priceRangeUndiscounted")]
    pub price_range_undiscounted: Option<GqlCheckoutTaxedMoneyRange>,
    #[graphql(name = "priceRangePrior")]
    pub price_range_prior: Option<GqlCheckoutTaxedMoneyRange>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutProduct {
    pub id: ID,
    pub name: String,
    pub thumbnail: Option<GqlCheckoutThumbnail>,
    #[graphql(name = "isAvailable")]
    pub is_available: Option<bool>,
    #[graphql(name = "isAvailableForPurchase")]
    pub is_available_for_purchase: Option<bool>,
    pub pricing: Option<GqlCheckoutProductPricing>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlCheckoutVariantPricing {
    #[graphql(name = "onSale")]
    pub on_sale: bool,
    pub price: crate::order::GqlTaxedMoney,
    #[graphql(name = "priceUndiscounted")]
    pub price_undiscounted: crate::order::GqlTaxedMoney,
    #[graphql(name = "pricePrior")]
    pub price_prior: Option<crate::order::GqlTaxedMoney>,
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
#[graphql(name = "CheckoutLine", complex)]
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
    #[graphql(skip)]
    pub price_override_reason: Option<String>,
    pub is_gift: bool,
    pub variant: Option<GqlCheckoutVariant>,
    pub problems: Vec<GqlCheckoutLineProblem>,
}

#[ComplexObject]
impl GqlCheckoutLine {
    #[graphql(name = "priceOverrideReason")]
    async fn price_override_reason(&self, ctx: &Context<'_>) -> Result<Option<String>> {
        crate::account::require_any_perm(ctx, &["manage_checkouts", "handle_checkouts"]).await?;
        Ok(self.price_override_reason.clone())
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutLineProblemInsufficientStock")]
pub struct GqlCheckoutLineProblemInsufficientStock {
    #[graphql(name = "availableQuantity")]
    pub available_quantity: Option<i32>,
    pub line: GqlCheckoutLine,
    pub variant: GqlCheckoutVariant,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutLineProblemVariantNotAvailable")]
pub struct GqlCheckoutLineProblemVariantNotAvailable {
    pub line: GqlCheckoutLine,
}

#[derive(Union, Clone)]
#[graphql(name = "CheckoutLineProblem")]
pub enum GqlCheckoutLineProblem {
    InsufficientStock(Box<GqlCheckoutLineProblemInsufficientStock>),
    VariantNotAvailable(Box<GqlCheckoutLineProblemVariantNotAvailable>),
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutProblemDeliveryMethodStale")]
pub struct GqlCheckoutProblemDeliveryMethodStale {
    pub delivery: GqlDelivery,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CheckoutProblemDeliveryMethodInvalid")]
pub struct GqlCheckoutProblemDeliveryMethodInvalid {
    pub delivery: GqlDelivery,
}

#[derive(Union, Clone)]
#[graphql(name = "CheckoutProblem")]
pub enum GqlCheckoutProblem {
    DeliveryMethodStale(Box<GqlCheckoutProblemDeliveryMethodStale>),
    DeliveryMethodInvalid(Box<GqlCheckoutProblemDeliveryMethodInvalid>),
    InsufficientStock(Box<GqlCheckoutLineProblemInsufficientStock>),
    VariantNotAvailable(Box<GqlCheckoutLineProblemVariantNotAvailable>),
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
#[graphql(name = "Checkout", complex)]
pub struct GqlCheckout {
    pub id: ID,
    #[graphql(skip)]
    pub channel: String,
    pub email: Option<String>,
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
    pub problems: Vec<GqlCheckoutProblem>,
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
    pub async fn gen_iface_id(&self) -> Option<ID> {
        Some(self.id.clone())
    }

    #[graphql(name = "translatedDiscountName")]
    pub async fn translated_discount_name(&self, ctx: &Context<'_>) -> Result<Option<String>> {
        self.discount_name(ctx).await
    }

    #[graphql(name = "metafield")]
    pub async fn metafield(&self, ctx: &Context<'_>, #[graphql(name = "key")] key: String) -> Result<Option<String>> {
        let items = self.gen_iface_metadata(ctx).await?;
        Ok(crate::common::meta_get(&items, &key))
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "keys")] keys: Option<Vec<String>>,
    ) -> Result<Option<crate::common::GqlMetadata>> {
        let items = self.gen_iface_metadata(ctx).await?;
        Ok(crate::common::meta_map(&items, keys))
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "key")] key: String,
    ) -> Result<Option<String>> {
        let items = self.private_metadata_gated(ctx).await?;
        Ok(crate::common::meta_get(&items, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "keys")] keys: Option<Vec<String>>,
    ) -> Result<Option<crate::common::GqlMetadata>> {
        let items = self.private_metadata_gated(ctx).await?;
        Ok(crate::common::meta_map(&items, keys))
    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_any_perm(ctx, &["manage_checkouts", "handle_taxes"]).await?;
        let db = ctx.data::<GqlContext>()?.db().map_err(Error::new)?;
        let tok = uuid::Uuid::parse_str(&self.token).map_err(|e| Error::new(e.to_string()))?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let base = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(tok)
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkout::Column::PrivateMetadata)
            .into_tuple::<Option<serde_json::Value>>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .flatten()
            .unwrap_or_else(|| serde_json::json!({}));
        let extra = saleor_rustify_db::entities::checkout_checkoutmetadata::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkoutmetadata::Column::PrivateMetadata)
            .filter(saleor_rustify_db::entities::checkout_checkoutmetadata::Column::CheckoutId.eq(tok))
            .into_tuple::<serde_json::Value>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .unwrap_or_else(|| serde_json::json!({}));
        let merged = saleor_rustify_db::checkout_store::merge_metadata_values(&base, &extra);
        Ok(crate::common::json_to_metadata_items(&merged))
    }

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

    #[graphql(name = "stockReservationExpires")]
    async fn stock_reservation_expires(&self, ctx: &Context<'_>) -> Option<chrono::DateTime<chrono::Utc>> {
        let db = ctx.data_opt::<GqlContext>().and_then(|g| g.db().ok())?;
        let tok = uuid::Uuid::parse_str(&self.token).ok()?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let line_ids: Vec<uuid::Uuid> = saleor_rustify_db::entities::checkout_checkoutline::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Id)
            .filter(saleor_rustify_db::entities::checkout_checkoutline::Column::CheckoutId.eq(tok))
            .into_tuple::<uuid::Uuid>()
            .all(db)
            .await
            .ok()?;
        if line_ids.is_empty() {
            return None;
        }
        let r1 = saleor_rustify_db::entities::warehouse_reservation::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::warehouse_reservation::Column::ReservedUntil)
            .filter(saleor_rustify_db::entities::warehouse_reservation::Column::CheckoutLineId.is_in(line_ids.clone()))
            .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
            .all(db)
            .await
            .unwrap_or_default();
        let r2 = saleor_rustify_db::entities::warehouse_preorderreservation::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::warehouse_preorderreservation::Column::ReservedUntil)
            .filter(saleor_rustify_db::entities::warehouse_preorderreservation::Column::CheckoutLineId.is_in(line_ids))
            .into_tuple::<chrono::DateTime<chrono::FixedOffset>>()
            .all(db)
            .await
            .unwrap_or_default();
        let now = chrono::Utc::now();
        r1.into_iter()
            .chain(r2)
            .map(|d| d.with_timezone(&chrono::Utc))
            .filter(|d| *d > now)
            .min()
    }

    #[graphql(name = "displayGrossPrices")]
    async fn display_gross_prices(&self, ctx: &Context<'_>) -> bool {
        let Some(db) = ctx.data_opt::<GqlContext>().and_then(|g| g.db().ok()) else {
            return true;
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let Ok(Some(ch_id)) = saleor_rustify_db::entities::channel_channel::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::channel_channel::Column::Id)
            .filter(saleor_rustify_db::entities::channel_channel::Column::Slug.eq(&self.channel))
            .into_tuple::<i32>()
            .one(db)
            .await
        else {
            return true;
        };
        saleor_rustify_db::entities::tax_taxconfiguration::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::tax_taxconfiguration::Column::DisplayGrossPrices)
            .filter(saleor_rustify_db::entities::tax_taxconfiguration::Column::ChannelId.eq(ch_id))
            .into_tuple::<bool>()
            .one(db)
            .await
            .ok()
            .flatten()
            .unwrap_or(true)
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
    async fn charge_status(&self, ctx: &Context<'_>) -> Result<String> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tok = Uuid::parse_str(&self.token).map_err(|e| Error::new(e.to_string()))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let row = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(tok)
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkout::Column::ChargeStatus)
            .column(saleor_rustify_db::entities::checkout_checkout::Column::TotalGrossAmount)
            .column(saleor_rustify_db::entities::checkout_checkout::Column::Currency)
            .into_tuple::<(String, rust_decimal::Decimal, String)>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Some((status, total, cur)) = row {
            if status == "none" && total > rust_decimal::Decimal::ZERO {
                let cards = saleor_rustify_db::giftcards::checkout_cards(db, tok)
                    .await
                    .unwrap_or_default();
                let today = chrono::Utc::now().date_naive();
                let gc_total: rust_decimal::Decimal = cards
                    .iter()
                    .filter(|c| {
                        c.currency == cur
                            && saleor_rustify_core::giftcard::is_active_card(
                                c.is_active,
                                c.expiry_date,
                                today,
                            )
                    })
                    .map(|c| c.current_balance_amount)
                    .sum();
                if gc_total >= total {
                    return Ok("FULL".into());
                } else if gc_total > rust_decimal::Decimal::ZERO {
                    return Ok("PARTIAL".into());
                }
            }
            return Ok(status.to_uppercase());
        }
        Ok("NONE".into())
    }

    #[graphql(name = "authorizeStatus")]
    async fn authorize_status(&self, ctx: &Context<'_>) -> Result<String> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tok = Uuid::parse_str(&self.token).map_err(|e| Error::new(e.to_string()))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let row = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(tok)
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkout::Column::AuthorizeStatus)
            .column(saleor_rustify_db::entities::checkout_checkout::Column::TotalGrossAmount)
            .column(saleor_rustify_db::entities::checkout_checkout::Column::Currency)
            .into_tuple::<(String, rust_decimal::Decimal, String)>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Some((status, total, cur)) = row {
            if status == "none" && total > rust_decimal::Decimal::ZERO {
                let cards = saleor_rustify_db::giftcards::checkout_cards(db, tok)
                    .await
                    .unwrap_or_default();
                let today = chrono::Utc::now().date_naive();
                let gc_total: rust_decimal::Decimal = cards
                    .iter()
                    .filter(|c| {
                        c.currency == cur
                            && saleor_rustify_core::giftcard::is_active_card(
                                c.is_active,
                                c.expiry_date,
                                today,
                            )
                    })
                    .map(|c| c.current_balance_amount)
                    .sum();
                if gc_total >= total {
                    return Ok("FULL".into());
                } else if gc_total > rust_decimal::Decimal::ZERO {
                    return Ok("PARTIAL".into());
                }
            }
            return Ok(status.to_uppercase());
        }
        Ok("NONE".into())
    }

    #[graphql(name = "availableCollectionPoints")]
    async fn available_collection_points(&self, ctx: &Context<'_>) -> Result<Vec<gen::Warehouse>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tok = Uuid::parse_str(&self.token).map_err(|e| Error::new(e.to_string()))?;
        if !saleor_rustify_db::checkout_store::checkout_requires_shipping(db, tok)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            return Ok(vec![]);
        }
        let Some((co, lines)) = saleor_rustify_db::checkout_store::load_checkout(db, tok)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(vec![]);
        };
        use saleor_rustify_db::entities::{
            account_address, product_productvariant, warehouse_allocation,
            warehouse_channelwarehouse, warehouse_reservation, warehouse_stock,
            warehouse_warehouse,
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let ch_wh_ids: Vec<Uuid> = warehouse_channelwarehouse::Entity::find()
            .select_only()
            .column(warehouse_channelwarehouse::Column::WarehouseId)
            .filter(warehouse_channelwarehouse::Column::ChannelId.eq(co.channel_id))
            .into_tuple::<Uuid>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if ch_wh_ids.is_empty() {
            return Ok(vec![]);
        }
        let cc_warehouses = warehouse_warehouse::Entity::find()
            .filter(warehouse_warehouse::Column::Id.is_in(ch_wh_ids.clone()))
            .filter(
                warehouse_warehouse::Column::ClickAndCollectOption
                    .is_in(["local".to_string(), "all".to_string()]),
            )
            .order_by_asc(warehouse_warehouse::Column::Name)
            .order_by_asc(warehouse_warehouse::Column::Id)
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if cc_warehouses.is_empty() {
            return Ok(vec![]);
        }
        let mut req_qty: HashMap<i32, i32> = HashMap::new();
        let mut own_line_ids: Vec<Uuid> = Vec::with_capacity(lines.len());
        for l in &lines {
            own_line_ids.push(l.id);
            if !l.is_gift && l.quantity > 0 {
                *req_qty.entry(l.variant_id).or_insert(0) += l.quantity;
            }
        }
        let tracked_req: Vec<(i32, i32)> = if req_qty.is_empty() {
            vec![]
        } else {
            let vids: Vec<i32> = req_qty.keys().copied().collect();
            let tracked: Vec<i32> = product_productvariant::Entity::find()
                .select_only()
                .column(product_productvariant::Column::Id)
                .filter(product_productvariant::Column::Id.is_in(vids))
                .filter(product_productvariant::Column::TrackInventory.eq(true))
                .into_tuple::<i32>()
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            tracked
                .into_iter()
                .filter_map(|vid| req_qty.get(&vid).map(|&q| (vid, q)))
                .collect()
        };
        let mut eligible: Vec<warehouse_warehouse::Model> = Vec::new();
        if tracked_req.is_empty() {
            eligible = cc_warehouses;
        } else {
            let tracked_vids: Vec<i32> = tracked_req.iter().map(|(v, _)| *v).collect();
            let stocks = warehouse_stock::Entity::find()
                .filter(warehouse_stock::Column::WarehouseId.is_in(ch_wh_ids))
                .filter(warehouse_stock::Column::ProductVariantId.is_in(tracked_vids))
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let stock_ids: Vec<i32> = stocks.iter().map(|s| s.id).collect();
            let mut alloc_by_stock: HashMap<i32, i32> = HashMap::new();
            let mut res_by_stock: HashMap<i32, i32> = HashMap::new();
            if !stock_ids.is_empty() {
                let alloc_rows: Vec<(i32, i32)> = warehouse_allocation::Entity::find()
                    .select_only()
                    .column(warehouse_allocation::Column::StockId)
                    .column(warehouse_allocation::Column::QuantityAllocated)
                    .filter(warehouse_allocation::Column::StockId.is_in(stock_ids.clone()))
                    .into_tuple::<(i32, i32)>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                for (sid, q) in alloc_rows {
                    *alloc_by_stock.entry(sid).or_insert(0) += q;
                }
                let now_ts = chrono::Utc::now().fixed_offset();
                let mut rq = warehouse_reservation::Entity::find()
                    .select_only()
                    .column(warehouse_reservation::Column::StockId)
                    .column(warehouse_reservation::Column::QuantityReserved)
                    .filter(warehouse_reservation::Column::StockId.is_in(stock_ids))
                    .filter(warehouse_reservation::Column::ReservedUntil.gt(now_ts));
                if !own_line_ids.is_empty() {
                    rq = rq.filter(
                        warehouse_reservation::Column::CheckoutLineId.is_not_in(own_line_ids),
                    );
                }
                let res_rows: Vec<(i32, i32)> = rq
                    .into_tuple::<(i32, i32)>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                for (sid, q) in res_rows {
                    *res_by_stock.entry(sid).or_insert(0) += q;
                }
            }
            let mut free_by_wh_var: HashMap<(Uuid, i32), i32> = HashMap::new();
            let mut free_total_var: HashMap<i32, i32> = HashMap::new();
            for s in stocks {
                let a = alloc_by_stock.get(&s.id).copied().unwrap_or(0);
                let r = res_by_stock.get(&s.id).copied().unwrap_or(0);
                let free = (s.quantity - a - r).max(0);
                *free_by_wh_var
                    .entry((s.warehouse_id, s.product_variant_id))
                    .or_insert(0) += free;
                *free_total_var.entry(s.product_variant_id).or_insert(0) += free;
            }
            let all_ok = tracked_req
                .iter()
                .all(|(vid, q)| free_total_var.get(vid).copied().unwrap_or(0) >= *q);
            for w in cc_warehouses {
                let ok = if w.click_and_collect_option == "all" {
                    all_ok
                } else {
                    tracked_req.iter().all(|(vid, q)| {
                        free_by_wh_var.get(&(w.id, *vid)).copied().unwrap_or(0) >= *q
                    })
                };
                if ok {
                    eligible.push(w);
                }
            }
        }
        let addr_ids: Vec<i32> = eligible.iter().map(|w| w.address_id).collect();
        let addr_map: HashMap<i32, account_address::Model> = if addr_ids.is_empty() {
            HashMap::new()
        } else {
            account_address::Entity::find()
                .filter(account_address::Column::Id.is_in(addr_ids))
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .into_iter()
                .map(|a| (a.id, a))
                .collect()
        };
        Ok(eligible
            .into_iter()
            .map(|w| gen::Warehouse {
                id: Some(ID(crate::common::gid("Warehouse", w.id))),
                private_metadata: vec![],
                metadata: crate::common::json_to_metadata_items(&w.metadata),
                name: Some(w.name),
                slug: Some(w.slug),
                email: Some(w.email),
                is_private: Some(w.is_private),
                address: addr_map.get(&w.address_id).map(crate::account::to_gql_address),
                click_and_collect_option: Some(w.click_and_collect_option.to_uppercase()),
                company_name: addr_map
                    .get(&w.address_id)
                    .map(|a| a.company_name.clone())
                    .filter(|s| !s.is_empty()),
                external_reference: w.external_reference,
            })
            .collect())
    }

    #[graphql(name = "availablePaymentGateways")]
    async fn available_payment_gateways(&self) -> Vec<gen::PaymentGateway> {
        vec![]
    }

    #[graphql(name = "metadata")]
    pub async fn gen_iface_metadata(&self, ctx: &Context<'_>) -> Result<Vec<crate::common::MetadataItem>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tok = Uuid::parse_str(&self.token).map_err(|e| Error::new(e.to_string()))?;
        use sea_orm::{EntityTrait, QuerySelect};
        let meta = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(tok)
            .select_only()
            .column(saleor_rustify_db::entities::checkout_checkout::Column::Metadata)
            .into_tuple::<Option<serde_json::Value>>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .flatten()
            .unwrap_or_else(|| serde_json::json!({}));
        Ok(crate::common::json_to_metadata_items(&meta))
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
    let digits = saleor_rustify_core::discount::currency_precision(currency);
    let rounded = amount.round_dp_with_strategy(digits, rust_decimal::RoundingStrategy::MidpointAwayFromZero);
    let m = Money {
        amount: rounded.to_string().parse::<f64>().unwrap_or(0.0),
        currency: currency.to_string(),
        fraction_digits: None,
    };
    let zero_tax = Money {
        amount: 0.0,
        currency: currency.to_string(),
        fraction_digits: None,
    };
    crate::order::GqlTaxedMoney {
        gross: m.clone(),
        net: m,
        tax: Some(zero_tax),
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
        let t = Money {
            amount: (gross - net)
                .round_dp_with_strategy(2, rust_decimal::RoundingStrategy::MidpointAwayFromZero)
                .to_string()
                .parse::<f64>()
                .unwrap_or(0.0),
            currency: currency.clone(),
            fraction_digits: None,
        };
        crate::order::GqlTaxedMoney {
            gross: g,
            net: n,
            tax: Some(t),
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
        email: if d.email.trim().is_empty() {
            None
        } else {
            Some(d.email)
        },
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
                    problems: vec![],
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
    let code = if message.contains("cannot be combined")
        || message.contains("At least one of arguments")
    {
        Some("GRAPHQL_ERROR".to_string())
    } else {
        None
    };
    vec![GqlCheckoutError {
        field: None,
        message: Some(message),
        code,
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

const REASON_WITHOUT_OVERRIDE_MESSAGE: &str =
    "Cannot set priceOverrideReason without a price override on the line.";

fn clean_price_override_reason(reason: Option<&str>) -> Option<String> {
    reason
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.chars().take(255).collect::<String>())
}

fn is_graphql_arg_error(msg: &str) -> bool {
    msg.contains("cannot be combined") || msg.contains("At least one of arguments")
}

/// Resolve the checkout token from the new-API id soup (`id` preferred,
/// deprecated `checkoutId`/`token` honored).
fn resolve_token(
    id: Option<ID>,
    checkout_id: Option<ID>,
    token: Option<String>,
) -> std::result::Result<Uuid, String> {
    let has_id = id.is_some();
    let has_cid = checkout_id.is_some();
    let has_tok = token.is_some();
    if (has_id && has_tok) || (has_id && has_cid) || (has_cid && has_tok) {
        return Err("Argument 'id' cannot be combined with 'token' or 'checkoutId'.".to_string());
    }
    for cand in [id, checkout_id] {
        if let Some(i) = cand {
            if let Some(t) = crate::common::parse_uuid_gid(&i.0) {
                return Ok(t);
            }
            return Err(format!("Invalid ID: {}. Expected: Checkout.", i.0));
        }
    }
    if let Some(t) = token {
        if let Ok(u) = t.parse::<Uuid>() {
            return Ok(u);
        }
        return Err(format!("Invalid ID: {}. Expected: Checkout.", t));
    }
    Err("At least one of arguments is required: 'token', 'id'.".to_string())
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
        let line_variants = (lines
            && (lines_sel.field("variant").exists() || lines_sel.field("problems").exists()))
            || co.field("problems").exists();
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

pub(crate) async fn load_gql_by_token(
    db: &sea_orm::DatabaseConnection,
    token: Uuid,
) -> Option<GqlCheckout> {
    use sea_orm::{EntityTrait, QuerySelect};
    let cid: i32 = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(token)
        .select_only()
        .column(saleor_rustify_db::entities::checkout_checkout::Column::ChannelId)
        .into_tuple::<i32>()
        .one(db)
        .await
        .ok()
        .flatten()?;
    let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, cid)
        .await
        .ok()?;
    load_gql(db, token, &ch).await.ok()
}

pub(crate) fn stub_gql_checkout(token: Uuid) -> GqlCheckout {
    let cur = "USD".to_string();
    let zero_money = Money {
        amount: 0.0,
        currency: cur.clone(),
        fraction_digits: None,
    };
    let zero_taxed = crate::order::GqlTaxedMoney {
        currency: Some(cur.clone()),
        gross: zero_money.clone(),
        net: zero_money.clone(),
        tax: Some(zero_money.clone()),
    };
    GqlCheckout {
        id: ID(crate::common::gid("Checkout", token)),
        channel: String::new(),
        email: None,
        currency: cur,
        total: zero_money,
        lines: vec![],
        token: token.to_string(),
        voucher_code: None,
        voucher: None,
        discount: None,
        billing_address: None,
        shipping_address: None,
        available_shipping_methods: vec![],
        shipping_methods: vec![],
        delivery_method: None,
        delivery: None,
        problems: vec![],
        subtotal_price: zero_taxed.clone(),
        shipping_price: zero_taxed.clone(),
        total_price: zero_taxed,
        quantity: 0,
        language_code: "EN".to_string(),
        note: String::new(),
        customer_note: String::new(),
        shipping_method: None,
        gift_cards: vec![],
        tax_exemption: false,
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
        warehouse_stock,
    };
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    // Ensure active promotions and totals are refreshed in real time
    if !opts.skip_refresh {
        saleor_rustify_db::checkout_store::refresh_checkout_discounts_and_totals(db, token)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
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
        let mut line_vouchers_sum = rust_decimal::Decimal::ZERO;
        for r in rows {
            if let Some(lid) = r.line_id {
                *disc.entry(lid).or_insert(rust_decimal::Decimal::ZERO) += r.amount_value;
                if r.r#type == "voucher" || r.unique_type.as_deref() == Some("voucher") {
                    line_vouchers_sum += r.amount_value;
                }
            }
        }
        // Payable after line discounts (catalogue promo + specific-product voucher).
        // Subtract `line_vouchers_sum` from `co.discount_amount` so specific-product
        // vouchers are NEVER double-counted as an order-level discount across lines.
        let mut eligible: Vec<(usize, rust_decimal::Decimal)> = Vec::new();
        let mut payable_sum = rust_decimal::Decimal::ZERO;
        for (idx, line) in lines.iter().enumerate() {
            if line.is_gift || line.quantity <= 0 {
                continue;
            }
            let eff_unit = line.price_override.unwrap_or(line.undiscounted_unit_price_amount);
            let d = disc.get(&line.id).copied().unwrap_or(rust_decimal::Decimal::ZERO);
            let p = (eff_unit * rust_decimal::Decimal::from(line.quantity) - d)
                .max(rust_decimal::Decimal::ZERO);
            if p > rust_decimal::Decimal::ZERO {
                payable_sum += p;
                eligible.push((idx, p));
            } else if d > rust_decimal::Decimal::ZERO {
                out.lines[idx].unit_price = taxed(rust_decimal::Decimal::ZERO, &line.currency);
                out.lines[idx].total_price = taxed(rust_decimal::Decimal::ZERO, &line.currency);
            }
        }
        let order_discount = (co.discount_amount - line_vouchers_sum)
            .max(rust_decimal::Decimal::ZERO)
            .min(payable_sum);
        let precision = saleor_rustify_core::discount::currency_precision(&co.currency);
        let mut remaining = order_discount;
        let n_elig = eligible.len();
        for (pos, (idx, p)) in eligible.into_iter().enumerate() {
            let line = &lines[idx];
            let gline = &mut out.lines[idx];
            let share = if order_discount <= rust_decimal::Decimal::ZERO
                || payable_sum <= rust_decimal::Decimal::ZERO
            {
                rust_decimal::Decimal::ZERO
            } else if pos + 1 == n_elig {
                remaining.min(p).max(rust_decimal::Decimal::ZERO)
            } else {
                let raw = (order_discount * p / payable_sum)
                    .round_dp_with_strategy(
                        precision,
                        rust_decimal::RoundingStrategy::MidpointAwayFromZero,
                    )
                    .min(p)
                    .min(remaining)
                    .max(rust_decimal::Decimal::ZERO);
                remaining -= raw;
                raw
            };
            let gross = (p - share)
                .round_dp_with_strategy(
                    precision,
                    rust_decimal::RoundingStrategy::MidpointAwayFromZero,
                )
                .max(rust_decimal::Decimal::ZERO);
            let d = disc.get(&line.id).copied().unwrap_or(rust_decimal::Decimal::ZERO);
            if d > rust_decimal::Decimal::ZERO || order_discount > rust_decimal::Decimal::ZERO {
                let unit = gross / rust_decimal::Decimal::from(line.quantity);
                gline.unit_price = taxed(unit, &line.currency);
                gline.total_price = taxed(gross, &line.currency);
            }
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
    // Shipping methods with a listing on this channel (L1 hot_cache when enabled).
    if opts.shipping {
    let shipping_needed = {
        use sea_orm::{ConnectionTrait, Statement};
        let row = db
            .query_one(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT EXISTS(SELECT 1 FROM checkout_checkoutline cl \
                 JOIN product_productvariant pv ON pv.id = cl.variant_id \
                 JOIN product_product p ON p.id = pv.product_id \
                 JOIN product_producttype pt ON pt.id = p.product_type_id \
                 WHERE cl.checkout_id = $1 AND pt.is_shipping_required = TRUE) AS needed, \
                 EXISTS(SELECT 1 FROM checkout_checkoutline cl WHERE cl.checkout_id = $1) AS has_lines",
                [co.token.into()],
            ))
            .await
            .ok()
            .flatten();
        match row {
            Some(r) => {
                let has_lines = r.try_get::<bool>("", "has_lines").unwrap_or(false);
                let needed = r.try_get::<bool>("", "needed").unwrap_or(true);
                !has_lines || needed
            }
            None => true,
        }
    };
    let eligible_methods = if shipping_needed {
        eligible_shipping_methods(db, &co)
            .await
            .map_err(|e| Error::new(e.to_string()))?
    } else {
        vec![]
    };
    let mname: std::collections::HashMap<i32, String> = eligible_methods
        .iter()
        .map(|(id, name, _, _, _, _)| (*id, name.clone()))
        .collect();
    out.available_shipping_methods = eligible_methods
        .into_iter()
        .map(|(mid, name, price_amount, currency, min_price, min_days)| gen::ShippingMethod {
            id: Some(ID(crate::common::gid("ShippingMethod", mid))),
            private_metadata: vec![],
            metadata: vec![],
            name: Some(name),
            price: Some(crate::common::Money {
                amount: price_amount.to_string().parse::<f64>().unwrap_or(0.0),
                currency: currency.clone(),
                fraction_digits: None,
            }),
            active: Some(true),
            message: None,
            minimum_order_price: min_price.map(|p| crate::common::Money {
                amount: p.to_string().parse::<f64>().unwrap_or(0.0),
                currency,
                fraction_digits: None,
            }),
            minimum_delivery_days: min_days,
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
                            .map(|d| crate::common::GqlDate(d.format("%Y-%m-%d").to_string())),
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
        let allowed_warehouses: std::collections::HashSet<Uuid> = {
            use saleor_rustify_db::entities::{
                shipping_shippingzone, shipping_shippingzone_channels, site_sitesettings,
                warehouse_channelwarehouse, warehouse_warehouse, warehouse_warehouse_shipping_zones,
            };
            use sea_orm::QuerySelect;
            let legacy_stock = site_sitesettings::Entity::find()
                .select_only()
                .column(site_sitesettings::Column::UseLegacyShippingZoneStockAvailability)
                .into_tuple::<bool>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .unwrap_or(true);
            let ch_warehouses: std::collections::HashSet<Uuid> =
                warehouse_channelwarehouse::Entity::find()
                    .select_only()
                    .column(warehouse_channelwarehouse::Column::WarehouseId)
                    .filter(warehouse_channelwarehouse::Column::ChannelId.eq(co.channel_id))
                    .into_tuple::<Uuid>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .into_iter()
                    .collect();
            if legacy_stock {
                let mut zone_ids: Vec<i32> = shipping_shippingzone_channels::Entity::find()
                    .select_only()
                    .column(shipping_shippingzone_channels::Column::ShippingzoneId)
                    .filter(shipping_shippingzone_channels::Column::ChannelId.eq(co.channel_id))
                    .into_tuple::<i32>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let ship_country: Option<String> = match out
                    .shipping_address
                    .as_ref()
                    .map(|a| a.country.code.as_str())
                    .filter(|c| !c.is_empty())
                {
                    Some(c) => Some(c.to_string()),
                    None => match co.shipping_address_id {
                        Some(aid) => account_address::Entity::find_by_id(aid)
                            .select_only()
                            .column(account_address::Column::Country)
                            .into_tuple::<String>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .filter(|c| !c.is_empty()),
                        None => None,
                    },
                };
                if let Some(ctry) = ship_country.as_deref() {
                    let rows: Vec<(i32, String)> = shipping_shippingzone::Entity::find()
                        .select_only()
                        .column(shipping_shippingzone::Column::Id)
                        .column(shipping_shippingzone::Column::Countries)
                        .filter(shipping_shippingzone::Column::Id.is_in(zone_ids.clone()))
                        .into_tuple::<(i32, String)>()
                        .all(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    zone_ids = rows
                        .into_iter()
                        .filter(|(_, countries)| {
                            countries
                                .trim_matches(|c| c == '{' || c == '}' || c == '"')
                                .split(',')
                                .any(|c| c.trim().trim_matches('"').eq_ignore_ascii_case(ctry))
                        })
                        .map(|(id, _)| id)
                        .collect();
                }
                let mut allowed: std::collections::HashSet<Uuid> = if zone_ids.is_empty() {
                    std::collections::HashSet::new()
                } else {
                    warehouse_warehouse_shipping_zones::Entity::find()
                        .select_only()
                        .column(warehouse_warehouse_shipping_zones::Column::WarehouseId)
                        .filter(
                            warehouse_warehouse_shipping_zones::Column::ShippingzoneId
                                .is_in(zone_ids),
                        )
                        .into_tuple::<Uuid>()
                        .all(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .into_iter()
                        .filter(|w| ch_warehouses.contains(w))
                        .collect()
                };
                if co.assigned_delivery_id.is_none()
                    && co.shipping_method_id.is_none()
                    && !ch_warehouses.is_empty()
                {
                    let cc_rows: Vec<(Uuid, String)> = warehouse_warehouse::Entity::find()
                        .select_only()
                        .column(warehouse_warehouse::Column::Id)
                        .column(warehouse_warehouse::Column::ClickAndCollectOption)
                        .filter(
                            warehouse_warehouse::Column::Id
                                .is_in(ch_warehouses.iter().copied().collect::<Vec<_>>()),
                        )
                        .into_tuple::<(Uuid, String)>()
                        .all(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    for (wid, opt) in cc_rows {
                        if opt != "disabled" {
                            allowed.insert(wid);
                        }
                    }
                }
                allowed
            } else {
                ch_warehouses
            }
        };
        let stock_rows = warehouse_stock::Entity::find()
            .filter(warehouse_stock::Column::ProductVariantId.is_in(vids))
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let filtered_stock_ids: Vec<i32> = stock_rows
            .iter()
            .filter(|s| allowed_warehouses.contains(&s.warehouse_id))
            .map(|s| s.id)
            .collect();
        let alloc_by_stock: std::collections::HashMap<i32, i32> = if filtered_stock_ids.is_empty() {
            std::collections::HashMap::new()
        } else {
            use saleor_rustify_db::entities::warehouse_allocation;
            use sea_orm::QuerySelect;
            let alloc_rows: Vec<(i32, i32)> = warehouse_allocation::Entity::find()
                .select_only()
                .column(warehouse_allocation::Column::StockId)
                .column(warehouse_allocation::Column::QuantityAllocated)
                .filter(warehouse_allocation::Column::StockId.is_in(filtered_stock_ids.clone()))
                .into_tuple::<(i32, i32)>()
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let mut m = std::collections::HashMap::new();
            for (sid, q) in alloc_rows {
                *m.entry(sid).or_insert(0) += q;
            }
            m
        };
        let reserved_other_by_stock: std::collections::HashMap<i32, i32> =
            if filtered_stock_ids.is_empty() {
                std::collections::HashMap::new()
            } else {
                use saleor_rustify_db::entities::warehouse_reservation;
                use sea_orm::QuerySelect;
                let now_ts = chrono::Utc::now().fixed_offset();
                let own_line_ids: Vec<Uuid> = lines.iter().map(|l| l.id).collect();
                let res_rows: Vec<(i32, i32)> = warehouse_reservation::Entity::find()
                    .select_only()
                    .column(warehouse_reservation::Column::StockId)
                    .column(warehouse_reservation::Column::QuantityReserved)
                    .filter(warehouse_reservation::Column::StockId.is_in(filtered_stock_ids))
                    .filter(warehouse_reservation::Column::ReservedUntil.gt(now_ts))
                    .filter(warehouse_reservation::Column::CheckoutLineId.is_not_in(own_line_ids))
                    .into_tuple::<(i32, i32)>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let mut m = std::collections::HashMap::new();
                for (sid, q) in res_rows {
                    *m.entry(sid).or_insert(0) += q;
                }
                m
            };
        let mut stock: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
        for s in stock_rows {
            if allowed_warehouses.contains(&s.warehouse_id) {
                let allocated = alloc_by_stock.get(&s.id).copied().unwrap_or(0);
                let reserved = reserved_other_by_stock.get(&s.id).copied().unwrap_or(0);
                *stock.entry(s.product_variant_id).or_insert(0) +=
                    (s.quantity - allocated - reserved).max(0);
            }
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
                        is_available: Some(stock.get(&v.id).copied().unwrap_or(0) > 0),
                        is_available_for_purchase: Some(true),
                        pricing: Some(GqlCheckoutProductPricing {
                            on_sale: Some(eff_unit < line.undiscounted_unit_price_amount),
                            discount: if eff_unit < line.undiscounted_unit_price_amount {
                                Some(taxed(line.undiscounted_unit_price_amount - eff_unit, &cur))
                            } else {
                                None
                            },
                            discount_prior: None,
                            price_range: Some(GqlCheckoutTaxedMoneyRange {
                                start: Some(taxed(eff_unit, &cur)),
                                stop: Some(taxed(eff_unit, &cur)),
                            }),
                            price_range_undiscounted: Some(GqlCheckoutTaxedMoneyRange {
                                start: Some(taxed(line.undiscounted_unit_price_amount, &cur)),
                                stop: Some(taxed(line.undiscounted_unit_price_amount, &cur)),
                            }),
                            price_range_prior: line.prior_unit_price_amount.map(|p| GqlCheckoutTaxedMoneyRange {
                                start: Some(taxed(p, &cur)),
                                stop: Some(taxed(p, &cur)),
                            }),
                        }),
                    },
                    pricing: GqlCheckoutVariantPricing {
                        on_sale: eff_unit < line.undiscounted_unit_price_amount,
                        price: taxed(eff_unit, &cur),
                        price_undiscounted: taxed(line.undiscounted_unit_price_amount, &cur),
                        price_prior: line.prior_unit_price_amount.map(|p| taxed(p, &cur)),
                    },
                    quantity_available: stock.get(&v.id).copied().unwrap_or(0),
                    quantity_limit_per_customer: v.quantity_limit_per_customer,
                });
            }
        }
        // Compute CheckoutLine.problems & Checkout.problems (variant availability + stock).
        let now_utc = chrono::Utc::now();
        let pids: Vec<i32> = vars.iter().map(|v| v.product_id).collect();
        let var_ids_all: Vec<i32> = lines.iter().map(|l| l.variant_id).collect();
        let pcl_rows = saleor_rustify_db::entities::product_productchannellisting::Entity::find()
            .filter(saleor_rustify_db::entities::product_productchannellisting::Column::ChannelId.eq(co.channel_id))
            .filter(saleor_rustify_db::entities::product_productchannellisting::Column::ProductId.is_in(pids))
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let pcl_map: std::collections::HashMap<i32, _> = pcl_rows.into_iter().map(|r| (r.product_id, r)).collect();
        let vcl_rows = saleor_rustify_db::entities::product_productvariantchannellisting::Entity::find()
            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::ChannelId.eq(co.channel_id))
            .filter(saleor_rustify_db::entities::product_productvariantchannellisting::Column::VariantId.is_in(var_ids_all))
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let vcl_map: std::collections::HashMap<i32, _> = vcl_rows.into_iter().map(|r| (r.variant_id, r)).collect();
        let mut req_qty_by_variant: std::collections::HashMap<i32, i32> = std::collections::HashMap::new();
        for l in &lines {
            *req_qty_by_variant.entry(l.variant_id).or_insert(0) += l.quantity;
        }
        for (line, gline) in lines.iter().zip(out.lines.iter_mut()) {
            let Some(v) = vmap.get(&line.variant_id) else {
                let snap = gline.clone();
                let p = GqlCheckoutLineProblemVariantNotAvailable { line: snap };
                gline.problems.push(GqlCheckoutLineProblem::VariantNotAvailable(Box::new(p.clone())));
                out.problems.push(GqlCheckoutProblem::VariantNotAvailable(Box::new(p)));
                continue;
            };
            let pcl_ok = pcl_map
                .get(&v.product_id)
                .map(|p| {
                    p.is_published
                        && p.available_for_purchase_at
                            .map(|d| d.with_timezone(&chrono::Utc) <= now_utc)
                            .unwrap_or(false)
                })
                .unwrap_or(false);
            let vcl_ok = vcl_map
                .get(&v.id)
                .map(|c| c.price_amount.is_some())
                .unwrap_or(false);
            if !pcl_ok || !vcl_ok {
                let snap = gline.clone();
                let p = GqlCheckoutLineProblemVariantNotAvailable { line: snap };
                gline.problems.push(GqlCheckoutLineProblem::VariantNotAvailable(Box::new(p.clone())));
                out.problems.push(GqlCheckoutProblem::VariantNotAvailable(Box::new(p)));
                continue;
            }
            if v.track_inventory {
                let avail = stock.get(&v.id).copied().unwrap_or(0);
                let total_req = req_qty_by_variant.get(&v.id).copied().unwrap_or(line.quantity);
                if avail < total_req {
                    if let Some(gv) = gline.variant.clone() {
                        let snap = gline.clone();
                        let p = GqlCheckoutLineProblemInsufficientStock {
                            available_quantity: Some(avail.max(0)),
                            line: snap,
                            variant: gv,
                        };
                        gline.problems.push(GqlCheckoutLineProblem::InsufficientStock(Box::new(p.clone())));
                        out.problems.push(GqlCheckoutProblem::InsufficientStock(Box::new(p)));
                    }
                }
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
        if matches!(country.as_str(), "US" | "PL" | "DE" | "XK" | "CZ") {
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

fn validate_stored_address(
    a: &saleor_rustify_db::entities::account_address::Model,
    address_type: &str,
) -> std::result::Result<(), Vec<GqlCheckoutError>> {
    if a.validation_skipped {
        return Ok(());
    }
    let country = a.country.as_str();
    let mut errors: Vec<GqlCheckoutError> = Vec::new();
    let mut required: Vec<(&str, &str)> = vec![
        ("streetAddress1", a.street_address_1.as_str()),
        ("city", a.city.as_str()),
        ("postalCode", a.postal_code.as_str()),
    ];
    if country == "US" || country == "CA" {
        required.push(("countryArea", a.country_area.as_str()));
    }
    for (field, val) in required {
        if val.trim().is_empty() {
            let mut e = ckerr_at(field, "This field is required.".into(), "REQUIRED").remove(0);
            e.address_type = Some(address_type.into());
            errors.push(e);
        }
    }
    if !a.phone.trim().is_empty() {
        let digits: String = a.phone.chars().filter(|c| c.is_ascii_digit()).collect();
        if !(9..=15).contains(&digits.len()) {
            let mut e = ckerr_at(
                "phone",
                format!("'{}' is not a valid phone number.", a.phone),
                "INVALID",
            )
            .remove(0);
            e.address_type = Some(address_type.into());
            errors.push(e);
        }
    }
    if !a.postal_code.trim().is_empty() && !postal_code_valid(country, &a.postal_code) {
        let mut e =
            ckerr_at("postalCode", "Enter a valid postal code.".into(), "INVALID").remove(0);
        e.address_type = Some(address_type.into());
        errors.push(e);
    }
    if country == "US" && !a.country_area.trim().is_empty() && !us_state_valid(&a.country_area) {
        let mut e = ckerr_at(
            "countryArea",
            "This value is not valid for the address.".into(),
            "INVALID",
        )
        .remove(0);
        e.address_type = Some(address_type.into());
        errors.push(e);
    }
    if errors.is_empty() {
        Ok(())
    } else {
        errors.sort_by(|x, y| x.field.cmp(&y.field));
        Err(errors)
    }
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
    async fn checkout(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        token: Option<Uuid>,
    ) -> Result<Option<GqlCheckout>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let token: Uuid = match (token, id) {
            (Some(_), Some(_)) => {
                return Err(Error::new(
                    "Argument 'id' cannot be combined with 'token'.",
                ));
            }
            (Some(t), None) => t,
            (None, Some(i)) => {
                crate::common::parse_uuid_gid(&i.0).ok_or_else(|| Error::new("id must be UUID"))?
            }
            (None, None) => return Ok(None),
        };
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
        // Only recalculate promotions/totals when the selection actually
        // asks for pricing/line/shipping data. Basic fields (id, token,
        // email) must not bump `discount_expiration` (Saleor parity).
        let co_la = ctx.look_ahead();
        let needs_refresh = [
            "lines", "shippingMethods", "shippingMethod",
            "availableShippingMethods", "deliveryMethod", "delivery",
            "giftCards", "totalPrice", "subtotalPrice", "shippingPrice",
            "total", "discount", "quantity", "problems",
        ]
        .iter()
        .any(|f| co_la.field(f).exists());
        let opts = CheckoutLoadOpts::from_ctx(ctx, !needs_refresh);
        Ok(Some(assemble_full_checkout_opts(db, token, &ch, opts).await?))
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
            total_count: Some(0),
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
        let mut exact_match_tokens: std::collections::HashSet<Uuid> =
            std::collections::HashSet::new();
        let mut exact_match_uids: std::collections::HashSet<i32> =
            std::collections::HashSet::new();
        let mut exact_search_term: Option<String> = None;
        if let Some(f) = filter.as_ref() {
            if let Some(c) = f
                .customer
                .as_ref()
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
            {
                use sea_orm::{ConnectionTrait, Statement};
                let pat = format!("%{c}%");
                let user_rows = db
                    .query_all(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT id FROM account_user WHERE email ILIKE $1 OR first_name ILIKE $1 OR last_name ILIKE $1",
                        [pat.clone().into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let uids: Vec<i32> = user_rows
                    .into_iter()
                    .filter_map(|r| r.try_get::<i32>("", "id").ok())
                    .collect();
                let email_tok_rows = db
                    .query_all(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT token FROM checkout_checkout WHERE email ILIKE $1",
                        [pat.into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let email_toks: Vec<Uuid> = email_tok_rows
                    .into_iter()
                    .filter_map(|r| r.try_get::<Uuid>("", "token").ok())
                    .collect();
                let mut any = Condition::any();
                let mut has_any = false;
                if !email_toks.is_empty() {
                    any = any.add(CCol::Token.is_in(email_toks));
                    has_any = true;
                }
                if !uids.is_empty() {
                    any = any.add(CCol::UserId.is_in(uids));
                    has_any = true;
                }
                if !has_any {
                    return Ok(empty());
                }
                cond = cond.add(any);
            }
            if let Some(s) = f
                .search
                .as_ref()
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
            {
                use sea_orm::{ConnectionTrait, Statement};
                exact_search_term = Some(s.to_lowercase());
                let pat = format!("%{s}%");
                let mut any = Condition::any();
                let mut has_any = false;
                if let Ok(u) = s.parse::<Uuid>() {
                    any = any.add(CCol::Token.eq(u));
                    exact_match_tokens.insert(u);
                    has_any = true;
                }
                let email_tok_rows = db
                    .query_all(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT token, LOWER(COALESCE(email, '')) = LOWER($2) AS exact FROM checkout_checkout WHERE email ILIKE $1",
                        [pat.clone().into(), s.to_string().into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let mut matched_tokens: std::collections::HashSet<Uuid> =
                    std::collections::HashSet::new();
                for r in email_tok_rows {
                    if let Ok(tok) = r.try_get::<Uuid>("", "token") {
                        matched_tokens.insert(tok);
                        if r.try_get::<bool>("", "exact").unwrap_or(false) {
                            exact_match_tokens.insert(tok);
                        }
                    }
                }
                let user_rows = db
                    .query_all(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT id, (LOWER(email) = LOWER($2) OR LOWER(first_name) = LOWER($2) OR LOWER(last_name) = LOWER($2)) AS exact \
                         FROM account_user WHERE email ILIKE $1 OR first_name ILIKE $1 OR last_name ILIKE $1 \
                         OR (first_name || ' ' || last_name) ILIKE $1",
                        [pat.clone().into(), s.to_string().into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let mut matched_uids: Vec<i32> = Vec::new();
                for r in user_rows {
                    if let Ok(uid) = r.try_get::<i32>("", "id") {
                        matched_uids.push(uid);
                        if r.try_get::<bool>("", "exact").unwrap_or(false) {
                            exact_match_uids.insert(uid);
                        }
                    }
                }
                let tx_rows = db
                    .query_all(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT checkout_id FROM payment_transactionitem WHERE checkout_id IS NOT NULL AND psp_reference ILIKE $1",
                        [pat.clone().into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                for r in tx_rows {
                    if let Ok(tok) = r.try_get::<Uuid>("", "checkout_id") {
                        matched_tokens.insert(tok);
                    }
                }
                let pay_rows = db
                    .query_all(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT checkout_id FROM payment_payment WHERE checkout_id IS NOT NULL AND psp_reference ILIKE $1",
                        [pat.into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                for r in pay_rows {
                    if let Ok(tok) = r.try_get::<Uuid>("", "checkout_id") {
                        matched_tokens.insert(tok);
                    }
                }
                if let Some((typ, raw_id)) = crate::common::split_gid(s) {
                    if typ == "Payment" {
                        if let Ok(pid) = raw_id.parse::<i32>() {
                            let by_id = db
                                .query_all(Statement::from_sql_and_values(
                                    sea_orm::DatabaseBackend::Postgres,
                                    "SELECT checkout_id FROM payment_payment WHERE id = $1 AND checkout_id IS NOT NULL",
                                    [pid.into()],
                                ))
                                .await
                                .map_err(|e| Error::new(e.to_string()))?;
                            for r in by_id {
                                if let Ok(tok) = r.try_get::<Uuid>("", "checkout_id") {
                                    matched_tokens.insert(tok);
                                    exact_match_tokens.insert(tok);
                                }
                            }
                        }
                    }
                }
                if !matched_tokens.is_empty() {
                    any = any.add(CCol::Token.is_in(matched_tokens));
                    has_any = true;
                }
                if !matched_uids.is_empty() {
                    any = any.add(CCol::UserId.is_in(matched_uids));
                    has_any = true;
                }
                if !has_any {
                    return Ok(empty());
                }
                cond = cond.add(any);
            }
            if let Some(r) = f.created.as_ref() {
                if let Some(gte) = r.gte.as_ref().and_then(|d| d.to_start_utc()) {
                    cond = cond.add(CCol::CreatedAt.gte(gte));
                }
                if let Some(lte) = r.lte.as_ref().and_then(|d| d.to_end_utc()) {
                    cond = cond.add(CCol::CreatedAt.lte(lte));
                }
            }
            if let Some(r) = f.updated_at.as_ref() {
                if let Some(gte) = r.gte.as_ref().and_then(|d| d.to_start_utc()) {
                    cond = cond.add(CCol::LastChange.gte(gte));
                }
                if let Some(lte) = r.lte.as_ref().and_then(|d| d.to_end_utc()) {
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
            .column(CCol::UserId)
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
        let mut rows: Vec<(Uuid, chrono::DateTime<chrono::FixedOffset>, Option<i32>)> = q
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if exact_search_term.is_some() && sort_by.is_none() {
            rows.sort_by_key(|(tok, _, uid)| {
                let is_exact = exact_match_tokens.contains(tok)
                    || uid.map(|u| exact_match_uids.contains(&u)).unwrap_or(false);
                if is_exact { 0 } else { 1 }
            });
        }
        let total = rows.len();
        let mut edges = Vec::with_capacity(rows.len().min(lim));
        for (i, (token, _created, _)) in rows.into_iter().skip(off).take(lim).enumerate() {
            let node = load_gql_by_token(db, token)
                .await
                .unwrap_or_else(|| stub_gql_checkout(token));
            edges.push(gen::CheckoutCountableEdge {
                node: Some(node),
                cursor: Some(crate::common::encode_cursor(off + i)),
            });
        }
        Ok(gen::CheckoutCountableConnection {
            edges,
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + lim < total,
                has_previous_page: off > 0,
                start_cursor: None,
                end_cursor: None,
            }),
            total_count: Some(total as i32),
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
                        problems: vec![],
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
        let err_coded = |field: Option<&str>, code: &str, m: String| GqlCheckoutPaymentCreate {
            checkout: None,
            payment: None,
            errors: vec![GqlCheckoutError {
                field: field.map(str::to_string),
                message: Some(m),
                code: Some(code.to_string()),
                variants: None,
                lines: vec![],
                address_type: None,
                promo_code_details: None,
            }],
        };
        let has_id = checkout_id.is_some() || id.is_some();
        let has_token = token.is_some();
        if has_id && has_token {
            return Ok(err_coded(
                None,
                "GRAPHQL_ERROR",
                "Argument 'checkout_id' cannot be combined with 'token'.".into(),
            ));
        }
        if !has_id && !has_token {
            return Ok(err_coded(
                None,
                "GRAPHQL_ERROR",
                "At least one of arguments is required: 'checkout_id', 'token'.".into(),
            ));
        }
        let ctoken = checkout_id
            .as_ref()
            .and_then(|c| crate::common::parse_uuid_gid(&c.0))
            .or_else(|| {
                id.as_ref()
                    .and_then(|c| crate::common::parse_uuid_gid(&c.0))
            })
            .or_else(|| token.as_ref().and_then(|t| t.parse::<Uuid>().ok()));
        let Some(ctoken) = ctoken else {
            return Ok(err_coded(
                Some("id"),
                "NOT_FOUND",
                "Couldn't resolve to a node.".into(),
            ));
        };
        let (co, _) = saleor_rustify_db::checkout_store::load_checkout(db, ctoken)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("checkout not found"))?;
        if input.gateway.trim().is_empty() {
            return Ok(err_coded(
                Some("gateway"),
                "REQUIRED",
                "gateway is required".into(),
            ));
        }
        let shipping_required =
            saleor_rustify_db::checkout_store::checkout_requires_shipping(db, ctoken)
                .await
                .unwrap_or(false);
        if shipping_required
            && co.shipping_method_id.is_none()
            && co.collection_point_id.is_none()
            && co.external_shipping_method_id.is_none()
            && co.assigned_delivery_id.is_none()
        {
            return Ok(err_coded(
                Some("shippingMethod"),
                "SHIPPING_METHOD_NOT_SET",
                "Shipping method is not set".into(),
            ));
        }
        let cards = saleor_rustify_db::giftcards::checkout_cards(db, ctoken)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let today = chrono::Utc::now().date_naive();
        let gc_total: rust_decimal::Decimal = cards
            .iter()
            .filter(|c| {
                c.currency == co.currency
                    && saleor_rustify_core::giftcard::is_active_card(
                        c.is_active,
                        c.expiry_date,
                        today,
                    )
            })
            .map(|c| c.current_balance_amount)
            .sum();
        let expected_total = (co.total_gross_amount - gc_total).max(rust_decimal::Decimal::ZERO);
        let amount = match input
            .amount
            .as_ref()
            .map(|a| a.0.parse::<rust_decimal::Decimal>())
        {
            Some(Ok(a)) if a > rust_decimal::Decimal::ZERO => {
                if expected_total > rust_decimal::Decimal::ZERO && a != expected_total {
                    return Ok(err_coded(
                        Some("amount"),
                        "PARTIAL_PAYMENT_NOT_ALLOWED",
                        "Partial payments are not allowed, amount should be equal checkout's total.".into(),
                    ));
                }
                a
            }
            Some(_) => {
                return Ok(err_coded(
                    Some("amount"),
                    "INVALID",
                    "amount must be positive".into(),
                ))
            }
            None => expected_total,
        };
        // Copy checkout billing address onto the legacy Payment row (Saleor parity).
        let billing_addr = if let Some(aid) = co.billing_address_id {
            use sea_orm::EntityTrait;
            saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                .one(db)
                .await
                .ok()
                .flatten()
        } else {
            None
        };
        let (bf, bl, bc, ba1, ba2, bcity, bca, bzip, bcc, barea) = match billing_addr {
            Some(a) => (
                a.first_name,
                a.last_name,
                a.company_name,
                a.street_address_1,
                a.street_address_2,
                a.city,
                a.city_area,
                a.postal_code,
                a.country,
                a.country_area,
            ),
            None => (
                String::new(),
                String::new(),
                String::new(),
                String::new(),
                String::new(),
                String::new(),
                String::new(),
                String::new(),
                String::new(),
                String::new(),
            ),
        };
        let _ = &err;
        let row = saleor_rustify_db::entities::payment_payment::ActiveModel {
            gateway: sea_orm::Set(input.gateway.clone()),
            is_active: sea_orm::Set(true),
            created_at: sea_orm::Set(chrono::Utc::now().into()),
            modified_at: sea_orm::Set(chrono::Utc::now().into()),
            charge_status: sea_orm::Set("not-charged".to_string()),
            billing_first_name: sea_orm::Set(bf),
            billing_last_name: sea_orm::Set(bl),
            billing_company_name: sea_orm::Set(bc),
            billing_address_1: sea_orm::Set(ba1),
            billing_address_2: sea_orm::Set(ba2),
            billing_city: sea_orm::Set(bcity),
            billing_city_area: sea_orm::Set(bca),
            billing_postal_code: sea_orm::Set(bzip),
            billing_country_code: sea_orm::Set(bcc),
            billing_country_area: sea_orm::Set(barea),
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
        let Some(oid) = crate::common::parse_uuid_gid(&id.0) else {
            return Ok(GqlCheckoutCreateFromOrder {
                unavailable_variants: vec![],
                checkout: None,
                errors: ckerr_at(
                    "id",
                    format!("Couldn't resolve to a node: {}", id.0),
                    "ORDER_NOT_FOUND",
                ),
            });
        };
        let Some((h, ls)) = saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(GqlCheckoutCreateFromOrder {
                unavailable_variants: vec![],
                checkout: None,
                errors: ckerr_at(
                    "id",
                    format!("Couldn't resolve to a node: {}", id.0),
                    "ORDER_NOT_FOUND",
                ),
            });
        };
        let (caller_uid, caller_email): (Option<i32>, String) =
            match crate::account::requester(ctx, db).await {
                Ok((uid, _)) if uid > 0 => {
                    use sea_orm::{EntityTrait, QuerySelect};
                    let order_user_id: Option<i32> =
                        saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
                            .select_only()
                            .column(saleor_rustify_db::entities::order_order::Column::UserId)
                            .into_tuple::<Option<i32>>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .flatten();
                    let email = if order_user_id == Some(uid) {
                        h.user_email.clone()
                    } else {
                        saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                            .select_only()
                            .column(saleor_rustify_db::entities::account_user::Column::Email)
                            .into_tuple::<String>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .unwrap_or_default()
                    };
                    (Some(uid), email)
                }
                _ => (None, String::new()),
            };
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
            &caller_email,
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        if let Some(uid) = caller_uid {
            saleor_rustify_db::checkout_store::set_customer_opt(db, token, Some(uid))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
        }
        let vids: Vec<i32> = ls.iter().filter_map(|l| l.variant_id).collect();
        let pricing = saleor_rustify_db::catalog::checkout_pricing(db, &ch, &vids)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let mut agg_qty: HashMap<i32, i32> = HashMap::new();
        for l in &ls {
            if let Some(vid) = l.variant_id {
                *agg_qty.entry(vid).or_insert(0) += l.quantity;
            }
        }
        let mut validation_cache: HashMap<i32, std::result::Result<(), saleor_rustify_db::checkout_store::LinesInvalid>> =
            HashMap::new();
        for (vid, total_qty) in &agg_qty {
            let res = saleor_rustify_db::checkout_store::validate_lines_ext(
                db,
                ch_id,
                &[(*vid, *total_qty)],
                true,
                None,
            )
            .await;
            validation_cache.insert(*vid, res);
        }
        let mut unavailable = vec![];
        let mut items = vec![];
        for l in &ls {
            let Some(vid) = l.variant_id else {
                unavailable.push(GqlUnavailableVariant {
                    message: Some("variant not found".to_string()),
                    code: Some("NOT_FOUND".to_string()),
                    variant_id: None,
                    line_id: Some(ID(crate::common::gid("OrderLine", l.id))),
                });
                continue;
            };
            if let Some(Err(inv)) = validation_cache.get(&vid) {
                unavailable.push(GqlUnavailableVariant {
                    message: Some(inv.message.clone()),
                    code: Some(inv.code.to_string()),
                    variant_id: Some(ID(crate::common::gid("ProductVariant", vid))),
                    line_id: Some(ID(crate::common::gid("OrderLine", l.id))),
                });
                continue;
            }
            match pricing.get(&vid).map(|(m, _)| m.amount) {
                Some(unit) => items.push(saleor_rustify_db::checkout_store::NewLine {
                    variant_id: vid,
                    quantity: l.quantity,
                    unit_price: unit,
                    price_override: None,
                }),
                None => unavailable.push(GqlUnavailableVariant {
                    message: Some("variant is not available in this channel".to_string()),
                    code: Some("UNAVAILABLE_VARIANT_IN_CHANNEL".to_string()),
                    variant_id: Some(ID(crate::common::gid("ProductVariant", vid))),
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
            if let Err(e) =
                saleor_rustify_db::checkout_store::refresh_checkout_discounts_and_totals(db, token)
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
            Err(e) => {
                let code = if is_graphql_arg_error(&e) {
                    "GRAPHQL_ERROR"
                } else if e.starts_with("Invalid ID:") {
                    "GRAPHQL_ERROR"
                } else {
                    "NOT_FOUND"
                };
                return Ok(GqlCheckoutCompletePayload {
                    order: None,
                    confirmation_needed: false,
                    confirmation_data: None,
                    errors: ckerr_at("id", e, code),
                });
            }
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
            return Ok(GqlCheckoutCompletePayload {
                order: None,
                confirmation_needed: false,
                confirmation_data: None,
                errors: ckerr_at("lines", "checkout has no lines".into(), "NO_LINES"),
            });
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
            return Ok(GqlCheckoutCompletePayload {
                order: None,
                confirmation_needed: false,
                confirmation_data: None,
                errors: ckerr_at("channel", "channel is inactive".into(), "CHANNEL_INACTIVE"),
            });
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
        // Re-check attached voucher code at completion time (Django
        // `_validate_voucher`) BEFORE checking payment coverage.
        if let Some(code) = co.voucher_code.as_deref().filter(|s| !s.trim().is_empty()) {
            use saleor_rustify_db::entities::{
                discount_voucher, discount_voucherchannellisting, discount_vouchercode,
                discount_vouchercustomer,
            };
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            let now_tz = chrono::Utc::now().fixed_offset();
            let code_row = discount_vouchercode::Entity::find()
                .filter(discount_vouchercode::Column::Code.eq(code))
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let Some(code_row) = code_row.filter(|c| c.is_active) else {
                return Ok(GqlCheckoutCompletePayload {
                    order: None,
                    confirmation_needed: false,
                    confirmation_data: None,
                    errors: ckerr_promo(
                        "voucherCode",
                        "Voucher is not applicable to this checkout.".into(),
                        "VOUCHER_NOT_APPLICABLE",
                        &saleor_rustify_db::PromoRejection {
                            reason: "NO_LONGER_AVAILABLE",
                            min_spent_amount: None,
                            min_spent_currency: None,
                            min_checkout_items_quantity: None,
                        },
                    ),
                });
            };
            let voucher_row = discount_voucher::Entity::find_by_id(code_row.voucher_id)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let Some(voucher_row) = voucher_row else {
                return Ok(GqlCheckoutCompletePayload {
                    order: None,
                    confirmation_needed: false,
                    confirmation_data: None,
                    errors: ckerr_promo(
                        "voucherCode",
                        "Voucher is not applicable to this checkout.".into(),
                        "VOUCHER_NOT_APPLICABLE",
                        &saleor_rustify_db::PromoRejection {
                            reason: "NO_LONGER_AVAILABLE",
                            min_spent_amount: None,
                            min_spent_currency: None,
                            min_checkout_items_quantity: None,
                        },
                    ),
                });
            };
            let listed = discount_voucherchannellisting::Entity::find()
                .filter(discount_voucherchannellisting::Column::VoucherId.eq(voucher_row.id))
                .filter(discount_voucherchannellisting::Column::ChannelId.eq(co.channel_id))
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some();
            let expired = voucher_row.start_date > now_tz
                || voucher_row.end_date.map(|e| e < now_tz).unwrap_or(false);
            let usage_exhausted = voucher_row
                .usage_limit
                .map(|lim| code_row.used >= lim)
                .unwrap_or(false)
                || (voucher_row.single_use && code_row.used > 0);
            if !listed || expired || usage_exhausted {
                let reason = if voucher_row.end_date.map(|e| e < now_tz).unwrap_or(false) {
                    "EXPIRED"
                } else {
                    "NO_LONGER_AVAILABLE"
                };
                return Ok(GqlCheckoutCompletePayload {
                    order: None,
                    confirmation_needed: false,
                    confirmation_data: None,
                    errors: ckerr_promo(
                        "voucherCode",
                        "Voucher is not applicable to this checkout.".into(),
                        "VOUCHER_NOT_APPLICABLE",
                        &saleor_rustify_db::PromoRejection {
                            reason,
                            min_spent_amount: None,
                            min_spent_currency: None,
                            min_checkout_items_quantity: None,
                        },
                    ),
                });
            }
            if voucher_row.apply_once_per_customer {
                if let Some(email) = co.email.as_deref().filter(|e| !e.trim().is_empty()) {
                    let already_used = discount_vouchercustomer::Entity::find()
                        .filter(discount_vouchercustomer::Column::VoucherCodeId.eq(code_row.id))
                        .filter(discount_vouchercustomer::Column::CustomerEmail.eq(email))
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .is_some();
                    if already_used {
                        return Ok(GqlCheckoutCompletePayload {
                            order: None,
                            confirmation_needed: false,
                            confirmation_data: None,
                            errors: ckerr_promo(
                                "voucherCode",
                                "Voucher is not applicable to this customer.".into(),
                                "VOUCHER_NOT_APPLICABLE",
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
            }
        }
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
        // Validate checkout lines (availability & stock, excluding this
        // checkout's own reservations) and address/delivery BEFORE checking
        // payment coverage, matching Saleor's `complete_checkout` ordering.
        {
            let mut totals_by_var: HashMap<i32, i32> = HashMap::new();
            let mut own_line_ids: Vec<Uuid> = Vec::with_capacity(lines.len());
            for l in &lines {
                own_line_ids.push(l.id);
                if !l.is_gift {
                    *totals_by_var.entry(l.variant_id).or_insert(0) += l.quantity;
                }
            }
            if !totals_by_var.is_empty() {
                let items: Vec<(i32, i32)> = totals_by_var.into_iter().collect();
                let allow_cc =
                    co.assigned_delivery_id.is_none() && co.shipping_method_id.is_none();
                let ship_country: Option<String> = match co.shipping_address_id {
                    Some(aid) => {
                        use sea_orm::{EntityTrait, QuerySelect};
                        saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                            .select_only()
                            .column(saleor_rustify_db::entities::account_address::Column::Country)
                            .into_tuple::<String>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .filter(|c| !c.is_empty())
                    }
                    None => None,
                };
                if let Err(inv) =
                    saleor_rustify_db::checkout_store::validate_lines_ext_for_checkout(
                        db,
                        co.channel_id,
                        &items,
                        allow_cc,
                        ship_country.as_deref(),
                        Some(&own_line_ids),
                    )
                    .await
                {
                    let code = match inv.code {
                        "PRODUCT_UNAVAILABLE_FOR_PURCHASE" | "PRODUCT_NOT_PUBLISHED" => {
                            "UNAVAILABLE_VARIANT_IN_CHANNEL"
                        }
                        other => other,
                    };
                    let msg = if code == "INSUFFICIENT_STOCK" {
                        use sea_orm::{EntityTrait, QuerySelect};
                        let sku = if let Some(first_vid) = inv.variants.first().copied() {
                            saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(
                                first_vid,
                            )
                            .select_only()
                            .column(
                                saleor_rustify_db::entities::product_productvariant::Column::Sku,
                            )
                            .into_tuple::<Option<String>>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .flatten()
                            .unwrap_or_default()
                        } else {
                            String::new()
                        };
                        format!("Insufficient product stock: {sku}")
                    } else {
                        inv.message
                    };
                    let err_variants = if code == "INSUFFICIENT_STOCK" {
                        None
                    } else {
                        Some(
                            inv.variants
                                .into_iter()
                                .map(|v| ID(crate::common::gid("ProductVariant", v)))
                                .collect(),
                        )
                    };
                    return Ok(GqlCheckoutCompletePayload {
                        order: None,
                        confirmation_needed: false,
                        confirmation_data: None,
                        errors: vec![GqlCheckoutError {
                            field: Some(if code == "INSUFFICIENT_STOCK" {
                                "quantity".into()
                            } else {
                                "lines".into()
                            }),
                            message: Some(msg),
                            code: Some(code.into()),
                            variants: err_variants,
                            lines: vec![],
                            address_type: None,
                            promo_code_details: None,
                        }],
                    });
                }
            }
        }
        // Address + delivery gates (Django BILLING/SHIPPING_ADDRESS_NOT_SET,
        // SHIPPING_METHOD_NOT_SET): billing is always required; shipping
        // address and a delivery method are required when any line's product
        // type needs shipment (except click-and-collect, which validates the
        // collection point warehouse instead of requiring a shipping address).
        let Some(billing_id) = co.billing_address_id else {
            return Ok(fail(
                "BILLING_ADDRESS_NOT_SET",
                "billing address is required to complete checkout".into(),
            ));
        };
        {
            use sea_orm::EntityTrait;
            if let Some(ba) = saleor_rustify_db::entities::account_address::Entity::find_by_id(
                billing_id,
            )
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            {
                if let Err(errs) = validate_stored_address(&ba, "BILLING") {
                    return Ok(GqlCheckoutCompletePayload {
                        order: None,
                        confirmation_needed: false,
                        confirmation_data: None,
                        errors: errs,
                    });
                }
            }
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
                if let Some(cp_id) = co.collection_point_id {
                    let opt: Option<String> =
                        saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(cp_id)
                            .select_only()
                            .column(
                                saleor_rustify_db::entities::warehouse_warehouse::Column::ClickAndCollectOption,
                            )
                            .into_tuple::<String>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?;
                    let linked =
                        saleor_rustify_db::entities::warehouse_channelwarehouse::Entity::find()
                            .filter(
                                saleor_rustify_db::entities::warehouse_channelwarehouse::Column::WarehouseId
                                    .eq(cp_id),
                            )
                            .filter(
                                saleor_rustify_db::entities::warehouse_channelwarehouse::Column::ChannelId
                                    .eq(co.channel_id),
                            )
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .is_some();
                    let valid_cp = opt
                        .map(|o| !o.eq_ignore_ascii_case("disabled"))
                        .unwrap_or(false)
                        && linked;
                    if !valid_cp {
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
                } else {
                    let Some(ship_id) = co.shipping_address_id else {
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
                    };
                    if let Some(sa) =
                        saleor_rustify_db::entities::account_address::Entity::find_by_id(ship_id)
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                    {
                        if let Err(errs) = validate_stored_address(&sa, "SHIPPING") {
                            return Ok(GqlCheckoutCompletePayload {
                                order: None,
                                confirmation_needed: false,
                                confirmation_data: None,
                                errors: errs,
                            });
                        }
                    }
                    // Delivery method comes from the assigned CheckoutDelivery
                    // (Saleor 3.23 delivery model) or deprecated shipping_method_id.
                    let delivery: Option<bool> = if let Some(did) = co.assigned_delivery_id {
                        saleor_rustify_db::entities::checkout_checkoutdelivery::Entity::find_by_id(did)
                            .select_only()
                            .column(saleor_rustify_db::entities::checkout_checkoutdelivery::Column::Active)
                            .column(saleor_rustify_db::entities::checkout_checkoutdelivery::Column::IsValid)
                            .into_tuple::<(bool, bool)>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .map(|(active, valid)| active && valid)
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
        }
        // Full-coverage gate (Django CHECKOUT_NOT_FULLY_PAID): sum of transactions,
        // legacy payments, and active attached gift cards (same currency) must cover
        // the total, unless the channel allows unpaid orders, status is already full,
        // or the total is zero.
        let total = co.total_gross_amount;
        if total > rust_decimal::Decimal::ZERO {
            let allow_unpaid: bool = saleor_rustify_db::hot_cache::all_channels(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .into_iter()
                .find(|c| c.id == co.channel_id)
                .map(|c| c.allow_unpaid_orders)
                .unwrap_or(false);
            let status_covered = co.authorize_status == "full"
                || co.charge_status == "full"
                || co.charge_status == "overcharged";
            if !allow_unpaid && !status_covered {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                let tx_covered: rust_decimal::Decimal =
                    saleor_rustify_db::entities::payment_transactionitem::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::payment_transactionitem::Column::ChargedValue)
                    .column(saleor_rustify_db::entities::payment_transactionitem::Column::AuthorizedValue)
                    .filter(saleor_rustify_db::entities::payment_transactionitem::Column::CheckoutId.eq(t))
                    .filter(saleor_rustify_db::entities::payment_transactionitem::Column::Currency.eq(co.currency.as_str()))
                    .into_tuple::<(rust_decimal::Decimal, rust_decimal::Decimal)>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .into_iter()
                    .map(|(c, a)| c + a)
                    .sum();
                // Dual-track Saleor dummy payment plugin support:
                // Only runs when explicitly enabled (`ENABLE_DUMMY_PAYMENT_PLUGIN=1`
                // or active `mirumee.payments.dummy` row in `plugins_pluginconfiguration`).
                // Real PixelStack gateways are NEVER touched here.
                {
                    let dummy_env = std::env::var("ENABLE_DUMMY_PAYMENT_PLUGIN")
                        .map(|v| matches!(v.trim(), "1" | "true" | "TRUE" | "yes"))
                        .unwrap_or(false);
                    let dummy_active = if dummy_env {
                        true
                    } else {
                        use sea_orm::{ConnectionTrait, Statement};
                        db.query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT 1 FROM plugins_pluginconfiguration \
                             WHERE identifier = 'mirumee.payments.dummy' \
                               AND active = true \
                               AND (channel_id IS NULL OR channel_id = $1::int) \
                             LIMIT 1",
                            [co.channel_id.into()],
                        ))
                        .await
                        .ok()
                        .flatten()
                        .is_some()
                    };
                    if dummy_active {
                        use sea_orm::ActiveModelTrait;
                        let pending = saleor_rustify_db::entities::payment_payment::Entity::find()
                            .filter(saleor_rustify_db::entities::payment_payment::Column::CheckoutId.eq(t))
                            .filter(saleor_rustify_db::entities::payment_payment::Column::Currency.eq(co.currency.as_str()))
                            .filter(saleor_rustify_db::entities::payment_payment::Column::IsActive.eq(true))
                            .filter(saleor_rustify_db::entities::payment_payment::Column::Gateway.eq("mirumee.payments.dummy"))
                            .filter(saleor_rustify_db::entities::payment_payment::Column::ChargeStatus.eq("not-charged"))
                            .all(db)
                            .await
                            .unwrap_or_default();
                        for pay in pending {
                            let tok = pay.token.trim().to_ascii_lowercase();
                            let (new_status, captured) = match tok.as_str() {
                                "fully_charged" | "fully-charged" | "charged" => ("fully-charged", pay.total),
                                "partially_charged" | "partially-charged" => {
                                    let half = (pay.total / rust_decimal::Decimal::from(2)).round_dp(2);
                                    ("partially-charged", half)
                                }
                                _ => continue,
                            };
                            let pid = pay.id;
                            let cur = pay.currency.clone();
                            let mut am: saleor_rustify_db::entities::payment_payment::ActiveModel = pay.into();
                            am.charge_status = sea_orm::Set(new_status.to_string());
                            am.captured_amount = sea_orm::Set(captured);
                            am.modified_at = sea_orm::Set(chrono::Utc::now().into());
                            if am.update(db).await.is_ok() {
                                let _ = (saleor_rustify_db::entities::payment_transaction::ActiveModel {
                                    created_at: sea_orm::Set(chrono::Utc::now().into()),
                                    token: sea_orm::Set(tok),
                                    kind: sea_orm::Set("capture".to_string()),
                                    is_success: sea_orm::Set(true),
                                    error: sea_orm::Set(None),
                                    currency: sea_orm::Set(cur),
                                    amount: sea_orm::Set(captured),
                                    gateway_response: sea_orm::Set(serde_json::json!({})),
                                    payment_id: sea_orm::Set(pid),
                                    customer_id: sea_orm::Set(None),
                                    action_required: sea_orm::Set(false),
                                    action_required_data: sea_orm::Set(serde_json::json!({})),
                                    already_processed: sea_orm::Set(true),
                                    legacy_adyen_plugin_payment_method: sea_orm::Set(None),
                                    legacy_adyen_plugin_result_code: sea_orm::Set(None),
                                    ..Default::default()
                                })
                                .insert(db)
                                .await;
                            }
                        }
                    }
                }
                let legacy_covered: rust_decimal::Decimal =
                    saleor_rustify_db::entities::payment_payment::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::payment_payment::Column::CapturedAmount)
                    .column(saleor_rustify_db::entities::payment_payment::Column::ExtraData)
                    .filter(saleor_rustify_db::entities::payment_payment::Column::CheckoutId.eq(t))
                    .filter(saleor_rustify_db::entities::payment_payment::Column::Currency.eq(co.currency.as_str()))
                    .filter(saleor_rustify_db::entities::payment_payment::Column::IsActive.eq(true))
                    .filter(saleor_rustify_db::entities::payment_payment::Column::ChargeStatus.is_in([
                        "partially-charged",
                        "fully-charged",
                        "partially-refunded",
                    ]))
                    .into_tuple::<(rust_decimal::Decimal, String)>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .into_iter()
                    .map(|(captured, extra_data)| {
                        let refunded = serde_json::from_str::<serde_json::Value>(&extra_data)
                            .ok()
                            .and_then(|v| v.get("refunded").cloned())
                            .and_then(|v| {
                                if let Some(s) = v.as_str() {
                                    s.parse::<rust_decimal::Decimal>().ok()
                                } else if v.is_number() {
                                    v.to_string().parse::<rust_decimal::Decimal>().ok()
                                } else {
                                    None
                                }
                            })
                            .unwrap_or(rust_decimal::Decimal::ZERO);
                        (captured - refunded).max(rust_decimal::Decimal::ZERO)
                    })
                    .sum();
                let cards = saleor_rustify_db::giftcards::checkout_cards(db, t)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let today = chrono::Utc::now().date_naive();
                let gc_total: rust_decimal::Decimal = cards
                    .iter()
                    .filter(|c| {
                        c.currency == co.currency
                            && saleor_rustify_core::giftcard::is_active_card(
                                c.is_active,
                                c.expiry_date,
                                today,
                            )
                    })
                    .map(|c| c.current_balance_amount)
                    .sum();
                let covered = tx_covered + legacy_covered + gc_total;
                if covered < total {
                    return Ok(GqlCheckoutCompletePayload {
                        order: None,
                        confirmation_needed: false,
                        confirmation_data: None,
                        errors: vec![GqlCheckoutError {
                            field: None,
                            message: Some(
                                "Provided payment methods can not cover the checkout's total amount"
                                    .into(),
                            ),
                            code: Some("CHECKOUT_NOT_FULLY_PAID".into()),
                            variants: None,
                            lines: vec![],
                            address_type: None,
                            promo_code_details: None,
                        }],
                    });
                }
            }
        }
        let out = match saleor_rustify_db::complete::complete_checkout(db, t).await {
            Ok(o) => o,
            Err(e) => {
                let msg = e.to_string();
                let clean = msg
                    .strip_prefix("complete error: ")
                    .unwrap_or(msg.as_str())
                    .to_string();
                let lower = clean.to_lowercase();
                let (field, code) = if lower.contains("insufficient stock")
                    || lower.contains("insufficient product stock")
                {
                    (Some("quantity"), "INSUFFICIENT_STOCK")
                } else if lower.contains("email") {
                    (Some("email"), "EMAIL_NOT_SET")
                } else if lower.contains("inactive channel") || lower.contains("channel is inactive") {
                    (Some("channel"), "CHANNEL_INACTIVE")
                } else if lower.contains("no lines") {
                    (Some("lines"), "NO_LINES")
                } else if lower.contains("billing address") {
                    (Some("billing_address"), "BILLING_ADDRESS_NOT_SET")
                } else if lower.contains("shipping address") {
                    (Some("shipping_address"), "SHIPPING_ADDRESS_NOT_SET")
                } else if lower.contains("invalid shipping method") {
                    (Some("shipping_method"), "INVALID_SHIPPING_METHOD")
                } else if lower.contains("shipping method") {
                    (Some("shipping_method"), "SHIPPING_METHOD_NOT_SET")
                } else if lower.contains("voucher") {
                    (Some("voucherCode"), "VOUCHER_NOT_APPLICABLE")
                } else if lower.contains("gift card") {
                    (Some("giftCards"), "INVALID")
                } else if lower.contains("channel listing") || lower.contains("unavailable") {
                    (Some("lines"), "UNAVAILABLE_VARIANT_IN_CHANNEL")
                } else if lower.contains("not found") {
                    (Some("id"), "NOT_FOUND")
                } else {
                    (Some("id"), "CHECKOUT_NOT_FULLY_PAID")
                };
                return Ok(GqlCheckoutCompletePayload {
                    order: None,
                    confirmation_needed: false,
                    confirmation_data: None,
                    errors: vec![GqlCheckoutError {
                        field: field.map(|s| s.to_string()),
                        message: Some(clean),
                        code: Some(code.into()),
                        variants: None,
                        lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                    }],
                });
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
        use sea_orm::{ActiveModelTrait, EntityTrait, TransactionTrait};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let all_channels = saleor_rustify_db::hot_cache::all_channels(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let channel_row = if let Some(slug) = input.channel.as_ref() {
            match all_channels.iter().find(|c| &c.slug == slug) {
                Some(c) if c.is_active => c.clone(),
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
            let active: Vec<_> = all_channels.iter().filter(|c| c.is_active).collect();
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
        let ch_id = channel_row.id;
        let ch = channel_row.slug.clone();
        let currency = channel_row.currency_code.clone();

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
        for l in &input.lines {
            if clean_price_override_reason(l.price_override_reason.as_deref()).is_some()
                && parse_price(&l.price).is_none()
            {
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr_at(
                        "lines",
                        REASON_WITHOUT_OVERRIDE_MESSAGE.into(),
                        "PRICE_OVERRIDE_REASON_WITHOUT_OVERRIDE",
                    ),
                });
            }
        }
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
        // Pre-compute line pricing read-only before opening the single atomic write txn.
        let rich_lines: Vec<saleor_rustify_db::checkout_store::LineAdd> = if !raw.is_empty() {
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
            input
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
                .collect()
        } else {
            vec![]
        };

        // Single atomic DB transaction for all checkoutCreate writes:
        // collapses ~7 separate WALSync fsyncs into 1 and prevents orphan rows.
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        let token = saleor_rustify_db::checkout_store::create_checkout_row(
            &txn,
            ch_id,
            &currency,
            email.as_deref().unwrap_or(""),
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        // Apply channel default country and customer link.
        if channel_row.default_country != "US" || user_id.is_some() {
            use saleor_rustify_db::entities::checkout_checkout;
            if let Some(co) = checkout_checkout::Entity::find_by_id(token)
                .one(&txn)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                let mut am: checkout_checkout::ActiveModel = co.into();
                am.country = sea_orm::Set(channel_row.default_country.clone());
                am.user_id = sea_orm::Set(user_id);
                if let Some(em) = email.as_ref() {
                    am.email = sea_orm::Set(Some(em.clone()));
                }
                am.update(&txn).await.map_err(|e| Error::new(e.to_string()))?;
            }
        }
        // Lines through the rich add path (merge/create, override, metadata, prior).
        if !rich_lines.is_empty() {
            if let Err(e) = saleor_rustify_db::checkout_store::add_lines_rich_in(
                &txn, token, ch_id, &currency, &rich_lines, true, false,
            )
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if let Some(data) = shipping_data {
            let norm_ship = shipping_rules
                .and_then(|r| r.enable_fields_normalization)
                .unwrap_or(true);
            if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full_norm(
                &txn,
                token,
                false,
                &data,
                input.save_shipping_address.unwrap_or(true),
                norm_ship,
            )
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if let Some(data) = billing_data {
            let norm_bill = billing_rules
                .and_then(|r| r.enable_fields_normalization)
                .unwrap_or(true);
            if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full_norm(
                &txn,
                token,
                true,
                &data,
                input.save_billing_address.unwrap_or(true),
                norm_bill,
            )
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if let Some(l) = input.language_code.as_ref() {
            if let Err(e) = saleor_rustify_db::checkout_store::set_language_code(
                &txn,
                token,
                crate::gen::language_code_value(l).to_string(),
            )
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        let has_meta = input.metadata.as_ref().map(|m| !m.is_empty()).unwrap_or(false);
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
        if has_meta {
            if let Err(e) = saleor_rustify_db::checkout_store::set_metadata_opt(
                &txn,
                token,
                Some(meta_value.clone()),
            )
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if has_private_meta {
            if let Err(e) = saleor_rustify_db::checkout_store::set_private_metadata_opt(
                &txn,
                token,
                Some(private_value.clone()),
            )
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        // Django metadata_storage row (only insert when metadata is present or fallback empty reads suffice).
        if has_meta || has_private_meta {
            use saleor_rustify_db::entities::checkout_checkoutmetadata;
            if let Err(e) = (checkout_checkoutmetadata::ActiveModel {
                metadata: sea_orm::Set(meta_value),
                private_metadata: sea_orm::Set(private_value),
                checkout_id: sea_orm::Set(token),
                ..Default::default()
            })
            .insert(&txn)
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutCreate {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
        }
        if let Err(e) =
            saleor_rustify_db::checkout_store::sync_checkout_reservations(&txn, token, ch_id).await
        {
            let _ = txn.rollback().await;
            return Ok(CheckoutCreate {
                checkout: None,
                errors: ckerrs(format!("failed to sync reservations: {e}"), "INVALID"),
            });
        }
        if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(&txn, token).await {
            let _ = txn.rollback().await;
            return Ok(CheckoutCreate {
                checkout: None,
                errors: ckerrs(
                    format!("failed to refresh checkout totals: {e}"),
                    "INVALID",
                ),
            });
        }
        txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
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
                let code = if is_graphql_arg_error(&e) {
                    "GRAPHQL_ERROR"
                } else {
                    "INVALID"
                };
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: ckerr_at("id", e, code),
                });
            }
        };
        let Some((co, existing)) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(CheckoutLinesAdd {
                checkout: None,
                errors: ckerr_at("id", format!("Couldn't resolve to a node: {t}"), "NOT_FOUND"),
            });
        };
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
        for (l, (vid, _)) in lines.iter().zip(raw.iter()) {
            let reason = clean_price_override_reason(l.price_override_reason.as_deref());
            if reason.is_some() && parse_price(&l.price).is_none() {
                let existing_has_override = !l.force_new_line.unwrap_or(false)
                    && existing
                        .iter()
                        .filter(|r| !r.is_gift && r.variant_id == *vid)
                        .collect::<Vec<_>>()
                        .as_slice()
                        .first()
                        .map(|r| r.price_override.is_some())
                        .unwrap_or(false);
                let matching_count = existing
                    .iter()
                    .filter(|r| !r.is_gift && r.variant_id == *vid)
                    .count();
                if !existing_has_override || matching_count != 1 {
                    return Ok(CheckoutLinesAdd {
                        checkout: None,
                        errors: ckerr_at(
                            "lines",
                            REASON_WITHOUT_OVERRIDE_MESSAGE.into(),
                            "PRICE_OVERRIDE_REASON_WITHOUT_OVERRIDE",
                        ),
                    });
                }
            }
        }
        // Validate added variants per-line quantity up front, then lock + revalidate + write atomically.
        for (_, q) in &raw {
            if *q < 1 {
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: ckerr_at(
                        "quantity",
                        "The quantity should be higher than zero.".into(),
                        "ZERO_QUANTITY",
                    ),
                });
            }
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
        {
            use sea_orm::{
                sea_query::LockType, ColumnTrait, EntityTrait, QueryFilter, QuerySelect,
                TransactionTrait,
            };
            let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
            let Some(locked_co) =
                saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(t)
                    .lock(LockType::Update)
                    .one(&txn)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            else {
                let _ = txn.rollback().await;
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: ckerr_at("id", format!("Couldn't resolve to a node: {t}"), "NOT_FOUND"),
                });
            };
            let locked_existing =
                saleor_rustify_db::entities::checkout_checkoutline::Entity::find()
                    .filter(
                        saleor_rustify_db::entities::checkout_checkoutline::Column::CheckoutId.eq(t),
                    )
                    .all(&txn)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
            let mut totals: HashMap<i32, i32> = HashMap::new();
            for (v, q) in &raw {
                let entry = totals.entry(*v).or_insert_with(|| {
                    locked_existing
                        .iter()
                        .filter(|l| !l.is_gift && l.variant_id == *v)
                        .map(|l| l.quantity)
                        .sum()
                });
                *entry += *q;
            }
            let checks: Vec<(i32, i32)> = totals.into_iter().collect();
            let allow_cc =
                locked_co.assigned_delivery_id.is_none() && locked_co.shipping_method_id.is_none();
            let own_line_ids: Vec<Uuid> = locked_existing.iter().map(|r| r.id).collect();
            let ship_country: Option<String> = match locked_co.shipping_address_id {
                Some(aid) => saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                    .select_only()
                    .column(saleor_rustify_db::entities::account_address::Column::Country)
                    .into_tuple::<String>()
                    .one(&txn)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .filter(|c| !c.is_empty()),
                None => None,
            };
            if let Err(inv) = saleor_rustify_db::checkout_store::validate_lines_ext_for_checkout(
                &txn,
                ch_id,
                &checks,
                allow_cc,
                ship_country.as_deref(),
                if own_line_ids.is_empty() {
                    None
                } else {
                    Some(&own_line_ids)
                },
            )
            .await
            {
                let _ = txn.rollback().await;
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
                } else {
                    e.field = Some("lines".into());
                }
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: vec![e],
                });
            }
            if let Err(e) = saleor_rustify_db::checkout_store::add_lines_rich_in(
                &txn, t, ch_id, &currency, &rich, false, false,
            )
            .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: ckerr(e.to_string()),
                });
            }
            if let Err(e) =
                saleor_rustify_db::checkout_store::sync_checkout_reservations(&txn, t, ch_id).await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: ckerrs(format!("failed to sync reservations: {e}"), "INVALID"),
                });
            }
            if let Err(e) = saleor_rustify_db::checkout_store::refresh_totals(&txn, t).await {
                let _ = txn.rollback().await;
                return Ok(CheckoutLinesAdd {
                    checkout: None,
                    errors: ckerrs(
                        format!("failed to refresh checkout totals: {e}"),
                        "INVALID",
                    ),
                });
            }
            txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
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
                let code = if is_graphql_arg_error(&e) {
                    "GRAPHQL_ERROR"
                } else {
                    "INVALID"
                };
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerr_at("id", e, code),
                });
            }
        };
        let Some((co, existing)) = saleor_rustify_db::checkout_store::load_checkout(db, t)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(CheckoutLinesUpdate {
                checkout: None,
                errors: ckerr_at("id", format!("Couldn't resolve to a node: {t}"), "NOT_FOUND"),
            });
        };
        let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let (ch_id, _) = saleor_rustify_db::catalog::channel_info(db, &ch)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Custom price overrides are app-only (`HANDLE_CHECKOUTS`).
        let targets_overridden_line = lines.iter().any(|l| {
            if !l.price.is_undefined() || !l.price_override_reason.is_undefined() {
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
            .any(|l| !l.price.is_undefined() || !l.price_override_reason.is_undefined())
            || targets_overridden_line;
        let _can_override_price = if wants_price {
            price_override_allowed(ctx, db).await?
        } else {
            is_app_handle_checkouts(ctx, db).await
        };
        // Resolve line ids to variants up front so quantity increases get
        // the same stock/limit validation as adds (Django revalidates).
        let mut to_check: Vec<(i32, i32)> = vec![];
        let mut resolved: Vec<(
            Uuid,
            i32,
            bool,
            Option<rust_decimal::Decimal>,
            bool,
            Option<String>,
            Option<Vec<crate::common::MetadataInput>>,
        )> = vec![];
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
                    if l.price.is_undefined() && l.price_override_reason.is_undefined() {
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
            let price_to_update = !l.price.is_undefined();
            let parsed_price = match &l.price {
                MaybeUndefined::Value(p) => p.0.parse().ok(),
                MaybeUndefined::Null | MaybeUndefined::Undefined => None,
            };
            let reason_to_update = !l.price_override_reason.is_undefined();
            let cleaned_reason = match &l.price_override_reason {
                MaybeUndefined::Value(s) => clean_price_override_reason(Some(s.as_str())),
                MaybeUndefined::Null | MaybeUndefined::Undefined => None,
            };
            if reason_to_update && cleaned_reason.is_some() {
                let effective_override = if price_to_update {
                    parsed_price
                } else {
                    row.and_then(|r| r.price_override)
                };
                if effective_override.is_none() {
                    return Ok(CheckoutLinesUpdate {
                        checkout: None,
                        errors: ckerr_at(
                            "lines",
                            REASON_WITHOUT_OVERRIDE_MESSAGE.into(),
                            "PRICE_OVERRIDE_REASON_WITHOUT_OVERRIDE",
                        ),
                    });
                }
            }
            resolved.push((
                lid,
                qty,
                price_to_update,
                parsed_price,
                reason_to_update,
                cleaned_reason,
                l.metadata.clone(),
            ));
        }
        if !to_check.is_empty() {
            let allow_cc = co.assigned_delivery_id.is_none() && co.shipping_method_id.is_none();
            let own_line_ids: Vec<Uuid> = existing.iter().map(|r| r.id).collect();
            let ship_country: Option<String> = match co.shipping_address_id {
                Some(aid) => {
                    use sea_orm::{EntityTrait, QuerySelect};
                    saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                        .select_only()
                        .column(saleor_rustify_db::entities::account_address::Column::Country)
                        .into_tuple::<String>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .filter(|c| !c.is_empty())
                }
                None => None,
            };
            if let Err(inv) = saleor_rustify_db::checkout_store::validate_lines_ext_for_checkout(
                db,
                ch_id,
                &to_check,
                allow_cc,
                ship_country.as_deref(),
                if own_line_ids.is_empty() {
                    None
                } else {
                    Some(&own_line_ids)
                },
            )
            .await
            {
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
                } else {
                    e.field = Some("lines".into());
                }
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: vec![e],
                });
            }
        }
        let deleted_ids: std::collections::HashSet<Uuid> = resolved
            .iter()
            .filter(|(_, qty, _, _, _, _, _)| *qty <= 0)
            .map(|(lid, _, _, _, _, _, _)| *lid)
            .collect();
        {
            use sea_orm::{sea_query::LockType, EntityTrait, QuerySelect, TransactionTrait};
            let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
            let locked = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(t)
                .lock(LockType::Update)
                .one(&txn)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if locked.is_none() {
                let _ = txn.rollback().await;
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerr_at("id", format!("Couldn't resolve to a node: {t}"), "NOT_FOUND"),
                });
            }
            for (lid, qty, price_to_update, price, reason_to_update, reason, metadata) in resolved {
                if qty > 0 && deleted_ids.contains(&lid) {
                    continue;
                }
                if let Err(e) =
                    saleor_rustify_db::checkout_store::update_line_quantity(&txn, t, lid, qty).await
                {
                    let _ = txn.rollback().await;
                    return Ok(CheckoutLinesUpdate {
                        checkout: None,
                        errors: ckerr(e.to_string()),
                    });
                }
                if qty > 0 {
                    let row = existing.iter().find(|r| r.id == lid);
                    if price_to_update {
                        if let Err(e) = saleor_rustify_db::checkout_store::set_line_price_override(
                            &txn, t, lid, price, reason,
                        )
                        .await
                        {
                            let _ = txn.rollback().await;
                            return Ok(CheckoutLinesUpdate {
                                checkout: None,
                                errors: ckerr(e.to_string()),
                            });
                        }
                    } else if reason_to_update {
                        let existing_override = row.and_then(|r| r.price_override);
                        if existing_override.is_some() {
                            if let Err(e) =
                                saleor_rustify_db::checkout_store::set_line_price_override(
                                    &txn,
                                    t,
                                    lid,
                                    existing_override,
                                    reason,
                                )
                                .await
                            {
                                let _ = txn.rollback().await;
                                return Ok(CheckoutLinesUpdate {
                                    checkout: None,
                                    errors: ckerr(e.to_string()),
                                });
                            }
                        }
                    }
                    if let Some(items) = metadata.as_ref() {
                        if !items.is_empty() {
                            let base = row
                                .map(|r| r.metadata.clone())
                                .unwrap_or(serde_json::json!({}));
                            let merged = crate::common::merge_metadata(&base, items);
                            if let Err(e) = saleor_rustify_db::checkout_store::set_line_metadata(
                                &txn, t, lid, merged,
                            )
                            .await
                            {
                                let _ = txn.rollback().await;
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
                saleor_rustify_db::checkout_store::sync_checkout_reservations(&txn, t, ch_id).await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerrs(
                        format!("failed to sync reservations: {e}"),
                        "INVALID",
                    ),
                });
            }
            if let Err(e) =
                saleor_rustify_db::checkout_store::refresh_checkout_discounts_and_totals(&txn, t)
                    .await
            {
                let _ = txn.rollback().await;
                return Ok(CheckoutLinesUpdate {
                    checkout: None,
                    errors: ckerrs(
                        format!("failed to refresh checkout totals: {e}"),
                        "INVALID",
                    ),
                });
            }
            txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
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
                } else if let Ok(app_id) = crate::account::app_caller(ctx, db).await {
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
        let norm = validation_rules
            .as_ref()
            .and_then(|r| r.enable_fields_normalization)
            .unwrap_or(true);
        if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full_norm(
            db, t, false, &data, save_address.unwrap_or(true), norm,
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
        let norm = validation_rules
            .as_ref()
            .and_then(|r| r.enable_fields_normalization)
            .unwrap_or(true);
        if let Err(e) = saleor_rustify_db::checkout_store::set_checkout_address_full_norm(
            db, t, true, &data, save_address.unwrap_or(true), norm,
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
        // Unavailable variant check (exclude this checkout's own reservations).
        let line_rows: Vec<(Uuid, i32, i32)> = {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::checkout_checkoutline::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Id)
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::VariantId)
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Quantity)
                .filter(saleor_rustify_db::entities::checkout_checkoutline::Column::CheckoutId.eq(t))
                .into_tuple()
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        if !line_rows.is_empty() {
            let own_line_ids: Vec<Uuid> = line_rows.iter().map(|(id, _, _)| *id).collect();
            let line_items: Vec<(i32, i32)> =
                line_rows.iter().map(|(_, v, q)| (*v, *q)).collect();
            let ship_country: Option<String> = match co.shipping_address_id {
                Some(aid) => {
                    use sea_orm::{EntityTrait, QuerySelect};
                    saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                        .select_only()
                        .column(saleor_rustify_db::entities::account_address::Column::Country)
                        .into_tuple::<String>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .filter(|c| !c.is_empty())
                }
                None => None,
            };
            if let Err(e) = saleor_rustify_db::checkout_store::validate_lines_ext_for_checkout(
                db,
                co.channel_id,
                &line_items,
                true,
                ship_country.as_deref(),
                Some(&own_line_ids),
            )
            .await
            {
                if matches!(
                    e.code,
                    "UNAVAILABLE_VARIANT_IN_CHANNEL" | "PRODUCT_UNAVAILABLE_FOR_PURCHASE"
                ) {
                    return Ok(CheckoutShippingMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("lines", e.message, "UNAVAILABLE_VARIANT_IN_CHANNEL"),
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
                .map_err(|e| Error::new(e.to_string()))?;
            if let Some(method) = method {
                let zone_in_channel = {
                    use sea_orm::{ColumnTrait, QueryFilter};
                    saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
                        .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ShippingzoneId.eq(method.shipping_zone_id))
                        .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId.eq(co.channel_id))
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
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
                .map_err(|e| Error::new(e.to_string()))?;
                let addr_country = if let Some(aid) = co.shipping_address_id {
                    saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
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
                if let Err(e) =
                    saleor_rustify_db::checkout_store::set_shipping_method_opt(db, t, None).await
                {
                    Err(e)
                } else if let Err(e) =
                    saleor_rustify_db::checkout_store::set_shipping_method_name_opt(db, t, None)
                        .await
                {
                    Err(e)
                } else if let Err(e) =
                    saleor_rustify_db::checkout_store::set_collection_point_opt(db, t, None).await
                {
                    Err(e)
                } else {
                    saleor_rustify_db::checkout_store::set_assigned_delivery_opt(db, t, None).await
                }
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
        // Validate checkout lines have channel listings (excluding this checkout's own reservations).
        let line_rows: Vec<(Uuid, i32, i32)> = {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::checkout_checkoutline::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Id)
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::VariantId)
                .column(saleor_rustify_db::entities::checkout_checkoutline::Column::Quantity)
                .filter(saleor_rustify_db::entities::checkout_checkoutline::Column::CheckoutId.eq(t))
                .into_tuple()
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        if !line_rows.is_empty() {
            let own_line_ids: Vec<Uuid> = line_rows.iter().map(|(id, _, _)| *id).collect();
            let line_items: Vec<(i32, i32)> =
                line_rows.iter().map(|(_, v, q)| (*v, *q)).collect();
            let ship_country: Option<String> = match co.shipping_address_id {
                Some(aid) => {
                    use sea_orm::{EntityTrait, QuerySelect};
                    saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                        .select_only()
                        .column(saleor_rustify_db::entities::account_address::Column::Country)
                        .into_tuple::<String>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .filter(|c| !c.is_empty())
                }
                None => None,
            };
            if let Err(e) = saleor_rustify_db::checkout_store::validate_lines_ext_for_checkout(
                db,
                co.channel_id,
                &line_items,
                true,
                ship_country.as_deref(),
                Some(&own_line_ids),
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
                    .map_err(|e| Error::new(e.to_string()))?;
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
                    .map_err(|e| Error::new(e.to_string()))?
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
                    saleor_rustify_db::checkout_store::set_shipping_address_id_opt(db, t, None)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                }
            } else if decoded_type.as_deref() == Some("Warehouse") {
                let Some(wid) = crate::common::parse_uuid_gid(&dm.0) else {
                    return Ok(CheckoutDeliveryMethodUpdate {
                        checkout: None,
                        errors: ckerr_at("deliveryMethodId", "Invalid warehouse ID.".into(), "INVALID"),
                    });
                };
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
                let wh = saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(wid)
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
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
                let linked_to_channel =
                    saleor_rustify_db::entities::warehouse_channelwarehouse::Entity::find()
                        .filter(
                            saleor_rustify_db::entities::warehouse_channelwarehouse::Column::WarehouseId
                                .eq(wid),
                        )
                        .filter(
                            saleor_rustify_db::entities::warehouse_channelwarehouse::Column::ChannelId
                                .eq(co.channel_id),
                        )
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .is_some();
                if wh.click_and_collect_option.eq_ignore_ascii_case("disabled")
                    || !linked_to_channel
                {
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
                    if let Some(wa) =
                        saleor_rustify_db::entities::account_address::Entity::find_by_id(
                            wh.address_id,
                        )
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                    {
                        Some(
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
                            .map_err(|e| Error::new(e.to_string()))?
                            .id,
                        )
                    } else {
                        None
                    }
                };
                if let Some(aid) = cloned_addr_id {
                    saleor_rustify_db::checkout_store::set_shipping_address_id_opt(
                        db,
                        t,
                        Some(aid),
                    )
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                }
                saleor_rustify_db::checkout_store::set_shipping_method_opt(db, t, None)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                saleor_rustify_db::checkout_store::set_shipping_method_name_opt(db, t, None)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                saleor_rustify_db::checkout_store::set_assigned_delivery_opt(db, t, None)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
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
            saleor_rustify_db::checkout_store::set_shipping_method_opt(db, t, None)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            saleor_rustify_db::checkout_store::set_shipping_method_name_opt(db, t, None)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            saleor_rustify_db::checkout_store::set_collection_point_opt(db, t, None)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            saleor_rustify_db::checkout_store::set_assigned_delivery_opt(db, t, None)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if prev_was_cc {
                saleor_rustify_db::checkout_store::set_shipping_address_id_opt(db, t, None)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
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
                .map_err(|e| Error::new(e.to_string()))?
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
            // Check whether the code is an actual gift card before reporting
            // `GIFT_CARD_NOT_APPLICABLE`; unknown/deleted promo codes must
            // always report `INVALID` / `NOT_FOUND` (Saleor parity).
            let gift_card_exists = {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
                saleor_rustify_db::entities::giftcard_giftcard::Entity::find()
                    .filter(saleor_rustify_db::entities::giftcard_giftcard::Column::Code.eq(clean_code))
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some()
            };
            if !gift_card_exists {
                return Ok(CheckoutAddPromoCode {
                    checkout: None,
                    errors: ckerr_invalid_promo_not_found(),
                });
            }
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
            match saleor_rustify_db::giftcards::attach_to_checkout(
                db,
                t,
                clean_code,
                &co.currency,
                co.user_id,
            )
            .await
            {
                Ok(_) => {}
                Err(saleor_rustify_db::DbError::GiftCardNotApplicable(_))
                | Err(saleor_rustify_db::DbError::GiftCardNotFound(_)) => {
                    return Ok(CheckoutAddPromoCode {
                        checkout: None,
                        errors: ckerr_invalid_promo_not_found(),
                    });
                }
                Err(e) => return Err(Error::new(e.to_string())),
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
        // Invalidate selected shipping method if discount dropped subtotal below
        // its minimum order price (or otherwise made it ineligible).
        if let Ok(Some((fresh_co, _))) = saleor_rustify_db::checkout_store::load_checkout(db, t).await {
            if let Some(sel_mid) = fresh_co.shipping_method_id {
                if let Ok(elig) = eligible_shipping_methods(db, &fresh_co).await {
                    if !elig.iter().any(|(id, _, _, _, _, _)| *id == sel_mid) {
                        use sea_orm::{ConnectionTrait, Statement};
                        let _ = db
                            .execute(Statement::from_sql_and_values(
                                sea_orm::DatabaseBackend::Postgres,
                                "UPDATE checkout_checkout \
                                 SET shipping_method_id = NULL, shipping_method_name = NULL, \
                                     assigned_delivery_id = NULL, \
                                     shipping_price_net_amount = 0, shipping_price_gross_amount = 0, \
                                     base_shipping_price_amount = 0, \
                                     last_change = NOW() \
                                 WHERE token = $1::uuid",
                                [t.into()],
                            ))
                            .await;
                        let _ = saleor_rustify_db::checkout_store::refresh_totals(db, t).await;
                    }
                }
            }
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

/// Resolve shipping methods eligible for this checkout (zone country,
/// postal code exclusions, price/weight bounds, channel listing).
async fn eligible_shipping_methods(
    db: &sea_orm::DatabaseConnection,
    co: &saleor_rustify_db::entities::checkout_checkout::Model,
) -> std::result::Result<
    Vec<(i32, String, rust_decimal::Decimal, String, Option<rust_decimal::Decimal>, Option<i32>)>,
    sea_orm::DbErr,
> {
    let Some(ship_aid) = co.shipping_address_id else {
        return Ok(vec![]);
    };
    use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect, Statement};
    let addr_opt: Option<(String, String)> =
        saleor_rustify_db::entities::account_address::Entity::find_by_id(ship_aid)
            .select_only()
            .column(saleor_rustify_db::entities::account_address::Column::Country)
            .column(saleor_rustify_db::entities::account_address::Column::PostalCode)
            .into_tuple::<(String, String)>()
            .one(db)
            .await?;
    let Some((country, postal)) = addr_opt else {
        return Ok(vec![]);
    };
    if country.trim().is_empty() {
        return Ok(vec![]);
    }
    let subtotal = co.subtotal_gross_amount;
    let total_weight: f64 = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT COALESCE(SUM(cl.quantity * COALESCE(v.weight, p.weight, 0)), 0)::float8 AS w \
             FROM checkout_checkoutline cl \
             JOIN product_productvariant v ON v.id = cl.variant_id \
             JOIN product_product p ON p.id = v.product_id \
             WHERE cl.checkout_id = $1::uuid",
            [co.token.into()],
        ))
        .await?
        .and_then(|r| r.try_get::<f64>("", "w").ok())
        .unwrap_or(0.0);
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT sm.id, sm.name, sm.type, \
                    sm.minimum_order_weight::float8 AS min_w, \
                    sm.maximum_order_weight::float8 AS max_w, \
                    sm.minimum_delivery_days, \
                    smcl.price_amount, smcl.currency, \
                    smcl.minimum_order_price_amount, smcl.maximum_order_price_amount, \
                    sz.countries \
             FROM shipping_shippingmethod sm \
             JOIN shipping_shippingmethodchannellisting smcl \
               ON smcl.shipping_method_id = sm.id AND smcl.channel_id = $1::int \
             JOIN shipping_shippingzone sz ON sz.id = sm.shipping_zone_id \
             JOIN shipping_shippingzone_channels szc \
               ON szc.shippingzone_id = sz.id AND szc.channel_id = $1::int \
             ORDER BY sm.id ASC",
            [co.channel_id.into()],
        ))
        .await?;
    let mut out = vec![];
    let postal_norm = postal.trim().to_ascii_uppercase();
    for r in rows {
        let Ok(mid) = r.try_get::<i32>("", "id") else { continue };
        let countries = r.try_get::<String>("", "countries").unwrap_or_default();
        let covers = countries
            .trim_matches(|c| c == '{' || c == '}' || c == '"')
            .split(',')
            .any(|c| c.trim().trim_matches('"').eq_ignore_ascii_case(country.trim()));
        if !covers {
            continue;
        }
        let mtype = r.try_get::<String>("", "type").unwrap_or_default();
        let min_p = r.try_get::<Option<rust_decimal::Decimal>>("", "minimum_order_price_amount").ok().flatten();
        let max_p = r.try_get::<Option<rust_decimal::Decimal>>("", "maximum_order_price_amount").ok().flatten();
        let min_w = r.try_get::<Option<f64>>("", "min_w").ok().flatten();
        let max_w = r.try_get::<Option<f64>>("", "max_w").ok().flatten();
        if mtype.eq_ignore_ascii_case("price") {
            if let Some(mp) = min_p {
                if subtotal < mp {
                    continue;
                }
            }
            if let Some(xp) = max_p {
                if subtotal > xp {
                    continue;
                }
            }
        } else if mtype.eq_ignore_ascii_case("weight") {
            if let Some(mw) = min_w {
                if total_weight < mw {
                    continue;
                }
            }
            if let Some(xw) = max_w {
                if total_weight > xw {
                    continue;
                }
            }
        }
        if !postal_norm.is_empty() {
            let rules = saleor_rustify_db::entities::shipping_shippingmethodpostalcoderule::Entity::find()
                .filter(saleor_rustify_db::entities::shipping_shippingmethodpostalcoderule::Column::ShippingMethodId.eq(mid))
                .all(db)
                .await
                .unwrap_or_default();
            if !rules.is_empty() {
                let matches_rule = |rule: &saleor_rustify_db::entities::shipping_shippingmethodpostalcoderule::Model| {
                    let s = rule.start.trim().to_ascii_uppercase();
                    if let Some(ref e) = rule.end.as_ref().filter(|x| !x.trim().is_empty()) {
                        let en = e.trim().to_ascii_uppercase();
                        postal_norm >= s && postal_norm <= en
                    } else {
                        postal_norm == s
                    }
                };
                let has_exclude = rules.iter().any(|ru| ru.inclusion_type.eq_ignore_ascii_case("exclude") && matches_rule(ru));
                let has_include_rules = rules.iter().any(|ru| ru.inclusion_type.eq_ignore_ascii_case("include"));
                let matched_include = rules.iter().any(|ru| ru.inclusion_type.eq_ignore_ascii_case("include") && matches_rule(ru));
                if has_exclude || (has_include_rules && !matched_include) {
                    continue;
                }
            }
        }
        let name = r.try_get::<String>("", "name").unwrap_or_default();
        let price = r.try_get::<rust_decimal::Decimal>("", "price_amount").unwrap_or(rust_decimal::Decimal::ZERO);
        let currency = r.try_get::<String>("", "currency").unwrap_or_else(|_| co.currency.clone());
        let min_days = r.try_get::<Option<i32>>("", "minimum_delivery_days").ok().flatten();
        out.push((mid, name, price, currency, min_p, min_days));
    }
    Ok(out)
}
