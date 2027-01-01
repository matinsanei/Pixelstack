//! Commerce (channels/warehouses/taxes/shipping/promotions/pages/menus) —
//! slim read surface the Dashboard needs for dropdowns/filters/lists.

use async_graphql::*;

use crate::common::{GqlCountryDisplay, GqlStockSettings};
use crate::context::GqlContext;
use crate::gen;

#[derive(SimpleObject, Clone)]
pub struct GqlWarehouse { pub id: ID, pub name: String, pub slug: String }

#[derive(SimpleObject, Clone)]
pub struct GqlWarehouseEdge { pub node: GqlWarehouse, pub cursor: String }

#[derive(SimpleObject, Clone)]
pub struct GqlTaxType { pub description: Option<String>, #[graphql(name = "taxCode")] pub tax_code: Option<String> }

#[derive(SimpleObject, Clone)]
pub struct GqlStockEdge { pub node: Option<gen::Stock> }

#[derive(SimpleObject, Clone)]
pub struct GqlStockConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlStockEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: crate::common::PageInfo,
}

async fn warehouse_gen(db: &sea_orm::DatabaseConnection, wid: uuid::Uuid) -> Result<Option<gen::Warehouse>, String> {
    use sea_orm::EntityTrait;
    let Some(w) = saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(wid)
        .one(db).await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    let addr_row = saleor_rustify_db::entities::account_address::Entity::find_by_id(w.address_id)
        .one(db).await.map_err(|e| e.to_string())?;
    let mut g = crate::metadata::lit_warehouse(
        crate::common::gid("Warehouse", wid),
        crate::common::json_to_metadata_items(&w.metadata),
        crate::common::json_to_metadata_items(&w.private_metadata),
    );
    g.name = Some(w.name);
    g.slug = Some(w.slug);
    g.email = Some(w.email);
    g.is_private = Some(w.is_private);
    g.click_and_collect_option = Some(w.click_and_collect_option.to_uppercase());
    g.external_reference = w.external_reference;
    if let Some(a) = addr_row {
        g.company_name = Some(a.company_name.clone());
        g.address = Some(crate::order::GqlAddress {
            id: ID(crate::common::gid("Address", a.id)),
            city: a.city,
            city_area: a.city_area,
            company_name: a.company_name,
            country: crate::common::GqlCountryDisplay {
                code: a.country.clone(),
                country: crate::common::country_name(&a.country),
            },
            country_area: a.country_area,
            first_name: a.first_name,
            last_name: a.last_name,
            phone: if a.phone.is_empty() { None } else { Some(a.phone) },
            postal_code: a.postal_code,
            street_address_1: a.street_address_1,
            street_address_2: a.street_address_2,
            metadata: crate::common::json_to_metadata_items(&a.metadata),
            private_metadata: crate::common::json_to_metadata_items(&a.private_metadata),
            is_default_shipping_address: None,
            is_default_billing_address: None,
        });
    }
    Ok(Some(g))
}

async fn stock_node(db: &sea_orm::DatabaseConnection, sid: i32) -> Result<Option<gen::Stock>, String> {
    use sea_orm::{ConnectionTrait, EntityTrait, Statement};
    let row = saleor_rustify_db::entities::warehouse_stock::Entity::find_by_id(sid)
        .one(db).await.map_err(|e| e.to_string())?;
    let Some(s) = row else { return Ok(None) };
    let reserved: i64 = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT COALESCE(SUM(quantity_reserved), 0)::bigint AS qty \
             FROM warehouse_reservation \
             WHERE stock_id = $1 AND reserved_until > NOW()",
            [sid.into()],
        ))
        .await
        .map_err(|e| e.to_string())?
        .and_then(|r| r.try_get::<i64>("", "qty").ok())
        .unwrap_or(0);
    let pv_row = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT v.id, v.name, v.sku, p.id AS pid, p.name AS pname \
             FROM product_productvariant v \
             JOIN product_product p ON p.id = v.product_id \
             WHERE v.id = $1",
            [s.product_variant_id.into()],
        ))
        .await
        .map_err(|e| e.to_string())?;
    let product_variant = pv_row.and_then(|r| {
        let vid = r.try_get::<i32>("", "id").ok()?;
        let pid = r.try_get::<i32>("", "pid").ok()?;
        let mut prod = crate::metadata::lit_product(crate::common::gid("Product", pid), vec![], vec![]);
        prod.name = r.try_get::<String>("", "pname").ok();
        let mut pv = crate::metadata::lit_product_variant(crate::common::gid("ProductVariant", vid), vec![], vec![]);
        pv.name = r.try_get::<String>("", "name").ok();
        pv.sku = r.try_get::<Option<String>>("", "sku").ok().flatten();
        pv.product = Some(Box::new(prod));
        Some(Box::new(pv))
    });
    Ok(Some(gen::Stock {
        id: Some(ID(crate::common::gid("Stock", sid))),
        warehouse: warehouse_gen(db, s.warehouse_id).await?,
        quantity: Some(s.quantity),
        quantity_allocated: Some(s.quantity_allocated),
        quantity_reserved: Some(reserved as i32),
        product_variant,
    }))
}

async fn tax_config_node(db: &sea_orm::DatabaseConnection, tid: i32) -> Result<Option<gen::TaxConfiguration>, String> {
    use sea_orm::{ConnectionTrait, Statement};
    let row = db.query_one(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT t.id, t.channel_id, c.name AS channel_name, t.charge_taxes, t.tax_calculation_strategy, t.display_gross_prices, t.prices_entered_with_tax, t.tax_app_id, t.use_weighted_tax_for_shipping, t.metadata, t.private_metadata FROM tax_taxconfiguration t JOIN channel_channel c ON c.id = t.channel_id WHERE t.id = $1",
        [tid.into()],
    )).await.map_err(|e| e.to_string())?;
    let Some(r) = row else { return Ok(None) };
    let countries = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT country, charge_taxes, tax_calculation_strategy, display_gross_prices, tax_app_id, use_weighted_tax_for_shipping FROM tax_taxconfigurationpercountry WHERE tax_configuration_id = $1 ORDER BY country",
        [tid.into()],
    )).await.map_err(|e| e.to_string())?
    .into_iter().filter_map(|c| {
        let code = c.try_get::<String>("", "country").ok()?;
        Some(gen::TaxConfigurationPerCountry {
            country: Some(crate::common::GqlCountryDisplay { code: code.clone(), country: crate::common::country_name(&code) }),
            charge_taxes: c.try_get::<bool>("", "charge_taxes").ok(),
            tax_calculation_strategy: c.try_get::<Option<String>>("", "tax_calculation_strategy").ok().flatten(),
            display_gross_prices: c.try_get::<bool>("", "display_gross_prices").ok(),
            tax_app_id: c.try_get::<Option<String>>("", "tax_app_id").ok().flatten(),
            use_weighted_tax_for_shipping: c.try_get::<bool>("", "use_weighted_tax_for_shipping").ok(),
        })
    }).collect();
    let meta = |c: &str| {
        r.try_get::<serde_json::Value>("", c).ok()
            .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
    };
    let ch: i32 = r.try_get::<i32>("", "channel_id").map_err(|e| e.to_string())?;
    let mut channel = crate::metadata::lit_channel(crate::common::gid("Channel", ch), vec![], vec![]);
    channel.name = r.try_get::<String>("", "channel_name").ok();
    Ok(Some(gen::TaxConfiguration {
        id: Some(ID(crate::common::gid("TaxConfiguration", tid))),
        private_metadata: meta("private_metadata"),
        metadata: meta("metadata"),
        channel: Some(Box::new(channel)),
        charge_taxes: r.try_get::<bool>("", "charge_taxes").ok(),
        tax_calculation_strategy: r.try_get::<Option<String>>("", "tax_calculation_strategy").ok().flatten(),
        display_gross_prices: r.try_get::<bool>("", "display_gross_prices").ok(),
        prices_entered_with_tax: r.try_get::<bool>("", "prices_entered_with_tax").ok(),
        tax_app_id: r.try_get::<Option<String>>("", "tax_app_id").ok().flatten(),
        use_weighted_tax_for_shipping: r.try_get::<bool>("", "use_weighted_tax_for_shipping").ok(),
        countries,
    }))
}

async fn menu_item_node(db: &sea_orm::DatabaseConnection, mid: i32) -> Result<Option<gen::MenuItem>, String> {
    use saleor_rustify_db::entities::{menu_menu, menu_menuitem};
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
    let Some(m) = menu_menuitem::Entity::find_by_id(mid).one(db).await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    // Whole-menu fetch, tree built in memory (sync recursion — menus are tiny).
    let rows: Vec<(i32, Option<i32>, String, Option<String>, i32)> = menu_menuitem::Entity::find()
        .select_only()
        .column(menu_menuitem::Column::Id)
        .column(menu_menuitem::Column::ParentId)
        .column(menu_menuitem::Column::Name)
        .column(menu_menuitem::Column::Url)
        .column(menu_menuitem::Column::Level)
        .filter(menu_menuitem::Column::MenuId.eq(m.menu_id))
        .order_by_asc(menu_menuitem::Column::SortOrder)
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| e.to_string())?;
    let menu_name: Option<String> = menu_menu::Entity::find_by_id(m.menu_id)
        .one(db).await.map_err(|e| e.to_string())?.map(|x| x.name);
    let mut lit = crate::metadata::lit_menu(crate::common::gid("Menu", m.menu_id), vec![], vec![]);
    lit.name = menu_name;
    let menu = Some(Box::new(lit));
    fn build(
        id: i32,
        rows: &[(i32, Option<i32>, String, Option<String>, i32)],
        menu: &Option<Box<gen::Menu>>,
        depth: u8,
    ) -> Option<gen::MenuItem> {
        let (_, _, name, url, level) = rows.iter().find(|(i, _, _, _, _)| *i == id)?.clone();
        let mut children = vec![];
        if depth < 4 {
            for (kid, parent, _, _, _) in rows.iter() {
                if parent == &Some(id) {
                    if let Some(n) = build(*kid, rows, &None, depth + 1) {
                        children.push(Box::new(n));
                    }
                }
            }
        }
        let mut item = crate::metadata::lit_menu_item(crate::common::gid("MenuItem", id), vec![], vec![]);
        item.name = Some(name);
        item.url = url;
        item.level = Some(level);
        item.menu = menu.clone();
        item.children = children;
        Some(item)
    }
    Ok(build(mid, &rows, &menu, 0))
}

#[derive(SimpleObject, Clone)]
pub struct GqlMenuItemEdge { pub node: Option<gen::MenuItem> }

#[derive(SimpleObject, Clone)]
pub struct GqlMenuItemConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlMenuItemEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: crate::common::PageInfo,
}

#[derive(SimpleObject, Clone)]
pub struct GqlStockBulkResult {
    pub stock: Option<gen::Stock>,
    pub errors: Vec<gen::WarehouseError>,
    #[graphql(name = "variantExternalReference")]
    pub variant_external_reference: Option<String>,
    #[graphql(name = "warehouseExternalReference")]
    pub warehouse_external_reference: Option<String>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlStockBulkUpdate {
    pub count: i32,
    pub results: Vec<GqlStockBulkResult>,
    pub errors: Vec<gen::WarehouseError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlWarehouseZoneAssign {
    pub warehouse: Option<gen::Warehouse>,
    pub errors: Vec<gen::WarehouseError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlWarehouseZoneUnassign {
    pub warehouse: Option<gen::Warehouse>,
    pub errors: Vec<gen::WarehouseError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlGiftCardBalanceAdjust {
    #[graphql(name = "giftCard")]
    pub gift_card: Option<gen::GiftCard>,
    pub errors: Vec<gen::GiftCardError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlMenuItemDelete {
    #[graphql(name = "menuItem")]
    pub menu_item: Option<gen::MenuItem>,
    pub errors: Vec<gen::MenuError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlAssignNavigation {
    pub menu: Option<gen::Menu>,
    pub errors: Vec<gen::MenuError>,
}

#[derive(Union, Clone)]
pub enum GqlTaxSourceObject {
    Checkout(crate::checkout::GqlCheckout),
    Order(Box<gen::Order>),
}

#[derive(SimpleObject, Clone)]
pub struct GqlTaxExemptionManage {
    #[graphql(name = "taxableObject")]
    pub taxable_object: Option<GqlTaxSourceObject>,
    pub errors: Vec<GqlTaxExemptionManageError>,
}

fn werr(field: Option<String>, message: String) -> gen::WarehouseError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::WarehouseError { field, message: Some(message), code: Some(code), shipping_zones: vec![] }
}

fn gcerr(field: Option<String>, message: String) -> gen::GiftCardError {
    let low = message.to_lowercase();
    let (inferred_field, inferred_code) = if low.contains("cannot activate expired gift card")
        || low.contains("cannot resend expired gift card")
    {
        (Some("id".to_string()), "EXPIRED_GIFT_CARD".to_string())
    } else if low.contains("message is required") {
        (Some("message".to_string()), "REQUIRED".to_string())
    } else {
        (
            crate::common::infer_error_field(&message),
            crate::common::infer_error_code(&message).to_string(),
        )
    };
    let field = field.or(inferred_field);
    gen::GiftCardError { field, message: Some(message), code: Some(inferred_code) }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PromotionBulkDelete")]
pub struct GqlPromotionBulkDelete {
    pub count: Option<i32>,
    pub errors: Vec<gen::DiscountError>,
}

async fn resolve_sale_uuid(db: &sea_orm::DatabaseConnection, raw_id: &str) -> Result<Option<uuid::Uuid>, Error> {
    if let Some(u) = crate::common::parse_uuid_gid(raw_id) {
        return Ok(Some(u));
    }
    if let Some(old_id) = saleor_rustify_db::catalog::parse_gid(raw_id) {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        return saleor_rustify_db::entities::discount_promotion::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::discount_promotion::Column::Id)
            .filter(saleor_rustify_db::entities::discount_promotion::Column::OldSaleId.eq(old_id))
            .into_tuple::<uuid::Uuid>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()));
    }
    Ok(None)
}

fn promo_err_field_code(message: &str) -> (Option<String>, String) {
    let low = message.to_lowercase();
    if low.contains("external reference already exists") {
        (Some("externalReference".to_string()), "UNIQUE".to_string())
    } else if low.contains("cannot provide both cataloguepredicate and orderpredicate") {
        (Some("cataloguePredicate".to_string()), "INVALID".to_string())
    } else if low.contains("`order` predicate cannot be provided for promotion rule with `catalogue` predicate type")
        || low.contains("orderpredicate cannot be used with a catalogue promotion")
    {
        (Some("orderPredicate".to_string()), "INVALID".to_string())
    } else if low.contains("`catalogue` predicate cannot be provided for promotion rule with `order` predicate type")
        || low.contains("cataloguepredicate cannot be used with an order promotion")
    {
        (Some("cataloguePredicate".to_string()), "INVALID".to_string())
    } else if low.contains("cataloguepredicate is required") {
        (Some("cataloguePredicate".to_string()), "REQUIRED".to_string())
    } else if low.contains("gift reward rule cannot have rewardvalue.") {
        (Some("rewardValue".to_string()), "INVALID".to_string())
    } else if low.contains("gift reward rule cannot have rewardvaluetype.") {
        (Some("rewardValueType".to_string()), "INVALID".to_string())
    } else if low.contains("gifts is required") {
        (Some("gifts".to_string()), "REQUIRED".to_string())
    } else if low.contains("gift reward is only allowed for order promotions") {
        (Some("rewardType".to_string()), "INVALID".to_string())
    } else if low.contains("multiple currencies are not allowed for fixed reward value")
        || low.contains("multiple currencies are not allowed for price-based order predicate")
    {
        (Some("channels".to_string()), "MULTIPLE_CURRENCIES_NOT_ALLOWED".to_string())
    } else if low.contains("invalid price precision") {
        (Some("rewardValue".to_string()), "INVALID_PRECISION".to_string())
    } else if low.contains("percentage reward value must be between 0 and 100")
        || low.contains("reward value must be positive")
    {
        (Some("rewardValue".to_string()), "INVALID".to_string())
    } else if low.contains("end date cannot precede start date") {
        (Some("endDate".to_string()), "INVALID".to_string())
    } else if low.contains("name is required") || low.contains("name cannot be empty") {
        (Some("name".to_string()), "REQUIRED".to_string())
    } else {
        (
            crate::common::infer_error_field(message),
            crate::common::infer_error_code(message).to_string(),
        )
    }
}

fn validate_gift_variant_gids(gifts: &[ID]) -> std::result::Result<(), String> {
    for g in gifts {
        let ok = matches!(
            crate::common::split_gid(&g.0),
            Some((kind, pk)) if kind == "ProductVariant" && pk.parse::<i32>().is_ok()
        );
        if !ok {
            return Err(format!("Invalid ID: {}. Expected: ProductVariant.", g.0));
        }
    }
    Ok(())
}

fn discount_err(field: Option<String>, message: String) -> gen::DiscountError {
    let low = message.to_lowercase();
    let (inferred_field, inferred_code) = if low.contains("external reference already exists") {
        (Some("externalReference".to_string()), "UNIQUE".to_string())
    } else if low.contains("cannot be combined") {
        (Some("code".to_string()), "GRAPHQL_ERROR".to_string())
    } else if low.contains("duplicated promo codes") {
        (Some("codes".to_string()), "DUPLICATED_INPUT_ITEM".to_string())
    } else if low.contains("promo code already exists") {
        (Some("codes".to_string()), "ALREADY_EXISTS".to_string())
    } else if low.contains("reward value must be positive") {
        (Some("discountValue".to_string()), "INVALID".to_string())
    } else {
        (crate::common::infer_error_field(&message), crate::common::infer_error_code(&message).to_string())
    };
    let field = field.or(inferred_field);
    gen::DiscountError { field, message: Some(message), code: Some(inferred_code), channels: vec![], voucher_codes: vec![] }
}

fn reward_value_type_str(v: &gen::RewardValueTypeEnum) -> String {
    match v {
        gen::RewardValueTypeEnum::FIXED => "fixed".to_string(),
        gen::RewardValueTypeEnum::PERCENTAGE => "percentage".to_string(),
    }
}

fn reward_type_str(v: &gen::RewardTypeEnum) -> String {
    match v {
        gen::RewardTypeEnum::SUBTOTALDISCOUNT => "subtotal_discount".to_string(),
        gen::RewardTypeEnum::GIFT => "gift".to_string(),
    }
}

fn discount_value_type_str(v: &gen::DiscountValueTypeEnum) -> String {
    match v {
        gen::DiscountValueTypeEnum::FIXED => "fixed".to_string(),
        gen::DiscountValueTypeEnum::PERCENTAGE => "percentage".to_string(),
    }
}

/// Catalogue predicate → engine condition-dict JSON. Id-list leaves convert
/// exactly; other where-clauses narrow to their id lists (documented —
/// the engine only reads ids, so nothing it understands is lost).
fn catalogue_predicate_json(p: &gen::CataloguePredicateInput) -> serde_json::Value {
    use serde_json::{Map, Value};
    let mut o = Map::new();
    if let Some(a) = p.and.as_ref() {
        o.insert("AND".to_string(), Value::Array(a.iter().map(catalogue_predicate_json).collect()));
    }
    if let Some(r) = p.or.as_ref() {
        o.insert("OR".to_string(), Value::Array(r.iter().map(catalogue_predicate_json).collect()));
    }
    if let Some(ids) = p.variant_predicate.as_ref().and_then(|w| w.ids.clone()) {
        if !ids.is_empty() {
            o.insert("variantPredicate".to_string(), serde_json::json!({"ids": ids.iter().map(|i| i.0.clone()).collect::<Vec<_>>()}));
        }
    }
    if let Some(ids) = p.product_predicate.as_ref().and_then(|w| w.ids.clone()) {
        if !ids.is_empty() {
            o.insert("productPredicate".to_string(), serde_json::json!({"ids": ids.iter().map(|i| i.0.clone()).collect::<Vec<_>>()}));
        }
    }
    if let Some(ids) = p.category_predicate.as_ref().and_then(|w| w.ids.clone()) {
        if !ids.is_empty() {
            o.insert("categoryPredicate".to_string(), serde_json::json!({"ids": ids.iter().map(|i| i.0.clone()).collect::<Vec<_>>()}));
        }
    }
    if let Some(ids) = p.collection_predicate.as_ref().and_then(|w| w.ids.clone()) {
        if !ids.is_empty() {
            o.insert("collectionPredicate".to_string(), serde_json::json!({"ids": ids.iter().map(|i| i.0.clone()).collect::<Vec<_>>()}));
        }
    }
    Value::Object(o)
}

fn decimal_filter_json(f: &gen::DecimalFilterInput) -> serde_json::Value {
    use serde_json::{Map, Value};
    let mut o = Map::new();
    if let Some(e) = f.eq.as_ref() {
        o.insert("eq".to_string(), Value::String(e.0.clone()));
    }
    if let Some(one) = f.one_of.as_ref() {
        o.insert("oneOf".to_string(), Value::Array(one.iter().map(|v| Value::String(v.0.clone())).collect()));
    }
    if let Some(r) = f.range.as_ref() {
        let mut range = Map::new();
        if let Some(g) = r.gte.as_ref() {
            range.insert("gte".to_string(), Value::String(g.0.clone()));
        }
        if let Some(l) = r.lte.as_ref() {
            range.insert("lte".to_string(), Value::String(l.0.clone()));
        }
        o.insert("range".to_string(), Value::Object(range));
    }
    Value::Object(o)
}

fn discounted_object_json(w: &gen::DiscountedObjectWhereInput) -> serde_json::Value {
    use serde_json::{Map, Value};
    let mut o = Map::new();
    if let Some(a) = w.and.as_ref() {
        o.insert("AND".to_string(), Value::Array(a.iter().map(discounted_object_json).collect()));
    }
    if let Some(r) = w.or.as_ref() {
        o.insert("OR".to_string(), Value::Array(r.iter().map(discounted_object_json).collect()));
    }
    if let Some(b) = w.base_subtotal_price.as_ref() {
        o.insert("baseSubtotalPrice".to_string(), decimal_filter_json(b));
    }
    if let Some(b) = w.base_total_price.as_ref() {
        o.insert("baseTotalPrice".to_string(), decimal_filter_json(b));
    }
    Value::Object(o)
}

/// Order predicate → engine money-gate JSON (same keys the evaluator reads).
fn order_predicate_json(p: &gen::OrderPredicateInput) -> serde_json::Value {
    use serde_json::{Map, Value};
    let mut o = Map::new();
    if let Some(a) = p.and.as_ref() {
        o.insert("AND".to_string(), Value::Array(a.iter().map(order_predicate_json).collect()));
    }
    if let Some(r) = p.or.as_ref() {
        o.insert("OR".to_string(), Value::Array(r.iter().map(order_predicate_json).collect()));
    }
    if let Some(d) = p.discounted_object_predicate.as_ref() {
        o.insert("discountedObjectPredicate".to_string(), discounted_object_json(d));
    }
    Value::Object(o)
}

/// PromotionRuleInput (nested or top-level create shape) → db NewRule.
fn promo_rule_from(r: gen::PromotionRuleInput) -> Result<saleor_rustify_db::promo_writes::NewRule, Error> {
    Ok(saleor_rustify_db::promo_writes::NewRule {
        name: r.name.clone(),
        description: r.description.clone().unwrap_or(serde_json::Value::Null),
        catalogue_predicate: r.catalogue_predicate.as_ref().map(catalogue_predicate_json).unwrap_or(serde_json::Value::Object(Default::default())),
        order_predicate: r.order_predicate.as_ref().map(order_predicate_json).unwrap_or(serde_json::Value::Object(Default::default())),
        reward_value_type: r.reward_value_type.clone().map(|v| reward_value_type_str(&v)),
        reward_value: r.reward_value.clone().map(|v| v.0.parse::<rust_decimal::Decimal>()).transpose().map_err(|_| Error::new("bad reward value"))?,
        reward_type: r.reward_type.clone().map(|v| reward_type_str(&v)),
        channel_ids: r.channels.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect(),
        gift_variant_ids: r.gifts.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect(),
    })
}

/// Rule's promotion id (for update/delete payloads).
async fn actor_ids(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> (Option<i32>, Option<i32>) {
    match crate::account::requester(ctx, db).await {
        Ok((uid, _)) if uid > 0 => (Some(uid), None),
        _ => match crate::account::app_caller(ctx, db).await {
            Ok(aid) if aid > 0 => (None, Some(aid)),
            _ => (None, None),
        },
    }
}

async fn record_promo_event(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    promotion_id: uuid::Uuid,
    event_type: &str,
    parameters: serde_json::Value,
) {
    use sea_orm::{ActiveModelTrait, Set};
    let (user_id, app_id) = actor_ids(ctx, db).await;
    let _ = saleor_rustify_db::entities::discount_promotionevent::ActiveModel {
        id: Set(uuid::Uuid::new_v4()),
        date: Set(chrono::Utc::now().into()),
        r#type: Set(event_type.to_string()),
        parameters: Set(parameters),
        promotion_id: Set(promotion_id),
        user_id: Set(user_id),
        app_id: Set(app_id),
    }
    .insert(db)
    .await;
}

async fn rule_promotion(db: &sea_orm::DatabaseConnection, rid: uuid::Uuid) -> Result<uuid::Uuid, Error> {
    use sea_orm::{EntityTrait, QuerySelect};
    saleor_rustify_db::entities::discount_promotionrule::Entity::find_by_id(rid)
        .select_only()
        .column(saleor_rustify_db::entities::discount_promotionrule::Column::PromotionId)
        .into_tuple::<uuid::Uuid>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("promotion rule not found"))
}

/// One rule view out of a freshly assembled promotion.
async fn promotion_rule_view(
    db: &sea_orm::DatabaseConnection,
    pid: uuid::Uuid,
    rid: uuid::Uuid,
) -> Result<Option<gen::PromotionRule>, Error> {
    let promo = assemble_promotion(db, pid).await.map_err(Error::new)?;
    let want = crate::common::gid("PromotionRule", rid);
    Ok(promo.and_then(|p| p.rules.into_iter().find(|r| r.id.as_ref().map(|i| i.0 == want).unwrap_or(false))))
}

/// CatalogueInput → four id lists.
fn catalogue_ids(input: &gen::CatalogueInput) -> (Vec<i32>, Vec<i32>, Vec<i32>, Vec<i32>) {
    let ids = |v: &Option<Vec<ID>>| v.clone().unwrap_or_default().iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect::<Vec<_>>();
    (
        ids(&input.products),
        ids(&input.variants),
        ids(&input.categories),
        ids(&input.collections),
    )
}

/// VoucherInput → db NewVoucher (type inferred from catalogue assignment).
async fn voucher_from(input: gen::VoucherInput) -> std::result::Result<saleor_rustify_db::promo_writes::NewVoucher, String> {
    if input.code.as_deref().map(|s| !s.is_empty()).unwrap_or(false) && input.add_codes.is_some() {
        return Err("Argument 'code' cannot be combined with 'addCodes'.".to_string());
    }
    let products: Vec<i32> = input.products.clone().unwrap_or_default().iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
    let variants: Vec<i32> = input.variants.clone().unwrap_or_default().iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
    let categories: Vec<i32> = input.categories.clone().unwrap_or_default().iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
    let collections: Vec<i32> = input.collections.clone().unwrap_or_default().iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
    let mut codes: Vec<String> = input.add_codes.clone().unwrap_or_default();
    if let Some(c) = input.code.clone() {
        codes.push(c);
    }
    let voucher_type = match input.r#type {
        Some(gen::VoucherTypeEnum::ENTIREORDER) => "entire_order".to_string(),
        Some(gen::VoucherTypeEnum::SPECIFICPRODUCT) => "specific_product".to_string(),
        Some(gen::VoucherTypeEnum::SHIPPING) => "shipping".to_string(),
        None => saleor_rustify_db::promo_writes::infer_voucher_type(products.len(), variants.len(), categories.len(), collections.len()),
    };
    Ok(saleor_rustify_db::promo_writes::NewVoucher {
        name: input.name.clone(),
        voucher_type,
        discount_value_type: input.discount_value_type.clone().map(|v| discount_value_type_str(&v)).unwrap_or_else(|| "fixed".to_string()),
        products,
        variants,
        categories,
        collections,
        min_items: input.min_checkout_items_quantity,
        countries: input.countries.clone().unwrap_or_default(),
        apply_once_per_order: input.apply_once_per_order.unwrap_or(false),
        apply_once_per_customer: input.apply_once_per_customer.unwrap_or(false),
        only_for_staff: input.only_for_staff.unwrap_or(false),
        single_use: input.single_use.unwrap_or(false),
        usage_limit: input.usage_limit,
        start: input.start_date.map(|d| d.with_timezone(&chrono::Utc)).unwrap_or_else(chrono::Utc::now),
        end: input.end_date.map(|d| d.with_timezone(&chrono::Utc)),
        codes,
        listings: vec![],
        external_reference: input.external_reference.clone(),
    })
}

/// Currency for voucher listings: first channel's, else USD.
async fn listing_currency(db: &sea_orm::DatabaseConnection, listings: &[saleor_rustify_db::promo_writes::ChannelListingInput]) -> String {
    if let Some(l) = listings.first() {
        use sea_orm::{EntityTrait, QuerySelect};
        if let Ok(Some(cur)) = saleor_rustify_db::entities::channel_channel::Entity::find_by_id(l.channel_id)
            .select_only()
            .column(saleor_rustify_db::entities::channel_channel::Column::CurrencyCode)
            .into_tuple::<String>()
            .one(db)
            .await
        {
            return cur;
        }
    }
    "USD".to_string()
}

/// Voucher assembly (scalars + channel listings; catalogue connections stay
/// stubs — the mutations' payloads select header data, tabs refetch).
async fn assemble_voucher(db: &sea_orm::DatabaseConnection, vid: i32) -> Result<gen::Voucher, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let v = saleor_rustify_db::entities::discount_voucher::Entity::find_by_id(vid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("voucher not found"))?;
    let used: i64 = saleor_rustify_db::entities::discount_vouchercode::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::discount_vouchercode::Column::Used)
        .filter(saleor_rustify_db::entities::discount_vouchercode::Column::VoucherId.eq(vid))
        .into_tuple::<i32>()
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .into_iter()
        .map(i64::from)
        .sum();
    let listings = saleor_rustify_db::entities::discount_voucherchannellisting::Entity::find()
        .filter(saleor_rustify_db::entities::discount_voucherchannellisting::Column::VoucherId.eq(vid))
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut channel_listings = vec![];
    for l in listings {
        channel_listings.push(gen::VoucherChannelListing {
            id: Some(ID(crate::common::gid("VoucherChannelListing", l.id))),
            channel: None,
            discount_value: Some(l.discount_value.to_string().parse::<f64>().unwrap_or(0.0)),
            currency: Some(l.currency.clone()),
            min_spent: l.min_spent_amount.map(|a| crate::common::Money { amount: a.to_string().parse::<f64>().unwrap_or(0.0), currency: l.currency.clone(), fraction_digits: None }),
        });
    }
    let countries: Vec<crate::common::GqlCountryDisplay> = v
        .countries
        .split(',')
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|s| crate::common::GqlCountryDisplay { code: s.to_string(), country: crate::common::country_name(s) })
        .collect();
    Ok(gen::Voucher {
        id: Some(ID(crate::common::gid("Voucher", vid))),
        private_metadata: crate::common::json_to_metadata_items(&v.private_metadata),
        metadata: crate::common::json_to_metadata_items(&v.metadata),
        name: v.name.clone(),
        external_reference: v.external_reference.clone(),
        code: None,
        usage_limit: v.usage_limit,
        used: Some(used as i32),
        start_date: Some(v.start_date.into()),
        end_date: v.end_date.map(|d| d.into()),
        apply_once_per_order: Some(v.apply_once_per_order),
        apply_once_per_customer: Some(v.apply_once_per_customer),
        single_use: Some(v.single_use),
        only_for_staff: Some(v.only_for_staff),
        min_checkout_items_quantity: v.min_checkout_items_quantity,
        countries,
        discount_value_type: Some(v.discount_value_type.to_uppercase()),
        r#type: Some(v.r#type.to_uppercase()),
        channel_listings,
    })
}

/// Gift-card id gid → code lookup (mutations address cards by id; the
/// ledger addresses them by code).
async fn gift_card_code(db: &sea_orm::DatabaseConnection, gid: &str) -> std::result::Result<String, String> {
    let cid = saleor_rustify_db::catalog::parse_gid(gid).ok_or_else(|| "bad gift card id".to_string())?;
    use sea_orm::{EntityTrait, QuerySelect};
    saleor_rustify_db::entities::giftcard_giftcard::Entity::find_by_id(cid)
        .select_only()
        .column(saleor_rustify_db::entities::giftcard_giftcard::Column::Code)
        .into_tuple::<String>()
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "gift card not found".to_string())
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ShopFetchTaxRates")]
pub struct GqlShopFetchTaxRates {
    pub shop: Option<gen::Shop>,
    pub errors: Vec<gen::ShopError>,
}

fn merr(field: Option<String>, message: String) -> gen::MenuError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::MenuError { field, message: Some(message), code: Some(code) }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingPriceBulkDelete")]
pub struct GqlShippingPriceBulkDelete {
    pub count: Option<i32>,
    pub errors: Vec<gen::ShippingError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ShopDomainUpdate")]
pub struct GqlShopDomainUpdate {
    pub shop: Option<gen::Shop>,
    pub errors: Vec<gen::ShopError>,
}

/// Site domain update (Django `shopDomainUpdate` on django_site id 1).
async fn update_site_domain(
    db: &sea_orm::DatabaseConnection,
    input: Option<&gen::SiteDomainInput>,
) -> std::result::Result<(), String> {
    use sea_orm::{ActiveModelTrait, EntityTrait, Set};
    let Some(input) = input else { return Err("input is required".to_string()) };
    let row = saleor_rustify_db::entities::django_site::Entity::find_by_id(1)
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "site not found".to_string())?;
    let mut am: saleor_rustify_db::entities::django_site::ActiveModel = row.into();
    if let Some(d) = input.domain.clone() {
        if d.trim().is_empty() {
            return Err("domain cannot be empty".to_string());
        }
        am.domain = Set(d.trim().to_string());
    }
    if let Some(n) = input.name.clone() {
        am.name = Set(n);
    }
    am.update(db).await.map_err(|e| e.to_string())?;
    Ok(())
}

fn orerr(message: String) -> GqlOrderSettingsError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = crate::common::infer_error_field(&message);
    GqlOrderSettingsError { field, message: Some(message), code: Some(code) }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderSettingsError")]
pub struct GqlOrderSettingsError {
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "OrderSettingsUpdate")]
pub struct GqlOrderSettingsUpdate {
    #[graphql(name = "orderSettings")]
    pub order_settings: Option<gen::OrderSettings>,
    pub errors: Vec<GqlOrderSettingsError>,
}

/// Legacy sale payloads (schema-only roots; dashboard uses promotions).
#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleCreate")]
pub struct GqlSaleCreate {
    pub errors: Vec<gen::DiscountError>,
    pub sale: Option<gen::Sale>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleDelete")]
pub struct GqlSaleDelete {
    pub errors: Vec<gen::DiscountError>,
    pub sale: Option<gen::Sale>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleBulkDelete")]
pub struct GqlSaleBulkDelete {
    pub count: Option<i32>,
    pub errors: Vec<gen::DiscountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleUpdate")]
pub struct GqlSaleUpdate {
    pub errors: Vec<gen::DiscountError>,
    pub sale: Option<gen::Sale>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleAddCatalogues")]
pub struct GqlSaleAddCatalogues {
    pub sale: Option<gen::Sale>,
    pub errors: Vec<gen::DiscountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleRemoveCatalogues")]
pub struct GqlSaleRemoveCatalogues {
    pub sale: Option<gen::Sale>,
    pub errors: Vec<gen::DiscountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "SaleChannelListingUpdate")]
pub struct GqlSaleChannelListingUpdate {
    pub sale: Option<gen::Sale>,
    pub errors: Vec<gen::DiscountError>,
}

/// Plugin configuration update (Django `pluginUpdate` semantics: active
/// flag + key/value configuration map on the identifier's rows).
async fn update_plugin_config(
    db: &sea_orm::DatabaseConnection,
    identifier: &str,
    active: Option<bool>,
    configuration: Option<&Vec<gen::ConfigurationItemInput>>,
) -> std::result::Result<(), String> {
    use sea_orm::{ActiveModelTrait, ColumnTrait, EntityTrait, QueryFilter, Set};
    let rows = saleor_rustify_db::entities::plugins_pluginconfiguration::Entity::find()
        .filter(saleor_rustify_db::entities::plugins_pluginconfiguration::Column::Identifier.eq(identifier))
        .all(db)
        .await
        .map_err(|e| e.to_string())?;
    if rows.is_empty() {
        return Err("plugin not found".to_string());
    }
    for r in rows {
        let mut am: saleor_rustify_db::entities::plugins_pluginconfiguration::ActiveModel = r.into();
        if let Some(a) = active {
            am.active = Set(a);
        }
        if let Some(items) = configuration {
            let mut map = serde_json::Map::new();
            for i in items {
                map.insert(i.name.clone(), serde_json::Value::String(i.value.clone().unwrap_or_default()));
            }
            am.configuration = Set(serde_json::Value::Object(map));
        }
        am.update(db).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn ship_err(field: Option<String>, message: String) -> gen::ShippingError {
    let low = message.to_lowercase();
    let (inferred_field, inferred_code) = if low.contains("postal code rule already exists") {
        (Some("addPostalCodeRules".to_string()), "ALREADY_EXISTS".to_string())
    } else if low.contains("inclusion type is required") {
        (Some("addPostalCodeRules".to_string()), "REQUIRED".to_string())
    } else if low.contains("minimum delivery days") {
        (Some("minimumDeliveryDays".to_string()), "INVALID".to_string())
    } else if low.contains("maximum delivery days") {
        (Some("maximumDeliveryDays".to_string()), "INVALID".to_string())
    } else if low.contains("minimum order weight") {
        (Some("minimumOrderWeight".to_string()), "INVALID".to_string())
    } else if low.contains("maximum order weight") {
        (Some("maximumOrderWeight".to_string()), "INVALID".to_string())
    } else if low.contains("shipping price cannot be negative") {
        (Some("price".to_string()), "INVALID".to_string())
    } else if low.contains("minimum order price") {
        (Some("minimumOrderPrice".to_string()), "INVALID".to_string())
    } else if low.contains("maximum order price") {
        (Some("maximumOrderPrice".to_string()), "INVALID".to_string())
    } else if low.contains("cannot add and remove the same warehouse") {
        (Some("warehouses".to_string()), "DUPLICATED_INPUT_ITEM".to_string())
    } else if low.contains("cannot add and remove the same channel") {
        (Some("channels".to_string()), "DUPLICATED_INPUT_ITEM".to_string())
    } else if low.contains("default shipping zone already exists") {
        (Some("default".to_string()), "ALREADY_EXISTS".to_string())
    } else if low.contains("common channel with shipping zone") {
        (Some("addWarehouses".to_string()), "INVALID".to_string())
    } else {
        (crate::common::infer_error_field(&message), crate::common::infer_error_code(&message).to_string())
    };
    let field = field.or(inferred_field);
    gen::ShippingError { field, message: Some(message), code: Some(inferred_code), channels: vec![], warehouses: vec![] }
}

fn wh_err(field: Option<String>, message: String) -> gen::WarehouseError {
    let low = message.to_lowercase();
    let (inferred_field, inferred_code) = if low.contains("external reference") && low.contains("already exists") {
        (Some("externalReference".to_string()), "UNIQUE".to_string())
    } else if low.contains("slug") && low.contains("already exists") {
        (Some("slug".to_string()), "UNIQUE".to_string())
    } else if low.contains("slug") && (low.contains("blank") || low.contains("empty") || low.contains("required")) {
        (Some("slug".to_string()), "REQUIRED".to_string())
    } else if low.contains("name") && (low.contains("blank") || low.contains("empty") || low.contains("required")) {
        (Some("name".to_string()), "REQUIRED".to_string())
    } else if low.contains("cannot be blank") {
        (field.clone(), "REQUIRED".to_string())
    } else {
        (crate::common::infer_error_field(&message), crate::common::infer_error_code(&message).to_string())
    };
    let field = field.or(inferred_field);
    gen::WarehouseError { field, message: Some(message), code: Some(inferred_code), shipping_zones: vec![] }
}

fn ch_err(field: Option<String>, message: String) -> gen::ChannelError {
    let low = message.to_lowercase();
    let (inferred_field, inferred_code) = if low.contains("already exists") && low.contains("slug") {
        (Some("slug".to_string()), "UNIQUE".to_string())
    } else if low.contains("duplicated") {
        (None, "DUPLICATED_INPUT_ITEM".to_string())
    } else {
        (crate::common::infer_error_field(&message), crate::common::infer_error_code(&message).to_string())
    };
    let field = field.or(inferred_field);
    gen::ChannelError {
        field,
        message: Some(message),
        code: Some(inferred_code),
        shipping_zones: None,
        warehouses: None,
    }
}

/// WeightScalar ("3.5", "3.5kg", "3.5 kg") → kg float. Unit suffixes other
/// than kg are an honest error (Django coerces via its Weight class; we
/// store kg only, like the seed data).
fn parse_weight(s: &str) -> Option<f64> {
    let s = s.trim().to_lowercase();
    let num: String = s.chars().take_while(|c| c.is_ascii_digit() || *c == '.' || *c == '-').collect();
    let v: f64 = num.parse().ok()?;
    let rest = s[num.len()..].trim();
    if rest.is_empty() || rest == "kg" {
        Some(v)
    } else {
        None
    }
}

/// Method's zone id (for delete/create payloads).
async fn zone_of_method(db: &sea_orm::DatabaseConnection, mid: i32) -> Result<i32, Error> {
    use sea_orm::{EntityTrait, QuerySelect};
    saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
        .select_only()
        .column(saleor_rustify_db::entities::shipping_shippingmethod::Column::ShippingZoneId)
        .into_tuple::<i32>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("shipping method not found"))
}

/// Currency for a method's listings (first listing's, else channel's, else USD).
async fn method_currency(db: &sea_orm::DatabaseConnection, mid: i32) -> String {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    if let Ok(Some(cur)) = saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::Currency)
        .filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(mid))
        .into_tuple::<String>()
        .one(db)
        .await
    {
        return cur;
    }
    "USD".to_string()
}

/// Shipping method assembly (listings + postal rules + weights).
pub(crate) async fn assemble_method(db: &sea_orm::DatabaseConnection, mid: i32) -> Result<gen::ShippingMethodType, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let m = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("shipping method not found"))?;
    let listings = saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Entity::find()
        .filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(mid))
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut channel_listings = vec![];
    for l in listings {
        let money = |a: Option<rust_decimal::Decimal>| {
            a.map(|x| crate::common::Money { amount: x.to_string().parse::<f64>().unwrap_or(0.0), currency: l.currency.clone(), fraction_digits: None })
        };
        let ch_obj: Option<Box<gen::Channel>> = {
            use sea_orm::QuerySelect;
            saleor_rustify_db::entities::channel_channel::Entity::find_by_id(l.channel_id)
                .select_only()
                .column(saleor_rustify_db::entities::channel_channel::Column::Id)
                .column(saleor_rustify_db::entities::channel_channel::Column::Slug)
                .column(saleor_rustify_db::entities::channel_channel::Column::Name)
                .column(saleor_rustify_db::entities::channel_channel::Column::CurrencyCode)
                .column(saleor_rustify_db::entities::channel_channel::Column::IsActive)
                .into_tuple::<(i32, String, String, String, bool)>()
                .one(db).await.ok().flatten()
                .map(|(cid, slug, name, cur, active)| {
                    let mut c = crate::metadata::lit_channel(crate::common::gid("Channel", cid), vec![], vec![]);
                    c.slug = Some(slug);
                    c.name = Some(name);
                    c.currency_code = Some(cur);
                    c.is_active = Some(active);
                    Box::new(c)
                })
        };
        channel_listings.push(gen::ShippingMethodChannelListing {
            id: Some(ID(crate::common::gid("ShippingMethodChannelListing", l.id))),
            channel: ch_obj,
            maximum_order_price: money(l.maximum_order_price_amount),
            minimum_order_price: money(l.minimum_order_price_amount),
            price: Some(crate::common::Money { amount: l.price_amount.to_string().parse::<f64>().unwrap_or(0.0), currency: l.currency.clone(), fraction_digits: None }),
        });
    }
    let rules = saleor_rustify_db::entities::shipping_shippingmethodpostalcoderule::Entity::find()
        .filter(saleor_rustify_db::entities::shipping_shippingmethodpostalcoderule::Column::ShippingMethodId.eq(mid))
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let postal_code_rules = rules
        .into_iter()
        .map(|r| gen::ShippingMethodPostalCodeRule {
            id: Some(ID(crate::common::gid("ShippingMethodPostalCodeRule", r.id))),
            start: Some(r.start.clone()),
            end: r.end.clone(),
            inclusion_type: Some(r.inclusion_type.clone()),
        })
        .collect();
    let weight = |v: Option<f64>| v.map(|x| gen::Weight { unit: Some("KG".into()), value: Some(x) });
    let tax_class = match m.tax_class_id {
        Some(tid) => Some(assemble_tax_class(db, tid).await?),
        None => None,
    };
    Ok(gen::ShippingMethodType {
        id: Some(ID(crate::common::gid("ShippingMethodType", mid))),
        private_metadata: crate::common::json_to_metadata_items(&m.private_metadata),
        metadata: crate::common::json_to_metadata_items(&m.metadata),
        name: Some(m.name.clone()),
        description: m.description.clone().and_then(|v| v.as_str().map(|s| gen::GenJSONString(s.to_string()))),
        r#type: Some(m.r#type.to_uppercase()),
        channel_listings,
        postal_code_rules,
        minimum_order_weight: weight(m.minimum_order_weight),
        maximum_order_weight: weight(m.maximum_order_weight),
        maximum_delivery_days: m.maximum_delivery_days,
        minimum_delivery_days: m.minimum_delivery_days,
        tax_class,
    })
}

/// Tax-class assembly (country rates embedded).
async fn assemble_tax_class(db: &sea_orm::DatabaseConnection, tid: i32) -> Result<gen::TaxClass, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let row: Option<(String, serde_json::Value, serde_json::Value)> = saleor_rustify_db::entities::tax_taxclass::Entity::find_by_id(tid)
        .select_only()
        .column(saleor_rustify_db::entities::tax_taxclass::Column::Name)
        .column(saleor_rustify_db::entities::tax_taxclass::Column::Metadata)
        .column(saleor_rustify_db::entities::tax_taxclass::Column::PrivateMetadata)
        .into_tuple()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some((name, meta, priv_meta)) = row else { return Err(Error::new("tax class not found")) };
    let rates = saleor_rustify_db::entities::tax_taxclasscountryrate::Entity::find()
        .filter(saleor_rustify_db::entities::tax_taxclasscountryrate::Column::TaxClassId.eq(Some(tid)))
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut countries = vec![];
    for r in rates {
        countries.push(gen::TaxClassCountryRate {
            country: Some(crate::common::GqlCountryDisplay { code: r.country.clone(), country: crate::common::country_name(&r.country) }),
            rate: Some(r.rate.to_string().parse::<f64>().unwrap_or(0.0)),
            tax_class: None,
        });
    }
    Ok(gen::TaxClass {
        id: Some(ID(crate::common::gid("TaxClass", tid))),
        private_metadata: crate::common::json_to_metadata_items(&priv_meta),
        metadata: crate::common::json_to_metadata_items(&meta),
        name: Some(name),
        countries,
    })
}

/// Legacy sale assembly from its promotion row (Django `Sale` node).
async fn assemble_sale(db: &sea_orm::DatabaseConnection, pid: uuid::Uuid) -> Result<Option<gen::Sale>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let p = saleor_rustify_db::entities::discount_promotion::Entity::find_by_id(pid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some(p) = p else { return Ok(None) };
    let rules = saleor_rustify_db::entities::discount_promotionrule::Entity::find()
        .filter(saleor_rustify_db::entities::discount_promotionrule::Column::PromotionId.eq(pid))
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let first = rules.first();
    let rtype = first
        .and_then(|r| r.reward_value_type.clone())
        .map(|t| t.to_uppercase())
        .unwrap_or_else(|| "FIXED".to_string());
    let mut channel_listings = vec![];
    {
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT r.old_channel_listing_id, r.reward_value, c.id, c.slug, c.name, c.currency_code, c.is_active \
             FROM discount_promotionrule r \
             JOIN discount_promotionrule_channels rc ON rc.promotionrule_id = r.id \
             JOIN channel_channel c ON c.id = rc.channel_id \
             WHERE r.promotion_id = $1::uuid ORDER BY r.name NULLS FIRST, r.id, rc.id",
            [pid.to_string().into()],
        )).await.map_err(|e| Error::new(e.to_string()))?;
        for r in rows {
            let cid: i32 = r.try_get::<i32>("", "id").unwrap_or(0);
            let slug: String = r.try_get::<String>("", "slug").unwrap_or_default();
            let name: String = r.try_get::<String>("", "name").unwrap_or_default();
            let cur: String = r.try_get::<String>("", "currency_code").unwrap_or_default();
            let active: bool = r.try_get::<bool>("", "is_active").unwrap_or(true);
            let mut ch = crate::metadata::lit_channel(crate::common::gid("Channel", cid), vec![], vec![]);
            ch.slug = Some(slug);
            ch.name = Some(name);
            ch.currency_code = Some(cur.clone());
            ch.is_active = Some(active);
            let old_id: Option<i32> = r.try_get::<Option<i32>>("", "old_channel_listing_id").ok().flatten();
            let rv: Option<rust_decimal::Decimal> = r.try_get::<Option<rust_decimal::Decimal>>("", "reward_value").ok().flatten();
            channel_listings.push(gen::SaleChannelListing {
                id: old_id.map(|id| ID(crate::common::gid("SaleChannelListing", id)))
                    .or_else(|| Some(ID(crate::common::gid("SaleChannelListing", cid)))),
                channel: Some(ch),
                discount_value: rv.map(|v| v.to_string().parse::<f64>().unwrap_or(0.0)),
                currency: Some(cur),
            });
        }
    }
    Ok(Some(gen::Sale {
        id: Some(ID(crate::common::gid("Sale", pid))),
        private_metadata: crate::common::json_to_metadata_items(&p.private_metadata),
        metadata: crate::common::json_to_metadata_items(&p.metadata),
        name: Some(p.name.clone()),
        r#type: Some(rtype),
        start_date: Some(p.start_date.into()),
        end_date: p.end_date.map(|d| d.into()),
        channel_listings,
    }))
}

/// Plugin assembly (global + per-channel configurations).
async fn assemble_plugin(db: &sea_orm::DatabaseConnection, gid: &str) -> Result<Option<gen::Plugin>, Error> {
    use base64::Engine as _;
    let text = base64::engine::general_purpose::STANDARD
        .decode(gid)
        .ok()
        .and_then(|b| String::from_utf8(b).ok())
        .unwrap_or_default();
    let (kind, pk) = text.split_once(':').unwrap_or(("", ""));
    if kind != "Plugin" {
        return Ok(None);
    }
    assemble_plugin_by_identifier(db, pk).await
}

async fn assemble_plugin_by_identifier(db: &sea_orm::DatabaseConnection, identifier: &str) -> Result<Option<gen::Plugin>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let rows = saleor_rustify_db::entities::plugins_pluginconfiguration::Entity::find()
        .filter(saleor_rustify_db::entities::plugins_pluginconfiguration::Column::Identifier.eq(identifier))
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    if rows.is_empty() {
        return Ok(None);
    }
    let first = &rows[0];
    let mut global_configuration = None;
    let mut channel_configurations = vec![];
    for r in &rows {
        let cfg = plugin_config_view(r);
        match r.channel_id {
            None => global_configuration = Some(cfg),
            Some(_) => channel_configurations.push(cfg),
        }
    }
    Ok(Some(gen::Plugin {
        id: Some(ID(crate::common::gid("Plugin", identifier))),
        name: Some(first.name.clone()),
        description: Some(first.description.clone()),
        global_configuration,
        channel_configurations,
    }))
}

fn plugin_config_view(r: &saleor_rustify_db::entities::plugins_pluginconfiguration::Model) -> gen::PluginConfiguration {
    let items: Vec<gen::ConfigurationItem> = r
        .configuration
        .as_object()
        .map(|o| {
            o.iter()
                .map(|(k, v)| gen::ConfigurationItem {
                    name: Some(k.clone()),
                    value: Some(v.as_str().unwrap_or("").to_string()),
                    r#type: None,
                    help_text: None,
                    label: None,
                })
                .collect()
        })
        .unwrap_or_default();
    gen::PluginConfiguration {
        active: Some(r.active),
        channel: None,
        configuration: items,
    }
}

/// Warehouse by id xor externalReference.
async fn resolve_warehouse_id(
    db: &sea_orm::DatabaseConnection,
    id: Option<&ID>,
    external_reference: Option<&str>,
) -> std::result::Result<uuid::Uuid, String> {
    let ext = external_reference.filter(|s| !s.trim().is_empty());
    if id.is_some() && ext.is_some() {
        return Err("Argument 'id' cannot be combined with 'external_reference'".to_string());
    }
    if let Some(i) = id {
        return crate::common::parse_uuid_gid(&i.0).ok_or_else(|| "bad warehouse id".to_string());
    }
    if let Some(r) = ext {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        return saleor_rustify_db::entities::warehouse_warehouse::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::warehouse_warehouse::Column::Id)
            .filter(saleor_rustify_db::entities::warehouse_warehouse::Column::ExternalReference.eq(r))
            .into_tuple::<uuid::Uuid>()
            .one(db)
            .await
            .map_err(|e| e.to_string())?
            .ok_or_else(|| format!("Couldn't resolve to a node: {r}"));
    }
    Err("provide id or externalReference".to_string())
}

/// Channel id → slug (mutations address channels both ways).
async fn channel_slug_of(db: &sea_orm::DatabaseConnection, cid: i32) -> Result<String, Error> {
    use sea_orm::{EntityTrait, QuerySelect};
    saleor_rustify_db::entities::channel_channel::Entity::find_by_id(cid)
        .select_only()
        .column(saleor_rustify_db::entities::channel_channel::Column::Slug)
        .into_tuple::<String>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("channel not found"))
}

/// ChannelCreateInput settings → settings patch (applied, never dropped).
async fn apply_channel_settings(
    db: &sea_orm::DatabaseConnection,
    slug: &str,
    input: &gen::ChannelCreateInput,
) -> std::result::Result<(), String> {
    let patch = channel_settings_from(
        input.order_settings.as_ref(),
        input.stock_settings.as_ref(),
        input.checkout_settings.as_ref(),
        input.payment_settings.as_ref(),
    );
    match saleor_rustify_db::channels::update_channel_settings(db, slug, patch).await {
        Ok(_) => Ok(()),
        Err(e) if e.to_string() == "channel error: nothing to update" => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

fn channel_settings_from(
    order: Option<&gen::OrderSettingsInput>,
    stock: Option<&gen::StockSettingsInput>,
    checkout: Option<&gen::CheckoutSettingsInput>,
    payment: Option<&gen::PaymentSettingsInput>,
) -> saleor_rustify_db::channels::ChannelSettingsPatch {
    let mut p = saleor_rustify_db::channels::ChannelSettingsPatch::default();
    if let Some(o) = order {
        p.auto_confirm = o.automatically_confirm_all_new_orders;
        p.auto_fulfill_gift = o.automatically_fulfill_non_shippable_gift_card;
        p.mark_as_paid_strategy = o.mark_as_paid_strategy.as_ref().map(|s| match s {
            gen::MarkAsPaidStrategyEnum::TRANSACTIONFLOW => "transaction_flow".to_string(),
            gen::MarkAsPaidStrategyEnum::PAYMENTFLOW => "payment_flow".to_string(),
        });
        p.allow_unpaid_orders = o.allow_unpaid_orders;
        p.expire_orders_after = o.expire_orders_after.map(|m| if m == 0 { None } else { Some(m) });
        p.delete_expired_after = o.delete_expired_orders_after.map(|d| d.to_string());
    }
    if let Some(s) = stock {
        p.allocation_strategy = Some(match &s.allocation_strategy {
            gen::AllocationStrategyEnum::PRIORITIZESORTINGORDER => "prioritize-sorting-order".to_string(),
            gen::AllocationStrategyEnum::PRIORITIZEHIGHSTOCK => "prioritize-high-stock".to_string(),
        });
    }
    if let Some(c) = checkout {
        p.use_legacy_checkout_errors = c.use_legacy_error_flow;
        p.auto_complete_checkouts = c.automatically_complete_fully_paid_checkouts;
        p.allow_legacy_gift_card = c.allow_legacy_gift_card_use;
    }
    if let Some(pa) = payment {
        p.default_transaction_flow = pa.default_transaction_flow_strategy.as_ref().map(|s| match s {
            gen::TransactionFlowStrategyEnum::AUTHORIZATION => "AUTHORIZATION".to_string(),
            gen::TransactionFlowStrategyEnum::CHARGE => "CHARGE".to_string(),
        });
        p.release_funds_expired = pa.release_funds_for_expired_checkouts;
    }
    p
}

fn channel_settings_patch(input: &gen::ChannelUpdateInput) -> saleor_rustify_db::channels::ChannelSettingsPatch {
    channel_settings_from(
        input.order_settings.as_ref(),
        input.stock_settings.as_ref(),
        input.checkout_settings.as_ref(),
        input.payment_settings.as_ref(),
    )
}

fn perr(field: Option<String>, message: String) -> gen::PageError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::PageError { field, message: Some(message), code: Some(code), attributes: vec![] }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "PageReorderAttributeValues")]
pub struct GqlPageReorderAttributeValues {
    pub page: Option<gen::Page>,
    pub errors: Vec<gen::PageError>,
}

/// One-of url/category/collection/page → db target.
fn menu_target(
    url: &Option<String>,
    category: Option<&ID>,
    collection: Option<&ID>,
    page: Option<&ID>,
) -> saleor_rustify_db::content_writes::MenuItemTarget {
    saleor_rustify_db::content_writes::MenuItemTarget {
        url: url.clone().filter(|s| !s.trim().is_empty()),
        category_id: category.and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0)),
        collection_id: collection.and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0)),
        page_id: page.and_then(|p| saleor_rustify_db::catalog::parse_gid(&p.0)),
    }
}

/// AttributeValueInput list → db page-attribute inputs (plain values only;
/// file/reference/numeric variants are a documented gap).
fn page_attrs(
    attrs: &Option<Vec<gen::AttributeValueInput>>,
) -> std::result::Result<Vec<saleor_rustify_db::content_writes::PageAttrInput>, String> {
    let mut out = vec![];
    for a in attrs.clone().unwrap_or_default() {
        let aid = a.id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        if aid < 0 {
            if let Some(ext) = a.external_reference.as_ref() {
                let _ = ext;
                return Err("attribute externalReference lookup is not supported".to_string());
            }
            return Err("bad attribute id".to_string());
        }
        out.push(saleor_rustify_db::content_writes::PageAttrInput {
            attribute_id: aid,
            values: a.values.clone().unwrap_or_default().into_iter().map(|v| {
                let j = &v.0;
                match j {
                    serde_json::Value::String(s) => s.clone(),
                    serde_json::Value::Number(n) => n.to_string(),
                    serde_json::Value::Bool(b) => b.to_string(),
                    serde_json::Value::Null => String::new(),
                    _ => j.to_string(),
                }
            }).collect(),
        });
    }
    Ok(out)
}

/// Menu assembly (root items with their subtrees).
async fn assemble_menu(db: &sea_orm::DatabaseConnection, mid: i32) -> Result<Option<gen::Menu>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let row: Option<(String, serde_json::Value, serde_json::Value)> = saleor_rustify_db::entities::menu_menu::Entity::find_by_id(mid)
        .select_only()
        .column(saleor_rustify_db::entities::menu_menu::Column::Name)
        .column(saleor_rustify_db::entities::menu_menu::Column::Metadata)
        .column(saleor_rustify_db::entities::menu_menu::Column::PrivateMetadata)
        .into_tuple()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some((name, meta, priv_meta)) = row else { return Ok(None) };
    let roots: Vec<i32> = saleor_rustify_db::entities::menu_menuitem::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::menu_menuitem::Column::Id)
        .filter(saleor_rustify_db::entities::menu_menuitem::Column::MenuId.eq(mid))
        .filter(saleor_rustify_db::entities::menu_menuitem::Column::ParentId.is_null())
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut items = vec![];
    for rid in roots {
        if let Some(n) = menu_item_node(db, rid).await.map_err(Error::new)? {
            items.push(n);
        }
    }
    Ok(Some(gen::Menu {
        id: Some(ID(crate::common::gid("Menu", mid))),
        private_metadata: crate::common::json_to_metadata_items(&priv_meta),
        metadata: crate::common::json_to_metadata_items(&meta),
        name: Some(name),
        items,
    }))
}

/// Page assembly (scalars + content + page type ref).
async fn assemble_page(db: &sea_orm::DatabaseConnection, pid: i32) -> Result<gen::Page, Error> {
    use sea_orm::EntityTrait;
    let p = saleor_rustify_db::entities::page_page::Entity::find_by_id(pid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("page not found"))?;
    let attributes = assemble_page_attributes(db, pid).await?;
    Ok(gen::Page {
        id: Some(ID(crate::common::gid("Page", pid))),
        private_metadata: crate::common::json_to_metadata_items(&p.private_metadata),
        metadata: crate::common::json_to_metadata_items(&p.metadata),
        seo_title: p.seo_title.clone(),
        seo_description: p.seo_description.clone(),
        title: Some(p.title.clone()),
        content: p.content.as_ref().map(|v| {
            let s = v
                .as_str()
                .map(str::to_string)
                .unwrap_or_else(|| gen::scalars::py_json_dumps(v));
            gen::GenJSONString(s)
        }),
        published_at: p.published_at.map(|d| d.into()),
        is_published: Some(p.is_published),
        slug: Some(p.slug.clone()),
        page_type: assemble_page_type(db, p.page_type_id).await?,
        attributes,
    })
}

async fn assemble_page_attributes(
    db: &sea_orm::DatabaseConnection,
    pid: i32,
) -> Result<Vec<gen::SelectedAttribute>, Error> {
    use sea_orm::{ConnectionTrait, Statement};
    let sql = "SELECT a.id AS aid, a.name AS aname, a.slug AS aslug, a.input_type AS ainput, \
                      a.visible_in_storefront AS avis, a.entity_type AS aent, \
                      av.id AS vid, av.name AS vname, av.slug AS vslug, av.value AS vval, \
                      av.plain_text AS vplain, av.rich_text AS vrich, av.boolean AS vbool, \
                      av.date_time AS vdt, av.file_url AS vfile, av.content_type AS vct, \
                      av.reference_page_id AS rpage, av.reference_product_id AS rprod, \
                      av.reference_variant_id AS rvar, av.reference_category_id AS rcat, \
                      av.reference_collection_id AS rcol, av.external_reference AS vext \
               FROM attribute_assignedpageattributevalue apav \
               JOIN attribute_attributevalue av ON av.id = apav.value_id \
               JOIN attribute_attribute a ON a.id = av.attribute_id \
               WHERE apav.page_id = $1::int \
               ORDER BY COALESCE(apav.sort_order, 0), COALESCE(av.sort_order, 0), av.id";
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            [pid.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut order: Vec<i32> = vec![];
    let mut by_attr: std::collections::HashMap<i32, (gen::Attribute, Vec<gen::AttributeValue>)> =
        std::collections::HashMap::new();
    for r in rows {
        let Ok(aid) = r.try_get::<i32>("", "aid") else { continue };
        let Ok(vid) = r.try_get::<i32>("", "vid") else { continue };
        let input_type = r.try_get::<String>("", "ainput").ok();
        let entry = by_attr.entry(aid).or_insert_with(|| {
            order.push(aid);
            let mut a = crate::metadata::lit_attribute(
                crate::common::gid("Attribute", aid),
                vec![],
                vec![],
            );
            a.name = r.try_get::<String>("", "aname").ok();
            a.slug = r.try_get::<String>("", "aslug").ok();
            a.input_type = input_type.clone();
            a.visible_in_storefront = r.try_get::<bool>("", "avis").ok();
            a.entity_type = r.try_get::<Option<String>>("", "aent").ok().flatten();
            (a, vec![])
        });
        let mut av = crate::metadata::lit_attribute_value(
            crate::common::gid("AttributeValue", vid),
            vec![],
            vec![],
        );
        av.name = r.try_get::<String>("", "vname").ok();
        av.slug = r.try_get::<String>("", "vslug").ok();
        av.value = r.try_get::<String>("", "vval").ok();
        av.input_type = input_type.clone();
        av.plain_text = r.try_get::<Option<String>>("", "vplain").ok().flatten();
        av.rich_text = r
            .try_get::<Option<serde_json::Value>>("", "vrich")
            .ok()
            .flatten()
            .map(|v| {
                let s = v
                    .as_str()
                    .map(str::to_string)
                    .unwrap_or_else(|| gen::scalars::py_json_dumps(&v));
                gen::GenJSONString(s)
            });
        av.boolean = r.try_get::<Option<bool>>("", "vbool").ok().flatten();
        if let Some(dt) = r
            .try_get::<Option<chrono::DateTime<chrono::FixedOffset>>>("", "vdt")
            .ok()
            .flatten()
        {
            let utc = dt.with_timezone(&chrono::Utc);
            av.date_time = Some(utc);
            av.date = Some(utc);
        }
        if let Some(furl) = r
            .try_get::<Option<String>>("", "vfile")
            .ok()
            .flatten()
            .filter(|s| !s.is_empty())
        {
            let url = if furl.starts_with("http://") || furl.starts_with("https://") {
                furl
            } else {
                format!("https://example.com/media/{}", furl.trim_start_matches('/'))
            };
            av.file = Some(gen::File {
                url: Some(url),
                content_type: r.try_get::<Option<String>>("", "vct").ok().flatten(),
            });
        }
        let ref_gid = r
            .try_get::<Option<i32>>("", "rpage")
            .ok()
            .flatten()
            .map(|id| crate::common::gid("Page", id))
            .or_else(|| {
                r.try_get::<Option<i32>>("", "rprod")
                    .ok()
                    .flatten()
                    .map(|id| crate::common::gid("Product", id))
            })
            .or_else(|| {
                r.try_get::<Option<i32>>("", "rvar")
                    .ok()
                    .flatten()
                    .map(|id| crate::common::gid("ProductVariant", id))
            })
            .or_else(|| {
                r.try_get::<Option<i32>>("", "rcat")
                    .ok()
                    .flatten()
                    .map(|id| crate::common::gid("Category", id))
            })
            .or_else(|| {
                r.try_get::<Option<i32>>("", "rcol")
                    .ok()
                    .flatten()
                    .map(|id| crate::common::gid("Collection", id))
            });
        av.reference = ref_gid.map(ID);
        entry.1.push(av);
    }
    Ok(order
        .into_iter()
        .filter_map(|aid| {
            let (a, values) = by_attr.remove(&aid)?;
            Some(gen::SelectedAttribute {
                attribute: Some(a),
                values,
            })
        })
        .collect())
}

/// Page-type assembly (attributes embedded via the catalog assembler).
async fn assemble_page_type(db: &sea_orm::DatabaseConnection, ptid: i32) -> Result<Option<gen::PageType>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
    let row: Option<(String, String, serde_json::Value, serde_json::Value)> =
        saleor_rustify_db::entities::page_pagetype::Entity::find_by_id(ptid)
            .select_only()
            .column(saleor_rustify_db::entities::page_pagetype::Column::Name)
            .column(saleor_rustify_db::entities::page_pagetype::Column::Slug)
            .column(saleor_rustify_db::entities::page_pagetype::Column::Metadata)
            .column(saleor_rustify_db::entities::page_pagetype::Column::PrivateMetadata)
            .into_tuple()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
    let Some((name, slug, meta, priv_meta)) = row else { return Ok(None) };
    let aids: Vec<i32> = saleor_rustify_db::entities::attribute_attributepage::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::attribute_attributepage::Column::AttributeId)
        .filter(saleor_rustify_db::entities::attribute_attributepage::Column::PageTypeId.eq(ptid))
        .order_by_asc(saleor_rustify_db::entities::attribute_attributepage::Column::SortOrder)
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut attributes = vec![];
    for aid in aids {
        if let Some(a) = crate::catalog::assemble_attribute(db, aid).await.map_err(Error::new)? {
            attributes.push(Box::new(a));
        }
    }
    let has_pages: bool = saleor_rustify_db::entities::page_page::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::page_page::Column::Id)
        .filter(saleor_rustify_db::entities::page_page::Column::PageTypeId.eq(ptid))
        .into_tuple::<i32>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .is_some();
    Ok(Some(gen::PageType {
        id: Some(ID(crate::common::gid("PageType", ptid))),
        private_metadata: crate::common::json_to_metadata_items(&priv_meta),
        metadata: crate::common::json_to_metadata_items(&meta),
        name: Some(name),
        slug: Some(slug),
        attributes,
        has_pages: Some(has_pages),
    }))
}

#[derive(SimpleObject, Clone)]
pub struct GqlTaxExemptionManageError {
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
}

fn terr_tax(field: Option<String>, message: String) -> GqlTaxExemptionManageError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    GqlTaxExemptionManageError { field, message: Some(message), code: Some(code) }
}

async fn resolve_stock_variant(
    db: &sea_orm::DatabaseConnection,
    id: Option<&ID>,
    ext: Option<&String>,
) -> Result<i32, String> {
    if let Some(i) = id {
        return saleor_rustify_db::catalog::parse_gid(&i.0).ok_or_else(|| "Invalid variantId.".to_string());
    }
    if let Some(x) = ext {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        return saleor_rustify_db::entities::product_productvariant::Entity::find()
            .select_only().column(saleor_rustify_db::entities::product_productvariant::Column::Id)
            .filter(saleor_rustify_db::entities::product_productvariant::Column::Sku.eq(x))
            .into_tuple::<i32>().one(db).await.map_err(|e| e.to_string())?
            .ok_or_else(|| "variant not found".to_string());
    }
    Err("At least one of arguments is required: 'variantId', 'variantExternalReference'.".to_string())
}

async fn resolve_stock_warehouse(
    db: &sea_orm::DatabaseConnection,
    id: Option<&ID>,
    ext: Option<&String>,
) -> Result<uuid::Uuid, String> {
    if let Some(i) = id {
        return crate::common::parse_uuid_gid(&i.0).ok_or_else(|| "Invalid warehouseId.".to_string());
    }
    if let Some(x) = ext {
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        return saleor_rustify_db::entities::warehouse_warehouse::Entity::find()
            .select_only().column(saleor_rustify_db::entities::warehouse_warehouse::Column::Id)
            .filter(saleor_rustify_db::entities::warehouse_warehouse::Column::ExternalReference.eq(x))
            .into_tuple::<uuid::Uuid>().one(db).await.map_err(|e| e.to_string())?
            .ok_or_else(|| "warehouse not found".to_string());
    }
    Err("At least one of arguments is required: 'warehouseId', 'warehouseExternalReference'.".to_string())
}

async fn stock_id_for(db: &sea_orm::DatabaseConnection, vid: i32, wid: uuid::Uuid) -> Option<i32> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    saleor_rustify_db::entities::warehouse_stock::Entity::find()
        .select_only().column(saleor_rustify_db::entities::warehouse_stock::Column::Id)
        .filter(saleor_rustify_db::entities::warehouse_stock::Column::ProductVariantId.eq(vid))
        .filter(saleor_rustify_db::entities::warehouse_stock::Column::WarehouseId.eq(wid))
        .into_tuple::<i32>().one(db).await.ok()?
}

async fn zone_links(db: &sea_orm::DatabaseConnection, wid: uuid::Uuid, zids: &[i32], add: bool) -> Result<(), String> {
    use sea_orm::{ConnectionTrait, Statement};
    for zid in zids {
        let sql = if add {
            "INSERT INTO warehouse_warehouse_shipping_zones (warehouse_id, shippingzone_id) VALUES ($1::uuid, $2) ON CONFLICT DO NOTHING"
        } else {
            "DELETE FROM warehouse_warehouse_shipping_zones WHERE warehouse_id = $1::uuid AND shippingzone_id = $2"
        };
        db.execute(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            [wid.to_string().into(), (*zid).into()],
        )).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[derive(SimpleObject, Clone)]
pub struct GqlWarehouseConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlWarehouseEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: crate::common::PageInfo,
}

#[derive(SimpleObject, Clone)]
pub struct GqlTaxClass { pub id: ID, pub name: String }

#[derive(SimpleObject, Clone)]
pub struct GqlShippingMethod { pub id: ID, pub name: String, pub price: String }

#[derive(SimpleObject, Clone)]
pub struct GqlPage { pub id: ID, pub slug: String, pub title: String }

#[derive(SimpleObject, Clone)]
pub struct GqlMenu { pub id: ID, pub slug: String, pub name: String }

#[derive(SimpleObject, Clone)]
pub struct GqlMenuEdge { pub node: GqlMenu, pub cursor: String }

#[derive(SimpleObject, Clone)]
pub struct GqlMenuConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlMenuEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: crate::common::PageInfo,
}

#[derive(SimpleObject, Clone)]
pub struct GqlPromotion { pub id: ID, pub name: String, pub r#type: String }

#[derive(SimpleObject, Clone)]
pub struct GqlDomain {
    pub host: String,
    #[graphql(name = "sslEnabled")]
    pub ssl_enabled: bool,
    pub url: String,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "LanguageDisplay")]
pub struct GqlLanguageDisplay { pub code: String, pub language: String }

#[derive(SimpleObject, Clone)]
#[graphql(name = "Permission")]
pub struct GqlPermission { pub code: String, pub name: String }

#[derive(SimpleObject, Clone)]
#[graphql(name = "Limits")]
pub struct GqlLimits {
    pub channels: Option<i32>,
    pub orders: Option<i32>,
    #[graphql(name = "productVariants")]
    pub product_variants: Option<i32>,
    #[graphql(name = "staffUsers")]
    pub staff_users: Option<i32>,
    pub warehouses: Option<i32>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "LimitInfo")]
pub struct GqlLimitInfo {
    #[graphql(name = "currentUsage")]
    pub current_usage: GqlLimits,
    #[graphql(name = "allowedUsage")]
    pub allowed_usage: GqlLimits,
}

/// Saleor `Announcement` (Dashboard banner). This backend serves no remote
/// announcements → always `[]` (same as Saleor with no feed entries).
#[derive(SimpleObject, Clone)]
#[graphql(name = "Announcement")]
pub struct GqlAnnouncement {
    pub title: String,
    #[graphql(name = "messageHtml")]
    pub message_html: String,
    pub importance: String,
    pub r#type: String,
    #[graphql(name = "createdAt")]
    pub created_at: Option<chrono::DateTime<chrono::Utc>>,
    #[graphql(name = "updatedAt")]
    pub updated_at: Option<chrono::DateTime<chrono::Utc>>,
    pub extra: Option<String>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlExternalAuth { pub id: ID, pub name: String }

/// Saleor `Shop` — Dashboard boot queries (`ShopInfo`, site settings,
/// `RefreshLimits`) all hit this type, so it must expose every field
/// those fragments select (was: only 2 fields → "Unknown field" storm).
#[derive(SimpleObject, Clone)]
pub struct GqlShop {
    pub id: ID,
    pub name: String,
    pub description: Option<String>,
    pub version: String,
    #[graphql(name = "schemaVersion")]
    pub schema_version: String,
    pub domain: GqlDomain,
    pub countries: Vec<GqlCountryDisplay>,
    #[graphql(name = "defaultCountry")]
    pub default_country: Option<GqlCountryDisplay>,
    pub languages: Vec<GqlLanguageDisplay>,
    pub permissions: Vec<GqlPermission>,
    #[graphql(name = "defaultWeightUnit")]
    pub default_weight_unit: Option<String>,
    #[graphql(name = "headerText")]
    pub header_text: Option<String>,
    #[graphql(name = "trackInventoryByDefault")]
    pub track_inventory_by_default: Option<bool>,
    #[graphql(name = "fulfillmentAutoApprove")]
    pub fulfillment_auto_approve: bool,
    #[graphql(name = "fulfillmentAllowUnpaid")]
    pub fulfillment_allow_unpaid: bool,
    #[graphql(name = "availableExternalAuthentications")]
    pub available_external_authentications: Vec<GqlExternalAuth>,
    #[graphql(name = "passwordLoginMode")]
    pub password_login_mode: String,
    #[graphql(name = "allowStorefrontTraffic")]
    pub allow_storefront_traffic: bool,
    #[graphql(name = "useLegacyUpdateWebhookEmission")]
    pub use_legacy_update_webhook_emission: Option<bool>,
    #[graphql(name = "useLegacyShippingZoneStockAvailability")]
    pub use_legacy_shipping_zone_stock_availability: bool,
    #[graphql(name = "preserveAllAddressFields")]
    pub preserve_all_address_fields: bool,
    #[graphql(name = "limitQuantityPerCheckout")]
    pub limit_quantity_per_checkout: Option<i32>,
    #[graphql(name = "reserveStockDurationAnonymousUser")]
    pub reserve_stock_duration_anonymous_user: Option<i32>,
    #[graphql(name = "reserveStockDurationAuthenticatedUser")]
    pub reserve_stock_duration_authenticated_user: Option<i32>,
    #[graphql(name = "enableAccountConfirmationByEmail")]
    pub enable_account_confirmation_by_email: Option<bool>,
    #[graphql(name = "defaultMailSenderName")]
    pub default_mail_sender_name: Option<String>,
    #[graphql(name = "defaultMailSenderAddress")]
    pub default_mail_sender_address: Option<String>,
    #[graphql(name = "customerSetPasswordUrl")]
    pub customer_set_password_url: Option<String>,
    #[graphql(name = "companyAddress")]
    pub company_address: Option<crate::order::GqlAddress>,
    pub limits: GqlLimitInfo,
    /// Shop metadata (`site_sitesettings.metadata`) — Dashboard navigation
    /// pins live here (`ShopNavigationPins` boot query).
    pub metadata: Vec<crate::common::MetadataItem>,
    /// Saleor announcement banners — always empty (no remote feed).
    pub announcements: Vec<GqlAnnouncement>,
}

#[derive(Default)]
pub struct CommerceQuery;

/// Refund settings (page-type FK on the site row, Django `refundSettings`).
async fn refund_settings_view(db: &sea_orm::DatabaseConnection) -> Result<gen::RefundSettings, Error> {
    use sea_orm::{EntityTrait, QueryOrder, QuerySelect};
    let ptid: Option<i32> = saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
        .select_only()
        .column(saleor_rustify_db::entities::site_sitesettings::Column::RefundReasonReferenceTypeId)
        .into_tuple()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .flatten();
    let pt = match ptid {
        Some(id) => assemble_page_type(db, id).await?,
        None => None,
    };
    // gen::RefundSettings.reason_reference_type is Option<PageType>; reuse.
    Ok(gen::RefundSettings { reason_reference_type: pt })
}

/// Set the refund/return reason page type on the site row (validates the
/// page type exists — Django parity).
async fn set_reason_reference_type(
    db: &sea_orm::DatabaseConnection,
    refund_side: bool,
    page_type_id: i32,
) -> std::result::Result<(), String> {
    use sea_orm::{ActiveModelTrait, EntityTrait, QueryOrder, Set};
    if saleor_rustify_db::entities::page_pagetype::Entity::find_by_id(page_type_id)
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .is_none()
    {
        return Err("page type not found".to_string());
    }
    let row = saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "site settings not found".to_string())?;
    let mut am: saleor_rustify_db::entities::site_sitesettings::ActiveModel = row.into();
    if refund_side {
        am.refund_reason_reference_type_id = Set(Some(page_type_id));
    } else {
        am.return_reason_reference_type_id = Set(Some(page_type_id));
    }
    am.update(db).await.map_err(|e| e.to_string())?;
    Ok(())
}

async fn clear_reason_reference_type(
    db: &sea_orm::DatabaseConnection,
    refund_side: bool,
) -> std::result::Result<(), String> {
    use sea_orm::{ActiveModelTrait, EntityTrait, QueryOrder, Set};
    let row = saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "site settings not found".to_string())?;
    let mut am: saleor_rustify_db::entities::site_sitesettings::ActiveModel = row.into();
    if refund_side {
        am.refund_reason_reference_type_id = Set(None);
    } else {
        am.return_reason_reference_type_id = Set(None);
    }
    am.update(db).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Return settings (Django `returnSettings`).
async fn return_settings_view(db: &sea_orm::DatabaseConnection) -> Result<gen::ReturnSettings, Error> {
    use sea_orm::{EntityTrait, QueryOrder, QuerySelect};
    let ptid: Option<i32> = saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
        .select_only()
        .column(saleor_rustify_db::entities::site_sitesettings::Column::ReturnReasonReferenceTypeId)
        .into_tuple()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .flatten();
    let pt = match ptid {
        Some(id) => assemble_page_type(db, id).await?,
        None => None,
    };
    Ok(gen::ReturnSettings { reason_reference_type: pt })
}

/// Country → shipping methods list for `Channel.availableShippingMethodsPerCountry`.
#[derive(SimpleObject, Clone)]
#[graphql(name = "ShippingMethodsPerCountry")]
pub struct GqlShippingMethodsPerCountry {
    #[graphql(name = "countryCode")]
    pub country_code: String,
    #[graphql(name = "shippingMethods")]
    pub shipping_methods: Vec<gen::ShippingMethod>,
}

/// Shared shop assembly: real site rows + permissions where we have them,
/// stubs elsewhere (matches every Dashboard shop fragment by construction
/// since `gen::Shop` is generated from them).
async fn to_gen_shop(ctx: &Context<'_>) -> Result<gen::Shop, async_graphql::Error> {
    let (site_name, site_domain, site_desc) = site_info(ctx).await;
    let (shop_metadata, shop_private_metadata) = site_all_metadata(ctx).await;
    let settings = match ctx.data_opt::<GqlContext>().and_then(|g| g.db().ok()) {
        Some(db) => {
            use sea_orm::{EntityTrait, QueryOrder};
            saleor_rustify_db::entities::site_sitesettings::Entity::find()
                .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        }
        None => None,
    };
    let (
        allow_storefront_traffic,
        fulfillment_auto_approve,
        fulfillment_allow_unpaid,
        default_weight_unit,
        default_mail_sender_name,
        default_mail_sender_address,
        reserve_anon,
        reserve_auth,
        limit_qty,
        customer_set_password_url,
        enable_confirm,
        preserve_all_addr,
        password_login_mode,
        legacy_zone_stock,
        legacy_webhook,
    ) = match settings {
        Some(s) => (
            s.allow_storefront_traffic,
            s.fulfillment_auto_approve,
            s.fulfillment_allow_unpaid,
            s.default_weight_unit.to_uppercase(),
            if s.default_mail_sender_name.is_empty() { None } else { Some(s.default_mail_sender_name) },
            s.default_mail_sender_address,
            s.reserve_stock_duration_anonymous_user,
            s.reserve_stock_duration_authenticated_user,
            s.limit_quantity_per_checkout,
            s.customer_set_password_url,
            Some(s.enable_account_confirmation_by_email),
            s.preserve_all_address_fields,
            s.password_login_mode.to_uppercase(),
            s.use_legacy_shipping_zone_stock_availability,
            s.use_legacy_update_webhook_emission,
        ),
        None => (true, true, true, "KG".into(), None, None, None, None, None, None, None, false, "ENABLED".into(), false, false),
    };
    Ok(gen::Shop {
        private_metadata: shop_private_metadata,
        metadata: shop_metadata,
        id: Some(ID(crate::common::gid("Shop", 1))),
        available_payment_gateways: vec![],
        available_external_authentications: vec![],
        channel_currencies: vec!["USD".into()],
        default_country: Some(GqlCountryDisplay { code: "US".into(), country: "United States".into() }),
        default_mail_sender_name,
        default_mail_sender_address,
        description: site_desc,
        domain: Some(gen::Domain { host: Some(site_domain.clone()), url: Some(format!("http://{site_domain}/")), ssl_enabled: Some(false) }),
        languages: vec![
            GqlLanguageDisplay { code: "EN".into(), language: "English".into() },
            GqlLanguageDisplay { code: "FA".into(), language: "Persian".into() },
        ],
        name: Some(site_name),
        permissions: all_permissions(ctx).await,
        fulfillment_auto_approve: Some(fulfillment_auto_approve),
        fulfillment_allow_unpaid: Some(fulfillment_allow_unpaid),
        allow_storefront_traffic: Some(allow_storefront_traffic),
        default_weight_unit: Some(default_weight_unit),
        reserve_stock_duration_anonymous_user: reserve_anon,
        reserve_stock_duration_authenticated_user: reserve_auth,
        limit_quantity_per_checkout: limit_qty,
        company_address: None,
        customer_set_password_url,
        staff_notification_recipients: vec![],
        enable_account_confirmation_by_email: enable_confirm,
        limits: Some(GqlLimitInfo {
            current_usage: GqlLimits { channels: Some(1), orders: Some(0), product_variants: Some(0), staff_users: Some(1), warehouses: Some(1) },
            allowed_usage: GqlLimits { channels: Some(100), orders: Some(10000), product_variants: Some(10000), staff_users: Some(100), warehouses: Some(100) },
        }),
        announcements: vec![],
        // API-compat version (pinned Saleor 3.23.56 target).
        version: Some("3.23.56".into()),
        available_tax_apps: vec![],
        preserve_all_address_fields: Some(preserve_all_addr),
        password_login_mode: Some(password_login_mode),
        use_legacy_shipping_zone_stock_availability: Some(legacy_zone_stock),
        use_legacy_update_webhook_emission: Some(legacy_webhook),
    })
}

#[Object]
impl CommerceQuery {
    async fn shop(&self, ctx: &Context<'_>) -> Result<gen::Shop> {
        to_gen_shop(ctx).await
    }

    /// Global refund-reason settings (Django `refundSettings`).
    async fn refund_settings(&self, ctx: &Context<'_>) -> Result<gen::RefundSettings> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        refund_settings_view(db).await
    }

    /// Fetch tax rates (Django `shopFetchTaxRates`, deprecated): rate
    /// syncing needs a tax provider app; without one the honest result is
    /// an error (rates are managed via tax classes here).
    async fn shop_fetch_tax_rates(&self, ctx: &Context<'_>) -> Result<GqlShopFetchTaxRates> {
        let _ = crate::account::require_perm(ctx, "manage_settings").await?;
        Ok(GqlShopFetchTaxRates {
            shop: None,
            errors: vec![gen::ShopError {
                field: None,
                message: Some("no tax provider configured".to_string()),
                code: None,
            }],
        })
    }

    /// Global return-reason settings (Django `returnSettings`).
    async fn return_settings(&self, ctx: &Context<'_>) -> Result<gen::ReturnSettings> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        return_settings_view(db).await
    }

    /// One page by id or slug (Django `page`).
    async fn page(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        slug: Option<String>,
        #[graphql(name = "slugLanguageCode")] _slug_language_code: Option<gen::LanguageCodeEnum>,
        channel: Option<String>,
    ) -> Result<Option<gen::Page>> {
        let _ = channel;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let pid = match id.as_ref() {
            Some(raw_id) => {
                let Some((ty, raw)) = crate::common::split_gid_or_raw(&raw_id.0) else {
                    return Err(Error::new(format!(
                        "Invalid ID: {}. Expected: Page.",
                        raw_id.0
                    )));
                };
                if ty != "Page" {
                    return Ok(None);
                }
                let Ok(p) = raw.trim().parse::<i32>() else {
                    return Err(Error::new(format!(
                        "Invalid ID: {}. Expected: Page.",
                        raw_id.0
                    )));
                };
                p
            }
            None => match slug.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                Some(s) => {
                    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                    match saleor_rustify_db::entities::page_page::Entity::find()
                        .select_only()
                        .column(saleor_rustify_db::entities::page_page::Column::Id)
                        .filter(saleor_rustify_db::entities::page_page::Column::Slug.eq(s))
                        .into_tuple::<i32>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))? {
                        Some(p) => p,
                        None => return Ok(None),
                    }
                }
                None => return Ok(None),
            },
        };
        let has_manage_pages = crate::account::require_perm(ctx, "manage_pages").await.is_ok();
        let Some(mut page) = assemble_page(db, pid).await.ok() else {
            return Ok(None);
        };
        // Enforce unpublished page visibility unless caller holds manage_pages.
        let is_visible = page.is_published.unwrap_or(false)
            && page
                .published_at
                .map(|dt| dt <= chrono::Utc::now())
                .unwrap_or(true);
        if !is_visible && !has_manage_pages {
            return Ok(None);
        }
        if !has_manage_pages {
            page.attributes.retain(|sa| {
                sa.attribute
                    .as_ref()
                    .and_then(|a| a.visible_in_storefront)
                    .unwrap_or(true)
            });
        }
        Ok(Some(page))
    }

    /// One page type (Django `pageType`).
    async fn page_type(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::PageType>> {
        crate::account::require_any_perm(ctx, &["manage_pages", "manage_page_types_and_attributes"]).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some((ty, raw)) = crate::common::split_gid_or_raw(&id.0) else {
            return Err(Error::new(format!(
                "Invalid ID: {}. Expected: PageType.",
                id.0
            )));
        };
        if ty != "PageType" {
            return Ok(None);
        }
        let Ok(ptid) = raw.trim().parse::<i32>() else {
            return Err(Error::new(format!(
                "Invalid ID: {}. Expected: PageType.",
                id.0
            )));
        };
        assemble_page_type(db, ptid).await
    }

    /// Page types list (Django `pageTypes`): search/slugs + name sort.
    async fn page_types(
        &self, ctx: &Context<'_>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::PageTypeSortingInput>,
        filter: Option<gen::PageTypeFilterInput>,
        before: Option<String>, after: Option<String>, first: Option<i32>, last: Option<i32>,
    ) -> Result<Option<gen::PageTypeCountableConnection>> {
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut cond = Condition::all();
        if let Some(f) = filter.as_ref() {
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                let mut any = Condition::any();
                any = any.add(saleor_rustify_db::entities::page_pagetype::Column::Name.like(format!("%{s}%")));
                any = any.add(saleor_rustify_db::entities::page_pagetype::Column::Slug.like(format!("%{s}%")));
                cond = cond.add(any);
            }
            let slugs = f.slugs.clone().unwrap_or_default();
            if !slugs.is_empty() {
                cond = cond.add(saleor_rustify_db::entities::page_pagetype::Column::Slug.is_in(slugs));
            }
        }
        let asc = sort_by.as_ref().map(|s| matches!(s.direction, gen::OrderDirection::ASC)).unwrap_or(true);
        let mut q = saleor_rustify_db::entities::page_pagetype::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::page_pagetype::Column::Id)
            .filter(cond);
        q = match sort_by.as_ref().map(|s| s.field) {
            Some(gen::PageTypeSortField::SLUG) if asc => q
                .order_by_asc(saleor_rustify_db::entities::page_pagetype::Column::Slug)
                .order_by_asc(saleor_rustify_db::entities::page_pagetype::Column::Id),
            Some(gen::PageTypeSortField::SLUG) => q
                .order_by_desc(saleor_rustify_db::entities::page_pagetype::Column::Slug)
                .order_by_desc(saleor_rustify_db::entities::page_pagetype::Column::Id),
            Some(gen::PageTypeSortField::NAME) if asc => q
                .order_by_asc(saleor_rustify_db::entities::page_pagetype::Column::Name)
                .order_by_asc(saleor_rustify_db::entities::page_pagetype::Column::Id),
            Some(gen::PageTypeSortField::NAME) => q
                .order_by_desc(saleor_rustify_db::entities::page_pagetype::Column::Name)
                .order_by_desc(saleor_rustify_db::entities::page_pagetype::Column::Id),
            None if asc => q.order_by_asc(saleor_rustify_db::entities::page_pagetype::Column::Id),
            None => q.order_by_desc(saleor_rustify_db::entities::page_pagetype::Column::Id),
        };
        let ids: Vec<i32> = q.into_tuple().all(db).await.map_err(|e| Error::new(e.to_string()))?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let mut edges = vec![];
        let total = ids.len() as i32;
        for (idx, ptid) in ids.into_iter().skip(off).take(lim).enumerate() {
            edges.push(gen::PageTypeCountableEdge {
                cursor: Some(crate::common::encode_cursor(off + idx)),
                node: assemble_page_type(db, ptid).await?,
            });
        }
        let has_next_page = off + edges.len() < total as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::PageTypeCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }),
            edges,
            total_count: Some(total),
        }))
    }

    /// One legacy sale (Django `sale`, promotion-backed).
    async fn sale(&self, ctx: &Context<'_>, id: ID, channel: Option<String>) -> Result<Option<gen::Sale>> {
        crate::account::require_user_or_app_perm(ctx, "manage_discounts").await?;
        let _ = channel;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(pid) = resolve_sale_uuid(db, &id.0).await? else { return Ok(None) };
        assemble_sale(db, pid).await
    }

    /// Legacy sales list (Django `sales`: legacy-origin promotions).
    async fn sales(
        &self, ctx: &Context<'_>,
        filter: Option<gen::SaleFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::SaleSortingInput>,
        channel: Option<String>,
        query: Option<String>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
    ) -> Result<Option<gen::SaleCountableConnection>> {
        crate::account::require_user_or_app_perm(ctx, "manage_discounts").await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let channel_slug = match channel.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            Some(s) => Some(s.to_string()),
            None if matches!(sort_by.as_ref().map(|s| &s.field), Some(gen::SaleSortField::VALUE)) => {
                let row = db.query_one(Statement::from_string(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT slug FROM channel_channel ORDER BY id ASC LIMIT 1".to_string(),
                )).await.map_err(|e| Error::new(e.to_string()))?;
                match row.and_then(|r| r.try_get::<String>("", "slug").ok()) {
                    Some(s) => Some(s),
                    None => return Err(Error::new("A default channel does not exist.")),
                }
            }
            None => None,
        };
        let mut conds: Vec<String> = vec!["(p.old_sale_id IS NOT NULL OR p.metadata->>'legacy_sale' = 'true')".into()];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(ref cs) = channel_slug {
            params.push(cs.clone().into());
            let cp = params.len();
            conds.push(format!(
                "EXISTS(SELECT 1 FROM discount_promotionrule pr JOIN discount_promotionrule_channels prc ON prc.promotionrule_id = pr.id JOIN channel_channel ch ON ch.id = prc.channel_id WHERE pr.promotion_id = p.id AND ch.slug = ${cp})"
            ));
        }
        if let Some(s) = query.as_ref().or_else(|| filter.as_ref().and_then(|f| f.search.as_ref())).filter(|s| !s.trim().is_empty()) {
            params.push(format!("%{}%", s.trim()).into());
            let sp = params.len();
            conds.push(format!("p.name ILIKE ${sp}"));
        }
        if let Some(f) = filter.as_ref() {
            if let Some(statuses) = f.status.as_ref().filter(|s| !s.is_empty()) {
                let mut sparts = vec![];
                for st in statuses {
                    match st {
                        gen::DiscountStatusEnum::ACTIVE => sparts.push("(p.start_date <= NOW() AND (p.end_date IS NULL OR p.end_date >= NOW()))"),
                        gen::DiscountStatusEnum::EXPIRED => sparts.push("(p.end_date IS NOT NULL AND p.end_date < NOW())"),
                        gen::DiscountStatusEnum::SCHEDULED => sparts.push("(p.start_date > NOW())"),
                    }
                }
                if !sparts.is_empty() {
                    conds.push(format!("({})", sparts.join(" OR ")));
                }
            }
            if let Some(ref st) = f.sale_type {
                let rvt = match st {
                    gen::DiscountValueTypeEnum::FIXED => "fixed",
                    gen::DiscountValueTypeEnum::PERCENTAGE => "percentage",
                };
                params.push(rvt.into());
                let tp = params.len();
                conds.push(format!(
                    "EXISTS(SELECT 1 FROM discount_promotionrule pr WHERE pr.promotion_id = p.id AND LOWER(pr.reward_value_type) = ${tp})"
                ));
            }
            if let Some(started) = f.started.as_ref() {
                if let Some(gte) = started.gte {
                    params.push(gte.into());
                    conds.push(format!("p.start_date >= ${}", params.len()));
                }
                if let Some(lte) = started.lte {
                    params.push(lte.into());
                    conds.push(format!("p.start_date <= ${}", params.len()));
                }
            }
            if let Some(updated) = f.updated_at.as_ref() {
                if let Some(gte) = updated.gte {
                    params.push(gte.into());
                    conds.push(format!("p.updated_at >= ${}", params.len()));
                }
                if let Some(lte) = updated.lte {
                    params.push(lte.into());
                    conds.push(format!("p.updated_at <= ${}", params.len()));
                }
            }
            if let Some(metas) = f.metadata.as_ref() {
                for m in metas {
                    params.push(m.key.clone().into());
                    let kp = params.len();
                    if let Some(v) = m.value.as_ref() {
                        params.push(v.clone().into());
                        let vp = params.len();
                        conds.push(format!("p.metadata ->> ${kp} = ${vp}"));
                    } else {
                        conds.push(format!("p.metadata ? ${kp}"));
                    }
                }
            }
        }
        let desc = matches!(sort_by.as_ref().map(|s| &s.direction), Some(gen::OrderDirection::DESC));
        let value_expr = if let Some(ref cs) = channel_slug {
            params.push(cs.clone().into());
            let vp = params.len();
            format!("(SELECT pr.reward_value FROM discount_promotionrule pr JOIN discount_promotionrule_channels prc ON prc.promotionrule_id = pr.id JOIN channel_channel ch ON ch.id = prc.channel_id WHERE pr.promotion_id = p.id AND ch.slug = ${vp} ORDER BY pr.reward_value ASC NULLS LAST LIMIT 1)")
        } else {
            "(SELECT pr.reward_value FROM discount_promotionrule pr WHERE pr.promotion_id = p.id ORDER BY pr.reward_value ASC NULLS LAST LIMIT 1)".to_string()
        };
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::SaleSortField::NAME) if desc => "p.name DESC, p.id DESC".to_string(),
            Some(gen::SaleSortField::NAME) => "p.name ASC, p.id ASC".to_string(),
            Some(gen::SaleSortField::STARTDATE) if desc => "p.start_date DESC, p.id DESC".to_string(),
            Some(gen::SaleSortField::STARTDATE) => "p.start_date ASC, p.id ASC".to_string(),
            Some(gen::SaleSortField::ENDDATE) if desc => "p.end_date DESC NULLS LAST, p.id DESC".to_string(),
            Some(gen::SaleSortField::ENDDATE) => "p.end_date ASC NULLS LAST, p.id ASC".to_string(),
            Some(gen::SaleSortField::VALUE) if desc => format!("{value_expr} DESC NULLS LAST, p.name DESC, p.id DESC"),
            Some(gen::SaleSortField::VALUE) => format!("{value_expr} ASC NULLS LAST, p.name ASC, p.id ASC"),
            Some(gen::SaleSortField::TYPE) if desc => "(SELECT LOWER(pr.reward_value_type) FROM discount_promotionrule pr WHERE pr.promotion_id = p.id LIMIT 1) DESC NULLS LAST, p.id DESC".to_string(),
            Some(gen::SaleSortField::TYPE) => "(SELECT LOWER(pr.reward_value_type) FROM discount_promotionrule pr WHERE pr.promotion_id = p.id LIMIT 1) ASC NULLS LAST, p.id ASC".to_string(),
            Some(gen::SaleSortField::CREATEDAT) if desc => "p.created_at DESC, p.id DESC".to_string(),
            Some(gen::SaleSortField::CREATEDAT) => "p.created_at ASC, p.id ASC".to_string(),
            Some(gen::SaleSortField::LASTMODIFIEDAT) if desc => "p.updated_at DESC, p.id DESC".to_string(),
            Some(gen::SaleSortField::LASTMODIFIEDAT) => "p.updated_at ASC, p.id ASC".to_string(),
            _ if desc => "p.created_at DESC, p.id DESC".to_string(),
            _ => "p.name ASC, p.id ASC".to_string(),
        };
        let sql = format!("SELECT p.id::text AS id FROM discount_promotion p WHERE {} ORDER BY {order}", conds.join(" AND "));
        let rows = db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params))
            .await.map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<uuid::Uuid> = rows.into_iter().filter_map(|r| r.try_get::<String>("", "id").ok()?.parse().ok()).collect();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let mut edges = vec![];
        let total = ids.len() as i32;
        for (idx, pid) in ids.into_iter().skip(off).take(lim).enumerate() {
            edges.push(gen::SaleCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: assemble_sale(db, pid).await? });
        }
        let has_next_page = off + edges.len() < total as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::SaleCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }),
            edges,
            total_count: Some(total),
        }))
    }

    /// One voucher (Django `voucher(id, externalReference)`).
    async fn voucher(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        channel: Option<String>,
    ) -> Result<Option<gen::Voucher>> {
        crate::account::require_perm(ctx, "manage_discounts").await?;
        let _ = channel;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let resolved_id = if let Some(i) = id {
            saleor_rustify_db::catalog::parse_gid(&i.0)
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            saleor_rustify_db::entities::discount_voucher::Entity::find()
                .filter(saleor_rustify_db::entities::discount_voucher::Column::ExternalReference.eq(ext))
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .map(|v| v.id)
        } else {
            None
        };
        let Some(vid) = resolved_id else { return Ok(None) };
        match assemble_voucher(db, vid).await {
            Ok(v) => Ok(Some(v)),
            Err(_) => Ok(None),
        }
    }

    /// Vouchers list (Django `vouchers`).
    async fn vouchers(
        &self, ctx: &Context<'_>,
        filter: Option<gen::VoucherFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::VoucherSortingInput>,
        channel: Option<String>,
        query: Option<String>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
    ) -> Result<Option<gen::VoucherCountableConnection>> {
        crate::account::require_user_or_app_perm(ctx, "manage_discounts").await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let channel_slug = channel.as_ref().map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(ref cs) = channel_slug {
            params.push(cs.clone().into());
            let cp = params.len();
            conds.push(format!(
                "EXISTS(SELECT 1 FROM discount_voucherchannellisting vcl JOIN channel_channel ch ON ch.id = vcl.channel_id WHERE vcl.voucher_id = v.id AND ch.slug = ${cp})"
            ));
        }
        if let Some(s) = query.as_ref().or_else(|| filter.as_ref().and_then(|f| f.search.as_ref())).filter(|s| !s.trim().is_empty()) {
            params.push(format!("%{}%", s.trim()).into());
            let sp = params.len();
            conds.push(format!(
                "(v.name ILIKE ${sp} OR EXISTS(SELECT 1 FROM discount_vouchercode vc WHERE vc.voucher_id = v.id AND vc.code ILIKE ${sp}))"
            ));
        }
        if let Some(f) = filter.as_ref() {
            if let Some(ids) = f.ids.as_ref() {
                if ids.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let parsed: Vec<i32> = ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if parsed.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("v.id IN ({ph})"));
                        params.extend(parsed.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(statuses) = f.status.as_ref().filter(|s| !s.is_empty()) {
                let mut sparts = vec![];
                for st in statuses {
                    match st {
                        gen::DiscountStatusEnum::ACTIVE => sparts.push("(v.start_date <= NOW() AND (v.end_date IS NULL OR v.end_date >= NOW()))"),
                        gen::DiscountStatusEnum::EXPIRED => sparts.push("(v.end_date IS NOT NULL AND v.end_date < NOW())"),
                        gen::DiscountStatusEnum::SCHEDULED => sparts.push("(v.start_date > NOW())"),
                    }
                }
                if !sparts.is_empty() {
                    conds.push(format!("({})", sparts.join(" OR ")));
                }
            }
            if let Some(tu) = f.times_used.as_ref() {
                if let Some(gte) = tu.gte {
                    params.push(gte.into());
                    conds.push(format!("COALESCE((SELECT SUM(vc.used) FROM discount_vouchercode vc WHERE vc.voucher_id = v.id), 0) >= ${}", params.len()));
                }
                if let Some(lte) = tu.lte {
                    params.push(lte.into());
                    conds.push(format!("COALESCE((SELECT SUM(vc.used) FROM discount_vouchercode vc WHERE vc.voucher_id = v.id), 0) <= ${}", params.len()));
                }
            }
            if let Some(dtypes) = f.discount_type.as_ref().filter(|d| !d.is_empty()) {
                let mut dparts = vec![];
                for dt in dtypes {
                    match dt {
                        gen::VoucherDiscountType::FIXED => dparts.push("(LOWER(v.discount_value_type) = 'fixed' AND LOWER(v.\"type\") <> 'shipping')"),
                        gen::VoucherDiscountType::PERCENTAGE => dparts.push("(LOWER(v.discount_value_type) = 'percentage' AND LOWER(v.\"type\") <> 'shipping')"),
                        gen::VoucherDiscountType::SHIPPING => dparts.push("(LOWER(v.\"type\") = 'shipping')"),
                    }
                }
                if !dparts.is_empty() {
                    conds.push(format!("({})", dparts.join(" OR ")));
                }
            }
            if let Some(started) = f.started.as_ref() {
                if let Some(gte) = started.gte {
                    params.push(gte.into());
                    conds.push(format!("v.start_date >= ${}", params.len()));
                }
                if let Some(lte) = started.lte {
                    params.push(lte.into());
                    conds.push(format!("v.start_date <= ${}", params.len()));
                }
            }
            if let Some(metas) = f.metadata.as_ref() {
                for m in metas {
                    params.push(m.key.clone().into());
                    let kp = params.len();
                    if let Some(v) = m.value.as_ref() {
                        params.push(v.clone().into());
                        let vp = params.len();
                        conds.push(format!("v.metadata ->> ${kp} = ${vp}"));
                    } else {
                        conds.push(format!("v.metadata ? ${kp}"));
                    }
                }
            }
        }
        let desc = matches!(sort_by.as_ref().map(|s| &s.direction), Some(gen::OrderDirection::DESC));
        let value_expr = if let Some(ref cs) = channel_slug {
            params.push(cs.clone().into());
            let vp = params.len();
            format!("(SELECT vcl.discount_value FROM discount_voucherchannellisting vcl JOIN channel_channel ch ON ch.id = vcl.channel_id WHERE vcl.voucher_id = v.id AND ch.slug = ${vp} LIMIT 1)")
        } else {
            "(SELECT vcl.discount_value FROM discount_voucherchannellisting vcl WHERE vcl.voucher_id = v.id ORDER BY vcl.id ASC LIMIT 1)".to_string()
        };
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::VoucherSortField::CODE) if desc => "(SELECT MIN(vc.code) FROM discount_vouchercode vc WHERE vc.voucher_id = v.id) DESC NULLS LAST, v.id DESC".to_string(),
            Some(gen::VoucherSortField::CODE) => "(SELECT MIN(vc.code) FROM discount_vouchercode vc WHERE vc.voucher_id = v.id) ASC NULLS LAST, v.id ASC".to_string(),
            Some(gen::VoucherSortField::NAME) if desc => "v.name DESC NULLS LAST, v.id DESC".to_string(),
            Some(gen::VoucherSortField::NAME) => "v.name ASC NULLS LAST, v.id ASC".to_string(),
            Some(gen::VoucherSortField::STARTDATE) if desc => "v.start_date DESC, v.id DESC".to_string(),
            Some(gen::VoucherSortField::STARTDATE) => "v.start_date ASC, v.id ASC".to_string(),
            Some(gen::VoucherSortField::ENDDATE) if desc => "v.end_date DESC NULLS LAST, v.id DESC".to_string(),
            Some(gen::VoucherSortField::ENDDATE) => "v.end_date ASC NULLS LAST, v.id ASC".to_string(),
            Some(gen::VoucherSortField::VALUE) if desc => format!("{value_expr} DESC NULLS LAST, v.id DESC"),
            Some(gen::VoucherSortField::VALUE) => format!("{value_expr} ASC NULLS LAST, v.id ASC"),
            Some(gen::VoucherSortField::TYPE) if desc => "v.\"type\" DESC, v.id DESC".to_string(),
            Some(gen::VoucherSortField::TYPE) => "v.\"type\" ASC, v.id ASC".to_string(),
            Some(gen::VoucherSortField::USAGELIMIT) if desc => "v.usage_limit DESC NULLS LAST, v.id DESC".to_string(),
            Some(gen::VoucherSortField::USAGELIMIT) => "v.usage_limit ASC NULLS LAST, v.id ASC".to_string(),
            _ if desc => "v.id DESC".to_string(),
            _ => "v.id ASC".to_string(),
        };
        let where_sql = if conds.is_empty() { String::new() } else { format!("WHERE {}", conds.join(" AND ")) };
        let sql = format!("SELECT v.id FROM discount_voucher v {where_sql} ORDER BY {order}");
        let rows = db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params))
            .await.map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<i32> = rows.into_iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let mut edges = vec![];
        let total = ids.len() as i32;
        for (idx, vid) in ids.into_iter().skip(off).take(lim).enumerate() {
            let v = assemble_voucher(db, vid).await?;
            edges.push(gen::VoucherCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(v) });
        }
        let has_next_page = off + edges.len() < total as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::VoucherCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }),
            edges,
            total_count: Some(total),
        }))
    }

    /// One warehouse by id or external reference (Django `warehouse`).
    async fn warehouse(
        &self, ctx: &Context<'_>, id: Option<ID>, #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<Option<gen::Warehouse>> {
        let _ = crate::account::require_any_perm(ctx, &["manage_products", "manage_orders", "manage_shipping"]).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let wid = match resolve_warehouse_id(db, id.as_ref(), external_reference.as_deref()).await {
            Ok(w) => w,
            Err(_) => return Ok(None),
        };
        warehouse_gen(db, wid).await.map_err(Error::new)
    }

    /// One webhook (Django `webhook`).
    async fn webhook(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::Webhook>> {
        let actor = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let hid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        if let Some(caller_app) = crate::account::app_scope(ctx, db, actor).await? {
            use sea_orm::EntityTrait;
            let row = saleor_rustify_db::entities::webhook_webhook::Entity::find_by_id(hid)
                .one(db).await.map_err(|e| Error::new(e.to_string()))?;
            match row {
                Some(w) if w.app_id == caller_app => {}
                _ => return Err(crate::common::permission_denied(&["manage_apps"])),
            }
        }
        crate::apps::assemble_webhook(db, hid).await
    }

    /// Per-country tax rates (Django `taxCountryConfigurations`).
    async fn tax_country_configurations(&self, ctx: &Context<'_>) -> Result<Vec<gen::TaxCountryConfiguration>> {
        crate::account::require_staff_or_app(ctx).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, Statement};
        let rows = db.query_all(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT DISTINCT country FROM tax_taxclasscountryrate ORDER BY country".to_string(),
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let mut out = vec![];
        for r in rows {
            let Ok(cc) = r.try_get::<String>("", "country") else { continue };
            let rates = saleor_rustify_db::entities::tax_taxclasscountryrate::Entity::find()
                .filter(saleor_rustify_db::entities::tax_taxclasscountryrate::Column::Country.eq(cc.clone()))
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let mut list = vec![];
            for rate in rates {
                let tc = match rate.tax_class_id {
                    Some(tid) => Some(Box::new(assemble_tax_class(db, tid).await?)),
                    None => None,
                };
                list.push(gen::TaxClassCountryRate {
                    country: Some(crate::common::GqlCountryDisplay { code: cc.clone(), country: crate::common::country_name(&cc) }),
                    rate: Some(rate.rate.to_string().parse::<f64>().unwrap_or(0.0)),
                    tax_class: tc,
                });
            }
            out.push(gen::TaxCountryConfiguration {
                country: Some(crate::common::GqlCountryDisplay { code: cc.clone(), country: crate::common::country_name(&cc) }),
                tax_class_country_rates: list,
            });
        }
        Ok(out)
    }

    /// One plugin by id (Django `plugin`: global or channel-scoped id).
    async fn plugin(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::Plugin>> {
        let _ = crate::account::require_perm(ctx, "manage_plugins").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        assemble_plugin(db, &id.0).await
    }

    /// Plugins list (Django `plugins`).
    async fn plugins(
        &self, ctx: &Context<'_>,
        filter: Option<gen::PluginFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::PluginSortingInput>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
    ) -> Result<Option<gen::PluginCountableConnection>> {
        let _ = (filter, sort_by, before, last);
        let _ = crate::account::require_perm(ctx, "manage_plugins").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db.query_all(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT DISTINCT identifier FROM plugins_pluginconfiguration ORDER BY identifier".to_string(),
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<String> = rows.into_iter().filter_map(|r| r.try_get::<String>("", "identifier").ok()).collect();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let mut edges = vec![];
        let total = ids.len() as i32;
        for (idx, ident) in ids.into_iter().skip(off).take(lim).enumerate() {
            if let Some(p) = assemble_plugin_by_identifier(db, &ident).await? {
                edges.push(gen::PluginCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(p) });
            }
        }
        let has_next_page = off + edges.len() < total as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::PluginCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Taxes → channels page: per-channel tax configurations with
    /// per-country overrides.
    async fn tax_configurations(
        &self, ctx: &Context<'_>,
        filter: Option<gen::TaxConfigurationFilterInput>,
        before: Option<String>, after: Option<String>, first: Option<i32>, last: Option<i32>,
    ) -> Result<Option<gen::TaxConfigurationCountableConnection>> {
        crate::account::require_staff_or_app(ctx).await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        use std::collections::HashMap;
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(f) = filter.as_ref() {
            if let Some(ids) = f.ids.as_ref() {
                let list: Vec<i32> = ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                if !list.is_empty() {
                    let ph = (1..=list.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
                    conds.push(format!("t.id IN ({ph})"));
                    params.extend(list.into_iter().map(|i| i.into()));
                }
            }
        }
        let where_sql = if conds.is_empty() { String::new() } else { format!("WHERE {}", conds.join(" AND ")) };
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT t.id, t.channel_id, c.slug AS channel_slug, c.name AS channel_name, t.charge_taxes, t.tax_calculation_strategy, t.display_gross_prices, t.prices_entered_with_tax, t.tax_app_id, t.use_weighted_tax_for_shipping, t.metadata, t.private_metadata FROM tax_taxconfiguration t JOIN channel_channel c ON c.id = t.channel_id {where_sql} ORDER BY t.id"),
            params,
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let tids: Vec<i32> = rows.iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
        let mut per_country: HashMap<i32, Vec<gen::TaxConfigurationPerCountry>> = HashMap::new();
        if !tids.is_empty() {
            let list = (1..=tids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
            for r in db.query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("SELECT tax_configuration_id, country, charge_taxes, tax_calculation_strategy, display_gross_prices, tax_app_id, use_weighted_tax_for_shipping FROM tax_taxconfigurationpercountry WHERE tax_configuration_id IN ({list}) ORDER BY country"),
                tids.iter().map(|i| (*i).into()).collect::<Vec<sea_orm::Value>>(),
            )).await.map_err(|e| Error::new(e.to_string()))? {
                if let (Ok(tid), Ok(code)) = (r.try_get::<i32>("", "tax_configuration_id"), r.try_get::<String>("", "country")) {
                    per_country.entry(tid).or_default().push(gen::TaxConfigurationPerCountry {
                        country: Some(crate::common::GqlCountryDisplay { code: code.clone(), country: crate::common::country_name(&code) }),
                        charge_taxes: r.try_get::<bool>("", "charge_taxes").ok(),
                        tax_calculation_strategy: r.try_get::<Option<String>>("", "tax_calculation_strategy").ok().flatten(),
                        display_gross_prices: r.try_get::<bool>("", "display_gross_prices").ok(),
                        tax_app_id: r.try_get::<Option<String>>("", "tax_app_id").ok().flatten(),
                        use_weighted_tax_for_shipping: r.try_get::<bool>("", "use_weighted_tax_for_shipping").ok(),
                    });
                }
            }
        }
        let meta = |r: &sea_orm::QueryResult, c: &str| {
            r.try_get::<serde_json::Value>("", c).ok()
                .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
        };
        let total = rows.len() as i32;
        let edges: Vec<_> = rows.into_iter().skip(off).take(lim).enumerate().filter_map(|(idx, r)| {
            let (tid, ch) = (r.try_get::<i32>("", "id").ok()?, r.try_get::<i32>("", "channel_id").ok()?);
            let mut channel = crate::metadata::lit_channel(crate::common::gid("Channel", ch), vec![], vec![]);
            channel.name = r.try_get::<String>("", "channel_name").ok();
            Some(gen::TaxConfigurationCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(gen::TaxConfiguration {
                id: Some(ID(crate::common::gid("TaxConfiguration", tid))),
                private_metadata: meta(&r, "private_metadata"),
                metadata: meta(&r, "metadata"),
                channel: Some(Box::new(channel)),
                charge_taxes: r.try_get::<bool>("", "charge_taxes").ok(),
                tax_calculation_strategy: r.try_get::<Option<String>>("", "tax_calculation_strategy").ok().flatten(),
                display_gross_prices: r.try_get::<bool>("", "display_gross_prices").ok(),
                prices_entered_with_tax: r.try_get::<bool>("", "prices_entered_with_tax").ok(),
                countries: per_country.get(&tid).cloned().unwrap_or_default(),
                tax_app_id: r.try_get::<Option<String>>("", "tax_app_id").ok().flatten(),
                use_weighted_tax_for_shipping: r.try_get::<bool>("", "use_weighted_tax_for_shipping").ok(),
            })})
        }).collect();
        let has_next_page = off + edges.len() < total as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::TaxConfigurationCountableConnection { page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }), edges, total_count: Some(total) }))
    }

    /// Shipping zones with channels + warehouses (channel setup banner
    /// coverage + zone pages). `channel` slug narrows to that channel.
    async fn shipping_zones(
        &self, ctx: &Context<'_>,
        filter: Option<gen::ShippingZoneFilterInput>, channel: Option<String>,
        before: Option<String>, after: Option<String>, first: Option<i32>, last: Option<i32>,
    ) -> Result<Option<gen::ShippingZoneCountableConnection>> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let _ = (filter, before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let (sql, params): (String, Vec<sea_orm::Value>) = match channel {
            Some(slug) => (
                "SELECT z.id FROM shipping_shippingzone z JOIN shipping_shippingzone_channels zc ON zc.shippingzone_id = z.id \
                 JOIN channel_channel c ON c.id = zc.channel_id WHERE c.slug = $1 ORDER BY z.id".into(),
                vec![slug.into()]),
            None => ("SELECT id FROM shipping_shippingzone ORDER BY id".into(), vec![]),
        };
        let rows = db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params))
            .await.map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<i32> = rows.into_iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
        let total = ids.len() as i32;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(1, 100) as usize;
        let mut edges = vec![];
        for (idx, zid) in ids.into_iter().skip(off).take(lim).enumerate() {
            if let Some(z) = assemble_zone(db, zid).await.map_err(Error::new)? {
                edges.push(gen::ShippingZoneCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(z) });
            }
        }
        Ok(Some(gen::ShippingZoneCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page: false, has_previous_page: off > 0, start_cursor: None, end_cursor: None }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Saleor `giftCard(id)` — details page (was a None stub).
    async fn gift_card(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::GiftCard>> {
        crate::account::require_any_perm(ctx, &["manage_gift_card"]).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let invalid = |ctx: &Context<'_>| {
            let se = crate::common::graphql_error(&format!(
                "Invalid ID: {}. Expected: GiftCard.", id.0
            ))
            .into_server_error(ctx.item.pos);
            ctx.add_error(se);
        };
        let Some((kind, pk_s)) = crate::common::split_gid(&id.0) else {
            invalid(ctx);
            return Ok(None);
        };
        if kind != "GiftCard" {
            return Ok(None);
        }
        let Ok(gid) = pk_s.parse::<i32>() else {
            invalid(ctx);
            return Ok(None);
        };
        Ok(assemble_gift_card(db, gid).await.map_err(Error::new)?)
    }

    /// Saleor `shippingZone(id)`.
    async fn shipping_zone(&self, ctx: &Context<'_>, id: ID, channel: Option<String>) -> Result<Option<gen::ShippingZone>> {
        crate::account::require_any_perm(ctx, &["manage_shipping"]).await?;
        let _ = channel;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use base64::Engine as _;
        let invalid_err = || {
            let mut se = Error::new(format!("Invalid ID: {}. Expected: ShippingZone.", id.0))
                .into_server_error(ctx.item.pos);
            se.path.push(async_graphql::PathSegment::Field("shippingZone".to_string()));
            se
        };
        let Some(decoded) = base64::engine::general_purpose::STANDARD
            .decode(id.0.as_bytes())
            .ok()
            .and_then(|b| String::from_utf8(b).ok())
        else {
            ctx.add_error(invalid_err());
            return Ok(None);
        };
        let Some((kind, pk_s)) = decoded.split_once(':') else {
            ctx.add_error(invalid_err());
            return Ok(None);
        };
        if kind != "ShippingZone" {
            return Ok(None);
        }
        let Ok(zid) = pk_s.parse::<i32>() else {
            ctx.add_error(invalid_err());
            return Ok(None);
        };
        Ok(assemble_zone(db, zid).await.map_err(Error::new)?)
    }

    /// Dashboard gift-card list: search/filter/sort server-side; product,
    /// tags and balances per row.
    async fn gift_cards(
        &self, ctx: &Context<'_>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::GiftCardSortingInput>,
        filter: Option<gen::GiftCardFilterInput>,
        search: Option<String>,
        before: Option<String>, after: Option<String>, first: Option<i32>, last: Option<i32>,
    ) -> Result<Option<gen::GiftCardCountableConnection>> {
        crate::account::require_any_perm(ctx, &["manage_gift_card"]).await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        use std::collections::HashMap;
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(s) = search.as_ref().filter(|s| !s.trim().is_empty()) {
            params.push(format!("%{}%", s.trim()).into());
            let p = params.len();
            conds.push(format!(
                "(g.code ILIKE ${p} OR g.assigned_to_email ILIKE ${p} OR g.created_by_email ILIKE ${p} OR g.used_by_email ILIKE ${p} OR EXISTS(SELECT 1 FROM giftcard_giftcard_tags gt JOIN giftcard_giftcardtag t ON t.id = gt.giftcardtag_id WHERE gt.giftcard_id = g.id AND t.name ILIKE ${p}) OR EXISTS(SELECT 1 FROM product_product pp WHERE pp.id = g.product_id AND pp.name ILIKE ${p}))"
            ));
        }
        let has_currency_filter = filter.as_ref().and_then(|f| f.currency.as_ref()).map(|s| !s.trim().is_empty()).unwrap_or(false);
        if let Some(f) = filter.as_ref() {
            if let Some(a) = f.is_active {
                params.push(a.into());
                conds.push(format!("g.is_active = ${}", params.len()));
            }
            if let Some(c) = f.code.as_ref().filter(|s| !s.trim().is_empty()) {
                params.push(format!("%{}%", c.trim()).into());
                conds.push(format!("g.code ILIKE ${}", params.len()));
            }
            if let Some(c) = f.currency.as_ref() {
                params.push(c.clone().into());
                conds.push(format!("g.currency = ${}", params.len()));
            }
            if let Some(e) = f.created_by_email.as_ref() {
                params.push(e.clone().into());
                conds.push(format!("g.created_by_email = ${}", params.len()));
            }
            if let Some(u) = f.used {
                conds.push(if u { "g.used_by_id IS NOT NULL".into() } else { "g.used_by_id IS NULL".into() });
            }
            if let Some(cb) = f.current_balance.as_ref() {
                if !has_currency_filter {
                    return Err(Error::new("You must provide a `currency` filter parameter for filtering by price."));
                }
                if let Some(gte) = cb.gte {
                    if !gte.is_finite() {
                        return Err(Error::new("Invalid currentBalance.gte value."));
                    }
                    let d = gte.to_string().parse::<rust_decimal::Decimal>()
                        .map_err(|_| Error::new("Invalid currentBalance.gte value."))?;
                    params.push(d.into());
                    conds.push(format!("g.current_balance_amount >= ${}", params.len()));
                }
                if let Some(lte) = cb.lte {
                    if !lte.is_finite() {
                        return Err(Error::new("Invalid currentBalance.lte value."));
                    }
                    let d = lte.to_string().parse::<rust_decimal::Decimal>()
                        .map_err(|_| Error::new("Invalid currentBalance.lte value."))?;
                    params.push(d.into());
                    conds.push(format!("g.current_balance_amount <= ${}", params.len()));
                }
            }
            if let Some(ib) = f.initial_balance.as_ref() {
                if !has_currency_filter {
                    return Err(Error::new("You must provide a `currency` filter parameter for filtering by price."));
                }
                if let Some(gte) = ib.gte {
                    if !gte.is_finite() {
                        return Err(Error::new("Invalid initialBalance.gte value."));
                    }
                    let d = gte.to_string().parse::<rust_decimal::Decimal>()
                        .map_err(|_| Error::new("Invalid initialBalance.gte value."))?;
                    params.push(d.into());
                    conds.push(format!("g.initial_balance_amount >= ${}", params.len()));
                }
                if let Some(lte) = ib.lte {
                    if !lte.is_finite() {
                        return Err(Error::new("Invalid initialBalance.lte value."));
                    }
                    let d = lte.to_string().parse::<rust_decimal::Decimal>()
                        .map_err(|_| Error::new("Invalid initialBalance.lte value."))?;
                    params.push(d.into());
                    conds.push(format!("g.initial_balance_amount <= ${}", params.len()));
                }
            }
            if let Some(prods) = f.products.as_ref() {
                if prods.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let list: Vec<i32> = prods.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if list.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=list.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("g.product_id IN ({ph})"));
                        params.extend(list.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(users) = f.used_by.as_ref() {
                if users.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let list: Vec<i32> = users.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if list.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=list.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("g.used_by_id IN ({ph})"));
                        params.extend(list.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(users) = f.assigned_to.as_ref() {
                if users.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let list: Vec<i32> = users.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if list.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=list.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("g.assigned_to_id IN ({ph})"));
                        params.extend(list.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(tags) = f.tags.as_ref().filter(|t| !t.is_empty()) {
                let base = params.len();
                let ph = (1..=tags.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                conds.push(format!("EXISTS(SELECT 1 FROM giftcard_giftcard_tags gt JOIN giftcard_giftcardtag t ON t.id = gt.giftcardtag_id WHERE gt.giftcard_id = g.id AND t.name IN ({ph}))"));
                params.extend(tags.iter().map(|s| s.clone().into()));
            }
            if let Some(metas) = f.metadata.as_ref() {
                for m in metas {
                    params.push(m.key.clone().into());
                    let kp = params.len();
                    if let Some(v) = m.value.as_ref() {
                        params.push(v.clone().into());
                        let vp = params.len();
                        conds.push(format!("g.metadata ->> ${kp} = ${vp}"));
                    } else {
                        conds.push(format!("g.metadata ? ${kp}"));
                    }
                }
            }
        }
        if matches!(sort_by.as_ref().map(|s| &s.field), Some(gen::GiftCardSortField::CURRENTBALANCE)) && !has_currency_filter {
            return Err(Error::new("Sorting by balance requires filtering by currency."));
        }
        let desc = matches!(sort_by.as_ref().map(|s| &s.direction), Some(gen::OrderDirection::DESC));
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::GiftCardSortField::CURRENTBALANCE) if desc => "g.current_balance_amount DESC, g.code DESC, g.id DESC",
            Some(gen::GiftCardSortField::CURRENTBALANCE) => "g.current_balance_amount ASC, g.code ASC, g.id ASC",
            Some(gen::GiftCardSortField::CREATEDAT) if desc => "g.created_at DESC, g.code DESC, g.id DESC",
            Some(gen::GiftCardSortField::CREATEDAT) => "g.created_at ASC, g.code ASC, g.id ASC",
            Some(gen::GiftCardSortField::PRODUCT) if desc => "pr.name DESC NULLS LAST, g.code DESC, g.id DESC",
            Some(gen::GiftCardSortField::PRODUCT) => "pr.name ASC NULLS LAST, g.code ASC, g.id ASC",
            Some(gen::GiftCardSortField::USEDBY) if desc => "uu.email DESC NULLS LAST, g.code DESC, g.id DESC",
            Some(gen::GiftCardSortField::USEDBY) => "uu.email ASC NULLS LAST, g.code ASC, g.id ASC",
            _ if desc => "g.code DESC, g.id DESC",
            _ => "g.code ASC, g.id ASC",
        };
        let where_sql = if conds.is_empty() { String::new() } else { format!("WHERE {}", conds.join(" AND ")) };
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT g.id, g.code, g.is_active, g.created_at, g.created_by_email, g.expiry_date, g.current_balance_amount, g.currency, g.product_id, g.assigned_to_email, g.metadata, g.private_metadata FROM giftcard_giftcard g LEFT JOIN product_product pr ON pr.id = g.product_id LEFT JOIN account_user uu ON uu.id = g.used_by_id {where_sql} ORDER BY {order}"),
            params,
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let all_count = rows.len() as i32;
        let page: Vec<_> = rows.into_iter().skip(off).take(lim).filter_map(|r| {
            let exp: Option<crate::common::GqlDate> = r.try_get::<Option<chrono::NaiveDate>>("", "expiry_date").ok().flatten()
                .map(|d| crate::common::GqlDate(d.format("%Y-%m-%d").to_string()));
            let created = r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "created_at").ok().flatten();
            let meta = r.try_get::<serde_json::Value>("", "metadata").ok()
                .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default();
            let pmeta = r.try_get::<serde_json::Value>("", "private_metadata").ok()
                .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default();
            Some((r.try_get::<i32>("", "id").ok()?,
                  r.try_get::<String>("", "code").ok()?,
                  r.try_get::<bool>("", "is_active").ok()?,
                  created,
                  r.try_get::<Option<String>>("", "created_by_email").ok().flatten(),
                  exp,
                  r.try_get::<rust_decimal::Decimal>("", "current_balance_amount").ok()?,
                  r.try_get::<String>("", "currency").ok()?,
                  r.try_get::<Option<i32>>("", "product_id").ok().flatten(),
                  r.try_get::<Option<String>>("", "assigned_to_email").ok().flatten(),
                  meta,
                  pmeta))
        }).collect();
        // product names + tags, batched
        let pids: Vec<i32> = page.iter().filter_map(|t| t.8).collect();
        let mut pnames: HashMap<i32, String> = HashMap::new();
        if !pids.is_empty() {
            let list = (1..=pids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
            for r in db.query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("SELECT id, name FROM product_product WHERE id IN ({list})"),
                pids.iter().map(|i| (*i).into()).collect::<Vec<sea_orm::Value>>(),
            )).await.map_err(|e| Error::new(e.to_string()))? {
                if let (Ok(id), Ok(name)) = (r.try_get::<i32>("", "id"), r.try_get::<String>("", "name")) {
                    pnames.insert(id, name);
                }
            }
        }
        let gids: Vec<i32> = page.iter().map(|t| t.0).collect();
        let mut tags: HashMap<i32, Vec<gen::GiftCardTag>> = HashMap::new();
        if !gids.is_empty() {
            let list = (1..=gids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
            for r in db.query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("SELECT gt.giftcard_id, t.id, t.name FROM giftcard_giftcard_tags gt JOIN giftcard_giftcardtag t ON t.id = gt.giftcardtag_id WHERE gt.giftcard_id IN ({list})"),
                gids.iter().map(|i| (*i).into()).collect::<Vec<sea_orm::Value>>(),
            )).await.map_err(|e| Error::new(e.to_string()))? {
                if let (Ok(gid), Ok(tid), Ok(name)) = (r.try_get::<i32>("", "giftcard_id"), r.try_get::<i32>("", "id"), r.try_get::<String>("", "name")) {
                    tags.entry(gid).or_default().push(gen::GiftCardTag {
                        id: Some(ID(crate::common::gid("GiftCardTag", tid))),
                        name: Some(name),
                    });
                }
            }
        }
        let edges: Vec<_> = page.into_iter().enumerate().map(|(idx, (id, code, active, created, created_by_email, exp, bal, cur, pid, email, meta, pmeta))| {
            let last4: String = code.chars().rev().take(4).collect::<String>().chars().rev().collect();
            let product = pid.map(|p| {
                let mut pr = crate::metadata::lit_product(crate::common::gid("Product", p), vec![], vec![]);
                pr.name = pnames.get(&p).cloned();
                pr
            });
            let mut gc = crate::metadata::lit_gift_card(crate::common::gid("GiftCard", id), meta, pmeta);
            gc.display_code = Some(last4.clone());
            gc.last4_code_chars = Some(last4);
            gc.created = created;
            gc.created_by_email = created_by_email;
            gc.assigned_to_email = email;
            gc.is_active = Some(active);
            gc.expiry_date = exp;
            gc.product = product;
            gc.tags = tags.get(&id).cloned().unwrap_or_default();
            gc.current_balance = Some(crate::common::Money { amount: bal.to_string().parse::<f64>().unwrap_or(0.0), currency: cur, fraction_digits: None });
            gen::GiftCardCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(gc) }
        }).collect();
        let has_next_page = off + edges.len() < all_count as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::GiftCardCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }),
            edges,
            total_count: Some(all_count),
        }))
    }

    /// Dashboard channels list fetches FULL `...ChannelDetails` per channel
    /// (warehouses drive the setup banner), so the list is fully assembled.
    async fn channels(&self, ctx: &Context<'_>) -> Result<Vec<gen::Channel>> {
        crate::account::require_staff_or_app(ctx).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{EntityTrait, QuerySelect};
        type Ch = saleor_rustify_db::entities::channel_channel::Entity;
        use saleor_rustify_db::entities::channel_channel::Column as ChCol;
        let ids: Vec<i32> = Ch::find()
            .select_only().column(ChCol::Id)
            .into_tuple::<i32>().all(db).await.map_err(|e| Error::new(e.to_string()))?;
        let mut out = vec![];
        for id in ids {
            if let Some(c) = assemble_channel(db, id).await.map_err(|e| Error::new(e.to_string()))? {
                out.push(c);
            }
        }
        Ok(out)
    }

    /// Saleor `channel(id, slug)` — details page (was a None stub → the
    /// dashboard rendered its NotFound page, including `?action=setup`).
    async fn channel(&self, ctx: &Context<'_>, id: Option<ID>, slug: Option<String>) -> Result<Option<gen::Channel>> {
        crate::account::require_any_perm(
            ctx,
            &["manage_channels", "manage_orders", "manage_products", "manage_discounts", "manage_taxes"],
        )
        .await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let cid: Option<i32> = if let Some(i) = id {
            saleor_rustify_db::catalog::parse_gid(&i.0)
        } else if let Some(s) = slug {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::channel_channel::Entity::find()
                .select_only().column(saleor_rustify_db::entities::channel_channel::Column::Id)
                .filter(saleor_rustify_db::entities::channel_channel::Column::Slug.eq(s))
                .into_tuple::<i32>().one(db).await.map_err(|e| Error::new(e.to_string()))?
        } else { None };
        match cid {
            Some(id) => Ok(assemble_channel(db, id).await.map_err(|e| Error::new(e.to_string()))?),
            None => Ok(None),
        }
    }

    async fn warehouses(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::WarehouseFilterInput>, #[graphql(name = "sortBy")] sort_by: Option<gen::WarehouseSortingInput>,
        channel: Option<String>,
    ) -> Result<gen::WarehouseCountableConnection> {
        let _ = crate::account::require_any_perm(ctx, &["manage_products", "manage_orders", "manage_shipping"]).await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(ch) = channel.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            params.push(ch.to_string().into());
            let cp = params.len();
            conds.push(format!(
                "EXISTS (SELECT 1 FROM warehouse_channelwarehouse wcw JOIN channel_channel cc ON cc.id = wcw.channel_id WHERE wcw.warehouse_id = w.id AND cc.slug = ${cp})"
            ));
        }
        if let Some(f) = filter.as_ref() {
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                params.push(format!("%{}%", s.trim()).into());
                let sp = params.len();
                conds.push(format!(
                    "(w.name ILIKE ${sp} OR w.email ILIKE ${sp} OR w.slug ILIKE ${sp} OR a.company_name ILIKE ${sp})"
                ));
            }
            if let Some(ids) = f.ids.as_ref() {
                if ids.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let parsed: Vec<uuid::Uuid> = ids.iter().filter_map(|i| crate::common::parse_uuid_gid(&i.0)).collect();
                    if parsed.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("w.id IN ({ph})"));
                        params.extend(parsed.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(priv_flag) = f.is_private {
                params.push(priv_flag.into());
                conds.push(format!("w.is_private = ${}", params.len()));
            }
            if let Some(cc) = f.click_and_collect_option.as_ref() {
                let val = match cc {
                    gen::WarehouseClickAndCollectOptionEnum::DISABLED => "disabled",
                    gen::WarehouseClickAndCollectOptionEnum::LOCAL => "local",
                    gen::WarehouseClickAndCollectOptionEnum::ALL => "all",
                };
                params.push(val.into());
                conds.push(format!("LOWER(w.click_and_collect_option) = ${}", params.len()));
            }
            if let Some(chs) = f.channels.as_ref() {
                if chs.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let parsed: Vec<i32> = chs.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if parsed.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!(
                            "EXISTS (SELECT 1 FROM warehouse_channelwarehouse wcw WHERE wcw.warehouse_id = w.id AND wcw.channel_id IN ({ph}))"
                        ));
                        params.extend(parsed.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(metas) = f.metadata.as_ref() {
                for m in metas {
                    params.push(m.key.clone().into());
                    let kp = params.len();
                    if let Some(v) = m.value.as_ref() {
                        params.push(v.clone().into());
                        let vp = params.len();
                        conds.push(format!("w.metadata ->> ${kp} = ${vp}"));
                    } else {
                        conds.push(format!("w.metadata ? ${kp}"));
                    }
                }
            }
        }
        let desc = matches!(sort_by.as_ref().map(|s| &s.direction), Some(gen::OrderDirection::DESC));
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::WarehouseSortField::NAME) if desc => "w.name DESC, w.id DESC",
            Some(gen::WarehouseSortField::NAME) => "w.name ASC, w.id ASC",
            _ if desc => "w.name DESC, w.id DESC",
            _ => "w.name ASC, w.id ASC",
        };
        let where_sql = if conds.is_empty() { String::new() } else { format!("WHERE {}", conds.join(" AND ")) };
        let sql = format!("SELECT w.id FROM warehouse_warehouse w LEFT JOIN account_address a ON a.id = w.address_id {where_sql} ORDER BY {order}");
        let rows = db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params))
            .await.map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<uuid::Uuid> = rows.into_iter().filter_map(|r| r.try_get::<uuid::Uuid>("", "id").ok()).collect();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(1, 100) as usize;
        let total = ids.len() as i32;
        let mut edges = vec![];
        for (idx, wid) in ids.into_iter().skip(off).take(lim).enumerate() {
            if let Some(node) = warehouse_gen(db, wid).await.map_err(Error::new)? {
                edges.push(gen::WarehouseCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(node) });
            }
        }
        let has_next_page = off + edges.len() < total as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(gen::WarehouseCountableConnection {
            total_count: Some(total),
            edges,
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }),
        })
    }

    async fn menus(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        channel: Option<String>, filter: Option<gen::MenuFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::MenuSortingInput>,
    ) -> Result<gen::MenuCountableConnection> {
        let _ = (before, last, channel, filter, sort_by);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::EntityTrait;
        let rows = saleor_rustify_db::entities::menu_menu::Entity::find().all(db).await.map_err(|e| Error::new(e.to_string()))?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(1, 100) as usize;
        let total = rows.len() as i32;
        let edges: Vec<gen::MenuCountableEdge> = rows.into_iter().skip(off).take(lim).enumerate().map(|(idx, m)| gen::MenuCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(gen::Menu {
            id: Some(ID(crate::common::gid("Menu", m.id))),
            private_metadata: vec![],
            metadata: vec![],
            name: Some(m.name),
            items: vec![],
        })}).collect();
        let has_next_page = off + edges.len() < total as usize;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(gen::MenuCountableConnection { edges, page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }), total_count: Some(total) })
    }

    async fn tax_classes(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::TaxClassFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::TaxClassSortingInput>,
    ) -> Result<gen::TaxClassCountableConnection> {
        crate::account::require_staff_or_app(ctx).await?;
        let _ = (before, last, sort_by);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(1, 100) as usize;
        let mut rows = saleor_rustify_db::commerce::list_tax_classes(db).await.map_err(|e| Error::new(e.to_string()))?;
        if let Some(countries) = filter.as_ref().and_then(|f| f.countries.as_ref()).filter(|c| !c.is_empty()) {
            use sea_orm::{ConnectionTrait, Statement};
            let codes: Vec<String> = countries.iter().map(|c| format!("{c:?}")).collect();
            let ph = (1..=codes.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
            let matched = db
                .query_all(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    format!("SELECT DISTINCT tax_class_id FROM tax_taxclasscountryrate WHERE tax_class_id IS NOT NULL AND country IN ({ph})"),
                    codes.into_iter().map(Into::into).collect::<Vec<sea_orm::Value>>(),
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let allowed: std::collections::HashSet<i32> = matched
                .into_iter()
                .filter_map(|r| r.try_get::<i32>("", "tax_class_id").ok())
                .collect();
            rows.retain(|(id, _)| allowed.contains(id));
        }
        let total = rows.len() as i32;
        let edges = rows.into_iter().skip(off).take(lim).enumerate().map(|(idx, (id, name))| gen::TaxClassCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(gen::TaxClass {
            id: Some(ID(crate::common::gid("TaxClass", id))),
            private_metadata: vec![],
            metadata: vec![],
            name: Some(name),
            countries: vec![],
        })}).collect();
        Ok(gen::TaxClassCountableConnection { edges, total_count: Some(total), page_info: Some(crate::common::PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None }) })
    }

    /// Saleor `stock(id)` / `stocks` — warehouse stock rows with channel
    /// visibility inherited from the variant (dashboard inventory views).
    async fn stock(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::Stock>> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let invalid_err = || {
            let mut se = Error::new(format!("Invalid ID: {}. Expected: Stock.", id.0))
                .into_server_error(ctx.item.pos);
            se.path.push(async_graphql::PathSegment::Field("stock".to_string()));
            se
        };
        let Some((kind, pk_s)) = crate::common::split_gid(&id.0) else {
            ctx.add_error(invalid_err());
            return Ok(None);
        };
        if kind != "Stock" {
            return Ok(None);
        }
        let Ok(sid) = pk_s.parse::<i32>() else {
            ctx.add_error(invalid_err());
            return Ok(None);
        };
        stock_node(db, sid).await.map_err(Error::new)
    }

    async fn stocks(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::StockFilterInput>,
    ) -> Result<Option<GqlStockConnection>> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        use sea_orm::{ConnectionTrait, Statement};
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(f) = filter.as_ref() {
            if let Some(q) = f.quantity {
                params.push((q as i64).into());
                conds.push(format!("s.quantity = ${}", params.len()));
            }
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                params.push(format!("%{}%", s.trim()).into());
                let p = params.len();
                conds.push(format!("(v.sku ILIKE ${p} OR v.name ILIKE ${p} OR p.name ILIKE ${p} OR w.name ILIKE ${p} OR w.slug ILIKE ${p} OR w.email ILIKE ${p})"));
            }
        }
        let where_sql = if conds.is_empty() { String::new() } else { format!("WHERE {}", conds.join(" AND ")) };
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT s.id FROM warehouse_stock s JOIN product_productvariant v ON v.id = s.product_variant_id JOIN product_product p ON p.id = v.product_id JOIN warehouse_warehouse w ON w.id = s.warehouse_id {where_sql} ORDER BY s.id"),
            params,
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<i32> = rows.into_iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
        let total = ids.len();
        let mut edges = vec![];
        for sid in ids.into_iter().skip(off).take(lim) {
            if let Some(node) = stock_node(db, sid).await.map_err(Error::new)? {
                edges.push(GqlStockEdge { node: Some(node) });
            }
        }
        let has_next_page = off + edges.len() < total;
        Ok(Some(GqlStockConnection {
            page_info: crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor: None, end_cursor: None },
            edges,
            total_count: Some(total as i32),
        }))
    }

    async fn tax_class(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::TaxClass>> {
        crate::account::require_staff_or_app(ctx).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(tid) = saleor_rustify_db::catalog::parse_gid(&id.0) else { return Ok(None) };
        let rows = saleor_rustify_db::commerce::list_tax_classes(db).await.map_err(|e| Error::new(e.to_string()))?;
        Ok(rows.into_iter().find(|(i, _)| *i == tid).map(|(id, name)| {
            let mut t = crate::metadata::lit_tax_class(crate::common::gid("TaxClass", id), vec![], vec![]);
            t.name = Some(name);
            t
        }))
    }

    async fn tax_configuration(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::TaxConfiguration>> {
        crate::account::require_staff_or_app(ctx).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(tid) = saleor_rustify_db::catalog::parse_gid(&id.0) else { return Ok(None) };
        tax_config_node(db, tid).await.map_err(Error::new)
    }

    async fn tax_country_configuration(&self, ctx: &Context<'_>, #[graphql(name = "countryCode")] country_code: gen::CountryCode) -> Result<Option<gen::TaxCountryConfiguration>> {
        crate::account::require_staff_or_app(ctx).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let code = format!("{country_code:?}");
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT r.country, r.tax_class_id, c.name AS class_name, r.rate FROM tax_taxclasscountryrate r LEFT JOIN tax_taxclass c ON c.id = r.tax_class_id WHERE r.country = $1 ORDER BY r.id",
            [code.clone().into()],
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let mut rates = vec![];
        for r in rows {
            rates.push(gen::TaxClassCountryRate {
                country: Some(crate::common::GqlCountryDisplay { code: code.clone(), country: crate::common::country_name(&code) }),
                tax_class: r.try_get::<Option<i32>>("", "tax_class_id").ok().flatten().map(|tc| {
                    let mut t = crate::metadata::lit_tax_class(crate::common::gid("TaxClass", tc), vec![], vec![]);
                    t.name = r.try_get::<Option<String>>("", "class_name").ok().flatten();
                    Box::new(t)
                }),
                rate: r.try_get::<rust_decimal::Decimal>("", "rate").ok().and_then(|d| d.to_string().parse::<f64>().ok()),
            });
        }
        Ok(Some(gen::TaxCountryConfiguration {
            country: Some(crate::common::GqlCountryDisplay { code: code.clone(), country: crate::common::country_name(&code) }),
            tax_class_country_rates: rates,
        }))
    }

    /// Deprecated in Saleor (use `taxClasses`): tax classes as gateway types.
    async fn tax_types(&self, ctx: &Context<'_>) -> Result<Vec<GqlTaxType>> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let rows = saleor_rustify_db::commerce::list_tax_classes(db).await.map_err(|e| Error::new(e.to_string()))?;
        Ok(rows.into_iter().map(|(_, name)| GqlTaxType { description: Some(name.clone()), tax_code: Some(name) }).collect())
    }

    async fn gift_card_currencies(&self, ctx: &Context<'_>) -> Result<Vec<String>> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db.query_all(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT DISTINCT currency FROM giftcard_giftcard ORDER BY 1".to_string(),
        )).await.map_err(|e| Error::new(e.to_string()))?;
        Ok(rows.into_iter().filter_map(|r| r.try_get::<String>("", "currency").ok()).collect())
    }

    async fn gift_card_tags(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::GiftCardTagFilterInput>,
    ) -> Result<gen::GiftCardTagCountableConnection> {
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        use sea_orm::{ConnectionTrait, Statement};
        let (sql, params) = match filter.as_ref().and_then(|f| f.search.clone()).filter(|s| !s.trim().is_empty()) {
            Some(s) => ("SELECT id, name FROM giftcard_giftcardtag WHERE name ILIKE $1 ORDER BY name".to_string(), vec![format!("%{s}%").into()]),
            None => ("SELECT id, name FROM giftcard_giftcardtag ORDER BY name".to_string(), vec![]),
        };
        let rows = db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params))
            .await.map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len();
        let edges: Vec<_> = rows.into_iter().skip(off).take(lim).enumerate().filter_map(|(idx, r)| {
            Some(gen::GiftCardTagCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(gen::GiftCardTag {
                id: Some(ID(crate::common::gid("GiftCardTag", r.try_get::<i32>("", "id").ok()?))),
                name: Some(r.try_get::<String>("", "name").ok()?),
            }) })
        }).collect();
        let has_next_page = off + edges.len() < total;
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(gen::GiftCardTagCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page: off > 0, start_cursor, end_cursor }),
            edges,
            total_count: Some(total as i32),
        })
    }

    async fn gift_card_settings(&self, ctx: &Context<'_>) -> Result<gen::GiftCardSettings> {
        let _ = crate::account::require_any_perm(ctx, &["manage_gift_card", "manage_settings"]).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let row = db.query_one(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT gift_card_expiry_type, gift_card_expiry_period, gift_card_expiry_period_type FROM site_sitesettings ORDER BY id ASC LIMIT 1".to_string(),
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let et = row.as_ref().and_then(|r| r.try_get::<String>("", "gift_card_expiry_type").ok()).unwrap_or_else(|| "never_expire".into());
        let expiry_type = match et.as_str() {
            "expiry_period" => "EXPIRY_PERIOD",
            _ => "NEVER_EXPIRE",
        }.to_string();
        let period = row.as_ref().and_then(|r| r.try_get::<Option<i32>>("", "gift_card_expiry_period").ok().flatten())
            .map(|n| gen::TimePeriod {
                amount: Some(n),
                r#type: row.as_ref().and_then(|r| r.try_get::<Option<String>>("", "gift_card_expiry_period_type").ok().flatten().map(|s| s.to_uppercase())),
            });
        Ok(gen::GiftCardSettings { expiry_type: Some(expiry_type), expiry_period: period })
    }

    async fn menu_item(&self, ctx: &Context<'_>, id: ID, channel: Option<String>) -> Result<Option<gen::MenuItem>> {
        let _ = channel;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use base64::Engine as _;
        let decoded = base64::engine::general_purpose::STANDARD
            .decode(id.0.as_bytes())
            .ok()
            .and_then(|b| String::from_utf8(b).ok())
            .ok_or_else(|| Error::new(format!("Invalid ID: {}. Expected: MenuItem.", id.0)))?;
        let Some((kind, pk_s)) = decoded.split_once(':') else {
            return Err(Error::new(format!("Invalid ID: {}. Expected: MenuItem.", id.0)));
        };
        if kind != "MenuItem" {
            return Ok(None);
        }
        let Ok(mid) = pk_s.parse::<i32>() else {
            return Err(Error::new(format!("Invalid ID: {}. Expected: MenuItem.", id.0)));
        };
        menu_item_node(db, mid).await.map_err(Error::new)
    }

    async fn menu_items(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        channel: Option<String>, #[graphql(name = "sortBy")] sort_by: Option<gen::MenuItemSortingInput>,
        filter: Option<gen::MenuItemFilterInput>,
    ) -> Result<Option<GqlMenuItemConnection>> {
        let _ = (before, last, channel);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let desc = matches!(sort_by.as_ref().map(|s| &s.direction), Some(gen::OrderDirection::DESC));
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::MenuItemsSortField::NAME) if desc => "name DESC, id DESC",
            Some(gen::MenuItemsSortField::NAME) => "name ASC, id ASC",
            _ if desc => "sort_order DESC NULLS LAST, id DESC",
            _ => "sort_order ASC NULLS LAST, id ASC",
        };
        use sea_orm::{ConnectionTrait, Statement};
        let (sql, params) = match filter.as_ref().and_then(|f| f.search.clone()).filter(|s| !s.trim().is_empty()) {
            Some(s) => (format!("SELECT id FROM menu_menuitem WHERE name ILIKE $1 ORDER BY {order}"), vec![format!("%{}%", s.trim()).into()]),
            None => (format!("SELECT id FROM menu_menuitem ORDER BY {order}"), vec![]),
        };
        let rows = db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params))
            .await.map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<i32> = rows.into_iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
        let total = ids.len();
        let mut edges = vec![];
        for mid in ids.into_iter().skip(off).take(lim) {
            if let Some(node) = menu_item_node(db, mid).await.map_err(Error::new)? {
                edges.push(GqlMenuItemEdge { node: Some(node) });
            }
        }
        Ok(Some(GqlMenuItemConnection {
            page_info: crate::common::PageInfo { has_next_page: off + edges.len() < total, has_previous_page: off > 0, start_cursor: None, end_cursor: None },
            edges,
            total_count: Some(total as i32),
        }))
    }

    async fn shipping_methods(&self, ctx: &Context<'_>, channel: Option<String>) -> Result<Vec<GqlShippingMethod>> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let ch = channel.unwrap_or_else(saleor_rustify_db::catalog::fallback_channel_slug);
        let rows = saleor_rustify_db::commerce::list_shipping_methods(db, &ch).await.map_err(|e| Error::new(e.to_string()))?;
        Ok(rows.into_iter().map(|m| GqlShippingMethod { id: ID(crate::common::gid("ShippingMethod", m.id)), name: m.name, price: m.price_amount.to_string() }).collect())
    }

    async fn pages(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::PageFilterInput>, #[graphql(name = "sortBy")] sort_by: Option<gen::PageSortingInput>, #[graphql(name = "where")] where_input: Option<gen::PageWhereInput>, search: Option<String>, channel: Option<String>,
    ) -> Result<gen::PageCountableConnection> {
        let _ = (before, last, channel);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};

        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];

        if let Some(s) = search.as_ref().or_else(|| filter.as_ref().and_then(|f| f.search.as_ref())).filter(|s| !s.trim().is_empty()) {
            params.push(format!("%{}%", s.trim()).into());
            let p = params.len();
            conds.push(format!("(p.title ILIKE ${p} OR p.slug ILIKE ${p})"));
        }
        if let Some(f) = filter.as_ref() {
            if let Some(ids) = f.ids.as_ref() {
                if ids.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let parsed: Vec<i32> = ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if parsed.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("p.id IN ({ph})"));
                        params.extend(parsed.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(slugs) = f.slugs.as_ref() {
                if slugs.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let base = params.len();
                    let ph = (1..=slugs.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                    conds.push(format!("p.slug IN ({ph})"));
                    params.extend(slugs.iter().cloned().map(Into::into));
                }
            }
            if let Some(pts) = f.page_types.as_ref() {
                if pts.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let parsed: Vec<i32> = pts.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if parsed.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("p.page_type_id IN ({ph})"));
                        params.extend(parsed.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(metas) = f.metadata.as_ref() {
                for m in metas {
                    params.push(m.key.clone().into());
                    let kp = params.len();
                    if let Some(v) = m.value.as_ref() {
                        params.push(v.clone().into());
                        let vp = params.len();
                        conds.push(format!("p.metadata ->> ${kp} = ${vp}"));
                    } else {
                        conds.push(format!("p.metadata ? ${kp}"));
                    }
                }
            }
        }
        fn collect_attr_lists<'a>(w: &'a gen::PageWhereInput, out: &mut Vec<&'a [gen::AssignedAttributeWhereInput]>) {
            if let Some(attrs) = w.attributes.as_ref() {
                out.push(attrs.as_slice());
            }
            if let Some(ands) = w.and.as_ref() {
                for sub in ands {
                    collect_attr_lists(sub, out);
                }
            }
            if let Some(ors) = w.or.as_ref() {
                for sub in ors {
                    collect_attr_lists(sub, out);
                }
            }
        }
        fn decode_ref_gid(raw: &str) -> Option<(&'static str, i32)> {
            use base64::Engine as _;
            let bytes = base64::engine::general_purpose::STANDARD.decode(raw).ok()?;
            let text = String::from_utf8(bytes).ok()?;
            let (kind, pk_str) = text.split_once(':')?;
            let pk = pk_str.parse::<i32>().ok()?;
            let col = match kind {
                "Page" => "reference_page_id",
                "Product" => "reference_product_id",
                "ProductVariant" => "reference_variant_id",
                "Category" => "reference_category_id",
                "Collection" => "reference_collection_id",
                _ => return None,
            };
            Some((col, pk))
        }
        fn validate_contains_filter(
            cf: &async_graphql::MaybeUndefined<gen::ContainsFilterInput>,
            is_ref_ids: bool,
            idx_str: &str,
            invalid_ref_ids: &mut Vec<String>,
            invalid_ref_type: &mut Vec<String>,
            empty_ref_val: &mut Vec<String>,
            dup_ref_key: &mut Vec<String>,
        ) {
            use async_graphql::MaybeUndefined;
            let cf = match cf {
                MaybeUndefined::Undefined => return,
                MaybeUndefined::Null => {
                    empty_ref_val.push(idx_str.to_string());
                    return;
                }
                MaybeUndefined::Value(c) => c,
            };
            let has_all = !matches!(cf.contains_all, MaybeUndefined::Undefined);
            let has_any = !matches!(cf.contains_any, MaybeUndefined::Undefined);
            if has_all && has_any {
                dup_ref_key.push(idx_str.to_string());
                return;
            }
            if !has_all && !has_any {
                invalid_ref_type.push(idx_str.to_string());
                return;
            }
            let list = match (&cf.contains_all, &cf.contains_any) {
                (MaybeUndefined::Value(v), _) | (_, MaybeUndefined::Value(v)) => v,
                (MaybeUndefined::Null, _) | (_, MaybeUndefined::Null) => {
                    empty_ref_val.push(idx_str.to_string());
                    return;
                }
                _ => return,
            };
            if list.is_empty() {
                empty_ref_val.push(idx_str.to_string());
                return;
            }
            if is_ref_ids && list.iter().any(|g| decode_ref_gid(g).is_none()) {
                invalid_ref_ids.push(idx_str.to_string());
            }
        }
        fn apply_ref_ident_filter(
            attr_id: Option<i32>,
            cf: &gen::ContainsFilterInput,
            table: &str,
            ref_col: &str,
            match_col: &str,
            conds: &mut Vec<String>,
            params: &mut Vec<sea_orm::Value>,
        ) {
            use async_graphql::MaybeUndefined;
            let attr_clause = match attr_id {
                Some(aid) => {
                    params.push(aid.into());
                    format!(" AND av.attribute_id = ${}", params.len())
                }
                None => String::new(),
            };
            if let MaybeUndefined::Value(all) = &cf.contains_all {
                for ident in all {
                    params.push(ident.clone().into());
                    let ip = params.len();
                    conds.push(format!(
                        "EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue apav JOIN attribute_attributevalue av ON av.id = apav.value_id JOIN attribute_attributepage ap ON ap.attribute_id = av.attribute_id AND ap.page_type_id = p.page_type_id JOIN {table} ref_t ON ref_t.id = av.{ref_col} WHERE apav.page_id = p.id{attr_clause} AND ref_t.{match_col} = ${ip})"
                    ));
                }
            } else if let MaybeUndefined::Value(any) = &cf.contains_any {
                if any.is_empty() {
                    conds.push("FALSE".into());
                    return;
                }
                let base = params.len();
                let ph = (1..=any.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                params.extend(any.iter().cloned().map(Into::into));
                conds.push(format!(
                    "EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue apav JOIN attribute_attributevalue av ON av.id = apav.value_id JOIN attribute_attributepage ap ON ap.attribute_id = av.attribute_id AND ap.page_type_id = p.page_type_id JOIN {table} ref_t ON ref_t.id = av.{ref_col} WHERE apav.page_id = p.id{attr_clause} AND ref_t.{match_col} IN ({ph}))"
                ));
            }
        }
        fn apply_page_attrs_where(
            attrs: &[gen::AssignedAttributeWhereInput],
            attr_map: &std::collections::HashMap<String, (i32, String)>,
            conds: &mut Vec<String>,
            params: &mut Vec<sea_orm::Value>,
        ) {
            use async_graphql::MaybeUndefined;
            if attrs.is_empty() {
                return;
            }
            // If any explicit slug doesn't exist, no page can match.
            let mut slug_only_ids: Vec<i32> = vec![];
            for attr in attrs {
                if let MaybeUndefined::Value(ref slug) = attr.slug {
                    let Some((aid, _)) = attr_map.get(slug) else {
                        conds.push("FALSE".into());
                        return;
                    };
                    if matches!(attr.value, MaybeUndefined::Undefined) {
                        slug_only_ids.push(*aid);
                    }
                }
            }
            let mut matched_any = false;
            if !slug_only_ids.is_empty() {
                matched_any = true;
                let base = params.len();
                let ph = (1..=slug_only_ids.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                params.extend(slug_only_ids.into_iter().map(Into::into));
                conds.push(format!(
                    "EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue apav JOIN attribute_attributevalue av ON av.id = apav.value_id JOIN attribute_attributepage ap ON ap.attribute_id = av.attribute_id AND ap.page_type_id = p.page_type_id WHERE apav.page_id = p.id AND av.attribute_id IN ({ph}))"
                ));
            }
            for attr in attrs {
                let MaybeUndefined::Value(ref val) = attr.value else { continue };
                let attr_id = match attr.slug {
                    MaybeUndefined::Value(ref s) => attr_map.get(s).map(|t| t.0),
                    _ => None,
                };
                let mut av_conds: Vec<String> = vec![];
                let mut needs_attr_join = false;
                if let Some(aid) = attr_id {
                    params.push(aid.into());
                    av_conds.push(format!("av.attribute_id = ${}", params.len()));
                }
                if let MaybeUndefined::Value(ref sf) = val.slug {
                    matched_any = true;
                    if let Some(eq) = sf.eq.as_ref() {
                        params.push(eq.clone().into());
                        av_conds.push(format!("av.slug = ${}", params.len()));
                    }
                    if let Some(oo) = sf.one_of.as_ref() {
                        if oo.is_empty() {
                            av_conds.push("FALSE".into());
                        } else {
                            let base = params.len();
                            let ph = (1..=oo.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                            params.extend(oo.iter().cloned().map(Into::into));
                            av_conds.push(format!("av.slug IN ({ph})"));
                        }
                    }
                } else if let MaybeUndefined::Value(ref nf) = val.name {
                    matched_any = true;
                    if let Some(eq) = nf.eq.as_ref() {
                        params.push(eq.clone().into());
                        av_conds.push(format!("av.name = ${}", params.len()));
                    }
                    if let Some(oo) = nf.one_of.as_ref() {
                        if oo.is_empty() {
                            av_conds.push("FALSE".into());
                        } else {
                            let base = params.len();
                            let ph = (1..=oo.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                            params.extend(oo.iter().cloned().map(Into::into));
                            av_conds.push(format!("av.name IN ({ph})"));
                        }
                    }
                } else if let MaybeUndefined::Value(ref num) = val.numeric {
                    matched_any = true;
                    needs_attr_join = true;
                    av_conds.push("a.input_type = 'numeric'".into());
                    if let Some(ref eq) = num.eq {
                        if let Ok(d) = eq.0.parse::<f64>() {
                            params.push(d.into());
                            av_conds.push(format!("av.numeric = ${}", params.len()));
                        } else {
                            av_conds.push("FALSE".into());
                        }
                    }
                    if let Some(ref oo) = num.one_of {
                        let parsed: Vec<f64> = oo.iter().filter_map(|x| x.0.parse::<f64>().ok()).collect();
                        if parsed.is_empty() {
                            av_conds.push("FALSE".into());
                        } else {
                            let base = params.len();
                            let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                            params.extend(parsed.into_iter().map(Into::into));
                            av_conds.push(format!("av.numeric IN ({ph})"));
                        }
                    }
                    if let Some(ref rg) = num.range {
                        if let Some(ref gte) = rg.gte {
                            if let Ok(d) = gte.0.parse::<f64>() {
                                params.push(d.into());
                                av_conds.push(format!("av.numeric >= ${}", params.len()));
                            } else {
                                av_conds.push("FALSE".into());
                            }
                        }
                        if let Some(ref lte) = rg.lte {
                            if let Ok(d) = lte.0.parse::<f64>() {
                                params.push(d.into());
                                av_conds.push(format!("av.numeric <= ${}", params.len()));
                            } else {
                                av_conds.push("FALSE".into());
                            }
                        }
                    }
                } else if let MaybeUndefined::Value(b) = val.boolean {
                    matched_any = true;
                    needs_attr_join = true;
                    av_conds.push("a.input_type = 'boolean'".into());
                    params.push(b.into());
                    av_conds.push(format!("av.boolean = ${}", params.len()));
                } else if let MaybeUndefined::Value(ref dr) = val.date {
                    matched_any = true;
                    needs_attr_join = true;
                    av_conds.push("a.input_type = 'date'".into());
                    if let Some(ref gte) = dr.gte {
                        if let Ok(nd) = chrono::NaiveDate::parse_from_str(&gte.0, "%Y-%m-%d") {
                            params.push(nd.into());
                            av_conds.push(format!("(av.date_time AT TIME ZONE 'UTC')::date >= ${}", params.len()));
                        } else {
                            av_conds.push("FALSE".into());
                        }
                    }
                    if let Some(ref lte) = dr.lte {
                        if let Ok(nd) = chrono::NaiveDate::parse_from_str(&lte.0, "%Y-%m-%d") {
                            params.push(nd.into());
                            av_conds.push(format!("(av.date_time AT TIME ZONE 'UTC')::date <= ${}", params.len()));
                        } else {
                            av_conds.push("FALSE".into());
                        }
                    }
                } else if let MaybeUndefined::Value(ref dtr) = val.date_time {
                    matched_any = true;
                    needs_attr_join = true;
                    av_conds.push("a.input_type = 'date-time'".into());
                    if let Some(gte) = dtr.gte {
                        params.push(gte.into());
                        av_conds.push(format!("av.date_time >= ${}", params.len()));
                    }
                    if let Some(lte) = dtr.lte {
                        params.push(lte.into());
                        av_conds.push(format!("av.date_time <= ${}", params.len()));
                    }
                } else if let MaybeUndefined::Value(ref rf) = val.reference {
                    matched_any = true;
                    if let MaybeUndefined::Value(ref cf) = rf.referenced_ids {
                        let attr_clause = match attr_id {
                            Some(aid) => {
                                params.push(aid.into());
                                format!(" AND av.attribute_id = ${}", params.len())
                            }
                            None => String::new(),
                        };
                        if let MaybeUndefined::Value(ref all) = cf.contains_all {
                            for raw in all {
                                if let Some((col, pk)) = decode_ref_gid(raw) {
                                    params.push(pk.into());
                                    let pp = params.len();
                                    conds.push(format!(
                                        "EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue apav JOIN attribute_attributevalue av ON av.id = apav.value_id JOIN attribute_attributepage ap ON ap.attribute_id = av.attribute_id AND ap.page_type_id = p.page_type_id WHERE apav.page_id = p.id{attr_clause} AND av.{col} = ${pp})"
                                    ));
                                } else {
                                    conds.push("FALSE".into());
                                }
                            }
                        } else if let MaybeUndefined::Value(ref any) = cf.contains_any {
                            let mut by_col: std::collections::BTreeMap<&'static str, Vec<i32>> = std::collections::BTreeMap::new();
                            for raw in any {
                                if let Some((col, pk)) = decode_ref_gid(raw) {
                                    by_col.entry(col).or_default().push(pk);
                                }
                            }
                            if by_col.is_empty() {
                                conds.push("FALSE".into());
                            } else {
                                let mut parts = vec![];
                                for (col, pks) in by_col {
                                    let base = params.len();
                                    let ph = (1..=pks.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                                    params.extend(pks.into_iter().map(Into::into));
                                    parts.push(format!("av.{col} IN ({ph})"));
                                }
                                conds.push(format!(
                                    "EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue apav JOIN attribute_attributevalue av ON av.id = apav.value_id JOIN attribute_attributepage ap ON ap.attribute_id = av.attribute_id AND ap.page_type_id = p.page_type_id WHERE apav.page_id = p.id{attr_clause} AND ({}))",
                                    parts.join(" OR ")
                                ));
                            }
                        }
                    }
                    if let MaybeUndefined::Value(ref cf) = rf.page_slugs {
                        apply_ref_ident_filter(attr_id, cf, "page_page", "reference_page_id", "slug", conds, params);
                    }
                    if let MaybeUndefined::Value(ref cf) = rf.product_slugs {
                        apply_ref_ident_filter(attr_id, cf, "product_product", "reference_product_id", "slug", conds, params);
                    }
                    if let MaybeUndefined::Value(ref cf) = rf.product_variant_skus {
                        apply_ref_ident_filter(attr_id, cf, "product_productvariant", "reference_variant_id", "sku", conds, params);
                    }
                    if let MaybeUndefined::Value(ref cf) = rf.category_slugs {
                        apply_ref_ident_filter(attr_id, cf, "product_category", "reference_category_id", "slug", conds, params);
                    }
                    if let MaybeUndefined::Value(ref cf) = rf.collection_slugs {
                        apply_ref_ident_filter(attr_id, cf, "product_collection", "reference_collection_id", "slug", conds, params);
                    }
                    continue;
                }
                let attr_join = if needs_attr_join { " JOIN attribute_attribute a ON a.id = av.attribute_id" } else { "" };
                let extra = if av_conds.is_empty() { String::new() } else { format!(" AND {}", av_conds.join(" AND ")) };
                conds.push(format!(
                    "EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue apav JOIN attribute_attributevalue av ON av.id = apav.value_id JOIN attribute_attributepage ap ON ap.attribute_id = av.attribute_id AND ap.page_type_id = p.page_type_id{attr_join} WHERE apav.page_id = p.id{extra})"
                ));
            }
            if !matched_any {
                conds.push("FALSE".into());
            }
        }
        fn apply_page_where(
            w: &gen::PageWhereInput,
            attr_map: &std::collections::HashMap<String, (i32, String)>,
            conds: &mut Vec<String>,
            params: &mut Vec<sea_orm::Value>,
        ) {
            if let Some(ids) = w.ids.as_ref() {
                if ids.is_empty() {
                    conds.push("FALSE".into());
                } else {
                    let parsed: Vec<i32> = ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if parsed.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("p.id IN ({ph})"));
                        params.extend(parsed.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(sl) = w.slug.as_ref() {
                if let Some(eq) = sl.eq.as_ref() {
                    params.push(eq.clone().into());
                    conds.push(format!("p.slug = ${}", params.len()));
                }
                if let Some(oo) = sl.one_of.as_ref() {
                    if oo.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=oo.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("p.slug IN ({ph})"));
                        params.extend(oo.iter().cloned().map(Into::into));
                    }
                }
            }
            if let Some(pt) = w.page_type.as_ref() {
                if let Some(eq) = pt.eq.as_ref() {
                    if let Some(pid) = saleor_rustify_db::catalog::parse_gid(&eq.0) {
                        params.push(pid.into());
                        conds.push(format!("p.page_type_id = ${}", params.len()));
                    } else {
                        conds.push("FALSE".into());
                    }
                }
                if let Some(oo) = pt.one_of.as_ref() {
                    let parsed: Vec<i32> = oo.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
                    if parsed.is_empty() {
                        conds.push("FALSE".into());
                    } else {
                        let base = params.len();
                        let ph = (1..=parsed.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                        conds.push(format!("p.page_type_id IN ({ph})"));
                        params.extend(parsed.into_iter().map(Into::into));
                    }
                }
            }
            if let Some(m) = w.metadata.as_ref() {
                params.push(m.key.clone().into());
                let kp = params.len();
                if let Some(val) = m.value.as_ref() {
                    if let Some(eq) = val.eq.as_ref() {
                        params.push(eq.clone().into());
                        let vp = params.len();
                        conds.push(format!("p.metadata ->> ${kp} = ${vp}"));
                    } else if let Some(oo) = val.one_of.as_ref() {
                        if oo.is_empty() {
                            conds.push("FALSE".into());
                        } else {
                            let base = params.len();
                            let ph = (1..=oo.len()).map(|i| format!("${}", base + i)).collect::<Vec<_>>().join(", ");
                            conds.push(format!("p.metadata ->> ${kp} IN ({ph})"));
                            params.extend(oo.iter().cloned().map(Into::into));
                        }
                    } else {
                        conds.push(format!("p.metadata ? ${kp}"));
                    }
                } else {
                    conds.push(format!("p.metadata ? ${kp}"));
                }
            }
            if let Some(attrs) = w.attributes.as_ref() {
                apply_page_attrs_where(attrs, attr_map, conds, params);
            }
            if let Some(ands) = w.and.as_ref() {
                for sub in ands {
                    apply_page_where(sub, attr_map, conds, params);
                }
            }
            if let Some(ors) = w.or.as_ref() {
                if !ors.is_empty() {
                    let mut or_parts = vec![];
                    for sub in ors {
                        let mut sub_conds = vec![];
                        apply_page_where(sub, attr_map, &mut sub_conds, params);
                        if !sub_conds.is_empty() {
                            or_parts.push(format!("({})", sub_conds.join(" AND ")));
                        }
                    }
                    if !or_parts.is_empty() {
                        conds.push(format!("({})", or_parts.join(" OR ")));
                    }
                }
            }
        }
        let mut attr_map: std::collections::HashMap<String, (i32, String)> = std::collections::HashMap::new();
        if let Some(w) = where_input.as_ref() {
            use async_graphql::MaybeUndefined;
            let mut lists = vec![];
            collect_attr_lists(w, &mut lists);
            let mut all_slugs: Vec<String> = vec![];
            for attrs in &lists {
                for attr in *attrs {
                    if let MaybeUndefined::Value(ref s) = attr.slug {
                        all_slugs.push(s.clone());
                    }
                }
            }
            all_slugs.sort();
            all_slugs.dedup();
            if !all_slugs.is_empty() {
                let ph = (1..=all_slugs.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
                let arows = db.query_all(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    format!("SELECT id, slug, input_type FROM attribute_attribute WHERE slug IN ({ph})"),
                    all_slugs.into_iter().map(sea_orm::Value::from).collect::<Vec<_>>(),
                )).await.map_err(|e| Error::new(e.to_string()))?;
                for r in arows {
                    if let (Ok(id), Ok(slug), Ok(it)) = (
                        r.try_get::<i32>("", "id"),
                        r.try_get::<String>("", "slug"),
                        r.try_get::<String>("", "input_type"),
                    ) {
                        attr_map.insert(slug, (id, it));
                    }
                }
            }
            for attrs in lists {
                let mut seen_slugs: std::collections::HashSet<&str> = std::collections::HashSet::new();
                let mut empty_or_null = vec![];
                let mut more_than_one = vec![];
                let mut invalid_type = vec![];
                let mut invalid_ref_ids = vec![];
                let mut invalid_ref_type = vec![];
                let mut empty_ref_val = vec![];
                let mut dup_ref_key = vec![];
                for (idx, attr) in attrs.iter().enumerate() {
                    let idx_s = idx.to_string();
                    if let MaybeUndefined::Value(ref s) = attr.slug {
                        if !seen_slugs.insert(s.as_str()) {
                            return Err(Error::new("Duplicated attribute slugs in attribute 'where' input are not allowed."));
                        }
                    }
                    if matches!(attr.slug, MaybeUndefined::Null) {
                        empty_or_null.push(idx_s);
                        continue;
                    }
                    if matches!(attr.slug, MaybeUndefined::Undefined) && matches!(attr.value, MaybeUndefined::Undefined | MaybeUndefined::Null) {
                        empty_or_null.push(idx_s);
                        continue;
                    }
                    if matches!(attr.value, MaybeUndefined::Null) {
                        empty_or_null.push(idx_s);
                        continue;
                    }
                    let MaybeUndefined::Value(ref val) = attr.value else { continue };
                    let keys: Vec<(&str, bool)> = [
                        ("slug", !matches!(val.slug, MaybeUndefined::Undefined)),
                        ("name", !matches!(val.name, MaybeUndefined::Undefined)),
                        ("numeric", !matches!(val.numeric, MaybeUndefined::Undefined)),
                        ("date", !matches!(val.date, MaybeUndefined::Undefined)),
                        ("date_time", !matches!(val.date_time, MaybeUndefined::Undefined)),
                        ("boolean", !matches!(val.boolean, MaybeUndefined::Undefined)),
                        ("reference", !matches!(val.reference, MaybeUndefined::Undefined)),
                    ].into_iter().filter(|(_, present)| *present).collect();
                    if keys.is_empty() {
                        empty_or_null.push(idx_s);
                        continue;
                    }
                    if keys.len() > 1 {
                        more_than_one.push(idx_s);
                        continue;
                    }
                    let key = keys[0].0;
                    let is_null_key = match key {
                        "slug" => matches!(val.slug, MaybeUndefined::Null),
                        "name" => matches!(val.name, MaybeUndefined::Null),
                        "numeric" => matches!(val.numeric, MaybeUndefined::Null),
                        "date" => matches!(val.date, MaybeUndefined::Null),
                        "date_time" => matches!(val.date_time, MaybeUndefined::Null),
                        "boolean" => matches!(val.boolean, MaybeUndefined::Null),
                        "reference" => matches!(val.reference, MaybeUndefined::Null),
                        _ => false,
                    };
                    if let MaybeUndefined::Value(ref s) = attr.slug {
                        if !matches!(key, "slug" | "name") {
                            if let Some((_, it)) = attr_map.get(s) {
                                let ok = match key {
                                    "numeric" => it == "numeric",
                                    "date" => it == "date",
                                    "date_time" => it == "date-time",
                                    "boolean" => it == "boolean",
                                    "reference" => it == "reference" || it == "single-reference",
                                    _ => true,
                                };
                                if !ok {
                                    invalid_type.push(idx_s.clone());
                                }
                            }
                        }
                    }
                    if is_null_key {
                        empty_or_null.push(idx_s);
                        continue;
                    }
                    if key == "reference" {
                        if let MaybeUndefined::Value(ref rf) = val.reference {
                            let ref_fields = [
                                (&rf.referenced_ids, true),
                                (&rf.page_slugs, false),
                                (&rf.product_slugs, false),
                                (&rf.product_variant_skus, false),
                                (&rf.category_slugs, false),
                                (&rf.collection_slugs, false),
                            ];
                            let any_set = ref_fields.iter().any(|(f, _)| !matches!(f, MaybeUndefined::Undefined));
                            if !any_set {
                                invalid_ref_type.push(idx_s);
                            } else {
                                for (cf, is_ids) in ref_fields {
                                    validate_contains_filter(
                                        cf, is_ids, &idx_s,
                                        &mut invalid_ref_ids, &mut invalid_ref_type,
                                        &mut empty_ref_val, &mut dup_ref_key,
                                    );
                                }
                            }
                        }
                    }
                }
                if !invalid_ref_ids.is_empty() {
                    return Err(Error::new(format!("Invalid input for reference attributes. For attribute input on positions: {}. Provided values must contain valid global IDs.", invalid_ref_ids.join(", "))));
                }
                if !invalid_ref_type.is_empty() {
                    return Err(Error::new(format!("Invalid input for reference attributes. For attribute input on positions: {}. Provided values must contains 'containsAll' or 'containsAny' key.", invalid_ref_type.join(", "))));
                }
                if !empty_ref_val.is_empty() {
                    return Err(Error::new(format!("Invalid input for reference attributes. For attribute input on positions: {}. Provided values cannot be null or empty.", empty_ref_val.join(", "))));
                }
                if !dup_ref_key.is_empty() {
                    return Err(Error::new(format!("Invalid input for reference attributes. For attribute input on positions: {}. Cannot provide both 'containsAll' and 'containsAny' for the same reference filter.", dup_ref_key.join(", "))));
                }
                if !empty_or_null.is_empty() {
                    return Err(Error::new(format!("Incorrect input for attributes on position: {}. Provided 'value' cannot be empty or null.", empty_or_null.join(","))));
                }
                if !more_than_one.is_empty() {
                    return Err(Error::new(format!("Incorrect input for attributes on position: {}. Provided 'value' must have only one input key.", more_than_one.join(","))));
                }
                if !invalid_type.is_empty() {
                    return Err(Error::new(format!("Incorrect input for attributes on position: {}. Provided 'value' do not match the attribute input type.", invalid_type.join(","))));
                }
            }
            apply_page_where(w, &attr_map, &mut conds, &mut params);
        }

        // Non-staff / anonymous callers only see published pages.
        let can_manage = crate::account::require_any_perm(ctx, &["manage_pages"]).await.is_ok();
        if !can_manage {
            conds.push("p.is_published = TRUE".into());
        }

        let desc = matches!(sort_by.as_ref().map(|s| &s.direction), Some(gen::OrderDirection::DESC));
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::PageSortField::TITLE) if desc => "p.title DESC, p.id DESC",
            Some(gen::PageSortField::TITLE) => "p.title ASC, p.id ASC",
            Some(gen::PageSortField::SLUG) if desc => "p.slug DESC, p.id DESC",
            Some(gen::PageSortField::SLUG) => "p.slug ASC, p.id ASC",
            Some(gen::PageSortField::VISIBILITY) if desc => "p.is_published DESC, p.id DESC",
            Some(gen::PageSortField::VISIBILITY) => "p.is_published ASC, p.id ASC",
            Some(gen::PageSortField::CREATIONDATE) if desc => "p.created_at DESC, p.id DESC",
            Some(gen::PageSortField::CREATIONDATE) => "p.created_at ASC, p.id ASC",
            Some(gen::PageSortField::PUBLICATIONDATE) if desc => "p.published_at DESC NULLS LAST, p.id DESC",
            Some(gen::PageSortField::PUBLICATIONDATE) => "p.published_at ASC NULLS LAST, p.id ASC",
            _ if desc => "p.slug DESC, p.id DESC",
            _ => "p.slug ASC, p.id ASC",
        };
        let where_sql = if conds.is_empty() { String::new() } else { format!("WHERE {}", conds.join(" AND ")) };
        let sql = format!("SELECT p.id FROM page_page p {where_sql} ORDER BY {order}");
        let rows = db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<i32> = rows.into_iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(1, 100) as usize;
        let total = ids.len() as i32;
        let slice: Vec<i32> = ids.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total as usize;
        let has_previous_page = off > 0;
        let mut edges = vec![];
        for (idx, pid) in slice.into_iter().enumerate() {
            edges.push(gen::PageCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(assemble_page(db, pid).await?) });
        }
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(gen::PageCountableConnection { total_count: Some(total), edges, page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page, start_cursor, end_cursor }) })
    }

    async fn promotions(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        channel: Option<String>, #[graphql(name = "where")] where_input: Option<gen::PromotionWhereInput>, #[graphql(name = "sortBy")] sort_by: Option<gen::PromotionSortingInput>,
    ) -> Result<gen::PromotionCountableConnection> {
        crate::account::require_user_or_app_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};

        fn build_promo_where(w: &gen::PromotionWhereInput, params: &mut Vec<sea_orm::Value>) -> String {
            let mut parts: Vec<String> = vec![];
            if let Some(ids) = w.ids.as_ref() {
                let uuids: Vec<uuid::Uuid> = ids.iter().filter_map(|i| crate::common::parse_uuid_gid(&i.0)).collect();
                if uuids.is_empty() {
                    return "FALSE".to_string();
                }
                params.push(uuids.into());
                parts.push(format!("p.id = ANY(${})", params.len()));
            }
            if let Some(nf) = w.name.as_ref() {
                if let Some(eq) = nf.eq.as_ref() {
                    params.push(eq.clone().into());
                    parts.push(format!("p.name = ${}", params.len()));
                } else if let Some(one_of) = nf.one_of.as_ref() {
                    if one_of.is_empty() {
                        return "FALSE".to_string();
                    }
                    params.push(one_of.clone().into());
                    parts.push(format!("p.name = ANY(${})", params.len()));
                } else {
                    return "FALSE".to_string();
                }
            }
            if let Some(is_old) = w.is_old_sale {
                if is_old {
                    parts.push("(p.old_sale_id IS NOT NULL OR p.metadata->>'legacy_sale' = 'true')".to_string());
                } else {
                    parts.push("(p.old_sale_id IS NULL AND COALESCE(p.metadata->>'legacy_sale', '') <> 'true')".to_string());
                }
            }
            if let Some(tf) = w.r#type.as_ref() {
                let tstr = |t: &gen::PromotionTypeEnum| match t {
                    gen::PromotionTypeEnum::CATALOGUE => "catalogue".to_string(),
                    gen::PromotionTypeEnum::ORDER => "order".to_string(),
                };
                if let Some(eq) = tf.eq.as_ref() {
                    params.push(tstr(eq).into());
                    parts.push(format!("p.type = ${}", params.len()));
                } else if let Some(one_of) = tf.one_of.as_ref() {
                    if one_of.is_empty() {
                        return "FALSE".to_string();
                    }
                    let vals: Vec<String> = one_of.iter().map(tstr).collect();
                    params.push(vals.into());
                    parts.push(format!("p.type = ANY(${})", params.len()));
                } else {
                    return "FALSE".to_string();
                }
            }
            if let Some(sd) = w.start_date.as_ref() {
                if let Some(eq) = sd.eq {
                    params.push(eq.into());
                    parts.push(format!("p.start_date = ${}", params.len()));
                } else if let Some(one_of) = sd.one_of.as_ref() {
                    if one_of.is_empty() {
                        return "FALSE".to_string();
                    }
                    params.push(one_of.clone().into());
                    parts.push(format!("p.start_date = ANY(${})", params.len()));
                } else if let Some(r) = sd.range.as_ref() {
                    if let Some(gte) = r.gte {
                        params.push(gte.into());
                        parts.push(format!("p.start_date >= ${}", params.len()));
                    }
                    if let Some(lte) = r.lte {
                        params.push(lte.into());
                        parts.push(format!("p.start_date <= ${}", params.len()));
                    }
                }
            }
            if let Some(ed) = w.end_date.as_ref() {
                if let Some(eq) = ed.eq {
                    params.push(eq.into());
                    parts.push(format!("p.end_date = ${}", params.len()));
                } else if let Some(one_of) = ed.one_of.as_ref() {
                    if one_of.is_empty() {
                        return "FALSE".to_string();
                    }
                    params.push(one_of.clone().into());
                    parts.push(format!("p.end_date = ANY(${})", params.len()));
                } else if let Some(r) = ed.range.as_ref() {
                    if let Some(gte) = r.gte {
                        params.push(gte.into());
                        parts.push(format!("p.end_date >= ${}", params.len()));
                    }
                    if let Some(lte) = r.lte {
                        params.push(lte.into());
                        parts.push(format!("p.end_date <= ${}", params.len()));
                    }
                }
            }
            if let Some(mds) = w.metadata.as_ref() {
                for m in mds {
                    params.push(m.key.clone().into());
                    let kp = params.len();
                    if let Some(v) = m.value.as_ref() {
                        params.push(v.clone().into());
                        let vp = params.len();
                        parts.push(format!("p.metadata->>${kp} = ${vp}"));
                    } else {
                        parts.push(format!("p.metadata ? ${kp}"));
                    }
                }
            }
            if let Some(ands) = w.and.as_ref().filter(|v| !v.is_empty()) {
                for a in ands {
                    parts.push(format!("({})", build_promo_where(a, params)));
                }
            }
            if let Some(ors) = w.or.as_ref().filter(|v| !v.is_empty()) {
                let subs: Vec<String> = ors.iter().map(|o| format!("({})", build_promo_where(o, params))).collect();
                parts.push(format!("({})", subs.join(" OR ")));
            }
            if parts.is_empty() {
                "TRUE".to_string()
            } else {
                parts.join(" AND ")
            }
        }

        let mut params: Vec<sea_orm::Value> = vec![];
        let mut conds: Vec<String> = vec![];
        if let Some(ref slug) = channel.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            params.push(slug.to_string().into());
            let cp = params.len();
            conds.push(format!(
                "EXISTS (SELECT 1 FROM discount_promotionrule pr \
                         JOIN discount_promotionrule_channels prc ON prc.promotionrule_id = pr.id \
                         JOIN channel_channel ch ON ch.id = prc.channel_id \
                         WHERE pr.promotion_id = p.id AND ch.slug = ${cp})"
            ));
        }
        if let Some(ref w) = where_input {
            conds.push(format!("({})", build_promo_where(w, &mut params)));
        }
        let where_sql = if conds.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", conds.join(" AND "))
        };
        let asc = sort_by
            .as_ref()
            .map(|s| matches!(s.direction, gen::OrderDirection::ASC))
            .unwrap_or(true);
        let dir = if asc { "ASC" } else { "DESC" };
        let order_col = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::PromotionSortField::STARTDATE) => "p.start_date",
            Some(gen::PromotionSortField::ENDDATE) => "p.end_date",
            Some(gen::PromotionSortField::CREATEDAT) => "p.created_at",
            _ => "p.name",
        };
        let sql = format!(
            "SELECT p.id FROM discount_promotion p {where_sql} ORDER BY {order_col} {dir} NULLS LAST, p.id {dir}"
        );
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                sql,
                params,
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let ids: Vec<uuid::Uuid> = rows
            .into_iter()
            .filter_map(|r| r.try_get::<uuid::Uuid>("", "id").ok())
            .collect();
        let (start, end, has_previous_page, has_next_page) = crate::common::page_window(
            ids.len(),
            first,
            after.as_deref(),
            last,
            before.as_deref(),
            100,
        );
        let mut edges = vec![];
        for (idx, pid) in ids.into_iter().enumerate().skip(start).take(end - start) {
            if let Some(node) = assemble_promotion(db, pid).await.map_err(|e| Error::new(e.to_string()))? {
                edges.push(gen::PromotionCountableEdge {
                    cursor: Some(crate::common::encode_cursor(idx)),
                    node: Some(node),
                });
            }
        }
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(gen::PromotionCountableConnection {
            edges,
            page_info: Some(crate::common::PageInfo {
                has_next_page,
                has_previous_page,
                start_cursor,
                end_cursor,
            }),
        })
    }

    /// Saleor `promotion(id, externalReference)` — full details for DiscountDetails
    /// (`/discounts/sales/:id` routes here; the list root stays slim).
    async fn promotion(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<Option<gen::Promotion>> {
        crate::account::require_user_or_app_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let resolved_id = if let Some(i) = id {
            crate::common::parse_uuid_gid(&i.0)
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            saleor_rustify_db::entities::discount_promotion::Entity::find()
                .filter(saleor_rustify_db::entities::discount_promotion::Column::ExternalReference.eq(ext))
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .map(|p| p.id)
        } else {
            None
        };
        let Some(pid) = resolved_id else { return Ok(None) };
        Ok(assemble_promotion(db, pid).await.map_err(|e| Error::new(e.to_string()))?)
    }

    /// Saleor `menu(channel, id, name, slug)` — resolve by id, slug, or name.
    async fn menu(&self, ctx: &Context<'_>, channel: Option<String>, id: Option<ID>, name: Option<String>, slug: Option<String>) -> Result<Option<gen::Menu>> {
        let _ = channel;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let resolved_slug: Option<String> = if let Some(s) = slug { Some(s) } else if let Some(n) = name {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            saleor_rustify_db::entities::menu_menu::Entity::find()
                .filter(saleor_rustify_db::entities::menu_menu::Column::Name.eq(n))
                .one(db).await.map_err(|e| Error::new(e.to_string()))?.map(|m| m.slug)
        } else if let Some(i) = id {
            use base64::Engine as _;
            use sea_orm::EntityTrait;
            let decoded = base64::engine::general_purpose::STANDARD
                .decode(i.0.as_bytes())
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .ok_or_else(|| Error::new(format!("Invalid ID: {}. Expected: Menu.", i.0)))?;
            let Some((kind, pk_s)) = decoded.split_once(':') else {
                return Err(Error::new(format!("Invalid ID: {}. Expected: Menu.", i.0)));
            };
            if kind != "Menu" {
                return Ok(None);
            }
            let Ok(pk) = pk_s.parse::<i32>() else {
                return Err(Error::new(format!("Invalid ID: {}. Expected: Menu.", i.0)));
            };
            saleor_rustify_db::entities::menu_menu::Entity::find_by_id(pk).one(db).await.map_err(|e| Error::new(e.to_string()))?.map(|m| m.slug)
        } else { None };
        let m = match resolved_slug {
            Some(s) => saleor_rustify_db::commerce::get_menu(db, &s).await.map_err(|e| Error::new(e.to_string()))?,
            None => None,
        };
        Ok(m.map(|x| gen::Menu {
            id: Some(ID(crate::common::gid("Menu", &x.id))),
            private_metadata: vec![],
            metadata: vec![],
            name: Some(x.name),
            items: vec![],
        }))
    }
}

/// Site name/description from the shared Postgres rows Django reads
/// (`django_site` + `site_sitesettings`). Falls back to demo values offline.
async fn site_info(ctx: &Context<'_>) -> (String, String, Option<String>) {
    let fallback = ("Test Saleor - a sample shop!".to_string(), "localhost:8000".to_string(), None);
    let Ok(g) = ctx.data::<GqlContext>() else { return fallback };
    let Ok(db) = g.db() else { return fallback };
    // Slim selects only (never SELECT * — tsvector/interval columns break SeaORM).
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let site: Option<(String, String)> = saleor_rustify_db::entities::django_site::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::django_site::Column::Name)
        .column(saleor_rustify_db::entities::django_site::Column::Domain)
        .filter(saleor_rustify_db::entities::django_site::Column::Id.eq(1))
        .into_tuple().one(db).await.ok().flatten();
    let desc: Option<String> = saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .select_only().column(saleor_rustify_db::entities::site_sitesettings::Column::Description)
        .into_tuple().one(db).await.ok().flatten();
    let (name, domain) = site.unwrap_or((fallback.0, fallback.1));
    (
        name,
        domain,
        desc.or(fallback.2),
    )
}

/// Shop metadata from `site_sitesettings.metadata` (JSON dict) — the same
/// row Django reads. Slim select only.
async fn site_all_metadata(ctx: &Context<'_>) -> (Vec<crate::common::MetadataItem>, Vec<crate::common::MetadataItem>) {
    let Ok(g) = ctx.data::<GqlContext>() else { return (vec![], vec![]) };
    let Ok(db) = g.db() else { return (vec![], vec![]) };
    use sea_orm::{EntityTrait, QuerySelect};
    let v: Option<(serde_json::Value, serde_json::Value)> = saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::site_sitesettings::Column::Metadata)
        .column(saleor_rustify_db::entities::site_sitesettings::Column::PrivateMetadata)
        .into_tuple()
        .one(db)
        .await
        .ok()
        .flatten();
    match v {
        Some((m, pm)) => (
            crate::common::json_to_metadata_items(&m),
            crate::common::json_to_metadata_items(&pm),
        ),
        None => (vec![], vec![]),
    }
}
/// Human-readable permission list for `shop { permissions }` — same
/// `permission_permission` rows Django's `format_permissions_for_display` uses.
async fn all_permissions(ctx: &Context<'_>) -> Vec<GqlPermission> {
    let Ok(g) = ctx.data::<GqlContext>() else { return vec![] };
    let Ok(db) = g.db() else { return vec![] };
    use sea_orm::{EntityTrait, QueryOrder, QuerySelect};
    let rows = saleor_rustify_db::entities::permission_permission::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::permission_permission::Column::Codename)
        .column(saleor_rustify_db::entities::permission_permission::Column::Name)
        .order_by_asc(saleor_rustify_db::entities::permission_permission::Column::Codename)
        .into_tuple::<(String, String)>()
        .all(db).await.unwrap_or_default();
    rows.into_iter().map(|(code, name)| GqlPermission { code: crate::common::permission_enum_code(&code), name }).collect()
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ShopSettingsUpdate")]
pub struct GqlShopSettingsUpdate {
    pub shop: Option<gen::Shop>,
    pub errors: Vec<gen::ShopError>,
}

#[derive(Default)]
pub struct CommerceMutation;

/// Raw-SQL execute helper for zone membership edits (table-driven, no entities).
async fn zexec(
    db: &impl sea_orm::ConnectionTrait,
    sql: String,
    params: Vec<sea_orm::Value>,
) -> Result<sea_orm::ExecResult, sea_orm::DbErr> {
    db.execute(sea_orm::Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params)).await
}

#[Object]
impl CommerceMutation {
    /// Dashboard shipping-zone editor (channel setup completion path):
    /// rename/describe/retarget countries + add/remove channels + warehouses.
    /// Methods/rates have their own mutations; only membership edits land here.
    async fn shipping_zone_update(
        &self, ctx: &Context<'_>, id: ID, input: gen::ShippingZoneUpdateInput,
    ) -> Result<gen::ShippingZoneUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let serr = |m: String| gen::ShippingError { field: crate::common::infer_error_field(&m), code: Some(crate::common::infer_error_code(&m).to_string()), message: Some(m), channels: vec![], warehouses: vec![] };
        let Some(zid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::ShippingZoneUpdate { errors: vec![serr("bad zone id".into())], shipping_zone: None });
        };
        use sea_orm::TransactionTrait;
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        // scalar edits
        let mut params: Vec<sea_orm::Value> = vec![zid.into()];
        let mut sets: Vec<String> = vec![];
        let mut push = |col: &str, v: sea_orm::Value| {
            params.push(v);
            sets.push(format!("{col} = ${}", params.len()));
        };
        if let Some(v) = input.name.as_deref() { push("name", v.to_string().into()); }
        if let Some(v) = input.description.as_deref() { push("description", v.to_string().into()); }
        if let Some(v) = input.countries.as_ref() { push("countries", v.join(",").into()); }
        if let Some(v) = input.default { push("\"default\"", v.into()); }
        if !sets.is_empty() {
            if let Err(e) = zexec(&txn, format!("UPDATE shipping_shippingzone SET {} WHERE id = $1", sets.join(", ")), params).await {
                return Ok(gen::ShippingZoneUpdate { errors: vec![serr(e.to_string())], shipping_zone: None });
            }
        }
        // membership edits (dashboard sends globals; channels are int pks)
        let ch_ids = |ids: &Option<Vec<ID>>| ids.as_ref().map(|v| v.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect::<Vec<_>>()).unwrap_or_default();
        for cid in ch_ids(&input.add_channels) {
            if let Err(e) = zexec(&txn, "INSERT INTO shipping_shippingzone_channels (shippingzone_id, channel_id) VALUES ($1, $2) ON CONFLICT DO NOTHING".into(),
                vec![zid.into(), cid.into()]).await {
                return Ok(gen::ShippingZoneUpdate { errors: vec![serr(e.to_string())], shipping_zone: None });
            }
        }
        for cid in ch_ids(&input.remove_channels) {
            if let Err(e) = zexec(&txn, "DELETE FROM shipping_shippingzone_channels WHERE shippingzone_id = $1 AND channel_id = $2".into(),
                vec![zid.into(), cid.into()]).await {
                return Ok(gen::ShippingZoneUpdate { errors: vec![serr(e.to_string())], shipping_zone: None });
            }
        }
        // warehouses are uuid pks
        let wh_ids = |ids: &Option<Vec<ID>>| ids.as_ref().map(|v| v.iter().filter_map(|i| crate::common::parse_uuid_gid(&i.0).map(|u| u.to_string())).collect::<Vec<_>>()).unwrap_or_default();
        for wid in wh_ids(&input.add_warehouses) {
            if let Err(e) = zexec(&txn, "INSERT INTO warehouse_warehouse_shipping_zones (shippingzone_id, warehouse_id) VALUES ($1, $2::uuid) ON CONFLICT DO NOTHING".into(),
                vec![zid.into(), wid.into()]).await {
                return Ok(gen::ShippingZoneUpdate { errors: vec![serr(e.to_string())], shipping_zone: None });
            }
        }
        for wid in wh_ids(&input.remove_warehouses) {
            if let Err(e) = zexec(&txn, "DELETE FROM warehouse_warehouse_shipping_zones WHERE shippingzone_id = $1 AND warehouse_id = $2::uuid".into(),
                vec![zid.into(), wid.into()]).await {
                return Ok(gen::ShippingZoneUpdate { errors: vec![serr(e.to_string())], shipping_zone: None });
            }
        }
        txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        match assemble_zone(db, zid).await {
            Ok(z) => Ok(gen::ShippingZoneUpdate { errors: vec![], shipping_zone: z }),
            Err(e) => Ok(gen::ShippingZoneUpdate { errors: vec![serr(e)], shipping_zone: None }),
        }
    }

    /// Dashboard taxes → channels Save button (Django `TaxConfigurationUpdate`):
    /// scalar patch plus per-country upserts/removals on the channel's row.
    async fn tax_configuration_update(        &self, ctx: &Context<'_>, id: ID, input: gen::TaxConfigurationUpdateInput,
    ) -> Result<gen::TaxConfigurationUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_taxes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let terr = |m: String| {
            let clean = m
                .strip_prefix("app error: ")
                .unwrap_or(&m)
                .to_string();
            gen::TaxConfigurationUpdateError {
                field: crate::common::infer_error_field(&clean),
                code: Some(crate::common::infer_error_code(&clean).to_string()),
                message: Some(clean),
                country_codes: vec![],
            }
        };
        let Some(tid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::TaxConfigurationUpdate { tax_configuration: None, errors: vec![terr("bad tax configuration id".into())] });
        };
        let strategy = input.tax_calculation_strategy.as_ref().map(|s| match format!("{s:?}").as_str() {
            "TAXAPP" => "TAX_APP".to_string(),
            _ => "FLAT_RATES".to_string(),
        });
        let mut patch = saleor_rustify_db::taxes::TaxConfigPatch {
            charge_taxes: input.charge_taxes,
            strategy,
            display_gross: input.display_gross_prices,
            prices_entered_with_tax: input.prices_entered_with_tax,
            use_weighted_tax_for_shipping: input.use_weighted_tax_for_shipping,
            tax_app_id: input.tax_app_id.clone(),
            upsert_countries: vec![],
            remove_countries: input.remove_countries_configuration.as_ref().map(|v| v.as_slice()).unwrap_or(&[])
                .iter().map(|c| format!("{c:?}")).collect(),
        };
        for c in input.update_countries_configuration.as_ref().map(|v| v.as_slice()).unwrap_or(&[]) {
            patch.upsert_countries.push(saleor_rustify_db::taxes::CountryOverride {
                country_code: format!("{:?}", c.country_code),
                charge_taxes: c.charge_taxes,
                strategy: c.tax_calculation_strategy.as_ref().map(|s| match format!("{s:?}").as_str() {
                    "TAXAPP" => "TAX_APP".to_string(),
                    _ => "FLAT_RATES".to_string(),
                }),
                display_gross: c.display_gross_prices,
                tax_app_id: c.tax_app_id.clone(),
                use_weighted_tax_for_shipping: c.use_weighted_tax_for_shipping.unwrap_or(false),
            });
        }
        use sea_orm::TransactionTrait;
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        match saleor_rustify_db::taxes::update_tax_configuration(&txn, tid, &patch).await {
            Ok(()) => {
                txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
                Ok(gen::TaxConfigurationUpdate { tax_configuration: tax_config_node(db, tid).await.ok().flatten(), errors: vec![] })
            }
            Err(e) => {
                let _ = txn.rollback().await;
                Ok(gen::TaxConfigurationUpdate { tax_configuration: None, errors: vec![terr(e.to_string())] })
            }
        }
    }

    /// Dashboard shop settings + navigation pins (`ShopSettingsUpdate`,
    /// `UpdateShopNavigationPins`, `OrderSettingsUpdate`,
    /// `UpdateDefaultWeightUnit`): Saleor's `ShopSettingsInput` in,
    /// `{ shop errors }` out. Metadata merges into
    /// `site_sitesettings.metadata` (same JSON dict Django uses); name and
    /// description persist to the real site rows; remaining scalars are
    /// accepted-ignored until their domain ports land.
    async fn shop_settings_update(
        &self,
        ctx: &Context<'_>,
        input: gen::ShopSettingsInput,
    ) -> Result<GqlShopSettingsUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        use sea_orm::{ActiveModelTrait, EntityTrait, QueryOrder, Set, TransactionTrait};
        if let Some(lim) = input.limit_quantity_per_checkout {
            if lim < 1 {
                return Ok(GqlShopSettingsUpdate {
                    shop: None,
                    errors: vec![gen::ShopError {
                        field: Some("limitQuantityPerCheckout".into()),
                        message: Some("Ensure this value is not lower than 1.".into()),
                        code: Some("INVALID".into()),
                    }],
                });
            }
        }
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        if let Some(row) = saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
            .one(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            let cur_meta = serde_json::to_value(&row.metadata).unwrap_or(serde_json::Value::Null);
            let cur_pmeta = serde_json::to_value(&row.private_metadata).unwrap_or(serde_json::Value::Null);
            let mut am: saleor_rustify_db::entities::site_sitesettings::ActiveModel = row.into();
            if let Some(meta) = input.metadata.as_ref() {
                am.metadata = Set(crate::common::merge_metadata(&cur_meta, meta));
            }
            if let Some(pmeta) = input.private_metadata.as_ref() {
                am.private_metadata = Set(crate::common::merge_metadata(&cur_pmeta, pmeta));
            }
            if let Some(v) = input.header_text.clone() {
                am.header_text = Set(v);
            }
            if let Some(v) = input.description.clone() {
                am.description = Set(v);
            }
            if let Some(v) = input.track_inventory_by_default {
                am.track_inventory_by_default = Set(v);
            }
            if let Some(v) = input.default_weight_unit {
                am.default_weight_unit = Set(match v {
                    gen::WeightUnitsEnum::G => "g",
                    gen::WeightUnitsEnum::LB => "lb",
                    gen::WeightUnitsEnum::OZ => "oz",
                    gen::WeightUnitsEnum::KG => "kg",
                    gen::WeightUnitsEnum::TONNE => "tonne",
                }.to_string());
            }
            if let Some(v) = input.fulfillment_auto_approve {
                am.fulfillment_auto_approve = Set(v);
            }
            if let Some(v) = input.fulfillment_allow_unpaid {
                am.fulfillment_allow_unpaid = Set(v);
            }
            if let Some(v) = input.default_mail_sender_name.clone() {
                am.default_mail_sender_name = Set(v);
            }
            if let Some(v) = input.default_mail_sender_address.clone() {
                am.default_mail_sender_address = Set(Some(v));
            }
            if let Some(v) = input.customer_set_password_url.clone() {
                am.customer_set_password_url = Set(Some(v));
            }
            if let Some(v) = input.reserve_stock_duration_anonymous_user {
                am.reserve_stock_duration_anonymous_user = Set(Some(v));
            }
            if let Some(v) = input.reserve_stock_duration_authenticated_user {
                am.reserve_stock_duration_authenticated_user = Set(Some(v));
            }
            if let Some(v) = input.limit_quantity_per_checkout {
                am.limit_quantity_per_checkout = Set(Some(v));
            }
            if let Some(v) = input.enable_account_confirmation_by_email {
                am.enable_account_confirmation_by_email = Set(v);
            }
            if let Some(v) = input.allow_login_without_confirmation {
                am.allow_login_without_confirmation = Set(v);
            }
            if let Some(v) = input.allow_storefront_traffic {
                am.allow_storefront_traffic = Set(v);
            }
            if let Some(v) = input.preserve_all_address_fields {
                am.preserve_all_address_fields = Set(v);
            }
            if let Some(v) = input.password_login_mode {
                am.password_login_mode = Set(match v {
                    gen::PasswordLoginModeEnum::ENABLED => "enabled",
                    gen::PasswordLoginModeEnum::CUSTOMERSONLY => "customers_only",
                    gen::PasswordLoginModeEnum::DISABLED => "disabled",
                }.to_string());
            }
            if let Some(v) = input.use_legacy_shipping_zone_stock_availability {
                am.use_legacy_shipping_zone_stock_availability = Set(v);
            }
            if let Some(v) = input.include_taxes_in_prices {
                am.include_taxes_in_prices = Set(v);
            }
            if let Some(v) = input.display_gross_prices {
                am.display_gross_prices = Set(v);
            }
            if let Some(v) = input.charge_taxes_on_shipping {
                am.charge_taxes_on_shipping = Set(v);
            }
            if let Some(v) = input.use_legacy_update_webhook_emission {
                am.use_legacy_update_webhook_emission = Set(v);
            }
            if let Some(v) = input.account_confirm_merge_mode {
                am.account_confirm_merge_mode = Set(match v {
                    gen::AccountConfirmModeEnum::MERGEDISABLED => "merge_disabled",
                    gen::AccountConfirmModeEnum::REQUIREPASSWORD => "require_password",
                }.to_string());
            }
            am.update(&txn).await.map_err(|e| Error::new(e.to_string()))?;
        }
        if let Some(site_name) = input.name.clone() {
            if let Some(row) = saleor_rustify_db::entities::django_site::Entity::find()
                .order_by_asc(saleor_rustify_db::entities::django_site::Column::Id)
                .one(&txn)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                let mut am: saleor_rustify_db::entities::django_site::ActiveModel = row.into();
                am.name = Set(site_name);
                am.update(&txn).await.map_err(|e| Error::new(e.to_string()))?;
            }
        }
        txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        let shop = to_gen_shop(ctx).await?;
        Ok(GqlShopSettingsUpdate { shop: Some(shop), errors: vec![] })
    }

    /// Bulk stock set (Django `stockBulkUpdate`): variant × warehouse →
    /// quantity, per-row errors, `count` of applied rows.
    async fn stock_bulk_update(
        &self, ctx: &Context<'_>,
        #[graphql(name = "errorPolicy")] error_policy: Option<gen::ErrorPolicyEnum>,
        stocks: Vec<gen::StockBulkUpdateInput>,
    ) -> Result<GqlStockBulkUpdate> {
        let _ = error_policy;
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut results = vec![];
        let mut n = 0;
        for s in &stocks {
            let vext = s.variant_external_reference.clone();
            let wext = s.warehouse_external_reference.clone();
            let vid = match resolve_stock_variant(db, s.variant_id.as_ref(), s.variant_external_reference.as_ref()).await {
                Ok(v) => v,
                Err(e) => { results.push(GqlStockBulkResult { stock: None, errors: vec![werr(None, e)], variant_external_reference: vext, warehouse_external_reference: wext }); continue; }
            };
            let wid = match resolve_stock_warehouse(db, s.warehouse_id.as_ref(), s.warehouse_external_reference.as_ref()).await {
                Ok(v) => v,
                Err(e) => { results.push(GqlStockBulkResult { stock: None, errors: vec![werr(None, e)], variant_external_reference: vext, warehouse_external_reference: wext }); continue; }
            };
            let Some(existing_sid) = stock_id_for(db, vid, wid).await else {
                results.push(GqlStockBulkResult {
                    stock: None,
                    errors: vec![gen::WarehouseError {
                        field: None,
                        message: Some("Stock was not found.".to_string()),
                        code: Some("NOT_FOUND".to_string()),
                        shipping_zones: vec![],
                    }],
                    variant_external_reference: vext,
                    warehouse_external_reference: wext,
                });
                continue;
            };
            match saleor_rustify_db::catalog_writes::set_variant_stock(db, vid, wid, s.quantity).await {
                Ok(()) => {
                    n += 1;
                    let mut r = GqlStockBulkResult { stock: None, errors: vec![], variant_external_reference: vext, warehouse_external_reference: wext };
                    r.stock = stock_node(db, existing_sid).await.unwrap_or(None);
                    results.push(r);
                }
                Err(e) => results.push(GqlStockBulkResult { stock: None, errors: vec![werr(None, e.to_string())], variant_external_reference: vext, warehouse_external_reference: wext }),
            }
        }
        Ok(GqlStockBulkUpdate { count: n, results, errors: vec![] })
    }

    async fn assign_warehouse_shipping_zone(&self, ctx: &Context<'_>, id: ID, #[graphql(name = "shippingZoneIds")] shipping_zone_ids: Vec<ID>) -> Result<GqlWarehouseZoneAssign> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(wid) = crate::common::parse_uuid_gid(&id.0) else {
            return Ok(GqlWarehouseZoneAssign { warehouse: None, errors: vec![werr(Some("id".into()), "bad warehouse id".into())] });
        };
        if shipping_zone_ids.is_empty() {
            return Ok(GqlWarehouseZoneAssign {
                warehouse: None,
                errors: vec![gen::WarehouseError {
                    field: Some("shippingZoneId".into()),
                    message: Some("Shipping zone IDs cannot be empty.".into()),
                    code: Some("GRAPHQL_ERROR".into()),
                    shipping_zones: vec![],
                }],
            });
        }
        let zids: Vec<i32> = shipping_zone_ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
        {
            use sea_orm::{ConnectionTrait, Statement};
            use std::collections::HashSet;
            let wh_ch_rows = db
                .query_all(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT channel_id FROM warehouse_channelwarehouse WHERE warehouse_id = $1::uuid",
                    [wid.to_string().into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let wh_channels: HashSet<i32> = wh_ch_rows
                .into_iter()
                .filter_map(|r| r.try_get::<i32>("", "channel_id").ok())
                .collect();
            let mut already_assigned: Vec<ID> = vec![];
            let mut no_common_channel: Vec<ID> = vec![];
            for zid in &zids {
                let other = db
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT 1 FROM warehouse_warehouse_shipping_zones WHERE shippingzone_id = $1 AND warehouse_id != $2::uuid LIMIT 1",
                        [(*zid).into(), wid.to_string().into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                if other.is_some() {
                    already_assigned.push(ID(crate::common::gid("ShippingZone", *zid)));
                    continue;
                }
                let z_ch_rows = db
                    .query_all(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT channel_id FROM shipping_shippingzone_channels WHERE shippingzone_id = $1",
                        [(*zid).into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let z_channels: HashSet<i32> = z_ch_rows
                    .into_iter()
                    .filter_map(|r| r.try_get::<i32>("", "channel_id").ok())
                    .collect();
                if z_channels.is_empty() || z_channels.is_disjoint(&wh_channels) {
                    no_common_channel.push(ID(crate::common::gid("ShippingZone", *zid)));
                }
            }
            if !already_assigned.is_empty() {
                return Ok(GqlWarehouseZoneAssign {
                    warehouse: None,
                    errors: vec![gen::WarehouseError {
                        field: Some("shippingZones".into()),
                        message: Some("Shipping zone can be assigned only to one warehouse.".into()),
                        code: Some("INVALID".into()),
                        shipping_zones: already_assigned,
                    }],
                });
            }
            if !no_common_channel.is_empty() {
                return Ok(GqlWarehouseZoneAssign {
                    warehouse: None,
                    errors: vec![gen::WarehouseError {
                        field: Some("shippingZones".into()),
                        message: Some("Shipping zone has no common channel with warehouse.".into()),
                        code: Some("INVALID".into()),
                        shipping_zones: no_common_channel,
                    }],
                });
            }
        }
        if let Err(e) = zone_links(db, wid, &zids, true).await {
            return Ok(GqlWarehouseZoneAssign { warehouse: None, errors: vec![werr(None, e)] });
        }
        Ok(GqlWarehouseZoneAssign { warehouse: warehouse_gen(db, wid).await.map_err(Error::new)?, errors: vec![] })
    }

    async fn unassign_warehouse_shipping_zone(&self, ctx: &Context<'_>, id: ID, #[graphql(name = "shippingZoneIds")] shipping_zone_ids: Vec<ID>) -> Result<GqlWarehouseZoneUnassign> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(wid) = crate::common::parse_uuid_gid(&id.0) else {
            return Ok(GqlWarehouseZoneUnassign { warehouse: None, errors: vec![werr(Some("id".into()), "bad warehouse id".into())] });
        };
        let zids: Vec<i32> = shipping_zone_ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
        if let Err(e) = zone_links(db, wid, &zids, false).await {
            return Ok(GqlWarehouseZoneUnassign { warehouse: None, errors: vec![werr(None, e)] });
        }
        Ok(GqlWarehouseZoneUnassign { warehouse: warehouse_gen(db, wid).await.map_err(Error::new)?, errors: vec![] })
    }

    /// Adjust a gift card balance (Django `giftCardBalanceAdjust` → new
    /// balance + event row via `adjust_balance`).
    async fn gift_card_balance_adjust(&self, ctx: &Context<'_>, amount: rust_decimal::Decimal, id: ID) -> Result<GqlGiftCardBalanceAdjust> {
        let req = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let actor = (req > 0).then_some(req);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlGiftCardBalanceAdjust { gift_card: None, errors: vec![gcerr(None, m)] };
        let Some(cid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad gift card id".into()));
        };
        let code: Option<String> = {
            use sea_orm::EntityTrait;
            saleor_rustify_db::entities::giftcard_giftcard::Entity::find_by_id(cid)
                .one(db).await.map_err(|e| Error::new(e.to_string()))?.map(|c| c.code)
        };
        let Some(code) = code else { return Ok(err("gift card not found".into())) };
        match saleor_rustify_db::giftcards::adjust_balance(db, &code, amount, actor).await {
            Ok(_) => Ok(GqlGiftCardBalanceAdjust {
                gift_card: assemble_gift_card(db, cid).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Full gift-card create (Django `giftCardCreate`): balance, custom
    /// code (validated unique), tags, note, assignment, metadata.
    async fn gift_card_create(&self, ctx: &Context<'_>, input: gen::GiftCardCreateInput) -> Result<gen::GiftCardCreate> {
        let staff = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let actor = (staff > 0).then_some(staff);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::GiftCardCreate { errors: vec![gcerr(None, m)], gift_card: None };
        let amount = input.balance.amount.0.parse::<rust_decimal::Decimal>().unwrap_or(rust_decimal::Decimal::ZERO);
        if amount <= rust_decimal::Decimal::ZERO {
            return Ok(err("balance must be positive".into()));
        }
        if let Some(em) = input.user_email.as_ref() {
            if em.trim().is_empty() || !em.contains('@') {
                return Ok(err("provided email is invalid".into()));
            }
            if input.channel.as_ref().map(|s| s.trim().is_empty()).unwrap_or(true) {
                return Ok(err("channel slug must be specified when user_email is provided".into()));
            }
        }
        let expiry = input.expiry_date.as_ref().map(|d| d.as_str()).and_then(|s| {
            chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                .ok()
                .or_else(|| chrono::DateTime::parse_from_rfc3339(s).ok().map(|d| d.date_naive()))
        });
        let card = match saleor_rustify_db::giftcards::issue(db, saleor_rustify_db::giftcards::IssueInput {
            initial_balance: amount,
            currency: input.balance.currency.clone(),
            created_by_email: input.user_email.clone(),
            expiry_date: expiry,
            is_active: input.is_active,
            custom_code: input.code.clone(),
        }, actor).await {
            Ok(c) => c,
            Err(e) => return Ok(err(e.to_string())),
        };
        if !input.add_tags.clone().unwrap_or_default().is_empty() {
            if let Err(e) = saleor_rustify_db::giftcards::add_tags(db, card.id, &input.add_tags.clone().unwrap_or_default()).await {
                return Ok(err(e.to_string()));
            }
        }
        if let Some(n) = input.note.as_ref().filter(|s| !s.trim().is_empty()) {
            if let Err(e) = saleor_rustify_db::giftcards::add_note(db, card.id, n, actor).await {
                return Ok(err(e.to_string()));
            }
        }
        if let Some(a) = input.assigned_to.as_ref() {
            let uid = saleor_rustify_db::catalog::parse_gid(&a.0).unwrap_or(-1);
            let em: Option<String> = {
                use sea_orm::{EntityTrait, QuerySelect};
                saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                    .select_only()
                    .column(saleor_rustify_db::entities::account_user::Column::Email)
                    .into_tuple()
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?
                    .unwrap_or(None)
            };
            if let Some(em) = em {
                if let Err(e) = saleor_rustify_db::giftcards::assign(db, &card.code, uid, &em, actor).await {
                    return Ok(err(e.to_string()));
                }
            }
        } else if let Some(em) = input.user_email.as_ref() {
            // Django links loose emails to a matching user when possible.
            let uid: Option<i32> = {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                saleor_rustify_db::entities::account_user::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::account_user::Column::Id)
                    .filter(saleor_rustify_db::entities::account_user::Column::Email.eq(em.trim()))
                    .into_tuple()
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?
                    .unwrap_or(None)
            };
            if let Some(uid) = uid {
                let _ = saleor_rustify_db::giftcards::assign(db, &card.code, uid, em, actor).await;
            }
        }
        // Metadata (dashboard sends it on create).
        if input.metadata.is_some() || input.private_metadata.is_some() {
            use sea_orm::{ActiveModelTrait, EntityTrait, Set};
            if let Some(row) = saleor_rustify_db::entities::giftcard_giftcard::Entity::find_by_id(card.id).one(db).await.map_err(|e| Error::new(e.to_string()))? {
                let mut am: saleor_rustify_db::entities::giftcard_giftcard::ActiveModel = row.into();
                if let Some(m) = input.metadata.as_ref() {
                    let cur = serde_json::to_value(&am.metadata.clone().unwrap()).unwrap_or(serde_json::Value::Null);
                    am.metadata = Set(crate::common::merge_metadata(&cur, m));
                }
                if let Some(m) = input.private_metadata.as_ref() {
                    let cur = serde_json::to_value(&am.private_metadata.clone().unwrap()).unwrap_or(serde_json::Value::Null);
                    am.private_metadata = Set(crate::common::merge_metadata(&cur, m));
                }
                am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            }
        }
        Ok(gen::GiftCardCreate {
            errors: vec![],
            gift_card: assemble_gift_card(db, card.id).await.map_err(Error::new)?,
        })
    }

    /// Gift-card update (Django `giftCardUpdate`): tags, expiry, balance,
    /// metadata. Activation rides activate/deactivate.
    async fn gift_card_update(&self, ctx: &Context<'_>, id: ID, input: gen::GiftCardUpdateInput) -> Result<gen::GiftCardUpdate> {
        let staff = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let actor = (staff > 0).then_some(staff);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::GiftCardUpdate { errors: vec![gcerr(None, m)], gift_card: None };
        let Some(cid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad gift card id".into()));
        };
        let balance = match input.balance_amount.as_ref() {
            Some(b) => match b.0.parse::<rust_decimal::Decimal>() {
                Ok(v) if v > rust_decimal::Decimal::ZERO => Some(v),
                _ => return Ok(err("balance must be positive".into())),
            },
            None => None,
        };
        let expiry = input.expiry_date.as_ref().map(|d| d.as_str()).map(|s| {
            chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                .ok()
                .or_else(|| chrono::DateTime::parse_from_rfc3339(s).ok().map(|d| d.date_naive()))
        });
        match saleor_rustify_db::giftcards::update_card(db, cid, &saleor_rustify_db::giftcards::UpdateCard {
            add_tags: input.add_tags.clone().unwrap_or_default(),
            remove_tags: input.remove_tags.clone().unwrap_or_default(),
            expiry_date: expiry,
            balance_amount: balance,
            is_active: None,
        }, actor).await {
            Ok(_) => {},
            Err(e) => return Ok(err(e.to_string())),
        }
        if input.metadata.is_some() || input.private_metadata.is_some() {
            use sea_orm::{ActiveModelTrait, EntityTrait, Set};
            if let Some(row) = saleor_rustify_db::entities::giftcard_giftcard::Entity::find_by_id(cid).one(db).await.map_err(|e| Error::new(e.to_string()))? {
                let mut am: saleor_rustify_db::entities::giftcard_giftcard::ActiveModel = row.into();
                if let Some(m) = input.metadata.as_ref() {
                    let cur = serde_json::to_value(&am.metadata.clone().unwrap()).unwrap_or(serde_json::Value::Null);
                    am.metadata = Set(crate::common::merge_metadata(&cur, m));
                }
                if let Some(m) = input.private_metadata.as_ref() {
                    let cur = serde_json::to_value(&am.private_metadata.clone().unwrap()).unwrap_or(serde_json::Value::Null);
                    am.private_metadata = Set(crate::common::merge_metadata(&cur, m));
                }
                am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            }
        }
        Ok(gen::GiftCardUpdate {
            errors: vec![],
            gift_card: assemble_gift_card(db, cid).await.map_err(Error::new)?,
        })
    }

    /// Delete an unused card (spent cards are history and refuse).
    async fn gift_card_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::GiftCardDelete> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(cid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::GiftCardDelete { gift_card: None, errors: vec![gcerr(Some("id".into()), "bad gift card id".into())] });
        };
        let card = assemble_gift_card(db, cid).await.ok().flatten();
        match saleor_rustify_db::giftcards::delete_card(db, cid).await {
            Ok(()) => Ok(gen::GiftCardDelete { gift_card: card, errors: vec![] }),
            Err(e) => Ok(gen::GiftCardDelete { gift_card: None, errors: vec![gcerr(None, e.to_string())] }),
        }
    }

    /// Activate a card.
    async fn gift_card_activate(&self, ctx: &Context<'_>, id: ID) -> Result<gen::GiftCardActivate> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let err = |m: String| gen::GiftCardActivate { gift_card: None, errors: vec![gcerr(None, m)] };
        match gift_card_code(db, &id.0).await {
            Ok(code) => match saleor_rustify_db::giftcards::set_active_with_app(db, &code, true, actor, app_id).await {
                Ok(c) => Ok(gen::GiftCardActivate { gift_card: assemble_gift_card(db, c.id).await.map_err(Error::new)?, errors: vec![] }),
                Err(e) => Ok(err(e.to_string())),
            },
            Err(e) => Ok(err(e)),
        }
    }

    /// Deactivate a card.
    async fn gift_card_deactivate(&self, ctx: &Context<'_>, id: ID) -> Result<gen::GiftCardDeactivate> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let err = |m: String| gen::GiftCardDeactivate { gift_card: None, errors: vec![gcerr(None, m)] };
        match gift_card_code(db, &id.0).await {
            Ok(code) => match saleor_rustify_db::giftcards::set_active_with_app(db, &code, false, actor, app_id).await {
                Ok(c) => Ok(gen::GiftCardDeactivate { gift_card: assemble_gift_card(db, c.id).await.map_err(Error::new)?, errors: vec![] }),
                Err(e) => Ok(err(e.to_string())),
            },
            Err(e) => Ok(err(e)),
        }
    }

    /// Staff note on a card (returns the card + the note event).
    async fn gift_card_add_note(&self, ctx: &Context<'_>, id: ID, input: gen::GiftCardAddNoteInput) -> Result<gen::GiftCardAddNote> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let err = |m: String| gen::GiftCardAddNote { gift_card: None, event: None, errors: vec![gcerr(None, m)] };
        let Some(cid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad gift card id".into()));
        };
        match saleor_rustify_db::giftcards::add_note_with_app(db, cid, &input.message, actor, app_id).await {
            Ok((_, eid)) => {
                let gc = assemble_gift_card(db, cid).await.map_err(Error::new)?;
                let ev_gid = crate::common::gid("GiftCardEvent", eid);
                let event = gc.as_ref().and_then(|c| {
                    c.events
                        .iter()
                        .find(|e| e.id.as_ref().map(|i| i.0 == ev_gid).unwrap_or(false))
                        .cloned()
                });
                Ok(gen::GiftCardAddNote {
                    gift_card: gc,
                    event,
                    errors: vec![],
                })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Resend the card code (event recorded; send rides the SMTP milestone).
    async fn gift_card_resend(&self, ctx: &Context<'_>, input: gen::GiftCardResendInput) -> Result<gen::GiftCardResend> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let err = |m: String| gen::GiftCardResend { gift_card: None, errors: vec![gcerr(None, m)] };
        let Some(cid) = saleor_rustify_db::catalog::parse_gid(&input.id.0) else {
            return Ok(err("bad gift card id".into()));
        };
        match saleor_rustify_db::giftcards::resend_with_app(db, cid, input.email.clone(), actor, app_id).await {
            Ok(c) => Ok(gen::GiftCardResend { gift_card: assemble_gift_card(db, c.id).await.map_err(Error::new)?, errors: vec![] }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Expiry settings on the site row.
    async fn gift_card_settings_update(&self, ctx: &Context<'_>, input: gen::GiftCardSettingsUpdateInput) -> Result<gen::GiftCardSettingsUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mk_err = |field: Option<&str>, code: &str, m: String| gen::GiftCardSettingsUpdate {
            gift_card_settings: None,
            errors: vec![gen::GiftCardSettingsError {
                field: field.map(str::to_string),
                message: Some(m),
                code: Some(code.to_string()),
            }],
        };
        if matches!(input.expiry_type, Some(gen::GiftCardSettingsExpiryTypeEnum::EXPIRYPERIOD))
            && input.expiry_period.is_none()
        {
            return Ok(mk_err(
                Some("expiryPeriod"),
                "REQUIRED",
                "This field is required.".into(),
            ));
        }
        if let Some(p) = input.expiry_period.as_ref() {
            if p.amount < 1 {
                return Ok(mk_err(
                    Some("expiryPeriod"),
                    "INVALID",
                    "Expiry period must be positive.".into(),
                ));
            }
        }
        use sea_orm::{ActiveModelTrait, EntityTrait, QueryOrder, Set};
        let Some(row) = saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(mk_err(None, "NOT_FOUND", "site settings not found".into()));
        };
        let mut am: saleor_rustify_db::entities::site_sitesettings::ActiveModel = row.into();
        match input.expiry_type.as_ref() {
            Some(gen::GiftCardSettingsExpiryTypeEnum::NEVEREXPIRE) => {
                am.gift_card_expiry_type = Set("never_expire".to_string());
                am.gift_card_expiry_period = Set(None);
                am.gift_card_expiry_period_type = Set(None);
            }
            Some(gen::GiftCardSettingsExpiryTypeEnum::EXPIRYPERIOD) => {
                am.gift_card_expiry_type = Set("expiry_period".to_string());
                if let Some(p) = input.expiry_period.as_ref() {
                    let pt = match p.r#type {
                        gen::TimePeriodTypeEnum::DAY => "day",
                        gen::TimePeriodTypeEnum::WEEK => "week",
                        gen::TimePeriodTypeEnum::MONTH => "month",
                        gen::TimePeriodTypeEnum::YEAR => "year",
                    };
                    am.gift_card_expiry_period = Set(Some(p.amount));
                    am.gift_card_expiry_period_type = Set(Some(pt.to_string()));
                }
            }
            None => {
                if let Some(p) = input.expiry_period.as_ref() {
                    let pt = match p.r#type {
                        gen::TimePeriodTypeEnum::DAY => "day",
                        gen::TimePeriodTypeEnum::WEEK => "week",
                        gen::TimePeriodTypeEnum::MONTH => "month",
                        gen::TimePeriodTypeEnum::YEAR => "year",
                    };
                    am.gift_card_expiry_period = Set(Some(p.amount));
                    am.gift_card_expiry_period_type = Set(Some(pt.to_string()));
                }
            }
        }
        if let Err(e) = am.update(db).await {
            return Ok(mk_err(None, "INVALID", e.to_string()));
        }
        let settings = CommerceQuery.gift_card_settings(ctx).await?;
        Ok(gen::GiftCardSettingsUpdate {
            gift_card_settings: Some(settings),
            errors: vec![],
        })
    }

    /// Bulk issue cards (Django `giftCardBulkCreate`, max 100).
    async fn gift_card_bulk_create(&self, ctx: &Context<'_>, input: gen::GiftCardBulkCreateInput) -> Result<gen::GiftCardBulkCreate> {
        let staff = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let actor = (staff > 0).then_some(staff);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let amount = input.balance.amount.0.parse::<rust_decimal::Decimal>().unwrap_or(rust_decimal::Decimal::ZERO);
        if amount <= rust_decimal::Decimal::ZERO {
            return Ok(gen::GiftCardBulkCreate { count: Some(0), gift_cards: vec![], errors: vec![gcerr(None, "balance must be positive".into())] });
        }
        let expiry = input.expiry_date.as_ref().map(|d| d.as_str()).and_then(|s| {
            chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                .ok()
                .or_else(|| chrono::DateTime::parse_from_rfc3339(s).ok().map(|d| d.date_naive()))
        });
        match saleor_rustify_db::giftcards::bulk_issue(
            db, input.count, amount, &input.balance.currency,
            &input.tags.clone().unwrap_or_default(), expiry, input.is_active, actor,
        ).await {
            Ok(cards) => {
                let mut out = Vec::with_capacity(cards.len());
                for c in cards {
                    match assemble_gift_card(db, c.id).await {
                        Ok(Some(gc)) => out.push(gc),
                        Ok(None) => {},
                        Err(e) => return Ok(gen::GiftCardBulkCreate { count: Some(0), gift_cards: vec![], errors: vec![gcerr(None, e)] }),
                    }
                }
                let count = out.len() as i32;
                Ok(gen::GiftCardBulkCreate { count: Some(count), gift_cards: out, errors: vec![] })
            }
            Err(e) => Ok(gen::GiftCardBulkCreate { count: Some(0), gift_cards: vec![], errors: vec![gcerr(None, e.to_string())] }),
        }
    }

    /// Bulk delete (attempt all; failures collected as messages).
    async fn gift_card_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::GiftCardBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut errors = vec![];
        let mut count = 0i32;
        for i in &ids {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(cid) => match saleor_rustify_db::giftcards::delete_card(db, cid).await {
                    Ok(()) => count += 1,
                    Err(e) => errors.push(gcerr(Some(i.0.clone()), e.to_string())),
                },
                None => errors.push(gcerr(Some(i.0.clone()), "bad gift card id".into())),
            }
        }
        Ok(gen::GiftCardBulkDelete { count: Some(count), errors })
    }

    /// Bulk activate.
    async fn gift_card_bulk_activate(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::GiftCardBulkActivate> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let mut n = 0;
        let mut errors = vec![];
        for i in &ids {
            match gift_card_code(db, &i.0).await {
                Ok(code) => match saleor_rustify_db::giftcards::set_active_with_app(db, &code, true, actor, app_id).await {
                    Ok(_) => n += 1,
                    Err(e) => {
                        let mut ge = gcerr(Some(i.0.clone()), e.to_string());
                        if ge.code.as_deref() == Some("EXPIRED_GIFT_CARD") {
                            ge.code = Some("INVALID".to_string());
                        }
                        errors.push(ge);
                    }
                },
                Err(e) => errors.push(gcerr(Some(i.0.clone()), e)),
            }
        }
        Ok(gen::GiftCardBulkActivate { count: Some(n), errors })
    }

    /// Bulk deactivate.
    async fn gift_card_bulk_deactivate(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::GiftCardBulkDeactivate> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let mut n = 0;
        let mut errors = vec![];
        for i in &ids {
            match gift_card_code(db, &i.0).await {
                Ok(code) => match saleor_rustify_db::giftcards::set_active_with_app(db, &code, false, actor, app_id).await {
                    Ok(_) => n += 1,
                    Err(e) => errors.push(gcerr(Some(i.0.clone()), e.to_string())),
                },
                Err(e) => errors.push(gcerr(Some(i.0.clone()), e)),
            }
        }
        Ok(gen::GiftCardBulkDeactivate { count: Some(n), errors })
    }

    /// Assign a card to a user.
    async fn gift_card_assign_user(&self, ctx: &Context<'_>, id: ID, #[graphql(name = "userId")] user_id: ID) -> Result<gen::GiftCardAssignUser> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let err = |m: String| gen::GiftCardAssignUser { gift_card: None, errors: vec![gcerr(None, m)] };
        let uid = saleor_rustify_db::catalog::parse_gid(&user_id.0).unwrap_or(-1);
        let em: Option<String> = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                .select_only()
                .column(saleor_rustify_db::entities::account_user::Column::Email)
                .into_tuple()
                .one(db).await.map_err(|e| Error::new(e.to_string()))?
                .unwrap_or(None)
        };
        let Some(em) = em else { return Ok(err("user not found".into())) };
        match gift_card_code(db, &id.0).await {
            Ok(code) => match saleor_rustify_db::giftcards::assign_with_app(db, &code, uid, &em, actor, app_id).await {
                Ok(c) => Ok(gen::GiftCardAssignUser { gift_card: assemble_gift_card(db, c.id).await.map_err(Error::new)?, errors: vec![] }),
                Err(e) => Ok(err(e.to_string())),
            },
            Err(e) => Ok(err(e)),
        }
    }

    /// Unassign a card.
    async fn gift_card_unassign_user(&self, ctx: &Context<'_>, id: ID) -> Result<gen::GiftCardUnassignUser> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (actor, app_id) = actor_ids(ctx, db).await;
        let err = |m: String| gen::GiftCardUnassignUser { gift_card: None, errors: vec![gcerr(None, m)] };
        match gift_card_code(db, &id.0).await {
            Ok(code) => match saleor_rustify_db::giftcards::unassign_with_app(db, &code, actor, app_id).await {
                Ok(c) => Ok(gen::GiftCardUnassignUser { gift_card: assemble_gift_card(db, c.id).await.map_err(Error::new)?, errors: vec![] }),
                Err(e) => Ok(err(e.to_string())),
            },
            Err(e) => Ok(gen::GiftCardUnassignUser {
                gift_card: None,
                errors: vec![gen::GiftCardError {
                    field: Some("id".into()),
                    message: Some(e),
                    code: Some("NOT_FOUND".into()),
                }],
            }),
        }
    }

    /// Create a promotion with rules (Django `promotionCreate`). Predicates
    /// persist in the engine's condition-dict shape (id-list leaves; exotic
    /// where-clauses narrow to their id lists, documented).
    async fn promotion_create(&self, ctx: &Context<'_>, input: gen::PromotionCreateInput) -> Result<gen::PromotionCreate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| {
            let (field, code) = promo_err_field_code(&m);
            gen::PromotionCreate {
                errors: vec![gen::PromotionCreateError { field, code: Some(code), message: Some(m), index: None }],
                promotion: None,
            }
        };
        let ptype = match input.r#type {
            gen::PromotionTypeEnum::CATALOGUE => "catalogue",
            gen::PromotionTypeEnum::ORDER => "order",
        };
        let mut rules = vec![];
        for (idx, r) in input.rules.clone().unwrap_or_default().into_iter().enumerate() {
            if let Some(ref gifts) = r.gifts {
                if let Err(msg) = validate_gift_variant_gids(gifts) {
                    return Ok(gen::PromotionCreate {
                        errors: vec![gen::PromotionCreateError {
                            field: Some("gifts".into()),
                            code: Some("INVALID_GIFT_TYPE".into()),
                            message: Some(msg),
                            index: Some(idx as i32),
                        }],
                        promotion: None,
                    });
                }
            }
            if ptype == "order" && r.reward_type.is_none() {
                return Ok(gen::PromotionCreate {
                    errors: vec![gen::PromotionCreateError {
                        field: Some("rewardType".into()),
                        code: Some("REQUIRED".into()),
                        message: Some("This field is required.".into()),
                        index: Some(idx as i32),
                    }],
                    promotion: None,
                });
            }
            rules.push(promo_rule_from(r)?);
        }
        let pid = match saleor_rustify_db::promo_writes::create_promotion(
            db, &input.name, ptype,
            input.description.clone().unwrap_or(serde_json::Value::Null),
            input.start_date.map(|d| d.with_timezone(&chrono::Utc)),
            input.end_date.map(|d| d.with_timezone(&chrono::Utc)),
            rules,
            input.external_reference.clone(),
        ).await {
            Ok(id) => id,
            Err(e) => {
                let raw = e.to_string();
                let clean = raw
                    .strip_prefix("app error: promotion error: ")
                    .or_else(|| raw.strip_prefix("app error: "))
                    .unwrap_or(&raw)
                    .to_string();
                return Ok(err(clean));
            }
        };
        record_promo_event(ctx, db, pid, "promotion_created", serde_json::json!({})).await;
        let now = chrono::Utc::now();
        let started = input.start_date.map(|d| d.with_timezone(&chrono::Utc) <= now).unwrap_or(true);
        let not_ended = input.end_date.map(|d| d.with_timezone(&chrono::Utc) > now).unwrap_or(true);
        if started && not_ended {
            record_promo_event(ctx, db, pid, "promotion_started", serde_json::json!({})).await;
        }
        {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            if let Ok(rids) = saleor_rustify_db::entities::discount_promotionrule::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::discount_promotionrule::Column::Id)
                .filter(saleor_rustify_db::entities::discount_promotionrule::Column::PromotionId.eq(pid))
                .into_tuple::<uuid::Uuid>()
                .all(db)
                .await
            {
                for rid in rids {
                    record_promo_event(
                        ctx,
                        db,
                        pid,
                        "rule_created",
                        serde_json::json!({"rule_id": crate::common::gid("PromotionRule", rid)}),
                    ).await;
                }
            }
        }
        Ok(gen::PromotionCreate {
            errors: vec![],
            promotion: assemble_promotion(db, pid).await.map_err(Error::new)?,
        })
    }

    /// Update a promotion header (Django `promotionUpdate`).
    async fn promotion_update(&self, ctx: &Context<'_>, id: ID, input: gen::PromotionUpdateInput) -> Result<gen::PromotionUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::PromotionUpdate {
            errors: vec![gen::PromotionUpdateError { field: crate::common::infer_error_field(&m), code: Some(crate::common::infer_error_code(&m).to_string()), message: Some(m) }],
            promotion: None,
        };
        let pid = crate::common::parse_uuid_gid(&id.0).ok_or_else(|| Error::new("bad promotion id"))?;
        if let Err(e) = saleor_rustify_db::promo_writes::update_promotion(
            db, pid,
            input.name.clone(),
            input.description.clone(),
            input.start_date.map(|d| d.with_timezone(&chrono::Utc)),
            input.end_date.map(|d| Some(d.with_timezone(&chrono::Utc))),
            input.external_reference.map(Some),
        ).await {
            // end_date None = unchanged (clearing needs explicit null; the
            // dashboard sends new ranges, never clears — documented).
            return Ok(err(e.to_string()));
        }
        record_promo_event(ctx, db, pid, "promotion_updated", serde_json::json!({})).await;
        Ok(gen::PromotionUpdate {
            errors: vec![],
            promotion: assemble_promotion(db, pid).await.map_err(Error::new)?,
        })
    }

    /// Delete a promotion with rules (Django `promotionDelete`).
    async fn promotion_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::PromotionDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let pid = crate::common::parse_uuid_gid(&id.0).ok_or_else(|| Error::new("bad promotion id"))?;
        let deleted_promo = assemble_promotion(db, pid).await.ok().flatten();
        match saleor_rustify_db::promo_writes::delete_promotion(db, pid).await {
            Ok(()) => Ok(gen::PromotionDelete { errors: vec![], promotion: deleted_promo }),
            Err(e) => {
                let m = e.to_string();
                Ok(gen::PromotionDelete {
                    errors: vec![gen::PromotionDeleteError { field: crate::common::infer_error_field(&m), code: Some(crate::common::infer_error_code(&m).to_string()), message: Some(m) }],
                    promotion: None,
                })
            }
        }
    }

    /// Bulk promotion delete (survivors commit).
    async fn promotion_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<GqlPromotionBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let uuids: Vec<uuid::Uuid> = ids.iter().filter_map(|i| crate::common::parse_uuid_gid(&i.0)).collect();
        match saleor_rustify_db::promo_writes::bulk_delete_promotions(db, &uuids).await {
            Ok(n) => Ok(GqlPromotionBulkDelete { count: Some(n), errors: vec![] }),
            Err(e) => Ok(GqlPromotionBulkDelete {
                count: Some(0),
                errors: vec![discount_err(None, e.to_string())],
            }),
        }
    }

    /// Create a rule on a promotion (Django `promotionRuleCreate`).
    async fn promotion_rule_create(&self, ctx: &Context<'_>, input: gen::PromotionRuleCreateInput) -> Result<gen::PromotionRuleCreate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| {
            let (field, code) = promo_err_field_code(&m);
            gen::PromotionRuleCreate {
                errors: vec![gen::PromotionRuleCreateError { field, code: Some(code), message: Some(m) }],
                promotion_rule: None,
            }
        };
        let pid = crate::common::parse_uuid_gid(&input.promotion.0).ok_or_else(|| Error::new("bad promotion id"))?;
        if let Some(ref gifts) = input.gifts {
            if let Err(msg) = validate_gift_variant_gids(gifts) {
                return Ok(gen::PromotionRuleCreate {
                    errors: vec![gen::PromotionRuleCreateError {
                        field: Some("gifts".into()),
                        code: Some("INVALID_GIFT_TYPE".into()),
                        message: Some(msg),
                    }],
                    promotion_rule: None,
                });
            }
        }
        {
            use sea_orm::{EntityTrait, QuerySelect};
            let promo_type: Option<String> = saleor_rustify_db::entities::discount_promotion::Entity::find_by_id(pid)
                .select_only()
                .column(saleor_rustify_db::entities::discount_promotion::Column::Type)
                .into_tuple::<String>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if promo_type.as_deref() == Some("order") && input.reward_type.is_none() {
                return Ok(gen::PromotionRuleCreate {
                    errors: vec![gen::PromotionRuleCreateError {
                        field: Some("rewardType".into()),
                        code: Some("REQUIRED".into()),
                        message: Some("This field is required.".into()),
                    }],
                    promotion_rule: None,
                });
            }
        }
        let rule = promo_rule_from(gen::PromotionRuleInput {
            name: input.name.clone(),
            description: input.description.clone(),
            catalogue_predicate: input.catalogue_predicate.clone(),
            order_predicate: input.order_predicate.clone(),
            reward_value_type: input.reward_value_type.clone(),
            reward_value: input.reward_value.clone(),
            reward_type: input.reward_type.clone(),
            channels: input.channels.clone(),
            gifts: input.gifts.clone(),
        })?;
        let rid = match saleor_rustify_db::promo_writes::create_rule(db, pid, &rule).await {
            Ok(id) => id,
            Err(e) => {
                let raw = e.to_string();
                let clean = raw
                    .strip_prefix("app error: promotion error: ")
                    .or_else(|| raw.strip_prefix("app error: "))
                    .unwrap_or(&raw)
                    .to_string();
                return Ok(err(clean));
            }
        };
        {
            use sea_orm::{ConnectionTrait, Statement};
            let _ = db.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE discount_promotion SET old_sale_id = NULL WHERE id = $1::uuid",
                [pid.to_string().into()],
            )).await;
        }
        record_promo_event(
            ctx,
            db,
            pid,
            "rule_created",
            serde_json::json!({"rule_id": crate::common::gid("PromotionRule", rid)}),
        ).await;
        Ok(gen::PromotionRuleCreate {
            errors: vec![],
            promotion_rule: promotion_rule_view(db, pid, rid).await?,
        })
    }

    /// Update a rule (Django `promotionRuleUpdate`).
    async fn promotion_rule_update(&self, ctx: &Context<'_>, id: ID, input: gen::PromotionRuleUpdateInput) -> Result<gen::PromotionRuleUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| {
            let (field, code) = promo_err_field_code(&m);
            gen::PromotionRuleUpdate {
                errors: vec![gen::PromotionRuleUpdateError { field, code: Some(code), message: Some(m), channels: vec![] }],
                promotion_rule: None,
            }
        };
        let rid = crate::common::parse_uuid_gid(&id.0).ok_or_else(|| Error::new("bad rule id"))?;
        if let Some(ref gifts) = input.add_gifts {
            if let Err(msg) = validate_gift_variant_gids(gifts) {
                return Ok(gen::PromotionRuleUpdate {
                    errors: vec![gen::PromotionRuleUpdateError {
                        field: Some("gifts".into()),
                        code: Some("INVALID_GIFT_TYPE".into()),
                        message: Some(msg),
                        channels: vec![],
                    }],
                    promotion_rule: None,
                });
            }
        }
        let upd = saleor_rustify_db::promo_writes::UpdateRule {
            name: input.name.clone(),
            description: input.description.clone(),
            catalogue_predicate: input.catalogue_predicate.as_ref().map(catalogue_predicate_json),
            order_predicate: input.order_predicate.as_ref().map(order_predicate_json),
            reward_value_type: input.reward_value_type.clone().map(|v| Some(reward_value_type_str(&v))),
            reward_value: input.reward_value.clone().map(|v| Some(v.0.parse::<rust_decimal::Decimal>().unwrap_or(rust_decimal::Decimal::ZERO))),
            reward_type: input.reward_type.clone().map(|v| Some(reward_type_str(&v))),
            add_channels: input.add_channels.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect(),
            remove_channels: input.remove_channels.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect(),
            add_gifts: input.add_gifts.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect(),
            remove_gifts: input.remove_gifts.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect(),
        };
        if let Err(e) = saleor_rustify_db::promo_writes::update_rule(db, rid, &upd).await {
            let raw = e.to_string();
            let clean = raw
                .strip_prefix("app error: promotion error: ")
                .or_else(|| raw.strip_prefix("app error: "))
                .unwrap_or(&raw)
                .to_string();
            return Ok(err(clean));
        }
        let pid = rule_promotion(db, rid).await?;
        {
            use sea_orm::{ConnectionTrait, Statement};
            let _ = db.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE discount_promotion SET old_sale_id = NULL WHERE id = $1::uuid",
                [pid.to_string().into()],
            )).await;
        }
        record_promo_event(
            ctx,
            db,
            pid,
            "rule_updated",
            serde_json::json!({"rule_id": crate::common::gid("PromotionRule", rid)}),
        ).await;
        Ok(gen::PromotionRuleUpdate {
            errors: vec![],
            promotion_rule: promotion_rule_view(db, pid, rid).await?,
        })
    }

    /// Delete a rule (Django `promotionRuleDelete`).
    async fn promotion_rule_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::PromotionRuleDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let rid = crate::common::parse_uuid_gid(&id.0).ok_or_else(|| Error::new("bad rule id"))?;
        let pid_opt = rule_promotion(db, rid).await.ok();
        match saleor_rustify_db::promo_writes::delete_rule(db, rid).await {
            Ok(()) => {
                if let Some(pid) = pid_opt {
                    {
                        use sea_orm::{ConnectionTrait, Statement};
                        let _ = db.execute(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "UPDATE discount_promotion SET old_sale_id = NULL WHERE id = $1::uuid",
                            [pid.to_string().into()],
                        )).await;
                    }
                    record_promo_event(
                        ctx,
                        db,
                        pid,
                        "rule_deleted",
                        serde_json::json!({"rule_id": crate::common::gid("PromotionRule", rid)}),
                    ).await;
                }
                Ok(gen::PromotionRuleDelete {
                    errors: vec![],
                    promotion_rule: None,
                })
            }
            Err(e) => {
                let m = e.to_string();
                let (field, code) = promo_err_field_code(&m);
                Ok(gen::PromotionRuleDelete {
                    errors: vec![gen::PromotionRuleDeleteError { field, code: Some(code), message: Some(m) }],
                    promotion_rule: None,
                })
            }
        }
    }

    /// Create a voucher (Django `voucherCreate`): header, codes, catalogue,
    /// channel listings in one transaction.
    async fn voucher_create(&self, ctx: &Context<'_>, input: gen::VoucherInput) -> Result<gen::VoucherCreate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::VoucherCreate {
            errors: vec![discount_err(None, m)],
            voucher: None,
        };
        let nv = match voucher_from(input).await {
            Ok(v) => v,
            Err(e) => return Ok(err(e)),
        };
        // Listings need a currency: first channel's, else USD.
        let currency = listing_currency(db, &nv.listings).await;
        let vid = match saleor_rustify_db::promo_writes::create_voucher(db, &nv, &currency).await {
            Ok(id) => id,
            Err(e) => return Ok(err(e.to_string())),
        };
        Ok(gen::VoucherCreate {
            errors: vec![],
            voucher: Some(assemble_voucher(db, vid).await?),
        })
    }

    /// Update a voucher (Django `voucherUpdate`).
    async fn voucher_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        input: gen::VoucherInput,
    ) -> Result<gen::VoucherUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::VoucherUpdate {
            errors: vec![discount_err(None, m)],
            voucher: None,
        };
        let vid = if let Some(i) = id {
            saleor_rustify_db::catalog::parse_gid(&i.0).unwrap_or(-1)
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::discount_voucher::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::discount_voucher::Column::Id)
                .filter(saleor_rustify_db::entities::discount_voucher::Column::ExternalReference.eq(ext))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .unwrap_or(-1)
        } else {
            return Ok(err("id or externalReference is required".into()));
        };
        let upd = saleor_rustify_db::promo_writes::UpdateVoucher {
            name: Some(input.name.clone()),
            discount_value_type: input.discount_value_type.clone().map(|v| discount_value_type_str(&v)),
            usage_limit: Some(input.usage_limit),
            start: input.start_date.map(|d| d.with_timezone(&chrono::Utc)),
            end: input.end_date.map(|d| Some(d.with_timezone(&chrono::Utc))),
            min_items: Some(input.min_checkout_items_quantity),
            countries: input.countries.clone(),
            apply_once_per_order: input.apply_once_per_order,
            apply_once_per_customer: input.apply_once_per_customer,
            only_for_staff: input.only_for_staff,
            single_use: input.single_use,
            external_reference: input.external_reference.clone().map(Some),
            add_codes: {
                let mut c = input.add_codes.clone().unwrap_or_default();
                if let Some(s) = input.code.clone() {
                    c.push(s);
                }
                c
            },
        };
        // update end=None means "unchanged" here (dashboard always sends full
        // ranges; explicit clearing is a documented gap).
        let mut upd = upd;
        if input.end_date.is_none() {
            upd.end = None;
        }
        if let Err(e) = saleor_rustify_db::promo_writes::update_voucher(db, vid, &upd, "USD").await {
            return Ok(err(e.to_string()));
        }
        Ok(gen::VoucherUpdate {
            errors: vec![],
            voucher: Some(assemble_voucher(db, vid).await?),
        })
    }

    /// Delete a voucher with all links (Django `voucherDelete`).
    async fn voucher_delete(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<gen::VoucherDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let vid = if let Some(i) = id {
            saleor_rustify_db::catalog::parse_gid(&i.0).unwrap_or(-1)
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            saleor_rustify_db::entities::discount_voucher::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::discount_voucher::Column::Id)
                .filter(saleor_rustify_db::entities::discount_voucher::Column::ExternalReference.eq(ext))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .unwrap_or(-1)
        } else {
            return Ok(gen::VoucherDelete { voucher: None, errors: vec![discount_err(None, "id or externalReference is required".into())] });
        };
        let voucher = assemble_voucher(db, vid).await.ok();
        match saleor_rustify_db::promo_writes::delete_voucher(db, vid).await {
            Ok(()) => Ok(gen::VoucherDelete { voucher, errors: vec![] }),
            Err(e) => Ok(gen::VoucherDelete { voucher: None, errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Bulk voucher delete (survivors commit).
    async fn voucher_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::VoucherBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let vids: Vec<i32> = ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
        let mut errors = vec![];
        let mut n = 0;
        for vid in vids {
            match saleor_rustify_db::promo_writes::delete_voucher(db, vid).await {
                Ok(()) => n += 1,
                Err(e) => errors.push(discount_err(None, e.to_string())),
            }
        }
        Ok(gen::VoucherBulkDelete { count: Some(n), errors })
    }

    /// Add catalogue rows (Django `voucherCataloguesAdd`).
    async fn voucher_catalogues_add(&self, ctx: &Context<'_>, id: ID, input: gen::CatalogueInput) -> Result<gen::VoucherAddCatalogues> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let vid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let (p, v, c, co) = catalogue_ids(&input);
        if !p.is_empty() {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            let mut no_variant_ids = vec![];
            for pid in &p {
                let has_var = saleor_rustify_db::entities::product_productvariant::Entity::find()
                    .filter(saleor_rustify_db::entities::product_productvariant::Column::ProductId.eq(*pid))
                    .one(db)
                    .await
                    .ok()
                    .flatten()
                    .is_some();
                if !has_var {
                    no_variant_ids.push(ID(crate::common::gid("Product", *pid)));
                }
            }
            if !no_variant_ids.is_empty() {
                return Ok(gen::VoucherAddCatalogues {
                    voucher: None,
                    errors: vec![gen::DiscountError {
                        field: Some("products".into()),
                        message: Some("Cannot manage products without variants.".into()),
                        code: Some("CANNOT_MANAGE_PRODUCT_WITHOUT_VARIANT".into()),
                        channels: vec![],
                        voucher_codes: vec![],
                    }],
                });
            }
        }
        match saleor_rustify_db::promo_writes::voucher_catalogues(db, vid, true, &p, &v, &c, &co).await {
            Ok(()) => Ok(gen::VoucherAddCatalogues { voucher: Some(assemble_voucher(db, vid).await?), errors: vec![] }),
            Err(e) => Ok(gen::VoucherAddCatalogues { voucher: None, errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Remove catalogue rows (Django `voucherCataloguesRemove`).
    async fn voucher_catalogues_remove(&self, ctx: &Context<'_>, id: ID, input: gen::CatalogueInput) -> Result<gen::VoucherRemoveCatalogues> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let vid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let (p, v, c, co) = catalogue_ids(&input);
        match saleor_rustify_db::promo_writes::voucher_catalogues(db, vid, false, &p, &v, &c, &co).await {
            Ok(()) => Ok(gen::VoucherRemoveCatalogues { voucher: Some(assemble_voucher(db, vid).await?), errors: vec![] }),
            Err(e) => Ok(gen::VoucherRemoveCatalogues { voucher: None, errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Channel listings add/remove (Django `voucherChannelListingUpdate`).
    async fn voucher_channel_listing_update(&self, ctx: &Context<'_>, id: ID, input: gen::VoucherChannelListingInput) -> Result<gen::VoucherChannelListingUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(vid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::VoucherChannelListingUpdate {
                voucher: None,
                errors: vec![discount_err(Some("id".into()), format!("Invalid Voucher ID: {}.", id.0))],
            });
        };
        let mut add = vec![];
        let mut add_ids = std::collections::BTreeSet::new();
        let mut dup_add = vec![];
        for l in input.add_channels.clone().unwrap_or_default() {
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) else {
                return Ok(gen::VoucherChannelListingUpdate {
                    voucher: None,
                    errors: vec![gen::DiscountError {
                        field: Some("addChannels".into()),
                        message: Some(format!("Invalid Channel ID: {}.", l.channel_id.0)),
                        code: Some("INVALID".into()),
                        channels: vec![l.channel_id.clone()],
                        voucher_codes: vec![],
                    }],
                });
            };
            if !add_ids.insert(ch) {
                dup_add.push(l.channel_id.clone());
            }
            let Some(ref raw_dv) = l.discount_value else {
                return Ok(gen::VoucherChannelListingUpdate {
                    voucher: None,
                    errors: vec![gen::DiscountError {
                        field: Some("discountValue".into()),
                        message: Some("This field is required.".into()),
                        code: Some("REQUIRED".into()),
                        channels: vec![l.channel_id.clone()],
                        voucher_codes: vec![],
                    }],
                });
            };
            let Ok(dv) = raw_dv.0.parse::<rust_decimal::Decimal>() else {
                return Ok(gen::VoucherChannelListingUpdate {
                    voucher: None,
                    errors: vec![gen::DiscountError {
                        field: Some("discountValue".into()),
                        message: Some("Invalid discount value.".into()),
                        code: Some("INVALID".into()),
                        channels: vec![l.channel_id.clone()],
                        voucher_codes: vec![],
                    }],
                });
            };
            if dv <= rust_decimal::Decimal::ZERO {
                return Ok(gen::VoucherChannelListingUpdate {
                    voucher: None,
                    errors: vec![gen::DiscountError {
                        field: Some("discountValue".into()),
                        message: Some("Discount value must be greater than 0.".into()),
                        code: Some("INVALID".into()),
                        channels: vec![l.channel_id.clone()],
                        voucher_codes: vec![],
                    }],
                });
            }
            let min_spent = match l.min_amount_spent.as_ref() {
                Some(raw) => match raw.0.parse::<rust_decimal::Decimal>() {
                    Ok(v) if v >= rust_decimal::Decimal::ZERO => Some(v),
                    _ => return Ok(gen::VoucherChannelListingUpdate {
                        voucher: None,
                        errors: vec![gen::DiscountError {
                            field: Some("minAmountSpent".into()),
                            message: Some("Minimum amount spent cannot be negative.".into()),
                            code: Some("INVALID".into()),
                            channels: vec![l.channel_id.clone()],
                            voucher_codes: vec![],
                        }],
                    }),
                },
                None => None,
            };
            add.push(saleor_rustify_db::promo_writes::ChannelListingInput {
                channel_id: ch,
                discount_value: dv,
                min_spent,
            });
        }
        if !dup_add.is_empty() {
            return Ok(gen::VoucherChannelListingUpdate {
                voucher: None,
                errors: vec![gen::DiscountError {
                    field: Some("addChannels".into()),
                    message: Some("The same object cannot be in addChannels twice.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: dup_add,
                    voucher_codes: vec![],
                }],
            });
        }
        let mut remove = vec![];
        let mut rem_ids = std::collections::BTreeSet::new();
        let mut dup_rem = vec![];
        let mut overlap = vec![];
        for c in input.remove_channels.clone().unwrap_or_default() {
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&c.0) else {
                return Ok(gen::VoucherChannelListingUpdate {
                    voucher: None,
                    errors: vec![gen::DiscountError {
                        field: Some("removeChannels".into()),
                        message: Some(format!("Invalid Channel ID: {}.", c.0)),
                        code: Some("INVALID".into()),
                        channels: vec![c.clone()],
                        voucher_codes: vec![],
                    }],
                });
            };
            if !rem_ids.insert(ch) {
                dup_rem.push(c.clone());
            }
            if add_ids.contains(&ch) {
                overlap.push(c.clone());
            }
            remove.push(ch);
        }
        if !dup_rem.is_empty() {
            return Ok(gen::VoucherChannelListingUpdate {
                voucher: None,
                errors: vec![gen::DiscountError {
                    field: Some("removeChannels".into()),
                    message: Some("The same object cannot be in removeChannels twice.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: dup_rem,
                    voucher_codes: vec![],
                }],
            });
        }
        if !overlap.is_empty() {
            return Ok(gen::VoucherChannelListingUpdate {
                voucher: None,
                errors: vec![gen::DiscountError {
                    field: Some("input".into()),
                    message: Some("The same object cannot be in both lists.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: overlap,
                    voucher_codes: vec![],
                }],
            });
        }
        let currency = listing_currency(db, &add).await;
        match saleor_rustify_db::promo_writes::voucher_channel_listings(db, vid, &add, &remove, &currency).await {
            Ok(()) => Ok(gen::VoucherChannelListingUpdate { voucher: Some(assemble_voucher(db, vid).await?), errors: vec![] }),
            Err(e) => Ok(gen::VoucherChannelListingUpdate { voucher: None, errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Bulk code delete by code-row ids.
    async fn voucher_code_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::VoucherCodeBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut uuids = Vec::with_capacity(ids.len());
        let mut bad_errors = vec![];
        for i in &ids {
            match crate::common::parse_uuid_gid(&i.0) {
                Some(u) => uuids.push(u),
                None => bad_errors.push(gen::VoucherCodeBulkDeleteError {
                    path: Some("ids".into()),
                    message: Some("Invalid VoucherCode ID.".into()),
                    code: Some("GRAPHQL_ERROR".into()),
                    voucher_codes: None,
                }),
            }
        }
        if !bad_errors.is_empty() {
            return Ok(gen::VoucherCodeBulkDelete { count: Some(0), errors: bad_errors });
        }
        match saleor_rustify_db::promo_writes::delete_voucher_codes(db, &uuids).await {
            Ok(n) => Ok(gen::VoucherCodeBulkDelete { count: Some(n), errors: vec![] }),
            Err(e) => {
                let m = e.to_string();
                Ok(gen::VoucherCodeBulkDelete {
                    count: Some(0),
                    errors: vec![gen::VoucherCodeBulkDeleteError {
                        path: Some("ids".into()),
                        code: Some(crate::common::infer_error_code(&m).to_string()),
                        message: Some(m),
                        voucher_codes: None,
                    }],
                })
            }
        }
    }

    /// Create a shipping zone (Django `shippingZoneCreate`).
    async fn shipping_zone_create(&self, ctx: &Context<'_>, input: gen::ShippingZoneCreateInput) -> Result<gen::ShippingZoneCreate> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::ShippingZoneCreate { errors: vec![ship_err(None, m)], shipping_zone: None };
        let name = input.name.clone().unwrap_or_default();
        let default = input.default.unwrap_or(false);
        let warehouse_ids: Vec<uuid::Uuid> = input.add_warehouses.clone().unwrap_or_default().iter().filter_map(|w| crate::common::parse_uuid_gid(&w.0)).collect();
        let channel_ids: Vec<i32> = input.add_channels.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect();
        if !warehouse_ids.is_empty() {
            let invalid = saleor_rustify_db::ship_tax_writes::find_invalid_warehouses(db, &warehouse_ids, &channel_ids)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if !invalid.is_empty() {
                return Ok(gen::ShippingZoneCreate {
                    errors: vec![gen::ShippingError {
                        field: Some("addWarehouses".to_string()),
                        message: Some("Only warehouses that have common channel with shipping zone can be assigned.".to_string()),
                        code: Some("INVALID".to_string()),
                        channels: vec![],
                        warehouses: invalid
                            .into_iter()
                            .map(|u| ID(crate::common::gid("Warehouse", &u.to_string())))
                            .collect(),
                    }],
                    shipping_zone: None,
                });
            }
        }
        if default
            && saleor_rustify_db::ship_tax_writes::default_zone_exists(db, None)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        {
            return Ok(gen::ShippingZoneCreate {
                errors: vec![gen::ShippingError {
                    field: Some("default".to_string()),
                    message: Some("Default shipping zone already exists.".to_string()),
                    code: Some("ALREADY_EXISTS".to_string()),
                    channels: vec![],
                    warehouses: vec![],
                }],
                shipping_zone: None,
            });
        }
        match saleor_rustify_db::ship_tax_writes::create_zone(db, &saleor_rustify_db::ship_tax_writes::NewZone {
            name,
            description: input.description.clone().unwrap_or_default(),
            countries: input.countries.clone().unwrap_or_default(),
            default,
            warehouse_ids,
            channel_ids,
        }).await {
            Ok(zid) => Ok(gen::ShippingZoneCreate { errors: vec![], shipping_zone: assemble_zone(db, zid).await? }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Bulk method delete (Django `shippingPriceBulkDelete`, survivors commit).
    async fn shipping_price_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<GqlShippingPriceBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut n = 0;
        let mut errors = vec![];
        for i in &ids {
            let mid = saleor_rustify_db::catalog::parse_gid(&i.0).unwrap_or(-1);
            match saleor_rustify_db::ship_tax_writes::delete_method(db, mid).await {
                Ok(()) => n += 1,
                Err(e) => errors.push(ship_err(Some(i.0.clone()), e.to_string())),
            }
        }
        Ok(GqlShippingPriceBulkDelete { count: Some(n), errors })
    }

    /// Shop domain update (Django `shopDomainUpdate`).
    async fn shop_domain_update(&self, ctx: &Context<'_>, input: Option<gen::SiteDomainInput>) -> Result<GqlShopDomainUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlShopDomainUpdate {
            shop: None,
            errors: vec![gen::ShopError { field: None, message: Some(m), code: None }],
        };
        match update_site_domain(db, input.as_ref()).await {
            Ok(()) => Ok(GqlShopDomainUpdate { shop: Some(to_gen_shop(ctx).await?), errors: vec![] }),
            Err(e) => Ok(err(e)),
        }
    }

    /// Delete a shipping zone with its methods (Django `shippingZoneDelete`).
    async fn shipping_zone_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::ShippingZoneDelete> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let zid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let existing = assemble_zone(db, zid).await.ok().flatten();
        match saleor_rustify_db::ship_tax_writes::delete_zone(db, zid).await {
            Ok(()) => Ok(gen::ShippingZoneDelete { shipping_zone: existing, errors: vec![] }),
            Err(e) => Ok(gen::ShippingZoneDelete { shipping_zone: None, errors: vec![ship_err(None, e.to_string())] }),
        }
    }

    /// Bulk zone delete (survivors commit).
    async fn shipping_zone_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::ShippingZoneBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut errors = vec![];
        let mut count = 0i32;
        for i in &ids {
            let zid = saleor_rustify_db::catalog::parse_gid(&i.0).unwrap_or(-1);
            if let Err(e) = saleor_rustify_db::ship_tax_writes::delete_zone(db, zid).await {
                errors.push(ship_err(Some(i.0.clone()), e.to_string()));
            } else {
                count += 1;
            }
        }
        Ok(gen::ShippingZoneBulkDelete { count, errors })
    }

    /// Create a shipping method (Django `shippingPriceCreate`).
    async fn shipping_price_create(&self, ctx: &Context<'_>, input: gen::ShippingPriceInput) -> Result<gen::ShippingPriceCreate> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::ShippingPriceCreate { shipping_zone: None, shipping_method: None, errors: vec![ship_err(None, m)] };
        let zid = input.shipping_zone.as_ref().and_then(|z| saleor_rustify_db::catalog::parse_gid(&z.0)).unwrap_or(-1);
        let mtype = match input.r#type.as_ref() {
            Some(gen::ShippingMethodTypeEnum::PRICE) => "price",
            Some(gen::ShippingMethodTypeEnum::WEIGHT) => "weight",
            None => "price",
        };
        let inclusion = match input.inclusion_type.as_ref() {
            Some(gen::PostalCodeRuleInclusionTypeEnum::INCLUDE) => Some("include".to_string()),
            Some(gen::PostalCodeRuleInclusionTypeEnum::EXCLUDE) => Some("exclude".to_string()),
            None => None,
        };
        let rules: Vec<(String, Option<String>)> = input.add_postal_code_rules.clone().unwrap_or_default().into_iter().map(|r| (r.start.clone(), r.end.clone())).collect();
        match saleor_rustify_db::ship_tax_writes::create_method(db, &saleor_rustify_db::ship_tax_writes::NewMethod {
            zone_id: zid,
            name: input.name.clone().unwrap_or_default(),
            description: input.description.as_ref().map(|d| d.0.clone()),
            method_type: mtype.to_string(),
            min_weight: input.minimum_order_weight.as_ref().and_then(|w| parse_weight(&w.0)),
            max_weight: input.maximum_order_weight.as_ref().and_then(|w| parse_weight(&w.0)),
            min_days: input.minimum_delivery_days,
            max_days: input.maximum_delivery_days,
            tax_class_id: input.tax_class.as_ref().and_then(|t| saleor_rustify_db::catalog::parse_gid(&t.0)),
            postal_rules: rules,
            inclusion,
        }).await {
            Ok(mid) => {
                let zone = zone_of_method(db, mid).await?;
                Ok(gen::ShippingPriceCreate {
                    shipping_zone: assemble_zone(db, zone).await?,
                    shipping_method: Some(assemble_method(db, mid).await?),
                    errors: vec![],
                })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Update a shipping method (Django `shippingPriceUpdate`).
    async fn shipping_price_update(&self, ctx: &Context<'_>, id: ID, input: gen::ShippingPriceInput) -> Result<gen::ShippingPriceUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let rules: Vec<(String, Option<String>)> = input.add_postal_code_rules.clone().unwrap_or_default().into_iter().map(|r| (r.start.clone(), r.end.clone())).collect();
        let del_rules: Vec<i32> = input.delete_postal_code_rules.clone().unwrap_or_default().iter().filter_map(|r| saleor_rustify_db::catalog::parse_gid(&r.0)).collect();
        let patch = saleor_rustify_db::ship_tax_writes::MethodPatch {
            name: input.name.clone(),
            description: input.description.as_ref().map(|d| Some(d.0.clone())),
            method_type: input.r#type.as_ref().map(|t| match t {
                gen::ShippingMethodTypeEnum::PRICE => "price".to_string(),
                gen::ShippingMethodTypeEnum::WEIGHT => "weight".to_string(),
            }),
            min_weight: input.minimum_order_weight.as_ref().map(|w| parse_weight(&w.0)),
            max_weight: input.maximum_order_weight.as_ref().map(|w| parse_weight(&w.0)),
            min_days: input.minimum_delivery_days.map(Some),
            max_days: input.maximum_delivery_days.map(Some),
            tax_class_id: input.tax_class.as_ref().map(|t| saleor_rustify_db::catalog::parse_gid(&t.0)),
            add_postal_rules: rules,
            delete_postal_rules: del_rules,
            inclusion: input.inclusion_type.as_ref().map(|t| match t {
                gen::PostalCodeRuleInclusionTypeEnum::INCLUDE => "include".to_string(),
                gen::PostalCodeRuleInclusionTypeEnum::EXCLUDE => "exclude".to_string(),
            }),
        };
        match saleor_rustify_db::ship_tax_writes::update_method(db, mid, &patch).await {
            Ok(()) => {
                let zone_id = zone_of_method(db, mid).await.unwrap_or(-1);
                let sz = if zone_id > 0 { assemble_zone(db, zone_id).await.ok().flatten() } else { None };
                Ok(gen::ShippingPriceUpdate { shipping_zone: sz, shipping_method: Some(assemble_method(db, mid).await?), errors: vec![] })
            }
            Err(e) => Ok(gen::ShippingPriceUpdate { shipping_zone: None, shipping_method: None, errors: vec![ship_err(None, e.to_string())] }),
        }
    }

    /// Delete a shipping method (Django `shippingPriceDelete`).
    async fn shipping_price_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::ShippingPriceDelete> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let zone = zone_of_method(db, mid).await.unwrap_or(-1);
        let existing_m = assemble_method(db, mid).await.ok();
        match saleor_rustify_db::ship_tax_writes::delete_method(db, mid).await {
            Ok(()) => Ok(gen::ShippingPriceDelete {
                shipping_zone: if zone > 0 { assemble_zone(db, zone).await? } else { None },
                shipping_method: existing_m,
                errors: vec![],
            }),
            Err(e) => Ok(gen::ShippingPriceDelete { shipping_zone: None, shipping_method: None, errors: vec![ship_err(None, e.to_string())] }),
        }
    }

    /// Exclude products from a method (Django `shippingPriceExcludeProducts`).
    async fn shipping_price_exclude_products(&self, ctx: &Context<'_>, id: ID, input: gen::ShippingPriceExcludeProductsInput) -> Result<gen::ShippingPriceExcludeProducts> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let pids: Vec<i32> = input.products.iter().filter_map(|p| saleor_rustify_db::catalog::parse_gid(&p.0)).collect();
        match saleor_rustify_db::ship_tax_writes::exclude_products(db, mid, &pids).await {
            Ok(()) => Ok(gen::ShippingPriceExcludeProducts { shipping_method: assemble_method(db, mid).await.ok(), errors: vec![] }),
            Err(e) => Ok(gen::ShippingPriceExcludeProducts { shipping_method: None, errors: vec![ship_err(None, e.to_string())] }),
        }
    }

    /// Remove products from exclusion (Django `shippingPriceRemoveProductFromExclude`).
    async fn shipping_price_remove_product_from_exclude(&self, ctx: &Context<'_>, id: ID, products: Vec<ID>) -> Result<gen::ShippingPriceRemoveProductFromExclude> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let pids: Vec<i32> = products.iter().filter_map(|p| saleor_rustify_db::catalog::parse_gid(&p.0)).collect();
        match saleor_rustify_db::ship_tax_writes::include_products(db, mid, &pids).await {
            Ok(()) => Ok(gen::ShippingPriceRemoveProductFromExclude { shipping_method: assemble_method(db, mid).await.ok(), errors: vec![] }),
            Err(e) => Ok(gen::ShippingPriceRemoveProductFromExclude { shipping_method: None, errors: vec![ship_err(None, e.to_string())] }),
        }
    }

    /// Method channel listings (Django `shippingMethodChannelListingUpdate`).
    async fn shipping_method_channel_listing_update(&self, ctx: &Context<'_>, id: ID, input: gen::ShippingMethodChannelListingInput) -> Result<gen::ShippingMethodChannelListingUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_shipping").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let ship_err_full = |field: &str, message: &str, code: &str, channels: Vec<ID>| -> gen::ShippingError {
            gen::ShippingError {
                field: Some(field.to_string()),
                message: Some(message.to_string()),
                code: Some(code.to_string()),
                channels,
                warehouses: vec![],
            }
        };
        let add_inputs = input.add_channels.clone().unwrap_or_default();
        // zone check: all channels must belong to this method's shipping zone
        {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            let zone_id: Option<i32> = saleor_rustify_db::entities::shipping_shippingmethod::Entity::find_by_id(mid)
                .select_only()
                .column(saleor_rustify_db::entities::shipping_shippingmethod::Column::ShippingZoneId)
                .into_tuple::<i32>()
                .one(db).await.ok().flatten();
            if let Some(zid) = zone_id {
                for l in &add_inputs {
                    let Some(ch) = saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) else { continue };
                    let exists = saleor_rustify_db::entities::shipping_shippingzone_channels::Entity::find()
                        .select_only()
                        .column(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId)
                        .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ShippingzoneId.eq(zid))
                        .filter(saleor_rustify_db::entities::shipping_shippingzone_channels::Column::ChannelId.eq(ch))
                        .into_tuple::<i32>()
                        .one(db).await.ok().flatten().is_some();
                    if !exists {
                        return Ok(gen::ShippingMethodChannelListingUpdate {
                            shipping_method: None,
                            errors: vec![ship_err_full("addChannels", "Cannot add channels that are not assigned to the method's shipping zone.", "INVALID", vec![l.channel_id.clone()])],
                        });
                    }
                }
            }
        }
        let mut errors: Vec<gen::ShippingError> = vec![];
        let mut add = vec![];
        for l in add_inputs {
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) else {
                continue;
            };
            let currency: String = {
                use sea_orm::{EntityTrait, QuerySelect};
                saleor_rustify_db::entities::channel_channel::Entity::find_by_id(ch)
                    .select_only()
                    .column(saleor_rustify_db::entities::channel_channel::Column::CurrencyCode)
                    .into_tuple::<String>()
                    .one(db).await.ok().flatten().unwrap_or_else(|| "USD".to_string())
            };
            let precision = saleor_rustify_core::discount::currency_precision(&currency);
            let max_val = rust_decimal::Decimal::from(1_000_000_000i64);
            let check_amount = |name: &str, msg_field: &str, d: rust_decimal::Decimal, errs: &mut Vec<gen::ShippingError>| {
                if d.normalize().scale() > precision {
                    errs.push(ship_err_full(msg_field, &format!("Invalid price precision for currency {currency}."), "INVALID", vec![l.channel_id.clone()]));
                } else if d >= max_val {
                    errs.push(ship_err_full(msg_field, &format!("Value must be lower than 1000000000."), "INVALID", vec![l.channel_id.clone()]));
                }
                let _ = name;
            };
            let price = l.price.as_ref().and_then(|v| v.0.parse::<rust_decimal::Decimal>().ok());
            match price {
                Some(p) => check_amount("price", "price", p, &mut errors),
                None => {
                    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
                    let exists = saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Entity::find()
                        .filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::ShippingMethodId.eq(mid))
                        .filter(saleor_rustify_db::entities::shipping_shippingmethodchannellisting::Column::ChannelId.eq(ch))
                        .one(db).await.ok().flatten().is_some();
                    if !exists {
                        errors.push(ship_err_full("price", "This field is required.", "REQUIRED", vec![l.channel_id.clone()]));
                    }
                }
            }
            let mut min_price: Option<Option<rust_decimal::Decimal>> = None;
            let mut eff_min: Option<rust_decimal::Decimal> = None;
            match &l.minimum_order_price {
                async_graphql::MaybeUndefined::Undefined => {}
                async_graphql::MaybeUndefined::Null => { min_price = Some(None); }
                async_graphql::MaybeUndefined::Value(v) => {
                    let d = v.0.parse::<rust_decimal::Decimal>().ok();
                    if let Some(d) = d {
                        check_amount("minimumOrderPrice", "minimumOrderPrice", d, &mut errors);
                        eff_min = Some(d);
                    }
                    min_price = Some(d);
                }
            }
            let mut max_price: Option<Option<rust_decimal::Decimal>> = None;
            let mut eff_max: Option<rust_decimal::Decimal> = None;
            match &l.maximum_order_price {
                async_graphql::MaybeUndefined::Undefined => {}
                async_graphql::MaybeUndefined::Null => { max_price = Some(None); }
                async_graphql::MaybeUndefined::Value(v) => {
                    let d = v.0.parse::<rust_decimal::Decimal>().ok();
                    if let Some(d) = d {
                        check_amount("maximumOrderPrice", "maximumOrderPrice", d, &mut errors);
                        eff_max = Some(d);
                    }
                    max_price = Some(d);
                }
            }
            if let (Some(min_p), Some(max_p)) = (eff_min, eff_max) {
                if max_p <= min_p {
                    errors.push(ship_err_full(
                        "maximumOrderPrice",
                        "Maximum order price should be larger than the minimum order price.",
                        "MAX_LESS_THAN_MIN",
                        vec![l.channel_id.clone()],
                    ));
                }
            }
            add.push(saleor_rustify_db::ship_tax_writes::ListingPatch {
                channel_id: ch,
                price,
                min_price,
                max_price,
            });
        }
        if !errors.is_empty() {
            return Ok(gen::ShippingMethodChannelListingUpdate { shipping_method: None, errors });
        }
        let remove: Vec<i32> = input.remove_channels.clone().unwrap_or_default().iter().filter_map(|c| saleor_rustify_db::catalog::parse_gid(&c.0)).collect();
        let currency = method_currency(db, mid).await;
        match saleor_rustify_db::ship_tax_writes::update_method_listings(db, mid, &add, &remove, &currency).await {
            Ok(()) => Ok(gen::ShippingMethodChannelListingUpdate { shipping_method: Some(assemble_method(db, mid).await?), errors: vec![] }),
            Err(e) => Ok(gen::ShippingMethodChannelListingUpdate { shipping_method: None, errors: vec![ship_err(None, e.to_string())] }),
        }
    }

    /// Create a tax class (Django `taxClassCreate`).
    async fn tax_class_create(&self, ctx: &Context<'_>, input: gen::TaxClassCreateInput) -> Result<gen::TaxClassCreate> {
        let _ = crate::account::require_perm(ctx, "manage_taxes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::TaxClassCreate {
            errors: vec![gen::TaxClassCreateError { field: crate::common::infer_error_field(&m), code: Some(crate::common::infer_error_code(&m).to_string()), message: Some(m), country_codes: vec![] }],
            tax_class: None,
        };
        let mut rates = vec![];
        for r in input.create_country_rates.clone().unwrap_or_default() {
            rates.push((format!("{:?}", r.country_code), rust_decimal::Decimal::from_f64_retain(r.rate).unwrap_or(rust_decimal::Decimal::ZERO)));
        }
        match saleor_rustify_db::ship_tax_writes::create_tax_class(db, &input.name, &rates).await {
            Ok(tid) => Ok(gen::TaxClassCreate { errors: vec![], tax_class: Some(assemble_tax_class(db, tid).await?) }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Update a tax class (Django `taxClassUpdate`).
    async fn tax_class_update(&self, ctx: &Context<'_>, id: ID, input: gen::TaxClassUpdateInput) -> Result<gen::TaxClassUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_taxes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let tid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let mut update_rates = vec![];
        let mut remove: Vec<String> = input.remove_country_rates.clone().unwrap_or_default().iter().map(|c| format!("{c:?}")).collect();
        let mut update_codes = std::collections::BTreeSet::new();
        let mut remove_codes = std::collections::BTreeSet::new();
        let mut dup_codes = std::collections::BTreeSet::new();
        for cc in &remove {
            if !remove_codes.insert(cc.clone()) {
                dup_codes.insert(cc.clone());
            }
        }
        for r in input.update_country_rates.clone().unwrap_or_default() {
            let cc = format!("{:?}", r.country_code);
            if !update_codes.insert(cc.clone()) {
                dup_codes.insert(cc.clone());
            }
            if remove_codes.contains(&cc) {
                dup_codes.insert(cc.clone());
            }
            match r.rate {
                Some(rate) => {
                    if !rate.is_finite() {
                        return Ok(gen::TaxClassUpdate {
                            errors: vec![gen::TaxClassUpdateError {
                                field: Some("updateCountryRates".into()),
                                code: Some("INVALID".into()),
                                message: Some("Rate must be a finite number.".into()),
                                country_codes: vec![cc],
                            }],
                            tax_class: None,
                        });
                    }
                    let Ok(dec) = rate.to_string().parse::<rust_decimal::Decimal>() else {
                        return Ok(gen::TaxClassUpdate {
                            errors: vec![gen::TaxClassUpdateError {
                                field: Some("updateCountryRates".into()),
                                code: Some("INVALID".into()),
                                message: Some("Invalid tax rate.".into()),
                                country_codes: vec![cc],
                            }],
                            tax_class: None,
                        });
                    };
                    update_rates.push((cc, dec));
                }
                None => {
                    remove_codes.insert(cc.clone());
                    remove.push(cc);
                }
            }
        }
        if !dup_codes.is_empty() {
            return Ok(gen::TaxClassUpdate {
                errors: vec![gen::TaxClassUpdateError {
                    field: Some("removeCountryRates".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    message: Some("Duplicated country code in input.".into()),
                    country_codes: dup_codes.into_iter().collect(),
                }],
                tax_class: None,
            });
        }
        match saleor_rustify_db::ship_tax_writes::update_tax_class(db, tid, &saleor_rustify_db::ship_tax_writes::TaxClassPatch {
            name: input.name.clone(),
            update_rates,
            remove_countries: remove,
        }).await {
            Ok(()) => Ok(gen::TaxClassUpdate { errors: vec![], tax_class: Some(assemble_tax_class(db, tid).await?) }),
            Err(e) => {
                let m = e.to_string();
                Ok(gen::TaxClassUpdate {
                    errors: vec![gen::TaxClassUpdateError { field: crate::common::infer_error_field(&m), code: Some(crate::common::infer_error_code(&m).to_string()), message: Some(m), country_codes: vec![] }],
                    tax_class: None,
                })
            }
        }
    }

    /// Delete a tax class (Django `taxClassDelete`; in-use refuses).
    async fn tax_class_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::TaxClassDelete> {
        let _ = crate::account::require_perm(ctx, "manage_taxes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let tid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let existing_tc = assemble_tax_class(db, tid).await.ok();
        match saleor_rustify_db::ship_tax_writes::delete_tax_class(db, tid).await {
            Ok(()) => Ok(gen::TaxClassDelete { tax_class: existing_tc, errors: vec![] }),
            Err(e) => {
                let m = e.to_string();
                Ok(gen::TaxClassDelete {
                    tax_class: None,
                    errors: vec![gen::TaxClassDeleteError { field: crate::common::infer_error_field(&m), code: Some(crate::common::infer_error_code(&m).to_string()), message: Some(m) }],
                })
            }
        }
    }

    /// Country rates update (Django `taxCountryConfigurationUpdate`).
    async fn tax_country_configuration_update(
        &self, ctx: &Context<'_>,
        #[graphql(name = "countryCode")] country_code: gen::CountryCode,
        #[graphql(name = "updateTaxClassRates")] update_tax_class_rates: Vec<gen::TaxClassRateInput>,
    ) -> Result<gen::TaxCountryConfigurationUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_taxes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let cc = format!("{country_code:?}");
        let mut rates = vec![];
        let mut default_count = 0usize;
        let mut bad_tax_ids: Vec<ID> = vec![];
        let mut neg_tax_ids: Vec<ID> = vec![];
        let mut saw_negative = false;
        for r in update_tax_class_rates {
            let cid = match r.tax_class_id.as_ref() {
                Some(t) => match saleor_rustify_db::catalog::parse_gid(&t.0) {
                    Some(id) => Some(id),
                    None => {
                        bad_tax_ids.push(t.clone());
                        continue;
                    }
                },
                None => {
                    default_count += 1;
                    None
                }
            };
            let rate = match r.rate {
                Some(x) if x.is_finite() => match x.to_string().parse::<rust_decimal::Decimal>() {
                    Ok(d) if d < rust_decimal::Decimal::ZERO => {
                        saw_negative = true;
                        if let Some(tid) = r.tax_class_id.clone() {
                            neg_tax_ids.push(tid);
                        }
                        continue;
                    }
                    Ok(d) => Some(d),
                    Err(_) => {
                        return Ok(gen::TaxCountryConfigurationUpdate {
                            tax_country_configuration: None,
                            errors: vec![gen::TaxCountryConfigurationUpdateError {
                                field: Some("rate".into()),
                                code: Some("INVALID".into()),
                                message: Some("Invalid tax rate.".into()),
                                tax_class_ids: vec![],
                            }],
                        });
                    }
                },
                Some(_) => {
                    return Ok(gen::TaxCountryConfigurationUpdate {
                        tax_country_configuration: None,
                        errors: vec![gen::TaxCountryConfigurationUpdateError {
                            field: Some("rate".into()),
                            code: Some("INVALID".into()),
                            message: Some("Invalid tax rate.".into()),
                            tax_class_ids: vec![],
                        }],
                    });
                }
                None => None,
            };
            rates.push((cid, rate));
        }
        if saw_negative {
            return Ok(gen::TaxCountryConfigurationUpdate {
                tax_country_configuration: None,
                errors: vec![gen::TaxCountryConfigurationUpdateError {
                    field: Some("rate".into()),
                    code: Some("CANNOT_CREATE_NEGATIVE_RATE".into()),
                    message: Some("Cannot create negative tax rate.".into()),
                    tax_class_ids: neg_tax_ids,
                }],
            });
        }
        if !bad_tax_ids.is_empty() {
            return Ok(gen::TaxCountryConfigurationUpdate {
                tax_country_configuration: None,
                errors: vec![gen::TaxCountryConfigurationUpdateError {
                    field: Some("updateTaxClassRates".into()),
                    code: Some("NOT_FOUND".into()),
                    message: Some("Tax class not found.".into()),
                    tax_class_ids: bad_tax_ids,
                }],
            });
        }
        if default_count > 1 {
            return Ok(gen::TaxCountryConfigurationUpdate {
                tax_country_configuration: None,
                errors: vec![gen::TaxCountryConfigurationUpdateError {
                    field: Some("updateTaxClassRates".into()),
                    code: Some("ONLY_ONE_DEFAULT_COUNTRY_RATE_ALLOWED".into()),
                    message: Some("Only one default country rate can be created for a country.".into()),
                    tax_class_ids: vec![],
                }],
            });
        }
        match saleor_rustify_db::ship_tax_writes::update_country_rates(db, &cc, &rates).await {
            Ok(()) => {
                use sea_orm::{ConnectionTrait, Statement};
                let wanted_ids: std::collections::HashSet<i32> = rates.iter().filter_map(|(cid, _)| *cid).collect();
                let wanted_default = rates.iter().any(|(cid, _)| cid.is_none());
                let rows = db.query_all(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT r.tax_class_id, c.name AS class_name, r.rate FROM tax_taxclasscountryrate r LEFT JOIN tax_taxclass c ON c.id = r.tax_class_id WHERE r.country = $1 ORDER BY r.id",
                    [cc.clone().into()],
                )).await.map_err(|e| Error::new(e.to_string()))?;
                let mut list = vec![];
                for r in rows {
                    let tc_opt = r.try_get::<Option<i32>>("", "tax_class_id").ok().flatten();
                    let keep = match tc_opt {
                        Some(tc) => wanted_ids.contains(&tc),
                        None => wanted_default,
                    };
                    if !keep {
                        continue;
                    }
                    list.push(gen::TaxClassCountryRate {
                        country: Some(crate::common::GqlCountryDisplay { code: cc.clone(), country: crate::common::country_name(&cc) }),
                        tax_class: tc_opt.map(|tc| {
                            let mut t = crate::metadata::lit_tax_class(crate::common::gid("TaxClass", tc), vec![], vec![]);
                            t.name = r.try_get::<Option<String>>("", "class_name").ok().flatten();
                            Box::new(t)
                        }),
                        rate: r.try_get::<rust_decimal::Decimal>("", "rate").ok().and_then(|d| d.to_string().parse::<f64>().ok()),
                    });
                }
                Ok(gen::TaxCountryConfigurationUpdate {
                    tax_country_configuration: Some(gen::TaxCountryConfiguration {
                        country: Some(crate::common::GqlCountryDisplay { code: cc.clone(), country: crate::common::country_name(&cc) }),
                        tax_class_country_rates: list,
                    }),
                    errors: vec![],
                })
            }
            Err(e) => {
                let m = e.to_string();
                Ok(gen::TaxCountryConfigurationUpdate {
                    tax_country_configuration: None,
                    errors: vec![gen::TaxCountryConfigurationUpdateError { field: crate::common::infer_error_field(&m), code: Some(crate::common::infer_error_code(&m).to_string()), message: Some(m), tax_class_ids: vec![] }],
                })
            }
        }
    }

    /// Delete a country's rate configuration (Django `taxCountryConfigurationDelete`).
    async fn tax_country_configuration_delete(
        &self, ctx: &Context<'_>,
        #[graphql(name = "countryCode")] country_code: gen::CountryCode,
    ) -> Result<gen::TaxCountryConfigurationDelete> {
        let _ = crate::account::require_perm(ctx, "manage_taxes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let cc = format!("{country_code:?}");
        match saleor_rustify_db::ship_tax_writes::delete_country_rates(db, &cc).await {
            Ok(()) => Ok(gen::TaxCountryConfigurationDelete {
                tax_country_configuration: Some(gen::TaxCountryConfiguration {
                    country: Some(crate::common::GqlCountryDisplay { code: cc.clone(), country: crate::common::country_name(&cc) }),
                    tax_class_country_rates: vec![],
                }),
                errors: vec![],
            }),
            Err(e) => {
                let m = e.to_string();
                Ok(gen::TaxCountryConfigurationDelete {
                    tax_country_configuration: None,
                    errors: vec![gen::TaxCountryConfigurationDeleteError {
                        field: crate::common::infer_error_field(&m),
                        code: Some(crate::common::infer_error_code(&m).to_string()),
                        message: Some(m),
                    }],
                })
            }
        }
    }

    /// Create a warehouse (Django `createWarehouse`).
    async fn create_warehouse(&self, ctx: &Context<'_>, input: gen::WarehouseCreateInput) -> Result<gen::WarehouseCreate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::WarehouseCreate { errors: vec![wh_err(None, m)], warehouse: None };
        let name = input.name.trim().to_string();
        if name.is_empty() {
            return Ok(gen::WarehouseCreate {
                errors: vec![wh_err(Some("name".into()), "This field cannot be blank.".into())],
                warehouse: None,
            });
        }
        let slug = match input.slug.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            Some(s) => crate::common::slugify(s),
            None => crate::common::slugify(&name),
        };
        if slug.is_empty() {
            return Ok(gen::WarehouseCreate {
                errors: vec![wh_err(Some("slug".into()), "Slug value cannot be blank.".into())],
                warehouse: None,
            });
        }
        if let Some(ref ext) = input.external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            let dup = saleor_rustify_db::entities::warehouse_warehouse::Entity::find()
                .filter(saleor_rustify_db::entities::warehouse_warehouse::Column::ExternalReference.eq(ext))
                .one(db).await.map_err(|e| Error::new(e.to_string()))?
                .is_some();
            if dup {
                return Ok(gen::WarehouseCreate {
                    errors: vec![wh_err(Some("externalReference".into()), "Warehouse with this External reference already exists.".into())],
                    warehouse: None,
                });
            }
        }
        let mut zids = vec![];
        if let Some(zones) = input.shipping_zones.as_ref() {
            use sea_orm::EntityTrait;
            for z in zones {
                let Some(zid) = saleor_rustify_db::catalog::parse_gid(&z.0) else {
                    return Ok(gen::WarehouseCreate {
                        errors: vec![wh_err(Some("shippingZones".into()), format!("Invalid shipping zone ID: {}.", z.0))],
                        warehouse: None,
                    });
                };
                if saleor_rustify_db::entities::shipping_shippingzone::Entity::find_by_id(zid)
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?.is_none()
                {
                    return Ok(gen::WarehouseCreate {
                        errors: vec![wh_err(Some("shippingZones".into()), format!("Shipping zone {} not found.", z.0))],
                        warehouse: None,
                    });
                }
                zids.push(zid);
            }
        }
        let a = &input.address;
        let wh = match saleor_rustify_db::warehouses::create_warehouse(db, saleor_rustify_db::warehouses::NewWarehouse {
            name,
            slug,
            email: input.email.clone().unwrap_or_default(),
            street: a.street_address1.clone().unwrap_or_default(),
            city: a.city.clone().unwrap_or_default(),
            postal_code: a.postal_code.clone().unwrap_or_default(),
            country: a.country.as_ref().map(|c| format!("{c:?}")).unwrap_or_default(),
            is_private: false,
            cc_option: "disabled".to_string(),
        }).await {
            Ok(w) => w,
            Err(e) => return Ok(err(e.to_string())),
        };
        // Persist external_reference + full address fields + shipping zones.
        {
            use sea_orm::{ActiveModelTrait, EntityTrait, Set};
            if let Some(ref ext) = input.external_reference {
                let mut wam: saleor_rustify_db::entities::warehouse_warehouse::ActiveModel = wh.clone().into();
                wam.external_reference = Set(Some(ext.clone()));
                wam.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            }
            if let Some(addr) = saleor_rustify_db::entities::account_address::Entity::find_by_id(wh.address_id)
                .one(db).await.map_err(|e| Error::new(e.to_string()))?
            {
                let mut aam: saleor_rustify_db::entities::account_address::ActiveModel = addr.into();
                if let Some(v) = a.first_name.clone() { aam.first_name = Set(v); }
                if let Some(v) = a.last_name.clone() { aam.last_name = Set(v); }
                if let Some(v) = a.company_name.clone() { aam.company_name = Set(v); }
                if let Some(v) = a.street_address2.clone() { aam.street_address_2 = Set(v); }
                if let Some(v) = a.city_area.clone() { aam.city_area = Set(v); }
                if let Some(v) = a.country_area.clone() { aam.country_area = Set(v); }
                if let Some(v) = a.phone.clone() { aam.phone = Set(v); }
                aam.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            }
            if !zids.is_empty() {
                zone_links(db, wh.id, &zids, true).await.map_err(Error::new)?;
            }
        }
        Ok(gen::WarehouseCreate {
            errors: vec![],
            warehouse: warehouse_gen(db, wh.id).await.map_err(Error::new)?,
        })
    }

    /// Update a warehouse (Django `updateWarehouse`): id xor externalReference.
    async fn update_warehouse(
        &self, ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>, input: gen::WarehouseUpdateInput,
    ) -> Result<gen::WarehouseUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let clean = |s: String| s.strip_prefix("warehouse error: ").unwrap_or(&s).to_string();
        let err = |m: String| gen::WarehouseUpdate { errors: vec![wh_err(None, m)], warehouse: None };
        let wid = match resolve_warehouse_id(db, id.as_ref(), external_reference.as_deref()).await {
            Ok(w) => w,
            Err(e) => return Ok(err(clean(e))),
        };
        let new_slug: Option<String> = match &input.slug {
            async_graphql::MaybeUndefined::Undefined => None,
            async_graphql::MaybeUndefined::Null => {
                return Ok(gen::WarehouseUpdate {
                    errors: vec![wh_err(Some("slug".into()), "Slug value cannot be blank.".into())],
                    warehouse: None,
                });
            }
            async_graphql::MaybeUndefined::Value(s) => {
                if s.trim().is_empty() {
                    return Ok(gen::WarehouseUpdate {
                        errors: vec![wh_err(Some("slug".into()), "Slug value cannot be blank.".into())],
                        warehouse: None,
                    });
                }
                Some(s.clone())
            }
        };
        let new_name: Option<String> = match &input.name {
            async_graphql::MaybeUndefined::Undefined => None,
            async_graphql::MaybeUndefined::Null => {
                return Ok(gen::WarehouseUpdate {
                    errors: vec![wh_err(Some("name".into()), "This field cannot be blank.".into())],
                    warehouse: None,
                });
            }
            async_graphql::MaybeUndefined::Value(n) => {
                if n.trim().is_empty() {
                    return Ok(gen::WarehouseUpdate {
                        errors: vec![wh_err(Some("name".into()), "This field cannot be blank.".into())],
                        warehouse: None,
                    });
                }
                Some(n.trim().to_string())
            }
        };
        let cc = input.click_and_collect_option.as_ref().map(|c| match c {
            gen::WarehouseClickAndCollectOptionEnum::DISABLED => "disabled".to_string(),
            gen::WarehouseClickAndCollectOptionEnum::LOCAL => "local".to_string(),
            gen::WarehouseClickAndCollectOptionEnum::ALL => "all".to_string(),
        });
        // click & collect vs is_private consistency (Django `WarehouseMixin`).
        {
            use sea_orm::EntityTrait;
            if let Some(cur) = saleor_rustify_db::entities::warehouse_warehouse::Entity::find_by_id(wid)
                .one(db).await.map_err(|e| Error::new(e.to_string()))?
            {
                let eff_cc = cc.clone().unwrap_or(cur.click_and_collect_option.clone());
                let eff_private = input.is_private.unwrap_or(cur.is_private);
                if eff_cc == "local" && eff_private {
                    return Ok(gen::WarehouseUpdate {
                        errors: vec![wh_err(
                            Some("clickAndCollectOption".into()),
                            "Local warehouse can be toggled only for non-private warehouse stocks".into(),
                        )],
                        warehouse: None,
                    });
                }
            }
        }
        let a = input.address.as_ref();
        let w = match saleor_rustify_db::warehouses::update_warehouse_full(
            db, wid,
            new_slug.clone().map(|s| crate::common::slugify(&s)),
            input.email.clone(),
            new_name.clone(),
            a.and_then(|x| x.street_address1.clone()),
            a.and_then(|x| x.city.clone()),
            a.and_then(|x| x.postal_code.clone()),
            a.and_then(|x| x.country.as_ref().map(|c| format!("{c:?}"))),
            cc,
            input.is_private,
            input.external_reference.clone(),
            None,
        ).await {
            Ok(w) => w,
            Err(e) => return Ok(err(clean(e.to_string()))),
        };
        if let Some(addr_in) = a {
            let extra_fields = addr_in.first_name.is_some()
                || addr_in.last_name.is_some()
                || addr_in.company_name.is_some()
                || addr_in.street_address2.is_some()
                || addr_in.city_area.is_some()
                || addr_in.country_area.is_some()
                || addr_in.phone.is_some();
            if extra_fields {
                use sea_orm::{ActiveModelTrait, EntityTrait, Set};
                if let Some(addr) = saleor_rustify_db::entities::account_address::Entity::find_by_id(w.address_id)
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?
                {
                    let mut aam: saleor_rustify_db::entities::account_address::ActiveModel = addr.into();
                    if let Some(v) = addr_in.first_name.clone() { aam.first_name = Set(v); }
                    if let Some(v) = addr_in.last_name.clone() { aam.last_name = Set(v); }
                    if let Some(v) = addr_in.company_name.clone() { aam.company_name = Set(v); }
                    if let Some(v) = addr_in.street_address2.clone() { aam.street_address_2 = Set(v); }
                    if let Some(v) = addr_in.city_area.clone() { aam.city_area = Set(v); }
                    if let Some(v) = addr_in.country_area.clone() { aam.country_area = Set(v); }
                    if let Some(v) = addr_in.phone.clone() { aam.phone = Set(v); }
                    aam.update(db).await.map_err(|e| Error::new(e.to_string()))?;
                }
            }
            let meta_json = addr_in.metadata.as_ref().map(|items| {
                let mut m = serde_json::Map::new();
                for i in items {
                    m.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
                }
                serde_json::Value::Object(m)
            });
            if meta_json.is_some() || addr_in.skip_validation.is_some() {
                saleor_rustify_db::account_writes::apply_address_extras(
                    db,
                    w.address_id,
                    meta_json.as_ref(),
                    addr_in.skip_validation,
                )
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            }
        }
        Ok(gen::WarehouseUpdate {
            errors: vec![],
            warehouse: warehouse_gen(db, w.id).await.map_err(Error::new)?,
        })
    }

    /// Delete a warehouse (Django `deleteWarehouse`; stocked refuses).
    async fn delete_warehouse(&self, ctx: &Context<'_>, id: ID) -> Result<gen::WarehouseDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let wid = crate::common::parse_uuid_gid(&id.0).unwrap_or(uuid::Uuid::nil());
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect, TransactionTrait, sea_query::LockType};
        use saleor_rustify_db::entities::{
            account_address, warehouse_channelwarehouse, warehouse_stock, warehouse_warehouse,
            warehouse_warehouse_shipping_zones,
        };
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        let Some(row) = warehouse_warehouse::Entity::find_by_id(wid)
            .lock(LockType::Update)
            .one(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        else {
            return Ok(gen::WarehouseDelete {
                errors: vec![wh_err(Some("id".into()), format!("warehouse {wid} not found"))],
            });
        };
        if warehouse_stock::Entity::find()
            .select_only()
            .column(warehouse_stock::Column::Id)
            .filter(warehouse_stock::Column::WarehouseId.eq(wid))
            .lock(LockType::Update)
            .into_tuple::<i32>()
            .one(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .is_some()
        {
            return Ok(gen::WarehouseDelete {
                errors: vec![wh_err(None, "cannot delete a warehouse that holds stock".into())],
            });
        }
        warehouse_channelwarehouse::Entity::delete_many()
            .filter(warehouse_channelwarehouse::Column::WarehouseId.eq(wid))
            .exec(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        warehouse_warehouse_shipping_zones::Entity::delete_many()
            .filter(warehouse_warehouse_shipping_zones::Column::WarehouseId.eq(wid))
            .exec(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        warehouse_warehouse::Entity::delete_by_id(wid)
            .exec(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        account_address::Entity::delete_by_id(row.address_id)
            .exec(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        Ok(gen::WarehouseDelete { errors: vec![] })
    }

    /// Create a channel (Django `channelCreate`).
    async fn channel_create(&self, ctx: &Context<'_>, input: gen::ChannelCreateInput) -> Result<gen::ChannelCreate> {
        let _ = crate::account::require_perm(ctx, "manage_channels").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::ChannelCreate { errors: vec![ch_err(None, m)], channel: None };
        if let Some(o) = input.order_settings.as_ref() {
            if let Some(d) = o.delete_expired_orders_after {
                if !(1..=120).contains(&d) {
                    return Ok(gen::ChannelCreate {
                        errors: vec![ch_err(Some("deleteExpiredOrdersAfter".into()), "Delete expired orders after must be between 1 and 120.".into())],
                        channel: None,
                    });
                }
            }
            if let Some(m) = o.expire_orders_after {
                if m < 0 {
                    return Ok(gen::ChannelCreate {
                        errors: vec![ch_err(Some("expireOrdersAfter".into()), "Expire orders after cannot be negative.".into())],
                        channel: None,
                    });
                }
            }
        }
        let slug = crate::common::slugify(&input.slug);
        if slug.is_empty() {
            return Ok(gen::ChannelCreate {
                errors: vec![ch_err(Some("slug".into()), "Slug cannot be blank.".into())],
                channel: None,
            });
        }
        let strategy = match input.stock_settings.as_ref().map(|s| &s.allocation_strategy) {
            Some(gen::AllocationStrategyEnum::PRIORITIZESORTINGORDER) => "prioritize-sorting-order".to_string(),
            Some(gen::AllocationStrategyEnum::PRIORITIZEHIGHSTOCK) => "prioritize-high-stock".to_string(),
            None => "prioritize-sorting-order".to_string(),
        };
        let default_country = format!("{:?}", input.default_country);
        let view = match saleor_rustify_db::channels::create_channel(db, saleor_rustify_db::channels::NewChannel {
            name: input.name.clone(),
            slug,
            currency_code: input.currency_code.clone(),
            default_country,
            allocation_strategy: strategy,
        }).await {
            Ok(v) => v,
            Err(e) => return Ok(err(e.to_string())),
        };
        if input.is_active == Some(false) {
            if let Err(e) = saleor_rustify_db::channels::update_channel(db, &view.slug, saleor_rustify_db::channels::ChannelPatch {
                name: None, is_active: Some(false), default_country: None, allocation_strategy: None, auto_confirm: None,
            }).await {
                return Ok(err(e.to_string()));
            }
        }
        if let Some(zones) = input.add_shipping_zones.as_ref() {
            let zids: Vec<i32> = zones.iter().filter_map(|z| saleor_rustify_db::catalog::parse_gid(&z.0)).collect();
            if let Err(e) = saleor_rustify_db::channels::add_channel_zones(db, view.id, &zids).await {
                return Ok(err(e.to_string()));
            }
        }
        if let Some(whs) = input.add_warehouses.as_ref() {
            let wids: Vec<uuid::Uuid> = whs.iter().filter_map(|w| crate::common::parse_uuid_gid(&w.0)).collect();
            if let Err(e) = saleor_rustify_db::ship_tax_writes::add_channel_warehouses(db, view.id, &wids).await {
                return Ok(err(e.to_string()));
            }
        }
        if let Err(e) = apply_channel_settings(db, &view.slug, &input).await {
            return Ok(err(e));
        }
        Ok(gen::ChannelCreate {
            errors: vec![],
            channel: assemble_channel(db, view.id).await.map_err(Error::new)?,
        })
    }

    /// Update a channel (Django `channelUpdate`).
    async fn channel_update(&self, ctx: &Context<'_>, id: ID, input: gen::ChannelUpdateInput) -> Result<gen::ChannelUpdate> {
        let only_order_settings = input.order_settings.is_some()
            && input.name.is_none()
            && input.slug.is_none()
            && input.is_active.is_none()
            && input.default_country.is_none()
            && input.stock_settings.is_none()
            && input.add_shipping_zones.is_none()
            && input.remove_shipping_zones.is_none()
            && input.add_warehouses.is_none()
            && input.remove_warehouses.is_none();
        if only_order_settings {
            let _ = crate::account::require_any_perm(ctx, &["manage_channels", "manage_orders"]).await?;
        } else {
            let _ = crate::account::require_perm(ctx, "manage_channels").await?;
        }
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::ChannelUpdate { errors: vec![ch_err(None, m)], channel: None };
        let cid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let mut slug = channel_slug_of(db, cid).await?;
        if let Some(o) = input.order_settings.as_ref() {
            if let Some(d) = o.delete_expired_orders_after {
                if !(1..=120).contains(&d) {
                    return Ok(gen::ChannelUpdate {
                        errors: vec![ch_err(Some("deleteExpiredOrdersAfter".into()), "Delete expired orders after must be between 1 and 120.".into())],
                        channel: None,
                    });
                }
            }
            if let Some(m) = o.expire_orders_after {
                if m < 0 {
                    return Ok(gen::ChannelUpdate {
                        errors: vec![ch_err(Some("expireOrdersAfter".into()), "Expire orders after cannot be negative.".into())],
                        channel: None,
                    });
                }
            }
        }
        let add_z: Vec<i32> = input.add_shipping_zones.as_ref().map(|zs| zs.iter().filter_map(|z| saleor_rustify_db::catalog::parse_gid(&z.0)).collect()).unwrap_or_default();
        let rem_z: Vec<i32> = input.remove_shipping_zones.as_ref().map(|zs| zs.iter().filter_map(|z| saleor_rustify_db::catalog::parse_gid(&z.0)).collect()).unwrap_or_default();
        {
            let add_set: std::collections::HashSet<i32> = add_z.iter().copied().collect();
            let dups: Vec<ID> = rem_z
                .iter()
                .filter(|z| add_set.contains(z))
                .map(|z| ID(crate::common::gid("ShippingZone", *z)))
                .collect();
            if !dups.is_empty() {
                let mut e = ch_err(Some("shippingZones".into()), "Duplicated shipping zone id in add and remove.".into());
                e.shipping_zones = Some(dups);
                return Ok(gen::ChannelUpdate {
                    errors: vec![e],
                    channel: None,
                });
            }
        }
        let add_w: Vec<uuid::Uuid> = input.add_warehouses.as_ref().map(|ws| ws.iter().filter_map(|w| crate::common::parse_uuid_gid(&w.0)).collect()).unwrap_or_default();
        let rem_w: Vec<uuid::Uuid> = input.remove_warehouses.as_ref().map(|ws| ws.iter().filter_map(|w| crate::common::parse_uuid_gid(&w.0)).collect()).unwrap_or_default();
        {
            let add_set: std::collections::HashSet<uuid::Uuid> = add_w.iter().copied().collect();
            let dups: Vec<ID> = rem_w
                .iter()
                .filter(|w| add_set.contains(w))
                .map(|w| ID(crate::common::gid("Warehouse", *w)))
                .collect();
            if !dups.is_empty() {
                let mut e = ch_err(Some("warehouses".into()), "Duplicated warehouse id in add and remove.".into());
                e.warehouses = Some(dups);
                return Ok(gen::ChannelUpdate {
                    errors: vec![e],
                    channel: None,
                });
            }
        }
        // Execute all channel_update writes inside a single DB transaction
        // using parameterized SQL (never decode full `channel_channel`, which
        // contains Postgres INTERVAL columns mistyped by codegen).
        use sea_orm::{ConnectionTrait, Statement, TransactionTrait};
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        let exists = txn
            .query_one(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT 1 FROM channel_channel WHERE id = $1",
                [cid.into()],
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .is_some();
        if !exists {
            return Ok(err(format!("channel {cid} not found")));
        }
        let mut params: Vec<sea_orm::Value> = vec![cid.into()];
        let mut sets: Vec<String> = vec![];
        let mut push = |col: &str, v: sea_orm::Value| {
            params.push(v);
            sets.push(format!("{col} = ${}", params.len()));
        };
        if let Some(raw_slug) = input.slug.as_ref() {
            let new_slug = crate::common::slugify(raw_slug);
            if new_slug.is_empty() {
                return Ok(gen::ChannelUpdate {
                    errors: vec![ch_err(Some("slug".into()), "Slug cannot be blank.".into())],
                    channel: None,
                });
            }
            if new_slug != slug {
                let dup = txn
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT 1 FROM channel_channel WHERE slug = $1 AND id <> $2 LIMIT 1",
                        [new_slug.clone().into(), cid.into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some();
                if dup {
                    return Ok(gen::ChannelUpdate {
                        errors: vec![ch_err(Some("slug".into()), "Channel with this slug already exists.".into())],
                        channel: None,
                    });
                }
                push("slug", new_slug.clone().into());
                slug = new_slug;
            }
        }
        let _ = &slug;
        if let Some(n) = input.name.as_ref() {
            let n = n.trim();
            if n.is_empty() {
                return Ok(gen::ChannelUpdate {
                    errors: vec![ch_err(Some("name".into()), "Name cannot be blank.".into())],
                    channel: None,
                });
            }
            push("name", n.to_string().into());
        }
        if let Some(a) = input.is_active {
            push("is_active", a.into());
        }
        if let Some(dc) = input.default_country.as_ref() {
            push("default_country", format!("{dc:?}").into());
        }
        let settings = channel_settings_patch(&input);
        if let Some(x) = settings.auto_confirm {
            push("automatically_confirm_all_new_orders", x.into());
        }
        if let Some(x) = settings.auto_fulfill_gift {
            push("automatically_fulfill_non_shippable_gift_card", x.into());
        }
        if let Some(ref s) = settings.mark_as_paid_strategy {
            push("order_mark_as_paid_strategy", s.clone().into());
        }
        if let Some(x) = settings.allow_unpaid_orders {
            push("allow_unpaid_orders", x.into());
        }
        if let Some(x) = settings.expire_orders_after {
            push("expire_orders_after", x.into());
        }
        if let Some(ref s) = settings.allocation_strategy {
            push("allocation_strategy", s.clone().into());
        }
        if let Some(ref s) = settings.default_transaction_flow {
            push("default_transaction_flow_strategy", s.clone().into());
        }
        if let Some(x) = settings.use_legacy_checkout_errors {
            push("use_legacy_error_flow_for_checkout", x.into());
        }
        if let Some(x) = settings.auto_complete_checkouts {
            push("automatically_complete_fully_paid_checkouts", x.into());
        }
        if let Some(x) = settings.allow_legacy_gift_card {
            push("allow_legacy_gift_card_use", x.into());
        }
        if let Some(x) = settings.release_funds_expired {
            push("release_funds_for_expired_checkouts", x.into());
        }
        if let Some(ref s) = settings.delete_expired_after {
            let interval_str = if let Ok(days) = s.trim().parse::<i32>() {
                format!("{days} days")
            } else {
                s.clone()
            };
            params.push(interval_str.into());
            sets.push(format!("delete_expired_orders_after = ${}::interval", params.len()));
        }
        if !sets.is_empty() {
            txn.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("UPDATE channel_channel SET {} WHERE id = $1", sets.join(", ")),
                params,
            )).await.map_err(|e| Error::new(e.to_string()))?;
        }
        for zid in &add_z {
            txn.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "INSERT INTO shipping_shippingzone_channels (shippingzone_id, channel_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
                [(*zid).into(), cid.into()],
            )).await.map_err(|e| Error::new(e.to_string()))?;
        }
        if !rem_z.is_empty() {
            let ph = (1..=rem_z.len()).map(|i| format!("${}", i + 1)).collect::<Vec<_>>().join(", ");
            let mut vals: Vec<sea_orm::Value> = vec![cid.into()];
            vals.extend(rem_z.into_iter().map(Into::into));
            txn.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("DELETE FROM shipping_shippingzone_channels WHERE channel_id = $1 AND shippingzone_id IN ({ph})"),
                vals,
            )).await.map_err(|e| Error::new(e.to_string()))?;
        }
        for wid in &add_w {
            txn.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "INSERT INTO warehouse_channelwarehouse (warehouse_id, channel_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
                [(*wid).into(), cid.into()],
            )).await.map_err(|e| Error::new(e.to_string()))?;
        }
        if !rem_w.is_empty() {
            let ph = (1..=rem_w.len()).map(|i| format!("${}", i + 1)).collect::<Vec<_>>().join(", ");
            let mut vals: Vec<sea_orm::Value> = vec![cid.into()];
            vals.extend(rem_w.into_iter().map(Into::into));
            txn.execute(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("DELETE FROM warehouse_channelwarehouse WHERE channel_id = $1 AND warehouse_id IN ({ph})"),
                vals,
            )).await.map_err(|e| Error::new(e.to_string()))?;
        }
        txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        Ok(gen::ChannelUpdate {
            errors: vec![],
            channel: assemble_channel(db, cid).await.map_err(Error::new)?,
        })
    }

    /// Delete a channel (Django `channelDelete`; orders/checkouts refuse).
    async fn channel_delete(&self, ctx: &Context<'_>, id: ID, input: Option<gen::ChannelDeleteInput>) -> Result<gen::ChannelDelete> {
        let _ = crate::account::require_perm(ctx, "manage_channels").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let _ = input;
        let cid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let existing = assemble_channel(db, cid).await.ok().flatten();
        let slug = channel_slug_of(db, cid).await?;
        match saleor_rustify_db::channels::delete_channel(db, &slug).await {
            Ok(()) => Ok(gen::ChannelDelete { channel: existing, errors: vec![] }),
            Err(e) => Ok(gen::ChannelDelete { channel: None, errors: vec![ch_err(None, e.to_string())] }),
        }
    }

    /// Activate a channel.
    async fn channel_activate(&self, ctx: &Context<'_>, id: ID) -> Result<gen::ChannelActivate> {
        let _ = crate::account::require_perm(ctx, "manage_channels").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let cid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let slug = channel_slug_of(db, cid).await?;
        if let Some(ch) = assemble_channel(db, cid).await.map_err(Error::new)? {
            if ch.is_active == Some(true) {
                return Ok(gen::ChannelActivate {
                    channel: None,
                    errors: vec![ch_err(Some("id".into()), "This channel is already activated.".into())],
                });
            }
        }
        match saleor_rustify_db::channels::update_channel(db, &slug, saleor_rustify_db::channels::ChannelPatch {
            name: None, is_active: Some(true), default_country: None, allocation_strategy: None, auto_confirm: None,
        }).await {
            Ok(_) => Ok(gen::ChannelActivate { channel: assemble_channel(db, cid).await.map_err(Error::new)?, errors: vec![] }),
            Err(e) => Ok(gen::ChannelActivate { channel: None, errors: vec![ch_err(Some("id".into()), e.to_string())] }),
        }
    }

    /// Deactivate a channel.
    async fn channel_deactivate(&self, ctx: &Context<'_>, id: ID) -> Result<gen::ChannelDeactivate> {
        let _ = crate::account::require_perm(ctx, "manage_channels").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let cid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let slug = channel_slug_of(db, cid).await?;
        if let Some(ch) = assemble_channel(db, cid).await.map_err(Error::new)? {
            if ch.is_active == Some(false) {
                return Ok(gen::ChannelDeactivate {
                    channel: None,
                    errors: vec![ch_err(Some("id".into()), "This channel is already deactivated.".into())],
                });
            }
        }
        match saleor_rustify_db::channels::update_channel(db, &slug, saleor_rustify_db::channels::ChannelPatch {
            name: None, is_active: Some(false), default_country: None, allocation_strategy: None, auto_confirm: None,
        }).await {
            Ok(_) => Ok(gen::ChannelDeactivate { channel: assemble_channel(db, cid).await.map_err(Error::new)?, errors: vec![] }),
            Err(e) => Ok(gen::ChannelDeactivate { channel: None, errors: vec![ch_err(Some("id".into()), e.to_string())] }),
        }
    }

    /// Reorder a channel's warehouses (Django `channelReorderWarehouses`).
    async fn channel_reorder_warehouses(&self, ctx: &Context<'_>, #[graphql(name = "channelId")] channel_id: ID, moves: Vec<gen::ReorderInput>) -> Result<gen::ChannelReorderWarehouses> {
        let _ = crate::account::require_perm(ctx, "manage_channels").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let cid = saleor_rustify_db::catalog::parse_gid(&channel_id.0).unwrap_or(-1);
        let mv: Vec<(uuid::Uuid, i32)> = moves.iter().filter_map(|m| {
            crate::common::parse_uuid_gid(&m.id.0).map(|w| (w, m.sort_order.unwrap_or(0)))
        }).collect();
        match saleor_rustify_db::ship_tax_writes::reorder_channel_warehouses(db, cid, &mv).await {
            Ok(()) => Ok(gen::ChannelReorderWarehouses { channel: assemble_channel(db, cid).await.map_err(Error::new)?, errors: vec![] }),
            Err(e) => Ok(gen::ChannelReorderWarehouses { channel: None, errors: vec![ch_err(None, e.to_string())] }),
        }
    }

    /// Update refund-reason settings (Django `refundSettingsUpdate`): the
    /// reason reference page type.
    async fn refund_settings_update(&self, ctx: &Context<'_>, input: gen::RefundSettingsUpdateInput) -> Result<gen::RefundSettingsUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let raw_id = input.refund_reason_reference_type.0.trim();
        let mk_err = |code: &str, message: String| gen::RefundSettingsUpdate {
            refund_settings: None,
            errors: vec![gen::RefundSettingsUpdateError {
                field: Some("refundReasonReferenceType".into()),
                message: Some(message),
                code: Some(code.into()),
            }],
        };
        if raw_id.is_empty() {
            return Ok(mk_err("REQUIRED", "This field is required.".into()));
        }
        let Some((kind, pk_s)) = crate::common::split_gid(raw_id) else {
            return Ok(mk_err("GRAPHQL_ERROR", format!("Invalid ID: {raw_id}. Expected: PageType.")));
        };
        if kind != "PageType" {
            return Ok(mk_err("GRAPHQL_ERROR", format!("Invalid ID: {raw_id}. Expected: PageType, received: {kind}.")));
        }
        let Ok(ptid) = pk_s.parse::<i32>() else {
            return Ok(mk_err("GRAPHQL_ERROR", format!("Invalid ID: {raw_id}. Expected: PageType.")));
        };
        if let Err(e) = set_reason_reference_type(db, true, ptid).await {
            if e == "page type not found" {
                let mut se = Error::new(format!("Couldn't resolve to a node: {raw_id}"))
                    .into_server_error(ctx.item.pos);
                se.path.push(async_graphql::PathSegment::Field("refundSettingsUpdate".into()));
                ctx.add_error(se);
                return Ok(gen::RefundSettingsUpdate { refund_settings: None, errors: vec![] });
            }
            return Ok(mk_err("INVALID", e));
        }
        Ok(gen::RefundSettingsUpdate { refund_settings: Some(refund_settings_view(db).await?), errors: vec![] })
    }

    /// Clear the refund-reason page type (Django `refundReasonReferenceClear`).
    async fn refund_reason_reference_clear(&self, ctx: &Context<'_>) -> Result<gen::RefundReasonReferenceTypeClear> {
        let _ = crate::account::require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        if let Err(e) = clear_reason_reference_type(db, true).await {
            return Ok(gen::RefundReasonReferenceTypeClear {
                refund_settings: None,
                errors: vec![gen::RefundReasonReferenceTypeClearError { field: None, message: Some(e), code: Some("INVALID".into()) }],
            });
        }
        Ok(gen::RefundReasonReferenceTypeClear { refund_settings: Some(refund_settings_view(db).await?), errors: vec![] })
    }

    /// Update return-reason settings (Django `returnSettingsUpdate`).
    async fn return_settings_update(&self, ctx: &Context<'_>, input: gen::ReturnSettingsUpdateInput) -> Result<gen::ReturnSettingsUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let raw_id = input.return_reason_reference_type.0.trim();
        let mk_err = |code: &str, message: String| gen::ReturnSettingsUpdate {
            return_settings: None,
            errors: vec![gen::ReturnSettingsUpdateError {
                field: Some("returnReasonReferenceType".into()),
                message: Some(message),
                code: Some(code.into()),
            }],
        };
        if raw_id.is_empty() {
            return Ok(mk_err("REQUIRED", "This field is required.".into()));
        }
        let Some((kind, pk_s)) = crate::common::split_gid(raw_id) else {
            return Ok(mk_err("GRAPHQL_ERROR", format!("Invalid ID: {raw_id}. Expected: PageType.")));
        };
        if kind != "PageType" {
            return Ok(mk_err("GRAPHQL_ERROR", format!("Invalid ID: {raw_id}. Expected: PageType, received: {kind}.")));
        }
        let Ok(ptid) = pk_s.parse::<i32>() else {
            return Ok(mk_err("GRAPHQL_ERROR", format!("Invalid ID: {raw_id}. Expected: PageType.")));
        };
        if let Err(e) = set_reason_reference_type(db, false, ptid).await {
            if e == "page type not found" {
                return Ok(mk_err("NOT_FOUND", format!("Couldn't resolve to a node: {raw_id}")));
            }
            return Ok(mk_err("INVALID", e));
        }
        Ok(gen::ReturnSettingsUpdate { return_settings: Some(return_settings_view(db).await?), errors: vec![] })
    }

    /// Clear the return-reason page type (Django `returnReasonReferenceClear`).
    async fn return_reason_reference_clear(&self, ctx: &Context<'_>) -> Result<gen::ReturnReasonReferenceTypeClear> {
        let _ = crate::account::require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        if let Err(e) = clear_reason_reference_type(db, false).await {
            return Ok(gen::ReturnReasonReferenceTypeClear {
                return_settings: None,
                errors: vec![gen::ReturnReasonReferenceTypeClearError { field: None, message: Some(e), code: Some("INVALID".into()) }],
            });
        }
        Ok(gen::ReturnReasonReferenceTypeClear { return_settings: Some(return_settings_view(db).await?), errors: vec![] })
    }

    /// Create a legacy sale (Django `saleCreate`, promotion-backed).
    async fn sale_create(&self, ctx: &Context<'_>, input: gen::SaleInput) -> Result<GqlSaleCreate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlSaleCreate { errors: vec![discount_err(None, m)], sale: None };
        if let (Some(start), Some(end)) = (input.start_date, input.end_date) {
            if end < start {
                return Ok(GqlSaleCreate {
                    errors: vec![gen::DiscountError {
                        field: Some("endDate".into()),
                        message: Some("End date cannot be before start date.".into()),
                        code: Some("INVALID".into()),
                        channels: vec![],
                        voucher_codes: vec![],
                    }],
                    sale: None,
                });
            }
        }
        let dtype = match input.r#type.as_ref() {
            Some(gen::DiscountValueTypeEnum::PERCENTAGE) => "percentage",
            _ => "fixed",
        };
        let value = match input.value.as_ref() {
            Some(v) => match v.0.parse::<rust_decimal::Decimal>() {
                Ok(d) if d > rust_decimal::Decimal::ZERO => d,
                _ => return Ok(err("value must be positive".into())),
            },
            None => rust_decimal::Decimal::ZERO,
        };
        let ids = |v: &Option<Vec<ID>>| v.clone().unwrap_or_default().iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect::<Vec<_>>();
        let pid = match saleor_rustify_db::promo_writes::create_sale_as_promotion(
            db,
            input.name.clone(),
            dtype,
            value,
            ids(&input.products),
            ids(&input.variants),
            ids(&input.categories),
            ids(&input.collections),
            input.start_date.map(|d| d.with_timezone(&chrono::Utc)),
            vec![],
        ).await {
            Ok(id) => id,
            Err(e) => {
                let raw = e.to_string();
                let clean = raw
                    .strip_prefix("app error: promotion error: ")
                    .or_else(|| raw.strip_prefix("app error: "))
                    .unwrap_or(&raw)
                    .to_string();
                return Ok(err(clean));
            }
        };
        Ok(GqlSaleCreate { errors: vec![], sale: assemble_sale(db, pid).await? })
    }

    /// Update a legacy sale (Django `saleUpdate`, promotion-backed: header
    /// + the single rule's reward/predicate).
    async fn sale_update(&self, ctx: &Context<'_>, id: ID, input: gen::SaleInput) -> Result<GqlSaleUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlSaleUpdate { errors: vec![discount_err(None, m)], sale: None };
        if matches!(crate::common::split_gid(&id.0).as_ref().map(|(t, _)| t.as_str()), Some("Promotion")) {
            return Ok(GqlSaleUpdate {
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some("Provided ID refers to Promotion model. Please use 'promotionUpdate' mutation instead.".into()),
                    code: Some("INVALID".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
                sale: None,
            });
        }
        let Some(pid) = resolve_sale_uuid(db, &id.0).await? else {
            return Ok(GqlSaleUpdate {
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
                sale: None,
            });
        };
        if let Some(n) = input.name.clone() {
            if let Err(e) = saleor_rustify_db::promo_writes::update_promotion(
                db, pid, Some(n), None,
                input.start_date.map(|d| d.with_timezone(&chrono::Utc)),
                input.end_date.map(|d| Some(d.with_timezone(&chrono::Utc))),
                None,
            ).await {
                return Ok(err(e.to_string()));
            }
        } else if input.start_date.is_some() || input.end_date.is_some() {
            if let Err(e) = saleor_rustify_db::promo_writes::update_promotion(
                db, pid, None, None,
                input.start_date.map(|d| d.with_timezone(&chrono::Utc)),
                input.end_date.map(|d| Some(d.with_timezone(&chrono::Utc))),
                None,
            ).await {
                return Ok(err(e.to_string()));
            }
        }
        let ids = |v: &Option<Vec<ID>>| v.clone().unwrap_or_default().iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect::<Vec<_>>();
        let has_catalogue = input.products.is_some() || input.variants.is_some() || input.categories.is_some() || input.collections.is_some();
        let has_reward = input.r#type.is_some() || input.value.is_some();
        if has_catalogue || has_reward {
            let rid = match saleor_rustify_db::promo_writes::sale_rule_id(db, pid).await {
                Ok(r) => r,
                Err(e) => return Ok(err(e.to_string())),
            };
            let mut upd = saleor_rustify_db::promo_writes::UpdateRule::default();
            if has_reward {
                let vt = match input.r#type.as_ref() {
                    Some(gen::DiscountValueTypeEnum::PERCENTAGE) => "percentage",
                    _ => "fixed",
                };
                let vv = input.value.as_ref().and_then(|v| v.0.parse::<rust_decimal::Decimal>().ok());
                if let Some(v) = vv {
                    if v <= rust_decimal::Decimal::ZERO {
                        return Ok(err("value must be positive".into()));
                    }
                    upd.reward_value_type = Some(Some(vt.to_string()));
                    upd.reward_value = Some(Some(v));
                } else if input.value.is_some() {
                    return Ok(err("bad value".into()));
                }
            }
            if has_catalogue {
                // Full-replace semantics (Django replaces the sale's
                // catalogue on update): rebuild from the given lists.
                let p = ids(&input.products);
                let v = ids(&input.variants);
                let c = ids(&input.categories);
                let co = ids(&input.collections);
                upd.catalogue_predicate = Some(saleor_rustify_db::promo_writes::catalogue_predicate_json(&p, &v, &c, &co));
            }
            if let Err(e) = saleor_rustify_db::promo_writes::update_rule(db, rid, &upd).await {
                return Ok(err(e.to_string()));
            }
        }
        Ok(GqlSaleUpdate { errors: vec![], sale: assemble_sale(db, pid).await? })
    }

    /// Add catalogue rows to a sale (Django `saleCataloguesAdd`).
    async fn sale_catalogues_add(&self, ctx: &Context<'_>, id: ID, input: gen::CatalogueInput) -> Result<GqlSaleAddCatalogues> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        if matches!(crate::common::split_gid(&id.0).as_ref().map(|(t, _)| t.as_str()), Some("Promotion")) {
            return Ok(GqlSaleAddCatalogues {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some("Provided ID refers to Promotion model. Please use 'promotionRuleCreate' mutation instead.".into()),
                    code: Some("INVALID".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
            });
        }
        let Some(pid) = resolve_sale_uuid(db, &id.0).await? else {
            return Ok(GqlSaleAddCatalogues {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
            });
        };
        let (p, v, c, co) = catalogue_ids(&input);
        if !p.is_empty() {
            use sea_orm::{ConnectionTrait, Statement};
            let ph = (1..=p.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
            let missing_var = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    format!("SELECT p.id FROM product_product p WHERE p.id IN ({ph}) AND NOT EXISTS (SELECT 1 FROM product_productvariant v WHERE v.product_id = p.id) LIMIT 1"),
                    p.iter().map(|id| (*id).into()).collect::<Vec<sea_orm::Value>>(),
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if missing_var.is_some() {
                return Ok(GqlSaleAddCatalogues {
                    sale: None,
                    errors: vec![gen::DiscountError {
                        field: Some("products".into()),
                        message: Some("Cannot manage products without variants.".into()),
                        code: Some("CANNOT_MANAGE_PRODUCT_WITHOUT_VARIANT".into()),
                        channels: vec![],
                        voucher_codes: vec![],
                    }],
                });
            }
        }
        match saleor_rustify_db::promo_writes::sale_catalogues(db, pid, true, &p, &v, &c, &co).await {
            Ok(()) => Ok(GqlSaleAddCatalogues { sale: assemble_sale(db, pid).await?, errors: vec![] }),
            Err(e) => Ok(GqlSaleAddCatalogues { sale: None, errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Remove catalogue rows from a sale (Django `saleCataloguesRemove`).
    async fn sale_catalogues_remove(&self, ctx: &Context<'_>, id: ID, input: gen::CatalogueInput) -> Result<GqlSaleRemoveCatalogues> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        if matches!(crate::common::split_gid(&id.0).as_ref().map(|(t, _)| t.as_str()), Some("Promotion")) {
            return Ok(GqlSaleRemoveCatalogues {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some("Provided ID refers to Promotion model. Please use `promotionRuleUpdate` or `promotionRuleDelete` mutation instead.".into()),
                    code: Some("INVALID".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
            });
        }
        let Some(pid) = resolve_sale_uuid(db, &id.0).await? else {
            return Ok(GqlSaleRemoveCatalogues {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
            });
        };
        let (p, v, c, co) = catalogue_ids(&input);
        match saleor_rustify_db::promo_writes::sale_catalogues(db, pid, false, &p, &v, &c, &co).await {
            Ok(()) => Ok(GqlSaleRemoveCatalogues { sale: assemble_sale(db, pid).await?, errors: vec![] }),
            Err(e) => Ok(GqlSaleRemoveCatalogues { sale: None, errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Sale channel listings (Django `saleChannelListingUpdate`): links are
    /// authoritative; the shared rule reward follows a single distinct value.
    async fn sale_channel_listing_update(&self, ctx: &Context<'_>, id: ID, input: gen::SaleChannelListingInput) -> Result<GqlSaleChannelListingUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(pid) = resolve_sale_uuid(db, &id.0).await? else {
            return Ok(GqlSaleChannelListingUpdate {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some("Sale with given ID can't be found.".into()),
                    code: Some("NOT_FOUND".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
            });
        };
        let mut add = vec![];
        let mut add_gids: std::collections::HashMap<i32, ID> = std::collections::HashMap::new();
        let mut add_ids = std::collections::BTreeSet::new();
        let mut dup_add = vec![];
        for l in input.add_channels.clone().unwrap_or_default() {
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) else {
                return Ok(GqlSaleChannelListingUpdate {
                    sale: None,
                    errors: vec![gen::DiscountError {
                        field: Some("addChannels".into()),
                        message: Some(format!("Invalid Channel ID: {}.", l.channel_id.0)),
                        code: Some("INVALID".into()),
                        channels: vec![l.channel_id.clone()],
                        voucher_codes: vec![],
                    }],
                });
            };
            if !add_ids.insert(ch) {
                dup_add.push(l.channel_id.clone());
            }
            let Ok(dv) = l.discount_value.0.parse::<rust_decimal::Decimal>() else {
                return Ok(GqlSaleChannelListingUpdate {
                    sale: None,
                    errors: vec![gen::DiscountError {
                        field: Some("discountValue".into()),
                        message: Some("Invalid discount value.".into()),
                        code: Some("INVALID".into()),
                        channels: vec![l.channel_id.clone()],
                        voucher_codes: vec![],
                    }],
                });
            };
            if dv <= rust_decimal::Decimal::ZERO {
                return Ok(GqlSaleChannelListingUpdate {
                    sale: None,
                    errors: vec![gen::DiscountError {
                        field: Some("discountValue".into()),
                        message: Some("Discount value must be greater than 0.".into()),
                        code: Some("INVALID".into()),
                        channels: vec![l.channel_id.clone()],
                        voucher_codes: vec![],
                    }],
                });
            }
            add_gids.insert(ch, l.channel_id.clone());
            add.push((ch, dv));
        }
        if !dup_add.is_empty() {
            return Ok(GqlSaleChannelListingUpdate {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("addChannels".into()),
                    message: Some("The same object cannot be in addChannels twice.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: dup_add,
                    voucher_codes: vec![],
                }],
            });
        }
        let mut remove = vec![];
        let mut rem_ids = std::collections::BTreeSet::new();
        let mut dup_rem = vec![];
        let mut overlap = vec![];
        for c in input.remove_channels.clone().unwrap_or_default() {
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&c.0) else {
                return Ok(GqlSaleChannelListingUpdate {
                    sale: None,
                    errors: vec![gen::DiscountError {
                        field: Some("removeChannels".into()),
                        message: Some(format!("Invalid Channel ID: {}.", c.0)),
                        code: Some("INVALID".into()),
                        channels: vec![c.clone()],
                        voucher_codes: vec![],
                    }],
                });
            };
            if !rem_ids.insert(ch) {
                dup_rem.push(c.clone());
            }
            if add_ids.contains(&ch) {
                overlap.push(c.clone());
            }
            remove.push(ch);
        }
        if !dup_rem.is_empty() {
            return Ok(GqlSaleChannelListingUpdate {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("removeChannels".into()),
                    message: Some("The same object cannot be in removeChannels twice.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: dup_rem,
                    voucher_codes: vec![],
                }],
            });
        }
        if !overlap.is_empty() {
            return Ok(GqlSaleChannelListingUpdate {
                sale: None,
                errors: vec![gen::DiscountError {
                    field: Some("input".into()),
                    message: Some("The same object cannot be in both lists.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: overlap,
                    voucher_codes: vec![],
                }],
            });
        }
        // discount value validation per channel (precision for fixed, range for percentage)
        if !add.is_empty() {
            use sea_orm::{ConnectionTrait, EntityTrait, QuerySelect};
            let rule_row = db.query_one(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT reward_value_type FROM discount_promotionrule WHERE promotion_id = $1::uuid ORDER BY id LIMIT 1",
                [pid.to_string().into()],
            )).await.map_err(|e| Error::new(e.to_string()))?;
            let rule_type: Option<String> = rule_row
                .and_then(|r| r.try_get::<Option<String>>("", "reward_value_type").ok().flatten());
            for (ch, dv) in &add {
                let channel_id = add_gids.get(ch).cloned().unwrap_or_else(|| ID(crate::common::gid("Channel", *ch)));
                if rule_type.as_deref() == Some("percentage") {
                    if *dv > rust_decimal::Decimal::from(100) {
                        return Ok(GqlSaleChannelListingUpdate {
                            sale: None,
                            errors: vec![gen::DiscountError {
                                field: Some("input".into()),
                                message: Some("Invalid percentage value.".into()),
                                code: Some("INVALID".into()),
                                channels: vec![channel_id],
                                voucher_codes: vec![],
                            }],
                        });
                    }
                } else {
                    let currency: String = saleor_rustify_db::entities::channel_channel::Entity::find_by_id(*ch)
                        .select_only()
                        .column(saleor_rustify_db::entities::channel_channel::Column::CurrencyCode)
                        .into_tuple::<String>()
                        .one(db).await.ok().flatten().unwrap_or_else(|| "USD".to_string());
                    let precision = saleor_rustify_core::discount::currency_precision(&currency);
                    if dv.normalize().scale() > precision {
                        return Ok(GqlSaleChannelListingUpdate {
                            sale: None,
                            errors: vec![gen::DiscountError {
                                field: Some("input".into()),
                                message: Some("Invalid amount precision.".into()),
                                code: Some("INVALID".into()),
                                channels: vec![channel_id],
                                voucher_codes: vec![],
                            }],
                        });
                    }
                }
            }
        }
        match saleor_rustify_db::promo_writes::sale_channel_listing(db, pid, &add, &remove).await {
            Ok(()) => Ok(GqlSaleChannelListingUpdate { sale: assemble_sale(db, pid).await?, errors: vec![] }),
            Err(e) => Ok(GqlSaleChannelListingUpdate { sale: None, errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Delete a legacy sale (Django `saleDelete`).
    async fn sale_delete(&self, ctx: &Context<'_>, id: ID) -> Result<GqlSaleDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(pid) = resolve_sale_uuid(db, &id.0).await? else {
            return Ok(GqlSaleDelete {
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
                sale: None,
            });
        };
        let Some(existing) = assemble_sale(db, pid).await? else {
            return Ok(GqlSaleDelete {
                errors: vec![gen::DiscountError {
                    field: Some("id".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", id.0)),
                    code: Some("NOT_FOUND".into()),
                    channels: vec![],
                    voucher_codes: vec![],
                }],
                sale: None,
            });
        };
        match saleor_rustify_db::promo_writes::delete_promotion(db, pid).await {
            Ok(()) => Ok(GqlSaleDelete { errors: vec![], sale: Some(existing) }),
            Err(e) => Ok(GqlSaleDelete { errors: vec![discount_err(None, e.to_string())], sale: None }),
        }
    }

    /// Bulk legacy-sale delete (survivors commit).
    async fn sale_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<GqlSaleBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut uuids = vec![];
        for i in &ids {
            if let Some(u) = resolve_sale_uuid(db, &i.0).await? {
                uuids.push(u);
            }
        }
        match saleor_rustify_db::promo_writes::bulk_delete_promotions(db, &uuids).await {
            Ok(n) => Ok(GqlSaleBulkDelete { count: Some(n), errors: vec![] }),
            Err(e) => Ok(GqlSaleBulkDelete { count: Some(0), errors: vec![discount_err(None, e.to_string())] }),
        }
    }

    /// Update a plugin's active flag + configuration (Django `pluginUpdate`).
    async fn plugin_update(&self, ctx: &Context<'_>, id: ID, input: gen::PluginUpdateInput, #[graphql(name = "channelId")] channel_id: Option<ID>) -> Result<gen::PluginUpdate> {
        let _ = channel_id;
        let _ = crate::account::require_perm(ctx, "manage_plugins").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::PluginUpdate {
            plugin: None,
            errors: vec![gen::PluginError { field: None, message: Some(m), code: None }],
        };
        use base64::Engine as _;
        let text = base64::engine::general_purpose::STANDARD
            .decode(&id.0)
            .ok()
            .and_then(|b| String::from_utf8(b).ok())
            .unwrap_or_default();
        let (kind, pk) = text.split_once(':').unwrap_or(("", ""));
        if kind != "Plugin" || pk.is_empty() {
            return Ok(err("bad plugin id".into()));
        }
        if let Err(e) = update_plugin_config(db, pk, input.active, input.configuration.as_ref()).await {
            return Ok(err(e));
        }
        Ok(gen::PluginUpdate {
            plugin: assemble_plugin_by_identifier(db, pk).await?,
            errors: vec![],
        })
    }

    /// Shop order settings (Django `orderSettingsUpdate`, 3.23 root): updates
    /// accessible active channels (or the specified `channel`) and returns the
    /// resulting `OrderSettings`.
    async fn order_settings_update(
        &self,
        ctx: &Context<'_>,
        input: gen::OrderSettingsUpdateInput,
        channel: Option<String>,
    ) -> Result<GqlOrderSettingsUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_orders").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let err = |m: String| GqlOrderSettingsUpdate { order_settings: None, errors: vec![orerr(m)] };
        let ch_rows = db
            .query_all(Statement::from_string(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id, slug FROM channel_channel WHERE is_active = true ORDER BY id".to_string(),
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let mut target_slugs: Vec<String> = vec![];
        let requested_slug = channel.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        for r in ch_rows {
            let (Ok(cid), Ok(slug)) = (r.try_get::<i32>("", "id"), r.try_get::<String>("", "slug")) else {
                continue;
            };
            if let Some(ref req) = requested_slug {
                if &slug != req {
                    continue;
                }
            }
            if crate::account::require_channel_access(ctx, db, cid).await.is_ok() {
                target_slugs.push(slug);
            }
        }
        if target_slugs.is_empty() {
            return Err(crate::common::permission_denied(&["manage_orders"]));
        }
        if input.automatically_confirm_all_new_orders.is_some()
            || input.automatically_fulfill_non_shippable_gift_card.is_some()
        {
            for slug in &target_slugs {
                let mut patch = saleor_rustify_db::channels::ChannelSettingsPatch::default();
                patch.auto_confirm = input.automatically_confirm_all_new_orders;
                patch.auto_fulfill_gift = input.automatically_fulfill_non_shippable_gift_card;
                if let Err(e) = saleor_rustify_db::channels::update_channel_settings(db, slug, patch).await {
                    return Ok(err(e.to_string()));
                }
            }
        }
        let first_slug = &target_slugs[0];
        let row = db
            .query_one(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT automatically_confirm_all_new_orders, automatically_fulfill_non_shippable_gift_card, \
                 order_mark_as_paid_strategy, allow_unpaid_orders, include_draft_order_in_voucher_usage, \
                 draft_order_line_price_freeze_period, use_legacy_line_discount_propagation_for_order \
                 FROM channel_channel WHERE slug = $1",
                [first_slug.clone().into()],
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let order_settings = row.map(|r| gen::OrderSettings {
            automatically_confirm_all_new_orders: r.try_get::<bool>("", "automatically_confirm_all_new_orders").ok(),
            automatically_fulfill_non_shippable_gift_card: r.try_get::<bool>("", "automatically_fulfill_non_shippable_gift_card").ok(),
            expire_orders_after: None,
            mark_as_paid_strategy: r.try_get::<String>("", "order_mark_as_paid_strategy").ok().map(|s| s.to_uppercase()),
            delete_expired_orders_after: None,
            allow_unpaid_orders: r.try_get::<bool>("", "allow_unpaid_orders").ok(),
            include_draft_order_in_voucher_usage: r.try_get::<bool>("", "include_draft_order_in_voucher_usage").ok(),
            draft_order_line_price_freeze_period: r.try_get::<Option<i32>>("", "draft_order_line_price_freeze_period").ok().flatten(),
            use_legacy_line_discount_propagation: r.try_get::<bool>("", "use_legacy_line_discount_propagation_for_order").ok(),
        });
        Ok(GqlOrderSettingsUpdate { order_settings, errors: vec![] })
    }

    /// Create a menu (Django `menuCreate`).
    async fn menu_create(&self, ctx: &Context<'_>, input: gen::MenuCreateInput) -> Result<gen::MenuCreate> {        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::MenuCreate { errors: vec![merr(None, m)], menu: None };
        let slug = input.slug.clone().filter(|s| !s.trim().is_empty());
        match saleor_rustify_db::content_writes::create_menu(db, &input.name, slug).await {
            Ok(mid) => Ok(gen::MenuCreate { errors: vec![], menu: assemble_menu(db, mid).await? }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Update a menu (Django `menuUpdate`).
    async fn menu_update(&self, ctx: &Context<'_>, id: ID, input: gen::MenuInput) -> Result<gen::MenuUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        match saleor_rustify_db::content_writes::update_menu(db, mid, input.name.clone(), input.slug.clone()).await {
            Ok(()) => Ok(gen::MenuUpdate { menu: assemble_menu(db, mid).await?, errors: vec![] }),
            Err(e) => Ok(gen::MenuUpdate { menu: None, errors: vec![merr(None, e.to_string())] }),
        }
    }

    /// Delete a menu with its tree (Django `menuDelete`).
    async fn menu_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::MenuDelete> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let menu = assemble_menu(db, mid).await.ok().flatten();
        match saleor_rustify_db::content_writes::delete_menu(db, mid).await {
            Ok(()) => Ok(gen::MenuDelete { menu, errors: vec![] }),
            Err(e) => Ok(gen::MenuDelete { menu: None, errors: vec![merr(None, e.to_string())] }),
        }
    }

    /// Bulk menu delete (survivors commit).
    async fn menu_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::MenuBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut errors = vec![];
        let mut count = 0i32;
        for i in &ids {
            let mid = saleor_rustify_db::catalog::parse_gid(&i.0).unwrap_or(-1);
            match saleor_rustify_db::content_writes::delete_menu(db, mid).await {
                Ok(()) => count += 1,
                Err(e) => errors.push(merr(Some(i.0.clone()), e.to_string())),
            }
        }
        Ok(gen::MenuBulkDelete { count: Some(count), errors })
    }

    /// Create a menu item (Django `menuItemCreate` — one target max).
    async fn menu_item_create(&self, ctx: &Context<'_>, input: gen::MenuItemCreateInput) -> Result<gen::MenuItemCreate> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::MenuItemCreate { errors: vec![merr(None, m)], menu_item: None };
        let mid = saleor_rustify_db::catalog::parse_gid(&input.menu.0).unwrap_or(-1);
        let target = menu_target(&input.url, input.category.as_ref(), input.collection.as_ref(), input.page.as_ref());
        let parent = input.parent.as_ref().and_then(|p| saleor_rustify_db::catalog::parse_gid(&p.0));
        match saleor_rustify_db::content_writes::create_menu_item(db, mid, &input.name, &target, parent).await {
            Ok(iid) => Ok(gen::MenuItemCreate {
                errors: vec![],
                menu_item: menu_item_node(db, iid).await.map_err(Error::new)?,
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Update a menu item (Django `menuItemUpdate`).
    async fn menu_item_update(&self, ctx: &Context<'_>, id: ID, input: gen::MenuItemInput) -> Result<gen::MenuItemUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::MenuItemUpdate { errors: vec![merr(None, m)], menu_item: None };
        let iid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let target = menu_target(&input.url, input.category.as_ref(), input.collection.as_ref(), input.page.as_ref());
        let touched = input.name.is_some() || input.url.is_some() || input.category.is_some() || input.collection.is_some() || input.page.is_some();
        if !touched {
            return Ok(err("nothing to update".into()));
        }
        match saleor_rustify_db::content_writes::update_menu_item(db, iid, input.name.clone(), &target, input.url.is_some()).await {
            Ok(_) => Ok(gen::MenuItemUpdate {
                errors: vec![],
                menu_item: menu_item_node(db, iid).await.map_err(Error::new)?,
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Move items (Django `menuItemMove`): reparent + resort + rebalance.
    async fn menu_item_move(&self, ctx: &Context<'_>, menu: ID, moves: Vec<gen::MenuItemMoveInput>) -> Result<gen::MenuItemMove> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&menu.0).unwrap_or(-1);
        let mut mv = vec![];
        for m in moves {
            let iid = saleor_rustify_db::catalog::parse_gid(&m.item_id.0).unwrap_or(-1);
            if iid < 0 {
                return Ok(gen::MenuItemMove { menu: None, errors: vec![merr(None, "bad item id".into())] });
            }
            mv.push(saleor_rustify_db::content_writes::MenuMove {
                item_id: iid,
                parent_id: m.parent_id.as_ref().and_then(|p| saleor_rustify_db::catalog::parse_gid(&p.0)),
                sort_order: m.sort_order,
            });
        }
        match saleor_rustify_db::content_writes::move_menu_items(db, mid, mv).await {
            Ok(()) => Ok(gen::MenuItemMove { menu: assemble_menu(db, mid).await.ok().flatten(), errors: vec![] }),
            Err(e) => Ok(gen::MenuItemMove { menu: None, errors: vec![merr(None, e.to_string())] }),
        }
    }

    /// Create a page (Django `pageCreate`).
    async fn page_create(&self, ctx: &Context<'_>, input: gen::PageCreateInput) -> Result<gen::PageCreate> {
        let _ = crate::account::require_perm(ctx, "manage_pages").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::PageCreate { errors: vec![perr(None, m)], page: None };
        let ptid = saleor_rustify_db::catalog::parse_gid(&input.page_type.0).unwrap_or(-1);
        let attrs = match page_attrs(&input.attributes) {
            Ok(a) => a,
            Err(e) => return Ok(err(e)),
        };
        let content = input.content.as_ref().map(|c| serde_json::Value::String(c.0.clone()));
        match saleor_rustify_db::content_writes::create_page(
            db, ptid, input.slug.clone(), input.title.clone(), content,
            input.is_published.unwrap_or(false),
            input.published_at.map(|d| d.with_timezone(&chrono::Utc)),
            input.seo.as_ref().and_then(|s| s.title.clone()),
            input.seo.as_ref().and_then(|s| s.description.clone()),
            attrs,
        ).await {
            Ok(pid) => Ok(gen::PageCreate { errors: vec![], page: Some(assemble_page(db, pid).await?) }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Update a page (Django `pageUpdate`).
    async fn page_update(&self, ctx: &Context<'_>, id: ID, input: gen::PageInput) -> Result<gen::PageUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_pages").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::PageUpdate { errors: vec![perr(None, m)], page: None };
        let pid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let attrs = match page_attrs(&input.attributes) {
            Ok(a) => Some(a),
            Err(e) => return Ok(err(e)),
        };
        let content = input.content.as_ref().map(|c| serde_json::Value::String(c.0.clone()));
        match saleor_rustify_db::content_writes::update_page(
            db, pid, input.slug.clone(), input.title.clone(), content,
            input.is_published,
            input.published_at.map(|d| d.with_timezone(&chrono::Utc)),
            input.seo.as_ref().and_then(|s| s.title.clone()),
            input.seo.as_ref().and_then(|s| s.description.clone()),
            attrs,
        ).await {
            Ok(()) => Ok(gen::PageUpdate { errors: vec![], page: Some(assemble_page(db, pid).await?) }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Delete a page (Django `pageDelete`).
    async fn page_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::PageDelete> {
        let _ = crate::account::require_perm(ctx, "manage_pages").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let pid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let page = assemble_page(db, pid).await.ok();
        match saleor_rustify_db::content_writes::delete_page(db, pid).await {
            Ok(()) => Ok(gen::PageDelete { page, errors: vec![] }),
            Err(e) => Ok(gen::PageDelete { page: None, errors: vec![perr(None, e.to_string())] }),
        }
    }

    /// Bulk page delete (survivors commit).
    async fn page_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::PageBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_pages").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut parsed = Vec::with_capacity(ids.len());
        let mut bad_errors = vec![];
        for i in &ids {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(pid) => parsed.push((i.0.clone(), pid)),
                None => bad_errors.push(gen::PageError {
                    field: Some("ids".into()),
                    message: Some(format!("Invalid Page ID: {}.", i.0)),
                    code: Some("GRAPHQL_ERROR".into()),
                    attributes: vec![],
                }),
            }
        }
        if !bad_errors.is_empty() {
            return Ok(gen::PageBulkDelete { count: Some(0), errors: bad_errors });
        }
        let mut errors = vec![];
        let mut count = 0i32;
        for (raw, pid) in parsed {
            match saleor_rustify_db::content_writes::delete_page(db, pid).await {
                Ok(()) => count += 1,
                Err(e) => errors.push(perr(Some(raw), e.to_string())),
            }
        }
        Ok(gen::PageBulkDelete { count: Some(count), errors })
    }

    /// Bulk publish toggle (Django `pageBulkPublish`).
    async fn page_bulk_publish(&self, ctx: &Context<'_>, ids: Vec<ID>, #[graphql(name = "isPublished")] is_published: bool) -> Result<gen::PageBulkPublish> {
        let _ = crate::account::require_perm(ctx, "manage_pages").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let pids: Vec<i32> = ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
        match saleor_rustify_db::content_writes::bulk_publish_pages(db, &pids, is_published).await {
            Ok(n) => Ok(gen::PageBulkPublish { count: Some(n), errors: vec![] }),
            Err(e) => Ok(gen::PageBulkPublish { count: Some(0), errors: vec![perr(None, e.to_string())] }),
        }
    }

    /// Assign attributes to a page type (Django `pageAttributeAssign`).
    async fn page_attribute_assign(&self, ctx: &Context<'_>, #[graphql(name = "attributeIds")] attribute_ids: Vec<ID>, #[graphql(name = "pageTypeId")] page_type_id: ID) -> Result<gen::PageAttributeAssign> {
        let _ = crate::account::require_perm(ctx, "manage_page_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let ptid = saleor_rustify_db::catalog::parse_gid(&page_type_id.0).unwrap_or(-1);
        let aids: Vec<i32> = attribute_ids.iter().filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0)).collect();
        match saleor_rustify_db::content_writes::update_page_type(db, ptid, None, None, aids, vec![]).await {
            Ok(()) => Ok(gen::PageAttributeAssign { page_type: assemble_page_type(db, ptid).await?, errors: vec![] }),
            Err(e) => Ok(gen::PageAttributeAssign { page_type: None, errors: vec![perr(None, e.to_string())] }),
        }
    }

    /// Unassign attributes from a page type (Django `pageAttributeUnassign`).
    async fn page_attribute_unassign(&self, ctx: &Context<'_>, #[graphql(name = "attributeIds")] attribute_ids: Vec<ID>, #[graphql(name = "pageTypeId")] page_type_id: ID) -> Result<gen::PageAttributeUnassign> {
        let _ = crate::account::require_perm(ctx, "manage_page_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let ptid = saleor_rustify_db::catalog::parse_gid(&page_type_id.0).unwrap_or(-1);
        let aids: Vec<i32> = attribute_ids.iter().filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0)).collect();
        match saleor_rustify_db::content_writes::update_page_type(db, ptid, None, None, vec![], aids).await {
            Ok(()) => Ok(gen::PageAttributeUnassign { page_type: assemble_page_type(db, ptid).await?, errors: vec![] }),
            Err(e) => Ok(gen::PageAttributeUnassign { page_type: None, errors: vec![perr(None, e.to_string())] }),
        }
    }

    /// Create a page type (Django `pageTypeCreate`).
    async fn page_type_create(&self, ctx: &Context<'_>, input: gen::PageTypeCreateInput) -> Result<gen::PageTypeCreate> {
        let _ = crate::account::require_perm(ctx, "manage_page_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| {
            let field = if m.to_lowercase().contains("attribute") {
                Some("addAttributes".into())
            } else {
                None
            };
            gen::PageTypeCreate { errors: vec![perr(field, m)], page_type: None }
        };
        let aids: Vec<i32> = input.add_attributes.clone().unwrap_or_default().iter().filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0)).collect();
        if !aids.is_empty() {
            use sea_orm::EntityTrait;
            let mut invalid_attr_ids = vec![];
            for aid in &aids {
                match saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(*aid).one(db).await {
                    Ok(Some(a)) if a.r#type == "page-type" => {}
                    _ => invalid_attr_ids.push(ID(crate::common::gid("Attribute", *aid))),
                }
            }
            if !invalid_attr_ids.is_empty() {
                let mut e = perr(Some("addAttributes".into()), "Only page attributes can be assigned to a page type.".into());
                e.attributes = invalid_attr_ids;
                return Ok(gen::PageTypeCreate { errors: vec![e], page_type: None });
            }
        }
        match saleor_rustify_db::content_writes::create_page_type(db, input.name.clone(), input.slug.clone(), aids).await {
            Ok(ptid) => Ok(gen::PageTypeCreate { errors: vec![], page_type: assemble_page_type(db, ptid).await? }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Update a page type (Django `pageTypeUpdate`).
    async fn page_type_update(&self, ctx: &Context<'_>, id: Option<ID>, input: gen::PageTypeUpdateInput) -> Result<gen::PageTypeUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_page_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::PageTypeUpdate { errors: vec![perr(None, m)], page_type: None };
        let ptid = id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).unwrap_or(-1);
        let add: Vec<i32> = input.add_attributes.clone().unwrap_or_default().iter().filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0)).collect();
        let remove: Vec<i32> = input.remove_attributes.clone().unwrap_or_default().iter().filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0)).collect();
        match saleor_rustify_db::content_writes::update_page_type(db, ptid, input.name.clone(), input.slug.clone(), add, remove).await {
            Ok(()) => Ok(gen::PageTypeUpdate { errors: vec![], page_type: assemble_page_type(db, ptid).await? }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Delete a page type and cascade-delete its pages (Django `pageTypeDelete`).
    async fn page_type_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::PageTypeDelete> {
        let _ = crate::account::require_perm(ctx, "manage_page_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let ptid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let existing = assemble_page_type(db, ptid).await?;
        match saleor_rustify_db::content_writes::delete_page_type(db, ptid).await {
            Ok(()) => Ok(gen::PageTypeDelete { errors: vec![], page_type: existing }),
            Err(e) => Ok(gen::PageTypeDelete { errors: vec![perr(Some("id".into()), e.to_string())], page_type: None }),
        }
    }

    /// Bulk page-type delete (survivors commit).
    async fn page_type_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::PageTypeBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_page_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut parsed = Vec::with_capacity(ids.len());
        let mut bad_errors = vec![];
        for i in &ids {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(ptid) => parsed.push((i.0.clone(), ptid)),
                None => bad_errors.push(gen::PageError {
                    field: Some("ids".into()),
                    message: Some(format!("Invalid PageType ID: {}.", i.0)),
                    code: Some("GRAPHQL_ERROR".into()),
                    attributes: vec![],
                }),
            }
        }
        if !bad_errors.is_empty() {
            return Ok(gen::PageTypeBulkDelete { count: Some(0), errors: bad_errors });
        }
        let mut errors = vec![];
        let mut count = 0i32;
        for (raw, ptid) in parsed {
            match saleor_rustify_db::content_writes::delete_page_type(db, ptid).await {
                Ok(()) => count += 1,
                Err(e) => errors.push(perr(Some(raw), e.to_string())),
            }
        }
        Ok(gen::PageTypeBulkDelete { count: Some(count), errors })
    }

    /// Reorder a page type's attributes (Django `pageTypeReorderAttributes`).
    async fn page_type_reorder_attributes(&self, ctx: &Context<'_>, moves: Vec<gen::ReorderInput>, #[graphql(name = "pageTypeId")] page_type_id: ID) -> Result<gen::PageTypeReorderAttributes> {
        let _ = crate::account::require_perm(ctx, "manage_page_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let ptid = saleor_rustify_db::catalog::parse_gid(&page_type_id.0).unwrap_or(-1);
        let mv: Vec<(i32, i32)> = moves.iter().filter_map(|m| {
            saleor_rustify_db::catalog::parse_gid(&m.id.0).map(|aid| (aid, m.sort_order.unwrap_or(0)))
        }).collect();
        match saleor_rustify_db::content_writes::reorder_page_type_attributes(db, ptid, mv).await {
            Ok(()) => Ok(gen::PageTypeReorderAttributes { page_type: assemble_page_type(db, ptid).await?, errors: vec![] }),
            Err(e) => Ok(gen::PageTypeReorderAttributes { page_type: None, errors: vec![perr(None, e.to_string())] }),
        }
    }

    /// Reorder one page's attribute values (Django `pageReorderAttributeValues`).
    async fn page_reorder_attribute_values(
        &self, ctx: &Context<'_>,
        #[graphql(name = "attributeId")] attribute_id: ID, moves: Vec<gen::ReorderInput>, #[graphql(name = "pageId")] page_id: ID,
    ) -> Result<GqlPageReorderAttributeValues> {
        let _ = crate::account::require_perm(ctx, "manage_pages").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let aid = saleor_rustify_db::catalog::parse_gid(&attribute_id.0).unwrap_or(-1);
        let pid = saleor_rustify_db::catalog::parse_gid(&page_id.0).unwrap_or(-1);
        // Moves address attribute VALUES (Django's ReorderInput.id on this
        // mutation is the value id, not the attribute id).
        let mv: Vec<(i32, i32)> = moves.iter().filter_map(|m| {
            saleor_rustify_db::catalog::parse_gid(&m.id.0).map(|vid| (vid, m.sort_order.unwrap_or(0)))
        }).collect();
        match saleor_rustify_db::content_writes::reorder_page_attribute_values(db, pid, aid, mv).await {
            Ok(()) => Ok(GqlPageReorderAttributeValues { page: Some(assemble_page(db, pid).await?), errors: vec![] }),
            Err(e) => Ok(GqlPageReorderAttributeValues { page: None, errors: vec![perr(None, e.to_string())] }),
        }
    }

    /// Delete a menu item with its subtree (MPTT range delete, like Django's
    /// collector on the tree).
    async fn menu_item_delete(&self, ctx: &Context<'_>, id: ID) -> Result<GqlMenuItemDelete> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(mid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(GqlMenuItemDelete { menu_item: None, errors: vec![merr(Some("id".into()), "bad menu item id".into())] });
        };
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        use saleor_rustify_db::entities::menu_menuitem::{Column as MCol, Entity as MEnt};
        let Some(m) = MEnt::find_by_id(mid).one(db).await.map_err(|e| Error::new(e.to_string()))? else {
            return Ok(GqlMenuItemDelete { menu_item: None, errors: vec![merr(Some("id".into()), "menu item not found".into())] });
        };
        let existing = menu_item_node(db, mid).await.ok().flatten();
        MEnt::delete_many()
            .filter(MCol::TreeId.eq(m.tree_id))
            .filter(MCol::Lft.gte(m.lft))
            .filter(MCol::Rght.lte(m.rght))
            .exec(db).await.map_err(|e| Error::new(e.to_string()))?;
        Ok(GqlMenuItemDelete { menu_item: existing, errors: vec![] })
    }

    /// Assign storefront navigation menus (Django writes
    /// `site_sitesettings.top/bottom_menu`).
    async fn assign_navigation(
        &self, ctx: &Context<'_>, menu: Option<ID>, #[graphql(name = "navigationType")] navigation_type: gen::NavigationType,
    ) -> Result<GqlAssignNavigation> {
        let _ = crate::account::require_perm(ctx, "manage_menus").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAssignNavigation { menu: None, errors: vec![merr(None, m)] };
        let mid = match menu.as_ref() {
            Some(i) => match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(v) => Some(v),
                None => return Ok(err("bad menu id".into())),
            },
            None => None,
        };
        if let Some(m) = mid {
            use sea_orm::EntityTrait;
            if saleor_rustify_db::entities::menu_menu::Entity::find_by_id(m).one(db).await.map_err(|e| Error::new(e.to_string()))?.is_none() {
                return Ok(err("menu not found".into()));
            }
        }
        use sea_orm::{ActiveModelTrait, EntityTrait, QueryOrder, Set};
        let row = saleor_rustify_db::entities::site_sitesettings::Entity::find()
            .order_by_asc(saleor_rustify_db::entities::site_sitesettings::Column::Id)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("site settings missing"))?;
        {
            let mut am: saleor_rustify_db::entities::site_sitesettings::ActiveModel = row.into();
            match format!("{navigation_type:?}").as_str() {
                "SECONDARY" => am.bottom_menu_id = Set(mid),
                _ => am.top_menu_id = Set(mid),
            }
            am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
        }
        let menu_obj = match mid {
            Some(m) => {
                let row = saleor_rustify_db::entities::menu_menu::Entity::find_by_id(m)
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?;
                row.map(|x| {
                    let mut g = crate::metadata::lit_menu(crate::common::gid("Menu", m), vec![], vec![]);
                    g.name = Some(x.name);
                    g
                })
            }
            None => None,
        };
        Ok(GqlAssignNavigation { menu: menu_obj, errors: vec![] })
    }

    /// Toggle tax exemption on a checkout or order (Django resolves the id
    /// against both tables).
    async fn tax_exemption_manage(&self, ctx: &Context<'_>, id: ID, #[graphql(name = "taxExemption")] tax_exemption: bool) -> Result<GqlTaxExemptionManage> {
        let _ = crate::account::require_perm(ctx, "handle_taxes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlTaxExemptionManage { taxable_object: None, errors: vec![terr_tax(None, m)] };
        let Some(uuid) = crate::common::parse_uuid_gid(&id.0) else {
            return Ok(err("bad id".into()));
        };
        use sea_orm::{ActiveModelTrait, EntityTrait, Set};
        if let Some(co) = saleor_rustify_db::entities::checkout_checkout::Entity::find_by_id(uuid).one(db).await.map_err(|e| Error::new(e.to_string()))? {
            let ch = saleor_rustify_db::catalog::channel_slug_for_id(db, co.channel_id)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let mut am: saleor_rustify_db::entities::checkout_checkout::ActiveModel = co.into();
            am.tax_exemption = Set(tax_exemption);
            am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            let (co2, lines) = saleor_rustify_db::checkout_store::load_checkout(db, uuid).await.map_err(|e| Error::new(e.to_string()))?.ok_or_else(|| Error::new("checkout vanished"))?;
            return Ok(GqlTaxExemptionManage {
                taxable_object: Some(GqlTaxSourceObject::Checkout(crate::checkout::to_gql_checkout(&co2, &lines, &ch))),
                errors: vec![],
            });
        }
        if let Some(row) = saleor_rustify_db::entities::order_order::Entity::find_by_id(uuid).one(db).await.map_err(|e| Error::new(e.to_string()))? {
            let mut am: saleor_rustify_db::entities::order_order::ActiveModel = row.into();
            am.tax_exemption = Set(tax_exemption);
            am.update(db).await.map_err(|e| Error::new(e.to_string()))?;
            let (h, ls) = saleor_rustify_db::order_store::get_order_rows(db, uuid).await.map_err(|e| Error::new(e.to_string()))?.ok_or_else(|| Error::new("order vanished"))?;
            return Ok(GqlTaxExemptionManage {
                taxable_object: Some(GqlTaxSourceObject::Order(Box::new(crate::order::to_gen_order(db, &h, ls).await))),
                errors: vec![],
            });
        }
        Ok(err("no checkout or order with this id".into()))
    }
}

/// Full promotion assembly (details page): dates, description, metadata +
/// rules with channels, gifts, predicates and rewards.
async fn assemble_promotion(
    db: &sea_orm::DatabaseConnection,
    pid: uuid::Uuid,
) -> Result<Option<gen::Promotion>, String> {
    use sea_orm::Statement;
    use sea_orm::ConnectionTrait;
    use std::collections::HashMap;
    let q = |sql: String, params: Vec<sea_orm::Value>| async move {
        db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params)).await
    };
    let prows = q("SELECT id::text AS id, name, description, type, start_date, end_date, metadata, private_metadata, external_reference FROM discount_promotion WHERE id = $1::uuid".into(),
        vec![pid.to_string().into()]).await.map_err(|e| e.to_string())?;
    let Some(prow) = prows.into_iter().next() else { return Ok(None) };
    let rrows = q("SELECT id::text AS id, name, description, catalogue_predicate, order_predicate, reward_type, reward_value_type, reward_value FROM discount_promotionrule WHERE promotion_id = $1::uuid ORDER BY id".into(),
        vec![pid.to_string().into()]).await.map_err(|e| e.to_string())?;
    let rids: Vec<String> = rrows.iter().filter_map(|r| r.try_get::<String>("", "id").ok()).collect();
    // rule channels + gifts, batched
    let mut rchannels: HashMap<String, Vec<gen::Channel>> = HashMap::new();
    let mut rgifts: HashMap<String, Vec<ID>> = HashMap::new();
    if !rids.is_empty() {
        let list = rids.iter().enumerate().map(|(i, _)| format!("${}::uuid", i + 1)).collect::<Vec<_>>().join(", ");
        let params: Vec<sea_orm::Value> = rids.iter().map(|s| s.clone().into()).collect();
        for r in q(format!("SELECT rc.promotionrule_id::text AS rid, c.id, c.slug, c.name, c.currency_code, c.is_active, c.default_country FROM discount_promotionrule_channels rc JOIN channel_channel c ON c.id = rc.channel_id WHERE rc.promotionrule_id IN ({list})"), params.clone())
            .await.map_err(|e| e.to_string())? {
            if let (Ok(rid), Ok(cid)) = (r.try_get::<String>("", "rid"), r.try_get::<i32>("", "id")) {
                let dc = r.try_get::<String>("", "default_country").unwrap_or_else(|_| "US".into());
                let mut c = crate::metadata::lit_channel(crate::common::gid("Channel", cid), vec![], vec![]);
                c.slug = r.try_get::<String>("", "slug").ok();
                c.name = r.try_get::<String>("", "name").ok();
                c.is_active = r.try_get::<bool>("", "is_active").ok();
                c.currency_code = r.try_get::<String>("", "currency_code").ok();
                c.default_country = Some(GqlCountryDisplay { code: dc.clone(), country: crate::common::country_name(&dc) });
                rchannels.entry(rid).or_default().push(c);
            }
        }
        for r in q(format!("SELECT promotionrule_id::text AS rid, productvariant_id FROM discount_promotionrule_gifts WHERE promotionrule_id IN ({list})"), params)
            .await.map_err(|e| e.to_string())? {
            if let (Ok(rid), Ok(vid)) = (r.try_get::<String>("", "rid"), r.try_get::<i32>("", "productvariant_id")) {
                rgifts.entry(rid).or_default().push(ID(crate::common::gid("ProductVariant", vid)));
            }
        }
    }
    let meta = |r: &sea_orm::QueryResult, c: &str| {
        r.try_get::<serde_json::Value>("", c).ok()
            .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
    };
    let rules = rrows.into_iter().filter_map(|r| {
        let rid = r.try_get::<String>("", "id").ok()?;
        let non_empty_json = |col: &str| {
            r.try_get::<Option<serde_json::Value>>("", col)
                .ok()
                .flatten()
                .filter(|v| !v.is_null() && v.as_object().map(|m| !m.is_empty()).unwrap_or(true))
        };
        Some(gen::PromotionRule {
            id: Some(ID(crate::common::gid("PromotionRule", &rid))),
            name: r.try_get::<Option<String>>("", "name").ok().flatten(),
            description: r.try_get::<Option<serde_json::Value>>("", "description").ok().flatten(),
            channels: rchannels.get(&rid).cloned().unwrap_or_default(),
            reward_value: r.try_get::<Option<rust_decimal::Decimal>>("", "reward_value").ok().flatten().map(|d| gen::GenPositiveDecimal(d.to_string())),
            reward_value_type: r.try_get::<Option<String>>("", "reward_value_type").ok().flatten().map(|s| s.to_uppercase()),
            catalogue_predicate: non_empty_json("catalogue_predicate"),
            order_predicate: non_empty_json("order_predicate"),
            reward_type: r.try_get::<Option<String>>("", "reward_type").ok().flatten().map(|s| s.to_uppercase()),
            gift_ids: rgifts.get(&rid).cloned().unwrap_or_default(),
        })
    }).collect();
    Ok(Some(gen::Promotion {
        id: Some(ID(crate::common::gid("Promotion", pid))),
        private_metadata: meta(&prow, "private_metadata"),
        metadata: meta(&prow, "metadata"),
        name: prow.try_get::<String>("", "name").ok(),
        external_reference: prow.try_get::<Option<String>>("", "external_reference").ok().flatten(),
        r#type: prow.try_get::<String>("", "type").ok().map(|t| t.to_uppercase()),
        description: prow.try_get::<Option<serde_json::Value>>("", "description").ok().flatten(),
        start_date: prow.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "start_date").ok().flatten(),
        end_date: prow.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "end_date").ok().flatten(),
        rules,
    }))
}

/// Full channel assembly (list + details). INTERVAL columns are read via
/// raw SQL with Saleor's own unit conversions (Minute scalar as-is,
/// Day = `.days`, Hour = `.seconds // 3600` — see channel/types.py).
async fn assemble_channel(
    db: &sea_orm::DatabaseConnection,
    cid: i32,
) -> Result<Option<gen::Channel>, String> {
    use sea_orm::{ConnectionTrait, Statement};
    let rows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT id, slug, name, is_active, currency_code, default_country, \
                allocation_strategy, metadata, private_metadata, \
                automatically_confirm_all_new_orders, automatically_fulfill_non_shippable_gift_card, \
                expire_orders_after, order_mark_as_paid_strategy, \
                (EXTRACT(EPOCH FROM delete_expired_orders_after)/86400)::int AS del_exp_days, \
                allow_unpaid_orders, default_transaction_flow_strategy, release_funds_for_expired_checkouts, \
                (EXTRACT(EPOCH FROM checkout_ttl_before_releasing_funds)/3600)::int AS ttl_hours, \
                automatically_complete_fully_paid_checkouts, automatic_completion_delay, \
                automatic_completion_cut_off_date, allow_legacy_gift_card_use, \
                EXISTS(SELECT 1 FROM order_order o WHERE o.channel_id = channel_channel.id) AS has_orders \
         FROM channel_channel WHERE id = $1",
        [cid.into()],
    )).await.map_err(|e| e.to_string())?;
    let Some(r) = rows.into_iter().next() else { return Ok(None) };
    let get = |c: &str| r.try_get::<String>("", c).ok();
    let getb = |c: &str| r.try_get::<bool>("", c).ok();
    let geti = |c: &str| r.try_get::<Option<i32>>("", c).ok().flatten();
    let getdt = |c: &str| r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", c).ok().flatten();
    let meta = |c: &str| {
        r.try_get::<serde_json::Value>("", c).ok()
            .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
    };
    let dc = get("default_country").unwrap_or_else(|| "US".into());
    // warehouses via the ChannelWarehouse through-table (uuid ids)
    let mut warehouses = vec![];
    let wrows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT w.id::text AS id, w.name FROM warehouse_channelwarehouse cw \
         JOIN warehouse_warehouse w ON w.id::text = cw.warehouse_id::text \
         WHERE cw.channel_id = $1 ORDER BY cw.sort_order, w.name",
        [cid.into()],
    )).await.map_err(|e| e.to_string())?;
    for w in wrows {
        if let (Ok(wid), Ok(wname)) = (w.try_get::<String>("", "id"), w.try_get::<String>("", "name")) {
            let mut wh = crate::metadata::lit_warehouse(crate::common::gid("Warehouse", &wid), vec![], vec![]);
            wh.name = Some(wname);
            warehouses.push(wh);
        }
    }
    // tax configuration row for this channel (one-to-one in practice)
    let trows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT id, charge_taxes, tax_calculation_strategy, display_gross_prices, prices_entered_with_tax, metadata, private_metadata \
         FROM tax_taxconfiguration WHERE channel_id = $1 LIMIT 1",
        [cid.into()],
    )).await.map_err(|e| e.to_string())?;
    let tax_configuration = trows.into_iter().next().map(|t| {
        let tid: i32 = t.try_get::<i32>("", "id").unwrap_or(0);
        gen::TaxConfiguration {
            id: Some(ID(crate::common::gid("TaxConfiguration", tid))),
            private_metadata: t.try_get::<serde_json::Value>("", "private_metadata").ok()
                .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default(),
            metadata: t.try_get::<serde_json::Value>("", "metadata").ok()
                .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default(),
            channel: None,
            charge_taxes: t.try_get::<bool>("", "charge_taxes").ok(),
            tax_calculation_strategy: t.try_get::<Option<String>>("", "tax_calculation_strategy").ok().flatten(),
            display_gross_prices: t.try_get::<bool>("", "display_gross_prices").ok(),
            prices_entered_with_tax: t.try_get::<bool>("", "prices_entered_with_tax").ok(),
            countries: vec![],
            tax_app_id: None,
            use_weighted_tax_for_shipping: None,
        }
    });
    Ok(Some(gen::Channel {
        id: Some(ID(crate::common::gid("Channel", cid))),
        private_metadata: meta("private_metadata"),
        metadata: meta("metadata"),
        slug: get("slug"),
        name: get("name"),
        is_active: getb("is_active"),
        currency_code: get("currency_code"),
        has_orders: r.try_get::<bool>("", "has_orders").ok(),
        default_country: Some(GqlCountryDisplay { code: dc.clone(), country: crate::common::country_name(&dc) }),
        warehouses,
        // Saleor outputs the enum NAME (PRIORITIZE_HIGH_STOCK); the DB stores
        // the lowercase value — same round-trip class as Promotion.type.
        stock_settings: Some(GqlStockSettings { allocation_strategy: get("allocation_strategy").map(|s| s.to_uppercase().replace('-', "_")).unwrap_or_else(|| "PRIORITIZE_SORTING_ORDER".into()) }),
        order_settings: Some(gen::OrderSettings {
            automatically_confirm_all_new_orders: getb("automatically_confirm_all_new_orders"),
            automatically_fulfill_non_shippable_gift_card: getb("automatically_fulfill_non_shippable_gift_card"),
            expire_orders_after: geti("expire_orders_after").filter(|&m| m > 0),
            mark_as_paid_strategy: get("order_mark_as_paid_strategy").map(|s| s.to_uppercase()),
            delete_expired_orders_after: geti("del_exp_days").filter(|&d| d > 0),
            allow_unpaid_orders: getb("allow_unpaid_orders"),
            include_draft_order_in_voucher_usage: Some(false),
            draft_order_line_price_freeze_period: None,
            use_legacy_line_discount_propagation: Some(true),
        }),
        checkout_settings: Some(gen::CheckoutSettings {
            automatically_complete_fully_paid_checkouts: getb("automatically_complete_fully_paid_checkouts"),
            automatic_completion_delay: geti("automatic_completion_delay"),
            automatic_completion_cut_off_date: getdt("automatic_completion_cut_off_date"),
            allow_legacy_gift_card_use: getb("allow_legacy_gift_card_use"),
            use_legacy_error_flow: Some(true),
        }),
        payment_settings: Some(gen::PaymentSettings {
            default_transaction_flow_strategy: get("default_transaction_flow_strategy").map(|s| s.to_uppercase()),
            release_funds_for_expired_checkouts: getb("release_funds_for_expired_checkouts"),
            checkout_ttl_before_releasing_funds: geti("ttl_hours"),
            checkout_release_funds_cut_off_date: None,
        }),
        tax_configuration,
    }))
}

/// Full shipping-zone assembly (setup banner + zone pages). Countries are a
/// comma-separated column upstream (`US`, `AD,AL,...`) — split, not JSON.
async fn assemble_zone(
    db: &sea_orm::DatabaseConnection,
    zid: i32,
) -> Result<Option<gen::ShippingZone>, String> {
    use sea_orm::{ConnectionTrait, Statement};
    use std::collections::HashMap;
    let q = |sql: String, params: Vec<sea_orm::Value>| async move {
        db.query_all(Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, params)).await
    };
    let zrows = q("SELECT id, name, description, countries, \"default\", metadata, private_metadata FROM shipping_shippingzone WHERE id = $1".into(),
        vec![zid.into()]).await.map_err(|e| e.to_string())?;
    let Some(z) = zrows.into_iter().next() else { return Ok(None) };
    let meta = |c: &str| {
        z.try_get::<serde_json::Value>("", c).ok()
            .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
    };
    let countries: Vec<crate::common::GqlCountryDisplay> = z
        .try_get::<String>("", "countries").unwrap_or_default()
        .split(',').map(|s| s.trim()).filter(|s| !s.is_empty())
        .map(|code| crate::common::GqlCountryDisplay { code: code.to_string(), country: crate::common::country_name(code) })
        .collect();
    // channels of this zone
    let mut channels: Vec<Box<gen::Channel>> = vec![];
    for r in q("SELECT c.id, c.slug, c.name, c.currency_code FROM shipping_shippingzone_channels zc JOIN channel_channel c ON c.id = zc.channel_id WHERE zc.shippingzone_id = $1".into(),
        vec![zid.into()]).await.map_err(|e| e.to_string())? {
        if let Ok(cid) = r.try_get::<i32>("", "id") {
            let mut c = crate::metadata::lit_channel(crate::common::gid("Channel", cid), vec![], vec![]);
            c.slug = r.try_get::<String>("", "slug").ok();
            c.name = r.try_get::<String>("", "name").ok();
            c.currency_code = r.try_get::<String>("", "currency_code").ok();
            channels.push(Box::new(c));
        }
    }
    // warehouses of this zone
    let mut warehouses: Vec<Box<gen::Warehouse>> = vec![];
    for r in q("SELECT w.id::text AS id, w.name FROM warehouse_warehouse_shipping_zones wz JOIN warehouse_warehouse w ON w.id = wz.warehouse_id WHERE wz.shippingzone_id = $1".into(),
        vec![zid.into()]).await.map_err(|e| e.to_string())? {
        if let (Ok(wid), Ok(wname)) = (r.try_get::<String>("", "id"), r.try_get::<String>("", "name")) {
            let mut w = crate::metadata::lit_warehouse(crate::common::gid("Warehouse", &wid), vec![], vec![]);
            w.name = Some(wname);
            warehouses.push(Box::new(w));
        }
    }
    // methods with channel listings (prices)
    let mrows = q("SELECT m.id, m.name, m.description::text AS description, m.type, m.tax_class_id, t.name AS tax_name FROM shipping_shippingmethod m LEFT JOIN tax_taxclass t ON t.id = m.tax_class_id WHERE m.shipping_zone_id = $1 ORDER BY m.id".into(),
        vec![zid.into()]).await.map_err(|e| e.to_string())?;
    let mids: Vec<i32> = mrows.iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
    let mut listings: HashMap<i32, Vec<gen::ShippingMethodChannelListing>> = HashMap::new();
    if !mids.is_empty() {
        let list = (1..=mids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
        for r in q(format!("SELECT l.id, l.shipping_method_id, l.channel_id, l.price_amount, l.minimum_order_price_amount, l.maximum_order_price_amount, l.currency, c.slug, c.name AS cname FROM shipping_shippingmethodchannellisting l JOIN channel_channel c ON c.id = l.channel_id WHERE l.shipping_method_id IN ({list})"),
            mids.iter().map(|i| (*i).into()).collect()).await.map_err(|e| e.to_string())? {
            if let (Ok(_), Ok(mid), Ok(ch)) = (r.try_get::<i32>("", "id"), r.try_get::<i32>("", "shipping_method_id"), r.try_get::<i32>("", "channel_id")) {
                let cur = r.try_get::<String>("", "currency").unwrap_or_else(|_| "USD".into());
                let m = |a: Option<rust_decimal::Decimal>| a.map(|v| crate::common::Money { amount: v.to_string().parse::<f64>().unwrap_or(0.0), currency: cur.clone(), fraction_digits: None });
                let mut c = crate::metadata::lit_channel(crate::common::gid("Channel", ch), vec![], vec![]);
                c.slug = r.try_get::<String>("", "slug").ok();
                c.name = r.try_get::<String>("", "cname").ok();
                c.currency_code = Some(cur.clone());
                listings.entry(mid).or_default().push(gen::ShippingMethodChannelListing {
                    id: r.try_get::<i32>("", "id").ok().map(|lid| ID(crate::common::gid("ShippingMethodChannelListing", lid))),
                    channel: Some(Box::new(c)),
                    maximum_order_price: m(r.try_get::<Option<rust_decimal::Decimal>>("", "maximum_order_price_amount").ok().flatten()),
                    minimum_order_price: m(r.try_get::<Option<rust_decimal::Decimal>>("", "minimum_order_price_amount").ok().flatten()),
                    price: m(r.try_get::<Option<rust_decimal::Decimal>>("", "price_amount").ok().flatten()),
                });
            }
        }
    }
    let mut methods = vec![];
    let mut mutplo: Vec<(rust_decimal::Decimal, String)> = vec![];
    for m in mrows {
        let Ok(mid) = m.try_get::<i32>("", "id") else { continue };
        let mut sm = crate::metadata::lit_shipping_method_type(crate::common::gid("ShippingMethodType", mid), vec![], vec![]);
        sm.name = m.try_get::<String>("", "name").ok();
        sm.description = m.try_get::<Option<String>>("", "description").ok().flatten().map(gen::GenJSONString);
        sm.r#type = m.try_get::<String>("", "type").ok();
        if let Some(tn) = m.try_get::<Option<String>>("", "tax_name").ok().flatten() {
            let mut tc = crate::metadata::lit_tax_class(crate::common::gid("TaxClass", 0), vec![], vec![]);
            tc.name = Some(tn);
            sm.tax_class = Some(tc);
        }
        sm.channel_listings = listings.get(&mid).cloned().unwrap_or_default();
        for l in &sm.channel_listings {
            if let Some(p) = l.price.as_ref().and_then(|x| x.amount.to_string().parse::<rust_decimal::Decimal>().ok()) {
                mutplo.push((p, l.price.as_ref().map(|x| x.currency.clone()).unwrap_or_else(|| "USD".into())));
            }
        }
        methods.push(sm);
    }
    let price_range = if mutplo.is_empty() { None } else {
        mutplo.sort_by(|a, b| a.0.cmp(&b.0));
        let (lo, lc) = mutplo.first().cloned().unwrap();
        let (hi, _) = mutplo.last().cloned().unwrap();
        Some(gen::MoneyRange {
            start: Some(crate::common::Money { amount: lo.to_string().parse::<f64>().unwrap_or(0.0), currency: lc.clone(), fraction_digits: None }),
            stop: Some(crate::common::Money { amount: hi.to_string().parse::<f64>().unwrap_or(0.0), currency: lc, fraction_digits: None }),
        })
    };
    Ok(Some(gen::ShippingZone {
        id: Some(ID(crate::common::gid("ShippingZone", zid))),
        private_metadata: meta("private_metadata"),
        metadata: meta("metadata"),
        name: z.try_get::<String>("", "name").ok(),
        default: z.try_get::<bool>("", "default").ok(),
        price_range,
        countries,
        shipping_methods: methods,
        warehouses,
        channels,
        description: z.try_get::<String>("", "description").ok(),
    }))
}

/// Minimal user object for gift-card relations (id/email/names only).
async fn gc_users(
    db: &sea_orm::DatabaseConnection,
    ids: &[i32],
) -> std::collections::HashMap<i32, gen::User> {
    use sea_orm::{ConnectionTrait, Statement};
    let mut out = std::collections::HashMap::new();
    if ids.is_empty() {
        return out;
    }
    let list = (1..=ids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
    let rows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        format!("SELECT id, email, first_name, last_name FROM account_user WHERE id IN ({list})"),
        ids.iter().map(|i| (*i).into()).collect::<Vec<sea_orm::Value>>(),
    )).await.unwrap_or_default();
    for r in rows {
        if let (Ok(uid), Ok(email)) = (r.try_get::<i32>("", "id"), r.try_get::<String>("", "email")) {
            let mut u = crate::metadata::lit_user(crate::common::gid("User", uid), vec![], vec![]);
            u.email = Some(email);
            u.first_name = Some(r.try_get::<String>("", "first_name").unwrap_or_default());
            u.last_name = Some(r.try_get::<String>("", "last_name").unwrap_or_default());
            out.insert(uid, u);
        }
    }
    out
}

/// Full gift-card details (dashboard GiftCardData + events).
pub(crate) async fn assemble_gift_card(
    db: &sea_orm::DatabaseConnection,
    gid_int: i32,
) -> Result<Option<gen::GiftCard>, String> {
    use sea_orm::{ConnectionTrait, Statement};
    use std::collections::HashMap;
    let rows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT id, code, created_at, last_used_on, is_active, initial_balance_amount, \
                current_balance_amount, currency, app_id, created_by_id, created_by_email, \
                expiry_date, metadata, private_metadata, product_id, assigned_to_id, \
                assigned_to_email FROM giftcard_giftcard WHERE id = $1",
        [gid_int.into()],
    )).await.map_err(|e| e.to_string())?;
    let Some(r) = rows.into_iter().next() else { return Ok(None) };
    let meta = |c: &str| {
        r.try_get::<serde_json::Value>("", c).ok()
            .map(|v| crate::common::json_to_metadata_items(&v)).unwrap_or_default()
    };
    let money = |a: rust_decimal::Decimal, cur: String| crate::common::Money { amount: a.to_string().parse::<f64>().unwrap_or(0.0), currency: cur, fraction_digits: None };
    let cur = r.try_get::<String>("", "currency").unwrap_or_else(|_| "USD".into());
    let code: String = r.try_get::<String>("", "code").unwrap_or_default();
    let last4: String = code.chars().rev().take(4).collect::<String>().chars().rev().collect();
    // users + product + tags, batched
    let mut uids: Vec<i32> = vec![];
    for c in ["created_by_id", "assigned_to_id"] {
        if let Some(u) = r.try_get::<Option<i32>>("", c).ok().flatten() {
            uids.push(u);
        }
    }
    let pid = r.try_get::<Option<i32>>("", "product_id").ok().flatten();
    let mut product = None;
    if let Some(p) = pid {
        let prows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id, name FROM product_product WHERE id = $1",
            [p.into()],
        )).await.map_err(|e| e.to_string())?;
        if let Some(pr) = prows.into_iter().next() {
            let mut pp = crate::metadata::lit_product(crate::common::gid("Product", p), vec![], vec![]);
            pp.name = pr.try_get::<String>("", "name").ok();
            product = Some(pp);
        }
    }
    let mut tags = vec![];
    for t in db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT t.id, t.name FROM giftcard_giftcard_tags gt JOIN giftcard_giftcardtag t ON t.id = gt.giftcardtag_id WHERE gt.giftcard_id = $1",
        [gid_int.into()],
    )).await.map_err(|e| e.to_string())? {
        if let (Ok(tid), Ok(tname)) = (t.try_get::<i32>("", "id"), t.try_get::<String>("", "name")) {
            tags.push(gen::GiftCardTag { id: Some(ID(crate::common::gid("GiftCardTag", tid))), name: Some(tname) });
        }
    }
    // events with JSON parameters (Saleor resolvers read `parameters.*`)
    let erows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT id, date, type, parameters, app_id, user_id, order_id FROM giftcard_giftcardevent WHERE gift_card_id = $1 ORDER BY date, id",
        [gid_int.into()],
    )).await.map_err(|e| e.to_string())?;
    // users/apps/orders referenced by events
    let mut euids: Vec<i32> = uids.clone();
    let mut eappids: Vec<i32> = vec![];
    let mut eoids: Vec<String> = vec![];
    let mut evs: Vec<(i32, Option<chrono::DateTime<chrono::Utc>>, String, serde_json::Value, Option<i32>, Option<i32>, Option<String>)> = vec![];
    for e in &erows {
        let eid: i32 = match e.try_get::<i32>("", "id") { Ok(v) => v, Err(_) => continue };
        let params: serde_json::Value = e.try_get::<serde_json::Value>("", "parameters").unwrap_or(serde_json::Value::Null);
        let get_int = |k: &str| params.get(k).and_then(|v| v.as_i64()).map(|v| v as i32);
        if let Some(u) = e.try_get::<Option<i32>>("", "user_id").ok().flatten() { euids.push(u); }
        if let Some(a) = e.try_get::<Option<i32>>("", "app_id").ok().flatten() { eappids.push(a); }
        for k in ["assigned_to_id", "previous_assigned_to_id"] {
            if let Some(u) = get_int(k) { euids.push(u); }
        }
        if let Some(o) = e.try_get::<Option<uuid::Uuid>>("", "order_id").ok().flatten() {
            eoids.push(o.to_string());
        }
        evs.push((eid,
            e.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "date").ok().flatten(),
            e.try_get::<String>("", "type").unwrap_or_default(),
            params,
            e.try_get::<Option<i32>>("", "user_id").ok().flatten(),
            e.try_get::<Option<i32>>("", "app_id").ok().flatten(),
            e.try_get::<Option<uuid::Uuid>>("", "order_id").ok().flatten().map(|u| u.to_string())));
    }
    // The gift card's own app also needs resolving (GiftCard.app).
    if let Some(a) = r.try_get::<Option<i32>>("", "app_id").ok().flatten() {
        eappids.push(a);
    }
    euids.sort_unstable();
    euids.dedup();
    let users = gc_users(db, &euids).await;
    let mut apps: HashMap<i32, gen::App> = HashMap::new();
    if !eappids.is_empty() {
        eappids.sort_unstable();
        eappids.dedup();
        let list = (1..=eappids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
        for a in db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT id, name FROM app_app WHERE removed_at IS NULL AND id IN ({list})"),
            eappids.iter().map(|i| (*i).into()).collect::<Vec<sea_orm::Value>>(),
        )).await.map_err(|e| e.to_string())? {
            if let (Ok(aid), Ok(aname)) = (a.try_get::<i32>("", "id"), a.try_get::<String>("", "name")) {
                let mut app = crate::metadata::lit_app(crate::common::gid("App", aid), vec![], vec![]);
                app.name = Some(aname);
                apps.insert(aid, app);
            }
        }
    }
    let mut onums: HashMap<String, i32> = HashMap::new();
    if !eoids.is_empty() {
        let list = eoids.iter().enumerate().map(|(i, _)| format!("${}::uuid", i + 1)).collect::<Vec<_>>().join(", ");
        for o in db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT id::text AS id, number FROM order_order WHERE id IN ({list})"),
            eoids.iter().map(|s| s.clone().into()).collect::<Vec<sea_orm::Value>>(),
        )).await.map_err(|e| e.to_string())? {
            if let (Ok(oid), Ok(num)) = (o.try_get::<String>("", "id"), o.try_get::<i32>("", "number")) {
                onums.insert(oid, num);
            }
        }
    }
    let mnode = |o: &serde_json::Value, cur: &str| {
        o.as_str().and_then(|s| s.parse::<rust_decimal::Decimal>().ok())
            .or_else(|| o.as_f64().and_then(|f| rust_decimal::Decimal::from_f64_retain(f)))
            .map(|d| money(d, cur.to_string()))
    };
    let mut events = vec![];
    for (eid, edate, etype, params, euid, eaid, eoid) in &evs {
        let bal = params.get("balance");
        let bal_cur = bal.and_then(|b| b.get("currency")).and_then(|c| c.as_str()).unwrap_or(&cur).to_string();
        let get_bal = |k: &str| bal.and_then(|b| b.get(k)).and_then(|v| mnode(v, &bal_cur));
        let asg = if etype.eq_ignore_ascii_case("ASSIGNED_TO_USER") || etype.eq_ignore_ascii_case("UNASSIGNED_FROM_USER") {
            Some(gen::GiftCardEventAssignment {
                old_assigned_to: params.get("previous_assigned_to_id").and_then(|v| v.as_i64()).map(|v| v as i32)
                    .and_then(|u| users.get(&u)).map(|u| Box::new(u.clone())),
                current_assigned_to: params.get("assigned_to_id").and_then(|v| v.as_i64()).map(|v| v as i32)
                    .and_then(|u| users.get(&u)).map(|u| Box::new(u.clone())),
                old_assigned_to_email: params.get("previous_assigned_to_email").and_then(|v| v.as_str()).map(|s| s.to_string()),
                current_assigned_to_email: params.get("assigned_to_email").and_then(|v| v.as_str()).map(|s| s.to_string()),
            })
        } else { None };
        let parse_day = |k: &str| {
            params.get(k).and_then(|v| v.as_str())
                .and_then(|s| chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").ok())
                .map(|d| crate::common::GqlDate(d.format("%Y-%m-%d").to_string()))
        };
        events.push(gen::GiftCardEvent {
            id: Some(ID(crate::common::gid("GiftCardEvent", eid))),
            date: edate.clone(),
            r#type: Some(etype.to_uppercase()),
            user: euid.and_then(|u| users.get(&u)).map(|u| Box::new(u.clone())),
            app: eaid.and_then(|a| apps.get(&a)).cloned(),
            message: params.get("message").and_then(|v| v.as_str()).map(|s| s.to_string()),
            email: params.get("email").and_then(|v| v.as_str()).map(|s| s.to_string()),
            order_id: eoid.clone().map(|o| ID(crate::common::gid("Order", o))),
            order_number: eoid.clone().and_then(|o| onums.get(&o)).map(|n| n.to_string()),
            tags: params.get("tags").and_then(|v| v.as_array()).map(|a| a.iter().filter_map(|x| x.as_str().map(|s| s.to_string())).collect()), 
            old_tags: params.get("old_tags").and_then(|v| v.as_array()).map(|a| a.iter().filter_map(|x| x.as_str().map(|s| s.to_string())).collect()),
            balance: bal.map(|_| gen::GiftCardEventBalance {
                initial_balance: get_bal("initial_balance"),
                current_balance: get_bal("current_balance"),
                old_initial_balance: get_bal("old_initial_balance"),
                old_current_balance: get_bal("old_current_balance"),
            }),
            assigned_to: asg,
            expiry_date: parse_day("expiry_date"),
            old_expiry_date: parse_day("old_expiry_date"),
        });
    }
    let to_dt = |c: &str| r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", c).ok().flatten();
    let exp: Option<crate::common::GqlDate> = r.try_get::<Option<chrono::NaiveDate>>("", "expiry_date").ok().flatten()
        .map(|d| crate::common::GqlDate(d.format("%Y-%m-%d").to_string()));
    // bought-in channel: BOUGHT event -> order -> channel slug (Saleor parity)
    let bought_oid: Option<String> = evs.iter()
        .find(|(_, _, t, _, _, _, _)| t.eq_ignore_ascii_case("BOUGHT"))
        .and_then(|(_, _, _, _, _, _, o)| o.clone());
    let mut bought_in_channel = None;
    if let Some(oid) = bought_oid {
        let corows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT c.slug FROM order_order o JOIN channel_channel c ON c.id = o.channel_id WHERE o.id = $1::uuid",
            [oid.into()],
        )).await.map_err(|e| e.to_string())?;
        bought_in_channel = corows.into_iter().next().and_then(|r| r.try_get::<String>("", "slug").ok());
    }
    Ok(Some(gen::GiftCard {
        id: Some(ID(crate::common::gid("GiftCard", gid_int))),
        private_metadata: meta("private_metadata"),
        metadata: meta("metadata"),
        display_code: Some(last4.clone()),
        last4_code_chars: Some(last4),
        code: Some(code),
        created: to_dt("created_at"),
        created_by: r.try_get::<Option<i32>>("", "created_by_id").ok().flatten().and_then(|u| users.get(&u)).cloned().map(Box::new),
        created_by_email: r.try_get::<Option<String>>("", "created_by_email").ok().flatten(),
        assigned_to: r.try_get::<Option<i32>>("", "assigned_to_id").ok().flatten().and_then(|u| users.get(&u)).cloned().map(Box::new),
        assigned_to_email: r.try_get::<Option<String>>("", "assigned_to_email").ok().flatten(),
        last_used_on: to_dt("last_used_on"),
        expiry_date: exp,
        app: r.try_get::<Option<i32>>("", "app_id").ok().flatten().and_then(|a| apps.get(&a)).cloned(),
        product,
        events,
        tags,
        bought_in_channel,
        is_active: r.try_get::<bool>("", "is_active").ok(),
        initial_balance: r.try_get::<rust_decimal::Decimal>("", "initial_balance_amount").ok().map(|d| money(d, cur.clone())),
        current_balance: r.try_get::<rust_decimal::Decimal>("", "current_balance_amount").ok().map(|d| money(d, cur.clone())),
    }))
}
