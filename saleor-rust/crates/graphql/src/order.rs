//! Order + fulfillment + granted-refund GraphQL.
//! Wires `order_store` / `cancel` / `fulfillment` / `granted_refunds` —
//! same transactions gRPC uses (lock order, allocation, outbox).

use async_graphql::*;
use base64::Engine as _;
use uuid::Uuid;

use crate::{common::*, context::GqlContext, gen};

#[derive(SimpleObject, Clone)]
#[graphql(name = "TaxedMoney")]
pub struct GqlTaxedMoney {
    pub gross: Money,
    pub net: Money,
    pub tax: Option<Money>,
    pub currency: Option<String>,
}

/// Saleor `Address` — full Dashboard shape (`fragment Address` selects
/// city/country{...}/phone/streets/...). Order resolvers currently leave
/// addresses `None`; Shop `companyAddress` reuses this same type so the
/// GraphQL name `Address` is registered exactly once.
/// Implements `Node` + `ObjectWithMetadata` (gen interfaces) — metadata
/// columns exist on `account_address`, filled where loaded.
#[derive(SimpleObject, Clone)]
#[graphql(name = "Address", complex)]
pub struct GqlAddress {
    pub id: ID,
    pub city: String,
    #[graphql(name = "cityArea")]
    pub city_area: String,
    #[graphql(name = "companyName")]
    pub company_name: String,
    pub country: GqlCountryDisplay,
    #[graphql(name = "countryArea")]
    pub country_area: String,
    #[graphql(name = "firstName")]
    pub first_name: String,
    #[graphql(name = "lastName")]
    pub last_name: String,
    pub phone: Option<String>,
    #[graphql(name = "postalCode")]
    pub postal_code: String,
    #[graphql(name = "streetAddress1")]
    pub street_address_1: String,
    #[graphql(name = "streetAddress2")]
    pub street_address_2: String,
    pub metadata: Vec<crate::common::MetadataItem>,
    #[graphql(skip)]
    pub private_metadata: Vec<crate::common::MetadataItem>,
    #[graphql(name = "isDefaultShippingAddress")]
    pub is_default_shipping_address: Option<bool>,
    #[graphql(name = "isDefaultBillingAddress")]
    pub is_default_billing_address: Option<bool>,
}

#[ComplexObject]
impl GqlAddress {
    pub async fn gen_iface_id(&self) -> Option<ID> {
        Some(self.id.clone())
    }
    #[graphql(name = "metafield")]
    pub async fn metafield(&self, #[graphql(name = "key")] key: String) -> Option<String> {
        crate::common::meta_get(&self.metadata, &key)
    }

    #[graphql(name = "metafields")]
    pub async fn metafields(
        &self,
        #[graphql(name = "keys")] keys: Option<Vec<String>>,
    ) -> Option<crate::common::GqlMetadata> {
        crate::common::meta_map(&self.metadata, keys)
    }

    #[graphql(name = "privateMetadata")]
    pub async fn private_metadata_gated(
        &self,
        ctx: &Context<'_>,
    ) -> Result<Vec<crate::common::MetadataItem>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(self.private_metadata.clone())
    }

    #[graphql(name = "privateMetafield")]
    pub async fn private_metafield(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "key")] key: String,
    ) -> Result<Option<String>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_get(&self.private_metadata, &key))
    }

    #[graphql(name = "privateMetafields")]
    pub async fn private_metafields(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "keys")] keys: Option<Vec<String>>,
    ) -> Result<Option<crate::common::GqlMetadata>> {
        crate::account::require_staff_or_app(ctx).await?;
        Ok(crate::common::meta_map(&self.private_metadata, keys))
    }

    pub async fn gen_iface_metadata(&self) -> Vec<crate::common::MetadataItem> {
        self.metadata.clone()
    }
}

#[derive(SimpleObject, Clone)]
pub struct GqlOrderEdge {
    pub node: gen::Order,
    pub cursor: String,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderCountableConnection")]
pub struct GqlOrderConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlOrderEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: crate::common::PageInfo,
}

#[derive(InputObject)]
pub struct FulfillLineInput {
    pub order_line_id: ID,
    pub quantity: i32,
    pub stock_id: Option<ID>,
}

#[derive(InputObject)]
pub struct ReturnLineInput {
    pub order_line_id: ID,
    pub quantity: i32,
    pub stock_id: Option<ID>,
}

fn to_gql_money(amount: rust_decimal::Decimal, currency: String) -> Money {
    Money {
        amount: amount.to_string().parse::<f64>().unwrap_or(0.0),
        currency,
        fraction_digits: None,
    }
}

/// Strip SeaORM/DbError wrapper prefixes so GraphQL error messages match Saleor.
fn clean_db_err_msg(msg: String) -> String {
    msg.trim_start_matches("database error: ")
        .trim_start_matches("Custom Error: ")
        .trim_start_matches("draft order error: ")
        .trim_start_matches("order error: ")
        .to_string()
}

/// Look up `(order_id, channel_id)` for a fulfillment PK.
async fn fulfillment_order_channel(
    db: &sea_orm::DatabaseConnection,
    fid: i32,
) -> std::result::Result<Option<(Uuid, i32)>, Error> {
    use sea_orm::{EntityTrait, QuerySelect};
    let Some(oid) = saleor_rustify_db::entities::order_fulfillment::Entity::find_by_id(fid)
        .select_only()
        .column(saleor_rustify_db::entities::order_fulfillment::Column::OrderId)
        .into_tuple::<Uuid>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
    else {
        return Ok(None);
    };
    let ch_id = order_channel_id(db, oid).await;
    Ok(ch_id.map(|c| (oid, c)))
}

async fn order_has_gift_card_lines(
    db: &sea_orm::DatabaseConnection,
    oid: Uuid,
) -> std::result::Result<bool, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let found = saleor_rustify_db::entities::order_orderline::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::order_orderline::Column::Id)
        .filter(saleor_rustify_db::entities::order_orderline::Column::OrderId.eq(oid))
        .filter(saleor_rustify_db::entities::order_orderline::Column::IsGiftCard.eq(true))
        .into_tuple::<Uuid>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    Ok(found.is_some())
}

async fn order_charged_amount(
    db: &sea_orm::DatabaseConnection,
    oid: Uuid,
) -> std::result::Result<Option<rust_decimal::Decimal>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
    let txns: Vec<rust_decimal::Decimal> =
        saleor_rustify_db::entities::payment_transactionitem::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::payment_transactionitem::Column::ChargedValue)
            .filter(saleor_rustify_db::entities::payment_transactionitem::Column::OrderId.eq(oid))
            .into_tuple::<rust_decimal::Decimal>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
    let txn_sum: rust_decimal::Decimal = txns.iter().copied().sum();
    if txn_sum > rust_decimal::Decimal::ZERO {
        return Ok(Some(txn_sum));
    }
    let pays: Vec<(rust_decimal::Decimal, String)> =
        saleor_rustify_db::entities::payment_payment::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::payment_payment::Column::CapturedAmount)
            .column(saleor_rustify_db::entities::payment_payment::Column::ChargeStatus)
            .filter(saleor_rustify_db::entities::payment_payment::Column::OrderId.eq(Some(oid)))
            .filter(saleor_rustify_db::entities::payment_payment::Column::IsActive.eq(true))
            .order_by_asc(saleor_rustify_db::entities::payment_payment::Column::Id)
            .into_tuple::<(rust_decimal::Decimal, String)>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
    let pay_sum: rust_decimal::Decimal = pays
        .into_iter()
        .filter(|(cap, status)| {
            *cap > rust_decimal::Decimal::ZERO
                && matches!(status.as_str(), "fully-charged" | "partially-charged")
        })
        .map(|(cap, _)| cap)
        .sum();
    if pay_sum > rust_decimal::Decimal::ZERO {
        return Ok(Some(pay_sum));
    }
    Ok(None)
}

#[inline]
fn opt_uid(uid: i32) -> Option<i32> {
    if uid > 0 {
        Some(uid)
    } else {
        None
    }
}

