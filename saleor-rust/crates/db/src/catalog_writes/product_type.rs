//! Product type writes and attribute bindings.

use sea_orm::{
    ActiveModelTrait, ColumnTrait, DatabaseConnection, EntityTrait, QueryFilter, Set,
    TransactionTrait,
};
use serde_json::json;

use crate::{DbError, Result};

/// Create a product type with attribute links (Django `productTypeCreate`).
#[allow(clippy::too_many_arguments)]
pub async fn create_product_type(
    db: &DatabaseConnection,
    name: Option<String>,
    slug: Option<String>,
    kind: &str,
    has_variants: bool,
    is_shipping_required: bool,
    is_digital: bool,
    weight_kg: Option<f64>,
    product_attributes: &[i32],
    variant_attributes: &[i32],
) -> Result<i32> {
    use crate::entities::{
        attribute_attributeproduct, attribute_attributevariant, product_producttype,
    };
    let name = name.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).ok_or_else(|| DbError::Catalog("name is required".into()))?;
    let slug = match slug {
        Some(s) => {
            let s = s.trim().to_string();
            if s.is_empty() { crate::attribute_writes::slugify(&name) } else { s }
        }
        None => crate::attribute_writes::slugify(&name),
    };
    if kind != "normal" && kind != "gift_card" {
        return Err(DbError::Catalog("kind must be normal or gift_card".into()));
    }
    if weight_kg.is_some_and(|w| w < 0.0 || !w.is_finite()) {
        return Err(DbError::Catalog("Product type cannot have negative weight.".into()));
    }
    let txn = db.begin().await?;
    if product_producttype::Entity::find()
        .filter(product_producttype::Column::Slug.eq(&slug))
        .one(&txn)
        .await?
        .is_some()
    {
        return Err(DbError::Catalog("product type with this slug already exists".into()));
    }
    let row = product_producttype::ActiveModel {
        name: Set(name),
        has_variants: Set(has_variants),
        is_shipping_required: Set(is_shipping_required),
        weight: Set(weight_kg.unwrap_or(0.0)),
        is_digital: Set(is_digital),
        slug: Set(slug),
        kind: Set(kind.to_string()),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    for (i, aid) in product_attributes.iter().enumerate() {
        attribute_attributeproduct::ActiveModel {
            sort_order: Set(Some(i as i32)),
            attribute_id: Set(*aid),
            product_type_id: Set(row.id),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    for (i, aid) in variant_attributes.iter().enumerate() {
        attribute_attributevariant::ActiveModel {
            sort_order: Set(Some(i as i32)),
            attribute_id: Set(*aid),
            product_type_id: Set(row.id),
            variant_selection: Set(false),
            ..Default::default()
        }
        .insert(&txn)
        .await?;
    }
    txn.commit().await?;
    Ok(row.id)
}

/// Update a product type incl. attribute links (Django `productTypeUpdate`).
#[allow(clippy::too_many_arguments)]
pub async fn update_product_type(
    db: &DatabaseConnection,
    id: i32,
    name: Option<String>,
    slug: Option<String>,
    kind: Option<String>,
    has_variants: Option<bool>,
    is_shipping_required: Option<bool>,
    is_digital: Option<bool>,
    weight_kg: Option<f64>,
    tax_class_id: Option<i32>,
    product_attributes: Option<Vec<i32>>,
    variant_attributes: Option<Vec<i32>>,
) -> Result<()> {
    use crate::entities::{
        attribute_attributeproduct, attribute_attributevariant, product_producttype,
    };
    let txn = db.begin().await?;
    let pt = product_producttype::Entity::find_by_id(id)
        .one(&txn)
        .await?
        .ok_or_else(|| DbError::Catalog(format!("product type {id} not found")))?;
    let mut am: product_producttype::ActiveModel = pt.into();
    if let Some(n) = name {
        if n.trim().is_empty() {
            return Err(DbError::Catalog("name cannot be empty".into()));
        }
        am.name = Set(n.trim().to_string());
    }
    if let Some(s) = slug {
        let s = s.trim().to_string();
        if s.is_empty() {
            return Err(DbError::Catalog("slug cannot be empty".into()));
        }
        // uniqueness
        if product_producttype::Entity::find()
            .filter(product_producttype::Column::Slug.eq(&s))
            .filter(product_producttype::Column::Id.ne(id))
            .one(&txn)
            .await?
            .is_some()
        {
            return Err(DbError::Catalog("product type with this slug already exists".into()));
        }
        am.slug = Set(s);
    }
    if let Some(k) = kind {
        let k = k.trim().to_lowercase();
        if k != "normal" && k != "gift_card" {
            return Err(DbError::Catalog("kind must be normal or gift_card".into()));
        }
        am.kind = Set(k);
    }
    if let Some(x) = has_variants {
        am.has_variants = Set(x);
    }
    if let Some(x) = is_shipping_required {
        am.is_shipping_required = Set(x);
    }
    if let Some(tc) = tax_class_id {
        am.tax_class_id = Set(Some(tc));
    }
    if let Some(x) = is_digital {
        am.is_digital = Set(x);
    }
    if let Some(w) = weight_kg {
        if w < 0.0 || !w.is_finite() {
            return Err(DbError::Catalog("Product type cannot have negative weight.".into()));
        }
        am.weight = Set(w);
    }
    am.update(&txn).await?;
    if let Some(attrs) = product_attributes {
        attribute_attributeproduct::Entity::delete_many()
            .filter(attribute_attributeproduct::Column::ProductTypeId.eq(id))
            .exec(&txn)
            .await?;
        for (i, aid) in attrs.iter().enumerate() {
            attribute_attributeproduct::ActiveModel {
                sort_order: Set(Some(i as i32)),
                attribute_id: Set(*aid),
                product_type_id: Set(id),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    if let Some(attrs) = variant_attributes {
        attribute_attributevariant::Entity::delete_many()
            .filter(attribute_attributevariant::Column::ProductTypeId.eq(id))
            .exec(&txn)
            .await?;
        for (i, aid) in attrs.iter().enumerate() {
            attribute_attributevariant::ActiveModel {
                sort_order: Set(Some(i as i32)),
                attribute_id: Set(*aid),
                product_type_id: Set(id),
                variant_selection: Set(false),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    txn.commit().await?;
    Ok(())
}

/// Delete a product type (Django `productTypeDelete`): cascades products,
/// variants, file attribute values, and draft order lines; preserves non-draft
/// order lines by unlinking `variant_id`.
pub async fn delete_product_type(db: &DatabaseConnection, id: i32) -> Result<()> {
    use sea_orm::{ConnectionTrait, DatabaseBackend, QuerySelect, Statement};
    use crate::entities::{
        attribute_attributeproduct, attribute_attributevariant, product_product,
        product_producttype,
    };
    let txn = db.begin().await?;
    if product_producttype::Entity::find_by_id(id).one(&txn).await?.is_none() {
        return Err(DbError::Catalog(format!("product type {id} not found")));
    }
    let pids: Vec<i32> = product_product::Entity::find()
        .select_only()
        .column(product_product::Column::Id)
        .filter(product_product::Column::ProductTypeId.eq(id))
        .into_tuple()
        .all(&txn)
        .await?;
    if !pids.is_empty() {
        let pid_list = pids
            .iter()
            .map(|p| p.to_string())
            .collect::<Vec<_>>()
            .join(",");
        // 1. Collect file-type attribute value IDs attached to these products or their variants
        //    so we can remove those orphan AttributeValue rows (Saleor signal parity).
        let sql_collect_file_vals = format!(
            "SELECT DISTINCT av.id FROM attribute_attributevalue av \
             JOIN attribute_attribute a ON a.id = av.attribute_id \
             WHERE a.input_type = 'file' AND ( \
               av.id IN (SELECT value_id FROM attribute_assignedproductattributevalue WHERE product_id IN ({pid_list})) \
               OR av.id IN ( \
                 SELECT avv.value_id FROM attribute_assignedvariantattributevalue avv \
                 JOIN attribute_assignedvariantattribute ava ON ava.id = avv.assignment_id \
                 JOIN product_productvariant pv ON pv.id = ava.variant_id \
                 WHERE pv.product_id IN ({pid_list}) \
               ) \
             )"
        );
        let file_val_ids: Vec<i32> = txn
            .query_all(Statement::from_string(
                DatabaseBackend::Postgres,
                sql_collect_file_vals,
            ))
            .await?
            .into_iter()
            .filter_map(|r| r.try_get::<i32>("", "id").ok())
            .collect();

        // 2. Delete draft order lines referencing variants of these products;
        //    unlink variant_id on non-draft order lines so order history survives.
        txn.execute(Statement::from_string(
            DatabaseBackend::Postgres,
            format!(
                "DELETE FROM order_orderline ol \
                 USING product_productvariant pv, order_order o \
                 WHERE ol.variant_id = pv.id AND ol.order_id = o.id \
                 AND pv.product_id IN ({pid_list}) AND o.status = 'draft'"
            ),
        ))
        .await?;
        txn.execute(Statement::from_string(
            DatabaseBackend::Postgres,
            format!(
                "UPDATE order_orderline SET variant_id = NULL \
                 WHERE variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"
            ),
        ))
        .await?;

        // Collect variant IDs so we can clean referencing attribute values too.
        let vids: Vec<i32> = txn
            .query_all(Statement::from_sql_and_values(
                DatabaseBackend::Postgres,
                "SELECT id FROM product_productvariant WHERE product_id = ANY($1)",
                [pids.clone().into()],
            ))
            .await?
            .into_iter()
            .filter_map(|r| r.try_get::<i32>("", "id").ok())
            .collect();
        super::common::delete_ref_attribute_values_tx(&txn, "reference_variant_id", &vids).await?;
        super::common::delete_ref_attribute_values_tx(&txn, "reference_product_id", &pids).await?;

        // 3. Remove dependent product/variant rows cleanly inside the same transaction.
        for stmt in [
            format!("UPDATE product_product SET default_variant_id = NULL WHERE id IN ({pid_list})"),
            format!("UPDATE giftcard_giftcard SET product_id = NULL WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM discount_voucher_products WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM discount_voucher_variants WHERE productvariant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM shipping_shippingmethod_excluded_products WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM thumbnail_thumbnail WHERE product_media_id IN (SELECT id FROM product_productmedia WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM discount_promotionrule_gifts WHERE productvariant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM discount_promotionrule_variants WHERE productvariant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM warehouse_reservation WHERE checkout_line_id IN (SELECT id FROM checkout_checkoutline WHERE variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list})))"),
            format!("DELETE FROM discount_checkoutlinediscount WHERE line_id IN (SELECT id FROM checkout_checkoutline WHERE variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list})))"),
            format!("DELETE FROM checkout_checkoutline WHERE variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM product_variantchannellistingpromotionrule WHERE variant_channel_listing_id IN (SELECT l.id FROM product_productvariantchannellisting l JOIN product_productvariant v ON v.id = l.variant_id WHERE v.product_id IN ({pid_list}))"),
            format!("DELETE FROM warehouse_preorderallocation WHERE product_variant_channel_listing_id IN (SELECT l.id FROM product_productvariantchannellisting l JOIN product_productvariant v ON v.id = l.variant_id WHERE v.product_id IN ({pid_list}))"),
            format!("DELETE FROM warehouse_preorderreservation WHERE product_variant_channel_listing_id IN (SELECT l.id FROM product_productvariantchannellisting l JOIN product_productvariant v ON v.id = l.variant_id WHERE v.product_id IN ({pid_list}))"),
            format!("DELETE FROM warehouse_allocation WHERE stock_id IN (SELECT s.id FROM warehouse_stock s JOIN product_productvariant v ON v.id = s.product_variant_id WHERE v.product_id IN ({pid_list}))"),
            format!("DELETE FROM warehouse_reservation WHERE stock_id IN (SELECT s.id FROM warehouse_stock s JOIN product_productvariant v ON v.id = s.product_variant_id WHERE v.product_id IN ({pid_list}))"),
            format!("DELETE FROM warehouse_stock WHERE product_variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM attribute_assignedvariantattributevalue WHERE assignment_id IN (SELECT ava.id FROM attribute_assignedvariantattribute ava JOIN product_productvariant v ON v.id = ava.variant_id WHERE v.product_id IN ({pid_list}))"),
            format!("DELETE FROM attribute_assignedvariantattribute WHERE variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM attribute_assignedproductattributevalue WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM product_variantmedia WHERE variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM product_productvariantchannellisting WHERE variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM product_productvarianttranslation WHERE product_variant_id IN (SELECT id FROM product_productvariant WHERE product_id IN ({pid_list}))"),
            format!("DELETE FROM product_productvariant WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM product_productchannellisting WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM product_collectionproduct WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM product_productmedia WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM product_producttranslation WHERE product_id IN ({pid_list})"),
            format!("DELETE FROM product_product WHERE id IN ({pid_list})"),
        ] {
            txn.execute(Statement::from_string(DatabaseBackend::Postgres, stmt))
                .await?;
        }

        if !file_val_ids.is_empty() {
            // Only delete file AttributeValue rows that are no longer assigned anywhere.
            let orphans: Vec<i32> = txn
                .query_all(Statement::from_sql_and_values(
                    DatabaseBackend::Postgres,
                    "SELECT id FROM attribute_attributevalue av \
                     WHERE av.id = ANY($1) \
                       AND NOT EXISTS (SELECT 1 FROM attribute_assignedproductattributevalue WHERE value_id = av.id) \
                       AND NOT EXISTS (SELECT 1 FROM attribute_assignedvariantattributevalue WHERE value_id = av.id) \
                       AND NOT EXISTS (SELECT 1 FROM attribute_assignedpageattributevalue WHERE value_id = av.id) \
                       AND NOT EXISTS (SELECT 1 FROM attribute_assigneduserattributevalue WHERE value_id = av.id)",
                    [file_val_ids.into()],
                ))
                .await?
                .into_iter()
                .filter_map(|r| r.try_get::<i32>("", "id").ok())
                .collect();
            if !orphans.is_empty() {
                txn.execute(Statement::from_sql_and_values(
                    DatabaseBackend::Postgres,
                    "DELETE FROM attribute_attributevaluetranslation WHERE attribute_value_id = ANY($1)",
                    [orphans.clone().into()],
                ))
                .await?;
                txn.execute(Statement::from_sql_and_values(
                    DatabaseBackend::Postgres,
                    "DELETE FROM attribute_attributevalue WHERE id = ANY($1)",
                    [orphans.into()],
                ))
                .await?;
            }
        }
    }
    txn.execute(Statement::from_sql_and_values(
        DatabaseBackend::Postgres,
        "DELETE FROM attribute_attribute_reference_product_types WHERE producttype_id = $1",
        [id.into()],
    ))
    .await?;
    attribute_attributeproduct::Entity::delete_many()
        .filter(attribute_attributeproduct::Column::ProductTypeId.eq(id))
        .exec(&txn)
        .await?;
    attribute_attributevariant::Entity::delete_many()
        .filter(attribute_attributevariant::Column::ProductTypeId.eq(id))
        .exec(&txn)
        .await?;
    if let Some(pt) = product_producttype::Entity::find_by_id(id).one(&txn).await? {
        let am: product_producttype::ActiveModel = pt.into();
        am.delete(&txn).await?;
    }
    txn.commit().await?;
    Ok(())
}

/// Reorder a type's attributes (Django `productTypeReorderAttributes`).
/// `sort_order` is a relative delta applied to each item's current position in
/// the ordered list (matching Saleor's `perform_reordering`).
pub async fn reorder_type_attributes(
    db: &DatabaseConnection,
    product_type_id: i32,
    variant_scope: bool,
    moves: &[(i32, i32)],
) -> Result<()> {
    use sea_orm::{ConnectionTrait, DatabaseBackend, QuerySelect, Statement};
    use crate::entities::{attribute_attributeproduct, attribute_attributevariant, product_producttype};
    let txn = db.begin().await?;
    let exists = product_producttype::Entity::find_by_id(product_type_id)
        .select_only()
        .column(product_producttype::Column::Id)
        .into_tuple::<i32>()
        .one(&txn)
        .await?
        .is_some();
    if !exists {
        txn.rollback().await?;
        return Err(DbError::Catalog(format!("NOT_FOUND: product type {product_type_id} not found")));
    }
    let table = if variant_scope {
        "attribute_attributevariant"
    } else {
        "attribute_attributeproduct"
    };
    let rows = txn
        .query_all(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            format!(
                "SELECT attribute_id FROM {table} \
                 WHERE product_type_id = $1 \
                 ORDER BY sort_order ASC NULLS LAST, id ASC \
                 FOR UPDATE"
            ),
            [product_type_id.into()],
        ))
        .await?;
    let mut order: Vec<i32> = rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "attribute_id").ok())
        .collect();
    for (attr_id, delta) in moves {
        let Some(pos) = order.iter().position(|id| id == attr_id) else {
            txn.rollback().await?;
            return Err(DbError::Catalog(format!(
                "NOT_FOUND: attribute {attr_id} is not assigned to product type {product_type_id}"
            )));
        };
        let item = order.remove(pos);
        let new_pos = (pos as isize + *delta as isize).clamp(0, order.len() as isize) as usize;
        order.insert(new_pos, item);
    }
    for (idx, attr_id) in order.into_iter().enumerate() {
        if variant_scope {
            attribute_attributevariant::Entity::update_many()
                .col_expr(
                    attribute_attributevariant::Column::SortOrder,
                    sea_orm::sea_query::Expr::value(Some(idx as i32)),
                )
                .filter(attribute_attributevariant::Column::ProductTypeId.eq(product_type_id))
                .filter(attribute_attributevariant::Column::AttributeId.eq(attr_id))
                .exec(&txn)
                .await?;
        } else {
            attribute_attributeproduct::Entity::update_many()
                .col_expr(
                    attribute_attributeproduct::Column::SortOrder,
                    sea_orm::sea_query::Expr::value(Some(idx as i32)),
                )
                .filter(attribute_attributeproduct::Column::ProductTypeId.eq(product_type_id))
                .filter(attribute_attributeproduct::Column::AttributeId.eq(attr_id))
                .exec(&txn)
                .await?;
        }
    }
    txn.commit().await?;
    Ok(())
}

pub async fn bulk_delete_product_types(db: &DatabaseConnection, ids: &[i32]) -> Result<i32> {
    let mut n = 0;
    for id in ids {
        if delete_product_type(db, *id).await.is_ok() {
            n += 1;
        }
    }
    Ok(n)
}