/// Resolve the caller as `(user_id, app_id, is_user)` without failing when
/// an app token is used instead of a user JWT.
async fn requester_actor(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> (Option<i32>, Option<i32>, bool) {
    if let Ok((uid, _)) = crate::account::requester(ctx, db).await {
        if uid > 0 {
            return (Some(uid), None, true);
        }
    }
    if let Ok(aid) = crate::account::app_caller(ctx, db).await {
        if aid > 0 {
            return (None, Some(aid), false);
        }
    }
    (None, None, false)
}

async fn can_view_granted_refund_user(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> (Option<i32>, bool) {
    if let Ok((uid, _)) = crate::account::requester(ctx, db).await {
        if uid > 0 {
            let is_su = {
                use sea_orm::EntityTrait;
                saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                    .one(db)
                    .await
                    .ok()
                    .flatten()
                    .map(|u| u.is_superuser)
                    .unwrap_or(false)
            };
            let can_all = is_su
                || saleor_rustify_db::auth::has_permission(db, uid, "manage_users")
                    .await
                    .unwrap_or(false)
                || saleor_rustify_db::auth::has_permission(db, uid, "manage_staff")
                    .await
                    .unwrap_or(false);
            return (Some(uid), can_all);
        }
    }
    if let Ok(aid) = crate::account::app_caller(ctx, db).await {
        let perms = saleor_rustify_db::apps::app_permissions(db, aid)
            .await
            .unwrap_or_default();
        let can_all = perms
            .iter()
            .any(|p| p == "manage_users" || p == "manage_staff");
        return (None, can_all);
    }
    (None, false)
}

/// Decode a `TransactionItem` global ID supporting both UUID tokens (Saleor
/// 3.20+) and integer PKs (`use_old_id`).
async fn resolve_transaction_item_gid(
    db: &sea_orm::DatabaseConnection,
    gid_str: &str,
) -> std::result::Result<
    saleor_rustify_db::entities::payment_transactionitem::Model,
    (String, &'static str),
> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let (typ, pk) = crate::common::split_gid(gid_str)
        .ok_or_else(|| (format!("Invalid ID: {gid_str}."), "GRAPHQL_ERROR"))?;
    if typ != "TransactionItem" {
        return Err((
            format!("Invalid ID: {gid_str}. Expected: TransactionItem, received: {typ}."),
            "GRAPHQL_ERROR",
        ));
    }
    if let Ok(tok) = pk.parse::<Uuid>() {
        let row = saleor_rustify_db::entities::payment_transactionitem::Entity::find()
            .filter(saleor_rustify_db::entities::payment_transactionitem::Column::Token.eq(tok))
            .one(db)
            .await
            .map_err(|e| (e.to_string(), "INVALID"))?;
        return row.ok_or_else(|| (format!("Couldn't resolve to a node: {gid_str}"), "NOT_FOUND"));
    }
    if let Ok(int_id) = pk.parse::<i32>() {
        if int_id > 0 {
            let row = saleor_rustify_db::entities::payment_transactionitem::Entity::find_by_id(
                int_id,
            )
            .one(db)
            .await
            .map_err(|e| (e.to_string(), "INVALID"))?;
            return row
                .ok_or_else(|| (format!("Couldn't resolve to a node: {gid_str}"), "NOT_FOUND"));
        }
    }
    Err((format!("Invalid ID: {gid_str}."), "GRAPHQL_ERROR"))
}

/// Read `site_sitesettings.refund_reason_reference_type_id` (first row).
async fn refund_reason_reference_type_pk(
    db: &sea_orm::DatabaseConnection,
) -> std::result::Result<Option<i32>, String> {
    use sea_orm::{EntityTrait, QueryOrder, QuerySelect};
    let row = saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
        .select_only()
        .column(saleor_rustify_db::entities::site_sitesettings::Column::RefundReasonReferenceTypeId)
        .into_tuple::<Option<i32>>()
        .one(db)
        .await
        .map_err(|e| e.to_string())?;
    Ok(row.flatten())
}

/// Resolve and validate a `reasonReference` Page global ID against the
/// configured `refund_reason_reference_type_id`.
async fn resolve_reason_reference_page_id(
    db: &sea_orm::DatabaseConnection,
    gid_str: &str,
    expected_page_type_id: i32,
) -> std::result::Result<i32, (String, &'static str)> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let (typ, pk) = crate::common::split_gid(gid_str)
        .ok_or_else(|| (format!("Invalid ID: {gid_str}."), "GRAPHQL_ERROR"))?;
    if typ != "Page" {
        return Err((
            format!("Invalid ID: {gid_str}. Expected: Page, received: {typ}."),
            "GRAPHQL_ERROR",
        ));
    }
    let page_id = pk
        .parse::<i32>()
        .ok()
        .filter(|i| *i > 0)
        .ok_or_else(|| (format!("Invalid ID: {gid_str}."), "GRAPHQL_ERROR"))?;
    let found = saleor_rustify_db::entities::page_page::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::page_page::Column::Id)
        .filter(saleor_rustify_db::entities::page_page::Column::Id.eq(page_id))
        .filter(saleor_rustify_db::entities::page_page::Column::PageTypeId.eq(expected_page_type_id))
        .into_tuple::<i32>()
        .one(db)
        .await
        .map_err(|e| (e.to_string(), "INVALID"))?;
    found.ok_or_else(|| {
        ("Invalid reason reference.".to_string(), "INVALID")
    })
}

fn mini_page_from(p: &saleor_rustify_db::entities::page_page::Model) -> gen::Page {
    gen::Page {
        id: Some(ID(crate::common::gid("Page", p.id))),
        private_metadata: vec![],
        metadata: vec![],
        seo_title: p.seo_title.clone(),
        seo_description: p.seo_description.clone(),
        title: Some(p.title.clone()),
        content: p
            .content
            .as_ref()
            .map(|j| gen::GenJSONString(j.to_string())),
        published_at: p.published_at.map(|d| d.with_timezone(&chrono::Utc)),
        is_published: Some(p.is_published),
        slug: Some(p.slug.clone()),
        page_type: None,
        attributes: vec![],
    }
}

async fn order_has_manage_orders(ctx: &Context<'_>, db: &sea_orm::DatabaseConnection) -> bool {
    let _ = db;
    authorize(ctx, crate::context::MANAGE_ORDERS).await.is_ok()
}

async fn apply_order_field_privacy(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    order: &mut gen::Order,
    strip_events_if_unauth: bool,
) -> Result<()> {
    let has_manage_orders = order_has_manage_orders(ctx, db).await;
    if strip_events_if_unauth && !has_manage_orders {
        order.events = vec![];
    }
    if !has_manage_orders {
        for line in &mut order.lines {
            if let Some(ref mut v) = line.variant {
                v.stocks.clear();
            }
        }
    }
    if !order.granted_refunds.is_empty() {
        let Some(oid_str) = order.id.as_ref().map(|i| i.0.as_str()) else {
            return Ok(());
        };
        let oid = parse_id(oid_str);
        if oid.is_nil() {
            return Ok(());
        }
        let currency = order
            .total
            .as_ref()
            .and_then(|t| t.currency.clone())
            .or_else(|| {
                order
                    .granted_refunds
                    .first()
                    .and_then(|gr| gr.amount.as_ref().map(|m| m.currency.clone()))
            })
            .unwrap_or_default();
        let (rv_uid, rv_all) = can_view_granted_refund_user(ctx, db).await;
        order.granted_refunds =
            order_granted_refunds_res(db, oid, &currency, rv_uid, rv_all).await?;
    }
    Ok(())
}

fn parse_id(s: &str) -> Uuid {
    if let Ok(b) = base64::engine::general_purpose::STANDARD.decode(s) {
        if let Ok(t) = String::from_utf8(b) {
            if let Some((_, id)) = t.split_once(':') {
                if let Ok(u) = id.parse::<Uuid>() {
                    return u;
                }
            }
        }
    }
    s.parse::<Uuid>().unwrap_or(Uuid::nil())
}

/// Shared order assembly: real rows where we have them (id/number/status/
/// totals/lines/channel/variant+product/totals), `None`/`[]` elsewhere.
/// One order line with its real variant + product (dashboard lines datagrid
/// reads `variant.product.id` unconditionally — null product crashes it).
pub(crate) async fn to_gen_order_line(
    db: &sea_orm::DatabaseConnection,
    l: &saleor_rustify_db::entities::order_orderline::Model,
) -> gen::OrderLine {
    use sea_orm::EntityTrait;
    let mut variant_name = None;
    let mut variant_sku = None;
    let mut product_stub = None;
    if let Some(vid) = l.variant_id {
        if let Ok(Some(v)) =
            saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                .one(db)
                .await
        {
            variant_name = Some(v.name.clone());
            variant_sku = v.sku.clone();
            // Slim select: product_product.search_vector is tsvector and
            // crashes full-model decode (same class as channel INTERVAL).
            use sea_orm::{ColumnTrait, QueryFilter, QuerySelect};
            type PP = saleor_rustify_db::entities::product_product::Entity;
            use saleor_rustify_db::entities::product_product::Column as PPCol;
            let prow: Option<(i32, String, String, Option<String>, Option<String>)> = PP::find()
                .select_only()
                .column(PPCol::Id)
                .column(PPCol::Name)
                .column(PPCol::Slug)
                .column(PPCol::SeoTitle)
                .column(PPCol::SeoDescription)
                .filter(PPCol::Id.eq(v.product_id))
                .into_tuple()
                .one(db)
                .await
                .unwrap_or(None);
            if let Some((pid, pname, pslug, pseo_t, pseo_d)) = prow {
                product_stub = Some(Box::new(gen::Product {
                    id: Some(ID(crate::common::gid("Product", pid))),
                    available_for_purchase_at: None,
                    private_metadata: vec![],
                    metadata: vec![],
                    seo_title: pseo_t,
                    seo_description: pseo_d,
                    name: Some(pname.clone()),
                    description: None,
                    product_type: None,
                    slug: Some(pslug),
                    category: None,
                    created: None,
                    updated_at: None,
                    weight: None,
                    default_variant: None,
                    rating: None,
                    variants: None,
                    external_reference: None,
                    channel_listings: vec![],
                    media: vec![],
                    collections: vec![],
                    attributes: vec![],
                    tax_class: None,
                    is_available: None,
                    is_available_for_purchase: None,
                }));
            }
        }
    }
    let line_discounts: Vec<gen::OrderLineDiscount> = {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        saleor_rustify_db::entities::discount_orderlinediscount::Entity::find()
            .filter(saleor_rustify_db::entities::discount_orderlinediscount::Column::LineId.eq(l.id))
            .order_by_asc(saleor_rustify_db::entities::discount_orderlinediscount::Column::CreatedAt)
            .all(db)
            .await
            .unwrap_or_default()
            .into_iter()
            .map(|d| {
                let unit_amt = if l.quantity > 0 {
                    d.amount_value / rust_decimal::Decimal::from(l.quantity)
                } else {
                    rust_decimal::Decimal::ZERO
                };
                gen::OrderLineDiscount {
                    id: Some(ID(crate::common::gid("OrderLineDiscount", d.id))),
                    r#type: Some(d.r#type.to_uppercase()),
                    name: d.name,
                    translated_name: d.translated_name,
                    value_type: Some(d.value_type.to_uppercase()),
                    value: Some(gen::GenPositiveDecimal(d.value.to_string())),
                    reason: d.reason,
                    total: Some(to_gql_money(d.amount_value, d.currency.clone())),
                    unit: Some(to_gql_money(unit_amt, d.currency)),
                }
            })
            .collect()
    };
    let variant_stocks: Vec<gen::Stock> = match l.variant_id {
        Some(vid) => {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
            let srows = saleor_rustify_db::entities::warehouse_stock::Entity::find()
                .filter(saleor_rustify_db::entities::warehouse_stock::Column::ProductVariantId.eq(vid))
                .order_by_asc(saleor_rustify_db::entities::warehouse_stock::Column::Id)
                .all(db)
                .await
                .unwrap_or_default();
            let mut out = Vec::with_capacity(srows.len());
            for s in srows {
                let wh = saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(
                    s.warehouse_id,
                )
                .one(db)
                .await
                .ok()
                .flatten()
                .map(|w| gen::Warehouse {
                    id: Some(ID(crate::common::gid("Warehouse", w.id))),
                    private_metadata: vec![],
                    metadata: vec![],
                    name: Some(w.name),
                    slug: Some(w.slug),
                    email: Some(w.email),
                    is_private: Some(w.is_private),
                    address: None,
                    click_and_collect_option: Some(w.click_and_collect_option.to_uppercase()),
                    company_name: None,
                    external_reference: w.external_reference,
                });
                out.push(gen::Stock {
                    id: Some(ID(crate::common::gid("Stock", s.id))),
                    warehouse: wh,
                    quantity: Some(s.quantity),
                    quantity_allocated: Some(s.quantity_allocated),
                    quantity_reserved: None,
                    product_variant: None,
                });
            }
            out
        }
        None => vec![],
    };
    gen::OrderLine {
        id: Some(ID(crate::common::gid("OrderLine", l.id))),
        private_metadata: crate::common::json_to_metadata_items(&l.private_metadata),
        metadata: crate::common::json_to_metadata_items(&l.metadata),
        product_name: product_stub.as_ref().and_then(|p| p.name.clone()),
        variant_name: variant_name.clone(),
        product_sku: variant_sku.clone(),
        is_shipping_required: Some(l.is_shipping_required),
        quantity: Some(l.quantity),
        quantity_fulfilled: Some(l.quantity_fulfilled),
        tax_rate: l.tax_rate.map(|r| r.to_string().parse::<f64>().unwrap_or(0.0)),
        unit_price: Some(to_taxed2(
            l.unit_price_net_amount,
            l.unit_price_gross_amount,
            l.currency.clone(),
        )),
        undiscounted_unit_price: Some(to_taxed2(
            l.undiscounted_unit_price_net_amount,
            l.undiscounted_unit_price_gross_amount,
            l.currency.clone(),
        )),
        unit_discount: Some(to_gql_money(l.unit_discount_amount, l.currency.clone())),
        unit_discount_reason: l.unit_discount_reason.clone(),
        unit_discount_value: Some(gen::GenPositiveDecimal(l.unit_discount_value.to_string())),
        unit_discount_type: l.unit_discount_type.as_deref().map(|s| s.to_uppercase()),
        total_price: Some(to_taxed2(
            l.total_price_net_amount,
            l.total_price_gross_amount,
            l.currency.clone(),
        )),
        undiscounted_total_price: Some(to_taxed2(
            l.undiscounted_total_price_net_amount,
            l.undiscounted_total_price_gross_amount,
            l.currency.clone(),
        )),
        is_price_overridden: None,
        price_override_reason: l.price_override_reason.clone(),
        variant: l.variant_id.map(|vid| gen::ProductVariant {
            id: Some(ID(crate::common::gid("ProductVariant", vid))),
            private_metadata: vec![],
            metadata: vec![],
            name: variant_name.clone(),
            sku: variant_sku,
            product: product_stub.clone(),
            track_inventory: None,
            quantity_limit_per_customer: None,
            weight: None,
            channel_listings: vec![],
            media: vec![],
            stocks: variant_stocks,
            quantity_available: None,
            updated_at: None,
        }),
        allocations: vec![],
        quantity_to_fulfill: None,
        tax_class: None,
        voucher_code: None,
        is_gift: Some(l.is_gift),
        discounts: line_discounts,
        product_variant_id: l.variant_id.map(|vid| crate::common::gid("ProductVariant", vid)),
        tax_class_name: None,
        tax_class_metadata: vec![],
        tax_class_private_metadata: vec![],
        translated_variant_name: variant_name.clone(),
        translated_product_name: product_stub.as_ref().and_then(|p| p.name.clone()),
    }
}

/// Fulfillment assembly for the order details page + refund/return payloads.
/// Statuses map to Django's uppercase enum; reason references resolve via
/// pages (absent → None, dashboard-tolerated).
pub(crate) async fn to_gen_fulfillment(
    db: &sea_orm::DatabaseConnection,
    f: &saleor_rustify_db::entities::order_fulfillment::Model,
    currency: &str,
) -> gen::Fulfillment {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
    let flines = saleor_rustify_db::entities::order_fulfillmentline::Entity::find()
        .filter(saleor_rustify_db::entities::order_fulfillmentline::Column::FulfillmentId.eq(f.id))
        .order_by_asc(saleor_rustify_db::entities::order_fulfillmentline::Column::Id)
        .all(db)
        .await
        .unwrap_or_default();
    let mut first_stock_id: Option<i32> = None;
    let mut lines = Vec::with_capacity(flines.len());
    for fl in flines {
        if first_stock_id.is_none() {
            first_stock_id = fl.stock_id;
        }
        let ol = saleor_rustify_db::entities::order_orderline::Entity::find_by_id(fl.order_line_id)
            .one(db)
            .await
            .unwrap_or(None);
        lines.push(gen::FulfillmentLine {
            id: Some(ID(crate::common::gid("FulfillmentLine", fl.id))),
            quantity: Some(fl.quantity),
            order_line: match ol {
                Some(ref l) => Some(to_gen_order_line(db, l).await),
                None => None,
            },
            reason: if fl.reason.is_empty() {
                None
            } else {
                Some(fl.reason.clone())
            },
            reason_reference: None,
        });
    }
    let warehouse: Option<gen::Warehouse> = match first_stock_id {
        Some(sid) => {
            use sea_orm::QuerySelect;
            let wid: Option<Uuid> =
                saleor_rustify_db::entities::warehouse_stock::Entity::find_by_id(sid)
                    .select_only()
                    .column(saleor_rustify_db::entities::warehouse_stock::Column::WarehouseId)
                    .into_tuple::<Uuid>()
                    .one(db)
                    .await
                    .ok()
                    .flatten();
            match wid {
                Some(wid) => saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(wid)
                    .one(db)
                    .await
                    .ok()
                    .flatten()
                    .map(|w| gen::Warehouse {
                        id: Some(ID(crate::common::gid("Warehouse", w.id))),
                        private_metadata: vec![],
                        metadata: vec![],
                        name: Some(w.name),
                        slug: Some(w.slug),
                        email: Some(w.email),
                        is_private: Some(w.is_private),
                        address: None,
                        click_and_collect_option: Some(w.click_and_collect_option.to_uppercase()),
                        company_name: None,
                        external_reference: w.external_reference,
                    }),
                None => None,
            }
        }
        None => None,
    };
    gen::Fulfillment {
        id: Some(ID(crate::common::gid("Fulfillment", f.id))),
        private_metadata: crate::common::json_to_metadata_items(&f.private_metadata),
        metadata: crate::common::json_to_metadata_items(&f.metadata),
        fulfillment_order: Some(f.fulfillment_order),
        status: Some(f.status.to_uppercase()),
        tracking_number: Some(f.tracking_number.clone()),
        created: Some(f.created_at.into()),
        lines,
        warehouse,
        shipping_refunded_amount: f
            .shipping_refund_amount
            .map(|a| to_gql_money(a, currency.to_string())),
        total_refunded_amount: f
            .total_refund_amount
            .map(|a| to_gql_money(a, currency.to_string())),
        reason: if f.reason.is_empty() {
            None
        } else {
            Some(f.reason.clone())
        },
        reason_reference: None,
    }
}

pub(crate) async fn to_gen_order(
    db: &sea_orm::DatabaseConnection,
    h: &saleor_rustify_db::order_store::OrderHeader,
    ls: Vec<saleor_rustify_db::entities::order_orderline::Model>,
) -> gen::Order {
    // Order-level undiscounted total = sum of line undiscounted totals
    // (OrderHeader doesn't carry it; same arithmetic Django's data holds).
    let und_net: rust_decimal::Decimal = ls
        .iter()
        .map(|l| l.undiscounted_total_price_net_amount)
        .sum();
    let und_gross: rust_decimal::Decimal = ls
        .iter()
        .map(|l| l.undiscounted_total_price_gross_amount)
        .sum();
    // subtotal = sum of line totals (what the dashboard price summary reads).
    let sub_net: rust_decimal::Decimal = ls.iter().map(|l| l.total_price_net_amount).sum();
    let sub_gross: rust_decimal::Decimal = ls.iter().map(|l| l.total_price_gross_amount).sum();
    let mut lines = Vec::with_capacity(ls.len());
    for l in ls {
        lines.push(to_gen_order_line(db, &l).await);
    }
    // Fulfillments (dashboard order details + returns timeline read these;
    // an empty vec renders "no fulfillments" even after fulfilling).
    let mut fulfillments = vec![];
    {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        let frows = saleor_rustify_db::entities::order_fulfillment::Entity::find()
            .filter(saleor_rustify_db::entities::order_fulfillment::Column::OrderId.eq(h.id))
            .order_by_asc(saleor_rustify_db::entities::order_fulfillment::Column::FulfillmentOrder)
            .all(db)
            .await
            .unwrap_or_default();
        for f in &frows {
            fulfillments.push(to_gen_fulfillment(db, f, &h.currency).await);
        }
    }
    // Extra Order columns not carried on the slim `OrderHeader` struct.
    let extra_cols: Option<(
        Option<String>,
        String,
        Option<String>,
        Option<String>,
        rust_decimal::Decimal,
        rust_decimal::Decimal,
        String,
        String,
        bool,
        bool,
        Option<String>,
        chrono::DateTime<chrono::FixedOffset>,
    )> = {
        use saleor_rustify_db::entities::order_order::{Column as OCol, Entity as OEnt};
        use sea_orm::{EntityTrait, QuerySelect};
        OEnt::find_by_id(h.id)
            .select_only()
            .column(OCol::ExternalReference)
            .column(OCol::Origin)
            .column(OCol::RedirectUrl)
            .column(OCol::ShippingTaxClassName)
            .column(OCol::TotalChargedAmount)
            .column(OCol::TotalAuthorizedAmount)
            .column(OCol::TrackingClientId)
            .column(OCol::LanguageCode)
            .column(OCol::TaxExemption)
            .column(OCol::DisplayGrossPrices)
            .column(OCol::VoucherCode)
            .column(OCol::UpdatedAt)
            .into_tuple()
            .one(db)
            .await
            .ok()
            .flatten()
    };
    let (
        external_reference,
        origin,
        redirect_url,
        shipping_tax_class_name,
        total_charged_amount,
        total_authorized_amount,
        tracking_client_id,
        language_code,
        tax_exemption,
        display_gross_prices,
        voucher_code,
        updated_at,
    ) = extra_cols.unwrap_or((
        None,
        "CHECKOUT".to_string(),
        None,
        None,
        rust_decimal::Decimal::ZERO,
        rust_decimal::Decimal::ZERO,
        String::new(),
        "EN".to_string(),
        false,
        true,
        None,
        h.created_at.fixed_offset(),
    ));

    // Transactions (details page timeline; the list view doesn't select
    // this, so the per-order cost lands only where it's rendered).
    let mut transactions = vec![];
    let mut txn_charged_sum = rust_decimal::Decimal::ZERO;
    let mut txn_authorized_sum = rust_decimal::Decimal::ZERO;
    let mut txn_charge_pending_sum = rust_decimal::Decimal::ZERO;
    let mut txn_refunded_sum = rust_decimal::Decimal::ZERO;
    let mut txn_refund_pending_sum = rust_decimal::Decimal::ZERO;
    let mut txn_auth_pending_sum = rust_decimal::Decimal::ZERO;
    let mut txn_cancel_pending_sum = rust_decimal::Decimal::ZERO;
    let mut has_txns = false;
    {
        use saleor_rustify_db::entities::payment_transactionitem::Column as TCol;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let trows: Vec<(
            i32,
            rust_decimal::Decimal,
            rust_decimal::Decimal,
            rust_decimal::Decimal,
            rust_decimal::Decimal,
            rust_decimal::Decimal,
            rust_decimal::Decimal,
            rust_decimal::Decimal,
        )> = saleor_rustify_db::entities::payment_transactionitem::Entity::find()
            .select_only()
            .column(TCol::Id)
            .column(TCol::ChargedValue)
            .column(TCol::AuthorizedValue)
            .column(TCol::ChargePendingValue)
            .column(TCol::RefundedValue)
            .column(TCol::RefundPendingValue)
            .column(TCol::AuthorizePendingValue)
            .column(TCol::CancelPendingValue)
            .filter(TCol::OrderId.eq(h.id))
            .into_tuple()
            .all(db)
            .await
            .unwrap_or_default();
        if !trows.is_empty() {
            has_txns = true;
        }
        for (tid, ch, au, chp, rf, rfp, aup, cnp) in trows {
            txn_charged_sum += ch;
            txn_authorized_sum += au;
            txn_charge_pending_sum += chp;
            txn_refunded_sum += rf;
            txn_refund_pending_sum += rfp;
            txn_auth_pending_sum += aup;
            txn_cancel_pending_sum += cnp;
            if let Ok(t) = crate::payment::assemble_item(db, tid).await {
                transactions.push(t);
            }
        }
    }
    let effective_charged = if has_txns {
        txn_charged_sum
    } else {
        total_charged_amount
    };
    let balance_charged = if has_txns {
        txn_charged_sum + txn_charge_pending_sum
    } else {
        total_charged_amount
    };
    let is_paid = effective_charged >= h.total_gross_amount;
    let (payment_status, payment_status_display) = match h.charge_status.as_str() {
        "full" | "overcharged" => ("FULLY_CHARGED", "Fully charged"),
        "partial" => ("PARTIALLY_CHARGED", "Partially charged"),
        _ if is_paid && h.total_gross_amount > rust_decimal::Decimal::ZERO => {
            ("FULLY_CHARGED", "Fully charged")
        }
        _ if effective_charged > rust_decimal::Decimal::ZERO => {
            ("PARTIALLY_CHARGED", "Partially charged")
        }
        _ => ("NOT_CHARGED", "Not charged"),
    };
    let is_shipping_required = lines
        .iter()
        .any(|l| l.is_shipping_required.unwrap_or(false));
    // Addresses + channel (details + draft list read these; slim selects).
    let (billing_address, shipping_address) = {
        use sea_orm::EntityTrait;
        let mut b = None;
        let mut s = None;
        if let Some(bid) = h.billing_address_id {
            if let Ok(Some(row)) =
                saleor_rustify_db::entities::account_address::Entity::find_by_id(bid)
                    .one(db)
                    .await
            {
                b = Some(crate::account::to_gql_address(&row));
            }
        }
        if let Some(sid) = h.shipping_address_id {
            if let Ok(Some(row)) =
                saleor_rustify_db::entities::account_address::Entity::find_by_id(sid)
                    .one(db)
                    .await
            {
                s = Some(crate::account::to_gql_address(&row));
            }
        }
        (b, s)
    };
    let channel_row: Option<(String, String, String, bool, String, bool, bool)> = {
        use sea_orm::{EntityTrait, QuerySelect};
        type CH = saleor_rustify_db::entities::channel_channel::Entity;
        use saleor_rustify_db::entities::channel_channel::Column as CHC;
        CH::find_by_id(h.channel_id)
            .select_only()
            .column(CHC::Slug)
            .column(CHC::Name)
            .column(CHC::CurrencyCode)
            .column(CHC::IsActive)
            .column(CHC::OrderMarkAsPaidStrategy)
            .column(CHC::IncludeDraftOrderInVoucherUsage)
            .column(CHC::UseLegacyLineDiscountPropagationForOrder)
            .into_tuple()
            .one(db)
            .await
            .unwrap_or(None)
    };
    // Last-resort fallback for a corrupt order row (channel FK dangles):
    // the row above already resolved the real channel; this arm only
    // fires when it is missing from the database.
    let (
        channel_slug,
        channel_name,
        channel_currency,
        channel_active,
        channel_mark_as_paid_strategy,
        channel_include_draft_voucher_usage,
        channel_legacy_line_discount,
    ) = channel_row.unwrap_or_else(|| {
        (
            saleor_rustify_db::catalog::fallback_channel_slug(),
            "Default".to_string(),
            h.currency.clone(),
            true,
            "payment_flow".to_string(),
            false,
            true,
        )
    });
    let granted_refunds = order_granted_refunds_for_order(db, h.id, &h.currency).await;
    let total_granted_amount: rust_decimal::Decimal = granted_refunds
        .iter()
        .filter_map(|gr| {
            gr.amount
                .as_ref()
                .and_then(|m| rust_decimal::Decimal::from_f64_retain(m.amount))
        })
        .sum();
    // Use exact DB sum when rows exist so rounding matches Decimal precision.
    let total_granted_exact: rust_decimal::Decimal = {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        saleor_rustify_db::entities::order_ordergrantedrefund::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::order_ordergrantedrefund::Column::AmountValue)
            .filter(saleor_rustify_db::entities::order_ordergrantedrefund::Column::OrderId.eq(h.id))
            .into_tuple::<rust_decimal::Decimal>()
            .all(db)
            .await
            .map(|vals| vals.into_iter().sum())
            .unwrap_or(total_granted_amount)
    };
    let (ord_meta, ord_priv_meta): (serde_json::Value, serde_json::Value) = {
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::order_order::Entity::find_by_id(h.id)
            .select_only()
            .column(saleor_rustify_db::entities::order_order::Column::Metadata)
            .column(saleor_rustify_db::entities::order_order::Column::PrivateMetadata)
            .into_tuple::<(serde_json::Value, serde_json::Value)>()
            .one(db)
            .await
            .ok()
            .flatten()
            .unwrap_or_else(|| (serde_json::json!({}), serde_json::json!({})))
    };
    let (voucher_id, shipping_method_id, sm_meta_opt, sm_priv_meta_opt): (
        Option<i32>,
        Option<i32>,
        Option<serde_json::Value>,
        Option<serde_json::Value>,
    ) = {
        use saleor_rustify_db::entities::order_order::{Column as OCol, Entity as OEnt};
        use sea_orm::{EntityTrait, QuerySelect};
        OEnt::find_by_id(h.id)
            .select_only()
            .column(OCol::VoucherId)
            .column(OCol::ShippingMethodId)
            .column(OCol::ShippingMethodMetadata)
            .column(OCol::ShippingMethodPrivateMetadata)
            .into_tuple()
            .one(db)
            .await
            .ok()
            .flatten()
            .unwrap_or((None, None, None, None))
    };
    let voucher_obj: Option<gen::Voucher> = match voucher_id {
        Some(vid) => {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
            match saleor_rustify_db::entities::discount_voucher::Entity::find_by_id(vid)
                .one(db)
                .await
                .ok()
                .flatten()
            {
                Some(v) => {
                    let first_code: Option<String> =
                        saleor_rustify_db::entities::discount_vouchercode::Entity::find()
                            .filter(
                                saleor_rustify_db::entities::discount_vouchercode::Column::VoucherId
                                    .eq(vid),
                            )
                            .order_by_asc(
                                saleor_rustify_db::entities::discount_vouchercode::Column::CreatedAt,
                            )
                            .select_only()
                            .column(saleor_rustify_db::entities::discount_vouchercode::Column::Code)
                            .into_tuple::<String>()
                            .one(db)
                            .await
                            .ok()
                            .flatten();
                    let used_sum: i32 =
                        saleor_rustify_db::entities::discount_vouchercode::Entity::find()
                            .filter(
                                saleor_rustify_db::entities::discount_vouchercode::Column::VoucherId
                                    .eq(vid),
                            )
                            .select_only()
                            .column(saleor_rustify_db::entities::discount_vouchercode::Column::Used)
                            .into_tuple::<i32>()
                            .all(db)
                            .await
                            .unwrap_or_default()
                            .into_iter()
                            .sum();
                    Some(gen::Voucher {
                        id: Some(ID(crate::common::gid("Voucher", v.id))),
                        private_metadata: crate::common::json_to_metadata_items(&v.private_metadata),
                        metadata: crate::common::json_to_metadata_items(&v.metadata),
                        name: v.name,
                        external_reference: v.external_reference,
                        code: first_code.or_else(|| voucher_code.clone()),
                        usage_limit: v.usage_limit,
                        used: Some(used_sum),
                        start_date: Some(v.start_date.with_timezone(&chrono::Utc)),
                        end_date: v.end_date.map(|d| d.with_timezone(&chrono::Utc)),
                        apply_once_per_order: Some(v.apply_once_per_order),
                        apply_once_per_customer: Some(v.apply_once_per_customer),
                        single_use: Some(v.single_use),
                        only_for_staff: Some(v.only_for_staff),
                        min_checkout_items_quantity: v.min_checkout_items_quantity,
                        countries: vec![],
                        discount_value_type: Some(v.discount_value_type.to_uppercase()),
                        r#type: Some(v.r#type.to_uppercase()),
                        channel_listings: vec![],
                    })
                }
                None => None,
            }
        }
        None => None,
    };
    let shipping_method_obj: Option<gen::ShippingMethod> = match shipping_method_id {
        Some(smid) => {
            use sea_orm::EntityTrait;
            let sm_row =
                saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(smid)
                    .one(db)
                    .await
                    .ok()
                    .flatten();
            let sm_name = h
                .shipping_method_name
                .clone()
                .or_else(|| sm_row.as_ref().map(|s| s.name.clone()));
            let sm_meta = sm_meta_opt
                .as_ref()
                .or_else(|| sm_row.as_ref().map(|s| &s.metadata))
                .map(crate::common::json_to_metadata_items)
                .unwrap_or_default();
            let sm_priv_meta = sm_priv_meta_opt
                .as_ref()
                .or_else(|| sm_row.as_ref().map(|s| &s.private_metadata))
                .map(crate::common::json_to_metadata_items)
                .unwrap_or_default();
            Some(gen::ShippingMethod {
                id: Some(ID(crate::common::gid("ShippingMethod", smid))),
                private_metadata: sm_priv_meta,
                metadata: sm_meta,
                name: sm_name,
                price: Some(to_gql_money(h.shipping_price_gross_amount, h.currency.clone())),
                active: Some(true),
                message: None,
                minimum_order_price: None,
                minimum_delivery_days: sm_row.and_then(|s| s.minimum_delivery_days),
            })
        }
        None => None,
    };
    let delivery_method_obj = shipping_method_obj
        .clone()
        .map(gen::DeliveryMethod::ShippingMethod);
    let (total_net_amt, subtotal_net_amt, und_total_net_amt, und_total_gross_amt): (
        rust_decimal::Decimal,
        rust_decimal::Decimal,
        rust_decimal::Decimal,
        rust_decimal::Decimal,
    ) = {
        use saleor_rustify_db::entities::order_order::{Column as OCol, Entity as OEnt};
        use sea_orm::{EntityTrait, QuerySelect};
        OEnt::find_by_id(h.id)
            .select_only()
            .column(OCol::TotalNetAmount)
            .column(OCol::SubtotalNetAmount)
            .column(OCol::UndiscountedTotalNetAmount)
            .column(OCol::UndiscountedTotalGrossAmount)
            .into_tuple()
            .one(db)
            .await
            .ok()
            .flatten()
            .unwrap_or((h.total_gross_amount, sub_net, und_net, und_gross))
    };
    // Read-only draft finalization checks (`Order.canFinalize` / `Order.errors`).
    let finalize_errors: Vec<gen::OrderError> = if h.status == "draft" {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut ferrs: Vec<gen::OrderError> = vec![];
        if lines.is_empty() {
            ferrs.push(gen::OrderError {
                field: Some("lines".into()),
                message: Some("Could not create order without any products.".into()),
                code: Some("REQUIRED".into()),
                warehouse: None,
                order_lines: vec![],
                address_type: None,
                promo_code_details: None,
                variants: vec![],
            });
        } else {
            if !channel_active {
                ferrs.push(gen::OrderError {
                    field: Some("channel".into()),
                    message: Some("Cannot complete order with inactive channel.".into()),
                    code: Some("CHANNEL_INACTIVE".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                });
            }
            if let Some(vid) = voucher_id {
                let in_ch =
                    saleor_rustify_db::entities::discount_voucherchannellisting::Entity::find()
                        .filter(
                            saleor_rustify_db::entities::discount_voucherchannellisting::Column::VoucherId
                                .eq(vid),
                        )
                        .filter(
                            saleor_rustify_db::entities::discount_voucherchannellisting::Column::ChannelId
                                .eq(h.channel_id),
                        )
                        .one(db)
                        .await
                        .ok()
                        .flatten()
                        .is_some();
                if !in_ch {
                    ferrs.push(gen::OrderError {
                        field: Some("voucher".into()),
                        message: Some("This offer cannot be applied.".into()),
                        code: Some("INVALID_VOUCHER".into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: Some(gen::PromoCodeRejectionDetails {
                            reason: Some("NOT_APPLICABLE".into()),
                            min_spent: None,
                            min_checkout_items_quantity: None,
                        }),
                        variants: vec![],
                    });
                }
            }
            let now_dt: chrono::DateTime<chrono::FixedOffset> = chrono::Utc::now().into();
            let raw_lines = saleor_rustify_db::entities::order_orderline::Entity::find()
                .filter(saleor_rustify_db::entities::order_orderline::Column::OrderId.eq(h.id))
                .all(db)
                .await
                .unwrap_or_default();
            let vids: Vec<i32> = raw_lines.iter().filter_map(|l| l.variant_id).collect();
            let mut unlisted: Vec<i32> = vec![];
            if !vids.is_empty() {
                let listed: std::collections::HashSet<i32> =
                    saleor_rustify_db::entities::product_productvariantchannellisting::Entity::find()
                        .filter(
                            saleor_rustify_db::entities::product_productvariantchannellisting::Column::ChannelId
                                .eq(h.channel_id),
                        )
                        .filter(
                            saleor_rustify_db::entities::product_productvariantchannellisting::Column::VariantId
                                .is_in(vids.clone()),
                        )
                        .select_only()
                        .column(
                            saleor_rustify_db::entities::product_productvariantchannellisting::Column::VariantId,
                        )
                        .into_tuple::<i32>()
                        .all(db)
                        .await
                        .unwrap_or_default()
                        .into_iter()
                        .collect();
                for v in &vids {
                    if !listed.contains(v) {
                        unlisted.push(*v);
                    }
                }
            }
            if !unlisted.is_empty() {
                ferrs.push(gen::OrderError {
                    field: Some("lines".into()),
                    message: Some("Variant is not available in channel.".into()),
                    code: Some("NOT_AVAILABLE_IN_CHANNEL".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: unlisted
                        .into_iter()
                        .map(|v| ID(crate::common::gid("ProductVariant", v)))
                        .collect(),
                });
            }
            let mut unavailable_lines: Vec<ID> = vec![];
            for rl in &raw_lines {
                if let Some(vid) = rl.variant_id {
                    let pid: Option<i32> =
                        saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                            .select_only()
                            .column(
                                saleor_rustify_db::entities::product_productvariant::Column::ProductId,
                            )
                            .into_tuple::<i32>()
                            .one(db)
                            .await
                            .ok()
                            .flatten();
                    if let Some(pid) = pid {
                        let avail: Option<Option<chrono::DateTime<chrono::FixedOffset>>> =
                            saleor_rustify_db::entities::product_productchannellisting::Entity::find()
                                .filter(
                                    saleor_rustify_db::entities::product_productchannellisting::Column::ProductId
                                        .eq(pid),
                                )
                                .filter(
                                    saleor_rustify_db::entities::product_productchannellisting::Column::ChannelId
                                        .eq(h.channel_id),
                                )
                                .select_only()
                                .column(
                                    saleor_rustify_db::entities::product_productchannellisting::Column::AvailableForPurchaseAt,
                                )
                                .into_tuple()
                                .one(db)
                                .await
                                .ok()
                                .flatten();
                        if matches!(avail, Some(Some(dt)) if dt > now_dt)
                            || matches!(avail, Some(None))
                        {
                            unavailable_lines.push(ID(crate::common::gid("OrderLine", rl.id)));
                        }
                    }
                }
            }
            if !unavailable_lines.is_empty() {
                ferrs.push(gen::OrderError {
                    field: Some("lines".into()),
                    message: Some("Product is unavailable for purchase.".into()),
                    code: Some("PRODUCT_UNAVAILABLE_FOR_PURCHASE".into()),
                    warehouse: None,
                    order_lines: unavailable_lines,
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                });
            }
            if is_shipping_required {
                if let Some(smid) = shipping_method_id {
                    let zone_id: Option<i32> =
                        saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(smid)
                            .select_only()
                            .column(
                                saleor_rustify_db::entities::shipping_shippingmethod::Column::ShippingZoneId,
                            )
                            .into_tuple::<i32>()
                            .one(db)
                            .await
                            .ok()
                            .flatten();
                    let in_zone = match zone_id {
                        Some(zid) => {
                            saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
                                .filter(
                                    saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ShippingzoneId
                                        .eq(zid),
                                )
                                .filter(
                                    saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId
                                        .eq(h.channel_id),
                                )
                                .one(db)
                                .await
                                .ok()
                                .flatten()
                                .is_some()
                        }
                        None => false,
                    };
                    if !in_zone {
                        ferrs.push(gen::OrderError {
                            field: Some("shipping".into()),
                            message: Some("Shipping method is not applicable.".into()),
                            code: Some("SHIPPING_METHOD_NOT_APPLICABLE".into()),
                            warehouse: None,
                            order_lines: vec![],
                            address_type: None,
                            promo_code_details: None,
                            variants: vec![],
                        });
                    }
                }
            }
            let use_legacy_sz: bool =
                saleor_rustify_db::entities::site_sitesettings::Entity::find()
                    .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
                    .select_only()
                    .column(
                        saleor_rustify_db::entities::site_sitesettings::Column::UseLegacyShippingZoneStockAvailability,
                    )
                    .into_tuple::<bool>()
                    .one(db)
                    .await
                    .ok()
                    .flatten()
                    .unwrap_or(true);
            if use_legacy_sz {
                let zids: Vec<i32> =
                    saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
                        .filter(
                            saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId
                                .eq(h.channel_id),
                        )
                        .select_only()
                        .column(
                            saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ShippingzoneId,
                        )
                        .into_tuple::<i32>()
                        .all(db)
                        .await
                        .unwrap_or_default();
                let allowed_wh: std::collections::HashSet<Uuid> = if zids.is_empty() {
                    Default::default()
                } else {
                    saleor_rustify_db::entities::warehouse_warehouse_shipping_zones::Entity::find()
                        .filter(
                            saleor_rustify_db::entities::warehouse_warehouse_shipping_zones::Column::ShippingzoneId
                                .is_in(zids),
                        )
                        .select_only()
                        .column(
                            saleor_rustify_db::entities::warehouse_warehouse_shipping_zones::Column::WarehouseId,
                        )
                        .into_tuple::<Uuid>()
                        .all(db)
                        .await
                        .unwrap_or_default()
                        .into_iter()
                        .collect()
                };
                for rl in &raw_lines {
                    if let Some(vid) = rl.variant_id {
                        let tracked = saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                            .select_only()
                            .column(saleor_rustify_db::entities::product_productvariant::Column::TrackInventory)
                            .into_tuple::<bool>()
                            .one(db)
                            .await
                            .ok()
                            .flatten()
                            .unwrap_or(true);
                        if !tracked {
                            continue;
                        }
                        let free: i32 =
                            saleor_rustify_db::entities::warehouse_stock::Entity::find()
                                .filter(
                                    saleor_rustify_db::entities::warehouse_stock::Column::ProductVariantId
                                        .eq(vid),
                                )
                                .all(db)
                                .await
                                .unwrap_or_default()
                                .into_iter()
                                .filter(|s| allowed_wh.contains(&s.warehouse_id))
                                .map(|s| (s.quantity - s.quantity_allocated).max(0))
                                .sum();
                        if free < rl.quantity {
                            ferrs.push(gen::OrderError {
                                field: Some("lines".into()),
                                message: Some("Insufficient product stock.".into()),
                                code: Some("INSUFFICIENT_STOCK".into()),
                                warehouse: None,
                                order_lines: vec![ID(crate::common::gid("OrderLine", rl.id))],
                                address_type: None,
                                promo_code_details: None,
                                variants: vec![],
                            });
                        }
                    }
                }
            }
        }
        ferrs
    } else {
        vec![]
    };
    let can_finalize = finalize_errors.is_empty();
    let order_discounts: Vec<gen::OrderDiscount> = {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        saleor_rustify_db::entities::discount_orderdiscount::Entity::find()
            .filter(saleor_rustify_db::entities::discount_orderdiscount::Column::OrderId.eq(h.id))
            .order_by_asc(saleor_rustify_db::entities::discount_orderdiscount::Column::CreatedAt)
            .all(db)
            .await
            .unwrap_or_default()
            .into_iter()
            .map(|d| gen::OrderDiscount {
                id: Some(ID(crate::common::gid("OrderDiscount", d.id))),
                r#type: Some(d.r#type.to_uppercase()),
                name: d.name,
                translated_name: d.translated_name,
                value_type: Some(d.value_type.to_uppercase()),
                value: Some(gen::GenPositiveDecimal(d.value.to_string())),
                reason: d.reason,
                amount: Some(to_gql_money(d.amount_value, d.currency.clone())),
                total: Some(to_gql_money(d.amount_value, d.currency)),
            })
            .collect()
    };
    let order_user = {
        use sea_orm::{EntityTrait, QuerySelect};
        let uid_opt = saleor_rustify_db::entities::order_order::Entity::find_by_id(h.id)
            .select_only()
            .column(saleor_rustify_db::entities::order_order::Column::UserId)
            .into_tuple::<Option<i32>>()
            .one(db)
            .await
            .ok()
            .flatten()
            .flatten();
        match uid_opt {
            Some(uid) => crate::account::assemble_user(db, uid, &uid.to_string())
                .await
                .ok(),
            None => None,
        }
    };
    gen::Order {
        id: Some(ID(crate::common::gid("Order", &h.id))),
        private_metadata: crate::common::json_to_metadata_items(&ord_priv_meta),
        metadata: crate::common::json_to_metadata_items(&ord_meta),
        created: Some(h.created_at.into()),
        updated_at: Some(updated_at.into()),
        status: Some(h.status.replace(' ', "_").to_uppercase()),
        user: order_user,
        billing_address,
        shipping_address,
        shipping_method_name: h.shipping_method_name.clone(),
        collection_point_name: None,
        channel: Some(gen::Channel {
            id: Some(ID(crate::common::gid("Channel", h.channel_id))),
            private_metadata: vec![],
            metadata: vec![],
            slug: Some(channel_slug),
            name: Some(channel_name),
            is_active: Some(channel_active),
            currency_code: Some(channel_currency),
            has_orders: None,
            default_country: Some(crate::common::GqlCountryDisplay {
                code: "US".into(),
                country: "United States".into(),
            }),
            warehouses: vec![],
            stock_settings: Some(crate::common::GqlStockSettings {
                allocation_strategy: "prioritize-sorting-order".into(),
            }),
            // Dashboard reads channel.orderSettings.markAsPaidStrategy
            // unconditionally (Saleor default strategy for channels).
            order_settings: Some(gen::OrderSettings {
                automatically_confirm_all_new_orders: None,
                automatically_fulfill_non_shippable_gift_card: None,
                expire_orders_after: None,
                mark_as_paid_strategy: Some(channel_mark_as_paid_strategy.to_ascii_uppercase()),
                delete_expired_orders_after: None,
                allow_unpaid_orders: None,
                include_draft_order_in_voucher_usage: Some(channel_include_draft_voucher_usage),
                draft_order_line_price_freeze_period: None,
                use_legacy_line_discount_propagation: Some(channel_legacy_line_discount),
            }),
            checkout_settings: None,
            payment_settings: None,
            tax_configuration: None,
        }),
        fulfillments,
        lines,
        actions: vec![],
        shipping_methods: vec![],
        invoices: order_invoices(db, h.id).await,
        number: Some(h.number.to_string()),
        is_paid: Some(is_paid),
        payment_status: Some(payment_status.into()),
        authorize_status: Some(h.authorize_status.to_uppercase()),
        charge_status: Some(h.charge_status.to_uppercase()),
        transactions,
        payments: crate::payment::load_order_payments(db, h.id).await,
        total: Some(to_taxed2(
            total_net_amt,
            h.total_gross_amount,
            h.currency.clone(),
        )),
        undiscounted_total: Some(to_taxed2(
            und_total_net_amt,
            und_total_gross_amt,
            h.currency.clone(),
        )),
        shipping_method: shipping_method_obj,
        shipping_price: Some(to_taxed2(
            h.shipping_price_net_amount,
            h.shipping_price_gross_amount,
            h.currency.clone(),
        )),
        voucher: voucher_obj,
        voucher_code,
        gift_cards: vec![],
        customer_note: Some(h.customer_note.clone()),
        subtotal: Some(to_taxed2(subtotal_net_amt, sub_gross, h.currency.clone())),
        total_authorized: Some(to_gql_money(total_authorized_amount, h.currency.clone())),
        total_charged: Some(to_gql_money(effective_charged, h.currency.clone())),
        total_canceled: None,
        events: order_events(db, h.id).await,
        external_reference,
        origin: Some(origin.to_uppercase()),
        redirect_url,
        shipping_tax_class: None,
        shipping_tax_class_name,
        shipping_tax_class_metadata: vec![],
        shipping_tax_class_private_metadata: vec![],
        total_captured: Some(to_gql_money(effective_charged, h.currency.clone())),
        weight: None,
        tracking_client_id: Some(tracking_client_id),
        language_code: Some(language_code.to_uppercase()),
        tax_exemption: Some(tax_exemption),
        total_balance: Some(to_gql_money(
            balance_charged - (h.total_gross_amount - total_granted_exact),
            h.currency.clone(),
        )),
        user_email: Some(h.user_email.clone()),
        is_shipping_required: Some(is_shipping_required),
        delivery_method: delivery_method_obj,
        discounts: order_discounts,
        display_gross_prices: Some(display_gross_prices),
        granted_refunds,
        total_granted_refund: Some(to_gql_money(total_granted_exact, h.currency.clone())),
        total_refunded: Some(to_gql_money(txn_refunded_sum, h.currency.clone())),
        total_refund_pending: Some(to_gql_money(txn_refund_pending_sum, h.currency.clone())),
        total_authorize_pending: Some(to_gql_money(txn_auth_pending_sum, h.currency.clone())),
        total_charge_pending: Some(to_gql_money(txn_charge_pending_sum, h.currency.clone())),
        total_cancel_pending: Some(to_gql_money(txn_cancel_pending_sum, h.currency.clone())),
        total_remaining_grant: Some(to_gql_money(
            {
                let total_granted_capped = total_granted_exact.min(h.total_gross_amount);
                if has_txns {
                    let processed_amount = txn_charged_sum
                        + txn_authorized_sum
                        + txn_refunded_sum
                        + txn_charge_pending_sum
                        + txn_auth_pending_sum
                        + txn_cancel_pending_sum
                        + txn_refund_pending_sum;
                    let processed_no_cancel = processed_amount - txn_cancel_pending_sum;
                    let refunded_amount = txn_refunded_sum + txn_refund_pending_sum;
                    let already_granted = (refunded_amount - (processed_no_cancel - h.total_gross_amount))
                        .max(rust_decimal::Decimal::ZERO);
                    (total_granted_capped - already_granted).max(rust_decimal::Decimal::ZERO)
                } else {
                    (total_granted_capped - txn_refunded_sum).max(rust_decimal::Decimal::ZERO)
                }
            },
            h.currency.clone(),
        )),
        available_shipping_methods: vec![],
        can_finalize: Some(can_finalize),
        original: None,
        errors: finalize_errors,
        status_display: Some(h.status.replace('_', " ")),
        payment_status_display: Some(payment_status_display.into()),
    }
}

/// Taxed money with distinct net/gross; tax = gross − net (exact from the
/// rows — dashboard datagrids read `tax.amount` unconditionally, so a null
/// tax crashes the page while a zero one renders).
fn to_taxed2(
    net: rust_decimal::Decimal,
    gross: rust_decimal::Decimal,
    currency: String,
) -> GqlTaxedMoney {
    GqlTaxedMoney {
        gross: to_gql_money(gross, currency.clone()),
        net: to_gql_money(net, currency.clone()),
        tax: Some(to_gql_money(gross - net, currency.clone())),
        currency: Some(currency),
    }
}

/// Saleor `OrderStatus` enum name → DB status string (stored lowercase).
pub(crate) fn order_status_db(s: &gen::OrderStatus) -> &'static str {
    match s {
        gen::OrderStatus::DRAFT => "draft",
        gen::OrderStatus::UNCONFIRMED => "unconfirmed",
        gen::OrderStatus::UNFULFILLED => "unfulfilled",
        gen::OrderStatus::PARTIALLYFULFILLED => "partially_fulfilled",
        gen::OrderStatus::PARTIALLYRETURNED => "partially_returned",
        gen::OrderStatus::RETURNED => "returned",
        gen::OrderStatus::FULFILLED => "fulfilled",
        gen::OrderStatus::CANCELED => "canceled",
        gen::OrderStatus::EXPIRED => "expired",
    }
}

/// Deprecated `OrderStatusFilter` pseudo-statuses → closest DB status
/// (Saleor derives these from payment state; ours is hollow, documented).
fn order_status_filter_db(s: &gen::OrderStatusFilter) -> &'static str {
    match s {
        gen::OrderStatusFilter::READYTOFULFILL => "unfulfilled",
        gen::OrderStatusFilter::READYTOCAPTURE => "unfulfilled",
        gen::OrderStatusFilter::UNFULFILLED => "unfulfilled",
        gen::OrderStatusFilter::UNCONFIRMED => "unconfirmed",
        gen::OrderStatusFilter::PARTIALLYFULFILLED => "partially_fulfilled",
        gen::OrderStatusFilter::FULFILLED => "fulfilled",
        gen::OrderStatusFilter::CANCELED => "canceled",
    }
}

/// Parse an order ID: raw UUID or Saleor global ID (`T3JkZXI6...` → `Order:<uuid>`).
fn parse_order_uuid(s: &str) -> Option<Uuid> {
    let s = s.trim();
    if let Ok(u) = s.parse::<Uuid>() {
        return Some(u);
    }
    use base64::Engine as _;
    let bytes = base64::engine::general_purpose::STANDARD.decode(s).ok()?;
    let t = String::from_utf8(bytes).ok()?;
    t.split_once(':')?.1.parse::<Uuid>().ok()
}

/// Compute accessible channel IDs for the caller:
/// - `Ok(None)` = unrestricted (superuser, active app token, or staff with any unrestricted group / no groups)
/// - `Ok(Some(ids))` = restricted to those channel IDs (may be empty -> caller sees nothing)
async fn accessible_channel_ids(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> std::result::Result<Option<Vec<i32>>, Error> {
    use sea_orm::{ConnectionTrait, EntityTrait, Statement};
    let Ok((uid, _)) = crate::account::requester(ctx, db).await else {
        if let Ok(token) = crate::account::bearer_token(ctx) {
            if saleor_rustify_db::apps::verify_app_token(db, &token)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some()
            {
                return Ok(None);
            }
        }
        return Err(crate::common::permission_denied(&[crate::context::MANAGE_ORDERS]));
    };
    let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    if user.as_ref().is_some_and(|u| u.is_superuser) {
        return Ok(None);
    }
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT g.id, g.restricted_access_to_channels \
             FROM account_user_groups ug \
             JOIN account_group g ON g.id = ug.group_id \
             WHERE ug.user_id = $1",
            [uid.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    if rows.is_empty()
        || rows.iter().any(|r| {
            !r.try_get::<bool>("", "restricted_access_to_channels")
                .unwrap_or(true)
        })
    {
        return Ok(None);
    }
    let gids: Vec<i32> = rows
        .iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect();
    if gids.is_empty() {
        return Ok(Some(vec![]));
    }
    let ph = (1..=gids.len())
        .map(|i| format!("${i}"))
        .collect::<Vec<_>>()
        .join(", ");
    let params: Vec<sea_orm::Value> = gids.into_iter().map(Into::into).collect();
    let ch_rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!(
                "SELECT DISTINCT channel_id FROM account_group_channels WHERE group_id IN ({ph})"
            ),
            params,
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    Ok(Some(
        ch_rows
            .into_iter()
            .filter_map(|r| r.try_get::<i32>("", "channel_id").ok())
            .collect(),
    ))
}

async fn invoice_order_channel(
    db: &sea_orm::DatabaseConnection,
    iid: i32,
) -> std::result::Result<Option<(Uuid, i32)>, Error> {
    use sea_orm::EntityTrait;
    let Some(inv) = saleor_rustify_db::entities::invoice_invoice::Entity::find_by_id(iid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
    else {
        return Ok(None);
    };
    let Some(oid) = inv.order_id else {
        return Ok(None);
    };
    Ok(order_channel_id(db, oid).await.map(|c| (oid, c)))
}

fn inv_err(field: Option<&str>, message: impl Into<String>, code: &str) -> gen::InvoiceError {
    gen::InvoiceError {
        field: field.map(|s| s.to_string()),
        message: Some(message.into()),
        code: Some(code.to_string()),
    }
}

/// Tokenized, parameterized search across order number, email, external_reference,
/// line SKU/names, discount names, and billing/shipping address names.
/// Uses pure sea-query expressions (no raw `?` / `$1` placeholders that collide on Postgres).
fn search_condition(s: &str) -> sea_orm::Condition {
    use saleor_rustify_db::entities::{
        account_address::{Column as ACol, Entity as AEnt},
        discount_orderdiscount::{Column as ODCol, Entity as ODEnt},
        order_order::Column as OCol,
        order_orderline::{Column as OLCol, Entity as OLEnt},
    };
    use sea_orm::sea_query::{Expr, Func, Query};
    use sea_orm::{ColumnTrait, Condition};
    let s = s.trim();
    if s.is_empty() {
        return Condition::all();
    }
    let mut all = Condition::all();
    for token in s.split_whitespace() {
        let like = format!("%{}%", token.to_lowercase());
        let line_subq = Query::select()
            .column(OLCol::OrderId)
            .from(OLEnt)
            .and_where(
                Condition::any()
                    .add(Expr::expr(Func::lower(Expr::col(OLCol::ProductSku))).like(like.clone()))
                    .add(Expr::expr(Func::lower(Expr::col(OLCol::ProductName))).like(like.clone()))
                    .add(
                        Expr::expr(Func::lower(Expr::col(OLCol::TranslatedProductName)))
                            .like(like.clone()),
                    )
                    .add(Expr::expr(Func::lower(Expr::col(OLCol::VariantName))).like(like.clone()))
                    .into(),
            )
            .to_owned();
        let disc_subq = Query::select()
            .column(ODCol::OrderId)
            .from(ODEnt)
            .and_where(ODCol::OrderId.is_not_null())
            .and_where(
                Condition::any()
                    .add(Expr::expr(Func::lower(Expr::col(ODCol::Name))).like(like.clone()))
                    .add(
                        Expr::expr(Func::lower(Expr::col(ODCol::TranslatedName)))
                            .like(like.clone()),
                    )
                    .into(),
            )
            .to_owned();
        let addr_subq = Query::select()
            .column(ACol::Id)
            .from(AEnt)
            .and_where(
                Condition::any()
                    .add(Expr::expr(Func::lower(Expr::col(ACol::FirstName))).like(like.clone()))
                    .add(Expr::expr(Func::lower(Expr::col(ACol::LastName))).like(like.clone()))
                    .into(),
            )
            .to_owned();
        let mut any = Condition::any()
            .add(Expr::expr(Func::lower(Expr::col(OCol::UserEmail))).like(like.clone()))
            .add(Expr::expr(Func::lower(Expr::col(OCol::ExternalReference))).like(like))
            .add(OCol::Id.in_subquery(line_subq))
            .add(OCol::Id.in_subquery(disc_subq))
            .add(OCol::BillingAddressId.in_subquery(addr_subq.clone()))
            .add(OCol::ShippingAddressId.in_subquery(addr_subq));
        if let Ok(n) = token.parse::<i32>() {
            any = any.add(OCol::Number.eq(n));
        }
        all = all.add(any);
    }
    all
}

#[derive(Default)]
pub struct OrderQuery;

#[Object]
impl OrderQuery {
    async fn order(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<Option<gen::Order>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let oid = if let Some(i) = id {
            parse_id(&i.0)
        } else if let Some(ref ext) = external_reference {
            authorize(ctx, crate::context::MANAGE_ORDERS).await?;
            use saleor_rustify_db::entities::order_order::{Column as OCol, Entity as OEnt};
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            match OEnt::find()
                .select_only()
                .column(OCol::Id)
                .filter(OCol::ExternalReference.eq(ext))
                .into_tuple::<Uuid>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                Some(u) => u,
                None => return Ok(None),
            }
        } else {
            return Ok(None);
        };
        let Some((h, ls)) = saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(None);
        };
        // Enforce Saleor 3.23 `resolve_order` authorization:
        // staff/app with `MANAGE_ORDERS` (and channel access) OR the owning customer.
        let has_manage = order_has_manage_orders(ctx, db).await;
        if has_manage {
            crate::account::require_channel_access(ctx, db, h.channel_id).await?;
        } else {
            use sea_orm::{EntityTrait, QuerySelect};
            let order_uid: Option<i32> =
                saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
                    .select_only()
                    .column(saleor_rustify_db::entities::order_order::Column::UserId)
                    .into_tuple::<Option<i32>>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .flatten();
            let is_owner = match (crate::account::requester(ctx, db).await.ok(), order_uid) {
                (Some((caller_uid, _)), Some(ouid)) => caller_uid == ouid,
                _ => false,
            };
            if !is_owner {
                return Err(crate::common::permission_denied(&[
                    crate::context::MANAGE_ORDERS,
                ]));
            }
        }
        let mut ord = to_gen_order(db, &h, ls).await;
        apply_order_field_privacy(ctx, db, &mut ord, true).await?;
        Ok(Some(ord))
    }

    /// Storefront order lookup by token (Django `orderByToken`: the token is
    /// the secret, so this stays permission-free).
    async fn order_by_token(&self, ctx: &Context<'_>, token: Uuid) -> Result<Option<gen::Order>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let oid: Uuid = token;
        let Some((h, ls)) = saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(None);
        };
        if matches!(h.status.as_str(), "draft" | "expired") {
            return Ok(None);
        }
        let mut ord = to_gen_order(db, &h, ls).await;
        ord.events = vec![];
        apply_order_field_privacy(ctx, db, &mut ord, false).await?;
        // Obfuscate PII on legacy-ID orders when caller lacks MANAGE_ORDERS
        // (Saleor `obfuscate_address` / `obfuscate_email` parity).
        let use_old_id: bool = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
                .select_only()
                .column(saleor_rustify_db::entities::order_order::Column::UseOldId)
                .into_tuple::<bool>()
                .one(db)
                .await
                .ok()
                .flatten()
                .unwrap_or(false)
        };
        if use_old_id && !order_has_manage_orders(ctx, db).await {
            let mask = |s: &str| -> String {
                let mut chars = s.chars();
                match chars.next() {
                    Some(first) => {
                        let rest = chars.count();
                        let mut out = String::with_capacity(first.len_utf8() + rest);
                        out.push(first);
                        for _ in 0..rest {
                            out.push('.');
                        }
                        out
                    }
                    None => String::new(),
                }
            };
            let mask_addr = |a: &mut GqlAddress| {
                a.first_name = mask(&a.first_name);
                a.last_name = mask(&a.last_name);
                a.company_name = mask(&a.company_name);
                a.street_address_1 = mask(&a.street_address_1);
                a.street_address_2 = mask(&a.street_address_2);
                a.phone = a.phone.as_deref().map(mask);
            };
            if let Some(ref mut a) = ord.shipping_address {
                mask_addr(a);
            }
            if let Some(ref mut a) = ord.billing_address {
                mask_addr(a);
            }
            if let Some(ref email) = ord.user_email {
                if let Some((local, dom)) = email.split_once('@') {
                    ord.user_email = Some(format!("{}@{}", mask(local), dom));
                }
            }
        }
        Ok(Some(ord))
    }

    /// Order settings per channel (Django resolves these from the channel
    /// row). `channel` is optional for backward compatibility; omitted
    /// means the deployment default.
    async fn order_settings(
        &self,
        ctx: &Context<'_>,
        channel: Option<String>,
    ) -> Result<Option<gen::OrderSettings>> {
        let _ = crate::account::require_perm(ctx, "manage_orders").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let explicit_channel = channel
            .as_deref()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        let mut slug = explicit_channel
            .clone()
            .unwrap_or_else(saleor_rustify_db::catalog::fallback_channel_slug);
        use saleor_rustify_db::entities::channel_channel::{Column as CCol, Entity as CEnt};
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        // Slim select: the row carries an INTERVAL column SeaORM cannot decode.
        let mut row: Option<(
            Option<bool>,
            Option<bool>,
            Option<i32>,
            String,
            bool,
            Option<i32>,
        )> = CEnt::find()
            .select_only()
            .column(CCol::AutomaticallyConfirmAllNewOrders)
            .column(CCol::AutomaticallyFulfillNonShippableGiftCard)
            .column(CCol::ExpireOrdersAfter)
            .column(CCol::OrderMarkAsPaidStrategy)
            .column(CCol::AllowUnpaidOrders)
            .column(CCol::DraftOrderLinePriceFreezePeriod)
            .filter(CCol::Slug.eq(&slug))
            .into_tuple()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if row.is_none() && explicit_channel.is_none() {
            if let Some((
                first_slug,
                confirm,
                fulfill,
                expire,
                strategy,
                unpaid,
                freeze,
            )) = CEnt::find()
                .select_only()
                .column(CCol::Slug)
                .column(CCol::AutomaticallyConfirmAllNewOrders)
                .column(CCol::AutomaticallyFulfillNonShippableGiftCard)
                .column(CCol::ExpireOrdersAfter)
                .column(CCol::OrderMarkAsPaidStrategy)
                .column(CCol::AllowUnpaidOrders)
                .column(CCol::DraftOrderLinePriceFreezePeriod)
                .filter(CCol::IsActive.eq(true))
                .order_by_asc(CCol::Slug)
                .into_tuple::<(String, Option<bool>, Option<bool>, Option<i32>, String, bool, Option<i32>)>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                slug = first_slug;
                row = Some((confirm, fulfill, expire, strategy, unpaid, freeze));
            }
        }
        let Some((confirm, fulfill, expire, strategy, unpaid, freeze)) = row else {
            return Err(Error::new(format!("channel {slug} missing")));
        };
        // INTERVAL → days via EXTRACT (never decode it into Rust).
        use sea_orm::{ConnectionTrait, Statement};
        let days: i32 = db.query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT EXTRACT(DAY FROM delete_expired_orders_after)::int AS d FROM channel_channel WHERE slug = $1".to_string(),
            [slug.clone().into()],
        )).await.map_err(|e| Error::new(e.to_string()))?
        .and_then(|r| r.try_get::<i32>("", "d").ok()).unwrap_or(30);
        let strat = match strategy.as_str() {
            "payment_flow" => "PAYMENT_FLOW".to_string(),
            _ => "TRANSACTION_FLOW".to_string(),
        };
        Ok(Some(gen::OrderSettings {
            automatically_confirm_all_new_orders: confirm,
            automatically_fulfill_non_shippable_gift_card: fulfill,
            expire_orders_after: expire,
            mark_as_paid_strategy: Some(strat),
            delete_expired_orders_after: Some(days),
            allow_unpaid_orders: Some(unpaid),
            include_draft_order_in_voucher_usage: Some(false),
            draft_order_line_price_freeze_period: freeze,
            use_legacy_line_discount_propagation: Some(true),
        }))
    }

    /// Top-selling variants in a period (Django `reportProductSales`):
    /// order lines summed per variant, most units first. Saleor additionally
    /// stamps `quantityOrdered` on each node; our ProductVariant has no such
    /// field, so the ranking itself is the payload (documented).
    async fn report_product_sales(
        &self,
        ctx: &Context<'_>,
        period: gen::ReportingPeriod,
        channel: String,
        first: Option<i32>,
        after: Option<String>,
        before: Option<String>,
        last: Option<i32>,
    ) -> Result<gen::ProductVariantCountableConnection> {
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let (ch_id, _) = saleor_rustify_db::catalog::channel_info(db, &channel)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let days: i64 = match format!("{period:?}").as_str() {
            "TODAY" => 1,
            _ => 30,
        };
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT l.variant_id AS vid, SUM(l.quantity)::bigint AS sold \
             FROM order_orderline l JOIN order_order o ON o.id = l.order_id \
             WHERE o.channel_id = $1 AND l.variant_id IS NOT NULL AND o.created_at > now() - make_interval(days => $2) \
             GROUP BY l.variant_id ORDER BY sold DESC LIMIT 200",
            [ch_id.into(), (days as i32).into()],
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let vids: Vec<i32> = rows
            .into_iter()
            .filter_map(|r| r.try_get::<i32>("", "vid").ok())
            .collect();
        let total = vids.len();
        let page: Vec<i32> = vids.into_iter().skip(off).take(lim).collect();
        let b = crate::catalog::load_variant_batches(db, &page)
            .await
            .map_err(|e| Error::new(format!("{e:?}")))?;
        let mut edges = vec![];
        for (i, vid) in page.iter().enumerate() {
            let (sku, name, _, _, _) =
                b.vbase
                    .get(vid)
                    .cloned()
                    .unwrap_or((None, String::new(), true, None, None));
            edges.push(gen::ProductVariantCountableEdge {
                cursor: Some(crate::common::encode_cursor(off + i)),
                node: Some(crate::catalog::build_variant(
                    &b,
                    *vid,
                    name,
                    sku.unwrap_or_default(),
                    0,
                )),
            });
        }
        Ok(gen::ProductVariantCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + lim < total,
                has_previous_page: off > 0,
                start_cursor: None,
                end_cursor: None,
            }),
            edges,
            total_count: Some(total as i32),
        })
    }

    /// Dashboard `OrderList`/`GlobalSearch` — filter/where/search/sortBy are
    /// applied server-side with Saleor semantics; payment-state-derived
    /// pseudo filters stay approximated (see `order_status_filter_db`).
    /// Draft orders list (dashboard drafts page; status forced to draft).
    async fn draft_orders(
        &self,
        ctx: &Context<'_>,
        first: Option<i32>,
        after: Option<String>,
        before: Option<String>,
        last: Option<i32>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::OrderSortingInput>,
        filter: Option<gen::OrderDraftFilterInput>,
        #[graphql(name = "where")] where_input: Option<gen::DraftOrderWhereInput>,
        search: Option<String>,
    ) -> Result<GqlOrderConnection> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        crate::order_where::ensure_single_filter(filter.is_some(), where_input.is_some())?;
        // `where` with no usable operator matches nothing (Saleor semantics).
        let where_cond = match where_input.as_ref() {
            Some(w) => match crate::order_where::draft_order_where(w) {
                Some(c) => Some(c),
                None => {
                    return Ok(GqlOrderConnection {
                        total_count: Some(0),
                        edges: vec![],
                        page_info: crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        },
                    });
                }
            },
            None => None,
        };
        let allowed_chs = accessible_channel_ids(ctx, db).await?;
        if allowed_chs.as_ref().is_some_and(|v| v.is_empty()) {
            return Ok(GqlOrderConnection {
                total_count: Some(0),
                edges: vec![],
                page_info: crate::common::PageInfo {
                    has_next_page: false,
                    has_previous_page: false,
                    start_cursor: None,
                    end_cursor: None,
                },
            });
        }
        use saleor_rustify_db::entities::order_order::{Column as OCol, Entity as OEnt};
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut cond = Condition::all().add(OCol::Status.eq("draft"));
        if let Some(chs) = allowed_chs {
            cond = cond.add(OCol::ChannelId.is_in(chs));
        }
        if let Some(s) = search.as_ref().filter(|s| !s.trim().is_empty()) {
            cond = cond.add(search_condition(s));
        }
        if let Some(flt) = filter.as_ref() {
            if let Some(s) = flt.search.as_ref().filter(|s| !s.trim().is_empty()) {
                cond = cond.add(search_condition(s));
            }
        }
        if let Some(wc) = where_cond {
            cond = cond.add(wc);
        }
        let asc = sort_by
            .as_ref()
            .map(|s| matches!(s.direction, gen::OrderDirection::ASC))
            .unwrap_or(false);
        let mut q = OEnt::find().select_only().column(OCol::Id).filter(cond);
        q = if asc {
            q.order_by_asc(OCol::CreatedAt)
        } else {
            q.order_by_desc(OCol::CreatedAt)
        };
        let ids: Vec<Uuid> = q
            .into_tuple::<Uuid>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = ids.len() as i32;
        let (start, end, has_previous_page, has_next_page) = crate::common::page_window(
            ids.len(),
            first,
            after.as_deref(),
            last,
            before.as_deref(),
            100,
        );
        let (rv_uid, rv_all) = can_view_granted_refund_user(ctx, db).await;
        let mut out = Vec::new();
        for oid in ids.into_iter().skip(start).take(end.saturating_sub(start)) {
            if let Some((hh, ll)) = saleor_rustify_db::order_store::get_order_rows(db, oid)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                let mut ord = to_gen_order(db, &hh, ll).await;
                if !ord.granted_refunds.is_empty() {
                    ord.granted_refunds =
                        order_granted_refunds_res(db, hh.id, &hh.currency, rv_uid, rv_all).await?;
                }
                out.push(ord);
            }
        }
        let edges: Vec<GqlOrderEdge> = out
            .into_iter()
            .enumerate()
            .map(|(i, node)| GqlOrderEdge {
                node,
                cursor: encode_cursor(start + i + 1),
            })
            .collect();
        let start_cursor = edges.first().map(|e| e.cursor.clone());
        let end_cursor = edges.last().map(|e| e.cursor.clone());
        Ok(GqlOrderConnection {
            total_count: Some(total),
            edges,
            page_info: crate::common::PageInfo {
                has_next_page,
                has_previous_page,
                start_cursor,
                end_cursor,
            },
        })
    }

    async fn orders(
        &self,
        ctx: &Context<'_>,
        first: Option<i32>,
        after: Option<String>,
        before: Option<String>,
        last: Option<i32>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::OrderSortingInput>,
        filter: Option<gen::OrderFilterInput>,
        #[graphql(name = "where")] where_input: Option<gen::OrderWhereInput>,
        search: Option<String>,
        channel: Option<String>,
    ) -> Result<GqlOrderConnection> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        crate::order_where::ensure_single_filter(filter.is_some(), where_input.is_some())?;
        let has_search = search.as_ref().is_some_and(|s| !s.trim().is_empty())
            || filter
                .as_ref()
                .and_then(|f| f.search.as_ref())
                .is_some_and(|s| !s.trim().is_empty());
        if matches!(
            sort_by.as_ref().map(|s| &s.field),
            Some(gen::OrderSortField::RANK)
        ) && !has_search
        {
            return Err(Error::new(
                "Sorting by rank requires providing a search value.",
            ));
        }
        let allowed_chs = accessible_channel_ids(ctx, db).await?;
        if allowed_chs.as_ref().is_some_and(|v| v.is_empty()) {
            return Ok(GqlOrderConnection {
                total_count: Some(0),
                edges: vec![],
                page_info: crate::common::PageInfo {
                    has_next_page: false,
                    has_previous_page: false,
                    start_cursor: None,
                    end_cursor: None,
                },
            });
        }
        use saleor_rustify_db::entities::order_order::{Column as OCol, Entity as OEnt};
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut cond = Condition::all();
        if let Some(chs) = allowed_chs {
            cond = cond.add(OCol::ChannelId.is_in(chs));
        }
        // Channel slug filter (Django `channel` arg): unknown slug matches
        // nothing rather than erroring the whole query.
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
                    cond = cond.add(OCol::ChannelId.eq(id));
                }
                None => {
                    return Ok(GqlOrderConnection {
                        total_count: Some(0),
                        edges: vec![],
                        page_info: crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        },
                    });
                }
            }
        }
        // --- where input (full Saleor OrderWhereInput, see order_where.rs) ---
        if let Some(w) = where_input.as_ref() {
            match crate::order_where::order_where(w) {
                Some(wc) => cond = cond.add(wc),
                None => {
                    return Ok(GqlOrderConnection {
                        total_count: Some(0),
                        edges: vec![],
                        page_info: crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        },
                    });
                }
            }
        }
        // --- deprecated filter input (GlobalSearch/Navigator send search) ---
        if let Some(flt) = filter.as_ref() {
            if let Some(s) = flt.search.as_ref() {
                cond = cond.add(search_condition(s));
            }
            if let Some(sts) = flt.status.as_ref() {
                if !sts.is_empty() {
                    cond = cond.add(
                        OCol::Status.is_in(
                            sts.iter()
                                .map(|s| order_status_filter_db(s).to_string())
                                .collect::<Vec<_>>(),
                        ),
                    );
                }
            }
            let fids: Vec<Uuid> = flt
                .ids
                .clone()
                .unwrap_or_default()
                .into_iter()
                .filter_map(|i| parse_order_uuid(&i.0))
                .collect();
            if !fids.is_empty() {
                cond = cond.add(OCol::Id.is_in(fids));
            }
            let fnums: Vec<i32> = flt
                .numbers
                .clone()
                .unwrap_or_default()
                .into_iter()
                .filter_map(|n| n.parse::<i32>().ok())
                .collect();
            if !fnums.is_empty() {
                cond = cond.add(OCol::Number.is_in(fnums));
            }
            if let Some(c) = flt.customer.as_ref() {
                cond = cond.add(OCol::UserEmail.like(format!("%{c}%")));
            }
            if let Some(chs) = flt.channels.as_ref() {
                if !chs.is_empty() {
                    let cids: Vec<i32> = chs
                        .iter()
                        .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                        .collect();
                    if cids.is_empty() {
                        return Ok(GqlOrderConnection {
                            total_count: Some(0),
                            edges: vec![],
                            page_info: crate::common::PageInfo {
                                has_next_page: false,
                                has_previous_page: false,
                                start_cursor: None,
                                end_cursor: None,
                            },
                        });
                    }
                    cond = cond.add(OCol::ChannelId.is_in(cids));
                }
            }
            if let Some(used) = flt.gift_card_used {
                use sea_orm::sea_query::Expr;
                let sql = if used {
                    "EXISTS (SELECT 1 FROM order_order_gift_cards ogc WHERE ogc.order_id = order_order.id)"
                } else {
                    "NOT EXISTS (SELECT 1 FROM order_order_gift_cards ogc WHERE ogc.order_id = order_order.id)"
                };
                cond = cond.add(Expr::cust(sql));
            }
            if let Some(bought) = flt.gift_card_bought {
                use sea_orm::sea_query::Expr;
                let sql = if bought {
                    "EXISTS (SELECT 1 FROM order_orderline ol WHERE ol.order_id = order_order.id AND ol.is_gift_card = true)"
                } else {
                    "NOT EXISTS (SELECT 1 FROM order_orderline ol WHERE ol.order_id = order_order.id AND ol.is_gift_card = true)"
                };
                cond = cond.add(Expr::cust(sql));
            }
            if let Some(ast) = flt.authorize_status.as_ref().filter(|v| !v.is_empty()) {
                let vals: Vec<String> = ast
                    .iter()
                    .map(|s| match s {
                        gen::OrderAuthorizeStatusEnum::NONE => "none",
                        gen::OrderAuthorizeStatusEnum::PARTIAL => "partial",
                        gen::OrderAuthorizeStatusEnum::FULL => "full",
                    }.to_string())
                    .collect();
                cond = cond.add(OCol::AuthorizeStatus.is_in(vals));
            }
            if let Some(cst) = flt.charge_status.as_ref().filter(|v| !v.is_empty()) {
                let vals: Vec<String> = cst
                    .iter()
                    .map(|s| match s {
                        gen::OrderChargeStatusEnum::NONE => "none",
                        gen::OrderChargeStatusEnum::PARTIAL => "partial",
                        gen::OrderChargeStatusEnum::FULL => "full",
                        gen::OrderChargeStatusEnum::OVERCHARGED => "overcharged",
                    }.to_string())
                    .collect();
                cond = cond.add(OCol::ChargeStatus.is_in(vals));
            }
            if let Some(tokens) = flt.checkout_tokens.as_ref() {
                if tokens.is_empty() {
                    return Ok(GqlOrderConnection {
                        total_count: Some(0),
                        edges: vec![],
                        page_info: crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        },
                    });
                }
                cond = cond.add(OCol::CheckoutToken.is_in(tokens.clone()));
            }
            if let Some(cids) = flt.checkout_ids.as_ref() {
                let toks: Vec<String> = cids
                    .iter()
                    .filter_map(|i| crate::common::parse_uuid_gid(&i.0).map(|u| u.to_string()))
                    .collect();
                if toks.is_empty() {
                    return Ok(GqlOrderConnection {
                        total_count: Some(0),
                        edges: vec![],
                        page_info: crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        },
                    });
                }
                cond = cond.add(OCol::CheckoutToken.is_in(toks));
            }
            if let Some(u) = flt.updated_at.as_ref() {
                if let Some(gte) = u.gte.as_ref() {
                    cond = cond.add(OCol::UpdatedAt.gte(*gte));
                }
                if let Some(lte) = u.lte.as_ref() {
                    cond = cond.add(OCol::UpdatedAt.lte(*lte));
                }
            }
            if let Some(r) = flt.created.as_ref() {
                if let Some(gte) = r.gte.as_ref().and_then(|d| d.to_start_utc()) {
                    cond = cond.add(OCol::CreatedAt.gte(gte));
                }
                if let Some(lte) = r.lte.as_ref().and_then(|d| d.to_end_utc()) {
                    cond = cond.add(OCol::CreatedAt.lte(lte));
                }
            }
        }
        if let Some(s) = search.as_ref() {
            cond = cond.add(search_condition(s));
        }
        let mut q = OEnt::find().select_only().column(OCol::Id).filter(cond);
        // Sort (Saleor OrderSortingInput; default = newest first, as before).
        let asc = sort_by
            .as_ref()
            .map(|s| matches!(s.direction, gen::OrderDirection::ASC))
            .unwrap_or(false);
        q = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::OrderSortField::NUMBER) => {
                if asc {
                    q.order_by_asc(OCol::Number)
                } else {
                    q.order_by_desc(OCol::Number)
                }
            }
            Some(gen::OrderSortField::STATUS) => {
                if asc {
                    q.order_by_asc(OCol::Status)
                } else {
                    q.order_by_desc(OCol::Status)
                }
            }
            _ => {
                if asc {
                    q.order_by_asc(OCol::CreatedAt)
                } else {
                    q.order_by_desc(OCol::CreatedAt)
                }
            }
        };
        let ids: Vec<Uuid> = q
            .into_tuple::<Uuid>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = ids.len() as i32;
        // 1000-row window: admin analytics pages (revenue trend) request first:1000.
        let (start, end, has_previous_page, has_next_page) = crate::common::page_window(
            ids.len(),
            first,
            after.as_deref(),
            last,
            before.as_deref(),
            1000,
        );
        let (rv_uid, rv_all) = can_view_granted_refund_user(ctx, db).await;
        let mut out = Vec::new();
        for oid in ids.into_iter().skip(start).take(end.saturating_sub(start)) {
            if let Some((hh, ll)) = saleor_rustify_db::order_store::get_order_rows(db, oid)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                let mut ord = to_gen_order(db, &hh, ll).await;
                if !ord.granted_refunds.is_empty() {
                    ord.granted_refunds =
                        order_granted_refunds_res(db, hh.id, &hh.currency, rv_uid, rv_all).await?;
                }
                out.push(ord);
            }
        }
        let edges: Vec<GqlOrderEdge> = out
            .into_iter()
            .enumerate()
            .map(|(i, node)| GqlOrderEdge {
                node,
                cursor: encode_cursor(start + i + 1),
            })
            .collect();
        let start_cursor = edges.first().map(|e| e.cursor.clone());
        let end_cursor = edges.last().map(|e| e.cursor.clone());
        Ok(GqlOrderConnection {
            total_count: Some(total),
            edges,
            page_info: crate::common::PageInfo {
                has_next_page,
                has_previous_page,
                start_cursor,
                end_cursor,
            },
        })
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderCancel")]
pub struct GqlOrderCancel {
    pub order: Option<gen::Order>,
    pub errors: Vec<gen::OrderError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlOrderBulkCancel {
    pub count: i32,
    pub errors: Vec<gen::OrderError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlDraftLinesBulkDelete {
    pub count: i32,
    pub errors: Vec<gen::OrderError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlOrderCreateFromCheckout {
    pub order: Option<gen::Order>,
    pub errors: Vec<gen::OrderError>,
}

fn oerr(message: String) -> gen::OrderError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = crate::common::infer_error_field(&message);
    gen::OrderError {
        field,
        message: Some(message),
        code: Some(code),
        warehouse: None,
        order_lines: vec![],
        address_type: None,
        promo_code_details: None,
        variants: vec![],
    }
}

#[derive(Default)]
pub struct OrderMutation;

#[Object]
impl OrderMutation {
    /// Dashboard `OrderCancel` shape (`{ order { ...OrderDetails } errors }`).
    async fn order_cancel(&self, ctx: &Context<'_>, id: ID) -> Result<GqlOrderCancel> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = parse_id(&id.0);
        if oid.is_nil() {
            return Ok(GqlOrderCancel {
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("id".into()),
                    message: Some(format!("Invalid ID: {}.", id.0)),
                    code: Some("GRAPHQL_ERROR".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        }
        let Some(ch_id) = order_channel_id(db, oid).await else {
            return Ok(GqlOrderCancel {
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        };
        crate::account::require_channel_access(ctx, db, ch_id).await?;
        if let Err(e) = saleor_rustify_db::cancel::cancel_order(db, oid).await {
            return Ok(GqlOrderCancel {
                order: None,
                errors: vec![oerr(clean_db_err_msg(e.to_string()))],
            });
        }
        let (h, ls) = saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("order vanished"))?;
        crate::mail::notify_order(db, oid, crate::mail::OrderNotice::Canceled).await;
        Ok(GqlOrderCancel {
            order: Some(to_gen_order(db, &h, ls).await),
            errors: vec![],
        })
    }

    /// Saleor `orderFulfill(order: ID, input: OrderFulfillInput!)`
    /// (dashboard `FulfillOrder`). One FulfillItem per stock entry.
    async fn order_fulfill(
        &self,
        ctx: &Context<'_>,
        order: Option<ID>,
        input: gen::OrderFulfillInput,
    ) -> Result<Option<gen::OrderFulfill>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = parse_id(&order.map(|o| o.0).unwrap_or_default());
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let mut items: Vec<saleor_rustify_db::fulfillment::FulfillItem> = vec![];
        for l in input.lines {
            let lid = parse_id(&l.order_line_id.map(|i| i.0).unwrap_or_default());
            // variant of this line (for warehouse -> stock resolution).
            let line_variant: Option<i32> =
                saleor_rustify_db::entities::order_orderline::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::order_orderline::Column::VariantId)
                    .filter(saleor_rustify_db::entities::order_orderline::Column::Id.eq(lid))
                    .into_tuple::<Option<i32>>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .flatten();
            for s in l.stocks {
                // Dashboard sends the WAREHOUSE id (uuid global); resolve to
                // the variant's stock row in that warehouse (was silently
                // dropped by an i32 parse — wrong-warehouse fulfillments).
                let stock_id: Option<i32> = match crate::common::parse_uuid_gid(&s.warehouse.0) {
                    Some(wid) => match line_variant {
                        Some(vid) => saleor_rustify_db::fulfillment::stock_for_variant_warehouse(
                            db, vid, wid,
                        )
                        .await
                        .map_err(|e| Error::new(e.to_string()))?,
                        None => None,
                    },
                    None => None,
                };
                items.push(saleor_rustify_db::fulfillment::FulfillItem {
                    order_line_id: lid,
                    quantity: s.quantity,
                    stock_id,
                });
            }
        }
        let tracking = input.tracking_number.unwrap_or_default();
        let allow_exceeded = input.allow_stock_to_be_exceeded.unwrap_or(false);
        let created = match saleor_rustify_db::fulfillment::create_fulfillment_ext(
            db,
            oid,
            &items,
            &tracking,
            allow_exceeded,
        )
        .await
        {
            Ok(v) => v,
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let lower = msg.to_lowercase();
                let (field, code) = if lower.contains("insufficient stock")
                    || lower.contains("insufficient product stock")
                {
                    (
                        Some("stocks".to_string()),
                        Some("INSUFFICIENT_STOCK".to_string()),
                    )
                } else if lower.contains("remaining") || lower.contains("cannot fulfill") {
                    (
                        Some("orderLineId".to_string()),
                        Some("FULFILL_ORDER_LINE".to_string()),
                    )
                } else {
                    (None, Some("INVALID".to_string()))
                };
                return Ok(Some(gen::OrderFulfill {
                    fulfillments: vec![],
                    order: None,
                    errors: vec![gen::OrderError {
                        field,
                        message: Some(msg),
                        code,
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                }));
            }
        };
        crate::mail::notify_order(
            db,
            oid,
            crate::mail::OrderNotice::FulfillmentCreated {
                tracking: tracking.clone(),
            },
        )
        .await;
        let order_view = match saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            Some((h, ll)) => Some(to_gen_order(db, &h, ll).await),
            None => None,
        };
        let fgid = crate::common::gid("Fulfillment", created.id);
        let fulfillments = order_view
            .as_ref()
            .map(|o| {
                o.fulfillments
                    .iter()
                    .filter(|f| f.id.as_ref().map(|i| i.0.as_str()) == Some(fgid.as_str()))
                    .cloned()
                    .collect()
            })
            .unwrap_or_default();
        Ok(Some(gen::OrderFulfill {
            fulfillments,
            order: order_view,
            errors: vec![],
        }))
    }

    async fn order_return_lines(
        &self,
        ctx: &Context<'_>,
        order_id: ID,
        lines: Vec<ReturnLineInput>,
        reason: String,
        restock: Option<bool>,
    ) -> Result<String> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = parse_id(&order_id.0);
        let items: Vec<saleor_rustify_db::fulfillment::FulfillItem> = lines
            .into_iter()
            .map(|l| {
                let lid = parse_id(&l.order_line_id.0);
                let sid: Option<i32> = l
                    .stock_id
                    .and_then(|s| saleor_rustify_db::catalog::parse_gid(&s.0));
                saleor_rustify_db::fulfillment::FulfillItem {
                    order_line_id: lid,
                    quantity: l.quantity,
                    stock_id: sid,
                }
            })
            .collect();
        let out = saleor_rustify_db::fulfillment::return_and_refund(
            db,
            oid,
            &items,
            &reason,
            restock.unwrap_or(true),
            None,
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        Ok(format!(
            "fulfillment:{} grant:{}",
            out.fulfillment_id, out.granted_refund_id
        ))
    }

    /// Staff order note (Django `orderNoteAdd` → `note_added` event row).
    /// NOTE: schema name is `orderNoteAdd` (not `orderAddNote`); the explicit
    /// rename keeps codegen from emitting a shadowing stub.
    #[graphql(name = "orderNoteAdd")]
    async fn order_note_add(
        &self,
        ctx: &Context<'_>,
        order: ID,
        input: gen::OrderNoteInput,
    ) -> Result<gen::OrderNoteAdd> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db).await?;
        let oid = parse_id(&order.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        if input.message.trim().is_empty() {
            return Ok(gen::OrderNoteAdd {
                order: None,
                event: None,
                errors: vec![gen::OrderNoteAddError {
                    field: None,
                    message: Some("message is required".into()),
                    code: None,
                }],
            });
        }
        let eid = match saleor_rustify_db::order_store::add_order_note(
            db,
            oid,
            opt_uid(uid),
            input.message.trim(),
        )
        .await
        {
            Ok(eid) => eid,
            Err(e) => {
                return Ok(gen::OrderNoteAdd {
                    order: None,
                    event: None,
                    errors: vec![gen::OrderNoteAddError {
                        field: None,
                        message: Some(e.to_string()),
                        code: None,
                    }],
                });
            }
        };
        let (h, ls) = saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("order vanished"))?;
        Ok(gen::OrderNoteAdd {
            order: Some(to_gen_order(db, &h, ls).await),
            event: Some(build_note_event(eid, "NOTE_ADDED", Some(input.message.trim().to_string()))),
            errors: vec![],
        })
    }

    /// Bulk cancel (channel-checked before canceling any row; survivors commit).
    async fn order_bulk_cancel(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<GqlOrderBulkCancel> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let mut parsed = Vec::with_capacity(ids.len());
        for i in &ids {
            let oid = parse_id(&i.0);
            if let Some(ch_id) = order_channel_id(db, oid).await {
                crate::account::require_channel_access(ctx, db, ch_id).await?;
            }
            parsed.push(oid);
        }
        let mut n = 0;
        for oid in parsed {
            if saleor_rustify_db::cancel::cancel_order(db, oid)
                .await
                .is_ok()
            {
                n += 1;
            }
        }
        Ok(GqlOrderBulkCancel {
            count: n,
            errors: vec![],
        })
    }

    /// Bulk-delete draft order lines (line ids; order resolved per row).
    async fn draft_order_lines_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<GqlDraftLinesBulkDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let mut n = 0;
        for i in &ids {
            let lid = parse_id(&i.0);
            use sea_orm::EntityTrait;
            let oid: Option<Uuid> =
                saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lid)
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .map(|l| l.order_id);
            if let Some(oid) = oid {
                if let Some(ch_id) = order_channel_id(db, oid).await {
                    crate::account::require_channel_access(ctx, db, ch_id).await?;
                }
                if saleor_rustify_db::drafts::remove_line(db, oid, lid, opt_uid(uid))
                    .await
                    .is_ok()
                {
                    n += 1;
                }
            }
        }
        Ok(GqlDraftLinesBulkDelete {
            count: n,
            errors: vec![],
        })
    }

    /// Create an order from a checkout (Django `orderCreateFromCheckout`:
    /// same atomic path as `checkoutComplete`, without requiring payment,
    /// with optional metadata carry and structured `OrderError` payloads).
    async fn order_create_from_checkout(
        &self,
        ctx: &Context<'_>,
        id: ID,
        metadata: Option<Vec<crate::common::MetadataInput>>,
        #[graphql(name = "privateMetadata")] private_metadata: Option<
            Vec<crate::common::MetadataInput>,
        >,
        #[graphql(name = "removeCheckout")] remove_checkout: Option<bool>,
    ) -> Result<GqlOrderCreateFromCheckout> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, "handle_checkouts").await?;
        let mk_err = |field: Option<&str>, code: &str, message: String| gen::OrderError {
            field: field.map(|s| s.to_string()),
            message: Some(message),
            code: Some(code.to_string()),
            warehouse: None,
            order_lines: vec![],
            address_type: None,
            promo_code_details: None,
            variants: vec![],
        };
        if remove_checkout == Some(false) {
            // Our completion always consumes the checkout (same end state as
            // the default); keeping it usable is not supported honestly.
            return Ok(GqlOrderCreateFromCheckout {
                order: None,
                errors: vec![oerr("removeCheckout=false is not supported".into())],
            });
        }
        let Some(token) = crate::common::parse_uuid_gid(&id.0) else {
            return Ok(GqlOrderCreateFromCheckout {
                order: None,
                errors: vec![mk_err(
                    Some("id"),
                    "CHECKOUT_NOT_FOUND",
                    format!("Couldn't resolve to a node: {}", id.0),
                )],
            });
        };
        {
            use sea_orm::{EntityTrait, QuerySelect};
            let co_ch: Option<i32> =
                saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(token)
                    .select_only()
                    .column(saleor_rustify_db::entities::checkout_checkout::Column::ChannelId)
                    .into_tuple::<i32>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
            if let Some(ch_id) = co_ch {
                let is_active: Option<bool> =
                    saleor_rustify_db::entities::channel_channel::Entity::find_by_id(ch_id)
                        .select_only()
                        .column(saleor_rustify_db::entities::channel_channel::Column::IsActive)
                        .into_tuple::<bool>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                if is_active == Some(false) {
                    return Ok(GqlOrderCreateFromCheckout {
                        order: None,
                        errors: vec![mk_err(
                            Some("channel"),
                            "CHANNEL_INACTIVE",
                            "Cannot complete checkout with inactive channel.".into(),
                        )],
                    });
                }
            }
        }
        let out = match saleor_rustify_db::complete::complete_checkout_opts(db, token, false).await
        {
            Ok(o) => o,
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let lower = msg.to_lowercase();
                let (field, code) = if lower.contains("checkout not found") {
                    (Some("id"), "CHECKOUT_NOT_FOUND")
                } else if lower.contains("inactive channel") || lower.contains("channel is inactive") {
                    (Some("channel"), "CHANNEL_INACTIVE")
                } else if lower.contains("no lines") {
                    (Some("lines"), "NO_LINES")
                } else if lower.contains("insufficient stock") || lower.contains("out of stock") {
                    (Some("lines"), "INSUFFICIENT_STOCK")
                } else if lower.contains("billing address") {
                    (Some("billingAddress"), "BILLING_ADDRESS_NOT_SET")
                } else if lower.contains("shipping address") {
                    (Some("shippingAddress"), "SHIPPING_ADDRESS_NOT_SET")
                } else if lower.contains("shipping method") && lower.contains("invalid") {
                    (Some("shippingMethod"), "INVALID_SHIPPING_METHOD")
                } else if lower.contains("shipping method") {
                    (Some("shippingMethod"), "SHIPPING_METHOD_NOT_SET")
                } else if lower.contains("voucher") {
                    (Some("promoCode"), "VOUCHER_NOT_APPLICABLE")
                } else if lower.contains("gift card") {
                    (Some("promoCode"), "GIFT_CARD_NOT_APPLICABLE")
                } else if lower.contains("email") {
                    (Some("email"), "EMAIL_NOT_SET")
                } else if lower.contains("tax") {
                    (Some("lines"), "TAX_ERROR")
                } else if lower.contains("no listing") || lower.contains("without price") || lower.contains("not priced") || lower.contains("channel listing") || lower.contains("variant") && lower.contains("price") {
                    (Some("lines"), "UNAVAILABLE_VARIANT_IN_CHANNEL")
                } else {
                    (None, "GRAPHQL_ERROR")
                };
                return Ok(GqlOrderCreateFromCheckout {
                    order: None,
                    errors: vec![mk_err(field, code, msg)],
                });
            }
        };
        if metadata.is_some() || private_metadata.is_some() {
            use sea_orm::{ActiveModelTrait, EntityTrait, Set};
            if let Some(row) =
                saleor_rustify_db::entities::order_order::Entity::find_by_id(out.order_id)
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            {
                let cur_md = serde_json::to_value(&row.metadata).unwrap_or(serde_json::Value::Null);
                let cur_pmd =
                    serde_json::to_value(&row.private_metadata).unwrap_or(serde_json::Value::Null);
                let mut am: saleor_rustify_db::entities::order_order::ActiveModel = row.into();
                if let Some(m) = metadata.as_ref() {
                    am.metadata = Set(crate::common::merge_metadata(&cur_md, m));
                }
                if let Some(m) = private_metadata.as_ref() {
                    am.private_metadata = Set(crate::common::merge_metadata(&cur_pmd, m));
                }
                am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            }
        }
        let (h, ls) = saleor_rustify_db::order_store::get_order_rows(db, out.order_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("order vanished"))?;
        Ok(GqlOrderCreateFromCheckout {
            order: Some(to_gen_order(db, &h, ls).await),
            errors: vec![],
        })
    }

    async fn order_confirm(&self, ctx: &Context<'_>, id: ID) -> Result<gen::OrderConfirm> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&id.0);
        if oid.is_nil() {
            return Ok(gen::OrderConfirm {
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("id".into()),
                    message: Some(format!("Invalid ID: {}.", id.0)),
                    code: Some("GRAPHQL_ERROR".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        }
        let Some(ch_id) = order_channel_id(db, oid).await else {
            return Ok(gen::OrderConfirm {
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        };
        crate::account::require_channel_access(ctx, db, ch_id).await?;
        if let Err(e) = saleor_rustify_db::order_ops::confirm_order(db, oid, opt_uid(uid)).await {
            let msg = clean_db_err_msg(e.to_string());
            let ml = msg.to_lowercase();
            let mut err = oerr(msg);
            if ml.contains("different than unconfirmed") || ml.contains("without products") {
                err.field = Some("id".into());
                err.code = Some("INVALID".into());
            }
            return Ok(gen::OrderConfirm {
                order: None,
                errors: vec![err],
            });
        }
        crate::mail::notify_order(db, oid, crate::mail::OrderNotice::Confirmed).await;
        Ok(gen::OrderConfirm {
            order: order_view(db, oid).await?,
            errors: vec![],
        })
    }

    async fn order_capture(
        &self,
        ctx: &Context<'_>,
        id: ID,
        amount: gen::GenPositiveDecimal,
    ) -> Result<gen::OrderCapture> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&id.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let amt = amount
            .0
            .parse::<rust_decimal::Decimal>()
            .unwrap_or(rust_decimal::Decimal::ZERO);
        if let Err(e) =
            saleor_rustify_db::order_ops::capture_order(db, oid, amt, opt_uid(uid)).await
        {
            let msg = e.to_string();
            let mut err = oerr(if msg.contains("no transactions") || msg.contains("no payment") {
                "There's no payment associated with the order.".to_string()
            } else {
                msg
            });
            if err.field.is_none() {
                err.field = Some("payment".into());
            }
            return Ok(gen::OrderCapture {
                order: None,
                errors: vec![err],
            });
        }
        Ok(gen::OrderCapture {
            order: order_view(db, oid).await?,
            errors: vec![],
        })
    }

    async fn order_refund(
        &self,
        ctx: &Context<'_>,
        id: ID,
        amount: gen::GenPositiveDecimal,
    ) -> Result<gen::OrderRefund> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&id.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let amt = amount
            .0
            .parse::<rust_decimal::Decimal>()
            .unwrap_or(rust_decimal::Decimal::ZERO);
        if order_has_gift_card_lines(db, oid).await? {
            return Ok(gen::OrderRefund {
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("id".into()),
                    message: Some("Cannot refund order with gift card lines.".into()),
                    code: Some("CANNOT_REFUND".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        }
        if let Err(e) = saleor_rustify_db::order_ops::refund_order(db, oid, amt, if uid > 0 { Some(uid) } else { None }).await {
            let msg = e.to_string();
            let mut err = oerr(if msg.contains("nothing available to refund") || msg.contains("no payment") {
                "There's no payment associated with the order.".to_string()
            } else {
                msg
            });
            if err.field.is_none() {
                err.field = Some("payment".into());
            } else if err.code.as_deref() == Some("CANNOT_REFUND") {
                err.field = Some("id".into());
            }
            return Ok(gen::OrderRefund {
                order: None,
                errors: vec![err],
            });
        }
        crate::mail::notify_order(db, oid, crate::mail::OrderNotice::Refunded).await;
        Ok(gen::OrderRefund {
            order: order_view(db, oid).await?,
            errors: vec![],
        })
    }

    async fn order_void(&self, ctx: &Context<'_>, id: ID) -> Result<gen::OrderVoid> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&id.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        if let Err(e) = saleor_rustify_db::order_ops::void_order(db, oid, opt_uid(uid)).await {
            let msg = clean_db_err_msg(e.to_string());
            let no_payment = msg.contains("nothing available to void") || msg.contains("no payment");
            let mut err = oerr(if no_payment {
                "There's no payment associated with the order.".to_string()
            } else {
                msg
            });
            if no_payment {
                err.code = Some("PAYMENT_MISSING".into());
            }
            if err.field.is_none() {
                err.field = Some("payment".into());
            }
            return Ok(gen::OrderVoid {
                order: None,
                errors: vec![err],
            });
        }
        Ok(gen::OrderVoid {
            order: order_view(db, oid).await?,
            errors: vec![],
        })
    }

    async fn order_mark_as_paid(
        &self,
        ctx: &Context<'_>,
        id: ID,
        #[graphql(name = "transactionReference")] transaction_reference: Option<String>,
    ) -> Result<gen::OrderMarkAsPaid> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&id.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        if let Err(e) = saleor_rustify_db::order_ops::mark_order_as_paid(
            db,
            oid,
            transaction_reference,
            opt_uid(uid),
        )
        .await
        {
            return Ok(gen::OrderMarkAsPaid {
                order: None,
                errors: vec![oerr(clean_db_err_msg(e.to_string()))],
            });
        }
        Ok(gen::OrderMarkAsPaid {
            order: order_view(db, oid).await?,
            errors: vec![],
        })
    }

    async fn order_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
        input: gen::OrderUpdateInput,
    ) -> Result<gen::OrderUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = match resolve_order_id(db, id.as_ref(), external_reference.as_deref()).await {
            Ok(o) => o,
            Err(e) => {
                return Ok(gen::OrderUpdate {
                    errors: vec![oerr(e)],
                    order: None,
                });
            }
        };
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let out = saleor_rustify_db::order_ops::update_order(
            db,
            oid,
            input.user_email,
            input.external_reference,
            input.language_code.as_ref().map(|c| format!("{c:?}")),
            input.billing_address.as_ref().map(addr_input),
            input.shipping_address.as_ref().map(addr_input),
            opt_uid(uid),
        )
        .await;
        // 3.23 OrderUpdateInput carries no customerNote (notes go through
        // orderNoteAdd); metadata stays on the metadata mutations.
        if let Err(e) = out {
            let msg = clean_db_err_msg(e.to_string());
            let mut err = oerr(msg.clone());
            if msg.to_lowercase().contains("external reference already exists") {
                err.field = Some("externalReference".to_string());
                err.code = Some("UNIQUE".to_string());
            }
            return Ok(gen::OrderUpdate {
                errors: vec![err],
                order: None,
            });
        }
        Ok(gen::OrderUpdate {
            errors: vec![],
            order: order_view(db, oid).await?,
        })
    }

    async fn order_update_shipping(
        &self,
        ctx: &Context<'_>,
        order: ID,
        input: gen::OrderUpdateShippingInput,
    ) -> Result<gen::OrderUpdateShipping> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&order.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let mid = input
            .shipping_method
            .as_ref()
            .and_then(|m| saleor_rustify_db::catalog::parse_gid(&m.0));
        if let Err(e) =
            saleor_rustify_db::order_ops::update_order_shipping(db, oid, mid, opt_uid(uid)).await
        {
            let msg = clean_db_err_msg(e.to_string());
            let lower = msg.to_lowercase();
            let (field, code) = if lower.contains("not applicable")
                || lower.contains("not available in this channel")
                || lower.contains("cannot be used with this order")
            {
                (
                    Some("shippingMethod".to_string()),
                    Some("SHIPPING_METHOD_NOT_APPLICABLE".to_string()),
                )
            } else if lower.contains("required for this order") {
                (
                    Some("shippingMethod".to_string()),
                    Some("SHIPPING_REQUIRED".to_string()),
                )
            } else if lower.contains("without the shipping address") {
                (
                    Some("order".to_string()),
                    Some("ORDER_NO_SHIPPING_ADDRESS".to_string()),
                )
            } else if lower.contains("not found") {
                (
                    Some("shippingMethod".to_string()),
                    Some("NOT_FOUND".to_string()),
                )
            } else if lower.contains("draft and unconfirmed") {
                (
                    Some("id".to_string()),
                    Some("NOT_EDITABLE".to_string()),
                )
            } else {
                (None, Some(crate::common::infer_error_code(&msg).to_string()))
            };
            return Ok(gen::OrderUpdateShipping {
                order: None,
                errors: vec![gen::OrderError {
                    field,
                    message: Some(msg),
                    code,
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        }
        Ok(gen::OrderUpdateShipping {
            order: order_view(db, oid).await?,
            errors: vec![],
        })
    }

    async fn order_note_update(
        &self,
        ctx: &Context<'_>,
        note: ID,
        input: gen::OrderNoteInput,
    ) -> Result<gen::OrderNoteUpdate> {
        use sea_orm::{EntityTrait, QuerySelect};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let eid = saleor_rustify_db::catalog::parse_gid(&note.0).unwrap_or(-1);
        if let Some(oid) = saleor_rustify_db::entities::order_orderevent::Entity::find_by_id(eid)
            .select_only()
            .column(saleor_rustify_db::entities::order_orderevent::Column::OrderId)
            .into_tuple::<Uuid>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            if let Some(ch_id) = order_channel_id(db, oid).await {
                crate::account::require_channel_access(ctx, db, ch_id).await?;
            }
        }
        match saleor_rustify_db::order_ops::update_note(db, eid, &input.message).await {
            Ok(oid) => Ok(gen::OrderNoteUpdate {
                order: order_view(db, oid).await?,
                event: Some(build_note_event(eid, "NOTE_UPDATED", Some(input.message.clone()))),
                errors: vec![],
            }),
            Err(e) => Ok(gen::OrderNoteUpdate {
                order: None,
                event: None,
                errors: vec![gen::OrderNoteUpdateError {
                    field: None,
                    message: Some(e.to_string()),
                    code: None,
                }],
            }),
        }
    }

    async fn order_line_update(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::OrderLineInput,
    ) -> Result<gen::OrderLineUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let lid = parse_id(&id.0);
        match line_order(db, lid).await {
            Ok(oid) => {
                if let Some(ch_id) = order_channel_id(db, oid).await {
                    crate::account::require_channel_access(ctx, db, ch_id).await?;
                }
                if let Err(e) = saleor_rustify_db::order_ops::update_line_quantity(
                    db,
                    oid,
                    lid,
                    input.quantity,
                    opt_uid(uid),
                )
                .await
                {
                    let msg = clean_db_err_msg(e.to_string());
                    let mut err = oerr(msg.clone());
                    if msg.to_lowercase().contains("non_editable_gift_line") {
                        err.field = Some("id".into());
                        err.code = Some("NON_EDITABLE_GIFT_LINE".into());
                    }
                    return Ok(gen::OrderLineUpdate {
                        order: None,
                        errors: vec![err],
                        order_line: None,
                    });
                }
                let order = order_view(db, oid).await?;
                let gid = crate::common::gid("OrderLine", lid);
                let order_line = order.as_ref().and_then(|o| {
                    o.lines
                        .iter()
                        .find(|l| l.id.as_ref().map(|i| i.0.as_str()) == Some(gid.as_str()))
                        .cloned()
                });
                Ok(gen::OrderLineUpdate {
                    order,
                    errors: vec![],
                    order_line,
                })
            }
            Err(e) => Ok(gen::OrderLineUpdate {
                order: None,
                errors: vec![oerr(e)],
                order_line: None,
            }),
        }
    }

    async fn order_lines_create(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: Vec<gen::OrderLineCreateInput>,
    ) -> Result<gen::OrderLinesCreate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&id.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let mut lines = Vec::with_capacity(input.len());
        for l in input {
            let vid = saleor_rustify_db::catalog::parse_gid(&l.variant_id.0).unwrap_or(-1);
            if vid < 0 {
                return Ok(gen::OrderLinesCreate {
                    order_lines: vec![],
                    order: None,
                    errors: vec![oerr("bad variant id".into())],
                });
            }
            let price = match l.price.as_ref() {
                Some(p) => match p.0.parse::<rust_decimal::Decimal>() {
                    Ok(d) if d >= rust_decimal::Decimal::ZERO => Some(d),
                    _ => {
                        return Ok(gen::OrderLinesCreate {
                            order_lines: vec![],
                            order: None,
                            errors: vec![gen::OrderError {
                                field: Some("price".into()),
                                message: Some("Invalid price value.".into()),
                                code: Some("INVALID".into()),
                                warehouse: None,
                                order_lines: vec![],
                                address_type: None,
                                promo_code_details: None,
                                variants: vec![],
                            }],
                        });
                    }
                },
                None => None,
            };
            lines.push(saleor_rustify_db::order_ops::NewOrderLineDetailed {
                variant_id: vid,
                quantity: l.quantity,
                force_new_line: l.force_new_line.unwrap_or(false),
                price,
            });
        }
        if let Err(e) =
            saleor_rustify_db::order_ops::create_lines_detailed(db, oid, lines, opt_uid(uid)).await
        {
            return Ok(gen::OrderLinesCreate {
                order_lines: vec![],
                order: None,
                errors: vec![oerr(clean_db_err_msg(e.to_string()))],
            });
        }
        let order = order_view(db, oid).await?;
        let order_lines = order.as_ref().map(|o| o.lines.clone()).unwrap_or_default();
        Ok(gen::OrderLinesCreate {
            order_lines,
            order,
            errors: vec![],
        })
    }

    async fn order_line_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::OrderLineDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let lid = parse_id(&id.0);
        match line_order(db, lid).await {
            Ok(oid) => {
                if let Some(ch_id) = order_channel_id(db, oid).await {
                    crate::account::require_channel_access(ctx, db, ch_id).await?;
                }
                let removed = order_view(db, oid).await?.and_then(|o| {
                    let gid = crate::common::gid("OrderLine", lid);
                    o.lines
                        .into_iter()
                        .find(|l| l.id.as_ref().map(|i| i.0.as_str()) == Some(gid.as_str()))
                });
                if let Err(e) =
                    saleor_rustify_db::order_ops::delete_line(db, oid, lid, opt_uid(uid)).await
                {
                    let msg = clean_db_err_msg(e.to_string());
                    let mut err = oerr(msg.clone());
                    if msg.to_lowercase().contains("non_removable_gift_line") {
                        err.field = Some("id".into());
                        err.code = Some("NON_REMOVABLE_GIFT_LINE".into());
                    }
                    return Ok(gen::OrderLineDelete {
                        order_line: None,
                        order: None,
                        errors: vec![err],
                    });
                }
                Ok(gen::OrderLineDelete {
                    order_line: removed,
                    order: order_view(db, oid).await?,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::OrderLineDelete {
                order_line: None,
                order: None,
                errors: vec![oerr(e)],
            }),
        }
    }

    async fn order_discount_add(
        &self,
        ctx: &Context<'_>,
        input: gen::OrderDiscountCommonInput,
        #[graphql(name = "orderId")] order_id: ID,
    ) -> Result<gen::OrderDiscountAdd> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&order_id.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let vt = if matches!(input.value_type, gen::DiscountValueTypeEnum::PERCENTAGE) {
            "percentage"
        } else {
            "fixed"
        };
        let vv = input
            .value
            .0
            .parse::<rust_decimal::Decimal>()
            .unwrap_or(rust_decimal::Decimal::ZERO);
        if let Err(e) = saleor_rustify_db::order_ops::discount_add(
            db,
            oid,
            input.reason,
            vt,
            vv,
            opt_uid(uid),
        )
        .await
        {
            let msg = clean_db_err_msg(e.to_string());
            let lower = msg.to_lowercase();
            let mut err = oerr(msg);
            if lower.contains("positive") || lower.contains("exceed 100") || lower.contains("cannot be higher") {
                err.field = Some("value".into());
                err.code = Some("INVALID".into());
            } else if lower.contains("draft and unconfirmed") {
                err.field = Some("orderId".into());
                err.code = Some("CANNOT_DISCOUNT".into());
            }
            return Ok(gen::OrderDiscountAdd {
                order: None,
                errors: vec![err],
            });
        }
        Ok(gen::OrderDiscountAdd {
            order: order_view(db, oid).await?,
            errors: vec![],
        })
    }

    async fn order_discount_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "discountId")] discount_id: ID,
        input: gen::OrderDiscountCommonInput,
    ) -> Result<gen::OrderDiscountUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let did = resolve_order_discount_id(db, &discount_id.0).await;
        if let Some(ch_id) = order_discount_channel_id(db, did).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let vt = if matches!(input.value_type, gen::DiscountValueTypeEnum::PERCENTAGE) {
            "percentage"
        } else {
            "fixed"
        };
        let vv = input
            .value
            .0
            .parse::<rust_decimal::Decimal>()
            .unwrap_or(rust_decimal::Decimal::ZERO);
        match saleor_rustify_db::order_ops::discount_update(
            db,
            did,
            input.reason,
            Some(vt.into()),
            Some(vv),
            opt_uid(uid),
        )
        .await
        {
            Ok(oid) => Ok(gen::OrderDiscountUpdate {
                order: order_view(db, oid).await?,
                errors: vec![],
            }),
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let lower = msg.to_lowercase();
                let mut err = oerr(msg);
                if lower.contains("positive") || lower.contains("exceed 100") || lower.contains("cannot be higher") {
                    err.field = Some("value".into());
                    err.code = Some("INVALID".into());
                } else if lower.contains("draft and unconfirmed") {
                    err.field = Some("orderId".into());
                    err.code = Some("CANNOT_DISCOUNT".into());
                }
                Ok(gen::OrderDiscountUpdate {
                    order: None,
                    errors: vec![err],
                })
            }
        }
    }

    async fn order_discount_delete(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "discountId")] discount_id: ID,
    ) -> Result<gen::OrderDiscountDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let did = resolve_order_discount_id(db, &discount_id.0).await;
        if let Some(ch_id) = order_discount_channel_id(db, did).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        match saleor_rustify_db::order_ops::discount_delete(db, did, opt_uid(uid)).await {
            Ok(oid) => Ok(gen::OrderDiscountDelete {
                order: order_view(db, oid).await?,
                errors: vec![],
            }),
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let lower = msg.to_lowercase();
                let mut err = oerr(msg);
                if lower.contains("draft and unconfirmed") {
                    err.field = Some("discountId".into());
                    err.code = Some("CANNOT_DISCOUNT".into());
                }
                Ok(gen::OrderDiscountDelete {
                    order: None,
                    errors: vec![err],
                })
            }
        }
    }

    async fn order_line_discount_update(
        &self,
        ctx: &Context<'_>,
        input: gen::OrderDiscountCommonInput,
        #[graphql(name = "orderLineId")] order_line_id: ID,
    ) -> Result<gen::OrderLineDiscountUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let lid = parse_id(&order_line_id.0);
        if let Ok(oid) = line_order(db, lid).await {
            if let Some(ch_id) = order_channel_id(db, oid).await {
                crate::account::require_channel_access(ctx, db, ch_id).await?;
            }
        }
        let vt = if matches!(input.value_type, gen::DiscountValueTypeEnum::PERCENTAGE) {
            "percentage"
        } else {
            "fixed"
        };
        let vv = input
            .value
            .0
            .parse::<rust_decimal::Decimal>()
            .unwrap_or(rust_decimal::Decimal::ZERO);
        match saleor_rustify_db::order_ops::line_discount_update(
            db,
            lid,
            vt,
            vv,
            input.reason,
            opt_uid(uid),
        )
        .await
        {
            Ok(oid) => {
                let order = order_view(db, oid).await?;
                let gid = crate::common::gid("OrderLine", lid);
                let order_line = order.as_ref().and_then(|o| {
                    o.lines
                        .iter()
                        .find(|l| l.id.as_ref().map(|i| i.0.as_str()) == Some(gid.as_str()))
                        .cloned()
                });
                Ok(gen::OrderLineDiscountUpdate {
                    order_line,
                    order,
                    errors: vec![],
                })
            }
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let lower = msg.to_lowercase();
                let mut err = oerr(msg);
                if lower.contains("positive") || lower.contains("exceed 100") {
                    err.field = Some("value".into());
                    err.code = Some("INVALID".into());
                } else if lower.contains("draft and unconfirmed") {
                    err.field = Some("orderLineId".into());
                    err.code = Some("CANNOT_DISCOUNT".into());
                }
                Ok(gen::OrderLineDiscountUpdate {
                    order_line: None,
                    order: None,
                    errors: vec![err],
                })
            }
        }
    }

    async fn order_line_discount_remove(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "orderLineId")] order_line_id: ID,
    ) -> Result<gen::OrderLineDiscountRemove> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let lid = parse_id(&order_line_id.0);
        if let Ok(oid) = line_order(db, lid).await {
            if let Some(ch_id) = order_channel_id(db, oid).await {
                crate::account::require_channel_access(ctx, db, ch_id).await?;
            }
        }
        match saleor_rustify_db::order_ops::line_discount_remove(db, lid, opt_uid(uid)).await {
            Ok(oid) => {
                let order = order_view(db, oid).await?;
                let gid = crate::common::gid("OrderLine", lid);
                let order_line = order.as_ref().and_then(|o| {
                    o.lines.iter().find(|l| l.id.as_ref().map(|i| i.0.as_str()) == Some(gid.as_str())).cloned()
                });
                Ok(gen::OrderLineDiscountRemove {
                    order_line,
                    order,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::OrderLineDiscountRemove {
                order_line: None,
                order: None,
                errors: vec![oerr(e.to_string())],
            }),
        }
    }

    async fn order_fulfillment_approve(
        &self,
        ctx: &Context<'_>,
        id: ID,
        #[graphql(name = "notifyCustomer")] notify_customer: bool,
        #[graphql(name = "allowStockToBeExceeded")] allow_stock_to_be_exceeded: Option<bool>,
    ) -> Result<gen::FulfillmentApprove> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let _ = notify_customer; // customer email is SMTP-side (documented gap)
        let fid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        if let Some((_, ch_id)) = fulfillment_order_channel(db, fid).await? {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        match saleor_rustify_db::fulfillment::approve_fulfillment(
            db,
            fid,
            allow_stock_to_be_exceeded.unwrap_or(false),
        )
        .await
        {
            Ok(v) => {
                let order = order_view(db, v.order_id).await?;
                let fgid = crate::common::gid("Fulfillment", fid);
                let fulfillment = order.as_ref().and_then(|o| {
                    o.fulfillments
                        .iter()
                        .find(|f| f.id.as_ref().map(|i| i.0.as_str()) == Some(fgid.as_str()))
                        .cloned()
                });
                Ok(gen::FulfillmentApprove {
                    fulfillment,
                    order,
                    errors: vec![],
                })
            }
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let lower = msg.to_lowercase();
                let (field, code, order_lines, clean_msg) = if lower.contains("preorder") {
                    let lid_opt = msg
                        .split_once("order_line_id=")
                        .and_then(|(_, rest)| rest.trim().parse::<Uuid>().ok())
                        .map(|u| ID(crate::common::gid("OrderLine", u)));
                    (
                        Some("orderLineId".to_string()),
                        Some("FULFILL_ORDER_LINE".to_string()),
                        lid_opt.into_iter().collect(),
                        "Can not fulfill preorder variant.".to_string(),
                    )
                } else if lower.contains("unpaid") {
                    (
                        None,
                        Some("CANNOT_FULFILL_UNPAID_ORDER".to_string()),
                        vec![],
                        "Cannot fulfill unpaid order.".to_string(),
                    )
                } else if lower.contains("insufficient stock")
                    || lower.contains("insufficient product stock")
                {
                    (
                        Some("stocks".to_string()),
                        Some("INSUFFICIENT_STOCK".to_string()),
                        vec![],
                        "Insufficient product stock.".to_string(),
                    )
                } else {
                    (None, Some("INVALID".to_string()), vec![], msg)
                };
                Ok(gen::FulfillmentApprove {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field,
                        message: Some(clean_msg),
                        code,
                        warehouse: None,
                        order_lines,
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                })
            }
        }
    }

    async fn order_fulfillment_cancel(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: Option<gen::FulfillmentCancelInput>,
    ) -> Result<gen::FulfillmentCancel> {
        use sea_orm::EntityTrait;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let fid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let Some((oid, ch_id)) = fulfillment_order_channel(db, fid).await? else {
            return Ok(gen::FulfillmentCancel {
                fulfillment: None,
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        };
        crate::account::require_channel_access(ctx, db, ch_id).await?;
        if order_has_gift_card_lines(db, oid).await? {
            return Ok(gen::FulfillmentCancel {
                fulfillment: None,
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("fulfillment".into()),
                    message: Some("Cannot cancel fulfillment with gift card lines.".into()),
                    code: Some("CANNOT_CANCEL_FULFILLMENT".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        }
        let f_status = saleor_rustify_db::entities::order_fulfillment::Entity::find_by_id(fid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .map(|f| f.status)
            .unwrap_or_default();
        if matches!(
            f_status.as_str(),
            "canceled" | "refunded" | "returned" | "refunded_and_returned"
        ) {
            return Ok(gen::FulfillmentCancel {
                fulfillment: None,
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("fulfillment".into()),
                    message: Some("This fulfillment can't be canceled".into()),
                    code: Some("CANNOT_CANCEL_FULFILLMENT".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        }
        let wid = if f_status == "waiting_for_approval" {
            None
        } else {
            input
                .as_ref()
                .and_then(|i| i.warehouse_id.as_ref())
                .and_then(|w| crate::common::parse_uuid_gid(&w.0))
        };
        if f_status != "waiting_for_approval" && wid.is_none() {
            return Ok(gen::FulfillmentCancel {
                fulfillment: None,
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("warehouseId".into()),
                    message: Some(
                        "This parameter is required for fulfillments which are not in WAITING_FOR_APPROVAL state."
                            .into(),
                    ),
                    code: Some("REQUIRED".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        }
        match saleor_rustify_db::fulfillment::cancel_fulfillment_to(db, fid, wid).await {
            Ok(v) => {
                // Emit Saleor cancel + restock order events with actor metadata.
                let (req_uid, req_app_id, _is_user) = requester_actor(ctx, db).await;
                {
                    use sea_orm::{ActiveModelTrait, QuerySelect, Set};
                    let order_num: i32 =
                        saleor_rustify_db::entities::order_order::Entity::find_by_id(v.order_id)
                            .select_only()
                            .column(saleor_rustify_db::entities::order_order::Column::Number)
                            .into_tuple::<i32>()
                            .one(db)
                            .await
                            .ok()
                            .flatten()
                            .unwrap_or(0);
                    let composed_id = format!("{}-{}", order_num, v.fulfillment_order);
                    let total_qty: i32 = v.lines.iter().map(|l| l.quantity).sum();
                    let _ = saleor_rustify_db::entities::order_orderevent::ActiveModel {
                        date: Set(chrono::Utc::now().into()),
                        r#type: Set("fulfillment_canceled".to_string()),
                        parameters: Set(serde_json::json!({ "composed_id": composed_id })),
                        order_id: Set(v.order_id),
                        user_id: Set(req_uid),
                        app_id: Set(req_app_id),
                        ..Default::default()
                    }
                    .insert(db)
                    .await;
                    if let Some(w) = wid {
                        let _ = saleor_rustify_db::entities::order_orderevent::ActiveModel {
                            date: Set(chrono::Utc::now().into()),
                            r#type: Set("fulfillment_restocked_items".to_string()),
                            parameters: Set(serde_json::json!({
                                "quantity": total_qty,
                                "warehouse": w.to_string(),
                            })),
                            order_id: Set(v.order_id),
                            user_id: Set(req_uid),
                            app_id: Set(req_app_id),
                            ..Default::default()
                        }
                        .insert(db)
                        .await;
                    }
                }
                let order = order_view(db, v.order_id).await?;
                let fgid = crate::common::gid("Fulfillment", fid);
                let fulfillment = order.as_ref().and_then(|o| {
                    o.fulfillments
                        .iter()
                        .find(|f| f.id.as_ref().map(|i| i.0.as_str()) == Some(fgid.as_str()))
                        .cloned()
                });
                Ok(gen::FulfillmentCancel {
                    fulfillment,
                    order,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::FulfillmentCancel {
                fulfillment: None,
                order: None,
                errors: vec![oerr(clean_db_err_msg(e.to_string()))],
            }),
        }
    }

    async fn order_fulfillment_update_tracking(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::FulfillmentUpdateTrackingInput,
    ) -> Result<gen::FulfillmentUpdateTracking> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let fid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        if let Some((_, ch_id)) = fulfillment_order_channel(db, fid).await? {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let tracking = input.tracking_number.clone().unwrap_or_default();
        match saleor_rustify_db::fulfillment::update_tracking(db, fid, &tracking).await {
            Ok(v) => {
                crate::mail::notify_order(
                    db,
                    v.order_id,
                    crate::mail::OrderNotice::FulfillmentUpdated {
                        tracking: tracking.clone(),
                    },
                )
                .await;
                let order = order_view(db, v.order_id).await?;
                let fgid = crate::common::gid("Fulfillment", fid);
                let fulfillment = order.as_ref().and_then(|o| {
                    o.fulfillments
                        .iter()
                        .find(|f| f.id.as_ref().map(|i| i.0.as_str()) == Some(fgid.as_str()))
                        .cloned()
                });
                Ok(gen::FulfillmentUpdateTracking {
                    fulfillment,
                    order,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::FulfillmentUpdateTracking {
                fulfillment: None,
                order: None,
                errors: vec![oerr(clean_db_err_msg(e.to_string()))],
            }),
        }
    }

    async fn order_fulfillment_refund_products(
        &self,
        ctx: &Context<'_>,
        order: ID,
        input: gen::OrderRefundProductsInput,
    ) -> Result<gen::FulfillmentRefundProducts> {
        use sea_orm::EntityTrait;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = parse_id(&order.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        // Validate order payment/charged amount (Saleor clean_order_payment).
        let Some(charged) = order_charged_amount(db, oid).await? else {
            return Ok(gen::FulfillmentRefundProducts {
                fulfillment: None,
                order: None,
                errors: vec![gen::OrderError {
                    field: Some("order".into()),
                    message: Some("Order cannot be refunded.".into()),
                    code: Some("CANNOT_REFUND".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
            });
        };
        let amount = input
            .amount_to_refund
            .as_ref()
            .and_then(|a| a.0.parse::<rust_decimal::Decimal>().ok());
        if let Some(amt) = amount {
            if order_has_gift_card_lines(db, oid).await? {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("amountToRefund".into()),
                        message: Some(
                            "Cannot specified amount to refund when order has gift card lines."
                                .into(),
                        ),
                        code: Some("CANNOT_REFUND".into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            }
            if amt > charged {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("amountToRefund".into()),
                        message: Some(
                            "The amountToRefund is greater than the maximal possible amount to refund."
                                .into(),
                        ),
                        code: Some("CANNOT_REFUND".into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            }
        }
        // Validate orderLines / fulfillmentLines gift card + quantity bounds with Saleor field names.
        for l in input.order_lines.clone().unwrap_or_default() {
            let lid = parse_id(&l.order_line_id.0);
            let ol = saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let Some(ol) = ol.filter(|o| o.order_id == oid) else {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("orderLineId".into()),
                        message: Some("Could not resolve to a line.".into()),
                        code: Some("NOT_FOUND".into()),
                        warehouse: None,
                        order_lines: vec![l.order_line_id.clone()],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            };
            if ol.is_gift_card {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("orderLineId".into()),
                        message: Some("Cannot refund gift card line.".into()),
                        code: Some("GIFT_CARD_LINE".into()),
                        warehouse: None,
                        order_lines: vec![l.order_line_id.clone()],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            }
            let unfulfilled = (ol.quantity - ol.quantity_fulfilled).max(0);
            if l.quantity <= 0 || l.quantity > unfulfilled {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("orderLineId".into()),
                        message: Some("Could not refund more than unfulfilled quantity.".into()),
                        code: Some("INVALID_QUANTITY".into()),
                        warehouse: None,
                        order_lines: vec![l.order_line_id.clone()],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            }
        }
        for fl in input.fulfillment_lines.clone().unwrap_or_default() {
            let fid = saleor_rustify_db::catalog::parse_gid(&fl.fulfillment_line_id.0).unwrap_or(-1);
            let frow = saleor_rustify_db::entities::order_fulfillmentline::Entity::find_by_id(fid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let parent_oid = match frow.as_ref() {
                Some(fr) => saleor_rustify_db::entities::order_fulfillment::Entity::find_by_id(
                    fr.fulfillment_id,
                )
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .map(|f| f.order_id),
                None => None,
            };
            let Some(frow) = frow.filter(|_| parent_oid == Some(oid)) else {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("fulfillmentLineId".into()),
                        message: Some("Could not resolve to a fulfillment line.".into()),
                        code: Some("NOT_FOUND".into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            };
            let ol = saleor_rustify_db::entities::order_orderline::Entity::find_by_id(
                frow.order_line_id,
            )
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .filter(|o| o.order_id == oid);
            if ol.as_ref().map(|o| o.is_gift_card).unwrap_or(false) {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("fulfillmentLineId".into()),
                        message: Some("Cannot refund gift card line.".into()),
                        code: Some("GIFT_CARD_LINE".into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            }
            if fl.quantity <= 0 || fl.quantity > frow.quantity {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("fulfillmentLineId".into()),
                        message: Some("Could not refund more than fulfilled quantity.".into()),
                        code: Some("INVALID_QUANTITY".into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                });
            }
        }
        let items = match refund_items(db, &input.order_lines, &input.fulfillment_lines).await {
            Ok(i) => i,
            Err(e) => {
                return Ok(gen::FulfillmentRefundProducts {
                    fulfillment: None,
                    order: None,
                    errors: vec![oerr(e)],
                })
            }
        };
        if items.is_empty() {
            return Ok(gen::FulfillmentRefundProducts {
                fulfillment: None,
                order: None,
                errors: vec![oerr("provide orderLines or fulfillmentLines".into())],
            });
        }
        // Refunds cover unfulfilled lines: no shelf move (Django deallocates
        // instead; same net stock effect).
        match saleor_rustify_db::fulfillment::return_and_refund_ext(
            db,
            oid,
            &items,
            "",
            false,
            None,
            input.include_shipping_costs.unwrap_or(false),
            amount,
            true,
        )
        .await
        {
            Ok(out) => {
                let frow = saleor_rustify_db::entities::order_fulfillment::Entity::find_by_id(
                    out.fulfillment_id,
                )
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .ok_or_else(|| Error::new("fulfillment vanished"))?;
                let cur = order_currency(db, oid).await?;
                Ok(gen::FulfillmentRefundProducts {
                    fulfillment: Some(to_gen_fulfillment(db, &frow, &cur).await),
                    order: order_view(db, oid).await?,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::FulfillmentRefundProducts {
                fulfillment: None,
                order: None,
                errors: vec![oerr(clean_db_err_msg(e.to_string()))],
            }),
        }
    }

    async fn order_fulfillment_return_products(
        &self,
        ctx: &Context<'_>,
        order: ID,
        input: gen::OrderReturnProductsInput,
    ) -> Result<gen::FulfillmentReturnProducts> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = parse_id(&order.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let ret_err = |field: &str, code: &str, message: String| gen::FulfillmentReturnProducts {
            return_fulfillment: None,
            replace_fulfillment: None,
            order: None,
            replace_order: None,
            errors: vec![gen::OrderError {
                field: Some(field.into()),
                message: Some(message),
                code: Some(code.into()),
                warehouse: None,
                order_lines: vec![],
                address_type: None,
                promo_code_details: None,
                variants: vec![],
            }],
        };
        // Per-line `replace` spins a replacement order (draft) in Django —
        // separate milestone, refused honestly instead of half-created.
        let wants_replace = input
            .order_lines
            .clone()
            .unwrap_or_default()
            .into_iter()
            .any(|l| l.replace.unwrap_or(false))
            || input
                .fulfillment_lines
                .clone()
                .unwrap_or_default()
                .into_iter()
                .any(|l| l.replace.unwrap_or(false));
        if wants_replace {
            return Ok(ret_err("order", "INVALID", "replacement orders are not supported".into()));
        }
        let order_lines_in = input.order_lines.clone().unwrap_or_default();
        let fulfill_lines_in = input.fulfillment_lines.clone().unwrap_or_default();
        let wants_refund = input.refund == Some(true);
        let amount = input
            .amount_to_refund
            .as_ref()
            .and_then(|a| a.0.parse::<rust_decimal::Decimal>().ok());
        // Pre-validate payment / gift-card / amount BEFORE empty-lines check.
        if wants_refund {
            let pay_rows = saleor_rustify_db::entities::payment_payment::Entity::find()
                .filter(saleor_rustify_db::entities::payment_payment::Column::OrderId.eq(oid))
                .all(db)
                .await
                .unwrap_or_default();
            let txn_rows = saleor_rustify_db::entities::payment_transactionitem::Entity::find()
                .filter(saleor_rustify_db::entities::payment_transactionitem::Column::OrderId.eq(oid))
                .all(db)
                .await
                .unwrap_or_default();
            let captured_pay: rust_decimal::Decimal =
                pay_rows.iter().map(|p| p.captured_amount).sum();
            let captured_txn: rust_decimal::Decimal =
                txn_rows.iter().map(|t| t.charged_value).sum();
            let total_captured = captured_pay.max(captured_txn);
            if pay_rows.is_empty() && txn_rows.is_empty() {
                return Ok(ret_err(
                    "order",
                    "CANNOT_REFUND",
                    "There's no payment associated with the order.".into(),
                ));
            }
            if let Some(amt) = amount {
                if amt > total_captured {
                    return Ok(ret_err(
                        "amountToRefund",
                        "CANNOT_REFUND",
                        "Cannot refund more than the captured amount.".into(),
                    ));
                }
                let has_gift_card = saleor_rustify_db::entities::order_orderline::Entity::find()
                    .filter(saleor_rustify_db::entities::order_orderline::Column::OrderId.eq(oid))
                    .all(db)
                    .await
                    .unwrap_or_default()
                    .iter()
                    .any(|l| l.is_gift_card);
                if has_gift_card {
                    return Ok(ret_err(
                        "amountToRefund",
                        "CANNOT_REFUND",
                        "Cannot manually set amount to refund for order with gift card.".into(),
                    ));
                }
            }
        }
        if order_lines_in.is_empty() && fulfill_lines_in.is_empty() {
            return Ok(ret_err("order", "REQUIRED", "provide orderLines or fulfillmentLines".into()));
        }
        // Validate orderLines (gift card line, qty > total, qty > unfulfilled).
        for l in &order_lines_in {
            let lid = parse_id(&l.order_line_id.0);
            if let Ok(Some(row)) =
                saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lid)
                    .one(db)
                    .await
            {
                if row.is_gift_card {
                    return Ok(ret_err(
                        "orderLineId",
                        "GIFT_CARD_LINE",
                        "Cannot return a gift card line.".into(),
                    ));
                }
                let unfulfilled = (row.quantity - row.quantity_fulfilled).max(0);
                if l.quantity > row.quantity || l.quantity > unfulfilled {
                    return Ok(ret_err(
                        "orderLineId",
                        "INVALID_QUANTITY",
                        "Cannot return more lines than unfulfilled.".into(),
                    ));
                }
            }
        }
        // Validate fulfillmentLines (qty > total).
        for fl in &fulfill_lines_in {
            let fid = saleor_rustify_db::catalog::parse_gid(&fl.fulfillment_line_id.0).unwrap_or(-1);
            if let Ok(Some(row)) =
                saleor_rustify_db::entities::order_fulfillmentline::Entity::find_by_id(fid)
                    .one(db)
                    .await
            {
                if fl.quantity > row.quantity {
                    return Ok(ret_err(
                        "fulfillmentLineId",
                        "INVALID_QUANTITY",
                        "Cannot return more items than fulfilled.".into(),
                    ));
                }
                if wants_refund && amount.is_some() {
                    if let Ok(Some(f)) =
                        saleor_rustify_db::entities::order_fulfillment::Entity::find_by_id(
                            row.fulfillment_id,
                        )
                        .one(db)
                        .await
                    {
                        if f.status != "fulfilled" {
                            return Ok(ret_err(
                                "amountToRefund",
                                "CANNOT_REFUND",
                                "Cannot refund lines with incorrect status.".into(),
                            ));
                        }
                    }
                }
            }
        }
        let items =
            match refund_items_return(db, &input.order_lines, &input.fulfillment_lines).await {
                Ok(i) => i,
                Err(e) => return Ok(ret_err("order", "INVALID", e)),
            };
        if items.is_empty() {
            return Ok(ret_err("order", "REQUIRED", "provide orderLines or fulfillmentLines".into()));
        }
        let reason = input.reason.clone().unwrap_or_default();
        // Saleor 3.23 defaults `OrderReturnProductsInput.refund` to `false`.
        // When refund=false, unfulfilled `orderLines` and fulfilled `fulfillmentLines`
        // move into a `RETURNED` fulfillment without requiring prior fulfillment or payment.
        let out_fid = if !wants_refund {
            let mut return_items = Vec::with_capacity(items.len());
            let ol_count = order_lines_in.len();
            for (idx, it) in items.iter().enumerate() {
                return_items.push(saleor_rustify_db::fulfillment::ReturnItem {
                    order_line_id: it.order_line_id,
                    quantity: it.quantity,
                    stock_id: it.stock_id,
                    is_fulfilled: idx >= ol_count,
                });
            }
            match saleor_rustify_db::fulfillment::return_products(
                db,
                oid,
                &return_items,
                &reason,
                "returned",
            )
            .await
            {
                Ok(f) => f.id,
                Err(e) => {
                    let msg = clean_db_err_msg(e.to_string());
                    let ml = msg.to_lowercase();
                    if ml.contains("more lines than unfulfilled") {
                        return Ok(ret_err("orderLineId", "INVALID_QUANTITY", msg));
                    }
                    if ml.contains("no charged") || ml.contains("no payment") {
                        return Ok(ret_err("order", "CANNOT_REFUND", msg));
                    }
                    if ml.contains("cannot refund") {
                        let f = if amount.is_some() { "amountToRefund" } else { "order" };
                        return Ok(ret_err(f, "CANNOT_REFUND", msg));
                    }
                    return Ok(gen::FulfillmentReturnProducts {
                        return_fulfillment: None,
                        replace_fulfillment: None,
                        order: None,
                        replace_order: None,
                        errors: vec![oerr(msg)],
                    });
                }
            }
        } else {
            match saleor_rustify_db::fulfillment::return_and_refund_full(
                db,
                oid,
                &items,
                &reason,
                true,
                None,
                input.include_shipping_costs.unwrap_or(false),
                amount,
            )
            .await
            {
                Ok(o) => o.fulfillment_id,
                Err(e) => {
                    let msg = clean_db_err_msg(e.to_string());
                    let ml = msg.to_lowercase();
                    if ml.contains("no charged") || ml.contains("no payment") {
                        return Ok(ret_err("order", "CANNOT_REFUND", msg));
                    }
                    if ml.contains("cannot refund") {
                        let f = if amount.is_some() { "amountToRefund" } else { "order" };
                        return Ok(ret_err(f, "CANNOT_REFUND", msg));
                    }
                    return Ok(gen::FulfillmentReturnProducts {
                        return_fulfillment: None,
                        replace_fulfillment: None,
                        order: None,
                        replace_order: None,
                        errors: vec![oerr(msg)],
                    });
                }
            }
        };
        let order = order_view(db, oid).await?;
        let fgid = crate::common::gid("Fulfillment", out_fid);
        let return_fulfillment = order.as_ref().and_then(|o| {
            o.fulfillments
                .iter()
                .find(|f| f.id.as_ref().map(|i| i.0.as_str()) == Some(fgid.as_str()))
                .cloned()
        });
        Ok(gen::FulfillmentReturnProducts {
            return_fulfillment,
            replace_fulfillment: None,
            order,
            replace_order: None,
            errors: vec![],
        })
    }

    async fn order_grant_refund_create(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::OrderGrantRefundCreateInput,
    ) -> Result<gen::OrderGrantRefundCreate> {
        use sea_orm::EntityTrait;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (req_uid, req_app_id, is_user) = requester_actor(ctx, db).await;

        // 1. Validate Order ID and load order.
        let (oid_typ, oid_raw) = match crate::common::split_gid(&id.0) {
            Some(p) => p,
            None => {
                return Ok(gen::OrderGrantRefundCreate {
                    order: None,
                    granted_refund: None,
                    errors: vec![grant_create_err(
                        Some("id"),
                        format!("Invalid ID: {}.", id.0),
                        "GRAPHQL_ERROR",
                        vec![],
                    )],
                });
            }
        };
        if oid_typ != "Order" {
            return Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![grant_create_err(
                    Some("id"),
                    format!("Invalid ID: {}. Expected: Order, received: {oid_typ}.", id.0),
                    "GRAPHQL_ERROR",
                    vec![],
                )],
            });
        }
        let oid = match oid_raw.parse::<Uuid>() {
            Ok(u) => u,
            Err(_) => {
                return Ok(gen::OrderGrantRefundCreate {
                    order: None,
                    granted_refund: None,
                    errors: vec![grant_create_err(
                        Some("id"),
                        format!("Invalid ID: {}.", id.0),
                        "GRAPHQL_ERROR",
                        vec![],
                    )],
                });
            }
        };
        let Some(order_row) = saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![grant_create_err(
                    Some("id"),
                    format!("Couldn't resolve to a node: {}", id.0),
                    "NOT_FOUND",
                    vec![],
                )],
            });
        };
        crate::account::require_channel_access(ctx, db, order_row.channel_id).await?;

        // 2. Saleor validate_input: at least one of amount, lines, grantRefundForShipping.
        let input_lines = input.lines.clone().unwrap_or_default();
        let grant_shipping = input.grant_refund_for_shipping.unwrap_or(false);
        if input.amount.is_none() && input_lines.is_empty() && !grant_shipping {
            let msg = "You must provide at least one of `amount`, `lines`, `grantRefundForShipping`.";
            return Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![
                    grant_create_err(Some("amount"), msg, "REQUIRED", vec![]),
                    grant_create_err(Some("lines"), msg, "REQUIRED", vec![]),
                    grant_create_err(Some("grantRefundForShipping"), msg, "REQUIRED", vec![]),
                ],
            });
        }

        // 3. Validate grant-level reasonReference against site settings.
        let refund_ref_type_pk = refund_reason_reference_type_pk(db)
            .await
            .map_err(Error::new)?;
        let reason_ref_gid = input.reason_reference.as_ref().map(|r| r.0.as_str());
        let mut reason_reference_id: Option<i32> = None;
        if refund_ref_type_pk.is_none() && reason_ref_gid.map(|s| !s.is_empty()).unwrap_or(false) {
            return Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![grant_create_err(
                    Some("reasonReference"),
                    "Reason reference type is not configured.",
                    "INVALID",
                    vec![],
                )],
            });
        }
        if refund_ref_type_pk.is_some() && reason_ref_gid.is_none() && is_user {
            return Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![grant_create_err(
                    Some("reasonReference"),
                    "Reason reference is required when reason reference type is configured.",
                    "REQUIRED",
                    vec![],
                )],
            });
        }
        if let (Some(type_pk), Some(ref_gid)) = (refund_ref_type_pk, reason_ref_gid) {
            match resolve_reason_reference_page_id(db, ref_gid, type_pk).await {
                Ok(pid) => reason_reference_id = Some(pid),
                Err((msg, code)) => {
                    return Ok(gen::OrderGrantRefundCreate {
                        order: None,
                        granted_refund: None,
                        errors: vec![grant_create_err(Some("reasonReference"), msg, code, vec![])],
                    });
                }
            }
        }

        // 4. Validate lines (reasonReference, ID, order membership, available qty).
        let mut line_errors: Vec<gen::OrderGrantRefundCreateLineError> = vec![];
        let mut lines: Vec<saleor_rustify_db::granted_refunds::GrantLineReasonInput> = vec![];
        if !input_lines.is_empty() {
            let existing_qty =
                saleor_rustify_db::granted_refunds::granted_qty_for_lines(db, oid, &[])
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
            let mut seen_qty: std::collections::HashMap<Uuid, i32> =
                std::collections::HashMap::new();
            for l in &input_lines {
                let mut line_ref_id: Option<i32> = None;
                if let Some(ref lr) = l.reason_reference {
                    if !lr.0.is_empty() {
                        match refund_ref_type_pk {
                            None => {
                                line_errors.push(gen::OrderGrantRefundCreateLineError {
                                    field: Some("reason_reference".into()),
                                    message: Some("Reason reference type is not configured.".into()),
                                    code: Some("NOT_CONFIGURED".into()),
                                    line_id: Some(l.id.clone()),
                                });
                                continue;
                            }
                            Some(type_pk) => {
                                match resolve_reason_reference_page_id(db, &lr.0, type_pk).await {
                                    Ok(pid) => line_ref_id = Some(pid),
                                    Err((msg, code)) => {
                                        line_errors.push(gen::OrderGrantRefundCreateLineError {
                                            field: Some("reason_reference".into()),
                                            message: Some(msg),
                                            code: Some(code.into()),
                                            line_id: Some(l.id.clone()),
                                        });
                                        continue;
                                    }
                                }
                            }
                        }
                    }
                }
                let Some((ltyp, lraw)) = crate::common::split_gid(&l.id.0) else {
                    line_errors.push(gen::OrderGrantRefundCreateLineError {
                        field: Some("id".into()),
                        message: Some(format!("Invalid ID: {}.", l.id.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                };
                if ltyp != "OrderLine" {
                    line_errors.push(gen::OrderGrantRefundCreateLineError {
                        field: Some("id".into()),
                        message: Some(format!(
                            "Invalid ID: {}. Expected: OrderLine, received: {ltyp}.",
                            l.id.0
                        )),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                }
                let Ok(lid) = lraw.parse::<Uuid>() else {
                    line_errors.push(gen::OrderGrantRefundCreateLineError {
                        field: Some("id".into()),
                        message: Some(format!("Invalid ID: {}.", l.id.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                };
                let ol = saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lid)
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let Some(ol) = ol.filter(|o| o.order_id == oid) else {
                    line_errors.push(gen::OrderGrantRefundCreateLineError {
                        field: Some("id".into()),
                        message: Some("Could not resolve to a line.".into()),
                        code: Some("NOT_FOUND".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                };
                let already = existing_qty.get(&lid).copied().unwrap_or(0)
                    + seen_qty.get(&lid).copied().unwrap_or(0);
                let avail = ol.quantity - already;
                if l.quantity <= 0 {
                    line_errors.push(gen::OrderGrantRefundCreateLineError {
                        field: Some("quantity".into()),
                        message: Some("Quantity must be positive.".into()),
                        code: Some("INVALID".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                }
                if l.quantity > avail {
                    line_errors.push(gen::OrderGrantRefundCreateLineError {
                        field: Some("quantity".into()),
                        message: Some(format!(
                            "Cannot grant refund for more than the available quantity of the line ({avail})."
                        )),
                        code: Some("QUANTITY_GREATER_THAN_AVAILABLE".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                }
                *seen_qty.entry(lid).or_insert(0) += l.quantity;
                lines.push(saleor_rustify_db::granted_refunds::GrantLineReasonInput {
                    order_line_id: lid,
                    quantity: l.quantity,
                    reason: l.reason.clone(),
                    reason_reference_id: line_ref_id,
                });
            }
            if !line_errors.is_empty() {
                return Ok(gen::OrderGrantRefundCreate {
                    order: None,
                    granted_refund: None,
                    errors: vec![grant_create_err(
                        Some("lines"),
                        "Provided input for lines is invalid.",
                        "INVALID",
                        line_errors,
                    )],
                });
            }
        }

        // 5. Shipping already granted check.
        if grant_shipping
            && saleor_rustify_db::granted_refunds::shipping_costs_already_granted(db, oid, None)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        {
            return Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![grant_create_err(
                    Some("grantRefundForShipping"),
                    "Shipping costs have already been granted.",
                    "SHIPPING_COSTS_ALREADY_GRANTED",
                    vec![],
                )],
            });
        }

        // 6. Validate TransactionItem ID (supports UUID token & legacy int ID).
        let txn_row = match resolve_transaction_item_gid(db, &input.transaction_id.0).await {
            Ok(t) => t,
            Err((msg, code)) => {
                return Ok(gen::OrderGrantRefundCreate {
                    order: None,
                    granted_refund: None,
                    errors: vec![grant_create_err(Some("transactionId"), msg, code, vec![])],
                });
            }
        };
        if txn_row.order_id != Some(oid) {
            return Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![grant_create_err(
                    Some("transactionId"),
                    format!("Couldn't resolve to a node: {}", input.transaction_id.0),
                    "NOT_FOUND",
                    vec![],
                )],
            });
        }

        // 7. Parse & validate amount vs transaction charged_value.
        let amount = match input.amount.as_ref() {
            Some(a) => match a.0.parse::<rust_decimal::Decimal>() {
                Ok(d) => {
                    if d <= rust_decimal::Decimal::ZERO {
                        return Ok(gen::OrderGrantRefundCreate {
                            order: None,
                            granted_refund: None,
                            errors: vec![grant_create_err(
                                Some("amount"),
                                "Amount must be positive.",
                                "INVALID",
                                vec![],
                            )],
                        });
                    }
                    if d > txn_row.charged_value {
                        return Ok(gen::OrderGrantRefundCreate {
                            order: None,
                            granted_refund: None,
                            errors: vec![grant_create_err(
                                Some("amount"),
                                "Amount cannot be greater than the charged amount of provided transaction.",
                                "AMOUNT_GREATER_THAN_AVAILABLE",
                                vec![],
                            )],
                        });
                    }
                    Some(d)
                }
                Err(_) => {
                    return Ok(gen::OrderGrantRefundCreate {
                        order: None,
                        granted_refund: None,
                        errors: vec![grant_create_err(
                            Some("amount"),
                            "Invalid decimal amount.",
                            "INVALID",
                            vec![],
                        )],
                    });
                }
            },
            None => None,
        };

        let reason = input.reason.clone().unwrap_or_default();
        match saleor_rustify_db::granted_refunds::create_granted_refund_detailed(
            db,
            &saleor_rustify_db::granted_refunds::NewGrantDetailed {
                order_id: oid,
                transaction_item_id: Some(txn_row.id),
                amount,
                lines,
                reason,
                reason_reference_id,
                shipping_costs_included: grant_shipping,
                user_id: req_uid,
                app_id: req_app_id,
            },
        )
        .await
        {
            Ok(v) => {
                let (rv_uid, rv_all) = can_view_granted_refund_user(ctx, db).await;
                let gr_row = saleor_rustify_db::entities::order_ordergrantedrefund::Entity::find_by_id(v.id)
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let granted_refund = match gr_row {
                    Some(ref r) => Some(
                        build_granted_refund_gen(db, r, &order_row.currency, rv_uid, rv_all)
                            .await?,
                    ),
                    None => Some(
                        granted_refund_view(db, &v, &order_row.currency, rv_uid, rv_all).await?,
                    ),
                };
                let mut ord = order_view(db, oid).await?;
                if let Some(ref mut o) = ord {
                    apply_order_field_privacy(ctx, db, o, false).await?;
                }
                Ok(gen::OrderGrantRefundCreate {
                    order: ord,
                    granted_refund,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::OrderGrantRefundCreate {
                order: None,
                granted_refund: None,
                errors: vec![grant_err(e.to_string())],
            }),
        }
    }

    async fn order_grant_refund_update(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::OrderGrantRefundUpdateInput,
    ) -> Result<gen::OrderGrantRefundUpdate> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (_req_uid, _req_app_id, is_user) = requester_actor(ctx, db).await;

        // 1. Validate OrderGrantedRefund ID.
        let (gtyp, graw) = match crate::common::split_gid(&id.0) {
            Some(p) => p,
            None => {
                return Ok(gen::OrderGrantRefundUpdate {
                    granted_refund: None,
                    order: None,
                    errors: vec![grant_update_err(
                        Some("id"),
                        format!("Invalid ID: {}.", id.0),
                        "GRAPHQL_ERROR",
                        vec![],
                        vec![],
                    )],
                });
            }
        };
        if gtyp != "OrderGrantedRefund" {
            return Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: vec![grant_update_err(
                    Some("id"),
                    format!(
                        "Invalid ID: {}. Expected: OrderGrantedRefund, received: {gtyp}.",
                        id.0
                    ),
                    "GRAPHQL_ERROR",
                    vec![],
                    vec![],
                )],
            });
        }
        let Ok(gid) = graw.parse::<i32>() else {
            return Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: vec![grant_update_err(
                    Some("id"),
                    format!("Invalid ID: {}.", id.0),
                    "GRAPHQL_ERROR",
                    vec![],
                    vec![],
                )],
            });
        };
        let Some(gr_row) =
            saleor_rustify_db::entities::order_ordergrantedrefund::Entity::find_by_id(gid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: vec![grant_update_err(
                    Some("id"),
                    format!("Couldn't resolve to a node: {}", id.0),
                    "NOT_FOUND",
                    vec![],
                    vec![],
                )],
            });
        };
        let order_row =
            saleor_rustify_db::entities::order_order::Entity::find_by_id(gr_row.order_id)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .ok_or_else(|| Error::new("order not found"))?;
        crate::account::require_channel_access(ctx, db, order_row.channel_id).await?;

        // 2. Validate at least one field provided.
        let add_input = input.add_lines.clone().unwrap_or_default();
        let remove_input = input.remove_lines.clone().unwrap_or_default();
        let any_field = input.amount.is_some()
            || input.reason.is_some()
            || input.reason_reference.is_some()
            || !add_input.is_empty()
            || !remove_input.is_empty()
            || input.grant_refund_for_shipping.is_some()
            || input.transaction_id.is_some();
        if !any_field {
            return Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: vec![grant_update_err(
                    Some("input"),
                    "At least one field needs to be provided to process update.",
                    "REQUIRED",
                    vec![],
                    vec![],
                )],
            });
        }

        // 3. Pending/success locks all fields except reason.
        let is_locked = gr_row.status == "pending" || gr_row.status == "success";
        if is_locked {
            let mut lock_errs = vec![];
            let msg = "Only reason can be updated when `OrderGrantedRefund.status` is PENDING or SUCCESS.";
            if input.amount.is_some() {
                lock_errs.push(grant_update_err(Some("amount"), msg, "INVALID", vec![], vec![]));
            }
            if input.reason_reference.is_some() {
                lock_errs.push(grant_update_err(
                    Some("reasonReference"),
                    msg,
                    "INVALID",
                    vec![],
                    vec![],
                ));
            }
            if !add_input.is_empty() {
                lock_errs.push(grant_update_err(Some("addLines"), msg, "INVALID", vec![], vec![]));
            }
            if !remove_input.is_empty() {
                lock_errs.push(grant_update_err(
                    Some("removeLines"),
                    msg,
                    "INVALID",
                    vec![],
                    vec![],
                ));
            }
            if input.grant_refund_for_shipping.is_some() {
                lock_errs.push(grant_update_err(
                    Some("grantRefundForShipping"),
                    msg,
                    "INVALID",
                    vec![],
                    vec![],
                ));
            }
            if input.transaction_id.is_some() {
                lock_errs.push(grant_update_err(
                    Some("transactionId"),
                    msg,
                    "INVALID",
                    vec![],
                    vec![],
                ));
            }
            if !lock_errs.is_empty() {
                return Ok(gen::OrderGrantRefundUpdate {
                    granted_refund: None,
                    order: None,
                    errors: lock_errs,
                });
            }
        }

        // 4. Validate reasonReference against site settings.
        let refund_ref_type_pk = refund_reason_reference_type_pk(db)
            .await
            .map_err(Error::new)?;
        let reason_ref_gid = input.reason_reference.as_ref().map(|r| r.0.as_str());
        let mut reason_reference_id: Option<i32> = None;
        if refund_ref_type_pk.is_none() && reason_ref_gid.map(|s| !s.is_empty()).unwrap_or(false) {
            return Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: vec![grant_update_err(
                    Some("reasonReference"),
                    "Reason reference type is not configured.",
                    "INVALID",
                    vec![],
                    vec![],
                )],
            });
        }
        if refund_ref_type_pk.is_some() && reason_ref_gid.is_none() && is_user {
            return Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: vec![grant_update_err(
                    Some("reasonReference"),
                    "Reason reference is required when reason reference type is configured.",
                    "REQUIRED",
                    vec![],
                    vec![],
                )],
            });
        }
        if let (Some(type_pk), Some(ref_gid)) = (refund_ref_type_pk, reason_ref_gid) {
            match resolve_reason_reference_page_id(db, ref_gid, type_pk).await {
                Ok(pid) => reason_reference_id = Some(pid),
                Err((msg, code)) => {
                    return Ok(gen::OrderGrantRefundUpdate {
                        granted_refund: None,
                        order: None,
                        errors: vec![grant_update_err(
                            Some("reasonReference"),
                            msg,
                            code,
                            vec![],
                            vec![],
                        )],
                    });
                }
            }
        }

        let mut errs: Vec<gen::OrderGrantRefundUpdateError> = vec![];

        // 5. Validate removeLines (OrderGrantedRefundLine PKs of this grant).
        let mut remove_line_ids: Vec<i32> = vec![];
        let mut remove_errors: Vec<gen::OrderGrantRefundUpdateLineError> = vec![];
        if !remove_input.is_empty() {
            let owned_ids: std::collections::HashSet<i32> =
                saleor_rustify_db::entities::order_ordergrantedrefundline::Entity::find()
                    .filter(
                        saleor_rustify_db::entities::order_ordergrantedrefundline::Column::GrantedRefundId
                            .eq(gid),
                    )
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .into_iter()
                    .map(|l| l.id)
                    .collect();
            for r in &remove_input {
                let Some((rtyp, rraw)) = crate::common::split_gid(&r.0) else {
                    remove_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some(format!("Invalid ID: {}.", r.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(r.clone()),
                    });
                    continue;
                };
                if rtyp != "OrderGrantedRefundLine" {
                    remove_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some(format!(
                            "Invalid ID: {}. Expected: OrderGrantedRefundLine, received: {rtyp}.",
                            r.0
                        )),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(r.clone()),
                    });
                    continue;
                }
                let Ok(rid) = rraw.parse::<i32>() else {
                    remove_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some(format!("Invalid ID: {}.", r.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(r.clone()),
                    });
                    continue;
                };
                if !owned_ids.contains(&rid) {
                    remove_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some("Could not resolve to a line.".into()),
                        code: Some("NOT_FOUND".into()),
                        line_id: Some(r.clone()),
                    });
                    continue;
                }
                remove_line_ids.push(rid);
            }
            if !remove_errors.is_empty() {
                errs.push(grant_update_err(
                    Some("removeLines"),
                    "Provided input for lines is invalid.",
                    "INVALID",
                    vec![],
                    remove_errors,
                ));
            }
        }

        // 6. Validate addLines (exclude remove_line_ids from already-granted check).
        let mut add_lines: Vec<saleor_rustify_db::granted_refunds::GrantLineReasonInput> = vec![];
        let mut add_errors: Vec<gen::OrderGrantRefundUpdateLineError> = vec![];
        if !add_input.is_empty() {
            let existing_qty = saleor_rustify_db::granted_refunds::granted_qty_for_lines(
                db,
                order_row.id,
                &remove_line_ids,
            )
            .await
            .map_err(|e| Error::new(e.to_string()))?;
            let mut seen_qty: std::collections::HashMap<Uuid, i32> =
                std::collections::HashMap::new();
            for l in &add_input {
                let mut line_ref_id: Option<i32> = None;
                if let Some(ref lr) = l.reason_reference {
                    if !lr.0.is_empty() {
                        match refund_ref_type_pk {
                            None => {
                                add_errors.push(gen::OrderGrantRefundUpdateLineError {
                                    field: Some("reason_reference".into()),
                                    message: Some("Reason reference type is not configured.".into()),
                                    code: Some("NOT_CONFIGURED".into()),
                                    line_id: Some(l.id.clone()),
                                });
                                continue;
                            }
                            Some(type_pk) => {
                                match resolve_reason_reference_page_id(db, &lr.0, type_pk).await {
                                    Ok(pid) => line_ref_id = Some(pid),
                                    Err((msg, code)) => {
                                        add_errors.push(gen::OrderGrantRefundUpdateLineError {
                                            field: Some("reason_reference".into()),
                                            message: Some(msg),
                                            code: Some(code.into()),
                                            line_id: Some(l.id.clone()),
                                        });
                                        continue;
                                    }
                                }
                            }
                        }
                    }
                }
                let Some((ltyp, lraw)) = crate::common::split_gid(&l.id.0) else {
                    add_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some(format!("Invalid ID: {}.", l.id.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                };
                if ltyp != "OrderLine" {
                    add_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some(format!(
                            "Invalid ID: {}. Expected: OrderLine, received: {ltyp}.",
                            l.id.0
                        )),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                }
                let Ok(lid) = lraw.parse::<Uuid>() else {
                    add_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some(format!("Invalid ID: {}.", l.id.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                };
                let ol = saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lid)
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let Some(ol) = ol.filter(|o| o.order_id == order_row.id) else {
                    add_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("id".into()),
                        message: Some("Could not resolve to a line.".into()),
                        code: Some("NOT_FOUND".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                };
                if l.quantity <= 0 {
                    add_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("quantity".into()),
                        message: Some("Quantity must be positive.".into()),
                        code: Some("INVALID".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                }
                let already = existing_qty.get(&lid).copied().unwrap_or(0)
                    + seen_qty.get(&lid).copied().unwrap_or(0);
                let avail = ol.quantity - already;
                if l.quantity > avail {
                    add_errors.push(gen::OrderGrantRefundUpdateLineError {
                        field: Some("quantity".into()),
                        message: Some(format!(
                            "Cannot grant refund for more than the available quantity of the line ({avail})."
                        )),
                        code: Some("QUANTITY_GREATER_THAN_AVAILABLE".into()),
                        line_id: Some(l.id.clone()),
                    });
                    continue;
                }
                *seen_qty.entry(lid).or_insert(0) += l.quantity;
                add_lines.push(saleor_rustify_db::granted_refunds::GrantLineReasonInput {
                    order_line_id: lid,
                    quantity: l.quantity,
                    reason: l.reason.clone(),
                    reason_reference_id: line_ref_id,
                });
            }
            if !add_errors.is_empty() {
                errs.push(grant_update_err(
                    Some("addLines"),
                    "Provided input for lines is invalid.",
                    "INVALID",
                    add_errors,
                    vec![],
                ));
            }
        }

        // 7. Shipping already granted on another grant of this order.
        if input.grant_refund_for_shipping == Some(true)
            && saleor_rustify_db::granted_refunds::shipping_costs_already_granted(
                db,
                order_row.id,
                Some(gid),
            )
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            errs.push(grant_update_err(
                Some("grantRefundForShipping"),
                "Shipping costs have already been granted.",
                "SHIPPING_COSTS_ALREADY_GRANTED",
                vec![],
                vec![],
            ));
        }

        // 8. TransactionItem resolution and coverage validation.
        let mut tid_opt: Option<Option<i32>> = None;
        let mut effective_charged: Option<rust_decimal::Decimal> = None;
        if let Some(ref tid_gid) = input.transaction_id {
            match resolve_transaction_item_gid(db, &tid_gid.0).await {
                Ok(t) => {
                    if t.order_id != Some(order_row.id) {
                        errs.push(grant_update_err(
                            Some("transactionId"),
                            format!("Couldn't resolve to a node: {}", tid_gid.0),
                            "NOT_FOUND",
                            vec![],
                            vec![],
                        ));
                    } else {
                        effective_charged = Some(t.charged_value);
                        tid_opt = Some(Some(t.id));
                    }
                }
                Err((msg, code)) => {
                    errs.push(grant_update_err(
                        Some("transactionId"),
                        msg,
                        code,
                        vec![],
                        vec![],
                    ));
                }
            }
        } else if let Some(existing_tid) = gr_row.transaction_item_id {
            if let Some(t) =
                saleor_rustify_db::entities::payment_transactionitem::Entity::find_by_id(
                    existing_tid,
                )
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                effective_charged = Some(t.charged_value);
            }
        }

        let amount = match input.amount.as_ref() {
            Some(a) => match a.0.parse::<rust_decimal::Decimal>() {
                Ok(d) => {
                    if d <= rust_decimal::Decimal::ZERO {
                        errs.push(grant_update_err(
                            Some("amount"),
                            "Amount must be positive.",
                            "INVALID",
                            vec![],
                            vec![],
                        ));
                        None
                    } else {
                        Some(d)
                    }
                }
                Err(_) => {
                    errs.push(grant_update_err(
                        Some("amount"),
                        "Invalid decimal amount.",
                        "INVALID",
                        vec![],
                        vec![],
                    ));
                    None
                }
            },
            None => None,
        };

        let amount_not_changed = add_input.is_empty()
            && remove_input.is_empty()
            && input.amount.is_none()
            && input.grant_refund_for_shipping.is_none();
        if let (Some(charged), Some(a)) = (effective_charged, amount) {
            if a > charged {
                errs.push(grant_update_err(
                    Some("amount"),
                    "Amount cannot be greater than the charged amount of provided transaction.",
                    "AMOUNT_GREATER_THAN_AVAILABLE",
                    vec![],
                    vec![],
                ));
            }
        } else if input.transaction_id.is_some() && amount_not_changed {
            if let Some(charged) = effective_charged {
                if gr_row.amount_value > charged {
                    errs.push(grant_update_err(
                        Some("transactionId"),
                        "Provided transaction does not have enough charged amount to cover the granted refund.",
                        "AMOUNT_GREATER_THAN_AVAILABLE",
                        vec![],
                        vec![],
                    ));
                }
            }
        }

        if !errs.is_empty() {
            return Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: errs,
            });
        }

        match saleor_rustify_db::granted_refunds::update_granted_refund_detailed(
            db,
            gid,
            &saleor_rustify_db::granted_refunds::UpdateGrantDetailed {
                amount,
                reason: input.reason.clone(),
                reason_reference_id,
                transaction_item_id: tid_opt,
                grant_refund_for_shipping: input.grant_refund_for_shipping,
                add_lines,
                remove_line_ids,
            },
        )
        .await
        {
            Ok(v) => {
                let (rv_uid, rv_all) = can_view_granted_refund_user(ctx, db).await;
                let updated_row =
                    saleor_rustify_db::entities::order_ordergrantedrefund::Entity::find_by_id(gid)
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                let granted_refund = match updated_row {
                    Some(ref r) => Some(
                        build_granted_refund_gen(db, r, &order_row.currency, rv_uid, rv_all)
                            .await?,
                    ),
                    None => Some(
                        granted_refund_view(db, &v, &order_row.currency, rv_uid, rv_all).await?,
                    ),
                };
                let mut ord = order_view(db, v.order_id).await?;
                if let Some(ref mut o) = ord {
                    apply_order_field_privacy(ctx, db, o, false).await?;
                }
                Ok(gen::OrderGrantRefundUpdate {
                    granted_refund,
                    order: ord,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::OrderGrantRefundUpdate {
                granted_refund: None,
                order: None,
                errors: vec![grant_upd_err(e.to_string())],
            }),
        }
    }

    /// Legacy alias of `orderNoteAdd` (Django kept both names; same row).
    #[graphql(name = "orderAddNote")]
    async fn order_add_note_legacy(
        &self,
        ctx: &Context<'_>,
        order: ID,
        input: gen::OrderAddNoteInput,
    ) -> Result<GqlOrderAddNoteLegacy> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&order.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        if input.message.trim().is_empty() {
            return Ok(GqlOrderAddNoteLegacy {
                order: None,
                event: None,
                errors: vec![oerr("message is required".into())],
            });
        }
        let eid = match saleor_rustify_db::order_store::add_order_note(
            db,
            oid,
            opt_uid(uid),
            input.message.trim(),
        )
        .await
        {
            Ok(eid) => eid,
            Err(e) => {
                return Ok(GqlOrderAddNoteLegacy {
                    order: None,
                    event: None,
                    errors: vec![oerr(e.to_string())],
                });
            }
        };
        let (h, ls) = saleor_rustify_db::order_store::get_order_rows(db, oid)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("order vanished"))?;
        Ok(GqlOrderAddNoteLegacy {
            order: Some(to_gen_order(db, &h, ls).await),
            event: Some(build_note_event(eid, "NOTE_ADDED", Some(input.message.trim().to_string()))),
            errors: vec![],
        })
    }

    /// Request an invoice (Django `invoiceRequest`): pending row + event.
    /// Requires a billing address (Django parity).
    async fn invoice_request(
        &self,
        ctx: &Context<'_>,
        number: Option<String>,
        #[graphql(name = "orderId")] order_id: ID,
    ) -> Result<gen::InvoiceRequest> {
        use sea_orm::EntityTrait;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&order_id.0);
        if oid.is_nil() {
            return Ok(gen::InvoiceRequest {
                order: None,
                errors: vec![inv_err(
                    Some("orderId"),
                    format!("Couldn't resolve to a node: {}", order_id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        }
        let Some(order_row) = saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(gen::InvoiceRequest {
                order: None,
                errors: vec![inv_err(
                    Some("orderId"),
                    format!("Couldn't resolve to a node: {}", order_id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        };
        crate::account::require_channel_access(ctx, db, order_row.channel_id).await?;
        if matches!(order_row.status.as_str(), "draft" | "unconfirmed" | "expired") {
            return Ok(gen::InvoiceRequest {
                order: None,
                errors: vec![inv_err(
                    Some("orderId"),
                    format!("Cannot request an invoice for order in {} status.", order_row.status),
                    "INVALID_STATUS",
                )],
                invoice: None,
            });
        }
        if order_row.billing_address_id.is_none() {
            return Ok(gen::InvoiceRequest {
                order: None,
                errors: vec![inv_err(
                    Some("orderId"),
                    "Cannot request an invoice for order without billing address.",
                    "NOT_READY",
                )],
                invoice: None,
            });
        }
        match saleor_rustify_db::invoices::request_invoice(db, oid, number, opt_uid(uid)).await {
            Ok(row) => {
                let ord = order_view(db, oid).await?;
                let mut inv = assemble_invoice(&row);
                inv.order = ord.clone().map(Box::new);
                Ok(gen::InvoiceRequest {
                    order: ord,
                    errors: vec![],
                    invoice: Some(inv),
                })
            }
            Err(e) => Ok(gen::InvoiceRequest {
                order: None,
                errors: vec![invoice_err(clean_db_err_msg(e.to_string()))],
                invoice: None,
            }),
        }
    }

    /// Send an invoice to the customer's email (Django
    /// `invoiceSendNotification`; the send itself rides the SMTP milestone —
    /// recorded as a SENT event today).
    async fn invoice_send_notification(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<gen::InvoiceSendNotification> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let iid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let Some((_oid, ch_id)) = invoice_order_channel(db, iid).await? else {
            return Ok(gen::InvoiceSendNotification {
                errors: vec![inv_err(
                    Some("id"),
                    format!("Couldn't resolve to a node: {}", id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        };
        crate::account::require_channel_access(ctx, db, ch_id).await?;
        let email = match invoice_order_email(db, iid).await {
            Ok(e) => e,
            Err(e) => {
                return Ok(gen::InvoiceSendNotification {
                    errors: vec![invoice_err(e)],
                    invoice: None,
                })
            }
        };
        match saleor_rustify_db::invoices::send_invoice(db, iid, &email, opt_uid(uid)).await {
            Ok(row) => Ok(gen::InvoiceSendNotification {
                errors: vec![],
                invoice: Some(assemble_invoice(&row)),
            }),
            Err(e) => Ok(gen::InvoiceSendNotification {
                errors: vec![invoice_err(clean_db_err_msg(e.to_string()))],
                invoice: None,
            }),
        }
    }

    /// Create an invoice from number+url (Django `invoiceCreate`): request
    /// a pending row, then fulfill it with the given document.
    async fn invoice_create(
        &self,
        ctx: &Context<'_>,
        input: gen::InvoiceCreateInput,
        #[graphql(name = "orderId")] order_id: ID,
    ) -> Result<GqlInvoiceCreate> {
        use sea_orm::{ActiveModelTrait, Set};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = parse_id(&order_id.0);
        if oid.is_nil() {
            return Ok(GqlInvoiceCreate {
                errors: vec![inv_err(
                    Some("orderId"),
                    format!("Couldn't resolve to a node: {}", order_id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        }
        use sea_orm::EntityTrait;
        let Some(order_row) = saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(GqlInvoiceCreate {
                errors: vec![inv_err(
                    Some("orderId"),
                    format!("Couldn't resolve to a node: {}", order_id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        };
        crate::account::require_channel_access(ctx, db, order_row.channel_id).await?;
        if matches!(order_row.status.as_str(), "draft" | "unconfirmed" | "expired") {
            return Ok(GqlInvoiceCreate {
                errors: vec![inv_err(
                    Some("orderId"),
                    format!("Cannot create an invoice for order in {} status.", order_row.status),
                    "INVALID_STATUS",
                )],
                invoice: None,
            });
        }
        if order_row.billing_address_id.is_none() {
            return Ok(GqlInvoiceCreate {
                errors: vec![inv_err(
                    Some("orderId"),
                    "Cannot create an invoice for order without billing address.",
                    "NOT_READY",
                )],
                invoice: None,
            });
        }
        let number = input.number.trim().to_string();
        let url = input.url.trim().to_string();
        let mut errs = vec![];
        if url.is_empty() {
            errs.push(inv_err(Some("url"), "This field is required.", "REQUIRED"));
        }
        if number.is_empty() {
            errs.push(inv_err(Some("number"), "This field is required.", "REQUIRED"));
        }
        if !errs.is_empty() {
            return Ok(GqlInvoiceCreate {
                errors: errs,
                invoice: None,
            });
        }
        let meta = input
            .metadata
            .as_ref()
            .map(meta_value)
            .unwrap_or(serde_json::Value::Object(Default::default()));
        let pmeta = input
            .private_metadata
            .as_ref()
            .map(meta_value)
            .unwrap_or(serde_json::Value::Object(Default::default()));
        let (req_uid, req_app_id, _is_user) = requester_actor(ctx, db).await;
        let row = match saleor_rustify_db::invoices::request_invoice(
            db,
            oid,
            Some(number.clone()),
            req_uid,
        )
        .await
        {
            Ok(r) => r,
            Err(e) => {
                return Ok(GqlInvoiceCreate {
                    errors: vec![invoice_err(clean_db_err_msg(e.to_string()))],
                    invoice: None,
                })
            }
        };
        match saleor_rustify_db::invoices::fulfill_invoice(db, row.id, &number, &url, req_uid)
            .await
        {
            Ok(mut full) => {
                if let Some(r) =
                    saleor_rustify_db::entities::invoice_invoice::Entity::find_by_id(full.id)
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                {
                    let mut am: saleor_rustify_db::entities::invoice_invoice::ActiveModel =
                        r.into();
                    am.metadata = Set(meta);
                    am.private_metadata = Set(pmeta);
                    full = am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
                }
                let _ = saleor_rustify_db::entities::order_orderevent::ActiveModel {
                    date: Set(chrono::Utc::now().into()),
                    r#type: Set("invoice_generated".to_string()),
                    parameters: Set(serde_json::json!({"invoice_number": number})),
                    order_id: Set(oid),
                    user_id: Set(req_uid),
                    app_id: Set(req_app_id),
                    ..Default::default()
                }
                .insert(db)
                .await;
                let _ = saleor_rustify_db::entities::invoice_invoiceevent::ActiveModel {
                    date: Set(chrono::Utc::now().into()),
                    r#type: Set("created".to_string()),
                    parameters: Set(serde_json::json!({"number": number, "url": url})),
                    invoice_id: Set(Some(full.id)),
                    order_id: Set(Some(oid)),
                    user_id: Set(req_uid),
                    app_id: Set(req_app_id),
                    ..Default::default()
                }
                .insert(db)
                .await;
                // Keep order search_vector populated (Saleor updates it on invoice creation).
                {
                    use sea_orm::{ConnectionTrait, Statement};
                    let sv_text = format!("#{} {} {}", order_row.number, order_row.user_email, number);
                    let _ = db
                        .execute(Statement::from_sql_and_values(
                            db.get_database_backend(),
                            "UPDATE order_order SET search_vector = to_tsvector('simple', $1) WHERE id = $2",
                            [sv_text.into(), oid.into()],
                        ))
                        .await;
                }
                let mut inv = assemble_invoice(&full);
                inv.order = order_view(db, oid).await?.map(Box::new);
                Ok(GqlInvoiceCreate {
                    errors: vec![],
                    invoice: Some(inv),
                })
            }
            Err(e) => Ok(GqlInvoiceCreate {
                errors: vec![invoice_err(clean_db_err_msg(e.to_string()))],
                invoice: None,
            }),
        }
    }

    /// Update an invoice (Django `invoiceUpdate`).
    async fn invoice_update(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::UpdateInvoiceInput,
    ) -> Result<GqlInvoiceUpdate> {
        use sea_orm::{ActiveModelTrait, Set};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let iid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let Some((oid, ch_id)) = invoice_order_channel(db, iid).await? else {
            return Ok(GqlInvoiceUpdate {
                errors: vec![inv_err(
                    Some("id"),
                    format!("Couldn't resolve to a node: {}", id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        };
        crate::account::require_channel_access(ctx, db, ch_id).await?;
        if let Some(ref num) = input.number {
            if num.trim().is_empty() {
                return Ok(GqlInvoiceUpdate {
                    errors: vec![inv_err(
                        Some("number"),
                        "This field cannot be blank.",
                        "REQUIRED",
                    )],
                    invoice: None,
                });
            }
        } else {
            use sea_orm::{EntityTrait, QuerySelect};
            let existing_num: Option<String> =
                saleor_rustify_db::entities::invoice_invoice::Entity::find_by_id(iid)
                    .select_only()
                    .column(saleor_rustify_db::entities::invoice_invoice::Column::Number)
                    .into_tuple::<Option<String>>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .flatten();
            if existing_num.as_deref().map(str::trim).unwrap_or("").is_empty() {
                return Ok(GqlInvoiceUpdate {
                    errors: vec![inv_err(
                        Some("number"),
                        "Number need to be set after update operation.",
                        "NUMBER_NOT_SET",
                    )],
                    invoice: None,
                });
            }
        }
        let meta = input.metadata.as_ref().map(meta_value);
        let pmeta = input.private_metadata.as_ref().map(meta_value);
        match saleor_rustify_db::invoices::update_invoice(
            db,
            iid,
            input.number.clone(),
            input.url.clone(),
            meta,
            pmeta,
        )
        .await
        {
            Ok(mut row) => {
                // Saleor marks invoice SUCCESS once both number and url are present.
                if row.status == "pending"
                    && row.number.as_ref().is_some_and(|s| !s.trim().is_empty())
                    && row.external_url.as_ref().is_some_and(|s| !s.trim().is_empty())
                {
                    let mut am: saleor_rustify_db::entities::invoice_invoice::ActiveModel =
                        row.clone().into();
                    am.status = Set("success".to_string());
                    am.updated_at = Set(chrono::Utc::now().into());
                    row = am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
                }
                let mut inv = assemble_invoice(&row);
                inv.order = order_view(db, oid).await?.map(Box::new);
                Ok(GqlInvoiceUpdate {
                    errors: vec![],
                    invoice: Some(inv),
                })
            }
            Err(e) => Ok(GqlInvoiceUpdate {
                errors: vec![invoice_err(clean_db_err_msg(e.to_string()))],
                invoice: None,
            }),
        }
    }

    /// Delete an invoice (Django `invoiceDelete`).
    async fn invoice_delete(&self, ctx: &Context<'_>, id: ID) -> Result<GqlInvoiceDelete> {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, TransactionTrait};
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (req_uid, req_app_id, _is_user) = requester_actor(ctx, db).await;
        let iid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let Some((_oid, ch_id)) = invoice_order_channel(db, iid).await? else {
            return Ok(GqlInvoiceDelete {
                errors: vec![inv_err(
                    Some("id"),
                    format!("Couldn't resolve to a node: {}", id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        };
        crate::account::require_channel_access(ctx, db, ch_id).await?;
        let inv_row = saleor_rustify_db::entities::invoice_invoice::Entity::find_by_id(iid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        match saleor_rustify_db::invoices::delete_invoice_by_actor(db, iid, req_uid, req_app_id).await {
            Ok(_) => {
                // Hard-delete invoice row (Saleor `invoice.delete()` parity) inside a txn
                // after nulling FK `invoice_invoiceevent.invoice_id` so audit events survive.
                let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
                saleor_rustify_db::entities::invoice_invoiceevent::Entity::update_many()
                    .col_expr(
                        saleor_rustify_db::entities::invoice_invoiceevent::Column::InvoiceId,
                        sea_orm::sea_query::Expr::value(Option::<i32>::None),
                    )
                    .filter(
                        saleor_rustify_db::entities::invoice_invoiceevent::Column::InvoiceId
                            .eq(Some(iid)),
                    )
                    .exec(&txn)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                saleor_rustify_db::entities::invoice_invoice::Entity::delete_by_id(iid)
                    .exec(&txn)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                // Keep order search_vector populated (Saleor updates it on invoice deletion).
                {
                    use sea_orm::{ConnectionTrait, QuerySelect, Statement};
                    let info: Option<(i32, String)> =
                        saleor_rustify_db::entities::order_order::Entity::find_by_id(_oid)
                            .select_only()
                            .column(saleor_rustify_db::entities::order_order::Column::Number)
                            .column(saleor_rustify_db::entities::order_order::Column::UserEmail)
                            .into_tuple::<(i32, String)>()
                            .one(&txn)
                            .await
                            .ok()
                            .flatten();
                    if let Some((num, email)) = info {
                        let sv_text = format!("#{num} {email}");
                        let _ = txn
                            .execute(Statement::from_sql_and_values(
                                txn.get_database_backend(),
                                "UPDATE order_order SET search_vector = to_tsvector('simple', $1) WHERE id = $2",
                                [sv_text.into(), _oid.into()],
                            ))
                            .await;
                    }
                }
                txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
                Ok(GqlInvoiceDelete {
                    errors: vec![],
                    invoice: inv_row.as_ref().map(assemble_invoice),
                })
            }
            Err(e) => Ok(GqlInvoiceDelete {
                errors: vec![invoice_err(clean_db_err_msg(e.to_string()))],
                invoice: None,
            }),
        }
    }

    /// Request invoice deletion (Django `invoiceRequestDelete`): back to
    /// pending with a deletion event.
    async fn invoice_request_delete(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<GqlInvoiceRequestDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let iid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let Some((_oid, ch_id)) = invoice_order_channel(db, iid).await? else {
            return Ok(GqlInvoiceRequestDelete {
                errors: vec![inv_err(
                    Some("id"),
                    format!("Couldn't resolve to a node: {}", id.0),
                    "NOT_FOUND",
                )],
                invoice: None,
            });
        };
        crate::account::require_channel_access(ctx, db, ch_id).await?;
        match saleor_rustify_db::invoices::request_deletion(db, iid, opt_uid(uid)).await {
            Ok(row) => Ok(GqlInvoiceRequestDelete {
                errors: vec![],
                invoice: Some(assemble_invoice(&row)),
            }),
            Err(e) => Ok(GqlInvoiceRequestDelete {
                errors: vec![invoice_err(clean_db_err_msg(e.to_string()))],
                invoice: None,
            }),
        }
    }

    /// Retry an event delivery (Django `eventDeliveryRetry`).
    async fn event_delivery_retry(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<GqlEventDeliveryRetry> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let (typ, raw) = match crate::common::split_gid(&id.0) {
            Some(p) => p,
            None => {
                return Ok(GqlEventDeliveryRetry {
                    delivery: None,
                    errors: vec![gen::WebhookError {
                        field: Some("id".into()),
                        message: Some(format!("Invalid ID: {}. Expected: EventDelivery.", id.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                    }],
                });
            }
        };
        if typ != "EventDelivery" {
            return Ok(GqlEventDeliveryRetry {
                delivery: None,
                errors: vec![gen::WebhookError {
                    field: Some("id".into()),
                    message: Some(format!(
                        "Invalid ID: {}. Expected: EventDelivery, received: {typ}.",
                        id.0
                    )),
                    code: Some("GRAPHQL_ERROR".into()),
                }],
            });
        }
        let Ok(did) = raw.parse::<i32>() else {
            return Ok(GqlEventDeliveryRetry {
                delivery: None,
                errors: vec![gen::WebhookError {
                    field: Some("id".into()),
                    message: Some(format!("Invalid ID: {}. Expected: EventDelivery.", id.0)),
                    code: Some("GRAPHQL_ERROR".into()),
                }],
            });
        };
        if did <= 0 {
            return Ok(GqlEventDeliveryRetry {
                delivery: None,
                errors: vec![gen::WebhookError {
                    field: Some("id".into()),
                    message: Some(format!("Invalid ID: {}. Expected: EventDelivery.", id.0)),
                    code: Some("GRAPHQL_ERROR".into()),
                }],
            });
        }
        {
            use sea_orm::{ConnectionTrait, Statement};
            let active_row = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT 1 FROM core_eventdelivery d \
                     JOIN webhook_webhook w ON w.id = d.webhook_id \
                     JOIN app_app a ON a.id = w.app_id \
                     WHERE d.id = $1 AND a.removed_at IS NULL",
                    [did.into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if active_row.is_none() {
                return Ok(GqlEventDeliveryRetry {
                    delivery: None,
                    errors: vec![gen::WebhookError {
                        field: Some("id".into()),
                        message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                        code: Some("NOT_FOUND".into()),
                    }],
                });
            }
        }
        match saleor_rustify_db::webhooks::retry_delivery(db, did).await {
            Ok(v) => Ok(GqlEventDeliveryRetry {
                delivery: Some(delivery_view(&v)),
                errors: vec![],
            }),
            Err(e) => Ok(GqlEventDeliveryRetry {
                delivery: None,
                errors: vec![gen::WebhookError {
                    field: Some("id".into()),
                    message: Some(e.to_string()),
                    code: Some(crate::common::infer_error_code(&e.to_string()).to_string()),
                }],
            }),
        }
    }

    /// Manually trigger a webhook (Django `webhookTrigger`).
    async fn webhook_trigger(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "objectId")] object_id: ID,
        #[graphql(name = "webhookId")] webhook_id: ID,
    ) -> Result<GqlWebhookTrigger> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let wid = saleor_rustify_db::catalog::parse_gid(&webhook_id.0).unwrap_or(-1);
        match saleor_rustify_db::webhooks::trigger_manual(db, wid, &object_id.0).await {
            Ok(v) => Ok(GqlWebhookTrigger {
                delivery: Some(delivery_view(&v)),
                errors: vec![],
            }),
            Err(e) => Ok(GqlWebhookTrigger {
                delivery: None,
                errors: vec![GqlWebhookTriggerError {
                    field: None,
                    message: Some(e.to_string()),
                    code: None,
                }],
            }),
        }
    }

    /// Bulk order import (Django `orderBulkCreate`, migration path): up to
    /// 50 orders, each validated independently; stock decrements when free
    /// stock covers the line (Django UPDATE policy).
    async fn order_bulk_create(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "errorPolicy")] error_policy: Option<gen::ErrorPolicyEnum>,
        orders: Vec<gen::OrderBulkCreateInput>,
        #[graphql(name = "stockUpdatePolicy")] stock_update_policy: Option<
            gen::StockUpdatePolicyEnum,
        >,
    ) -> Result<GqlOrderBulkCreate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let _ = error_policy;
        let _ = stock_update_policy;
        if orders.len() > 50 {
            return Ok(GqlOrderBulkCreate {
                count: Some(0),
                results: vec![],
                errors: vec![oerr("at most 50 orders per call".into())],
            });
        }
        let mut results = vec![];
        for o in &orders {
            if let Ok((ch_id, _)) = saleor_rustify_db::catalog::channel_info(db, &o.channel).await {
                if let Err(err) = crate::account::require_channel_access(ctx, db, ch_id).await {
                    results.push(GqlOrderBulkCreateResult {
                        order: None,
                        errors: vec![oerr(err.message)],
                    });
                    continue;
                }
            }
            match bulk_order_from(db, o).await {
                Ok(import) => {
                    match saleor_rustify_db::order_import::import_order(db, &import, opt_uid(uid))
                        .await
                    {
                        Ok(oid) => {
                            results.push(GqlOrderBulkCreateResult {
                                order: order_view(db, oid).await?,
                                errors: vec![],
                            });
                        }
                        Err(e) => results.push(GqlOrderBulkCreateResult {
                            order: None,
                            errors: vec![oerr(clean_db_err_msg(e.to_string()))],
                        }),
                    }
                }
                Err(e) => results.push(GqlOrderBulkCreateResult {
                    order: None,
                    errors: vec![oerr(e)],
                }),
            }
        }
        let n = results.iter().filter(|r| r.errors.is_empty()).count() as i32;
        Ok(GqlOrderBulkCreate {
            count: Some(n),
            results,
            errors: vec![],
        })
    }

    /// Draft order create (Django `draftOrderCreate`): full input surface —
    /// customer, addresses, shipping method, voucher code, note, metadata.
    async fn draft_order_create(
        &self,
        ctx: &Context<'_>,
        input: gen::DraftOrderCreateInput,
    ) -> Result<gen::DraftOrderCreate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        if let Some(ch_id) = input
            .channel_id
            .as_ref()
            .and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0))
        {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        if input.voucher.is_some() && input.voucher_code.is_some() {
            return Ok(gen::DraftOrderCreate {
                errors: vec![gen::OrderError {
                    field: Some("voucher".into()),
                    message: Some("Cannot specify both voucher and voucherCode.".into()),
                    code: Some("INVALID".into()),
                    warehouse: None,
                    order_lines: vec![],
                    address_type: None,
                    promo_code_details: None,
                    variants: vec![],
                }],
                order: None,
            });
        }
        let is_voucher_id = input.voucher_code.is_none() && input.voucher.is_some();
        let resolved_voucher_code: Option<String> = if input.voucher_code.is_some() {
            input.voucher_code.clone()
        } else if let Some(ref vg) = input.voucher {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
            let vid = saleor_rustify_db::catalog::parse_gid(&vg.0).unwrap_or(-1);
            let first_code: Option<String> =
                saleor_rustify_db::entities::discount_vouchercode::Entity::find()
                    .filter(saleor_rustify_db::entities::discount_vouchercode::Column::VoucherId.eq(vid))
                    .order_by_asc(saleor_rustify_db::entities::discount_vouchercode::Column::CreatedAt)
                    .select_only()
                    .column(saleor_rustify_db::entities::discount_vouchercode::Column::Code)
                    .into_tuple::<String>()
                    .one(db)
                    .await
                    .ok()
                    .flatten();
            match first_code {
                Some(c) => Some(c),
                None => {
                    return Ok(gen::DraftOrderCreate {
                        errors: vec![gen::OrderError {
                            field: Some("voucher".into()),
                            message: Some("Voucher not found or has no active codes.".into()),
                            code: Some("INVALID_VOUCHER".into()),
                            warehouse: None,
                            order_lines: vec![],
                            address_type: None,
                            promo_code_details: Some(gen::PromoCodeRejectionDetails {
                                reason: Some("NOT_FOUND".into()),
                                min_spent: None,
                                min_checkout_items_quantity: None,
                            }),
                            variants: vec![],
                        }],
                        order: None,
                    });
                }
            }
        } else {
            None
        };
        match draft_create_from(db, &input, resolved_voucher_code, opt_uid(uid)).await {
            Ok(oid) => Ok(gen::DraftOrderCreate {
                errors: vec![],
                order: order_view(db, oid).await?,
            }),
            Err(e) => {
                let msg = clean_db_err_msg(e);
                let ml = msg.to_lowercase();
                let err = if ml.contains("voucher") {
                    let (field, code) = if is_voucher_id {
                        ("voucher", "INVALID_VOUCHER")
                    } else {
                        ("voucherCode", "INVALID_VOUCHER_CODE")
                    };
                    let reason = if ml.contains("expired") {
                        "EXPIRED"
                    } else if ml.contains("usage limit") || ml.contains("inactive") {
                        "USAGE_LIMIT_REACHED"
                    } else {
                        "NOT_FOUND"
                    };
                    gen::OrderError {
                        field: Some(field.into()),
                        message: Some(msg),
                        code: Some(code.into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: Some(gen::PromoCodeRejectionDetails {
                            reason: Some(reason.into()),
                            min_spent: None,
                            min_checkout_items_quantity: None,
                        }),
                        variants: vec![],
                    }
                } else {
                    oerr(msg)
                };
                Ok(gen::DraftOrderCreate {
                    errors: vec![err],
                    order: None,
                })
            }
        }
    }

    /// Draft order update (Django `draftOrderUpdate`): id xor externalReference.
    async fn draft_order_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
        input: gen::DraftOrderInput,
    ) -> Result<gen::DraftOrderUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = match resolve_order_id(db, id.as_ref(), external_reference.as_deref()).await {
            Ok(o) => o,
            Err(e) => {
                return Ok(gen::DraftOrderUpdate {
                    errors: vec![oerr(e)],
                    order: None,
                })
            }
        };
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let user_id = match input.user.as_ref() {
            Some(u) => Some(Some(user_id_of(&u.0)?)),
            None => None,
        };
        let (staff_uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        // Resolve deprecated `input.voucher` (ID) to a voucher code when `voucherCode` is omitted.
        let resolved_voucher_code: Option<Option<String>> = if input.voucher_code.is_some() {
            input.voucher_code.clone().map(Some)
        } else if let Some(ref vg) = input.voucher {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
            let vid = saleor_rustify_db::catalog::parse_gid(&vg.0).unwrap_or(-1);
            let first_code: Option<String> =
                saleor_rustify_db::entities::discount_vouchercode::Entity::find()
                    .filter(saleor_rustify_db::entities::discount_vouchercode::Column::VoucherId.eq(vid))
                    .order_by_asc(saleor_rustify_db::entities::discount_vouchercode::Column::CreatedAt)
                    .select_only()
                    .column(saleor_rustify_db::entities::discount_vouchercode::Column::Code)
                    .into_tuple::<String>()
                    .one(db)
                    .await
                    .ok()
                    .flatten();
            match first_code {
                Some(c) => Some(Some(c)),
                None => {
                    return Ok(gen::DraftOrderUpdate {
                        errors: vec![gen::OrderError {
                            field: Some("voucher".into()),
                            message: Some("Voucher not found or has no active codes.".into()),
                            code: Some("INVALID_VOUCHER".into()),
                            warehouse: None,
                            order_lines: vec![],
                            address_type: None,
                            promo_code_details: Some(gen::PromoCodeRejectionDetails {
                                reason: Some("NOT_FOUND".into()),
                                min_spent: None,
                                min_checkout_items_quantity: None,
                            }),
                            variants: vec![],
                        }],
                        order: None,
                    });
                }
            }
        } else {
            None
        };
        let is_voucher_id = input.voucher_code.is_none() && input.voucher.is_some();
        // discount (deprecated, no-effect in Django) → ignored honestly.
        let out = saleor_rustify_db::drafts::update_draft(
            db,
            oid,
            user_id,
            input.user_email.clone(),
            input.customer_note.clone(),
            input.billing_address.as_ref().map(addr_input),
            input.shipping_address.as_ref().map(addr_input),
            input
                .shipping_method
                .as_ref()
                .map(|m| saleor_rustify_db::catalog::parse_gid(&m.0)),
            resolved_voucher_code,
            input.redirect_url.clone(),
            input.external_reference.clone(),
            input.metadata.as_ref().map(meta_value),
            input.private_metadata.as_ref().map(meta_value),
            input.language_code.as_ref().map(|c| format!("{c:?}")),
            opt_uid(staff_uid),
        )
        .await;
        match out {
            Ok(_) => Ok(gen::DraftOrderUpdate {
                errors: vec![],
                order: order_view(db, oid).await?,
            }),
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let ml = msg.to_lowercase();
                let err = if ml.contains("voucher") {
                    let (field, code) = if is_voucher_id {
                        ("voucher", "INVALID_VOUCHER")
                    } else {
                        ("voucherCode", "INVALID_VOUCHER_CODE")
                    };
                    let reason = if ml.contains("expired") {
                        "EXPIRED"
                    } else if ml.contains("usage limit") || ml.contains("inactive") {
                        "USAGE_LIMIT_REACHED"
                    } else {
                        "NOT_FOUND"
                    };
                    gen::OrderError {
                        field: Some(field.into()),
                        message: Some(msg),
                        code: Some(code.into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: Some(gen::PromoCodeRejectionDetails {
                            reason: Some(reason.into()),
                            min_spent: None,
                            min_checkout_items_quantity: None,
                        }),
                        variants: vec![],
                    }
                } else {
                    oerr(msg)
                };
                Ok(gen::DraftOrderUpdate {
                    errors: vec![err],
                    order: None,
                })
            }
        }
    }

    /// Draft order delete (Django `draftOrderDelete`): id xor externalReference.
    async fn draft_order_delete(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
    ) -> Result<gen::DraftOrderDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let oid = match resolve_order_id(db, id.as_ref(), external_reference.as_deref()).await {
            Ok(o) => o,
            Err(e) => {
                return Ok(gen::DraftOrderDelete {
                    order: None,
                    errors: vec![gen::OrderError {
                        field: Some("id".into()),
                        message: Some(e),
                        code: Some("GRAPHQL_ERROR".into()),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    }],
                })
            }
        };
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        let deleted_order = order_view(db, oid).await?;
        match saleor_rustify_db::drafts::delete_draft(db, oid).await {
            Ok(()) => Ok(gen::DraftOrderDelete {
                order: deleted_order,
                errors: vec![],
            }),
            Err(e) => {
                let msg = clean_db_err_msg(e.to_string());
                let mut err = oerr(msg.clone());
                let ml = msg.to_lowercase();
                if ml.contains("not draft") || ml.contains("payments or transactions") {
                    err.field = Some("id".into());
                    err.code = Some("INVALID".into());
                }
                Ok(gen::DraftOrderDelete {
                    order: None,
                    errors: vec![err],
                })
            }
        }
    }

    /// Draft order complete (Django `draftOrderComplete`): allocate stock,
    /// flip to unfulfilled (or per channel), plume the placed event.
    async fn draft_order_complete(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<gen::DraftOrderComplete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        let (uid, _) = crate::account::requester(ctx, db)
            .await
            .unwrap_or((0, String::new()));
        let oid = parse_id(&id.0);
        if let Some(ch_id) = order_channel_id(db, oid).await {
            crate::account::require_channel_access(ctx, db, ch_id).await?;
        }
        match saleor_rustify_db::drafts::complete_draft(db, oid, opt_uid(uid)).await {
            Ok(_) => Ok(gen::DraftOrderComplete {
                order: order_view(db, oid).await?,
                errors: vec![],
            }),
            Err(e) => {
                let raw = clean_db_err_msg(e.to_string());
                let errors = raw
                    .split("\n---ERR---\n")
                    .filter(|s| !s.trim().is_empty())
                    .map(|part| {
                        let msg = clean_db_err_msg(part.trim().to_string());
                        let ml = msg.to_lowercase();
                        let mut err = oerr(msg.clone());
                        if ml.contains("not draft") {
                            err.field = Some("id".into());
                            err.code = Some("INVALID".into());
                        } else if ml.contains("inactive channel") {
                            err.field = Some("channel".into());
                            err.code = Some("CHANNEL_INACTIVE".into());
                        } else if ml.contains("shipping method is not applicable") {
                            err.field = Some("shipping".into());
                            err.code = Some("SHIPPING_METHOD_NOT_APPLICABLE".into());
                        } else if ml.contains("product unavailable for purchase") {
                            err.field = Some("lines".into());
                            err.code = Some("PRODUCT_UNAVAILABLE_FOR_PURCHASE".into());
                            if let Some(lid) = ml
                                .split("line ")
                                .nth(1)
                                .and_then(|s| s.split_whitespace().next())
                                .and_then(|s| uuid::Uuid::parse_str(s.trim()).ok())
                            {
                                err.order_lines = vec![ID(crate::common::gid("OrderLine", lid))];
                            }
                        } else if ml.contains("invalid voucher") {
                            err.field = Some("voucher".into());
                            err.code = Some("INVALID_VOUCHER".into());
                            let reason = if ml.contains("expired") {
                                "EXPIRED"
                            } else if ml.contains("usage limit") || ml.contains("inactive") {
                                "USAGE_LIMIT_REACHED"
                            } else if ml.contains("customer email required") {
                                "CUSTOMER_EMAIL_REQUIRED"
                            } else if ml.contains("not available on channel") {
                                "NOT_APPLICABLE"
                            } else {
                                "NOT_FOUND"
                            };
                            err.promo_code_details = Some(gen::PromoCodeRejectionDetails {
                                reason: Some(reason.into()),
                                min_spent: None,
                                min_checkout_items_quantity: None,
                            });
                        } else if ml.contains("not available in channel") {
                            err.field = Some("lines".into());
                            err.code = Some("NOT_AVAILABLE_IN_CHANNEL".into());
                            if let Some(vid) = ml
                                .split("variant ")
                                .nth(1)
                                .and_then(|s| s.split_whitespace().next())
                                .and_then(|s| s.parse::<i32>().ok())
                            {
                                err.variants = vec![ID(crate::common::gid("ProductVariant", vid))];
                            }
                        } else if ml.contains("insufficient stock") {
                            err.field = Some("lines".into());
                            err.code = Some("INSUFFICIENT_STOCK".into());
                            if let Some(lid) = ml
                                .split("line ")
                                .nth(1)
                                .and_then(|s| s.split(':').next())
                                .and_then(|s| uuid::Uuid::parse_str(s.trim()).ok())
                            {
                                err.order_lines = vec![ID(crate::common::gid("OrderLine", lid))];
                            }
                        }
                        err
                    })
                    .collect();
                Ok(gen::DraftOrderComplete {
                    order: None,
                    errors,
                })
            }
        }
    }

    /// Bulk draft delete (channel-checked, per-order guards; survivors always commit).
    async fn draft_order_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::DraftOrderBulkDelete> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        authorize(ctx, crate::context::MANAGE_ORDERS).await?;
        // Check channel access on EVERY targeted order before deleting any row.
        let mut parsed = Vec::with_capacity(ids.len());
        for i in &ids {
            let oid = parse_id(&i.0);
            if let Some(ch_id) = order_channel_id(db, oid).await {
                crate::account::require_channel_access(ctx, db, ch_id).await?;
            }
            parsed.push((i.0.clone(), oid));
        }
        let mut count = 0i32;
        let mut errors = vec![];
        for (raw_id, oid) in parsed {
            match saleor_rustify_db::drafts::delete_draft(db, oid).await {
                Ok(()) => count += 1,
                Err(e) => {
                    let msg = clean_db_err_msg(e.to_string());
                    let ml = msg.to_lowercase();
                    let code = if ml.contains("payments or transactions") || ml.contains("not draft") {
                        "INVALID".to_string()
                    } else {
                        crate::common::infer_error_code(&msg).to_string()
                    };
                    errors.push(gen::OrderError {
                        field: Some(raw_id),
                        message: Some(msg),
                        code: Some(code),
                        warehouse: None,
                        order_lines: vec![],
                        address_type: None,
                        promo_code_details: None,
                        variants: vec![],
                    });
                }
            }
        }
        Ok(gen::DraftOrderBulkDelete { count: Some(count), errors })
    }
}

/// Resolve an order by id xor externalReference (Django `by-id-or-ref`).
async fn resolve_order_id(
    db: &sea_orm::DatabaseConnection,
    id: Option<&ID>,
    external_reference: Option<&str>,
) -> std::result::Result<Uuid, String> {
    let has_id = id.is_some();
    let ext = external_reference.filter(|s| !s.trim().is_empty());
    if has_id && ext.is_some() {
        return Err("Argument 'id' cannot be combined with 'external_reference'".to_string());
    }
    if let Some(i) = id {
        let oid = parse_id(&i.0);
        if oid.is_nil() {
            return Err(format!("Invalid ID: {}.", i.0));
        }
        return Ok(oid);
    }
    if let Some(r) = ext {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        return saleor_rustify_db::entities::order_order::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::order_order::Column::Id)
            .filter(saleor_rustify_db::entities::order_order::Column::ExternalReference.eq(r))
            .into_tuple::<Uuid>()
            .one(db)
            .await
            .map_err(|e| e.to_string())?
            .ok_or_else(|| format!("Couldn't resolve to a node: {r}"));
    }
    Err("At least one of arguments is required: 'id', 'external_reference'.".to_string())
}

fn user_id_of(gid: &str) -> std::result::Result<i32, Error> {
    saleor_rustify_db::catalog::parse_gid(gid).ok_or_else(|| Error::new("bad user id"))
}

fn meta_value(items: &Vec<crate::common::MetadataInput>) -> serde_json::Value {
    let mut m = serde_json::Map::new();
    for i in items {
        m.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
    }
    serde_json::Value::Object(m)
}

/// Shared draft-create assembly (create input; update has no lines/channel).
async fn draft_create_from(
    db: &sea_orm::DatabaseConnection,
    input: &gen::DraftOrderCreateInput,
    resolved_voucher_code: Option<String>,
    actor_id: Option<i32>,
) -> std::result::Result<Uuid, String> {
    use sea_orm::{EntityTrait, QuerySelect};
    // Channel: explicit id wins, else default-channel.
    let (ch_id, ch_slug) = match input
        .channel_id
        .as_ref()
        .and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0))
    {
        Some(cid) => {
            let slug: Option<String> =
                saleor_rustify_db::entities::channel_channel::Entity::find_by_id(cid)
                    .select_only()
                    .column(saleor_rustify_db::entities::channel_channel::Column::Slug)
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| e.to_string())?
                    .unwrap_or(None);
            match slug {
                Some(s) => (cid, s),
                None => return Err("channel not found".to_string()),
            }
        }
        None => {
            let (cid, _cur) = saleor_rustify_db::catalog::channel_info(
                db,
                &saleor_rustify_db::catalog::fallback_channel_slug(),
            )
            .await
            .map_err(|e| e.to_string())?;
            let slug = saleor_rustify_db::catalog::channel_slug_for_id(db, cid)
                .await
                .map_err(|e| e.to_string())?;
            (cid, slug)
        }
    };
    // Customer: explicit user wins, else email (must resolve to someone).
    let (uid, email) = match input.user.as_ref() {
        Some(u) => {
            let id = user_id_of(&u.0).map_err(|e| e.message.clone())?;
            let em: Option<String> =
                saleor_rustify_db::entities::account_user::Entity::find_by_id(id)
                    .select_only()
                    .column(saleor_rustify_db::entities::account_user::Column::Email)
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| e.to_string())?
                    .unwrap_or(None);
            match em {
                Some(e) => (Some(id), input.user_email.clone().unwrap_or(e)),
                None => return Err("user not found".to_string()),
            }
        }
        None => match input
            .user_email
            .clone()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
        {
            Some(e) => (None, e),
            None => (None, String::new()),
        },
    };
    let mut lines = vec![];
    for l in input.lines.clone().unwrap_or_default() {
        let vid = saleor_rustify_db::catalog::parse_gid(&l.variant_id.0).unwrap_or(-1);
        if vid < 0 {
            return Err("bad variant id".to_string());
        }
        let custom = l
            .price
            .as_ref()
            .and_then(|p| p.0.parse::<rust_decimal::Decimal>().ok());
        lines.push(saleor_rustify_db::drafts::DraftLineInput {
            variant_id: vid,
            quantity: l.quantity,
            custom_price: custom,
            force_new_line: l.force_new_line.unwrap_or(false),
        });
    }
    let opts = saleor_rustify_db::drafts::DraftCreateOptions {
        user_id: uid,
        billing: input.billing_address.as_ref().map(addr_input),
        shipping: input.shipping_address.as_ref().map(addr_input),
        save_billing: input.save_billing_address.unwrap_or(false),
        save_shipping: input.save_shipping_address.unwrap_or(false),
        customer_note: input.customer_note.clone(),
        shipping_method_id: input
            .shipping_method
            .as_ref()
            .and_then(|m| saleor_rustify_db::catalog::parse_gid(&m.0)),
        voucher_code: resolved_voucher_code,
        redirect_url: input.redirect_url.clone(),
        external_reference: input.external_reference.clone(),
        metadata: input
            .metadata
            .as_ref()
            .map(meta_value)
            .unwrap_or(serde_json::Value::Object(Default::default())),
        private_metadata: input
            .private_metadata
            .as_ref()
            .map(meta_value)
            .unwrap_or(serde_json::Value::Object(Default::default())),
        language_code: input.language_code.as_ref().map(|c| format!("{c:?}")),
    };
    saleor_rustify_db::drafts::create_draft_full(db, ch_id, &ch_slug, &email, lines, opts, actor_id)
        .await
        .map(|v| v.id)
        .map_err(|e| e.to_string())
}

/// Order lines + fulfillment lines → money/stock items for the
/// refund/return flows.
async fn refund_items(
    db: &sea_orm::DatabaseConnection,
    order_lines: &Option<Vec<gen::OrderRefundLineInput>>,
    fulfillment_lines: &Option<Vec<gen::OrderRefundFulfillmentLineInput>>,
) -> std::result::Result<Vec<saleor_rustify_db::fulfillment::FulfillItem>, String> {
    use sea_orm::EntityTrait;
    let mut items = vec![];
    for l in order_lines.clone().unwrap_or_default() {
        items.push(saleor_rustify_db::fulfillment::FulfillItem {
            order_line_id: parse_id(&l.order_line_id.0),
            quantity: l.quantity,
            stock_id: None,
        });
    }
    for fl in fulfillment_lines.clone().unwrap_or_default() {
        let fid = saleor_rustify_db::catalog::parse_gid(&fl.fulfillment_line_id.0).unwrap_or(-1);
        let row = saleor_rustify_db::entities::order_fulfillmentline::Entity::find_by_id(fid)
            .one(db)
            .await
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "fulfillment line not found".to_string())?;
        items.push(saleor_rustify_db::fulfillment::FulfillItem {
            order_line_id: row.order_line_id,
            quantity: fl.quantity,
            stock_id: row.stock_id,
        });
    }
    Ok(items)
}

/// Same, for the return input shapes (superset with replace/reason).
async fn refund_items_return(
    db: &sea_orm::DatabaseConnection,
    order_lines: &Option<Vec<gen::OrderReturnLineInput>>,
    fulfillment_lines: &Option<Vec<gen::OrderReturnFulfillmentLineInput>>,
) -> std::result::Result<Vec<saleor_rustify_db::fulfillment::FulfillItem>, String> {
    use sea_orm::EntityTrait;
    let mut items = vec![];
    for l in order_lines.clone().unwrap_or_default() {
        items.push(saleor_rustify_db::fulfillment::FulfillItem {
            order_line_id: parse_id(&l.order_line_id.0),
            quantity: l.quantity,
            stock_id: None,
        });
    }
    for fl in fulfillment_lines.clone().unwrap_or_default() {
        let fid = saleor_rustify_db::catalog::parse_gid(&fl.fulfillment_line_id.0).unwrap_or(-1);
        let row = saleor_rustify_db::entities::order_fulfillmentline::Entity::find_by_id(fid)
            .one(db)
            .await
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "fulfillment line not found".to_string())?;
        items.push(saleor_rustify_db::fulfillment::FulfillItem {
            order_line_id: row.order_line_id,
            quantity: fl.quantity,
            stock_id: row.stock_id,
        });
    }
    Ok(items)
}

async fn order_currency(db: &sea_orm::DatabaseConnection, oid: Uuid) -> Result<String> {
    use sea_orm::{EntityTrait, QuerySelect};
    Ok(
        saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
            .select_only()
            .column(saleor_rustify_db::entities::order_order::Column::Currency)
            .into_tuple::<String>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .unwrap_or_else(|| "USD".to_string()),
    )
}

/// Invoice assembly (Django `Invoice` node: status/number/url + dates).
pub(crate) fn assemble_invoice(
    row: &saleor_rustify_db::entities::invoice_invoice::Model,
) -> gen::Invoice {
    gen::Invoice {
        private_metadata: crate::common::json_to_metadata_items(&row.private_metadata),
        metadata: crate::common::json_to_metadata_items(&row.metadata),
        status: Some(row.status.to_uppercase()),
        created_at: Some(row.created_at.into()),
        id: Some(ID(crate::common::gid("Invoice", row.id))),
        number: row.number.clone(),
        url: row.external_url.clone(),
        order: None,
    }
}

async fn order_invoices(db: &sea_orm::DatabaseConnection, oid: Uuid) -> Vec<gen::Invoice> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
    saleor_rustify_db::entities::invoice_invoice::Entity::find()
        .filter(saleor_rustify_db::entities::invoice_invoice::Column::OrderId.eq(Some(oid)))
        .order_by_asc(saleor_rustify_db::entities::invoice_invoice::Column::Id)
        .all(db)
        .await
        .unwrap_or_default()
        .iter()
        .map(assemble_invoice)
        .collect()
}

async fn resolve_order_discount_id(db: &sea_orm::DatabaseConnection, gid: &str) -> Uuid {
    let u = parse_id(gid);
    if !u.is_nil() {
        return u;
    }
    if let Some(old_id) = saleor_rustify_db::catalog::parse_gid(gid) {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        if let Ok(Some(found)) = saleor_rustify_db::entities::discount_orderdiscount::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::discount_orderdiscount::Column::Id)
            .filter(saleor_rustify_db::entities::discount_orderdiscount::Column::OldId.eq(old_id))
            .into_tuple::<Uuid>()
            .one(db)
            .await
        {
            return found;
        }
    }
    Uuid::nil()
}

async fn order_discount_channel_id(db: &sea_orm::DatabaseConnection, did: Uuid) -> Option<i32> {
    if did.is_nil() {
        return None;
    }
    use sea_orm::{EntityTrait, QuerySelect};
    let oid: Uuid = saleor_rustify_db::entities::discount_orderdiscount::Entity::find_by_id(did)
        .select_only()
        .column(saleor_rustify_db::entities::discount_orderdiscount::Column::OrderId)
        .into_tuple::<Option<Uuid>>()
        .one(db)
        .await
        .ok()
        .flatten()??;
    order_channel_id(db, oid).await
}

async fn order_channel_id(db: &sea_orm::DatabaseConnection, oid: Uuid) -> Option<i32> {
    use sea_orm::{EntityTrait, QuerySelect};
    saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
        .select_only()
        .column(saleor_rustify_db::entities::order_order::Column::ChannelId)
        .into_tuple::<i32>()
        .one(db)
        .await
        .ok()
        .flatten()
}

fn invoice_err(message: String) -> gen::InvoiceError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = crate::common::infer_error_field(&message);
    gen::InvoiceError {
        field,
        message: Some(message),
        code: Some(code),
    }
}

fn build_note_event(eid: i32, etype: &str, message: Option<String>) -> gen::OrderEvent {
    gen::OrderEvent {
        id: Some(ID(crate::common::gid("OrderEvent", eid))),
        date: Some(chrono::Utc::now()),
        r#type: Some(etype.to_string()),
        user: None,
        app: None,
        message,
        email: None,
        email_type: None,
        amount: None,
        quantity: None,
        composed_id: None,
        order_number: None,
        invoice_number: None,
        lines: vec![],
        warehouse: None,
        transaction_reference: None,
        shipping_costs_included: None,
        related_order: None,
        related: None,
        discount: None,
        payment_id: None,
        payment_gateway: None,
        oversold_items: vec![],
        fulfilled_items: vec![],
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderAddNote")]
pub struct GqlOrderAddNoteLegacy {
    pub order: Option<gen::Order>,
    pub event: Option<gen::OrderEvent>,
    pub errors: Vec<gen::OrderError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "InvoiceCreate")]
pub struct GqlInvoiceCreate {
    pub errors: Vec<gen::InvoiceError>,
    pub invoice: Option<gen::Invoice>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "InvoiceUpdate")]
pub struct GqlInvoiceUpdate {
    pub errors: Vec<gen::InvoiceError>,
    pub invoice: Option<gen::Invoice>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "InvoiceDelete")]
pub struct GqlInvoiceDelete {
    pub errors: Vec<gen::InvoiceError>,
    pub invoice: Option<gen::Invoice>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "InvoiceRequestDelete")]
pub struct GqlInvoiceRequestDelete {
    pub errors: Vec<gen::InvoiceError>,
    pub invoice: Option<gen::Invoice>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "EventDeliveryRetry")]
pub struct GqlEventDeliveryRetry {
    pub delivery: Option<gen::EventDelivery>,
    pub errors: Vec<gen::WebhookError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookTrigger")]
pub struct GqlWebhookTrigger {
    pub delivery: Option<gen::EventDelivery>,
    pub errors: Vec<GqlWebhookTriggerError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "WebhookTriggerError")]
pub struct GqlWebhookTriggerError {
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
}

/// Delivery row → node (attempts render via the attempts connection).
pub(crate) fn delivery_view(v: &saleor_rustify_db::webhooks::DeliveryView) -> gen::EventDelivery {
    gen::EventDelivery {
        id: Some(ID(crate::common::gid("EventDelivery", v.id))),
        created_at: None,
        status: Some(v.status.to_uppercase()),
        event_type: Some(v.event_type.clone()),
    }
}

/// Customer email for an invoice's order (send-notification recipient).
async fn invoice_order_email(
    db: &sea_orm::DatabaseConnection,
    iid: i32,
) -> std::result::Result<String, String> {
    use sea_orm::{EntityTrait, QuerySelect};
    let oid: Option<uuid::Uuid> =
        saleor_rustify_db::entities::invoice_invoice::Entity::find_by_id(iid)
            .select_only()
            .column(saleor_rustify_db::entities::invoice_invoice::Column::OrderId)
            .into_tuple()
            .one(db)
            .await
            .map_err(|e| e.to_string())?
            .unwrap_or(None);
    let oid = oid.ok_or_else(|| "invoice has no order".to_string())?;
    saleor_rustify_db::entities::order_order::Entity::find_by_id(oid)
        .select_only()
        .column(saleor_rustify_db::entities::order_order::Column::UserEmail)
        .into_tuple::<String>()
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "order not found".to_string())
}

async fn order_events(db: &sea_orm::DatabaseConnection, oid: Uuid) -> Vec<gen::OrderEvent> {
    match order_events_res(db, oid).await {
        Ok(v) => v,
        Err(e) => {
            eprintln!("order_events({oid}) failed: {e:?}");
            vec![]
        }
    }
}

fn map_email_type(raw: &str) -> String {
    match raw.to_lowercase().as_str() {
        "payment" => "PAYMENT_CONFIRMATION".to_string(),
        "order_confirmation" => "ORDER_CONFIRMATION".to_string(),
        "fulfillment" => "FULFILLMENT_CONFIRMATION".to_string(),
        "digital_links" => "DIGITAL_LINKS".to_string(),
        "shipping_confirmation" => "SHIPPING_CONFIRMATION".to_string(),
        "order_cancel" => "ORDER_CANCEL".to_string(),
        "order_refund" => "ORDER_REFUND".to_string(),
        "tracking_updated" => "TRACKING_UPDATED".to_string(),
        "confirmed" => "CONFIRMED".to_string(),
        other => other.to_uppercase(),
    }
}

async fn order_events_res(
    db: &sea_orm::DatabaseConnection,
    oid: Uuid,
) -> Result<Vec<gen::OrderEvent>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
    let rows = saleor_rustify_db::entities::order_orderevent::Entity::find()
        .filter(saleor_rustify_db::entities::order_orderevent::Column::OrderId.eq(oid))
        .order_by_asc(saleor_rustify_db::entities::order_orderevent::Column::Date)
        .order_by_asc(saleor_rustify_db::entities::order_orderevent::Column::Id)
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut out = Vec::with_capacity(rows.len());
    for r in rows {
        let p = &r.parameters;
        let s = |k: &str| p.get(k).and_then(|v| v.as_str()).map(|x| x.to_string());
        let f = |k: &str| {
            p.get(k).and_then(|v| {
                v.as_f64()
                    .or_else(|| v.as_str().and_then(|x| x.parse::<f64>().ok()))
            })
        };
        let qty = p.get("quantity").and_then(|v| {
            v.as_i64()
                .or_else(|| v.as_str().and_then(|x| x.parse::<i64>().ok()))
        });
        let user = match r.user_id {
            Some(uid) => crate::account::assemble_user(db, uid, &uid.to_string()).await.ok(),
            None => None,
        };
        let app = match r.app_id {
            Some(aid) => crate::apps::mini_app(db, aid).await.ok().flatten(),
            None => None,
        };
        let warehouse = match s("warehouse").and_then(|w| w.parse::<Uuid>().ok()) {
            Some(wid) => saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(wid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .map(|w| gen::Warehouse {
                    id: Some(ID(crate::common::gid("Warehouse", w.id))),
                    private_metadata: vec![],
                    metadata: crate::common::json_to_metadata_items(&w.metadata),
                    name: Some(w.name),
                    slug: Some(w.slug),
                    email: Some(w.email),
                    is_private: Some(w.is_private),
                    address: None,
                    click_and_collect_option: Some(
                        w.click_and_collect_option.to_uppercase(),
                    ),
                    company_name: None,
                    external_reference: w.external_reference,
                }),
            None => None,
        };
        let related_order = match p.get("order_id").or_else(|| p.get("related_order_pk")) {
            Some(v) => {
                let target_oid: Option<Uuid> = v
                    .as_str()
                    .and_then(|st| st.parse::<Uuid>().ok())
                    .or_else(|| None);
                let found_oid = match target_oid {
                    Some(u) => Some(u),
                    None => match v
                        .as_i64()
                        .or_else(|| v.as_str().and_then(|st| st.parse::<i64>().ok()))
                    {
                        Some(old_num) => {
                            saleor_rustify_db::entities::order_order::Entity::find()
                                .filter(
                                    saleor_rustify_db::entities::order_order::Column::Number
                                        .eq(old_num as i32),
                                )
                                .one(db)
                                .await
                                .map_err(|e| Error::new(e.to_string()))?
                                .map(|o| o.id)
                        }
                        None => None,
                    },
                };
                match found_oid {
                    Some(rel_oid) => {
                        match saleor_rustify_db::order_store::get_order_rows(db, rel_oid)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                        {
                            Some((rh, _)) => Some(Box::new(gen::Order {
                                id: Some(ID(crate::common::gid("Order", rh.id))),
                                private_metadata: vec![],
                                metadata: vec![],
                                created: Some(rh.created_at.into()),
                                updated_at: None,
                                status: Some(rh.status.replace(' ', "_").to_uppercase()),
                                user: None,
                                billing_address: None,
                                shipping_address: None,
                                shipping_method_name: None,
                                collection_point_name: None,
                                channel: None,
                                fulfillments: vec![],
                                lines: vec![],
                                actions: vec![],
                                shipping_methods: vec![],
                                invoices: vec![],
                                number: Some(rh.number.to_string()),
                                is_paid: None,
                                payment_status: None,
                                authorize_status: None,
                                charge_status: None,
                                transactions: vec![],
                                payments: vec![],
                                total: None,
                                undiscounted_total: None,
                                shipping_method: None,
                                shipping_price: None,
                                voucher: None,
                                voucher_code: None,
                                gift_cards: vec![],
                                customer_note: None,
                                subtotal: None,
                                total_authorized: None,
                                total_charged: None,
                                total_canceled: None,
                                events: vec![],
                                external_reference: None,
                                origin: None,
                                redirect_url: None,
                                shipping_tax_class: None,
                                shipping_tax_class_name: None,
                                shipping_tax_class_metadata: vec![],
                                shipping_tax_class_private_metadata: vec![],
                                total_captured: None,
                                weight: None,
                                tracking_client_id: None,
                                language_code: None,
                                tax_exemption: None,
                                total_balance: None,
                                user_email: None,
                                is_shipping_required: None,
                                delivery_method: None,
                                discounts: vec![],
                                display_gross_prices: None,
                                granted_refunds: vec![],
                                total_granted_refund: None,
                                total_refunded: None,
                                total_refund_pending: None,
                                total_authorize_pending: None,
                                total_charge_pending: None,
                                total_cancel_pending: None,
                                total_remaining_grant: None,
                                available_shipping_methods: vec![],
                                can_finalize: None,
                                original: None,
                                errors: vec![],
                                status_display: None,
                                payment_status_display: None,
                            })),
                            None => None,
                        }
                    }
                    None => None,
                }
            }
            None => None,
        };
        let related = match r.related_id {
            Some(rid) => saleor_rustify_db::entities::order_orderevent::Entity::find_by_id(rid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .map(|re| {
                    let rp = &re.parameters;
                    let rs = |k: &str| rp.get(k).and_then(|v| v.as_str()).map(|x| x.to_string());
                    Box::new(gen::OrderEvent {
                        id: Some(ID(crate::common::gid("OrderEvent", re.id))),
                        date: Some(re.date.with_timezone(&chrono::Utc)),
                        r#type: Some(re.r#type.to_uppercase()),
                        user: None,
                        app: None,
                        message: rs("message"),
                        email: rs("email"),
                        email_type: rs("email_type").map(|x| map_email_type(&x)),
                        amount: None,
                        quantity: rp.get("quantity").and_then(|v| {
                            v.as_i64()
                                .or_else(|| v.as_str().and_then(|x| x.parse::<i64>().ok()))
                        }).map(|x| x as i32),
                        composed_id: rs("composed_id"),
                        order_number: rs("order_number"),
                        invoice_number: rs("invoice_number"),
                        lines: vec![],
                        warehouse: None,
                        transaction_reference: rs("transaction_reference"),
                        shipping_costs_included: None,
                        related_order: None,
                        related: None,
                        discount: None,
                        payment_id: rs("payment_id"),
                        payment_gateway: rs("payment_gateway"),
                        oversold_items: vec![],
                        fulfilled_items: vec![],
                    })
                }),
            None => None,
        };
        let mut lines = vec![];
        let mut fulfilled_items = vec![];
        if let Some(arr) = p.get("lines").and_then(|v| v.as_array()) {
            for entry in arr {
                let lqty = entry
                    .get("quantity")
                    .and_then(|v| {
                        v.as_i64()
                            .or_else(|| v.as_str().and_then(|x| x.parse::<i64>().ok()))
                    })
                    .map(|x| x as i32);
                let item_name = entry
                    .get("item")
                    .and_then(|v| v.as_str())
                    .map(|x| x.to_string());
                let line_pk = entry
                    .get("line_pk")
                    .and_then(|v| v.as_str())
                    .and_then(|st| st.parse::<Uuid>().ok());
                let ol_opt = match line_pk {
                    Some(lid) => {
                        match saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lid)
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                        {
                            Some(ref ol) => Some(to_gen_order_line(db, ol).await),
                            None => None,
                        }
                    }
                    None => None,
                };
                lines.push(gen::OrderEventOrderLineObject {
                    quantity: lqty,
                    order_line: ol_opt.clone(),
                    item_name,
                    discount: None,
                });
                if r.r#type == "fulfillment_fulfilled_items" {
                    fulfilled_items.push(gen::FulfillmentLine {
                        id: None,
                        quantity: lqty,
                        order_line: ol_opt,
                        reason: None,
                        reason_reference: None,
                    });
                }
            }
        }
        out.push(gen::OrderEvent {
            id: Some(ID(crate::common::gid("OrderEvent", r.id))),
            date: Some(r.date.with_timezone(&chrono::Utc)),
            r#type: Some(r.r#type.to_uppercase()),
            user,
            app,
            message: s("message"),
            email: s("email"),
            email_type: s("email_type").map(|x| map_email_type(&x)),
            amount: f("amount"),
            quantity: qty.map(|x| x as i32),
            composed_id: s("composed_id"),
            order_number: s("order_number"),
            invoice_number: s("invoice_number"),
            lines,
            warehouse,
            transaction_reference: s("transaction_reference"),
            shipping_costs_included: p.get("shipping_costs_included").and_then(|v| v.as_bool()),
            related_order,
            related,
            discount: None,
            payment_id: s("payment_id"),
            payment_gateway: s("payment_gateway"),
            oversold_items: p
                .get("oversold_items")
                .and_then(|v| v.as_array())
                .map(|a| {
                    a.iter()
                        .filter_map(|x| x.as_str().map(|s| s.to_string()))
                        .collect()
                })
                .unwrap_or_default(),
            fulfilled_items,
        });
    }
    Ok(out)
}

async fn order_granted_refunds_for_order(
    db: &sea_orm::DatabaseConnection,
    oid: Uuid,
    currency: &str,
) -> Vec<gen::OrderGrantedRefund> {
    match order_granted_refunds_res(db, oid, currency, None, false).await {
        Ok(v) => v,
        Err(e) => {
            eprintln!("order_granted_refunds_for_order({oid}) failed: {e:?}");
            vec![]
        }
    }
}

async fn order_granted_refunds_res(
    db: &sea_orm::DatabaseConnection,
    oid: Uuid,
    currency: &str,
    requester_uid: Option<i32>,
    can_see_users: bool,
) -> Result<Vec<gen::OrderGrantedRefund>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
    let rows = saleor_rustify_db::entities::order_ordergrantedrefund::Entity::find()
        .filter(saleor_rustify_db::entities::order_ordergrantedrefund::Column::OrderId.eq(oid))
        .order_by_asc(saleor_rustify_db::entities::order_ordergrantedrefund::Column::Id)
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut out = Vec::with_capacity(rows.len());
    for r in &rows {
        out.push(build_granted_refund_gen(db, r, currency, requester_uid, can_see_users).await?);
    }
    Ok(out)
}

async fn build_granted_refund_gen(
    db: &sea_orm::DatabaseConnection,
    r: &saleor_rustify_db::entities::order_ordergrantedrefund::Model,
    currency: &str,
    requester_uid: Option<i32>,
    can_see_users: bool,
) -> Result<gen::OrderGrantedRefund> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
    let line_rows = saleor_rustify_db::entities::order_ordergrantedrefundline::Entity::find()
        .filter(
            saleor_rustify_db::entities::order_ordergrantedrefundline::Column::GrantedRefundId
                .eq(r.id),
        )
        .order_by_asc(saleor_rustify_db::entities::order_ordergrantedrefundline::Column::Id)
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut lines = Vec::with_capacity(line_rows.len());
    for lr in line_rows {
        let ol = saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lr.order_line_id)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let line_reason_ref = match lr.reason_reference_id {
            Some(pid) => saleor_rustify_db::entities::page_page::Entity::find_by_id(pid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .as_ref()
                .map(mini_page_from),
            None => None,
        };
        lines.push(gen::OrderGrantedRefundLine {
            id: Some(ID(crate::common::gid("OrderGrantedRefundLine", lr.id))),
            quantity: Some(lr.quantity),
            order_line: match ol {
                Some(ref l) => Some(to_gen_order_line(db, l).await),
                None => None,
            },
            reason: lr.reason.clone(),
            reason_reference: line_reason_ref,
        });
    }
    let reason_reference = match r.reason_reference_id {
        Some(pid) => saleor_rustify_db::entities::page_page::Entity::find_by_id(pid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .as_ref()
            .map(mini_page_from),
        None => None,
    };
    let user = match r.user_id {
        Some(uid) if can_see_users || requester_uid == Some(uid) => {
            crate::account::assemble_user(db, uid, &uid.to_string()).await.ok()
        }
        _ => None,
    };
    let app = match r.app_id {
        Some(aid) => crate::apps::mini_app(db, aid).await.ok().flatten(),
        None => None,
    };
    let transaction = match r.transaction_item_id {
        Some(tid) => {
            let t_row =
                saleor_rustify_db::entities::payment_transactionitem::Entity::find_by_id(tid)
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
            match (t_row, crate::payment::assemble_item(db, tid).await) {
                (Some(tr), Ok(mut ti)) => {
                    // Saleor 3.20+ uses UUID token as TransactionItem global ID unless use_old_id.
                    ti.id = Some(ID(if tr.use_old_id {
                        crate::common::gid("TransactionItem", tr.id)
                    } else {
                        crate::common::gid("TransactionItem", tr.token)
                    }));
                    Some(ti)
                }
                _ => None,
            }
        }
        None => None,
    };
    let ev_rows = saleor_rustify_db::entities::payment_transactionevent::Entity::find()
        .filter(
            saleor_rustify_db::entities::payment_transactionevent::Column::RelatedGrantedRefundId
                .eq(Some(r.id)),
        )
        .order_by_asc(saleor_rustify_db::entities::payment_transactionevent::Column::Id)
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let transaction_events = ev_rows
        .into_iter()
        .map(|ev| gen::TransactionEvent {
            id: Some(ID(crate::common::gid("TransactionEvent", ev.id))),
            created_at: Some(ev.created_at.with_timezone(&chrono::Utc)),
            psp_reference: ev.psp_reference,
            message: ev.message,
            reason_reference: None,
            external_url: ev.external_url,
            amount: Some(to_gql_money(ev.amount_value, ev.currency)),
            r#type: Some(ev.r#type.to_uppercase()),
            created_by: None,
            idempotency_key: ev.idempotency_key,
        })
        .collect();
    Ok(gen::OrderGrantedRefund {
        id: Some(ID(crate::common::gid("OrderGrantedRefund", r.id))),
        created_at: Some(r.created_at.with_timezone(&chrono::Utc)),
        updated_at: Some(r.updated_at.with_timezone(&chrono::Utc)),
        amount: Some(to_gql_money(r.amount_value, currency.to_string())),
        reason: Some(r.reason.clone()),
        reason_reference,
        user,
        app,
        shipping_costs_included: Some(r.shipping_costs_included),
        lines,
        status: Some(r.status.to_uppercase()),
        transaction_events,
        transaction,
    })
}

/// Granted-refund decision → dashboard payload (lines embed full order lines).
async fn granted_refund_view(
    db: &sea_orm::DatabaseConnection,
    v: &saleor_rustify_db::granted_refunds::GrantView,
    currency: &str,
    requester_uid: Option<i32>,
    can_see_users: bool,
) -> Result<gen::OrderGrantedRefund> {
    use sea_orm::EntityTrait;
    if let Some(r) =
        saleor_rustify_db::entities::order_ordergrantedrefund::Entity::find_by_id(v.id)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
    {
        return build_granted_refund_gen(db, &r, currency, requester_uid, can_see_users).await;
    }
    Err(Error::new(format!("granted refund {} not found", v.id)))
}

fn grant_create_err(
    field: Option<&str>,
    message: impl Into<String>,
    code: &str,
    lines: Vec<gen::OrderGrantRefundCreateLineError>,
) -> gen::OrderGrantRefundCreateError {
    gen::OrderGrantRefundCreateError {
        field: field.map(|s| s.to_string()),
        message: Some(message.into()),
        code: Some(code.to_string()),
        lines,
    }
}

fn grant_update_err(
    field: Option<&str>,
    message: impl Into<String>,
    code: &str,
    add_lines: Vec<gen::OrderGrantRefundUpdateLineError>,
    remove_lines: Vec<gen::OrderGrantRefundUpdateLineError>,
) -> gen::OrderGrantRefundUpdateError {
    gen::OrderGrantRefundUpdateError {
        field: field.map(|s| s.to_string()),
        message: Some(message.into()),
        code: Some(code.to_string()),
        add_lines,
        remove_lines,
    }
}

fn grant_err(message: String) -> gen::OrderGrantRefundCreateError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = crate::common::infer_error_field(&message);
    gen::OrderGrantRefundCreateError {
        field,
        message: Some(message),
        code: Some(code),
        lines: vec![],
    }
}

fn grant_upd_err(message: String) -> gen::OrderGrantRefundUpdateError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = crate::common::infer_error_field(&message);
    gen::OrderGrantRefundUpdateError {
        field,
        message: Some(message),
        code: Some(code),
        add_lines: vec![],
        remove_lines: vec![],
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderBulkCreateResult")]
pub struct GqlOrderBulkCreateResult {
    pub order: Option<gen::Order>,
    pub errors: Vec<gen::OrderError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderBulkCreate")]
pub struct GqlOrderBulkCreate {
    pub count: Option<i32>,
    pub results: Vec<GqlOrderBulkCreateResult>,
    pub errors: Vec<gen::OrderError>,
}

fn bulk_addr(a: &gen::AddressInput) -> saleor_rustify_db::order_import::ImportAddress {
    saleor_rustify_db::order_import::ImportAddress {
        first_name: a.first_name.clone().unwrap_or_default(),
        last_name: a.last_name.clone().unwrap_or_default(),
        street1: a.street_address1.clone().unwrap_or_default(),
        street2: a.street_address2.clone().unwrap_or_default(),
        city: a.city.clone().unwrap_or_default(),
        postal_code: a.postal_code.clone().unwrap_or_default(),
        country: a
            .country
            .as_ref()
            .map(|c| format!("{c:?}"))
            .unwrap_or_default(),
        country_area: a.country_area.clone().unwrap_or_default(),
        phone: a.phone.clone().unwrap_or_default(),
        company_name: a.company_name.clone().unwrap_or_default(),
    }
}

/// Validate + convert one bulk order input.
async fn bulk_order_from(
    db: &sea_orm::DatabaseConnection,
    o: &gen::OrderBulkCreateInput,
) -> std::result::Result<saleor_rustify_db::order_import::ImportOrder, String> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    saleor_rustify_db::catalog::channel_info(db, &o.channel)
        .await
        .map_err(|e| e.to_string())?;
    if o.lines.is_empty() {
        return Err("order needs at least one line".to_string());
    }
    let (uid, email) = match o
        .user
        .id
        .as_ref()
        .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
    {
        Some(id) => {
            let em: Option<String> =
                saleor_rustify_db::entities::account_user::Entity::find_by_id(id)
                    .select_only()
                    .column(saleor_rustify_db::entities::account_user::Column::Email)
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| e.to_string())?
                    .unwrap_or(None);
            match em {
                Some(e) => (Some(id), o.user.email.clone().unwrap_or(e)),
                None => return Err("user not found".to_string()),
            }
        }
        None => {
            let em = o.user.email.clone().unwrap_or_default();
            if em.trim().is_empty() {
                return Err("user email is required".to_string());
            }
            let id: Option<i32> = saleor_rustify_db::entities::account_user::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::account_user::Column::Id)
                .filter(saleor_rustify_db::entities::account_user::Column::Email.eq(em.trim()))
                .into_tuple()
                .one(db)
                .await
                .map_err(|e| e.to_string())?
                .unwrap_or(None);
            (id, em)
        }
    };
    let mut lines = vec![];
    for l in &o.lines {
        let vid = match l
            .variant_id
            .as_ref()
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
        {
            Some(v) => Some(v),
            None => match l
                .variant_sku
                .as_ref()
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
            {
                Some(sku) => saleor_rustify_db::entities::product_productvariant::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                    .filter(
                        saleor_rustify_db::entities::product_productvariant::Column::Sku.eq(sku),
                    )
                    .into_tuple::<i32>()
                    .one(db)
                    .await
                    .map_err(|e| e.to_string())?,
                None => None,
            },
        };
        if l.quantity < 1 {
            return Err("line quantity must be positive".to_string());
        }
        if vid.is_none()
            && l.product_name
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .is_none()
        {
            return Err("The product name is required when no variant is provided.".to_string());
        }
        if l.unit_discount_type.is_some() != l.unit_discount_value.is_some() {
            return Err("Both unit_discount_type and unit_discount_value must be provided.".to_string());
        }
        if matches!(
            l.unit_discount_type,
            Some(gen::DiscountValueTypeEnum::PERCENTAGE)
        ) {
            if let Some(ref dv) = l.unit_discount_value {
                if let Ok(d) = dv.0.parse::<rust_decimal::Decimal>() {
                    if d > rust_decimal::Decimal::from(100) {
                        return Err("The discount value cannot be greater than 100%.".to_string());
                    }
                }
            }
        }
        lines.push(saleor_rustify_db::order_import::ImportLine {
            variant_id: vid,
            variant_sku: l.variant_sku.clone().or_else(|| l.product_sku.clone()),
            product_name: l.product_name.clone().unwrap_or_default(),
            variant_name: l.variant_name.clone().unwrap_or_default(),
            quantity: l.quantity,
            is_shipping_required: l.is_shipping_required,
            is_gift_card: l.is_gift_card,
            created_at: l.created_at.into(),
        });
    }
    let status = match o.status.as_ref() {
        Some(gen::OrderStatus::EXPIRED) => {
            return Err("Invalid order status.".to_string());
        }
        Some(gen::OrderStatus::DRAFT) => "draft",
        Some(gen::OrderStatus::UNCONFIRMED) => "unconfirmed",
        Some(gen::OrderStatus::PARTIALLYFULFILLED) => "partially_fulfilled",
        Some(gen::OrderStatus::PARTIALLYRETURNED) => "partially_returned",
        Some(gen::OrderStatus::RETURNED) => "returned",
        Some(gen::OrderStatus::FULFILLED) => "fulfilled",
        Some(gen::OrderStatus::CANCELED) => "canceled",
        _ => "unfulfilled",
    }
    .to_string();
    let mut fulfillments = vec![];
    let mut fulfilled_by_line = vec![0i32; lines.len()];
    for f in o.fulfillments.clone().unwrap_or_default() {
        let mut flines = vec![];
        for fl in f.lines.clone().unwrap_or_default() {
            if fl.order_line_index < 0 || (fl.order_line_index as usize) >= lines.len() {
                return Err(format!(
                    "Invalid order line index: {}.",
                    fl.order_line_index
                ));
            }
            if fl.quantity < 1 {
                return Err("Fulfillment line quantity must be positive.".to_string());
            }
            let idx = fl.order_line_index as usize;
            fulfilled_by_line[idx] += fl.quantity;
            if fulfilled_by_line[idx] > lines[idx].quantity {
                return Err(
                    "The quantity of fulfillment lines exceeds the quantity of the order line."
                        .to_string(),
                );
            }
            let wid = crate::common::parse_uuid_gid(&fl.warehouse.0)
                .ok_or_else(|| "bad warehouse id".to_string())?;
            flines.push(saleor_rustify_db::order_import::ImportFulfillmentLine {
                order_line_index: idx,
                quantity: fl.quantity,
                warehouse_id: wid,
            });
        }
        fulfillments.push(saleor_rustify_db::order_import::ImportFulfillment {
            tracking_code: f.tracking_code.clone().unwrap_or_default(),
            lines: flines,
        });
    }
    let mut transactions = vec![];
    for t in o.transactions.clone().unwrap_or_default() {
        let money = |m: &Option<gen::MoneyInput>| {
            m.as_ref()
                .and_then(|x| x.amount.0.parse::<rust_decimal::Decimal>().ok())
                .unwrap_or(rust_decimal::Decimal::ZERO)
        };
        transactions.push(saleor_rustify_db::order_import::ImportTransaction {
            currency: t
                .amount_charged
                .as_ref()
                .map(|m| m.currency.clone())
                .unwrap_or_else(|| o.currency.clone()),
            authorized: money(&t.amount_authorized),
            charged: money(&t.amount_charged),
            refunded: money(&t.amount_refunded),
            canceled: money(&t.amount_canceled),
        });
    }
    let meta = |m: &Option<Vec<crate::common::MetadataInput>>| {
        let mut map = serde_json::Map::new();
        for i in m.clone().unwrap_or_default() {
            map.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
        }
        serde_json::Value::Object(map)
    };
    Ok(saleor_rustify_db::order_import::ImportOrder {
        external_reference: o.external_reference.clone(),
        channel_slug: o.channel.clone(),
        created_at: o.created_at.into(),
        status,
        user_id: uid,
        user_email: email,
        billing: bulk_addr(&o.billing_address),
        shipping: o.shipping_address.as_ref().map(bulk_addr),
        currency: o.currency.clone(),
        metadata: meta(&o.metadata),
        private_metadata: meta(&o.private_metadata),
        customer_note: o.customer_note.clone().unwrap_or_default(),
        notes: o
            .notes
            .clone()
            .unwrap_or_default()
            .into_iter()
            .map(|n| saleor_rustify_db::order_import::ImportNote {
                message: n.message.clone(),
                user_id: None,
            })
            .collect(),
        language_code: format!("{:?}", o.language_code)
            .to_lowercase()
            .replace('_', "-"),
        weight: o
            .weight
            .as_ref()
            .and_then(|w| w.0.parse::<f64>().ok())
            .unwrap_or(0.0),
        redirect_url: o.redirect_url.clone(),
        lines,
        gift_cards: o.gift_cards.clone().unwrap_or_default(),
        voucher_code: o.voucher_code.clone(),
        discounts: o
            .discounts
            .clone()
            .unwrap_or_default()
            .into_iter()
            .map(|d| saleor_rustify_db::order_import::ImportDiscount {
                value_type: if matches!(d.value_type, gen::DiscountValueTypeEnum::PERCENTAGE) {
                    "percentage".to_string()
                } else {
                    "fixed".to_string()
                },
                value: d
                    .value
                    .0
                    .parse::<rust_decimal::Decimal>()
                    .unwrap_or(rust_decimal::Decimal::ZERO),
                reason: d.reason.clone(),
            })
            .collect(),
        fulfillments,
        transactions,
        invoices: o
            .invoices
            .clone()
            .unwrap_or_default()
            .into_iter()
            .map(|i| saleor_rustify_db::order_import::ImportInvoice {
                number: i.number.clone(),
                url: i.url.clone(),
            })
            .collect(),
        shipping_price: o
            .delivery_method
            .as_ref()
            .and_then(|d| d.shipping_price.as_ref())
            .and_then(|p| p.gross.0.parse::<rust_decimal::Decimal>().ok())
            .unwrap_or(rust_decimal::Decimal::ZERO),
        shipping_method_name: o
            .delivery_method
            .as_ref()
            .and_then(|d| d.shipping_method_name.clone()),
    })
}

pub(crate) async fn order_view(db: &sea_orm::DatabaseConnection, oid: Uuid) -> Result<Option<gen::Order>> {
    match saleor_rustify_db::order_store::get_order_rows(db, oid).await {
        Ok(Some((h, ls))) => Ok(Some(to_gen_order(db, &h, ls).await)),
        Ok(None) => Ok(None),
        Err(e) => Err(Error::new(e.to_string())),
    }
}

async fn line_order(
    db: &sea_orm::DatabaseConnection,
    lid: Uuid,
) -> std::result::Result<Uuid, String> {
    use sea_orm::{EntityTrait, QuerySelect};
    saleor_rustify_db::entities::order_orderline::Entity::find_by_id(lid)
        .select_only()
        .column(saleor_rustify_db::entities::order_orderline::Column::OrderId)
        .into_tuple::<Uuid>()
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "order line not found".to_string())
}

fn addr_input(a: &gen::AddressInput) -> saleor_rustify_db::order_ops::OrderAddressInput {
    saleor_rustify_db::order_ops::OrderAddressInput {
        first_name: a.first_name.clone().unwrap_or_default(),
        last_name: a.last_name.clone().unwrap_or_default(),
        street1: a.street_address1.clone().unwrap_or_default(),
        street2: a.street_address2.clone().unwrap_or_default(),
        city: a.city.clone().unwrap_or_default(),
        postal_code: a.postal_code.clone().unwrap_or_default(),
        country: a
            .country
            .as_ref()
            .map(|c| format!("{c:?}"))
            .unwrap_or_default(),
        country_area: a.country_area.clone().unwrap_or_default(),
        phone: a.phone.clone().unwrap_or_default(),
        company_name: a.company_name.clone().unwrap_or_default(),
        validation_skipped: a.skip_validation.unwrap_or(false),
    }
}

async fn authorize(ctx: &Context<'_>, perm: &str) -> Result<()> {
    // Was bearer-presence-only (perm ignored); now a real codename gate
    // (superusers bypass, so dashboard flows are unaffected).
    let _ = crate::account::require_perm(ctx, perm).await?;
    Ok(())
}
