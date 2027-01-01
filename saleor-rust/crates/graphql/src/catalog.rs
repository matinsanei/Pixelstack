//! Catalog GraphQL: products + variants (read path the Dashboard lists).

use async_graphql::*;

use crate::{common::*, context::GqlContext, gen, metadata};

#[derive(SimpleObject, Clone)]
pub struct GqlProductEdge {
    pub node: gen::Product,
    pub cursor: String,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductCountableConnection")]
pub struct GqlProductConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlProductEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: crate::common::PageInfo,
}

#[derive(Default)]
pub struct CatalogQuery;

/// Empty connection (where-branch matched nothing — Saleor returns empty, not error).
fn empty_connection() -> GqlProductConnection {
    GqlProductConnection {
        total_count: Some(0),
        edges: vec![],
        page_info: crate::common::PageInfo {
            has_next_page: false,
            has_previous_page: false,
            start_cursor: None,
            end_cursor: None,
        },
    }
}

/// Resolve the storefront `channel` argument like Saleor:
/// - an explicit slug must exist (unknown slug = no results, never a fallback);
/// - an omitted channel uses the shop default channel, which must exist.
///   `Ok(None)` means "no such channel"; the caller returns an empty result.
async fn resolve_storefront_channel(
    db: &sea_orm::DatabaseConnection,
    channel: Option<&str>,
) -> Result<Option<String>> {
    match channel.map(str::trim).filter(|s| !s.is_empty()) {
        Some(slug) => Ok(saleor_rustify_db::catalog::channel_by_slug(db, slug)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .map(|_| slug.to_string())),
        None => {
            let def = saleor_rustify_db::catalog::fallback_channel_slug();
            if saleor_rustify_db::catalog::channel_by_slug(db, &def)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some()
            {
                return Ok(Some(def));
            }
            // Match Saleor `get_default_channel()`: when exactly one channel
            // exists in the DB, use it even if its slug isn't `default-channel`.
            use sea_orm::{EntityTrait, QuerySelect};
            let slugs: Vec<String> = saleor_rustify_db::entities::channel_channel::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::channel_channel::Column::Slug)
                .limit(2)
                .into_tuple::<String>()
                .all(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if slugs.len() == 1 {
                return Ok(Some(slugs[0].clone()));
            }
            Err(Error::new("A default channel does not exist."))
        }
    }
}

/// Dashboard IDs are plain ints (ours) or Saleor global IDs — both resolve.
pub(crate) fn gid_vec(ids: Option<Vec<ID>>) -> Vec<i32> {
    ids.unwrap_or_default()
        .into_iter()
        .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
        .collect()
}

pub(crate) fn gid_filter(f: Option<gen::GlobalIDFilterInput>) -> Vec<i32> {
    let mut out = vec![];
    if let Some(ff) = f {
        if let Some(eq) = ff.eq {
            out.extend(saleor_rustify_db::catalog::parse_gid(&eq.0));
        }
        out.extend(
            ff.one_of
                .unwrap_or_default()
                .into_iter()
                .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)),
        );
    }
    out
}

pub(crate) fn str_filter(f: Option<gen::StringFilterInput>) -> (Option<String>, Vec<String>) {
    match f {
        None => (None, vec![]),
        Some(ff) => (ff.eq, ff.one_of.unwrap_or_default()),
    }
}

/// Merge one where-level's flat fields (no AND/OR) into the DB filter.
pub(crate) fn merge_where_flat(
    f: &mut saleor_rustify_db::catalog::ProductListFilter,
    w: &gen::ProductWhereInput,
) {
    f.ids.extend(gid_vec(w.ids.clone()));
    let (neq, none_of) = str_filter(w.name.clone());
    if neq.is_some() {
        f.name_eq = neq;
    }
    f.name_one_of.extend(none_of);
    let (seq, sone_of) = str_filter(w.slug.clone());
    if seq.is_some() {
        f.slug_eq = seq;
    }
    f.slug_one_of.extend(sone_of);
    f.product_type_ids
        .extend(gid_filter(w.product_type.clone()));
    f.category_ids.extend(gid_filter(w.category.clone()));
    f.collection_ids.extend(gid_filter(w.collection.clone()));
    if w.is_published.is_some() {
        f.is_published = w.is_published;
    }
    if w.has_category.is_some() {
        f.has_category = w.has_category;
    }
}

/// Translate the deprecated `ProductFilterInput` (+ free search) into the DB
/// filter. Shared by the `products` list and the FILTER export scope (same
/// supported subset, same accepted-ignored gaps: price/attribute/stock/date/
//// metadata sub-filters).
pub(crate) fn product_list_filter(
    filter: Option<&gen::ProductFilterInput>,
    search: Option<String>,
) -> saleor_rustify_db::catalog::ProductListFilter {
    let mut f = saleor_rustify_db::catalog::ProductListFilter::default();
    if let Some(flt) = filter {
        f.ids.extend(gid_vec(flt.ids.clone()));
        f.slugs.extend(flt.slugs.clone().unwrap_or_default());
        f.collection_ids.extend(gid_vec(flt.collections.clone()));
        f.category_ids.extend(gid_vec(flt.categories.clone()));
        f.product_type_ids
            .extend(gid_vec(flt.product_types.clone()));
        if flt.is_published.is_some() {
            f.is_published = flt.is_published;
        }
        if flt.has_category.is_some() {
            f.has_category = flt.has_category;
        }
        if f.search.is_none() {
            f.search = flt.search.clone();
        }
    }
    if f.search.is_none() {
        f.search = search;
    }
    f
}

/// Target entity for assigned-attribute SQL filtering.
#[derive(Clone, Copy)]
enum AttrTarget {
    Product,
    Variant,
    User,
}

/// Build `EXISTS (...)` against `attribute_assigned*attributevalue` for a
/// predicate referencing aliases `a` (`attribute_attribute`) and `av`
/// (`attribute_attributevalue`).
fn attr_exists_sql(target: AttrTarget, outer_alias: &str, pred: &str) -> String {
    match target {
        AttrTarget::Product => format!(
            "(EXISTS (SELECT 1 FROM attribute_assignedproductattributevalue x \
                      JOIN attribute_attributevalue av ON av.id = x.value_id \
                      JOIN attribute_attribute a ON a.id = av.attribute_id \
                      WHERE x.product_id = {outer_alias}.id AND ({pred})) \
              OR EXISTS (SELECT 1 FROM attribute_assignedvariantattributevalue x \
                      JOIN product_productvariant pv ON pv.id = x.variant_id \
                      JOIN attribute_attributevalue av ON av.id = x.value_id \
                      JOIN attribute_attribute a ON a.id = av.attribute_id \
                      WHERE pv.product_id = {outer_alias}.id AND ({pred})))"
        ),
        AttrTarget::Variant => format!(
            "EXISTS (SELECT 1 FROM attribute_assignedvariantattributevalue x \
                     JOIN attribute_attributevalue av ON av.id = x.value_id \
                     JOIN attribute_attribute a ON a.id = av.attribute_id \
                     WHERE x.variant_id = {outer_alias}.id AND ({pred}))"
        ),
        AttrTarget::User => format!(
            "EXISTS (SELECT 1 FROM attribute_assigneduserattributevalue x \
                     JOIN attribute_attributevalue av ON av.id = x.value_id \
                     JOIN attribute_attribute a ON a.id = av.attribute_id \
                     WHERE x.user_id = {outer_alias}.id AND ({pred}))"
        ),
    }
}

/// Resolve `account_user.id`s matching Saleor `CustomerWhereInput.attributes`.
/// Reuses the shared parameterized `push_assigned_attr_value` compiler so
/// every value/numeric/boolean/date/reference filter matches catalog parity.
pub(crate) async fn user_ids_matching_attrs(
    db: &sea_orm::DatabaseConnection,
    attrs: &[gen::AssignedAttributeWhereInput],
) -> std::result::Result<Vec<i32>, String> {
    if attrs.is_empty() {
        return Ok(vec![]);
    }
    let mut parts: Vec<String> = vec![];
    let mut params: Vec<sea_orm::Value> = vec![];
    for ai in attrs {
        if ai.slug.is_null() {
            return Err("Attribute slug cannot be null.".to_string());
        }
        if ai.value.is_null() {
            return Err("Attribute value cannot be null.".to_string());
        }
        let slug = ai.slug.value().map(String::as_str);
        if let Some(val) = ai.value.value() {
            push_assigned_attr_value(AttrTarget::User, "u", slug, val, &mut parts, &mut params)?;
        } else if let Some(s) = slug {
            params.push(s.to_string().into());
            let p = params.len();
            parts.push(attr_exists_sql(AttrTarget::User, "u", &format!("a.slug = ${p}")));
        } else {
            return Ok(vec![]);
        }
    }
    if parts.is_empty() {
        return Ok(vec![]);
    }
    use sea_orm::{ConnectionTrait, Statement};
    let sql = format!(
        "SELECT u.id FROM account_user u WHERE {}",
        parts.join(" AND ")
    );
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            params,
        ))
        .await
        .map_err(|e| e.to_string())?;
    Ok(rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect())
}

/// Push parameterized SQL predicate for a single reference GlobalID against `av`.
fn ref_gid_pred(raw: &str, params: &mut Vec<sea_orm::Value>) -> String {
    let Some((ty, pk_str)) = crate::common::split_gid(raw) else {
        return "FALSE".to_string();
    };
    let Ok(pk) = pk_str.parse::<i32>() else {
        return "FALSE".to_string();
    };
    let col = match ty.as_str() {
        "Page" => "av.reference_page_id",
        "Product" => "av.reference_product_id",
        "ProductVariant" => "av.reference_variant_id",
        "Category" => "av.reference_category_id",
        "Collection" => "av.reference_collection_id",
        _ => return "FALSE".to_string(),
    };
    params.push(pk.into());
    format!("{col} = ${}", params.len())
}

/// Build SQL clauses for one `ContainsFilterInput` (strictly rejecting `null`).
fn push_contains_filter(
    target: AttrTarget,
    outer_alias: &str,
    slug_pred: Option<&str>,
    cf: &gen::ContainsFilterInput,
    out: &mut Vec<String>,
    params: &mut Vec<sea_orm::Value>,
    mut item_pred: impl FnMut(&str, &mut Vec<sea_orm::Value>) -> String,
    field_name: &str,
) -> std::result::Result<(), String> {
    if cf.contains_any.is_null() {
        return Err(format!("{field_name}.containsAny cannot be null."));
    }
    if cf.contains_all.is_null() {
        return Err(format!("{field_name}.containsAll cannot be null."));
    }
    let wrap = |p: String| match slug_pred {
        Some(sp) => format!("{sp} AND ({p})"),
        None => p,
    };
    if let Some(any) = cf.contains_any.value() {
        if any.is_empty() {
            out.push("FALSE".to_string());
        } else {
            let ors: Vec<String> = any.iter().map(|v| item_pred(v, params)).collect();
            let pred = wrap(ors.join(" OR "));
            out.push(attr_exists_sql(target, outer_alias, &pred));
        }
    }
    if let Some(all) = cf.contains_all.value() {
        if all.is_empty() {
            out.push("FALSE".to_string());
        } else {
            for v in all {
                let pred = wrap(item_pred(v, params));
                out.push(attr_exists_sql(target, outer_alias, &pred));
            }
        }
    }
    Ok(())
}

/// Build SQL clauses for one `AssignedAttributeValueInput`.
fn push_assigned_attr_value(
    target: AttrTarget,
    outer_alias: &str,
    slug: Option<&str>,
    val: &gen::AssignedAttributeValueInput,
    out: &mut Vec<String>,
    params: &mut Vec<sea_orm::Value>,
) -> std::result::Result<(), String> {
    if val.slug.is_null() {
        return Err("Attribute value slug cannot be null.".to_string());
    }
    if val.name.is_null() {
        return Err("Attribute value name cannot be null.".to_string());
    }
    if val.numeric.is_null() {
        return Err("Attribute value numeric cannot be null.".to_string());
    }
    if val.date.is_null() {
        return Err("Attribute value date cannot be null.".to_string());
    }
    if val.date_time.is_null() {
        return Err("Attribute value dateTime cannot be null.".to_string());
    }
    if val.boolean.is_null() {
        return Err("Attribute value boolean cannot be null.".to_string());
    }
    if val.reference.is_null() {
        return Err("Attribute value reference cannot be null.".to_string());
    }
    let slug_pred = slug.map(|s| {
        params.push(s.to_string().into());
        format!("a.slug = ${}", params.len())
    });
    let mut scalar_preds: Vec<String> = vec![];
    if let Some(ref sp) = slug_pred {
        scalar_preds.push(sp.clone());
    }
    if let Some(sf) = val.slug.value() {
        if let Some(eq) = sf.eq.as_ref() {
            params.push(eq.clone().into());
            scalar_preds.push(format!("av.slug = ${}", params.len()));
        }
        if let Some(one_of) = sf.one_of.as_ref() {
            if one_of.is_empty() {
                out.push("FALSE".to_string());
                return Ok(());
            }
            params.push(one_of.clone().into());
            scalar_preds.push(format!("av.slug = ANY(${})", params.len()));
        }
    }
    if let Some(nf) = val.name.value() {
        if let Some(eq) = nf.eq.as_ref() {
            params.push(eq.clone().into());
            scalar_preds.push(format!("av.name = ${}", params.len()));
        }
        if let Some(one_of) = nf.one_of.as_ref() {
            if one_of.is_empty() {
                out.push("FALSE".to_string());
                return Ok(());
            }
            params.push(one_of.clone().into());
            scalar_preds.push(format!("av.name = ANY(${})", params.len()));
        }
    }
    if let Some(df) = val.numeric.value() {
        if let Some(eq) = df.eq.as_ref() {
            let dec = eq
                .0
                .trim()
                .parse::<rust_decimal::Decimal>()
                .map_err(|_| format!("Invalid numeric value: {}", eq.0))?;
            params.push(dec.into());
            scalar_preds.push(format!("av.numeric::numeric = ${}", params.len()));
        }
        if let Some(one_of) = df.one_of.as_ref() {
            if one_of.is_empty() {
                out.push("FALSE".to_string());
                return Ok(());
            }
            let mut ors = Vec::with_capacity(one_of.len());
            for item in one_of {
                let dec = item
                    .0
                    .trim()
                    .parse::<rust_decimal::Decimal>()
                    .map_err(|_| format!("Invalid numeric value: {}", item.0))?;
                params.push(dec.into());
                ors.push(format!("av.numeric::numeric = ${}", params.len()));
            }
            scalar_preds.push(format!("({})", ors.join(" OR ")));
        }
        if let Some(r) = df.range.as_ref() {
            if let Some(gte) = r.gte.as_ref() {
                let dec = gte
                    .0
                    .trim()
                    .parse::<rust_decimal::Decimal>()
                    .map_err(|_| format!("Invalid numeric gte value: {}", gte.0))?;
                params.push(dec.into());
                scalar_preds.push(format!("av.numeric::numeric >= ${}", params.len()));
            }
            if let Some(lte) = r.lte.as_ref() {
                let dec = lte
                    .0
                    .trim()
                    .parse::<rust_decimal::Decimal>()
                    .map_err(|_| format!("Invalid numeric lte value: {}", lte.0))?;
                params.push(dec.into());
                scalar_preds.push(format!("av.numeric::numeric <= ${}", params.len()));
            }
        }
    }
    if let Some(dr) = val.date.value() {
        if let Some(gte) = dr.gte.as_ref() {
            let d = chrono::NaiveDate::parse_from_str(gte.as_str().trim(), "%Y-%m-%d")
                .map_err(|_| format!("Invalid date value: {}", gte.as_str()))?;
            params.push(d.into());
            scalar_preds.push(format!("(av.date_time AT TIME ZONE 'UTC')::date >= ${}", params.len()));
        }
        if let Some(lte) = dr.lte.as_ref() {
            let d = chrono::NaiveDate::parse_from_str(lte.as_str().trim(), "%Y-%m-%d")
                .map_err(|_| format!("Invalid date value: {}", lte.as_str()))?;
            params.push(d.into());
            scalar_preds.push(format!("(av.date_time AT TIME ZONE 'UTC')::date <= ${}", params.len()));
        }
    }
    if let Some(dtr) = val.date_time.value() {
        if let Some(gte) = dtr.gte.as_ref() {
            params.push((*gte).into());
            scalar_preds.push(format!("av.date_time >= ${}", params.len()));
        }
        if let Some(lte) = dtr.lte.as_ref() {
            params.push((*lte).into());
            scalar_preds.push(format!("av.date_time <= ${}", params.len()));
        }
    }
    if let Some(b) = val.boolean.value() {
        params.push((*b).into());
        scalar_preds.push(format!("av.boolean = ${}", params.len()));
    }
    if !scalar_preds.is_empty() {
        out.push(attr_exists_sql(
            target,
            outer_alias,
            &scalar_preds.join(" AND "),
        ));
    }
    if let Some(rf) = val.reference.value() {
        let sp_ref = slug_pred.as_deref();
        if rf.referenced_ids.is_null() {
            return Err("reference.referencedIds cannot be null.".to_string());
        }
        if rf.page_slugs.is_null() {
            return Err("reference.pageSlugs cannot be null.".to_string());
        }
        if rf.product_slugs.is_null() {
            return Err("reference.productSlugs cannot be null.".to_string());
        }
        if rf.product_variant_skus.is_null() {
            return Err("reference.productVariantSkus cannot be null.".to_string());
        }
        if rf.category_slugs.is_null() {
            return Err("reference.categorySlugs cannot be null.".to_string());
        }
        if rf.collection_slugs.is_null() {
            return Err("reference.collectionSlugs cannot be null.".to_string());
        }
        if let Some(cf) = rf.referenced_ids.value() {
            push_contains_filter(
                target,
                outer_alias,
                sp_ref,
                cf,
                out,
                params,
                ref_gid_pred,
                "referencedIds",
            )?;
        }
        if let Some(cf) = rf.page_slugs.value() {
            push_contains_filter(
                target,
                outer_alias,
                sp_ref,
                cf,
                out,
                params,
                |s, ps| {
                    ps.push(s.to_string().into());
                    format!(
                        "EXISTS (SELECT 1 FROM page_page pg WHERE pg.id = av.reference_page_id AND pg.slug = ${})",
                        ps.len()
                    )
                },
                "pageSlugs",
            )?;
        }
        if let Some(cf) = rf.product_slugs.value() {
            push_contains_filter(
                target,
                outer_alias,
                sp_ref,
                cf,
                out,
                params,
                |s, ps| {
                    ps.push(s.to_string().into());
                    format!(
                        "EXISTS (SELECT 1 FROM product_product pr WHERE pr.id = av.reference_product_id AND pr.slug = ${})",
                        ps.len()
                    )
                },
                "productSlugs",
            )?;
        }
        if let Some(cf) = rf.product_variant_skus.value() {
            push_contains_filter(
                target,
                outer_alias,
                sp_ref,
                cf,
                out,
                params,
                |s, ps| {
                    ps.push(s.to_string().into());
                    format!(
                        "EXISTS (SELECT 1 FROM product_productvariant pvr WHERE pvr.id = av.reference_variant_id AND pvr.sku = ${})",
                        ps.len()
                    )
                },
                "productVariantSkus",
            )?;
        }
        if let Some(cf) = rf.category_slugs.value() {
            push_contains_filter(
                target,
                outer_alias,
                sp_ref,
                cf,
                out,
                params,
                |s, ps| {
                    ps.push(s.to_string().into());
                    format!(
                        "EXISTS (SELECT 1 FROM product_category pc WHERE pc.id = av.reference_category_id AND pc.slug = ${})",
                        ps.len()
                    )
                },
                "categorySlugs",
            )?;
        }
        if let Some(cf) = rf.collection_slugs.value() {
            push_contains_filter(
                target,
                outer_alias,
                sp_ref,
                cf,
                out,
                params,
                |s, ps| {
                    ps.push(s.to_string().into());
                    format!(
                        "EXISTS (SELECT 1 FROM product_collection pcl WHERE pcl.id = av.reference_collection_id AND pcl.slug = ${})",
                        ps.len()
                    )
                },
                "collectionSlugs",
            )?;
        }
    }
    Ok(())
}

/// Resolve matching product IDs for a list of `AttributeInput` filters (ANDed).
async fn resolve_product_attr_ids(
    db: &sea_orm::DatabaseConnection,
    attrs: &[gen::AttributeInput],
) -> std::result::Result<std::collections::HashSet<i32>, String> {
    use sea_orm::{ConnectionTrait, Statement};
    let mut conds: Vec<String> = vec![];
    let mut params: Vec<sea_orm::Value> = vec![];
    for ai in attrs {
        let slug = ai.slug.as_deref();
        if let Some(ref val) = ai.value {
            push_assigned_attr_value(AttrTarget::Product, "p", slug, val, &mut conds, &mut params)?;
        } else {
            let mut preds: Vec<String> = vec![];
            if let Some(s) = slug {
                params.push(s.to_string().into());
                preds.push(format!("a.slug = ${}", params.len()));
            }
            if let Some(ref vals) = ai.values {
                if vals.is_empty() {
                    conds.push("FALSE".to_string());
                    continue;
                }
                params.push(vals.clone().into());
                preds.push(format!("av.slug = ANY(${})", params.len()));
            }
            if let Some(ref vr) = ai.values_range {
                if let Some(gte) = vr.gte {
                    params.push(rust_decimal::Decimal::from(gte).into());
                    preds.push(format!("av.numeric::numeric >= ${}", params.len()));
                }
                if let Some(lte) = vr.lte {
                    params.push(rust_decimal::Decimal::from(lte).into());
                    preds.push(format!("av.numeric::numeric <= ${}", params.len()));
                }
            }
            if let Some(ref dr) = ai.date {
                if let Some(ref gte) = dr.gte {
                    let d = chrono::NaiveDate::parse_from_str(gte.as_str().trim(), "%Y-%m-%d")
                        .map_err(|_| format!("Invalid date value: {}", gte.as_str()))?;
                    params.push(d.into());
                    preds.push(format!("(av.date_time AT TIME ZONE 'UTC')::date >= ${}", params.len()));
                }
                if let Some(ref lte) = dr.lte {
                    let d = chrono::NaiveDate::parse_from_str(lte.as_str().trim(), "%Y-%m-%d")
                        .map_err(|_| format!("Invalid date value: {}", lte.as_str()))?;
                    params.push(d.into());
                    preds.push(format!("(av.date_time AT TIME ZONE 'UTC')::date <= ${}", params.len()));
                }
            }
            if let Some(ref dtr) = ai.date_time {
                if let Some(gte) = dtr.gte {
                    params.push(gte.into());
                    preds.push(format!("av.date_time >= ${}", params.len()));
                }
                if let Some(lte) = dtr.lte {
                    params.push(lte.into());
                    preds.push(format!("av.date_time <= ${}", params.len()));
                }
            }
            if let Some(b) = ai.boolean {
                params.push(b.into());
                preds.push(format!("av.boolean = ${}", params.len()));
            }
            if !preds.is_empty() {
                conds.push(attr_exists_sql(AttrTarget::Product, "p", &preds.join(" AND ")));
            }
        }
    }
    let where_sql = if conds.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conds.join(" AND "))
    };
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT p.id FROM product_product p {where_sql}"),
            params,
        ))
        .await
        .map_err(|e| e.to_string())?;
    Ok(rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect())
}

/// Build SQL predicate for `ProductVariantWhereInput` (recursive AND/OR + attributes).
fn build_variant_where_sql(
    w: &gen::ProductVariantWhereInput,
    params: &mut Vec<sea_orm::Value>,
) -> std::result::Result<Option<String>, String> {
    let mut parts: Vec<String> = vec![];
    if let Some(ref wids) = w.ids {
        if wids.is_empty() {
            return Ok(Some("FALSE".to_string()));
        }
        let list: Vec<i32> = wids
            .iter()
            .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .collect();
        if list.is_empty() {
            return Ok(Some("FALSE".to_string()));
        }
        params.push(list.into());
        parts.push(format!("v.id = ANY(${})", params.len()));
    }
    if let Some(ref ext_f) = w.external_reference {
        if let Some(ref eq) = ext_f.eq {
            params.push(eq.clone().into());
            parts.push(format!("v.external_reference = ${}", params.len()));
        }
        if let Some(ref one_of) = ext_f.one_of {
            if one_of.is_empty() {
                return Ok(Some("FALSE".to_string()));
            }
            params.push(one_of.clone().into());
            parts.push(format!("v.external_reference = ANY(${})", params.len()));
        }
    }
    if let Some(ref sku_f) = w.sku {
        if let Some(ref eq) = sku_f.eq {
            params.push(eq.clone().into());
            parts.push(format!("v.sku = ${}", params.len()));
        }
        if let Some(ref one_of) = sku_f.one_of {
            if one_of.is_empty() {
                return Ok(Some("FALSE".to_string()));
            }
            params.push(one_of.clone().into());
            parts.push(format!("v.sku = ANY(${})", params.len()));
        }
    }
    if let Some(ref ua) = w.updated_at {
        if let Some(gte) = ua.gte {
            params.push(gte.into());
            parts.push(format!("v.updated_at >= ${}", params.len()));
        }
        if let Some(lte) = ua.lte {
            params.push(lte.into());
            parts.push(format!("v.updated_at <= ${}", params.len()));
        }
    }
    if let Some(ref attrs) = w.attributes {
        for ai in attrs {
            if ai.slug.is_null() {
                return Err("Attribute slug cannot be null.".to_string());
            }
            if ai.value.is_null() {
                return Err("Attribute value cannot be null.".to_string());
            }
            let slug = ai.slug.value().map(String::as_str);
            if let Some(val) = ai.value.value() {
                push_assigned_attr_value(AttrTarget::Variant, "v", slug, val, &mut parts, params)?;
            } else if let Some(s) = slug {
                params.push(s.to_string().into());
                let p = params.len();
                parts.push(attr_exists_sql(AttrTarget::Variant, "v", &format!("a.slug = ${p}")));
            }
        }
    }
    if let Some(ref ands) = w.and {
        let mut sub_parts = vec![];
        for sub in ands {
            if let Some(s) = build_variant_where_sql(sub, params)? {
                sub_parts.push(format!("({s})"));
            }
        }
        if !sub_parts.is_empty() {
            parts.push(format!("({})", sub_parts.join(" AND ")));
        }
    }
    if let Some(ref ors) = w.or {
        let mut sub_parts = vec![];
        let mut unconstrained = false;
        for sub in ors {
            match build_variant_where_sql(sub, params)? {
                Some(s) => sub_parts.push(format!("({s})")),
                None => {
                    unconstrained = true;
                    break;
                }
            }
        }
        if !unconstrained && !sub_parts.is_empty() {
            parts.push(format!("({})", sub_parts.join(" OR ")));
        }
    }
    if parts.is_empty() {
        Ok(None)
    } else {
        Ok(Some(parts.join(" AND ")))
    }
}

/// Resolve AND/OR nesting to an id set (`None` = unconstrained). Branches are
/// evaluated with the fast ids-only path; AND intersects, OR unions.
fn resolve_where_ids<'a>(
    db: &'a sea_orm::DatabaseConnection,
    ch: &'a str,
    w: &'a gen::ProductWhereInput,
) -> std::pin::Pin<
    Box<
        dyn std::future::Future<
                Output = std::result::Result<Option<std::collections::HashSet<i32>>, String>,
            > + Send
            + 'a,
    >,
> {
    Box::pin(async move {
        use std::collections::HashSet;
        let mut acc: Option<HashSet<i32>> = None;
        // AND: intersect.
        for sub in w.and.clone().unwrap_or_default() {
            if let Some(set) = resolve_where_ids(db, ch, &sub).await? {
                acc = Some(match acc {
                    None => set,
                    Some(a) => a.intersection(&set).cloned().collect(),
                });
            }
        }
        // OR: union; an unconstrained branch unconstrains the whole OR.
        if let Some(ors) = w.or.clone() {
            let mut union = HashSet::new();
            let mut unconstrained = false;
            for sub in ors {
                match resolve_where_ids(db, ch, &sub).await? {
                    Some(set) => {
                        union.extend(set);
                    }
                    None => {
                        unconstrained = true;
                        break;
                    }
                }
            }
            if !unconstrained {
                acc = Some(match acc {
                    None => union,
                    Some(a) => a.intersection(&union).cloned().collect(),
                });
            }
        }
        // This level's own flat fields.
        let mut flat = saleor_rustify_db::catalog::ProductListFilter::default();
        merge_where_flat(&mut flat, w);
        let has_flat = !flat.ids.is_empty()
            || flat.name_eq.is_some()
            || !flat.name_one_of.is_empty()
            || flat.slug_eq.is_some()
            || !flat.slug_one_of.is_empty()
            || !flat.product_type_ids.is_empty()
            || !flat.category_ids.is_empty()
            || !flat.collection_ids.is_empty()
            || flat.is_published.is_some()
            || flat.has_category.is_some();
        if has_flat {
            let ids: HashSet<i32> = saleor_rustify_db::catalog::product_ids_filtered(db, ch, &flat)
                .await
                .map_err(|e| e.to_string())?
                .into_iter()
                .collect();
            acc = Some(match acc {
                None => ids,
                Some(a) => a.intersection(&ids).cloned().collect(),
            });
        }
        // This level's own externalReference filter.
        if let Some(ref ext_f) = w.external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            let mut q = saleor_rustify_db::entities::product_product::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::product_product::Column::Id);
            let mut filtered = false;
            if let Some(ref eq) = ext_f.eq {
                q = q.filter(saleor_rustify_db::entities::product_product::Column::ExternalReference.eq(eq.as_str()));
                filtered = true;
            } else if let Some(ref one_of) = ext_f.one_of {
                if one_of.is_empty() {
                    return Ok(Some(HashSet::new()));
                }
                q = q.filter(saleor_rustify_db::entities::product_product::Column::ExternalReference.is_in(one_of.clone()));
                filtered = true;
            }
            if filtered {
                let ids: HashSet<i32> = q
                    .into_tuple::<i32>()
                    .all(db)
                    .await
                    .map_err(|e| e.to_string())?
                    .into_iter()
                    .collect();
                acc = Some(match acc {
                    None => ids,
                    Some(a) => a.intersection(&ids).cloned().collect(),
                });
            }
        }
        // This level's own attribute filters.
        if let Some(ref attrs) = w.attributes {
            if !attrs.is_empty() {
                let ids = resolve_product_attr_ids(db, attrs).await?;
                acc = Some(match acc {
                    None => ids,
                    Some(a) => a.intersection(&ids).cloned().collect(),
                });
            }
        }
        Ok(acc)
    })
}

#[Object]
impl CatalogQuery {
    /// Saleor `attribute(id, slug, externalReference)` — details page.
    async fn attribute(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        slug: Option<String>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<Option<gen::Attribute>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        type A = saleor_rustify_db::entities::attribute_attribute::Entity;
        use saleor_rustify_db::entities::attribute_attribute::Column as ACol;
        let aid: Option<i32> = if let Some(i) = id {
            saleor_rustify_db::catalog::parse_gid(&i.0)
        } else if let Some(s) = slug {
            A::find()
                .select_only()
                .column(ACol::Id)
                .filter(ACol::Slug.eq(s))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        } else if let Some(x) = external_reference {
            A::find()
                .select_only()
                .column(ACol::Id)
                .filter(ACol::ExternalReference.eq(x))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        } else {
            None
        };
        match aid {
            Some(a) => assemble_attribute(db, a)
                .await
                .map_err(Error::new)
                .map(|o| o),
            None => Ok(None),
        }
    }

    /// Dashboard attributes list: type/search/sort/where/channel server-side (the
    /// `?s0.attributeType=PRODUCT_TYPE` tab filter maps enum→`product-type`).
    async fn attributes(
        &self,
        ctx: &Context<'_>,
        filter: Option<gen::AttributeFilterInput>,
        #[graphql(name = "where")] where_input: Option<gen::AttributeWhereInput>,
        search: Option<String>,
        channel: Option<String>,
        before: Option<String>,
        after: Option<String>,
        first: Option<i32>,
        last: Option<i32>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::AttributeSortingInput>,
    ) -> Result<Option<gen::AttributeCountableConnection>> {
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let is_staff = crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok();
        let eff_channel = channel
            .clone()
            .or_else(|| filter.as_ref().and_then(|f| f.channel.clone()));
        use sea_orm::{ConnectionTrait, Statement};
        let empty_attrs = || {
            Ok(Some(gen::AttributeCountableConnection {
                page_info: Some(crate::common::PageInfo {
                    has_next_page: false,
                    has_previous_page: false,
                    start_cursor: None,
                    end_cursor: None,
                }),
                edges: vec![],
                total_count: Some(0),
            }))
        };
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(s) = search.as_ref().filter(|s| !s.trim().is_empty()) {
            params.push(format!("%{s}%").into());
            let p = params.len();
            conds.push(format!("(a.name ILIKE ${p} OR a.slug ILIKE ${p})"));
        }
        // Helper to push an inCategory / inCollection visibility-gated filter.
        let push_cat_cond = |conds: &mut Vec<String>,
                             params: &mut Vec<sea_orm::Value>,
                             cid: i32,
                             ch: &Option<String>| {
            params.push(cid.into());
            let p_cid = params.len();
            let ch_sql = if !is_staff {
                match ch.as_deref() {
                    Some(slug) => {
                        params.push(slug.to_string().into());
                        let p_ch = params.len();
                        format!(
                            " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                             JOIN channel_channel ch ON ch.id = pcl.channel_id \
                             WHERE pcl.product_id = p.id AND ch.slug = ${p_ch} \
                               AND pcl.is_published = TRUE AND pcl.visible_in_listings = TRUE)"
                        )
                    }
                    None => " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                              WHERE pcl.product_id = p.id AND pcl.is_published = TRUE \
                                AND pcl.visible_in_listings = TRUE)"
                        .to_string(),
                }
            } else {
                match ch.as_deref() {
                    Some(slug) => {
                        params.push(slug.to_string().into());
                        let p_ch = params.len();
                        format!(
                            " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                             JOIN channel_channel ch ON ch.id = pcl.channel_id \
                             WHERE pcl.product_id = p.id AND ch.slug = ${p_ch})"
                        )
                    }
                    None => String::new(),
                }
            };
            conds.push(format!(
                "(EXISTS (SELECT 1 FROM attribute_attributeproduct ap \
                          JOIN product_product p ON p.product_type_id = ap.product_type_id \
                          JOIN product_category c ON c.id = p.category_id \
                          JOIN product_category root ON root.id = ${p_cid} \
                          WHERE ap.attribute_id = a.id AND c.tree_id = root.tree_id \
                            AND c.lft BETWEEN root.lft AND root.rght{ch_sql}) \
                  OR EXISTS (SELECT 1 FROM attribute_attributevariant av \
                          JOIN product_product p ON p.product_type_id = av.product_type_id \
                          JOIN product_category c ON c.id = p.category_id \
                          JOIN product_category root ON root.id = ${p_cid} \
                          WHERE av.attribute_id = a.id AND c.tree_id = root.tree_id \
                            AND c.lft BETWEEN root.lft AND root.rght{ch_sql}))"
            ));
        };
        let push_col_cond = |conds: &mut Vec<String>,
                             params: &mut Vec<sea_orm::Value>,
                             cid: i32,
                             ch: &Option<String>| {
            params.push(cid.into());
            let p_cid = params.len();
            let ch_sql = if !is_staff {
                match ch.as_deref() {
                    Some(slug) => {
                        params.push(slug.to_string().into());
                        let p_ch = params.len();
                        format!(
                            " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                             JOIN channel_channel ch ON ch.id = pcl.channel_id \
                             WHERE pcl.product_id = p.id AND ch.slug = ${p_ch} \
                               AND pcl.is_published = TRUE AND pcl.visible_in_listings = TRUE)"
                        )
                    }
                    None => " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                              WHERE pcl.product_id = p.id AND pcl.is_published = TRUE \
                                AND pcl.visible_in_listings = TRUE)"
                        .to_string(),
                }
            } else {
                match ch.as_deref() {
                    Some(slug) => {
                        params.push(slug.to_string().into());
                        let p_ch = params.len();
                        format!(
                            " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                             JOIN channel_channel ch ON ch.id = pcl.channel_id \
                             WHERE pcl.product_id = p.id AND ch.slug = ${p_ch})"
                        )
                    }
                    None => String::new(),
                }
            };
            conds.push(format!(
                "(EXISTS (SELECT 1 FROM attribute_attributeproduct ap \
                          JOIN product_product p ON p.product_type_id = ap.product_type_id \
                          JOIN product_collectionproduct cp ON cp.product_id = p.id \
                          WHERE ap.attribute_id = a.id AND cp.collection_id = ${p_cid}{ch_sql}) \
                  OR EXISTS (SELECT 1 FROM attribute_attributevariant av \
                          JOIN product_product p ON p.product_type_id = av.product_type_id \
                          JOIN product_collectionproduct cp ON cp.product_id = p.id \
                          WHERE av.attribute_id = a.id AND cp.collection_id = ${p_cid}{ch_sql}))"
            ));
        };
        if let Some(f) = filter.as_ref() {
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                params.push(format!("%{s}%").into());
                let p = params.len();
                conds.push(format!("(a.name ILIKE ${p} OR a.slug ILIKE ${p})"));
            }
            if let Some(t) = f.r#type.as_ref() {
                params.push(attr_kind(t).into());
                conds.push(format!("a.type = ${}", params.len()));
            }
            if let Some(v) = f.value_required {
                params.push(v.into());
                conds.push(format!("a.value_required = ${}", params.len()));
            }
            if let Some(v) = f.is_variant_only {
                params.push(v.into());
                conds.push(format!("a.is_variant_only = ${}", params.len()));
            }
            if let Some(v) = f.visible_in_storefront {
                params.push(v.into());
                conds.push(format!("a.visible_in_storefront = ${}", params.len()));
            }
            if let Some(v) = f.filterable_in_storefront {
                params.push(v.into());
                conds.push(format!("a.filterable_in_storefront = ${}", params.len()));
            }
            if let Some(v) = f.filterable_in_dashboard {
                params.push(v.into());
                conds.push(format!("a.filterable_in_dashboard = ${}", params.len()));
            }
            if let Some(v) = f.available_in_grid {
                params.push(v.into());
                conds.push(format!("a.available_in_grid = ${}", params.len()));
            }
            if let Some(ids) = f.ids.as_ref() {
                if ids.is_empty() {
                    return empty_attrs();
                }
                let list: Vec<i32> = ids
                    .iter()
                    .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                    .collect();
                if list.is_empty() {
                    return empty_attrs();
                }
                let base = params.len();
                let ph = (1..=list.len())
                    .map(|i| format!("${}", base + i))
                    .collect::<Vec<_>>()
                    .join(", ");
                conds.push(format!("a.id IN ({ph})"));
                params.extend(list.into_iter().map(|i| i.into()));
            }
            if let Some(slugs) = f.slugs.as_ref() {
                if slugs.is_empty() {
                    return empty_attrs();
                }
                let base = params.len();
                let ph = (1..=slugs.len())
                    .map(|i| format!("${}", base + i))
                    .collect::<Vec<_>>()
                    .join(", ");
                conds.push(format!("a.slug IN ({ph})"));
                params.extend(slugs.iter().map(|s| s.clone().into()));
            }
            if let Some(in_cat) = f.in_category.as_ref() {
                let Some(cid) = saleor_rustify_db::catalog::parse_gid(&in_cat.0) else {
                    return empty_attrs();
                };
                push_cat_cond(&mut conds, &mut params, cid, &eff_channel);
            }
            if let Some(in_col) = f.in_collection.as_ref() {
                let Some(cid) = saleor_rustify_db::catalog::parse_gid(&in_col.0) else {
                    return empty_attrs();
                };
                push_col_cond(&mut conds, &mut params, cid, &eff_channel);
            }
        }
        if let Some(w) = where_input.as_ref() {
            fn attr_unit_db(u: &gen::MeasurementUnitsEnum) -> String {
                let s = format!("{u:?}");
                if let Some(rest) = s.strip_prefix("CUBIC") {
                    format!("cubic_{}", rest.to_lowercase())
                } else if let Some(rest) = s.strip_prefix("SQ") {
                    format!("sq_{}", rest.to_lowercase())
                } else {
                    s.to_lowercase()
                }
            }
            fn build_attr_where_sql(
                w: &gen::AttributeWhereInput,
                params: &mut Vec<sea_orm::Value>,
                is_staff: bool,
                ch: &Option<String>,
            ) -> Option<String> {
                let mut parts: Vec<String> = vec![];
                if let Some(ids) = w.ids.as_ref() {
                    if ids.is_empty() {
                        return Some("FALSE".to_string());
                    }
                    let list: Vec<i32> = ids
                        .iter()
                        .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                        .collect();
                    if list.is_empty() {
                        return Some("FALSE".to_string());
                    }
                    params.push(list.into());
                    parts.push(format!("a.id = ANY(${})", params.len()));
                }
                if let Some(nf) = w.name.as_ref() {
                    if let Some(eq) = nf.eq.as_ref() {
                        params.push(eq.clone().into());
                        parts.push(format!("a.name = ${}", params.len()));
                    } else if let Some(one_of) = nf.one_of.as_ref() {
                        if one_of.is_empty() {
                            return Some("FALSE".to_string());
                        }
                        params.push(one_of.clone().into());
                        parts.push(format!("a.name = ANY(${})", params.len()));
                    } else {
                        return Some("FALSE".to_string());
                    }
                }
                if let Some(sf) = w.external_reference.as_ref() {
                    if let Some(eq) = sf.eq.as_ref() {
                        params.push(eq.clone().into());
                        parts.push(format!("a.external_reference = ${}", params.len()));
                    } else if let Some(one_of) = sf.one_of.as_ref() {
                        if one_of.is_empty() {
                            return Some("FALSE".to_string());
                        }
                        params.push(one_of.clone().into());
                        parts.push(format!("a.external_reference = ANY(${})", params.len()));
                    } else {
                        return Some("FALSE".to_string());
                    }
                }
                if let Some(sf) = w.slug.as_ref() {
                    if let Some(eq) = sf.eq.as_ref() {
                        params.push(eq.clone().into());
                        parts.push(format!("a.slug = ${}", params.len()));
                    } else if let Some(one_of) = sf.one_of.as_ref() {
                        if one_of.is_empty() {
                            return Some("FALSE".to_string());
                        }
                        params.push(one_of.clone().into());
                        parts.push(format!("a.slug = ANY(${})", params.len()));
                    } else {
                        return Some("FALSE".to_string());
                    }
                }
                if let Some(wc) = w.with_choices {
                    if wc {
                        parts.push("a.input_type IN ('dropdown', 'multiselect', 'swatch')".to_string());
                    } else {
                        parts.push("a.input_type NOT IN ('dropdown', 'multiselect', 'swatch')".to_string());
                    }
                }
                if let Some(itf) = w.input_type.as_ref() {
                    if let Some(eq) = itf.eq.as_ref() {
                        params.push(attr_input_type(eq).into());
                        parts.push(format!("a.input_type = ${}", params.len()));
                    } else if let Some(one_of) = itf.one_of.as_ref() {
                        if one_of.is_empty() {
                            return Some("FALSE".to_string());
                        }
                        let vals: Vec<String> = one_of.iter().map(attr_input_type).collect();
                        params.push(vals.into());
                        parts.push(format!("a.input_type = ANY(${})", params.len()));
                    } else {
                        return Some("FALSE".to_string());
                    }
                }
                if let Some(etf) = w.entity_type.as_ref() {
                    if let Some(eq) = etf.eq.as_ref() {
                        params.push(entity_type_name(eq).into());
                        parts.push(format!("a.entity_type = ${}", params.len()));
                    } else if let Some(one_of) = etf.one_of.as_ref() {
                        if one_of.is_empty() {
                            return Some("FALSE".to_string());
                        }
                        let vals: Vec<String> = one_of.iter().map(entity_type_name).collect();
                        params.push(vals.into());
                        parts.push(format!("a.entity_type = ANY(${})", params.len()));
                    } else {
                        return Some("FALSE".to_string());
                    }
                }
                if let Some(tf) = w.r#type.as_ref() {
                    if let Some(eq) = tf.eq.as_ref() {
                        params.push(attr_kind(eq).into());
                        parts.push(format!("a.type = ${}", params.len()));
                    } else if let Some(one_of) = tf.one_of.as_ref() {
                        if one_of.is_empty() {
                            return Some("FALSE".to_string());
                        }
                        let vals: Vec<String> = one_of.iter().map(attr_kind).collect();
                        params.push(vals.into());
                        parts.push(format!("a.type = ANY(${})", params.len()));
                    } else {
                        return Some("FALSE".to_string());
                    }
                }
                if let Some(uf) = w.unit.as_ref() {
                    if let Some(eq) = uf.eq.as_ref() {
                        params.push(attr_unit_db(eq).into());
                        parts.push(format!("a.unit = ${}", params.len()));
                    } else if let Some(one_of) = uf.one_of.as_ref() {
                        if one_of.is_empty() {
                            return Some("FALSE".to_string());
                        }
                        let vals: Vec<String> = one_of.iter().map(attr_unit_db).collect();
                        params.push(vals.into());
                        parts.push(format!("a.unit = ANY(${})", params.len()));
                    } else {
                        return Some("FALSE".to_string());
                    }
                }
                if let Some(v) = w.value_required {
                    params.push(v.into());
                    parts.push(format!("a.value_required = ${}", params.len()));
                }
                if let Some(v) = w.visible_in_storefront {
                    params.push(v.into());
                    parts.push(format!("a.visible_in_storefront = ${}", params.len()));
                }
                if let Some(v) = w.filterable_in_dashboard {
                    params.push(v.into());
                    parts.push(format!("a.filterable_in_dashboard = ${}", params.len()));
                }
                if let Some(in_cat) = w.in_category.as_ref() {
                    let Some(cid) = saleor_rustify_db::catalog::parse_gid(&in_cat.0) else {
                        return Some("FALSE".to_string());
                    };
                    params.push(cid.into());
                    let p_cid = params.len();
                    let ch_sql = if !is_staff {
                        match ch.as_deref() {
                            Some(slug) => {
                                params.push(slug.to_string().into());
                                format!(
                                    " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                                     JOIN channel_channel ch ON ch.id = pcl.channel_id \
                                     WHERE pcl.product_id = p.id AND ch.slug = ${} \
                                       AND pcl.is_published = TRUE AND pcl.visible_in_listings = TRUE)",
                                    params.len()
                                )
                            }
                            None => " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                                      WHERE pcl.product_id = p.id AND pcl.is_published = TRUE \
                                        AND pcl.visible_in_listings = TRUE)"
                                .to_string(),
                        }
                    } else {
                        String::new()
                    };
                    parts.push(format!(
                        "(EXISTS (SELECT 1 FROM attribute_attributeproduct ap \
                                  JOIN product_product p ON p.product_type_id = ap.product_type_id \
                                  JOIN product_category c ON c.id = p.category_id \
                                  JOIN product_category root ON root.id = ${p_cid} \
                                  WHERE ap.attribute_id = a.id AND c.tree_id = root.tree_id \
                                    AND c.lft BETWEEN root.lft AND root.rght{ch_sql}) \
                          OR EXISTS (SELECT 1 FROM attribute_attributevariant av \
                                  JOIN product_product p ON p.product_type_id = av.product_type_id \
                                  JOIN product_category c ON c.id = p.category_id \
                                  JOIN product_category root ON root.id = ${p_cid} \
                                  WHERE av.attribute_id = a.id AND c.tree_id = root.tree_id \
                                    AND c.lft BETWEEN root.lft AND root.rght{ch_sql}))"
                    ));
                }
                if let Some(in_col) = w.in_collection.as_ref() {
                    let Some(cid) = saleor_rustify_db::catalog::parse_gid(&in_col.0) else {
                        return Some("FALSE".to_string());
                    };
                    params.push(cid.into());
                    let p_cid = params.len();
                    let ch_sql = if !is_staff {
                        match ch.as_deref() {
                            Some(slug) => {
                                params.push(slug.to_string().into());
                                format!(
                                    " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                                     JOIN channel_channel ch ON ch.id = pcl.channel_id \
                                     WHERE pcl.product_id = p.id AND ch.slug = ${} \
                                       AND pcl.is_published = TRUE AND pcl.visible_in_listings = TRUE)",
                                    params.len()
                                )
                            }
                            None => " AND EXISTS (SELECT 1 FROM product_productchannellisting pcl \
                                      WHERE pcl.product_id = p.id AND pcl.is_published = TRUE \
                                        AND pcl.visible_in_listings = TRUE)"
                                .to_string(),
                        }
                    } else {
                        String::new()
                    };
                    parts.push(format!(
                        "(EXISTS (SELECT 1 FROM attribute_attributeproduct ap \
                                  JOIN product_product p ON p.product_type_id = ap.product_type_id \
                                  JOIN product_collectionproduct cp ON cp.product_id = p.id \
                                  WHERE ap.attribute_id = a.id AND cp.collection_id = ${p_cid}{ch_sql}) \
                          OR EXISTS (SELECT 1 FROM attribute_attributevariant av \
                                  JOIN product_product p ON p.product_type_id = av.product_type_id \
                                  JOIN product_collectionproduct cp ON cp.product_id = p.id \
                                  WHERE av.attribute_id = a.id AND cp.collection_id = ${p_cid}{ch_sql}))"
                    ));
                }
                if let Some(ands) = w.and.as_ref() {
                    let mut sub_parts = vec![];
                    for sub in ands {
                        if let Some(s) = build_attr_where_sql(sub, params, is_staff, ch) {
                            sub_parts.push(format!("({s})"));
                        }
                    }
                    if !sub_parts.is_empty() {
                        parts.push(format!("({})", sub_parts.join(" AND ")));
                    }
                }
                if let Some(ors) = w.or.as_ref() {
                    let mut sub_parts = vec![];
                    let mut unconstrained = false;
                    for sub in ors {
                        match build_attr_where_sql(sub, params, is_staff, ch) {
                            Some(s) => sub_parts.push(format!("({s})")),
                            None => {
                                unconstrained = true;
                                break;
                            }
                        }
                    }
                    if !unconstrained && !sub_parts.is_empty() {
                        parts.push(format!("({})", sub_parts.join(" OR ")));
                    }
                }
                if parts.is_empty() {
                    None
                } else {
                    Some(parts.join(" AND "))
                }
            }
            if let Some(wsql) = build_attr_where_sql(w, &mut params, is_staff, &eff_channel) {
                conds.push(wsql);
            }
        }
        let desc = sort_by
            .as_ref()
            .map(|s| s.direction == gen::OrderDirection::DESC)
            .unwrap_or(false);
        let col = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::AttributeSortField::SLUG) => Some("a.slug"),
            Some(gen::AttributeSortField::NAME) => Some("a.name"),
            Some(gen::AttributeSortField::VALUEREQUIRED) => Some("a.value_required"),
            Some(gen::AttributeSortField::ISVARIANTONLY) => Some("a.is_variant_only"),
            Some(gen::AttributeSortField::VISIBLEINSTOREFRONT) => Some("a.visible_in_storefront"),
            Some(gen::AttributeSortField::FILTERABLEINSTOREFRONT) => {
                Some("a.filterable_in_storefront")
            }
            Some(gen::AttributeSortField::FILTERABLEINDASHBOARD) => {
                Some("a.filterable_in_dashboard")
            }
            Some(gen::AttributeSortField::STOREFRONTSEARCHPOSITION) => {
                Some("a.storefront_search_position")
            }
            Some(gen::AttributeSortField::AVAILABLEINGRID) => Some("a.available_in_grid"),
            None => None,
        };
        let order = match col {
            Some(c) if desc => format!("{c} DESC, a.slug ASC, a.id ASC"),
            Some(c) => format!("{c} ASC, a.slug ASC, a.id ASC"),
            None => "a.storefront_search_position ASC, a.slug ASC, a.id ASC".to_string(),
        };
        let where_sql = if conds.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", conds.join(" AND "))
        };
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT a.id, a.name, a.slug, a.type, a.visible_in_storefront, a.filterable_in_storefront, a.unit, a.input_type FROM attribute_attribute a {where_sql} ORDER BY {order}"),
            params,
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len() as i32;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let edges: Vec<_> = rows
            .into_iter()
            .skip(off)
            .take(lim)
            .enumerate()
            .filter_map(|(idx, r)| {
                let id = r.try_get::<i32>("", "id").ok()?;
                let mut a =
                    metadata::lit_attribute(crate::common::gid("Attribute", id), vec![], vec![]);
                a.name = r.try_get::<String>("", "name").ok();
                a.slug = r.try_get::<String>("", "slug").ok();
                // Saleor outputs enum NAMES (DROPDOWN, PRODUCT_TYPE); the DB
                // stores lowercase values — the dashboard looks labels up by
                // enum key and throws on anything else (error boundary).
                let enum_name = |s: Option<String>| s.map(|v| v.to_uppercase().replace('-', "_"));
                a.r#type = enum_name(r.try_get::<String>("", "type").ok());
                a.visible_in_storefront = r.try_get::<bool>("", "visible_in_storefront").ok();
                a.filterable_in_storefront = r.try_get::<bool>("", "filterable_in_storefront").ok();
                a.unit = r.try_get::<Option<String>>("", "unit").ok().flatten();
                a.input_type = enum_name(r.try_get::<String>("", "input_type").ok());
                Some(gen::AttributeCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(a),
                })
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::AttributeCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + edges.len() < total as usize,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Dashboard category list (roots only, `level: 0`): name/sort/search
    /// server-side; children/products counts per row (subtree, Saleor parity).
    async fn categories(
        &self,
        ctx: &Context<'_>,
        filter: Option<gen::CategoryFilterInput>,
        #[graphql(name = "where")] where_input: Option<gen::CategoryWhereInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::CategorySortingInput>,
        level: Option<i32>,
        before: Option<String>,
        after: Option<String>,
        first: Option<i32>,
        last: Option<i32>,
    ) -> Result<Option<gen::CategoryCountableConnection>> {
        let _ = (where_input, before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(lv) = level {
            // Roots (dashboard passes level: 0): no parent. Deeper levels
            // match MPTT level exactly (same column Django filters).
            if lv == 0 {
                conds.push("c.parent_id IS NULL".into());
            } else {
                params.push(lv.into());
                conds.push(format!("c.level = ${}", params.len()));
            }
        }
        if let Some(f) = filter.as_ref() {
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                params.push(format!("%{s}%").into());
                let p = params.len();
                conds.push(format!("(c.name ILIKE ${p} OR c.slug ILIKE ${p})"));
            }
            if let Some(ids) = f.ids.as_ref() {
                if !ids.is_empty() {
                    let mut list = Vec::with_capacity(ids.len());
                    for i in ids {
                        let Some(id) = saleor_rustify_db::catalog::parse_gid(&i.0) else {
                            let se = Error::new(
                                r#"{"ids":[{"message":"Invalid ID specified.","code":""}]}"#,
                            )
                            .into_server_error(ctx.item.pos);
                            ctx.add_error(se);
                            return Ok(None);
                        };
                        list.push(id);
                    }
                    let base = params.len();
                    let ph = (1..=list.len())
                        .map(|i| format!("${}", base + i))
                        .collect::<Vec<_>>()
                        .join(", ");
                    conds.push(format!("c.id IN ({ph})"));
                    params.extend(list.into_iter().map(|i| i.into()));
                }
            }
            if let Some(slugs) = f.slugs.as_ref().filter(|s| !s.is_empty()) {
                let base = params.len();
                let ph = (1..=slugs.len())
                    .map(|i| format!("${}", base + i))
                    .collect::<Vec<_>>()
                    .join(", ");
                conds.push(format!("c.slug IN ({ph})"));
                params.extend(slugs.iter().map(|s| s.clone().into()));
            }
        }
        let dir = if matches!(
            sort_by.as_ref().map(|s| &s.direction),
            Some(gen::OrderDirection::DESC)
        ) {
            "DESC"
        } else {
            "ASC"
        };
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::CategorySortField::SUBCATEGORYCOUNT) => format!(
                "(SELECT COUNT(*) FROM product_category ch WHERE ch.parent_id = c.id) {dir}, c.name {dir}, c.slug {dir}, c.id ASC"
            ),
            Some(gen::CategorySortField::PRODUCTCOUNT) => format!(
                "(SELECT COUNT(*) FROM product_product p JOIN product_category c2 ON c2.id = p.category_id WHERE c2.tree_id = c.tree_id AND c2.lft BETWEEN c.lft AND c.rght) {dir}, c.name {dir}, c.slug {dir}, c.id ASC"
            ),
            _ => format!("c.name {dir}, c.slug {dir}, c.id ASC"),
        };
        let where_sql = if conds.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", conds.join(" AND "))
        };
        let rows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("SELECT c.id, c.name, c.slug, c.parent_id, c.level FROM product_category c {where_sql} ORDER BY {order}"),
                params,
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let all: Vec<(i32, String, String, Option<i32>, i32)> = rows
            .into_iter()
            .filter_map(|r| {
                Some((
                    r.try_get::<i32>("", "id").ok()?,
                    r.try_get::<String>("", "name").ok()?,
                    r.try_get::<String>("", "slug").ok()?,
                    r.try_get::<Option<i32>>("", "parent_id").ok().flatten(),
                    r.try_get::<i32>("", "level").unwrap_or(0),
                ))
            })
            .collect();
        let total = all.len() as i32;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let page: Vec<(i32, String, String, Option<i32>, i32)> =
            all.into_iter().skip(off).take(lim).collect();
        let mut parent_ids: Vec<i32> = page.iter().filter_map(|t| t.3).collect();
        parent_ids.sort_unstable();
        parent_ids.dedup();
        let mut parents: std::collections::HashMap<i32, (String, String)> =
            std::collections::HashMap::with_capacity(parent_ids.len());
        if !parent_ids.is_empty() {
            let ph = (1..=parent_ids.len())
                .map(|i| format!("${i}"))
                .collect::<Vec<_>>()
                .join(", ");
            let prows = db
                .query_all(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    format!("SELECT id, name, slug FROM product_category WHERE id IN ({ph})"),
                    parent_ids.into_iter().map(|i| i.into()).collect::<Vec<sea_orm::Value>>(),
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            for r in prows {
                if let (Ok(pid), Ok(pname), Ok(pslug)) = (
                    r.try_get::<i32>("", "id"),
                    r.try_get::<String>("", "name"),
                    r.try_get::<String>("", "slug"),
                ) {
                    parents.insert(pid, (pname, pslug));
                }
            }
        }
        let edges: Vec<_> = page
            .into_iter()
            .enumerate()
            .map(|(idx, (id, name, slug, parent_id, level))| {
                let mut c =
                    metadata::lit_category(crate::common::gid("Category", id), vec![], vec![]);
                c.name = Some(name);
                c.slug = Some(slug);
                c.level = Some(level);
                if let Some(pid) = parent_id {
                    let mut p = metadata::lit_category(
                        crate::common::gid("Category", pid),
                        vec![],
                        vec![],
                    );
                    if let Some((pname, pslug)) = parents.get(&pid) {
                        p.name = Some(pname.clone());
                        p.slug = Some(pslug.clone());
                    }
                    c.parent = Some(Box::new(p));
                }
                gen::CategoryCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(Box::new(c)),
                }
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::CategoryCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + edges.len() < total as usize,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Dashboard collection list: search/sort/channel server-side;
    /// channelListings + product counts per row.
    async fn collections(
        &self,
        ctx: &Context<'_>,
        filter: Option<gen::CollectionFilterInput>,
        #[graphql(name = "where")] where_input: Option<gen::CollectionWhereInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::CollectionSortingInput>,
        channel: Option<String>,
        before: Option<String>,
        after: Option<String>,
        first: Option<i32>,
        last: Option<i32>,
    ) -> Result<Option<gen::CollectionCountableConnection>> {
        let _ = (where_input, before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        use sea_orm::{ConnectionTrait, Statement};
        use std::collections::HashMap;
        let is_staff = crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok();
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if !is_staff {
            let eff_ch = match channel.clone().or_else(|| request_channel(ctx)) {
                Some(ch) if !ch.trim().is_empty() => ch,
                _ => {
                    let fb = saleor_rustify_db::catalog::fallback_channel_slug();
                    db.query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT slug FROM channel_channel \
                         WHERE slug = $1 OR is_active = TRUE \
                         ORDER BY (slug = $1) DESC, id ASC LIMIT 1",
                        [fb.clone().into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .and_then(|r| r.try_get::<String>("", "slug").ok())
                    .unwrap_or(fb)
                }
            };
            params.push(eff_ch.into());
            let p = params.len();
            conds.push(format!(
                "EXISTS(SELECT 1 FROM product_collectionchannellisting l \
                 JOIN channel_channel c2 ON c2.id = l.channel_id \
                 WHERE l.collection_id = c.id AND c2.slug = ${p} AND l.is_published = TRUE)"
            ));
        }
        if let Some(f) = filter.as_ref() {
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                params.push(format!("%{s}%").into());
                let p = params.len();
                conds.push(format!("(c.name ILIKE ${p} OR c.slug ILIKE ${p})"));
            }
            if let Some(ids) = f.ids.as_ref() {
                if ids.is_empty() {
                    return Ok(Some(gen::CollectionCountableConnection {
                        page_info: Some(crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        }),
                        edges: vec![],
                        total_count: Some(0),
                    }));
                }
                let mut list = Vec::with_capacity(ids.len());
                for i in ids {
                    let Some(id) = saleor_rustify_db::catalog::parse_gid(&i.0) else {
                        let se = Error::new(
                            r#"{"ids":[{"message":"Invalid ID specified.","code":""}]}"#,
                        )
                        .into_server_error(ctx.item.pos);
                        ctx.add_error(se);
                        return Ok(None);
                    };
                    list.push(id);
                }
                let base = params.len();
                let ph = (1..=list.len())
                    .map(|i| format!("${}", base + i))
                    .collect::<Vec<_>>()
                    .join(", ");
                conds.push(format!("c.id IN ({ph})"));
                params.extend(list.into_iter().map(|i| i.into()));
            }
            if let Some(slugs) = f.slugs.as_ref() {
                if slugs.is_empty() {
                    return Ok(Some(gen::CollectionCountableConnection {
                        page_info: Some(crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        }),
                        edges: vec![],
                        total_count: Some(0),
                    }));
                }
                let base = params.len();
                let ph = (1..=slugs.len())
                    .map(|i| format!("${}", base + i))
                    .collect::<Vec<_>>()
                    .join(", ");
                conds.push(format!("c.slug IN ({ph})"));
                params.extend(slugs.iter().map(|s| s.clone().into()));
            }
            if let Some(pub_) = f.published.as_ref() {
                match pub_ {
                    gen::CollectionPublished::PUBLISHED => conds.push("EXISTS(SELECT 1 FROM product_collectionchannellisting l WHERE l.collection_id = c.id AND l.is_published)".into()),
                    gen::CollectionPublished::HIDDEN => conds.push("NOT EXISTS(SELECT 1 FROM product_collectionchannellisting l WHERE l.collection_id = c.id AND l.is_published)".into()),
                }
            }
        }
        let sort_ch = channel.clone();
        if let Some(ch) = channel.as_ref() {
            params.push(ch.clone().into());
            let p = params.len();
            conds.push(format!("EXISTS(SELECT 1 FROM product_collectionchannellisting l JOIN channel_channel c2 ON c2.id = l.channel_id WHERE l.collection_id = c.id AND c2.slug = ${p})"));
        }
        let dir = if matches!(
            sort_by.as_ref().map(|s| &s.direction),
            Some(gen::OrderDirection::DESC)
        ) {
            "DESC"
        } else {
            "ASC"
        };
        let order = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::CollectionSortField::PRODUCTCOUNT) => format!(
                "(SELECT COUNT(*) FROM product_collectionproduct cp WHERE cp.collection_id = c.id) {dir}, c.slug ASC, c.id ASC"
            ),
            Some(gen::CollectionSortField::AVAILABILITY) => {
                if let Some(ch) = sort_ch {
                    params.push(ch.into());
                    let p = params.len();
                    format!(
                        "(SELECT COALESCE(BOOL_OR(l.is_published), FALSE) FROM product_collectionchannellisting l JOIN channel_channel ch ON ch.id = l.channel_id WHERE l.collection_id = c.id AND ch.slug = ${p}) {dir}, c.slug ASC, c.id ASC"
                    )
                } else {
                    format!(
                        "(SELECT COALESCE(BOOL_OR(l.is_published), FALSE) FROM product_collectionchannellisting l WHERE l.collection_id = c.id) {dir}, c.slug ASC, c.id ASC"
                    )
                }
            }
            Some(gen::CollectionSortField::PUBLISHEDAT)
            | Some(gen::CollectionSortField::PUBLICATIONDATE) => {
                if let Some(ch) = sort_ch {
                    params.push(ch.into());
                    let p = params.len();
                    format!(
                        "(SELECT MAX(l.published_at) FROM product_collectionchannellisting l JOIN channel_channel ch ON ch.id = l.channel_id WHERE l.collection_id = c.id AND ch.slug = ${p}) {dir} NULLS LAST, c.slug ASC, c.id ASC"
                    )
                } else {
                    format!(
                        "(SELECT MAX(l.published_at) FROM product_collectionchannellisting l WHERE l.collection_id = c.id) {dir} NULLS LAST, c.slug ASC, c.id ASC"
                    )
                }
            }
            _ => format!("c.name {dir}, c.id ASC"),
        };
        let where_sql = if conds.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", conds.join(" AND "))
        };
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("SELECT c.id, c.name, c.slug, c.description FROM product_collection c {where_sql} ORDER BY {order}"),
            params,
        )).await.map_err(|e| Error::new(e.to_string()))?;
        let all: Vec<(i32, String, String, Option<String>)> = rows
            .into_iter()
            .filter_map(|r| {
                let desc = r
                    .try_get::<Option<serde_json::Value>>("", "description")
                    .ok()
                    .flatten()
                    .map(|v| v.to_string());
                Some((
                    r.try_get::<i32>("", "id").ok()?,
                    r.try_get::<String>("", "name").ok()?,
                    r.try_get::<String>("", "slug").ok()?,
                    desc,
                ))
            })
            .collect();
        let total = all.len() as i32;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        // channel listings per collection, batched
        let page_ids: Vec<i32> = all.iter().map(|t| t.0).collect();
        let mut listings: HashMap<i32, Vec<gen::CollectionChannelListing>> = HashMap::new();
        if !page_ids.is_empty() {
            let list = (1..=page_ids.len())
                .map(|i| format!("${i}"))
                .collect::<Vec<_>>()
                .join(", ");
            let lrows = db.query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("SELECT l.id, l.collection_id, l.is_published, l.published_at, c.id AS chid, c.slug, c.name FROM product_collectionchannellisting l JOIN channel_channel c ON c.id = l.channel_id WHERE l.collection_id IN ({list})"),
                page_ids.iter().map(|i| (*i).into()).collect::<Vec<sea_orm::Value>>(),
            )).await.map_err(|e| Error::new(e.to_string()))?;
            for r in lrows {
                if let (Ok(lid), Ok(cid), Ok(ch)) = (
                    r.try_get::<i32>("", "id"),
                    r.try_get::<i32>("", "collection_id"),
                    r.try_get::<i32>("", "chid"),
                ) {
                    let mut c =
                        metadata::lit_channel(crate::common::gid("Channel", ch), vec![], vec![]);
                    c.slug = r.try_get::<String>("", "slug").ok();
                    c.name = r.try_get::<String>("", "name").ok();
                    listings
                        .entry(cid)
                        .or_default()
                        .push(gen::CollectionChannelListing {
                            id: Some(ID(crate::common::gid("CollectionChannelListing", lid))),
                            is_published: r.try_get::<bool>("", "is_published").ok(),
                            published_at: r
                                .try_get::<Option<chrono::DateTime<chrono::Utc>>>(
                                    "",
                                    "published_at",
                                )
                                .ok()
                                .flatten(),
                            channel: Some(c),
                        });
                }
            }
        }
        let edges: Vec<_> = all
            .into_iter()
            .skip(off)
            .take(lim)
            .enumerate()
            .map(|(idx, (id, name, slug, desc))| {
                let mut c =
                    metadata::lit_collection(crate::common::gid("Collection", id), vec![], vec![]);
                c.name = Some(name);
                c.slug = Some(slug);
                c.description = desc.map(gen::GenJSONString);
                c.channel_listings = listings.get(&id).cloned().unwrap_or_default();
                gen::CollectionCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(c),
                }
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::CollectionCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + edges.len() < total as usize,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Mirrors dashboard `ProductList` — channel defaults to
    /// `default-channel` (populatedb). Filter/where/search/sort are applied
    /// server-side with Saleor semantics (see `saleor_rustify_db::catalog`);
    /// price/attribute/stock/date/metadata sub-filters stay accepted-ignored.
    async fn products(
        &self,
        ctx: &Context<'_>,
        channel: Option<String>,
        first: Option<i32>,
        after: Option<String>,
        before: Option<String>,
        last: Option<i32>,
        filter: Option<gen::ProductFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::ProductOrder>,
        #[graphql(name = "where")] where_input: Option<gen::ProductWhereInput>,
        search: Option<String>,
    ) -> Result<GqlProductConnection> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(ch) = resolve_storefront_channel(db, channel.as_deref()).await? else {
            return Ok(empty_connection());
        };
        let mut f = product_list_filter(filter.as_ref(), search.clone());
        // Staff see unpublished products (Django visibility); anonymous and
        // storefront tokens keep the published-only view.
        if crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok()
        {
            f.include_unpublished = true;
        }
        // Filter attributes (deprecated ProductFilterInput.attributes).
        if let Some(attrs) = filter.as_ref().and_then(|flt| flt.attributes.as_deref()) {
            if !attrs.is_empty() {
                let sub = resolve_product_attr_ids(db, attrs)
                    .await
                    .map_err(Error::new)?;
                if sub.is_empty() {
                    return Ok(empty_connection());
                }
                if f.ids.is_empty() {
                    f.ids = sub.into_iter().collect();
                } else {
                    let keep: std::collections::HashSet<i32> = f.ids.iter().cloned().collect();
                    f.ids = sub.into_iter().filter(|i| keep.contains(i)).collect();
                    if f.ids.is_empty() {
                        return Ok(empty_connection());
                    }
                }
            }
        }
        // Where input (ConditionalFilter): flat fields + attributes + AND/OR nesting.
        if let Some(w) = where_input.as_ref() {
            merge_where_flat(&mut f, w);
            if let Some(sub) = resolve_where_ids(db, &ch, w)
                .await
                .map_err(Error::new)?
            {
                if sub.is_empty() {
                    return Ok(empty_connection());
                }
                // Intersect with any ids already constrained.
                if f.ids.is_empty() {
                    f.ids = sub.into_iter().collect();
                } else {
                    let keep: std::collections::HashSet<i32> = f.ids.iter().cloned().collect();
                    f.ids = sub.into_iter().filter(|i| keep.contains(i)).collect();
                    if f.ids.is_empty() {
                        return Ok(empty_connection());
                    }
                }
            }
        }
        if let Some(sort) = sort_by.as_ref() {
            if matches!(sort.field, Some(gen::ProductOrderField::NAME)) {
                f.order_name_asc = Some(matches!(sort.direction, gen::OrderDirection::ASC));
            }
        }
        let all = saleor_rustify_db::catalog::list_products_filtered(db, &ch, &f, 5000)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let is_staff = crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok();
        let (total, start, has_previous_page, has_next_page, assembled) = if is_staff {
            let total = all.len() as i32;
            let (start, end, has_previous_page, has_next_page) = crate::common::page_window(
                all.len(),
                first,
                after.as_deref(),
                last,
                before.as_deref(),
                1000,
            );
            let slice: Vec<_> = all
                .into_iter()
                .skip(start)
                .take(end.saturating_sub(start))
                .collect();
            let assembled = assemble_list_products(db, slice).await?;
            (total, start, has_previous_page, has_next_page, assembled)
        } else {
            let mut full = assemble_list_products(db, all).await?;
            full.retain_mut(|p| {
                strip_product_cost_price(p);
                !hide_unavailable_variants(p, &ch)
            });
            let total = full.len() as i32;
            // 1000-row window: admin inventory export pages 100/loop up to 5000.
            let (start, end, has_previous_page, has_next_page) = crate::common::page_window(
                full.len(),
                first,
                after.as_deref(),
                last,
                before.as_deref(),
                1000,
            );
            let page: Vec<_> = full
                .into_iter()
                .skip(start)
                .take(end.saturating_sub(start))
                .collect();
            (total, start, has_previous_page, has_next_page, page)
        };
        let edges: Vec<GqlProductEdge> = assembled
            .into_iter()
            .enumerate()
            .map(|(i, node)| GqlProductEdge {
                node,
                cursor: encode_cursor(start + i + 1),
            })
            .collect();
        let start_cursor = edges.first().map(|e| e.cursor.clone());
        let end_cursor = edges.last().map(|e| e.cursor.clone());
        Ok(GqlProductConnection {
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

    /// Saleor `product(id, slug)` — single product with the same assembly as
    /// the list (dashboard details page).
    async fn product(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        slug: Option<String>,
        channel: Option<String>,
        #[graphql(name = "slugLanguageCode")] _slug_language_code: Option<gen::LanguageCodeEnum>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<Option<gen::Product>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(ch) = resolve_storefront_channel(db, channel.as_deref()).await? else {
            return Ok(None);
        };
        let mut f = saleor_rustify_db::catalog::ProductListFilter::default();
        if crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok()
        {
            f.include_unpublished = true;
        }
        if let Some(i) = id {
            if let Some(n) = saleor_rustify_db::catalog::parse_gid(&i.0) {
                f.ids.push(n);
            }
        }
        if let Some(s) = slug {
            f.slug_eq = Some(s);
        }
        if f.ids.is_empty() && f.slug_eq.is_none() {
            if let Some(ref ext) = external_reference {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                if let Some(pid) = saleor_rustify_db::entities::product_product::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_product::Column::Id)
                    .filter(saleor_rustify_db::entities::product_product::Column::ExternalReference.eq(ext))
                    .into_tuple::<i32>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                {
                    f.ids.push(pid);
                }
            }
        }
        if f.ids.is_empty() && f.slug_eq.is_none() {
            return Ok(None);
        }
        let items = saleor_rustify_db::catalog::list_products_filtered(db, &ch, &f, 2)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        // Unlisted fallback: Saleor returns the row even with no published
        // listing (post-create details page depends on it).
        let items = if items.is_empty() && f.slug_eq.is_none() && f.ids.len() == 1 {
            saleor_rustify_db::catalog::get_product_unlisted(db, &ch, f.ids[0])
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .into_iter()
                .collect()
        } else {
            items
        };
        let is_staff = crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok();
        let mut out = assemble_list_products(db, items).await?;
        if !is_staff {
            for p in &mut out {
                strip_product_cost_price(p);
                let _ = hide_unavailable_variants(p, &ch);
            }
        }
        Ok(out.into_iter().next())
    }

    /// Saleor `productType(id)`.
    async fn product_type(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::ProductType>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        assemble_product_type(db, tid).await
    }

    /// Saleor `productTypes` list with filter + sort.
    async fn product_types(
        &self,
        ctx: &Context<'_>,
        filter: Option<gen::ProductTypeFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::ProductTypeSortingInput>,
        first: Option<i32>,
        after: Option<String>,
        before: Option<String>,
        last: Option<i32>,
    ) -> Result<Option<gen::ProductTypeCountableConnection>> {
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        use saleor_rustify_db::entities::product_producttype::Column as PTCol;
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut cond = Condition::all();
        if let Some(f) = filter.as_ref() {
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                let lower = format!("%{}%", s.trim().to_lowercase());
                cond = cond.add(
                    Condition::any()
                        .add(
                            sea_orm::sea_query::Expr::expr(sea_orm::sea_query::Func::lower(
                                sea_orm::sea_query::Expr::col(PTCol::Name),
                            ))
                            .like(lower.clone()),
                        )
                        .add(
                            sea_orm::sea_query::Expr::expr(sea_orm::sea_query::Func::lower(
                                sea_orm::sea_query::Expr::col(PTCol::Slug),
                            ))
                            .like(lower),
                        ),
                );
            }
            if let Some(cfg) = f.configurable.as_ref() {
                let has_variants = matches!(cfg, gen::ProductTypeConfigurable::CONFIGURABLE);
                cond = cond.add(PTCol::HasVariants.eq(has_variants));
            }
            if let Some(pt) = f.product_type.as_ref() {
                match pt {
                    gen::ProductTypeEnum::DIGITAL => {
                        cond = cond.add(PTCol::IsDigital.eq(true));
                    }
                    gen::ProductTypeEnum::SHIPPABLE => {
                        cond = cond.add(PTCol::IsShippingRequired.eq(true));
                    }
                }
            }
            if let Some(kind) = f.kind.as_ref() {
                let k = match kind {
                    gen::ProductTypeKindEnum::NORMAL => "normal",
                    gen::ProductTypeKindEnum::GIFTCARD => "gift_card",
                };
                cond = cond.add(PTCol::Kind.eq(k));
            }
            if let Some(ids) = f.ids.as_ref() {
                if ids.is_empty() {
                    return Ok(Some(gen::ProductTypeCountableConnection {
                        page_info: Some(crate::common::PageInfo {
                            has_next_page: false,
                            has_previous_page: false,
                            start_cursor: None,
                            end_cursor: None,
                        }),
                        edges: vec![],
                        total_count: Some(0),
                    }));
                }
                let mut list = Vec::with_capacity(ids.len());
                for i in ids {
                    let Some(id) = saleor_rustify_db::catalog::parse_gid(&i.0) else {
                        let se = Error::new(
                            r#"{"ids":[{"message":"Invalid ID specified.","code":""}]}"#,
                        )
                        .into_server_error(ctx.item.pos);
                        ctx.add_error(se);
                        return Ok(None);
                    };
                    list.push(id);
                }
                cond = cond.add(PTCol::Id.is_in(list));
            }
            if let Some(slugs) = f.slugs.as_ref() {
                if !slugs.is_empty() {
                    cond = cond.add(PTCol::Slug.is_in(slugs.clone()));
                }
            }
        }
        let asc = sort_by
            .as_ref()
            .map(|s| matches!(s.direction, gen::OrderDirection::ASC))
            .unwrap_or(true);
        let q = saleor_rustify_db::entities::product_producttype::Entity::find()
            .select_only()
            .column(PTCol::Id)
            .filter(cond);
        let q = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::ProductTypeSortField::DIGITAL) => {
                if asc {
                    q.order_by_asc(PTCol::IsDigital).order_by_asc(PTCol::Name)
                } else {
                    q.order_by_desc(PTCol::IsDigital).order_by_asc(PTCol::Name)
                }
            }
            Some(gen::ProductTypeSortField::SHIPPINGREQUIRED) => {
                if asc {
                    q.order_by_asc(PTCol::IsShippingRequired).order_by_asc(PTCol::Name)
                } else {
                    q.order_by_desc(PTCol::IsShippingRequired).order_by_asc(PTCol::Name)
                }
            }
            _ => {
                if asc {
                    q.order_by_asc(PTCol::Name)
                } else {
                    q.order_by_desc(PTCol::Name)
                }
            }
        };
        let ids: Vec<i32> = q
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let mut edges = vec![];
        let total = ids.len() as i32;
        for (idx, tid) in ids.into_iter().skip(off).take(lim).enumerate() {
            edges.push(gen::ProductTypeCountableEdge {
                cursor: Some(crate::common::encode_cursor(off + idx)),
                node: assemble_product_type(db, tid).await?.map(Box::new),
            });
        }
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::ProductTypeCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + edges.len() < total as usize,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Saleor `productVariant(id, sku, channel, ...)`.
    async fn product_variant(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        sku: Option<String>,
        channel: Option<String>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<Option<gen::ProductVariant>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let is_staff = crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok();
        let vid = match id
            .as_ref()
            .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
        {
            Some(v) => v,
            None => match sku.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                Some(s) => match variant_id_by_sku(db, s).await? {
                    Some(v) => v,
                    None => return Ok(None),
                },
                None => match external_reference.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                    Some(ext) => {
                        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                        match saleor_rustify_db::entities::product_productvariant::Entity::find()
                            .select_only()
                            .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                            .filter(saleor_rustify_db::entities::product_productvariant::Column::ExternalReference.eq(ext))
                            .into_tuple::<i32>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                        {
                            Some(v) => v,
                            None => return Ok(None),
                        }
                    }
                    None => return Ok(None),
                },
            },
        };
        if !is_staff {
            let ch = channel
                .or_else(|| request_channel(ctx))
                .unwrap_or_else(saleor_rustify_db::catalog::fallback_channel_slug);
            use sea_orm::{ConnectionTrait, Statement};
            let published = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT 1 FROM product_productvariant v \
                     JOIN product_productchannellisting pcl ON pcl.product_id = v.product_id \
                     JOIN channel_channel ch ON ch.id = pcl.channel_id \
                     WHERE v.id = $1 AND ch.slug = $2 AND pcl.is_published = TRUE \
                       AND NOT EXISTS ( \
                         SELECT 1 FROM product_productvariantchannellisting pvcl \
                         WHERE pvcl.variant_id = v.id AND pvcl.channel_id = pcl.channel_id \
                           AND pvcl.is_available_for_purchase = FALSE \
                       ) \
                     LIMIT 1"
                        .to_string(),
                    [vid.into(), ch.into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some();
            if !published {
                return Ok(None);
            }
        }
        let out = assemble_variants(db, vec![vid]).await?;
        Ok(out.into_iter().next().map(|(_, mut v)| {
            if !is_staff {
                for l in &mut v.channel_listings {
                    l.cost_price = None;
                }
            }
            v
        }))
    }

    /// Saleor `productVariants` list with filter/where/channel/ids/search.
    async fn product_variants(
        &self,
        ctx: &Context<'_>,
        ids: Option<Vec<ID>>,
        channel: Option<String>,
        filter: Option<gen::ProductVariantFilterInput>,
        #[graphql(name = "where")] where_input: Option<gen::ProductVariantWhereInput>,
        search: Option<String>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::ProductVariantSortingInput>,
        first: Option<i32>,
        after: Option<String>,
        before: Option<String>,
        last: Option<i32>,
    ) -> Result<Option<gen::ProductVariantCountableConnection>> {
        let _ = (sort_by, before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let is_staff = crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok();
        let empty_variants = || {
            Ok(Some(gen::ProductVariantCountableConnection {
                page_info: Some(crate::common::PageInfo {
                    has_next_page: false,
                    has_previous_page: false,
                    start_cursor: None,
                    end_cursor: None,
                }),
                edges: vec![],
                total_count: Some(0),
            }))
        };
        use sea_orm::{ConnectionTrait, Statement};
        let mut conds: Vec<String> = vec![];
        let mut params: Vec<sea_orm::Value> = vec![];
        if !is_staff {
            let ch = channel
                .or_else(|| request_channel(ctx))
                .unwrap_or_else(saleor_rustify_db::catalog::fallback_channel_slug);
            params.push(ch.into());
            let p_ch = params.len();
            conds.push(format!(
                "v.product_id IN (SELECT pcl.product_id FROM product_productchannellisting pcl \
                 JOIN channel_channel ch ON ch.id = pcl.channel_id \
                 WHERE ch.slug = ${p_ch} AND pcl.is_published = TRUE) \
                 AND EXISTS ( \
                   SELECT 1 FROM product_productvariantchannellisting pvcl \
                   JOIN channel_channel ch2 ON ch2.id = pvcl.channel_id \
                   WHERE pvcl.variant_id = v.id AND ch2.slug = ${p_ch} \
                     AND pvcl.price_amount IS NOT NULL \
                     AND (pvcl.is_available_for_purchase IS NULL OR pvcl.is_available_for_purchase = TRUE) \
                 )"
            ));
        }
        // ids arg (direct GID list)
        if let Some(id_list) = ids.as_ref() {
            if id_list.is_empty() {
                return empty_variants();
            }
            let list: Vec<i32> = id_list
                .iter()
                .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                .collect();
            if list.is_empty() {
                return empty_variants();
            }
            params.push(list.into());
            conds.push(format!("v.id = ANY(${})", params.len()));
        }
        // where input: ids + sku + updatedAt + attributes + AND/OR
        if let Some(w) = where_input.as_ref() {
            if let Some(wsql) = build_variant_where_sql(w, &mut params).map_err(Error::new)? {
                conds.push(wsql);
            }
        }
        // deprecated filter input
        if let Some(f) = filter.as_ref() {
            if let Some(skus) = f.sku.as_ref() {
                if skus.is_empty() {
                    return empty_variants();
                }
                params.push(skus.clone().into());
                conds.push(format!("v.sku = ANY(${})", params.len()));
            }
        }
        // search (name/sku)
        let search_term = search.or_else(|| filter.as_ref().and_then(|f| f.search.clone()));
        if let Some(s) = search_term.as_ref().filter(|s| !s.trim().is_empty()) {
            params.push(format!("%{s}%").into());
            let p = params.len();
            conds.push(format!("(v.name ILIKE ${p} OR v.sku ILIKE ${p})"));
        }
        let where_sql = if conds.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", conds.join(" AND "))
        };
        let all_ids: Vec<i32> = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("SELECT v.id FROM product_productvariant v {where_sql} ORDER BY v.id ASC"),
                params,
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .into_iter()
            .filter_map(|r| r.try_get::<i32>("", "id").ok())
            .collect();
        let total = all_ids.len() as i32;
        let off = after
            .and_then(|c| crate::common::decode_cursor(&c))
            .unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let page: Vec<i32> = all_ids.into_iter().skip(off).take(lim).collect();
        let assembled = assemble_variants(db, page).await?;
        let edges: Vec<_> = assembled
            .into_iter()
            .enumerate()
            .map(|(idx, (_, mut v))| {
                if !is_staff {
                    for l in &mut v.channel_listings {
                        l.cost_price = None;
                    }
                }
                gen::ProductVariantCountableEdge {
                    cursor: Some(crate::common::encode_cursor(off + idx)),
                    node: Some(v),
                }
            })
            .collect();
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(Some(gen::ProductVariantCountableConnection {
            page_info: Some(crate::common::PageInfo {
                has_next_page: off + edges.len() < total as usize,
                has_previous_page: off > 0,
                start_cursor,
                end_cursor,
            }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Saleor `category(id, slug, externalReference)`.
    async fn category(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        slug: Option<String>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        #[graphql(name = "slugLanguageCode")] _slug_language_code: Option<gen::LanguageCodeEnum>,
    ) -> Result<Option<gen::Category>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        use saleor_rustify_db::entities::product_category::{Column as CatCol, Entity as Cat};
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let row: Option<(
        i32,
        String,
        String,
        Option<String>,
        Option<String>,
        i32,
        Option<String>,
        serde_json::Value,
        serde_json::Value,
        Option<serde_json::Value>,
        Option<serde_json::Value>,
    )> =
            if let Some(i) = id {
                match saleor_rustify_db::catalog::parse_gid(&i.0) {
                    Some(n) => Cat::find_by_id(n)
                        .select_only()
                        .column(CatCol::Id)
                        .column(CatCol::Name)
                        .column(CatCol::Slug)
                        .column(CatCol::SeoTitle)
                        .column(CatCol::SeoDescription)
                        .column(CatCol::Level)
                        .column(CatCol::ExternalReference)
                        .column(CatCol::Metadata)
                        .column(CatCol::PrivateMetadata)
                        .column(CatCol::Description)
                        .column(CatCol::FullDescription)
                        .into_tuple()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?,
                    None => None,
                }
            } else if let Some(s) = slug {
                Cat::find()
                    .select_only()
                    .column(CatCol::Id)
                    .column(CatCol::Name)
                    .column(CatCol::Slug)
                    .column(CatCol::SeoTitle)
                    .column(CatCol::SeoDescription)
                    .column(CatCol::Level)
                    .column(CatCol::ExternalReference)
                    .column(CatCol::Metadata)
                    .column(CatCol::PrivateMetadata)
                    .column(CatCol::Description)
                    .column(CatCol::FullDescription)
                    .filter(CatCol::Slug.eq(s))
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            } else if let Some(ext) = external_reference {
                Cat::find()
                    .select_only()
                    .column(CatCol::Id)
                    .column(CatCol::Name)
                    .column(CatCol::Slug)
                    .column(CatCol::SeoTitle)
                    .column(CatCol::SeoDescription)
                    .column(CatCol::Level)
                    .column(CatCol::ExternalReference)
                    .column(CatCol::Metadata)
                    .column(CatCol::PrivateMetadata)
                    .column(CatCol::Description)
                    .column(CatCol::FullDescription)
                    .filter(CatCol::ExternalReference.eq(ext))
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            } else {
                None
            };
        Ok(
            row.map(|(cid, name, cslug, seo_t, seo_d, level, ext_ref, meta, priv_meta, desc, full_desc)| gen::Category {
                id: Some(ID(crate::common::gid("Category", cid))),
                private_metadata: crate::common::json_to_metadata_items(&priv_meta),
                metadata: crate::common::json_to_metadata_items(&meta),
                seo_title: seo_t,
                seo_description: seo_d,
                name: Some(name),
                description: desc.map(|v| gen::GenJSONString(v.to_string())),
                full_description: full_desc.map(|v| gen::GenJSONString(v.to_string())),
                slug: Some(cslug),
                parent: None,
                level: Some(level),
                updated_at: None,
                external_reference: ext_ref,
            }),
        )
    }

    /// Saleor `collection(id, slug, externalReference)`.
    async fn collection(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        slug: Option<String>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        #[graphql(name = "slugLanguageCode")] _slug_language_code: Option<gen::LanguageCodeEnum>,
        channel: Option<String>,
    ) -> Result<Option<gen::Collection>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let is_staff = crate::account::require_perm(ctx, "manage_products")
            .await
            .is_ok();
        use saleor_rustify_db::entities::product_collection::{Column as ColCol, Entity as Col};
        use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect, Statement};
        let cid: Option<i32> = if let Some(i) = id {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(n) => Some(n),
                None => None,
            }
        } else if let Some(s) = slug {
            Col::find()
                .select_only()
                .column(ColCol::Id)
                .filter(ColCol::Slug.eq(s))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        } else if let Some(ext) = external_reference {
            Col::find()
                .select_only()
                .column(ColCol::Id)
                .filter(ColCol::ExternalReference.eq(ext))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        } else {
            None
        };
        let Some(cid) = cid else {
            return Ok(None);
        };
        if !is_staff {
            let eff_ch = channel
                .or_else(|| request_channel(ctx))
                .filter(|c| !c.trim().is_empty());
            let visible = match eff_ch {
                Some(ch) => db
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT 1 FROM product_collectionchannellisting l \
                         JOIN channel_channel ch ON ch.id = l.channel_id \
                         WHERE l.collection_id = $1 AND ch.slug = $2 AND l.is_published = TRUE \
                         LIMIT 1",
                        [cid.into(), ch.into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some(),
                None => db
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT 1 FROM product_collectionchannellisting l \
                         WHERE l.collection_id = $1 AND l.is_published = TRUE \
                         LIMIT 1",
                        [cid.into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some(),
            };
            if !visible {
                return Ok(None);
            }
        }
        let mut res = collection_payload(db, cid).await?;
        if !is_staff {
            if let Some(ref mut c) = res {
                c.private_metadata = vec![];
            }
        }
        Ok(res)
    }
}

/// Shared list assembly: type/category enrichment (2 batched queries) +
/// row mapping. Used by `products` and `product`.
/// Full product-page assembly (dashboard details parity). Populatedb rows
/// carry media, channel listings, stocks, collections and attributes — all
/// of it is exposed here in batched queries, never N+1.
pub(crate) struct VariantBatches {
    pub(crate) vbase: std::collections::HashMap<
        i32,
        (
            Option<String>,
            String,
            bool,
            Option<i32>,
            Option<chrono::DateTime<chrono::Utc>>,
        ),
    >,
    vlist: std::collections::HashMap<
        i32,
        Vec<(
            i32,
            i32,
            Option<rust_decimal::Decimal>,
            Option<rust_decimal::Decimal>,
            String,
            Option<rust_decimal::Decimal>,
            bool,
            Option<i32>,
        )>,
    >,
    channels: std::collections::HashMap<i32, gen::Channel>,
    stocks: std::collections::HashMap<i32, Vec<gen::Stock>>,
    variant_media: std::collections::HashMap<i32, Vec<gen::ProductMedia>>,
    vattrs: std::collections::HashMap<i32, Vec<gen::SelectedAttribute>>,
    product_ids: std::collections::HashMap<i32, i32>,
    vmeta: std::collections::HashMap<
        i32,
        (
            Vec<crate::common::MetadataItem>,
            Vec<crate::common::MetadataItem>,
        ),
    >,
}

fn money(amount: rust_decimal::Decimal, currency: String) -> crate::common::Money {
    crate::common::Money {
        amount: amount.to_string().parse::<f64>().unwrap_or(0.0),
        currency,
        fraction_digits: None,
    }
}

pub(crate) async fn load_variant_batches(
    db: &sea_orm::DatabaseConnection,
    vids: &[i32],
) -> Result<VariantBatches> {
    use sea_orm::{ConnectionTrait, Statement};
    use std::collections::{HashMap, HashSet};
    let mut b = VariantBatches {
        vbase: HashMap::new(),
        vlist: HashMap::new(),
        channels: HashMap::new(),
        stocks: HashMap::new(),
        variant_media: HashMap::new(),
        vattrs: HashMap::new(),
        product_ids: HashMap::new(),
        vmeta: HashMap::new(),
    };
    if vids.is_empty() {
        return Ok(b);
    }
    let in_list = (1..=vids.len())
        .map(|i| format!("${i}"))
        .collect::<Vec<_>>()
        .join(", ");
    let params: Vec<sea_orm::Value> = vids.iter().map(|i| (*i).into()).collect();
    let q = |sql: String, params: Vec<sea_orm::Value>| async move {
        db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            params,
        ))
        .await
    };
    for r in q(format!("SELECT id, product_id, sku, name, track_inventory, quantity_limit_per_customer, updated_at, metadata, private_metadata FROM product_productvariant WHERE id IN ({in_list})"), params.clone())
        .await.map_err(|e| Error::new(e.to_string()))? {
        if let Ok(vid) = r.try_get::<i32>("", "id") {
            if let Ok(pid) = r.try_get::<i32>("", "product_id") {
                b.product_ids.insert(vid, pid);
            }
            let md = r
                .try_get::<serde_json::Value>("", "metadata")
                .map(|v| crate::common::json_to_metadata_items(&v))
                .unwrap_or_default();
            let pmd = r
                .try_get::<serde_json::Value>("", "private_metadata")
                .map(|v| crate::common::json_to_metadata_items(&v))
                .unwrap_or_default();
            b.vmeta.insert(vid, (md, pmd));
            b.vbase.insert(vid, (
                r.try_get::<Option<String>>("", "sku").ok().flatten(),
                r.try_get::<String>("", "name").unwrap_or_default(),
                r.try_get::<bool>("", "track_inventory").unwrap_or(true),
                r.try_get::<Option<i32>>("", "quantity_limit_per_customer").ok().flatten(),
                r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "updated_at").ok().flatten()));
        }
    }
    let mut chan_ids: HashSet<i32> = HashSet::new();
    for r in q(format!("SELECT id, variant_id, channel_id, price_amount, cost_price_amount, currency, prior_price_amount, is_available_for_purchase, preorder_quantity_threshold FROM product_productvariantchannellisting WHERE variant_id IN ({in_list})"), params.clone())
        .await.map_err(|e| Error::new(e.to_string()))? {
        if let (Ok(lid), Ok(vid), Ok(ch)) = (r.try_get::<i32>("", "id"), r.try_get::<i32>("", "variant_id"), r.try_get::<i32>("", "channel_id")) {
            chan_ids.insert(ch);
            b.vlist.entry(vid).or_default().push((
                lid, ch,
                r.try_get::<Option<rust_decimal::Decimal>>("", "price_amount").ok().flatten(),
                r.try_get::<Option<rust_decimal::Decimal>>("", "cost_price_amount").ok().flatten(),
                r.try_get::<String>("", "currency").unwrap_or_else(|_| "USD".into()),
                r.try_get::<Option<rust_decimal::Decimal>>("", "prior_price_amount").ok().flatten(),
                r.try_get::<bool>("", "is_available_for_purchase").unwrap_or(true),
                r.try_get::<Option<i32>>("", "preorder_quantity_threshold").ok().flatten(),
            ));
        }
    }
    if !chan_ids.is_empty() {
        let cl = (1..=chan_ids.len())
            .map(|i| format!("${i}"))
            .collect::<Vec<_>>()
            .join(", ");
        for r in q(format!("SELECT id, slug, name, currency_code, is_active, default_country FROM channel_channel WHERE id IN ({cl})"),
            chan_ids.into_iter().map(|i| i.into()).collect()).await.map_err(|e| Error::new(e.to_string()))? {
            if let Ok(cid) = r.try_get::<i32>("", "id") {
                let dc = r.try_get::<String>("", "default_country").unwrap_or_else(|_| "US".into());
                let mut c = metadata::lit_channel(crate::common::gid("Channel", cid), vec![], vec![]);
                c.slug = r.try_get::<String>("", "slug").ok();
                c.name = r.try_get::<String>("", "name").ok();
                c.is_active = r.try_get::<bool>("", "is_active").ok();
                c.currency_code = r.try_get::<String>("", "currency_code").ok();
                c.default_country = Some(crate::common::GqlCountryDisplay { code: dc.clone(), country: dc });
                b.channels.insert(cid, c);
            }
        }
    }
    // stocks + warehouses
    let mut raw: Vec<(i32, i32, String, i32, i32)> = vec![];
    let mut wh_ids: HashSet<String> = HashSet::new();
    for r in q(format!("SELECT id, product_variant_id, warehouse_id::text AS warehouse_id, quantity, quantity_allocated FROM warehouse_stock WHERE product_variant_id IN ({in_list})"), params.clone())
        .await.map_err(|e| Error::new(e.to_string()))? {
        if let (Ok(sid), Ok(vid), Ok(wh), Ok(qty), Ok(alc)) = (
            r.try_get::<i32>("", "id"), r.try_get::<i32>("", "product_variant_id"),
            r.try_get::<String>("", "warehouse_id"), r.try_get::<i32>("", "quantity"),
            r.try_get::<i32>("", "quantity_allocated")) {
            wh_ids.insert(wh.clone());
            raw.push((sid, vid, wh, qty, alc));
        }
    }
    let mut wh_names: HashMap<String, (String, String, Option<String>)> = HashMap::new();
    if !wh_ids.is_empty() {
        let list = wh_ids
            .iter()
            .enumerate()
            .map(|(i, _)| format!("${}::uuid", i + 1))
            .collect::<Vec<_>>()
            .join(", ");
        for w in q(
            format!("SELECT id::text AS id, name, slug FROM warehouse_warehouse WHERE id IN ({list})"),
            wh_ids.into_iter().map(|s| s.into()).collect(),
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?
        {
            if let (Ok(id), Ok(name)) = (
                w.try_get::<String>("", "id"),
                w.try_get::<String>("", "name"),
            ) {
                let slug = w.try_get::<String>("", "slug").ok();
                wh_names.insert(id.clone(), (id, name, slug));
            }
        }
    }
    for (sid, vid, wh, qty, alc) in raw {
        let (wgid, wname, wslug) = wh_names
            .get(&wh)
            .cloned()
            .unwrap_or_else(|| (wh.clone(), wh.clone(), None));
        let mut w = metadata::lit_warehouse(crate::common::gid("Warehouse", &wgid), vec![], vec![]);
        w.name = Some(wname);
        w.slug = wslug;
        b.stocks.entry(vid).or_default().push(gen::Stock {
            id: Some(ID(crate::common::gid("Stock", sid))),
            warehouse: Some(w),
            quantity: Some(qty),
            quantity_allocated: Some(alc),
            quantity_reserved: Some(0),
            product_variant: None,
        });
    }
    // variant media (through m2m, objects from product media rows)
    let mut media_ids: HashMap<i32, Vec<i32>> = HashMap::new();
    let mut all_mids: HashSet<i32> = HashSet::new();
    for r in q(
        format!(
            "SELECT variant_id, media_id FROM product_variantmedia WHERE variant_id IN ({in_list})"
        ),
        params.clone(),
    )
    .await
    .map_err(|e| Error::new(e.to_string()))?
    {
        if let (Ok(v), Ok(m)) = (
            r.try_get::<i32>("", "variant_id"),
            r.try_get::<i32>("", "media_id"),
        ) {
            media_ids.entry(v).or_default().push(m);
            all_mids.insert(m);
        }
    }
    if !all_mids.is_empty() {
        let ml = (1..=all_mids.len())
            .map(|i| format!("${i}"))
            .collect::<Vec<_>>()
            .join(", ");
        let mut by_id: HashMap<i32, gen::ProductMedia> = HashMap::new();
        for r in q(
            format!(
                "SELECT id, alt, sort_order, \"type\" FROM product_productmedia WHERE id IN ({ml})"
            ),
            all_mids.into_iter().map(|i| i.into()).collect(),
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?
        {
            if let Ok(mid) = r.try_get::<i32>("", "id") {
                let mut m = metadata::lit_product_media(
                    crate::common::gid("ProductMedia", mid),
                    vec![],
                    vec![],
                );
                m.alt = Some(r.try_get::<String>("", "alt").unwrap_or_default());
                m.sort_order = r.try_get::<Option<i32>>("", "sort_order").ok().flatten();
                m.r#type = r.try_get::<String>("", "type").ok();
                by_id.insert(mid, m);
            }
        }
        for (v, mids) in media_ids {
            b.variant_media.insert(
                v,
                mids.into_iter()
                    .filter_map(|m| by_id.get(&m).cloned())
                    .collect(),
            );
        }
    }
    // variant attributes
    for r in q(format!("SELECT av.variant_id, v.id AS vid, v.name AS vname, v.slug AS vslug, a.id AS aid, a.name AS aname FROM attribute_assignedvariantattributevalue av JOIN attribute_attributevalue v ON v.id = av.value_id JOIN attribute_attribute a ON a.id = v.attribute_id WHERE av.variant_id IN ({in_list})"), params)
        .await.map_err(|e| Error::new(e.to_string()))? {
        if let (Ok(vid), Ok(vvid), Ok(aid)) = (r.try_get::<i32>("", "variant_id"), r.try_get::<i32>("", "vid"), r.try_get::<i32>("", "aid")) {
            let mut a = metadata::lit_attribute(crate::common::gid("Attribute", aid), vec![], vec![]);
            a.name = r.try_get::<String>("", "aname").ok();
            let mut aval = metadata::lit_attribute_value(crate::common::gid("AttributeValue", vvid), vec![], vec![]);
            aval.name = r.try_get::<String>("", "vname").ok();
            aval.slug = r.try_get::<String>("", "vslug").ok();
            b.vattrs.entry(vid).or_default().push(gen::SelectedAttribute { attribute: Some(a), values: vec![aval] });
        }
    }
    Ok(b)
}

pub(crate) fn build_variant(
    m: &VariantBatches,
    vid: i32,
    fb_name: String,
    fb_sku: String,
    fb_qty: i32,
) -> gen::ProductVariant {
    let (sku, name, track, limit, updated) =
        m.vbase
            .get(&vid)
            .cloned()
            .unwrap_or((Some(fb_sku), fb_name, true, None, None));
    let listings: Vec<gen::ProductVariantChannelListing> = m
        .vlist
        .get(&vid)
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .map(
            |(lid, ch, price, cost, cur, prior_price, is_avail, preorder)| {
                let margin = match (price, cost) {
                    (Some(p), Some(c)) if p != rust_decimal::Decimal::ZERO => {
                        ((p - c) / p * rust_decimal::Decimal::from(100))
                            .round()
                            .to_string()
                            .parse::<i32>()
                            .ok()
                    }
                    _ => None,
                };
                gen::ProductVariantChannelListing {
                    id: Some(ID(crate::common::gid("ProductVariantChannelListing", lid))),
                    channel: m.channels.get(&ch).cloned(),
                    price: price.map(|p| money(p, cur.clone())),
                    cost_price: cost.map(|c| money(c, cur.clone())),
                    prior_price: prior_price.map(|p| money(p, cur.clone())),
                    margin,
                    is_available_for_purchase: Some(is_avail),
                    preorder_threshold: preorder.map(|q| gen::PreorderThreshold {
                        quantity: Some(q),
                        sold_units: 0,
                    }),
                }
            },
        )
        .collect();
    let stocks = m.stocks.get(&vid).cloned().unwrap_or_default();
    // Stock math is the truth for availability (core qty mirrors it on the
    // list path; the grid path synthesizes core rows with qty 0).
    let qty = stocks
        .iter()
        .map(|s| s.quantity.unwrap_or(0) - s.quantity_allocated.unwrap_or(0))
        .sum::<i32>()
        .max(0);
    let qty_avail = if stocks.is_empty() { fb_qty } else { qty };
    let (metadata, private_metadata) = m.vmeta.get(&vid).cloned().unwrap_or_default();
    gen::ProductVariant {
        id: Some(ID(crate::common::gid("ProductVariant", vid))),
        name: Some(name),
        sku,
        quantity_available: Some(qty_avail),
        private_metadata,
        metadata,
        track_inventory: Some(track),
        quantity_limit_per_customer: limit,
        weight: None,
        channel_listings: listings,
        media: m.variant_media.get(&vid).cloned().unwrap_or_default(),
        stocks,
        updated_at: updated,
        product: m.product_ids.get(&vid).map(|pid| {
            Box::new(crate::metadata::lit_product(
                crate::common::gid("Product", *pid),
                vec![],
                vec![],
            ))
        }),
    }
}

/// Variant attributes for `ProductVariant.attributes(variantSelection:)`
/// (selection scope accepted-ignored: assignments carry no scope column).
pub(crate) async fn variant_attributes(
    db: &sea_orm::DatabaseConnection,
    variant_gid: &str,
) -> Vec<gen::SelectedAttribute> {
    let Some(vid) = saleor_rustify_db::catalog::parse_gid(variant_gid) else {
        return vec![];
    };
    load_variant_batches(db, &[vid])
        .await
        .map(|m| m.vattrs.get(&vid).cloned().unwrap_or_default())
        .unwrap_or_default()
}

pub(crate) async fn assemble_list_products(
    db: &sea_orm::DatabaseConnection,
    all: Vec<saleor_rustify_core::product::Product>,
) -> Result<Vec<gen::Product>> {
    use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect, Statement};
    use std::collections::{HashMap, HashSet};
    let pids: Vec<i32> = all
        .iter()
        .filter_map(|p| p.id.parse::<i32>().ok())
        .collect();
    let vids: Vec<i32> = all
        .iter()
        .flat_map(|p| &p.variants)
        .filter_map(|v| v.id.parse::<i32>().ok())
        .collect();
    let in_list = |n: usize| {
        (1..=n)
            .map(|i| format!("${i}"))
            .collect::<Vec<_>>()
            .join(", ")
    };
    let qall = |sql: String, params: Vec<sea_orm::Value>| async move {
        db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            params,
        ))
        .await
    };
    let vb = load_variant_batches(db, &vids).await?;
    // --- product extras (description/seo/rating/tax) ---
    let mut extras: HashMap<
        i32,
        (
            Option<String>,
            Option<String>,
            Option<String>,
            Option<f64>,
            Option<i32>,
            Option<String>,
            Option<chrono::DateTime<chrono::Utc>>,
        ),
    > = HashMap::new();
    let mut prod_meta: HashMap<i32, (serde_json::Value, serde_json::Value)> = HashMap::new();
    if !pids.is_empty() {
        let rows = qall(format!("SELECT id, description::text, seo_title, seo_description, rating, tax_class_id, external_reference, updated_at, metadata, private_metadata FROM product_product WHERE id IN ({})", in_list(pids.len())),
                pids.iter().map(|i| (*i).into()).collect()).await.map_err(|e| Error::new(e.to_string()))?;
        for r in rows {
            let rid = r.try_get::<i32>("", "id")
                .map_err(|e| Error::new(e.to_string()))?;
            prod_meta.insert(
                rid,
                (
                    r.try_get::<serde_json::Value>("", "metadata").unwrap_or_else(|_| serde_json::json!({})),
                    r.try_get::<serde_json::Value>("", "private_metadata").unwrap_or_else(|_| serde_json::json!({})),
                ),
            );
            extras.insert(
                rid,
                (
                    r.try_get::<Option<String>>("", "description")
                        .ok()
                        .flatten(),
                    r.try_get::<Option<String>>("", "seo_title").ok().flatten(),
                    r.try_get::<Option<String>>("", "seo_description")
                        .ok()
                        .flatten(),
                    r.try_get::<Option<f64>>("", "rating").ok().flatten(),
                    r.try_get::<Option<i32>>("", "tax_class_id").ok().flatten(),
                    r.try_get::<Option<String>>("", "external_reference")
                        .ok()
                        .flatten(),
                    r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "updated_at")
                        .ok()
                        .flatten(),
                ),
            );
        }
    }
    let tax_ids: HashSet<i32> = extras.values().filter_map(|e| e.4).collect();
    let mut tax_names: HashMap<i32, String> = HashMap::new();
    if !tax_ids.is_empty() {
        let rows = qall(
            format!(
                "SELECT id, name FROM tax_taxclass WHERE id IN ({})",
                in_list(tax_ids.len())
            ),
            tax_ids.into_iter().map(|i| i.into()).collect(),
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        for r in rows {
            if let (Ok(id), Ok(name)) =
                (r.try_get::<i32>("", "id"), r.try_get::<String>("", "name"))
            {
                tax_names.insert(id, name);
            }
        }
    }
    // --- product media ---
    let mut media_by_product: HashMap<i32, Vec<gen::ProductMedia>> = HashMap::new();
    if !pids.is_empty() {
        let rows = qall(format!("SELECT id, product_id, alt, sort_order, \"type\" FROM product_productmedia WHERE product_id IN ({}) ORDER BY sort_order NULLS LAST, id", in_list(pids.len())),
                pids.iter().map(|i| (*i).into()).collect()).await.map_err(|e| Error::new(e.to_string()))?;
        for r in rows {
            let (Ok(mid), pid) = (
                r.try_get::<i32>("", "id"),
                r.try_get::<Option<i32>>("", "product_id").ok().flatten(),
            ) else {
                continue;
            };
            let mut m = metadata::lit_product_media(
                crate::common::gid("ProductMedia", mid),
                vec![],
                vec![],
            );
            m.alt = Some(r.try_get::<String>("", "alt").unwrap_or_default());
            m.sort_order = r.try_get::<Option<i32>>("", "sort_order").ok().flatten();
            m.r#type = r.try_get::<String>("", "type").ok();
            if let Some(pid) = pid {
                media_by_product.entry(pid).or_default().push(m);
            }
        }
    }
    // --- product listings ---
    let mut plist: HashMap<
        i32,
        Vec<(
            i32,
            i32,
            bool,
            Option<chrono::DateTime<chrono::Utc>>,
            Option<chrono::DateTime<chrono::Utc>>,
            bool,
        )>,
    > = HashMap::new();
    let mut pchan: HashMap<i32, gen::Channel> = HashMap::new();
    if !pids.is_empty() {
        let rows = qall(format!("SELECT l.id, l.product_id, l.channel_id, l.is_published, l.published_at, l.available_for_purchase_at, l.visible_in_listings, c.slug, c.name, c.currency_code, c.is_active, c.default_country FROM product_productchannellisting l JOIN channel_channel c ON c.id = l.channel_id WHERE l.product_id IN ({})", in_list(pids.len())),
                pids.iter().map(|i| (*i).into()).collect()).await.map_err(|e| Error::new(e.to_string()))?;
        for r in rows {
            let (Ok(lid), Ok(pid), Ok(ch)) = (
                r.try_get::<i32>("", "id"),
                r.try_get::<i32>("", "product_id"),
                r.try_get::<i32>("", "channel_id"),
            ) else {
                continue;
            };
            let dc = r
                .try_get::<String>("", "default_country")
                .unwrap_or_else(|_| "US".into());
            let mut c = metadata::lit_channel(crate::common::gid("Channel", ch), vec![], vec![]);
            c.slug = r.try_get::<String>("", "slug").ok();
            c.name = r.try_get::<String>("", "name").ok();
            c.is_active = r.try_get::<bool>("", "is_active").ok();
            c.currency_code = r.try_get::<String>("", "currency_code").ok();
            c.default_country = Some(crate::common::GqlCountryDisplay {
                code: dc.clone(),
                country: dc,
            });
            pchan.insert(ch, c);
            plist.entry(pid).or_default().push((
                lid,
                ch,
                r.try_get::<bool>("", "is_published").unwrap_or(false),
                r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "published_at")
                    .ok()
                    .flatten(),
                r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "available_for_purchase_at")
                    .ok()
                    .flatten(),
                r.try_get::<bool>("", "visible_in_listings")
                    .unwrap_or(false),
            ));
        }
    }
    // --- collections ---
    let mut colls: HashMap<i32, Vec<gen::Collection>> = HashMap::new();
    if !pids.is_empty() {
        let rows = qall(format!("SELECT cp.product_id, c.id, c.name, c.slug FROM product_collectionproduct cp JOIN product_collection c ON c.id = cp.collection_id WHERE cp.product_id IN ({})", in_list(pids.len())),
                pids.iter().map(|i| (*i).into()).collect()).await.map_err(|e| Error::new(e.to_string()))?;
        for r in rows {
            if let (Ok(pid), Ok(cid)) = (
                r.try_get::<i32>("", "product_id"),
                r.try_get::<i32>("", "id"),
            ) {
                let mut c =
                    metadata::lit_collection(crate::common::gid("Collection", cid), vec![], vec![]);
                c.name = r.try_get::<String>("", "name").ok();
                c.slug = r.try_get::<String>("", "slug").ok();
                colls.entry(pid).or_default().push(c);
            }
        }
    }
    // --- product attributes ---
    let mut pattrs: HashMap<i32, Vec<gen::SelectedAttribute>> = HashMap::new();
    if !pids.is_empty() {
        let rows = qall(
            format!(
                "SELECT ap.product_id, \
                        a.id AS aid, a.name AS aname, a.slug AS aslug, a.input_type AS ainput, \
                        a.visible_in_storefront AS avis, a.entity_type AS aent, \
                        v.id AS vid, v.name AS vname, v.slug AS vslug, v.value AS vval, \
                        v.plain_text AS vplain, v.rich_text AS vrich, v.boolean AS vbool, \
                        v.date_time AS vdt, v.file_url AS vfile, v.content_type AS vct, \
                        v.reference_page_id AS rpage, v.reference_product_id AS rprod, \
                        v.reference_variant_id AS rvar, v.reference_category_id AS rcat, \
                        v.reference_collection_id AS rcol \
                 FROM attribute_assignedproductattributevalue ap \
                 JOIN attribute_attributevalue v ON v.id = ap.value_id \
                 JOIN attribute_attribute a ON a.id = v.attribute_id \
                 WHERE ap.product_id IN ({}) \
                 ORDER BY ap.product_id, COALESCE(ap.sort_order, 0), COALESCE(v.sort_order, 0), v.id",
                in_list(pids.len())
            ),
            pids.iter().map(|i| (*i).into()).collect(),
        )
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        let mut p_order: HashMap<i32, Vec<i32>> = HashMap::new();
        let mut p_grouped: HashMap<(i32, i32), (gen::Attribute, Vec<gen::AttributeValue>)> =
            HashMap::new();
        for r in rows {
            let (Ok(pid), Ok(vid), Ok(aid)) = (
                r.try_get::<i32>("", "product_id"),
                r.try_get::<i32>("", "vid"),
                r.try_get::<i32>("", "aid"),
            ) else {
                continue;
            };
            let input_type = r.try_get::<String>("", "ainput").ok();
            let entry = p_grouped.entry((pid, aid)).or_insert_with(|| {
                p_order.entry(pid).or_default().push(aid);
                let mut a =
                    metadata::lit_attribute(crate::common::gid("Attribute", aid), vec![], vec![]);
                a.name = r.try_get::<String>("", "aname").ok();
                a.slug = r.try_get::<String>("", "aslug").ok();
                a.input_type = input_type.clone();
                a.visible_in_storefront = r.try_get::<bool>("", "avis").ok();
                a.entity_type = r.try_get::<Option<String>>("", "aent").ok().flatten();
                (a, vec![])
            });
            let mut av = metadata::lit_attribute_value(
                crate::common::gid("AttributeValue", vid),
                vec![],
                vec![],
            );
            av.name = r.try_get::<String>("", "vname").ok();
            av.slug = r.try_get::<String>("", "vslug").ok();
            av.value = r.try_get::<String>("", "vval").ok();
            av.input_type = input_type;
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
        for (pid, aids) in p_order {
            let list = aids
                .into_iter()
                .filter_map(|aid| {
                    let (a, values) = p_grouped.remove(&(pid, aid))?;
                    Some(gen::SelectedAttribute {
                        attribute: Some(a),
                        values,
                    })
                })
                .collect();
            pattrs.insert(pid, list);
        }
    }
    // --- product rows (type + category batches kept) ---
    let type_ids: HashSet<i32> = all
        .iter()
        .filter_map(|p| p.product_type_id.parse::<i32>().ok())
        .collect();
    let mut types: HashMap<i32, (String, String, bool)> = HashMap::new();
    if !type_ids.is_empty() {
        let rows = saleor_rustify_db::entities::product_producttype::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::product_producttype::Column::Id)
            .column(saleor_rustify_db::entities::product_producttype::Column::Name)
            .column(saleor_rustify_db::entities::product_producttype::Column::Slug)
            .column(saleor_rustify_db::entities::product_producttype::Column::HasVariants)
            .filter(
                saleor_rustify_db::entities::product_producttype::Column::Id
                    .is_in(type_ids.into_iter().collect::<Vec<_>>()),
            )
            .into_tuple::<(i32, String, String, bool)>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        for (id, name, slug, hv) in rows {
            types.insert(id, (name, slug, hv));
        }
    }
    let cat_ids: HashSet<i32> = all
        .iter()
        .filter_map(|p| p.category_id.as_ref().and_then(|c| c.parse::<i32>().ok()))
        .collect();
    let mut cats: HashMap<i32, (String, String)> = HashMap::new();
    if !cat_ids.is_empty() {
        let rows = saleor_rustify_db::entities::product_category::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::product_category::Column::Id)
            .column(saleor_rustify_db::entities::product_category::Column::Name)
            .column(saleor_rustify_db::entities::product_category::Column::Slug)
            .filter(
                saleor_rustify_db::entities::product_category::Column::Id
                    .is_in(cat_ids.into_iter().collect::<Vec<_>>()),
            )
            .into_tuple::<(i32, String, String)>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        for (id, name, slug) in rows {
            cats.insert(id, (name, slug));
        }
    }
    // price ranges per (product, channel) from variant listings.
    let mut ranges: HashMap<(i32, i32), (rust_decimal::Decimal, rust_decimal::Decimal, String)> =
        HashMap::new();
    for p in &all {
        if let Ok(pid) = p.id.parse::<i32>() {
            for v in &p.variants {
                if let Ok(vid) = v.id.parse::<i32>() {
                    if let Some(ls) = vb.vlist.get(&vid) {
                        for (_, ch, price, _, cur, _, _, _) in ls {
                            if let Some(pr) = price {
                                ranges
                                    .entry((pid, *ch))
                                    .and_modify(|e| {
                                        if *pr < e.0 {
                                            e.0 = *pr;
                                        }
                                        if *pr > e.1 {
                                            e.1 = *pr;
                                        }
                                    })
                                    .or_insert((*pr, *pr, cur.clone()));
                            }
                        }
                    }
                }
            }
        }
    }
    let taxed = |amount: rust_decimal::Decimal, currency: String| crate::order::GqlTaxedMoney {
        currency: Some(currency.clone()),
        gross: money(amount, currency.clone()),
        net: money(amount, currency),
        tax: None,
    };
    // variant channels come from the SHARED batch (single source of truth
    // for listing channels); product listings carry their own join.
    let page: Vec<gen::Product> = all
        .into_iter()
        .map(|p| {
            let pid: i32 = p.id.parse().unwrap_or(-1);
            let default_variant = p
                .variants
                .iter()
                .next()
                .and_then(|v| v.id.parse::<i32>().ok())
                .map(|vid| {
                    let core_v = p
                        .variants
                        .iter()
                        .find(|v| v.id.parse::<i32>().ok() == Some(vid))
                        .unwrap();
                    build_variant(
                        &vb,
                        vid,
                        core_v.name.clone(),
                        core_v.sku.clone(),
                        core_v.quantity_available,
                    )
                });
            let listings: Vec<gen::ProductChannelListing> = plist
                .get(&pid)
                .cloned()
                .unwrap_or_default()
                .into_iter()
                .map(|(lid, ch, pub_, pub_at, avail_at, vis)| {
                    let pricing =
                        ranges
                            .get(&(pid, ch))
                            .map(|(lo, hi, c)| gen::ProductPricingInfo {
                                price_range: Some(gen::TaxedMoneyRange {
                                    start: Some(taxed(*lo, c.clone())),
                                    stop: Some(taxed(*hi, c.clone())),
                                }),
                                on_sale_val: None,
                                price_range_undiscounted_val: None,
                            });
                    gen::ProductChannelListing {
                        id: Some(ID(crate::common::gid("ProductChannelListing", lid))),
                        published_at: pub_at,
                        is_published: Some(pub_),
                        channel: pchan
                            .get(&ch)
                            .cloned()
                            .or_else(|| vb.channels.get(&ch).cloned()),
                        visible_in_listings: Some(vis),
                        available_for_purchase_at: avail_at,
                        is_available_for_purchase: Some(pub_),
                        pricing,
                    }
                })
                .collect();
            let any_pub = plist
                .get(&pid)
                .map(|ls| ls.iter().any(|l| l.2))
                .unwrap_or(false);
            // Saleor resolves the request channel's listing; channel-agnostic
            // assembly reports the earliest date (exact on single-channel setups).
            let avail_at = plist
                .get(&pid)
                .map(|ls| ls.iter().filter_map(|l| l.4).min())
                .unwrap_or(None);
            let (desc, seo_t, seo_d, rating, tax_id, ext_ref, updated) = extras
                .get(&pid)
                .cloned()
                .unwrap_or((None, None, None, None, None, None, None));
            // Legacy `variants` list (custom-API compat): same assembly as
            // `defaultVariant`, for every variant of the product.
            let all_variants: Vec<gen::ProductVariant> = p
                .variants
                .iter()
                .filter_map(|cv| {
                    cv.id.parse::<i32>().ok().map(|vid| {
                        build_variant(
                            &vb,
                            vid,
                            cv.name.clone(),
                            cv.sku.clone(),
                            cv.quantity_available,
                        )
                    })
                })
                .collect();
            let (p_meta, p_priv_meta) = prod_meta
                .get(&pid)
                .map(|(m, pm)| (crate::common::json_to_metadata_items(m), crate::common::json_to_metadata_items(pm)))
                .unwrap_or_default();
            gen::Product {
                id: Some(ID(crate::common::gid("Product", &p.id))),
                available_for_purchase_at: avail_at,
                name: Some(p.name),
                slug: Some(p.slug),
                default_variant,
                private_metadata: p_priv_meta,
                metadata: p_meta,
                seo_title: seo_t,
                seo_description: seo_d,
                description: desc.map(gen::GenJSONString),
                product_type: p
                    .product_type_id
                    .parse::<i32>()
                    .ok()
                    .and_then(|tid| types.get(&tid))
                    .map(|(name, slug, hv)| gen::ProductType {
                        id: Some(ID(crate::common::gid("ProductType", &p.product_type_id))),
                        private_metadata: vec![],
                        metadata: vec![],
                        name: Some(name.clone()),
                        slug: Some(slug.clone()),
                        has_variants: Some(*hv),
                        is_shipping_required: None,
                        weight: None,
                        kind: None,
                        tax_class: None,
                        assigned_variant_attributes: vec![],
                        product_attributes: vec![],
                    }),
                category: p
                    .category_id
                    .as_ref()
                    .and_then(|c| c.parse::<i32>().ok())
                    .and_then(|cid| cats.get(&cid))
                    .map(|(name, slug)| gen::Category {
                        id: Some(ID(crate::common::gid(
                            "Category",
                            p.category_id.clone().unwrap_or_default(),
                        ))),
                        private_metadata: vec![],
                        metadata: vec![],
                        seo_title: None,
                        seo_description: None,
                        name: Some(name.clone()),
                        description: None,
                        full_description: None,
                        slug: Some(slug.clone()),
                        parent: None,
                        level: None,
                        updated_at: None,
                        external_reference: None,
                    }),
                created: None,
                updated_at: updated,
                weight: None,
                rating,
                variants: Some(all_variants),
                external_reference: ext_ref,
                is_available: Some(any_pub),
                attributes: pattrs.get(&pid).cloned().unwrap_or_default(),
                channel_listings: listings,
                media: media_by_product.get(&pid).cloned().unwrap_or_default(),
                collections: colls.get(&pid).cloned().unwrap_or_default(),
                is_available_for_purchase: Some(any_pub),
                tax_class: tax_id.and_then(|t| tax_names.get(&t)).map(|n| {
                    let mut tc = metadata::lit_tax_class(
                        crate::common::gid("TaxClass", tax_id.unwrap_or(0)),
                        vec![],
                        vec![],
                    );
                    tc.name = Some(n.clone());
                    tc
                }),
            }
        })
        .collect();
    Ok(page)
}

/// Full variant assembly for arbitrary variant ids (grids, payloads).
pub(crate) async fn assemble_variants(
    db: &sea_orm::DatabaseConnection,
    variant_ids: Vec<i32>,
) -> Result<Vec<(i32, gen::ProductVariant)>> {
    if variant_ids.is_empty() {
        return Ok(vec![]);
    }
    let vb = load_variant_batches(db, &variant_ids).await?;
    let mut out: Vec<(i32, gen::ProductVariant)> = variant_ids
        .iter()
        .map(|vid| {
            let (sku, name, _, _, _) =
                vb.vbase
                    .get(vid)
                    .cloned()
                    .unwrap_or((None, String::new(), true, None, None));
            (
                *vid,
                build_variant(&vb, *vid, name, sku.unwrap_or_default(), 0),
            )
        })
        .collect();
    out.sort_by_key(|t| t.0);
    Ok(out)
}

pub(crate) fn strip_variant_cost_price(v: &mut gen::ProductVariant) {
    for l in &mut v.channel_listings {
        l.cost_price = None;
    }
}

pub(crate) fn strip_product_cost_price(p: &mut gen::Product) {
    if let Some(dv) = &mut p.default_variant {
        strip_variant_cost_price(dv);
    }
    if let Some(vs) = &mut p.variants {
        for v in vs {
            strip_variant_cost_price(v);
        }
    }
}

/// Remove variants marked `is_available_for_purchase = FALSE` in `channel_slug`
/// for non-staff callers. Returns `true` when the product had variants and ALL
/// of them are unavailable in that channel (product should be hidden from lists).
fn hide_unavailable_variants(p: &mut gen::Product, channel_slug: &str) -> bool {
    let is_unavail = |v: &gen::ProductVariant| {
        v.channel_listings.iter().any(|l| {
            l.channel.as_ref().and_then(|c| c.slug.as_deref()) == Some(channel_slug)
                && l.is_available_for_purchase == Some(false)
        })
    };
    if let Some(dv) = p.default_variant.as_ref() {
        if is_unavail(dv) {
            p.default_variant = None;
        }
    }
    if let Some(vs) = p.variants.as_mut() {
        let had = !vs.is_empty();
        vs.retain(|v| !is_unavail(v));
        return had && vs.is_empty();
    }
    false
}

/// Variants grid (`product.productVariants`) with search + pagination.
pub(crate) async fn product_variants_page(
    db: &sea_orm::DatabaseConnection,
    product_id: i32,
    search: Option<String>,
    first: Option<i32>,
    after: Option<String>,
    include_cost_price: bool,
) -> Result<Option<gen::ProductVariantCountableConnection>> {
    use sea_orm::{ConnectionTrait, Statement};
    let mut sql = "SELECT id FROM product_productvariant WHERE product_id = $1".to_string();
    let mut params: Vec<sea_orm::Value> = vec![product_id.into()];
    if let Some(s) = search.as_ref().filter(|s| !s.trim().is_empty()) {
        params.push(format!("%{s}%").into());
        sql.push_str(" AND (name ILIKE $2 OR sku ILIKE $2)");
    }
    sql.push_str(" ORDER BY sort_order ASC NULLS LAST, id ASC");
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            params,
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let ids: Vec<i32> = rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect();
    let total = ids.len() as i32;
    let off = after
        .and_then(|c| crate::common::decode_cursor(&c))
        .unwrap_or(0);
    let lim = first.unwrap_or(20).clamp(1, 100) as usize;
    let page_ids: Vec<i32> = ids.into_iter().skip(off).take(lim).collect();
    let mut assembled = assemble_variants(db, page_ids).await?;
    if !include_cost_price {
        for (_, v) in &mut assembled {
            strip_variant_cost_price(v);
        }
    }
    let edges = assembled
        .into_iter()
        .enumerate()
        .map(|(idx, (_, v))| gen::ProductVariantCountableEdge { cursor: Some(crate::common::encode_cursor(off + idx)), node: Some(v) })
        .collect();
    Ok(Some(gen::ProductVariantCountableConnection {
        page_info: Some(crate::common::PageInfo {
            has_next_page: false,
            has_previous_page: off > 0,
            start_cursor: None,
            end_cursor: None,
        }),
        edges,
        total_count: Some(total),
    }))
}

fn taxed_here(
    amount: rust_decimal::Decimal,
    currency: String,
) -> crate::order::GqlTaxedMoney {
    let m = crate::common::Money {
        amount: amount.to_string().parse::<f64>().unwrap_or(0.0),
        currency: currency.clone(),
        fraction_digits: None,
    };
    crate::order::GqlTaxedMoney {
        gross: m.clone(),
        net: m,
        tax: None,
        currency: Some(currency),
    }
}

/// Request-scoped channel for nested resolvers (pricing has no channel
/// argument in the schema). The server sets it from the explicit
/// `x-saleor-channel` header or, failing that, the request's own variables
/// (root `channel` / `input.channel` — Saleor's ChannelContext equivalent).
/// Returns `None` when the request carries no channel: resolvers then use
/// the unambiguous single-listing channel or return no price, never
/// another shop's prices.
pub(crate) fn request_channel(ctx: &Context<'_>) -> Option<String> {
    ctx.data_opt::<crate::context::RequestChannel>()
        .map(|c| c.0.trim().to_string())
        .filter(|s| !s.is_empty())
}

/// The variant's channel set: distinct channel ids having a listing.
/// Single-listing variants resolve prices without a request channel;
/// multi-listing variants need one (ambiguous otherwise).
async fn variant_channels(db: &sea_orm::DatabaseConnection, variant_id: i32) -> Vec<i32> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    use saleor_rustify_db::entities::product_productvariantchannellisting;
    let mut ids: Vec<i32> = product_productvariantchannellisting::Entity::find()
        .select_only()
        .column(product_productvariantchannellisting::Column::ChannelId)
        .filter(product_productvariantchannellisting::Column::VariantId.eq(variant_id))
        .into_tuple()
        .all(db)
        .await
        .unwrap_or_default();
    ids.sort_unstable();
    ids.dedup();
    ids
}

/// Storefront variant pricing (`ProductVariant.pricing`, custom-API
/// compat): channel listing base vs discounted price. Channel precedence:
/// explicit request channel → unambiguous single listing → none (never
/// another shop's channel).
pub(crate) async fn variant_pricing_info(
    db: &sea_orm::DatabaseConnection,
    variant_gid: &str,
    channel: Option<&str>,
) -> Option<gen::VariantPricingInfo> {
    use saleor_rustify_db::entities::product_productvariantchannellisting;
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let vid = saleor_rustify_db::catalog::parse_gid(variant_gid)?;
    let slug = match channel.map(|c| c.trim()).filter(|c| !c.is_empty()) {
        Some(c) => c.to_string(),
        None => {
            let ids = variant_channels(db, vid).await;
            if ids.len() != 1 {
                return None;
            }
            saleor_rustify_db::catalog::channel_slug_for_id(db, ids[0])
                .await
                .ok()?
        }
    };
    let ch_id = saleor_rustify_db::catalog::channel_info(db, &slug)
        .await
        .ok()
        .map(|(id, _)| id)?;
    let listing = product_productvariantchannellisting::Entity::find()
        .filter(product_productvariantchannellisting::Column::VariantId.eq(vid))
        .filter(product_productvariantchannellisting::Column::ChannelId.eq(ch_id))
        .one(db)
        .await
        .ok()??;
    let base = listing.price_amount.unwrap_or(rust_decimal::Decimal::ZERO);
    let current = listing.discounted_price_amount.unwrap_or(base);
    let cur = listing.currency.clone();
    Some(gen::VariantPricingInfo {
        on_sale: Some(current < base),
        price: Some(taxed_here(current, cur.clone())),
        price_undiscounted: Some(taxed_here(base, cur)),
    })
}

/// Storefront product pricing (`Product.pricing`, custom-API compat):
/// min/max current price over the product's channel listings.
pub(crate) async fn product_pricing_info(
    db: &sea_orm::DatabaseConnection,
    product_gid: &str,
    channel: Option<&str>,
) -> Option<gen::ProductPricingInfo> {
    use saleor_rustify_db::entities::{
        product_productvariant, product_productvariantchannellisting,
    };
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let pid = saleor_rustify_db::catalog::parse_gid(product_gid)?;
    // Explicit request channel wins; otherwise the unambiguous
    // single-listing channel across the product's variants; else none.
    let slug: String = match channel.map(|c| c.trim()).filter(|c| !c.is_empty()) {
        Some(c) => c.to_string(),
        None => {
            let vids0: Vec<i32> = product_productvariant::Entity::find()
                .select_only()
                .column(product_productvariant::Column::Id)
                .filter(product_productvariant::Column::ProductId.eq(pid))
                .into_tuple()
                .all(db)
                .await
                .ok()?;
            if vids0.is_empty() {
                return None;
            }
            let mut chs: Vec<i32> = product_productvariantchannellisting::Entity::find()
                .select_only()
                .column(product_productvariantchannellisting::Column::ChannelId)
                .filter(product_productvariantchannellisting::Column::VariantId.is_in(vids0))
                .into_tuple()
                .all(db)
                .await
                .ok()?;
            chs.sort_unstable();
            chs.dedup();
            if chs.len() != 1 {
                return None;
            }
            saleor_rustify_db::catalog::channel_slug_for_id(db, chs[0])
                .await
                .ok()?
        }
    };
    let ch_id = saleor_rustify_db::catalog::channel_info(db, &slug)
        .await
        .ok()
        .map(|(id, _)| id)?;
    let vids: Vec<i32> = product_productvariant::Entity::find()
        .select_only()
        .column(product_productvariant::Column::Id)
        .filter(product_productvariant::Column::ProductId.eq(pid))
        .into_tuple()
        .all(db)
        .await
        .ok()?;
    if vids.is_empty() {
        return None;
    }
    let listings = product_productvariantchannellisting::Entity::find()
        .filter(product_productvariantchannellisting::Column::VariantId.is_in(vids))
        .filter(product_productvariantchannellisting::Column::ChannelId.eq(ch_id))
        .filter(product_productvariantchannellisting::Column::IsAvailableForPurchase.eq(true))
        .all(db)
        .await
        .ok()?;
    let mut lo: Option<(rust_decimal::Decimal, String)> = None;
    let mut hi: Option<(rust_decimal::Decimal, String)> = None;
    let mut ulo: Option<(rust_decimal::Decimal, String)> = None;
    let mut uhi: Option<(rust_decimal::Decimal, String)> = None;
    let mut any_on_sale = false;
    for l in &listings {
        let base = l.price_amount.unwrap_or(rust_decimal::Decimal::ZERO);
        let cur = l.discounted_price_amount.unwrap_or(base);
        if cur < base {
            any_on_sale = true;
        }
        let c = l.currency.clone();
        lo = Some(match lo {
            Some((a, _)) if a <= cur => (a, l.currency.clone()),
            _ => (cur, c.clone()),
        });
        hi = Some(match hi {
            Some((a, _)) if a >= cur => (a, l.currency.clone()),
            _ => (cur, c.clone()),
        });
        ulo = Some(match ulo {
            Some((a, _)) if a <= base => (a, l.currency.clone()),
            _ => (base, c.clone()),
        });
        uhi = Some(match uhi {
            Some((a, _)) if a >= base => (a, l.currency.clone()),
            _ => (base, c),
        });
    }
    let (lo_amt, lo_cur) = lo?;
    let (hi_amt, hi_cur) = hi?;
    let undisc_range = match (ulo, uhi) {
        (Some((ula, ulc)), Some((uha, uhc))) => Some(gen::TaxedMoneyRange {
            start: Some(taxed_here(ula, ulc)),
            stop: Some(taxed_here(uha, uhc)),
        }),
        _ => None,
    };
    Some(gen::ProductPricingInfo {
        price_range: Some(gen::TaxedMoneyRange {
            start: Some(taxed_here(lo_amt, lo_cur)),
            stop: Some(taxed_here(hi_amt, hi_cur)),
        }),
        on_sale_val: Some(any_on_sale),
        price_range_undiscounted_val: undisc_range,
    })
}

/// Single media lookup (`product.media_by_id`).
pub(crate) async fn media_by_id(
    db: &sea_orm::DatabaseConnection,
    media_gid: &str,
) -> Result<Option<gen::ProductMedia>> {
    use sea_orm::{ConnectionTrait, Statement};
    let Some(mid) = saleor_rustify_db::catalog::parse_gid(media_gid) else {
        return Ok(None);
    };
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id, alt, sort_order, \"type\", metadata, private_metadata FROM product_productmedia WHERE id = $1",
            [mid.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some(r) = rows.into_iter().next() else {
        return Ok(None);
    };
    let md = r
        .try_get::<serde_json::Value>("", "metadata")
        .map(|v| crate::common::json_to_metadata_items(&v))
        .unwrap_or_default();
    let pmd = r
        .try_get::<serde_json::Value>("", "private_metadata")
        .map(|v| crate::common::json_to_metadata_items(&v))
        .unwrap_or_default();
    let mut m =
        metadata::lit_product_media(crate::common::gid("ProductMedia", mid), md, pmd);
    m.alt = Some(r.try_get::<String>("", "alt").unwrap_or_default());
    m.sort_order = r.try_get::<Option<i32>>("", "sort_order").ok().flatten();
    m.r#type = r.try_get::<String>("", "type").ok();
    Ok(Some(m))
}

/// Dashboard `ProductCreate` payload shape (`product { id }`, `errors`).
#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductCreate")]
pub struct GqlProductCreate {
    pub product: Option<gen::Product>,
    pub errors: Vec<gen::ProductError>,
}

#[derive(Default)]
pub struct CatalogMutation;

#[Object]
impl CatalogMutation {
    /// Dashboard quick-create (`ProductCreate`). Requires `manage_products`
    /// (staff). Creates product row + picks first productType if not given.
    /// Accepts the full Saleor `ProductCreateInput`; only identity fields
    /// are persisted (documented gap).
    async fn product_create(
        &self,
        ctx: &Context<'_>,
        input: gen::ProductCreateInput,
    ) -> Result<GqlProductCreate> {
        crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let name = input.name.clone().unwrap_or_default();
        if name.trim().is_empty() {
            return Err(Error::new("name is required"));
        }
        let slug = match input.slug.clone().filter(|x| !x.trim().is_empty()) {
            Some(s) => {
                if saleor_rustify_db::catalog_writes::common::slug_taken(
                    db,
                    "product_product",
                    &s,
                    None,
                )
                .await
                .map_err(|e| Error::new(e.to_string()))?
                {
                    return Ok(GqlProductCreate {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("slug".into()),
                            message: Some("Product with this Slug already exists.".into()),
                            code: Some(gen::ProductErrorCode::UNIQUE),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
                s
            }
            None => {
                let base = crate::common::slugify(&name);
                let mut candidate = base.clone();
                let mut n = 2i32;
                while saleor_rustify_db::catalog_writes::common::slug_taken(
                    db,
                    "product_product",
                    &candidate,
                    None,
                )
                .await
                .unwrap_or(false)
                {
                    candidate = format!("{base}-{n}");
                    n += 1;
                }
                candidate
            }
        };
        // Resolve product_type: use given or first existing.
        let pt_id: i32 = {
            let parsed = saleor_rustify_db::catalog::parse_gid(&input.product_type.0).unwrap_or(0);
            if parsed != 0 {
                parsed
            } else {
                use sea_orm::EntityTrait;
                let pt = saleor_rustify_db::entities::product_producttype::Entity::find()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .ok_or_else(|| Error::new("no product type found"))?;
                pt.id
            }
        };
        let cat_id: Option<i32> = input
            .category
            .as_ref()
            .and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0));
        let id = create_product_row(db, &name, &slug, pt_id, cat_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let product_type = {
            use sea_orm::EntityTrait;
            saleor_rustify_db::entities::product_producttype::Entity::find_by_id(pt_id)
                .one(db)
                .await
                .ok()
                .flatten()
                .map(|pt| gen::ProductType {
                    id: Some(ID(crate::common::gid("ProductType", pt.id))),
                    private_metadata: vec![],
                    metadata: vec![],
                    name: Some(pt.name),
                    slug: Some(pt.slug),
                    has_variants: Some(pt.has_variants),
                    is_shipping_required: Some(pt.is_shipping_required),
                    kind: Some(pt.kind.to_uppercase()),
                    weight: None,
                    tax_class: None,
                    assigned_variant_attributes: vec![],
                    product_attributes: vec![],
                })
        };
        let category = match cat_id {
            Some(cid) => {
                use sea_orm::EntityTrait;
                saleor_rustify_db::entities::product_category::Entity::find_by_id(cid)
                    .one(db)
                    .await
                    .ok()
                    .flatten()
                    .map(|c| gen::Category {
                        id: Some(ID(crate::common::gid("Category", c.id))),
                        private_metadata: vec![],
                        metadata: vec![],
                        seo_description: c.seo_description,
                        seo_title: c.seo_title,
                        name: Some(c.name),
                        description: c.description.map(|v| gen::GenJSONString(v.to_string())),
                        full_description: None,
                        slug: Some(c.slug),
                        parent: None,
                        level: Some(c.level),
                        updated_at: c.updated_at.map(|d| d.with_timezone(&chrono::Utc)),
                        external_reference: c.external_reference,
                    })
            }
            None => None,
        };
        Ok(GqlProductCreate {
            product: Some(gen::Product {
                id: Some(ID(crate::common::gid("Product", id))),
                available_for_purchase_at: None,
                name: Some(name),
                slug: Some(slug),
                private_metadata: vec![],
                metadata: vec![],
                seo_title: None,
                seo_description: None,
                description: None,
                product_type,
                category,
                created: None,
                updated_at: None,
                weight: None,
                default_variant: None,
                rating: None,
                variants: None,
                external_reference: None,
                is_available: None,
                attributes: vec![],
                channel_listings: vec![],
                media: vec![],
                collections: vec![],
                is_available_for_purchase: None,
                tax_class: None,
            }),
            errors: vec![],
        })
    }
}

async fn create_product_row(
    db: &sea_orm::DatabaseConnection,
    name: &str,
    slug: &str,
    product_type_id: i32,
    category_id: Option<i32>,
) -> Result<i32, sea_orm::DbErr> {
    use chrono::Utc;
    use sea_orm::{ActiveModelTrait, Set};
    use serde_json::json;
    let now: sea_orm::prelude::DateTimeWithTimeZone = Utc::now().into();
    let row = saleor_rustify_db::entities::product_product::ActiveModel {
        name: Set(name.to_string()),
        slug: Set(slug.to_string()),
        product_type_id: Set(product_type_id),
        category_id: Set(category_id),
        description: Set(None),
        updated_at: Set(now),
        created_at: Set(now),
        seo_description: Set(None),
        seo_title: Set(None),
        weight: Set(None),
        metadata: Set(json!({})),
        private_metadata: Set(json!({})),
        description_plaintext: Set(String::new()),
        rating: Set(None),
        search_document: Set(String::new()),
        search_index_dirty: Set(true),
        ..Default::default()
    };
    let inserted = row.insert(db).await?;
    Ok(inserted.id)
}

/// Dashboard write mutations (product/variant/category/collection CRUD).
/// Reads stay above; deletes mirror Django's collector via `catalog_writes`.
#[derive(Default)]
pub struct CatalogWriteMutation;

fn perr(field: Option<String>, message: String) -> gen::ProductError {
    let code = crate::common::infer_product_error_code(&message);
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::ProductError {
        field,
        message: Some(message),
        code: Some(code),
        attributes: None,
        values: None,
    }
}

fn parse_typed_ids(ids: &[ID], expected_type: &str) -> Result<Vec<i32>, gen::ProductError> {
    let mut out = Vec::with_capacity(ids.len());
    for i in ids {
        match crate::common::split_gid(&i.0) {
            Some((ty, pk)) if ty == expected_type => match pk.parse::<i32>() {
                Ok(n) => out.push(n),
                Err(_) => {
                    return Err(gen::ProductError {
                        field: Some("ids".into()),
                        message: Some(format!("Invalid ID: {}", i.0)),
                        code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                        attributes: None,
                        values: None,
                    });
                }
            },
            Some((ty, _)) => {
                return Err(gen::ProductError {
                    field: Some("ids".into()),
                    message: Some(format!(
                        "Must receive a {expected_type} id: received {ty}"
                    )),
                    code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                    attributes: None,
                    values: None,
                });
            }
            None => match i.0.trim().parse::<i32>() {
                Ok(n) => out.push(n),
                Err(_) => {
                    return Err(gen::ProductError {
                        field: Some("ids".into()),
                        message: Some(format!("Invalid ID: {}", i.0)),
                        code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                        attributes: None,
                        values: None,
                    });
                }
            },
        }
    }
    Ok(out)
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantChannelListingAvailabilityUpdate")]
pub struct GqlProductVariantChannelListingAvailabilityUpdate {
    pub variant: Option<gen::ProductVariant>,
    pub errors: Vec<gen::ProductChannelListingError>,
}

async fn category_payload(
    db: &sea_orm::DatabaseConnection,
    cid: i32,
) -> Result<Option<gen::Category>> {
    use saleor_rustify_db::entities::product_category::{Column as CatCol, Entity as Cat};
    use sea_orm::{EntityTrait, QuerySelect};
    let row: Option<(
        i32,
        String,
        String,
        Option<String>,
        Option<String>,
        i32,
        Option<String>,
        serde_json::Value,
        serde_json::Value,
        Option<serde_json::Value>,
        Option<serde_json::Value>,
    )> = Cat::find_by_id(cid)
            .select_only()
            .column(CatCol::Id)
            .column(CatCol::Name)
            .column(CatCol::Slug)
            .column(CatCol::SeoTitle)
            .column(CatCol::SeoDescription)
            .column(CatCol::Level)
            .column(CatCol::ExternalReference)
            .column(CatCol::Metadata)
            .column(CatCol::PrivateMetadata)
            .column(CatCol::Description)
            .column(CatCol::FullDescription)
            .into_tuple()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
    Ok(row.map(
        |(id, name, slug, seo_t, seo_d, level, ext_ref, meta, priv_meta, desc, full_desc)| {
            gen::Category {
        id: Some(ID(crate::common::gid("Category", id))),
        private_metadata: crate::common::json_to_metadata_items(&priv_meta),
        metadata: crate::common::json_to_metadata_items(&meta),
        seo_title: seo_t,
        seo_description: seo_d,
        name: Some(name),
        description: desc.map(|v| gen::GenJSONString(v.to_string())),
        full_description: full_desc.map(|v| gen::GenJSONString(v.to_string())),
        slug: Some(slug),
        parent: None,
        level: Some(level),
        updated_at: None,
        external_reference: ext_ref,
            }
        },
    ))
}

async fn collection_payload(
    db: &sea_orm::DatabaseConnection,
    cid: i32,
) -> Result<Option<gen::Collection>> {
    use saleor_rustify_db::entities::product_collection::{Column as ColCol, Entity as Col};
    use sea_orm::{ConnectionTrait, EntityTrait, QuerySelect, Statement};
    let row: Option<(
        i32,
        String,
        String,
        Option<serde_json::Value>,
        Option<String>,
        Option<String>,
        Option<String>,
        serde_json::Value,
        serde_json::Value,
        Option<serde_json::Value>,
    )> = Col::find_by_id(cid)
        .select_only()
        .column(ColCol::Id)
        .column(ColCol::Name)
        .column(ColCol::Slug)
        .column(ColCol::Description)
        .column(ColCol::SeoTitle)
        .column(ColCol::SeoDescription)
        .column(ColCol::ExternalReference)
        .column(ColCol::Metadata)
        .column(ColCol::PrivateMetadata)
        .column(ColCol::FullDescription)
        .into_tuple()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some((id, name, slug, desc, seo_t, seo_d, ext_ref, meta, priv_meta, full_desc)) = row
    else {
        return Ok(None);
    };
    let lrows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT l.id, l.is_published, l.published_at, c.id AS chid, c.slug, c.name, c.is_active, c.currency_code \
             FROM product_collectionchannellisting l \
             JOIN channel_channel c ON c.id = l.channel_id \
             WHERE l.collection_id = $1 \
             ORDER BY l.id ASC",
            [id.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let mut channel_listings = Vec::with_capacity(lrows.len());
    for r in lrows {
        if let (Ok(lid), Ok(ch)) = (
            r.try_get::<i32>("", "id"),
            r.try_get::<i32>("", "chid"),
        ) {
            let mut c = metadata::lit_channel(crate::common::gid("Channel", ch), vec![], vec![]);
            c.slug = r.try_get::<String>("", "slug").ok();
            c.name = r.try_get::<String>("", "name").ok();
            c.is_active = r.try_get::<bool>("", "is_active").ok();
            c.currency_code = r.try_get::<String>("", "currency_code").ok();
            channel_listings.push(gen::CollectionChannelListing {
                id: Some(ID(crate::common::gid("CollectionChannelListing", lid))),
                is_published: r.try_get::<bool>("", "is_published").ok(),
                published_at: r
                    .try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "published_at")
                    .ok()
                    .flatten(),
                channel: Some(c),
            });
        }
    }
    Ok(Some(gen::Collection {
        id: Some(ID(crate::common::gid("Collection", id))),
        private_metadata: crate::common::json_to_metadata_items(&priv_meta),
        metadata: crate::common::json_to_metadata_items(&meta),
        seo_title: seo_t,
        seo_description: seo_d,
        name: Some(name),
        description: desc.map(|v| gen::GenJSONString(v.to_string())),
        full_description: full_desc.map(|v| gen::GenJSONString(v.to_string())),
        slug: Some(slug),
        external_reference: ext_ref,
        channel_listings,
    }))
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductVariantPreorderDeactivate")]
pub struct GqlProductVariantPreorderDeactivate {
    #[graphql(name = "productVariant")]
    pub product_variant: Option<gen::ProductVariant>,
    pub errors: Vec<gen::ProductError>,
}
fn bulk_err(path: Option<String>, message: String) -> GqlProductBulkCreateError {
    let code = crate::common::infer_error_code(&message).to_string();
    GqlProductBulkCreateError {
        path,
        message: Some(message),
        code: Some(code),
        warehouses: vec![],
        channels: vec![],
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductBulkCreateError")]
pub struct GqlProductBulkCreateError {
    pub path: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
    pub warehouses: Vec<ID>,
    pub channels: Vec<ID>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductBulkResult")]
pub struct GqlProductBulkResult {
    pub product: Option<gen::Product>,
    pub errors: Vec<GqlProductBulkCreateError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ProductBulkCreate")]
pub struct GqlProductBulkCreate {
    pub count: Option<i32>,
    pub results: Vec<GqlProductBulkResult>,
    pub errors: Vec<GqlProductBulkCreateError>,
}

/// Minimal product node for bulk results (identity + slug + external_reference).
async fn product_node(
    db: &sea_orm::DatabaseConnection,
    pid: i32,
) -> Result<Option<gen::Product>, Error> {
    use sea_orm::{EntityTrait, QuerySelect};
    let row: Option<(String, String, Option<String>)> =
        saleor_rustify_db::entities::product_product::Entity::find_by_id(pid)
            .select_only()
            .column(saleor_rustify_db::entities::product_product::Column::Name)
            .column(saleor_rustify_db::entities::product_product::Column::Slug)
            .column(saleor_rustify_db::entities::product_product::Column::ExternalReference)
            .into_tuple()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
    Ok(row.map(|(name, slug, external_reference)| gen::Product {
        id: Some(ID(crate::common::gid("Product", pid))),
        available_for_purchase_at: None,
        private_metadata: vec![],
        metadata: vec![],
        seo_title: None,
        seo_description: None,
        name: Some(name),
        description: None,
        product_type: None,
        slug: Some(slug),
        category: None,
        created: None,
        updated_at: None,
        weight: None,
        default_variant: None,
        rating: None,
        variants: None,
        external_reference,
        channel_listings: vec![],
        media: vec![],
        collections: vec![],
        attributes: vec![],
        tax_class: None,
        is_available: None,
        is_available_for_purchase: None,
    }))
}

/// Validate + convert one bulk input (existence, slug/SKU freshness).
async fn bulk_product_from(
    db: &sea_orm::DatabaseConnection,
    p: &gen::ProductBulkCreateInput,
) -> std::result::Result<saleor_rustify_db::catalog_writes::NewBulkProduct, String> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let ptid = saleor_rustify_db::catalog::parse_gid(&p.product_type.0).unwrap_or(-1);
    if saleor_rustify_db::entities::product_producttype::Entity::find_by_id(ptid)
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .is_none()
    {
        return Err("product type not found".to_string());
    }
    let name = p.name.clone().unwrap_or_default();
    if name.trim().is_empty() {
        return Err("name is required".to_string());
    }
    let slug = p
        .slug
        .clone()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| name.to_lowercase().replace(' ', "-"));
    if saleor_rustify_db::entities::product_product::Entity::find()
        .filter(saleor_rustify_db::entities::product_product::Column::Slug.eq(slug.clone()))
        .one(db)
        .await
        .map_err(|e| e.to_string())?
        .is_some()
    {
        return Err(format!("slug {slug} already exists"));
    }
    let category_id = match p
        .category
        .as_ref()
        .and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0))
    {
        Some(c) => {
            if saleor_rustify_db::entities::product_category::Entity::find_by_id(c)
                .one(db)
                .await
                .map_err(|e| e.to_string())?
                .is_none()
            {
                return Err("category not found".to_string());
            }
            Some(c)
        }
        None => None,
    };
    let tax_class_id = match p
        .tax_class
        .as_ref()
        .and_then(|t| saleor_rustify_db::catalog::parse_gid(&t.0))
    {
        Some(t) => {
            if saleor_rustify_db::entities::tax_taxclass::Entity::find_by_id(t)
                .one(db)
                .await
                .map_err(|e| e.to_string())?
                .is_none()
            {
                return Err("tax class not found".to_string());
            }
            Some(t)
        }
        None => saleor_rustify_db::entities::product_producttype::Entity::find_by_id(ptid)
            .one(db)
            .await
            .map_err(|e| e.to_string())?
            .and_then(|pt| pt.tax_class_id),
    };
    let mut collections = vec![];
    for c in p.collections.clone().unwrap_or_default() {
        match saleor_rustify_db::catalog::parse_gid(&c.0) {
            Some(id) => collections.push(id),
            None => return Err("bad collection id".to_string()),
        }
    }
    let mut attributes = vec![];
    for a in p.attributes.clone().unwrap_or_default() {
        if a.id.is_some() && a.external_reference.is_some() {
            return Err("Argument 'id' cannot be combined with 'externalReference'".to_string());
        }
        let aid = if let Some(ref i) = a.id {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(id) => id,
                None => return Err(format!("Couldn't resolve to a node: {}", i.0)),
            }
        } else if let Some(ref ext) = a.external_reference {
            use sea_orm::QuerySelect;
            let found: Option<i32> = saleor_rustify_db::entities::attribute_attribute::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::attribute_attribute::Column::Id)
                .filter(saleor_rustify_db::entities::attribute_attribute::Column::ExternalReference.eq(ext.clone()))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| e.to_string())?;
            match found {
                Some(id) => id,
                None => return Err(format!("Couldn't resolve to a node: {ext}")),
            }
        } else {
            return Err("At least one of arguments is required: 'id', 'externalReference'.".to_string());
        };
        let vals: Vec<String> = a
            .values
            .clone()
            .unwrap_or_default()
            .into_iter()
            .map(|v| match v.0 {
                serde_json::Value::String(s) => s,
                other => other.to_string(),
            })
            .collect();
        attributes.push((aid, vals));
    }
    let mut channel_listings = vec![];
    for l in p.channel_listings.clone().unwrap_or_default() {
        match saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) {
            Some(ch) => channel_listings.push((ch, l.is_published.unwrap_or(true))),
            None => return Err("bad channel id".to_string()),
        }
    }
    let mut variants = vec![];
    for v in p.variants.clone().unwrap_or_default() {
        if v.quantity_limit_per_customer.is_some_and(|l| l <= 0) {
            return Err("quantity limit must be positive".to_string());
        }
        if let Some(s) = v.sku.clone().filter(|s| !s.trim().is_empty()) {
            let taken: bool = saleor_rustify_db::entities::product_productvariant::Entity::find()
                .filter(
                    saleor_rustify_db::entities::product_productvariant::Column::Sku.eq(s.clone()),
                )
                .one(db)
                .await
                .map_err(|e| e.to_string())?
                .is_some();
            if taken {
                return Err(format!("sku {s} already exists"));
            }
        }
        let mut stocks = vec![];
        for s in v.stocks.clone().unwrap_or_default() {
            match crate::common::parse_uuid_gid(&s.warehouse.0) {
                Some(wid) => stocks.push((wid, s.quantity)),
                None => return Err("bad warehouse id".to_string()),
            }
        }
        let mut listings = vec![];
        for l in v.channel_listings.clone().unwrap_or_default() {
            let ch = match saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) {
                Some(c) => c,
                None => return Err("bad channel id".to_string()),
            };
            let price = match l.price.0.parse::<rust_decimal::Decimal>() {
                Ok(p) if p >= rust_decimal::Decimal::ZERO => p,
                _ => return Err("variant price must be a non-negative decimal".to_string()),
            };
            listings.push((
                ch,
                price,
                l.cost_price
                    .as_ref()
                    .and_then(|c| c.0.parse::<rust_decimal::Decimal>().ok()),
                l.prior_price
                    .as_ref()
                    .and_then(|c| c.0.parse::<rust_decimal::Decimal>().ok()),
            ));
        }
        variants.push(saleor_rustify_db::catalog_writes::NewBulkVariant {
            sku: v.sku.clone(),
            name: v.name.clone(),
            track_inventory: v.track_inventory.unwrap_or(true),
            quantity_limit: v.quantity_limit_per_customer,
            external_reference: v.external_reference.clone(),
            metadata: meta_json(&v.metadata),
            private_metadata: meta_json(&v.private_metadata),
            stocks,
            listings,
        });
    }
    Ok(saleor_rustify_db::catalog_writes::NewBulkProduct {
        name,
        slug,
        product_type_id: ptid,
        category_id,
        description: p
            .description
            .clone()
            .map(|d| serde_json::Value::String(d.0.clone())),
        seo_title: p.seo.as_ref().and_then(|s| s.title.clone()),
        seo_description: p.seo.as_ref().and_then(|s| s.description.clone()),
        rating: p.rating,
        weight_kg: match p.weight.as_ref().and_then(|w| parse_catalog_weight(&w.0)) {
            Some(w) if w < 0.0 => return Err("Product can't have negative weight.".to_string()),
            other => other,
        },
        tax_class_id,
        metadata: meta_json(&p.metadata),
        private_metadata: meta_json(&p.private_metadata),
        collection_ids: collections,
        attributes,
        channel_listings,
        variants,
    })
}

fn meta_json(items: &Option<Vec<crate::common::MetadataInput>>) -> serde_json::Value {
    let mut m = serde_json::Map::new();
    for i in items.clone().unwrap_or_default() {
        m.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
    }
    serde_json::Value::Object(m)
}

fn parse_catalog_weight(s: &str) -> Option<f64> {
    let num: String = s
        .trim()
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == '.' || *c == '-')
        .collect();
    num.parse::<f64>().ok()
}

/// Variant id by SKU (stocks-delete-by-sku path).
async fn variant_id_by_sku(
    db: &sea_orm::DatabaseConnection,
    sku: &str,
) -> Result<Option<i32>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    saleor_rustify_db::entities::product_productvariant::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
        .filter(saleor_rustify_db::entities::product_productvariant::Column::Sku.eq(sku))
        .into_tuple::<i32>()
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))
}

/// Product-type assembly (attribute links embedded).
async fn assemble_product_type(
    db: &sea_orm::DatabaseConnection,
    tid: i32,
) -> Result<Option<gen::ProductType>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
    let row: Option<(String, String, bool, bool, f64, String, Option<i32>)> =
        saleor_rustify_db::entities::product_producttype::Entity::find_by_id(tid)
            .select_only()
            .column(saleor_rustify_db::entities::product_producttype::Column::Name)
            .column(saleor_rustify_db::entities::product_producttype::Column::Slug)
            .column(saleor_rustify_db::entities::product_producttype::Column::HasVariants)
            .column(saleor_rustify_db::entities::product_producttype::Column::IsShippingRequired)
            .column(saleor_rustify_db::entities::product_producttype::Column::Weight)
            .column(saleor_rustify_db::entities::product_producttype::Column::Kind)
            .column(saleor_rustify_db::entities::product_producttype::Column::TaxClassId)
            .into_tuple()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
    let Some((name, slug, has_variants, shipping, weight, kind, tax_class_id)) = row else {
        return Ok(None);
    };
    let tax_class = if let Some(tcid) = tax_class_id {
        use sea_orm::{ConnectionTrait, DatabaseBackend, Statement};
        let tc_name = db
            .query_one(Statement::from_sql_and_values(
                DatabaseBackend::Postgres,
                "SELECT name FROM tax_taxclass WHERE id = $1",
                vec![tcid.into()],
            ))
            .await
            .ok()
            .flatten()
            .and_then(|r| r.try_get::<String>("", "name").ok());
        Some(gen::TaxClass {
            id: Some(ID(crate::common::gid("TaxClass", tcid))),
            private_metadata: vec![],
            metadata: vec![],
            name: tc_name,
            countries: vec![],
        })
    } else {
        None
    };
    let pa: Vec<i32> = saleor_rustify_db::entities::attribute_attributeproduct::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::attribute_attributeproduct::Column::AttributeId)
        .filter(
            saleor_rustify_db::entities::attribute_attributeproduct::Column::ProductTypeId.eq(tid),
        )
        .order_by_asc(saleor_rustify_db::entities::attribute_attributeproduct::Column::SortOrder)
        .into_tuple()
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let va: Vec<(i32, bool)> =
        saleor_rustify_db::entities::attribute_attributevariant::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::attribute_attributevariant::Column::AttributeId)
            .column(
                saleor_rustify_db::entities::attribute_attributevariant::Column::VariantSelection,
            )
            .filter(
                saleor_rustify_db::entities::attribute_attributevariant::Column::ProductTypeId
                    .eq(tid),
            )
            .order_by_asc(
                saleor_rustify_db::entities::attribute_attributevariant::Column::SortOrder,
            )
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
    let mut product_attributes = vec![];
    for aid in pa {
        if let Some(a) = assemble_attribute(db, aid).await.map_err(Error::new)? {
            product_attributes.push(a);
        }
    }
    let mut assigned_variant_attributes = vec![];
    for (aid, sel) in va {
        if let Some(a) = assemble_attribute(db, aid).await.map_err(Error::new)? {
            assigned_variant_attributes.push(gen::AssignedVariantAttribute {
                attribute: Some(a),
                variant_selection: Some(sel),
            });
        }
    }
    let (pt_meta, pt_priv_meta): (serde_json::Value, serde_json::Value) = {
        use sea_orm::{EntityTrait, QuerySelect};
        saleor_rustify_db::entities::product_producttype::Entity::find_by_id(tid)
            .select_only()
            .column(saleor_rustify_db::entities::product_producttype::Column::Metadata)
            .column(saleor_rustify_db::entities::product_producttype::Column::PrivateMetadata)
            .into_tuple::<(serde_json::Value, serde_json::Value)>()
            .one(db)
            .await
            .ok()
            .flatten()
            .unwrap_or_else(|| (serde_json::json!({}), serde_json::json!({})))
    };
    Ok(Some(gen::ProductType {
        id: Some(ID(crate::common::gid("ProductType", tid))),
        private_metadata: crate::common::json_to_metadata_items(&pt_priv_meta),
        metadata: crate::common::json_to_metadata_items(&pt_meta),
        name: Some(name),
        slug: Some(slug),
        has_variants: Some(has_variants),
        is_shipping_required: Some(shipping),
        weight: Some(gen::Weight {
            unit: Some("KG".into()),
            value: Some(weight),
        }),
        kind: Some(kind.to_uppercase()),
        tax_class,
        assigned_variant_attributes,
        product_attributes,
    }))
}

/// Media assembly (url resolves via the media pipeline like thumbnails).
async fn assemble_media(
    db: &sea_orm::DatabaseConnection,
    mid: i32,
) -> Result<Option<gen::ProductMedia>, Error> {
    use sea_orm::EntityTrait;
    let m = saleor_rustify_db::entities::product_productmedia::Entity::find_by_id(mid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some(m) = m else { return Ok(None) };
    Ok(Some(gen::ProductMedia {
        id: Some(ID(crate::common::gid("ProductMedia", mid))),
        private_metadata: crate::common::json_to_metadata_items(&m.private_metadata),
        metadata: crate::common::json_to_metadata_items(&m.metadata),
        sort_order: m.sort_order,
        alt: Some(m.alt.clone()),
        r#type: Some(m.r#type.clone()),
        oembed_data: m
            .oembed_data
            .as_str()
            .map(|s| gen::GenJSONString(s.to_string())),
    }))
}

fn cerr(field: Option<String>, message: String) -> gen::CollectionError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::CollectionError {
        field,
        message: Some(message),
        code: Some(code),
    }
}

fn lerr(field: Option<String>, message: String) -> gen::ProductChannelListingError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::ProductChannelListingError {
        field,
        message: Some(message),
        code: Some(code),
        channels: vec![],
        variants: vec![],
    }
}

fn serr(field: Option<String>, message: String) -> gen::BulkStockError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::BulkStockError {
        field,
        message: Some(message),
        code: Some(code),
        index: None,
    }
}

async fn resolve_product(
    db: &sea_orm::DatabaseConnection,
    id: Option<ID>,
    ext: Option<String>,
) -> Result<Option<i32>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    if let Some(i) = id {
        return Ok(saleor_rustify_db::catalog::parse_gid(&i.0));
    }
    if let Some(x) = ext {
        return Ok(saleor_rustify_db::entities::product_product::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::product_product::Column::Id)
            .filter(saleor_rustify_db::entities::product_product::Column::ExternalReference.eq(x))
            .into_tuple::<i32>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?);
    }
    Ok(None)
}

async fn resolve_variant(
    db: &sea_orm::DatabaseConnection,
    id: Option<ID>,
    ext: Option<String>,
    sku: Option<String>,
) -> Result<Option<i32>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    type V = saleor_rustify_db::entities::product_productvariant::Entity;
    use saleor_rustify_db::entities::product_productvariant::Column as VCol;
    if let Some(i) = id {
        return Ok(saleor_rustify_db::catalog::parse_gid(&i.0));
    }
    if let Some(x) = ext {
        return Ok(V::find()
            .select_only()
            .column(VCol::Id)
            .filter(VCol::ExternalReference.eq(x))
            .into_tuple::<i32>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?);
    }
    if let Some(s) = sku {
        return Ok(V::find()
            .select_only()
            .column(VCol::Id)
            .filter(VCol::Sku.eq(s))
            .into_tuple::<i32>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?);
    }
    Ok(None)
}

/// Read current metadata JSON for merge semantics (dashboard sends full
/// lists, but merge matches Saleor's `update_metadata` behavior on conflicts).
async fn read_meta(
    db: &sea_orm::DatabaseConnection,
    table: &str,
    id: i32,
) -> (serde_json::Value, serde_json::Value) {
    use sea_orm::ConnectionTrait;
    let st = sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        format!("SELECT metadata, private_metadata FROM {table} WHERE id = $1"),
        [id.into()],
    );
    let row: Option<sea_orm::QueryResult> = db.query_one(st).await.ok().flatten();
    let get = |c: &str| {
        row.as_ref()
            .and_then(|r| r.try_get::<serde_json::Value>("", c).ok())
            .unwrap_or(serde_json::Value::Null)
    };
    (get("metadata"), get("private_metadata"))
}

fn merged(
    cur: serde_json::Value,
    input: Option<Vec<crate::common::MetadataInput>>,
) -> Option<serde_json::Value> {
    input.map(|v| crate::common::merge_metadata(&cur, &v))
}

fn aerr(field: Option<String>, message: String) -> gen::AttributeError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::AttributeError {
        field,
        message: Some(message),
        code: Some(code),
    }
}

/// Saleor enum DEBUG name -> DB value (`SINGLEREFERENCE` -> `single-reference`).
fn attr_input_type(t: &gen::AttributeInputTypeEnum) -> String {
    match format!("{t:?}").as_str() {
        "SINGLEREFERENCE" => "single-reference".into(),
        "RICHTEXT" => "rich-text".into(),
        "PLAINTEXT" => "plain-text".into(),
        "DATETIME" => "date-time".into(),
        other => other.to_lowercase(),
    }
}

fn attr_kind(t: &gen::AttributeTypeEnum) -> String {
    match format!("{t:?}").as_str() {
        "PRODUCTTYPE" => "product-type".into(),
        "PAGETYPE" => "page-type".into(),
        "CUSTOMERTYPE" => "customer-type".into(),
        other => other.to_lowercase(),
    }
}

fn entity_type_name(t: &gen::AttributeEntityTypeEnum) -> String {
    match t {
        gen::AttributeEntityTypeEnum::PAGE => "Page".into(),
        gen::AttributeEntityTypeEnum::PRODUCT => "Product".into(),
        gen::AttributeEntityTypeEnum::PRODUCTVARIANT => "ProductVariant".into(),
        gen::AttributeEntityTypeEnum::CATEGORY => "Category".into(),
        gen::AttributeEntityTypeEnum::COLLECTION => "Collection".into(),
    }
}

fn entity_type_enum_name(raw: &str) -> String {
    match raw.trim() {
        "ProductVariant" | "Productvariant" | "product-variant" | "product_variant" => {
            "PRODUCT_VARIANT".into()
        }
        "Page" | "page" => "PAGE".into(),
        "Product" | "product" => "PRODUCT".into(),
        "Category" | "category" => "CATEGORY".into(),
        "Collection" | "collection" => "COLLECTION".into(),
        other => other.to_uppercase().replace('-', "_"),
    }
}

async fn resolve_attribute(
    db: &sea_orm::DatabaseConnection,
    id: Option<ID>,
    ext: Option<String>,
) -> Result<Option<i32>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    type A = saleor_rustify_db::entities::attribute_attribute::Entity;
    use saleor_rustify_db::entities::attribute_attribute::Column as ACol;
    if let Some(i) = id {
        return Ok(saleor_rustify_db::catalog::parse_gid(&i.0));
    }
    if let Some(x) = ext {
        return Ok(A::find()
            .select_only()
            .column(ACol::Id)
            .filter(ACol::ExternalReference.eq(x))
            .into_tuple::<i32>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?);
    }
    Ok(None)
}

async fn resolve_value(
    db: &sea_orm::DatabaseConnection,
    id: Option<ID>,
    ext: Option<String>,
) -> Result<Option<i32>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    type V = saleor_rustify_db::entities::attribute_attributevalue::Entity;
    use saleor_rustify_db::entities::attribute_attributevalue::Column as VCol;
    if let Some(i) = id {
        return Ok(saleor_rustify_db::catalog::parse_gid(&i.0));
    }
    if let Some(x) = ext {
        return Ok(V::find()
            .select_only()
            .column(VCol::Id)
            .filter(VCol::ExternalReference.eq(x))
            .into_tuple::<i32>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?);
    }
    Ok(None)
}

fn json_of(g: &gen::GenJSONString) -> serde_json::Value {
    serde_json::from_str(&g.0).unwrap_or_else(|_| serde_json::Value::String(g.0.clone()))
}

fn value_create(
    i: &gen::AttributeValueCreateInput,
) -> saleor_rustify_db::attribute_writes::ValueCreate {
    saleor_rustify_db::attribute_writes::ValueCreate {
        name: i.name.clone(),
        value: i.value.clone(),
        plain_text: i.plain_text.clone(),
        rich_text: i.rich_text.as_ref().map(json_of),
        file_url: i.file_url.clone(),
        content_type: i.content_type.clone(),
        external_reference: i.external_reference.clone(),
    }
}

async fn attr_payload(
    db: &sea_orm::DatabaseConnection,
    aid: i32,
) -> Result<Option<gen::Attribute>> {
    assemble_attribute(db, aid).await.map_err(Error::new)
}

async fn attr_value_payload(
    db: &sea_orm::DatabaseConnection,
    vid: i32,
) -> Result<Option<gen::AttributeValue>> {
    use sea_orm::EntityTrait;
    let Some(v) = saleor_rustify_db::entities::attribute_attributevalue::Entity::find_by_id(vid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
    else {
        return Ok(None);
    };
    let input_type: Option<String> = {
        use sea_orm::QuerySelect;
        saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(v.attribute_id)
            .select_only()
            .column(saleor_rustify_db::entities::attribute_attribute::Column::InputType)
            .into_tuple::<String>()
            .one(db)
            .await
            .ok()
            .flatten()
    };
    let reference = v
        .reference_product_id
        .map(|id| ID(crate::common::gid("Product", id)))
        .or_else(|| v.reference_variant_id.map(|id| ID(crate::common::gid("ProductVariant", id))))
        .or_else(|| v.reference_page_id.map(|id| ID(crate::common::gid("Page", id))))
        .or_else(|| v.reference_category_id.map(|id| ID(crate::common::gid("Category", id))))
        .or_else(|| v.reference_collection_id.map(|id| ID(crate::common::gid("Collection", id))));
    let file = v.file_url.as_ref().map(|u| gen::File {
        url: Some(crate::common::media_url(u)),
        content_type: v.content_type.clone(),
    });
    let dt = v.date_time.map(|d| d.with_timezone(&chrono::Utc));
    Ok(Some(gen::AttributeValue {
        id: Some(ID(crate::common::gid("AttributeValue", v.id))),
        name: Some(v.name),
        slug: Some(v.slug),
        value: Some(v.value),
        input_type,
        reference,
        file,
        rich_text: v.rich_text.map(|j| gen::GenJSONString(j.to_string())),
        plain_text: v.plain_text,
        boolean: v.boolean,
        date: dt,
        date_time: dt,
    }))
}

/// Host allowlist standing in for Django's oembed probe (`probe_media_url`):
/// these hosts serve embed players, never raw images → VIDEO. Full oembed
/// probing (fetching embed HTML per provider) is a documented gap.
fn is_oembed_host(url: &str) -> bool {
    const HOSTS: [&str; 7] = [
        "youtube.com",
        "youtu.be",
        "vimeo.com",
        "dailymotion.com",
        "soundcloud.com",
        "spotify.com",
        "tiktok.com",
    ];
    let lower = url.trim().to_ascii_lowercase();
    let host = lower
        .split("://")
        .nth(1)
        .unwrap_or(&lower)
        .split('/')
        .next()
        .unwrap_or("");
    HOSTS
        .iter()
        .any(|h| host == *h || host.ends_with(&format!(".{h}")))
}

#[derive(SimpleObject, Clone, Default)]
#[graphql(name = "ProductBulkPublish")]
pub struct ProductBulkPublishPayload {
    pub count: Option<i32>,
    pub errors: Vec<gen::ProductError>,
}

/// admin-vip `productBulkPublish(ids, isPublished)` — exists on NEITHER
/// backend upstream (Django has no such op); survivors-commit, one error
/// entry per missing product, `count` = listings flipped.
async fn bulk_publish(
    _ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    ids: &[ID],
    is_published: bool,
) -> Result<ProductBulkPublishPayload, async_graphql::Error> {
    let mut count: i64 = 0;
    let mut errors = vec![];
    for id in ids {
        match saleor_rustify_db::catalog::parse_gid(&id.0) {
            Some(pid) => {
                match saleor_rustify_db::catalog_writes::set_product_published_all_channels(
                    db,
                    pid,
                    is_published,
                )
                .await
                {
                    Ok(n) => count += n as i64,
                    Err(e) => errors.push(perr(None, e.to_string())),
                }
            }
            None => errors.push(perr(Some("ids".into()), format!("bad product id: {}", id.0))),
        }
    }
    Ok(ProductBulkPublishPayload {
        count: Some(count as i32),
        errors,
    })
}

#[Object]
impl CatalogWriteMutation {
    /// Dashboard `ProductTypeCreate` (Django parity: attributes linked).
    async fn product_type_create(
        &self,
        ctx: &Context<'_>,
        input: gen::ProductTypeInput,
    ) -> Result<gen::ProductTypeCreate> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::ProductTypeCreate {
            errors: vec![perr(None, m)],
            product_type: None,
        };
        let kind = match input.kind.as_ref() {
            Some(gen::ProductTypeKindEnum::NORMAL) | None => "normal",
            Some(gen::ProductTypeKindEnum::GIFTCARD) => "gift_card",
        };
        let pa: Vec<i32> = input
            .product_attributes
            .clone()
            .unwrap_or_default()
            .iter()
            .filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0))
            .collect();
        let va: Vec<i32> = input
            .variant_attributes
            .clone()
            .unwrap_or_default()
            .iter()
            .filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0))
            .collect();
        let weight_kg = input.weight.as_ref().and_then(|w| parse_catalog_weight(&w.0));
        if weight_kg.is_some_and(|w| w < 0.0 || !w.is_finite()) {
            return Ok(gen::ProductTypeCreate {
                errors: vec![gen::ProductError {
                    field: Some("weight".into()),
                    message: Some("Product type cannot have negative weight.".into()),
                    code: Some(gen::ProductErrorCode::INVALID),
                    attributes: None,
                    values: None,
                }],
                product_type: None,
            });
        }
        let slug = match input.slug.clone().take().filter(|s| !s.trim().is_empty()) {
            Some(s) => Some(s),
            None => input.name.value().map(|n| {
                saleor_rustify_db::attribute_writes::slugify(&crate::common::unidecode(n))
            }),
        };
        match saleor_rustify_db::catalog_writes::create_product_type(
            db,
            input.name.clone().take(),
            slug,
            kind,
            input.has_variants.unwrap_or(true),
            input.is_shipping_required.unwrap_or(true),
            input.is_digital.unwrap_or(false),
            weight_kg,
            &pa,
            &va,
        )
        .await
        {
            Ok(tid) => Ok(gen::ProductTypeCreate {
                errors: vec![],
                product_type: assemble_product_type(db, tid).await?,
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Dashboard `ProductTypeUpdate`.
    async fn product_type_update(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::ProductTypeInput,
    ) -> Result<gen::ProductTypeUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let perr_coded = |field: Option<&str>, message: String, code: Option<gen::ProductErrorCode>, attributes: Option<Vec<ID>>| gen::ProductTypeUpdate {
            errors: vec![gen::ProductError {
                field: field.map(str::to_string),
                message: Some(message),
                code,
                attributes,
                values: None,
            }],
            product_type: None,
        };
        let tid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let slug_opt = match &input.slug {
            async_graphql::MaybeUndefined::Undefined => None,
            async_graphql::MaybeUndefined::Null => {
                return Ok(perr_coded(
                    Some("slug"),
                    "Slug value cannot be blank.".to_string(),
                    Some(gen::ProductErrorCode::REQUIRED),
                    None,
                ));
            }
            async_graphql::MaybeUndefined::Value(v) => {
                if v.trim().is_empty() {
                    return Ok(perr_coded(
                        Some("slug"),
                        "Slug value cannot be blank.".to_string(),
                        Some(gen::ProductErrorCode::REQUIRED),
                        None,
                    ));
                }
                Some(v.clone())
            }
        };
        let name_opt = match &input.name {
            async_graphql::MaybeUndefined::Undefined => None,
            async_graphql::MaybeUndefined::Null => {
                return Ok(perr_coded(
                    Some("name"),
                    "This field cannot be blank.".to_string(),
                    Some(gen::ProductErrorCode::REQUIRED),
                    None,
                ));
            }
            async_graphql::MaybeUndefined::Value(v) => {
                if v.trim().is_empty() {
                    return Ok(perr_coded(
                        Some("name"),
                        "This field cannot be blank.".to_string(),
                        Some(gen::ProductErrorCode::REQUIRED),
                        None,
                    ));
                }
                Some(v.clone())
            }
        };
        let weight_kg = input
            .weight
            .as_ref()
            .and_then(|w| parse_catalog_weight(&w.0));
        if let Some(w) = weight_kg {
            if w < 0.0 {
                return Ok(perr_coded(
                    Some("weight"),
                    "Product type cannot have negative weight.".to_string(),
                    Some(gen::ProductErrorCode::INVALID),
                    None,
                ));
            }
        }
        let pa = input.product_attributes.clone().map(|v| {
            v.iter()
                .filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0))
                .collect::<Vec<_>>()
        });
        let va = input.variant_attributes.clone().map(|v| {
            v.iter()
                .filter_map(|a| saleor_rustify_db::catalog::parse_gid(&a.0))
                .collect::<Vec<_>>()
        });
        // Validate attribute types (only PRODUCT_TYPE attributes may be assigned)
        for (field, maybe_ids) in [("productAttributes", &pa), ("variantAttributes", &va)] {
            if let Some(ids) = maybe_ids {
                if !ids.is_empty() {
                    use saleor_rustify_db::entities::attribute_attribute::{Column as ACol, Entity as AEnt};
                    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                    let bad_rows: Vec<(i32, String)> = AEnt::find()
                        .select_only()
                        .column(ACol::Id)
                        .column(ACol::Type)
                        .filter(ACol::Id.is_in(ids.clone()))
                        .into_tuple()
                        .all(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    let bad_gids: Vec<ID> = bad_rows
                        .into_iter()
                        .filter(|(_, ty)| ty != "product-type")
                        .map(|(aid, _)| ID(crate::common::gid("Attribute", aid)))
                        .collect();
                    if !bad_gids.is_empty() {
                        return Ok(perr_coded(
                            Some(field),
                            "Only product type attributes are allowed.".to_string(),
                            Some(gen::ProductErrorCode::INVALID),
                            Some(bad_gids),
                        ));
                    }
                }
            }
        }
        let kind = input.kind.as_ref().map(|k| match k {
            gen::ProductTypeKindEnum::NORMAL => "normal".to_string(),
            gen::ProductTypeKindEnum::GIFTCARD => "gift_card".to_string(),
        });
        let tax_class_id = input
            .tax_class
            .as_ref()
            .and_then(|t| saleor_rustify_db::catalog::parse_gid(&t.0));
        match saleor_rustify_db::catalog_writes::update_product_type(
            db,
            tid,
            name_opt,
            slug_opt,
            kind,
            input.has_variants,
            input.is_shipping_required,
            input.is_digital,
            weight_kg,
            tax_class_id,
            pa,
            va,
        )
        .await
        {
            Ok(()) => Ok(gen::ProductTypeUpdate {
                errors: vec![],
                product_type: assemble_product_type(db, tid).await?,
            }),
            Err(e) => {
                let msg = e.to_string();
                if msg.contains("slug already exists") {
                    Ok(perr_coded(
                        Some("slug"),
                        "Product type with this Slug already exists.".to_string(),
                        Some(gen::ProductErrorCode::UNIQUE),
                        None,
                    ))
                } else {
                    Ok(perr_coded(None, msg, None, None))
                }
            }
        }
    }

    /// Dashboard `ProductTypeDelete` (products block).
    async fn product_type_delete(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<gen::ProductTypeDelete> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let existing = assemble_product_type(db, tid).await?;
        match saleor_rustify_db::catalog_writes::delete_product_type(db, tid).await {
            Ok(()) => Ok(gen::ProductTypeDelete {
                errors: vec![],
                product_type: existing,
            }),
            Err(e) => Ok(gen::ProductTypeDelete {
                errors: vec![perr(None, e.to_string())],
                product_type: None,
            }),
        }
    }

    /// Dashboard `ProductTypeBulkDelete` (survivors commit).
    async fn product_type_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::ProductTypeBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tids = match parse_typed_ids(&ids, "ProductType") {
            Ok(v) => v,
            Err(e) => {
                return Ok(gen::ProductTypeBulkDelete {
                    count: Some(0),
                    errors: vec![e],
                });
            }
        };
        let mut errors = vec![];
        let mut count = 0i32;
        for tid in tids {
            match saleor_rustify_db::catalog_writes::delete_product_type(db, tid).await {
                Ok(()) => count += 1,
                Err(e) => errors.push(perr(None, e.to_string())),
            }
        }
        Ok(gen::ProductTypeBulkDelete { count: Some(count), errors })
    }

    /// Dashboard `ProductTypeReorderAttributes`.
    async fn product_type_reorder_attributes(
        &self,
        ctx: &Context<'_>,
        moves: Vec<gen::ReorderInput>,
        #[graphql(name = "productTypeId")] product_type_id: ID,
        r#type: gen::ProductAttributeType,
    ) -> Result<gen::ProductTypeReorderAttributes> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let tid = saleor_rustify_db::catalog::parse_gid(&product_type_id.0).unwrap_or(-1);
        let variant_scope = matches!(r#type, gen::ProductAttributeType::VARIANT);
        let mv: Vec<(i32, i32)> = moves
            .iter()
            .filter_map(|m| {
                saleor_rustify_db::catalog::parse_gid(&m.id.0)
                    .map(|aid| (aid, m.sort_order.unwrap_or(0)))
            })
            .collect();
        match saleor_rustify_db::catalog_writes::reorder_type_attributes(
            db,
            tid,
            variant_scope,
            &mv,
        )
        .await
        {
            Ok(()) => Ok(gen::ProductTypeReorderAttributes {
                product_type: assemble_product_type(db, tid).await?,
                errors: vec![],
            }),
            Err(e) => Ok(gen::ProductTypeReorderAttributes {
                product_type: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    /// Dashboard `ProductVariantReorder`.
    async fn product_variant_reorder(
        &self,
        ctx: &Context<'_>,
        moves: Vec<gen::ReorderInput>,
        #[graphql(name = "productId")] product_id: ID,
    ) -> Result<gen::ProductVariantReorder> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let pid = match crate::common::split_gid(&product_id.0) {
            Some((ty, pk)) if ty == "Product" => match pk.parse::<i32>() {
                Ok(n) => n,
                Err(_) => {
                    return Ok(gen::ProductVariantReorder {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("productId".into()),
                            message: Some(format!("Invalid ID: {}", product_id.0)),
                            code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
            },
            _ => {
                return Ok(gen::ProductVariantReorder {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: Some("productId".into()),
                        message: Some(format!("Invalid ID: {}", product_id.0)),
                        code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                        attributes: None,
                        values: None,
                    }],
                });
            }
        };
        let mut mv: Vec<(i32, i32)> = Vec::with_capacity(moves.len());
        for m in &moves {
            match crate::common::split_gid(&m.id.0) {
                Some((ty, pk)) if ty == "ProductVariant" => match pk.parse::<i32>() {
                    Ok(vid) => mv.push((vid, m.sort_order.unwrap_or(0))),
                    Err(_) => {
                        return Ok(gen::ProductVariantReorder {
                            product: None,
                            errors: vec![gen::ProductError {
                                field: Some("moves".into()),
                                message: Some(format!("Invalid ID: {}", m.id.0)),
                                code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                                attributes: None,
                                values: None,
                            }],
                        });
                    }
                },
                _ => {
                    return Ok(gen::ProductVariantReorder {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("moves".into()),
                            message: Some(format!("Invalid ID: {}", m.id.0)),
                            code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
            }
        }
        match saleor_rustify_db::catalog_writes::reorder_variants(db, pid, &mv).await {
            Ok(()) => Ok(gen::ProductVariantReorder {
                product: product_node(db, pid).await?,
                errors: vec![],
            }),
            Err(e) => {
                let msg = e.to_string();
                let is_not_found = msg.contains("NOT_FOUND");
                Ok(gen::ProductVariantReorder {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: if is_not_found {
                            Some("moves".into())
                        } else {
                            None
                        },
                        message: Some(msg),
                        code: Some(if is_not_found {
                            gen::ProductErrorCode::NOTFOUND
                        } else {
                            gen::ProductErrorCode::INVALID
                        }),
                        attributes: None,
                        values: None,
                    }],
                })
            }
        }
    }

    /// Dashboard `ProductVariantSetDefault`.
    async fn product_variant_set_default(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "productId")] product_id: ID,
        #[graphql(name = "variantId")] variant_id: ID,
    ) -> Result<gen::ProductVariantSetDefault> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let pid = match crate::common::split_gid(&product_id.0) {
            Some((ty, pk)) if ty == "Product" => match pk.parse::<i32>() {
                Ok(n) => n,
                Err(_) => {
                    return Ok(gen::ProductVariantSetDefault {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("productId".into()),
                            message: Some(format!("Invalid ID: {}", product_id.0)),
                            code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
            },
            _ => {
                return Ok(gen::ProductVariantSetDefault {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: Some("productId".into()),
                        message: Some(format!("Invalid ID: {}", product_id.0)),
                        code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                        attributes: None,
                        values: None,
                    }],
                });
            }
        };
        let vid = match crate::common::split_gid(&variant_id.0) {
            Some((ty, pk)) if ty == "ProductVariant" => match pk.parse::<i32>() {
                Ok(n) => n,
                Err(_) => {
                    return Ok(gen::ProductVariantSetDefault {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("variantId".into()),
                            message: Some(format!("Invalid ID: {}", variant_id.0)),
                            code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
            },
            _ => {
                return Ok(gen::ProductVariantSetDefault {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: Some("variantId".into()),
                        message: Some(format!("Invalid ID: {}", variant_id.0)),
                        code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                        attributes: None,
                        values: None,
                    }],
                });
            }
        };
        {
            use sea_orm::{EntityTrait, QuerySelect};
            let v_pid: Option<i32> =
                saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productvariant::Column::ProductId)
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
            match v_pid {
                None => {
                    return Ok(gen::ProductVariantSetDefault {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("variantId".into()),
                            message: Some(format!("Couldn't resolve to a node: {}", variant_id.0)),
                            code: Some(gen::ProductErrorCode::NOTFOUND),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
                Some(owner_pid) if owner_pid != pid => {
                    return Ok(gen::ProductVariantSetDefault {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("variantId".into()),
                            message: Some(
                                "Provided variant doesn't belong to provided product.".into(),
                            ),
                            code: Some(gen::ProductErrorCode::NOTPRODUCTSVARIANT),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
                Some(_) => {}
            }
        }
        match saleor_rustify_db::catalog_writes::set_default_variant(db, pid, vid).await {
            Ok(()) => {
                let mut product = product_node(db, pid).await.ok().flatten();
                if let Some(ref mut p) = product {
                    p.default_variant = load_variant_batches(db, &[vid])
                        .await
                        .ok()
                        .map(|m| build_variant(&m, vid, String::new(), String::new(), 0));
                }
                Ok(gen::ProductVariantSetDefault {
                    product,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::ProductVariantSetDefault {
                product: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    /// Dashboard `ProductVariantPreorderDeactivate`: ends preordering.
    async fn product_variant_preorder_deactivate(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<GqlProductVariantPreorderDeactivate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let vid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        {
            use sea_orm::EntityTrait;
            let row = saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            match row {
                None => {
                    return Ok(GqlProductVariantPreorderDeactivate {
                        product_variant: None,
                        errors: vec![gen::ProductError {
                            field: Some("id".into()),
                            message: Some("Product variant not found.".into()),
                            code: Some(gen::ProductErrorCode::NOTFOUND),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
                Some(v) if !v.is_preorder => {
                    return Ok(GqlProductVariantPreorderDeactivate {
                        product_variant: None,
                        errors: vec![gen::ProductError {
                            field: Some("id".into()),
                            message: Some("This variant is not in preorder.".into()),
                            code: Some(gen::ProductErrorCode::INVALID),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
                Some(_) => {}
            }
        }
        match saleor_rustify_db::catalog_writes::deactivate_preorder(db, vid).await {
            Ok(()) => {
                let product_variant = load_variant_batches(db, &[vid])
                    .await
                    .ok()
                    .map(|m| build_variant(&m, vid, String::new(), String::new(), 0));
                Ok(GqlProductVariantPreorderDeactivate {
                    product_variant,
                    errors: vec![],
                })
            }
            Err(e) => Ok(GqlProductVariantPreorderDeactivate {
                product_variant: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    async fn product_variant_channel_listing_availability_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        sku: Option<String>,
        input: Vec<gen::ProductVariantChannelListingAvailabilityInput>,
    ) -> Result<GqlProductVariantChannelListingAvailabilityUpdate> {
        const AVAILABILITY_UPDATE_MAX_ITEMS: usize = 100;
        use sea_orm::{ConnectionTrait, TransactionTrait};

        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;

        if input.len() > AVAILABILITY_UPDATE_MAX_ITEMS {
            return Ok(GqlProductVariantChannelListingAvailabilityUpdate {
                variant: None,
                errors: vec![gen::ProductChannelListingError {
                    field: Some("input".into()),
                    message: Some(format!(
                        "Cannot specify more than {AVAILABILITY_UPDATE_MAX_ITEMS} items."
                    )),
                    code: Some("INVALID".into()),
                    channels: vec![],
                    variants: vec![],
                }],
            });
        }

        let mut seen = std::collections::HashSet::with_capacity(input.len());
        let mut duplicates: Vec<ID> = vec![];
        for inp in &input {
            if !seen.insert(inp.channel_id.0.clone())
                && !duplicates.iter().any(|d| d.0 == inp.channel_id.0)
            {
                duplicates.push(inp.channel_id.clone());
            }
        }
        if !duplicates.is_empty() {
            return Ok(GqlProductVariantChannelListingAvailabilityUpdate {
                variant: None,
                errors: vec![gen::ProductChannelListingError {
                    field: Some("channelId".into()),
                    message: Some("Duplicated channel ID.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: duplicates,
                    variants: vec![],
                }],
            });
        }

        let mut channel_entries: Vec<(i32, ID, bool)> = Vec::with_capacity(input.len());
        for inp in &input {
            let cid = match crate::common::split_gid(&inp.channel_id.0) {
                Some((ty, pk)) if ty == "Channel" => match pk.parse::<i32>() {
                    Ok(n) if n > 0 => n,
                    _ => {
                        return Ok(GqlProductVariantChannelListingAvailabilityUpdate {
                            variant: None,
                            errors: vec![gen::ProductChannelListingError {
                                field: Some("channelId".into()),
                                message: Some(format!("Invalid ID: {}", inp.channel_id.0)),
                                code: Some("GRAPHQL_ERROR".into()),
                                channels: vec![inp.channel_id.clone()],
                                variants: vec![],
                            }],
                        });
                    }
                },
                _ => {
                    return Ok(GqlProductVariantChannelListingAvailabilityUpdate {
                        variant: None,
                        errors: vec![gen::ProductChannelListingError {
                            field: Some("channelId".into()),
                            message: Some(format!("Invalid ID: {}", inp.channel_id.0)),
                            code: Some("GRAPHQL_ERROR".into()),
                            channels: vec![inp.channel_id.clone()],
                            variants: vec![],
                        }],
                    });
                }
            };
            channel_entries.push((cid, inp.channel_id.clone(), inp.is_available_for_purchase));
        }

        let vid = match resolve_variant(db, id, None, sku).await? {
            Some(v) => v,
            None => {
                return Ok(GqlProductVariantChannelListingAvailabilityUpdate {
                    errors: vec![gen::ProductChannelListingError {
                        field: Some("id".into()),
                        message: Some("variant not found".into()),
                        code: Some("NOT_FOUND".into()),
                        channels: vec![],
                        variants: vec![],
                    }],
                    variant: None,
                })
            }
        };

        if !channel_entries.is_empty() {
            let ch_ph: String = (1..=channel_entries.len())
                .map(|i| format!("${i}"))
                .collect::<Vec<_>>()
                .join(", ");
            let ch_params: Vec<sea_orm::Value> =
                channel_entries.iter().map(|(c, _, _)| (*c).into()).collect();
            let existing_channels: std::collections::HashSet<i32> = db
                .query_all(sea_orm::Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    format!("SELECT id FROM channel_channel WHERE id IN ({ch_ph})"),
                    ch_params,
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .into_iter()
                .filter_map(|r| r.try_get::<i32>("", "id").ok())
                .collect();
            let missing_channel_gids: Vec<ID> = channel_entries
                .iter()
                .filter(|(c, _, _)| !existing_channels.contains(c))
                .map(|(_, gid, _)| gid.clone())
                .collect();
            if !missing_channel_gids.is_empty() {
                return Ok(GqlProductVariantChannelListingAvailabilityUpdate {
                    variant: None,
                    errors: vec![gen::ProductChannelListingError {
                        field: Some("channelId".into()),
                        message: Some("Couldn't resolve to a node.".into()),
                        code: Some("NOT_FOUND".into()),
                        channels: missing_channel_gids,
                        variants: vec![],
                    }],
                });
            }

            let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
            let lock_ph: String = (2..=channel_entries.len() + 1)
                .map(|i| format!("${i}"))
                .collect::<Vec<_>>()
                .join(", ");
            let mut lock_params: Vec<sea_orm::Value> =
                Vec::with_capacity(channel_entries.len() + 1);
            lock_params.push(vid.into());
            for (c, _, _) in &channel_entries {
                lock_params.push((*c).into());
            }
            let locked_rows = txn
                .query_all(sea_orm::Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    format!(
                        "SELECT id, channel_id, is_available_for_purchase \
                         FROM product_productvariantchannellisting \
                         WHERE variant_id = $1 AND channel_id IN ({lock_ph}) \
                         ORDER BY id FOR UPDATE"
                    ),
                    lock_params,
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let mut listing_by_ch: std::collections::HashMap<i32, (i32, Option<bool>)> =
                std::collections::HashMap::with_capacity(locked_rows.len());
            for r in locked_rows {
                if let (Ok(lid), Ok(ch)) = (
                    r.try_get::<i32>("", "id"),
                    r.try_get::<i32>("", "channel_id"),
                ) {
                    let cur = r
                        .try_get::<Option<bool>>("", "is_available_for_purchase")
                        .ok()
                        .flatten();
                    listing_by_ch.insert(ch, (lid, cur));
                }
            }
            let missing_listing_gids: Vec<ID> = channel_entries
                .iter()
                .filter(|(c, _, _)| !listing_by_ch.contains_key(c))
                .map(|(_, gid, _)| gid.clone())
                .collect();
            if !missing_listing_gids.is_empty() {
                return Ok(GqlProductVariantChannelListingAvailabilityUpdate {
                    variant: None,
                    errors: vec![gen::ProductChannelListingError {
                        field: Some("channelId".into()),
                        message: Some(
                            "Variant has no channel listing in the given channels.".into(),
                        ),
                        code: Some("NOT_FOUND".into()),
                        channels: missing_listing_gids,
                        variants: vec![],
                    }],
                });
            }
            for (ch, _, desired) in &channel_entries {
                if let Some((lid, cur)) = listing_by_ch.get(ch) {
                    if *cur != Some(*desired) {
                        txn.execute(sea_orm::Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "UPDATE product_productvariantchannellisting \
                             SET is_available_for_purchase = $1 WHERE id = $2",
                            vec![(*desired).into(), (*lid).into()],
                        ))
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    }
                }
            }
            txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        }

        let variant = load_variant_batches(db, &[vid])
            .await
            .ok()
            .map(|m| build_variant(&m, vid, String::new(), String::new(), 0));
        Ok(GqlProductVariantChannelListingAvailabilityUpdate {
            errors: vec![],
            variant,
        })
    }

    /// Dashboard `ProductVariantStocksDelete` (by variant + warehouses, or sku).
    async fn product_variant_stocks_delete(
        &self,
        ctx: &Context<'_>,
        sku: Option<String>,
        #[graphql(name = "variantId")] variant_id: Option<ID>,
        #[graphql(name = "warehouseIds")] warehouse_ids: Option<Vec<ID>>,
    ) -> Result<gen::ProductVariantStocksDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::ProductVariantStocksDelete {
            product_variant: None,
            errors: vec![gen::StockError {
                field: None,
                message: Some(m),
                code: None,
            }],
        };
        let vid = match variant_id
            .as_ref()
            .and_then(|v| saleor_rustify_db::catalog::parse_gid(&v.0))
        {
            Some(v) => v,
            None => match sku.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                Some(s) => match variant_id_by_sku(db, s).await {
                    Ok(Some(v)) => v,
                    _ => return Ok(err("variant not found".into())),
                },
                None => return Ok(err("variantId or sku is required".into())),
            },
        };
        let mut errors = vec![];
        match warehouse_ids.as_ref() {
            Some(ids) if !ids.is_empty() => {
                let mut wids: Vec<uuid::Uuid> = Vec::with_capacity(ids.len());
                for w in ids {
                    let parsed = match crate::common::split_gid(&w.0) {
                        Some((ty, pk)) if ty == "Warehouse" => pk.parse::<uuid::Uuid>().ok(),
                        Some(_) => None,
                        None => w.0.trim().parse::<uuid::Uuid>().ok(),
                    };
                    match parsed {
                        Some(wid) => wids.push(wid),
                        None => {
                            errors.push(gen::StockError {
                                field: Some("warehouseIds".into()),
                                message: Some(format!("Invalid ID: {}", w.0)),
                                code: Some("GRAPHQL_ERROR".into()),
                            });
                        }
                    }
                }
                if !errors.is_empty() {
                    return Ok(gen::ProductVariantStocksDelete {
                        product_variant: None,
                        errors,
                    });
                }
                for wid in wids {
                    if let Err(e) =
                        saleor_rustify_db::catalog_writes::delete_variant_stock(db, vid, wid).await
                    {
                        errors.push(gen::StockError {
                            field: None,
                            message: Some(e.to_string()),
                            code: None,
                        });
                    }
                }
            }
            _ => {
                // No warehouses given → drop all of the variant's stocks.
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                let wids: Vec<uuid::Uuid> =
                    saleor_rustify_db::entities::warehouse_stock::Entity::find()
                        .select_only()
                        .column(saleor_rustify_db::entities::warehouse_stock::Column::WarehouseId)
                        .filter(
                            saleor_rustify_db::entities::warehouse_stock::Column::ProductVariantId
                                .eq(vid),
                        )
                        .into_tuple()
                        .all(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                for wid in wids {
                    if let Err(e) =
                        saleor_rustify_db::catalog_writes::delete_variant_stock(db, vid, wid).await
                    {
                        errors.push(gen::StockError {
                            field: None,
                            message: Some(e.to_string()),
                            code: None,
                        });
                    }
                }
            }
        }
        let product_variant = assemble_variants(db, vec![vid])
            .await?
            .into_iter()
            .next()
            .map(|(_, v)| v);
        Ok(gen::ProductVariantStocksDelete {
            product_variant,
            errors,
        })
    }

    /// Dashboard `ProductMediaCreate` (Upload via multipart, else mediaUrl).
    /// Image uploads ride the same validation/storage as `fileUpload`
    /// (Django `upload_to="products"`).
    async fn product_media_create(
        &self,
        ctx: &Context<'_>,
        input: gen::ProductMediaCreateInput,
    ) -> Result<gen::ProductMediaCreate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::ProductMediaCreate {
            product: None,
            media: None,
            errors: vec![perr(None, m)],
        };
        if input.product.0.trim().is_empty() {
            return Ok(gen::ProductMediaCreate {
                product: None,
                media: None,
                errors: vec![gen::ProductError {
                    field: Some("product".into()),
                    message: Some("This field is required.".into()),
                    code: Some(gen::ProductErrorCode::REQUIRED),
                    attributes: None,
                    values: None,
                }],
            });
        }
        if let Some(ref url) = input.media_url {
            if url.len() > 2048 {
                return Ok(gen::ProductMediaCreate {
                    product: None,
                    media: None,
                    errors: vec![gen::ProductError {
                        field: Some("input".into()),
                        message: Some(
                            "URL field exceeds the character limit of 2048.".into(),
                        ),
                        code: Some(gen::ProductErrorCode::INVALID),
                        attributes: None,
                        values: None,
                    }],
                });
            }
        }
        let pid = saleor_rustify_db::catalog::parse_gid(&input.product.0).unwrap_or(-1);
        let mut image_path: Option<String> = None;
        if let Some(up) = input.image.as_ref() {
            let stored = crate::uploads::read_upload(ctx, up)
                .await
                .map_err(Error::new)?;
            let mime = match crate::uploads::check_file(&stored.filename, &stored.bytes, true) {
                Ok(m) => m,
                Err(_) => {
                    return Ok(gen::ProductMediaCreate {
                        product: None,
                        media: None,
                        errors: vec![gen::ProductError {
                            field: Some("image".into()),
                            message: Some("Invalid file type.".into()),
                            code: Some(gen::ProductErrorCode::INVALIDFILETYPE),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
            };
            image_path = Some(
                crate::storage::store_upload("products", &stored.filename, &stored.bytes, &mime)
                    .await
                    .map_err(Error::new)?,
            );
        }
        // Remote-URL upload (Django `fetch_product_media_image_task` parity,
        // synchronous — see `storage::fetch_remote_image`): success fills
        // `image` (external_url is still kept, like upstream); failure leaves
        // the row external-only and the mutation still succeeds.
        // Type parity with Django `probe_media_url`: known oembed hosts →
        // VIDEO, anything else → IMAGE (pending until the fetch lands).
        if image_path.is_none() {
            if let Some(remote) = input.media_url.clone().filter(|u| !u.trim().is_empty()) {
                match crate::storage::fetch_remote_image(&remote).await {
                    Ok((bytes, hint, mime)) => {
                        let name = crate::storage::remote_filename(&hint, &mime);
                        match crate::storage::store_upload("products", &name, &bytes, &mime).await
                        {
                            Ok(rel) => {
                                image_path = Some(rel);
                            }
                            Err(e) => tracing::warn!(
                                url = %remote, error = %e,
                                "productMediaCreate: fetched image could not be stored; keeping external URL"
                            ),
                        }
                    }
                    Err(e) => tracing::warn!(
                        url = %remote, error = %e,
                        "productMediaCreate: remote fetch failed; keeping external URL"
                    ),
                }
            }
        }
        let media_type = match (image_path.is_some(), &input.media_url) {
            (true, _) => Some("IMAGE"),
            (false, Some(u)) if is_oembed_host(u) => Some("VIDEO"),
            (false, Some(_)) => Some("IMAGE"),
            (false, None) => None,
        };
        match saleor_rustify_db::catalog_writes::create_media(
            db,
            pid,
            &input.alt.clone().unwrap_or_default(),
            image_path,
            input.media_url.clone(),
            media_type,
        )
        .await
        {
            Ok(mid) => {
                let media = assemble_media(db, mid).await?;
                let mut product = product_node(db, pid).await.ok().flatten();
                if let Some(ref mut p) = product {
                    if let Some(ref m) = media {
                        p.media = vec![m.clone()];
                    }
                }
                Ok(gen::ProductMediaCreate {
                    product,
                    media,
                    errors: vec![],
                })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Dashboard `ProductMediaUpdate`.
    async fn product_media_update(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::ProductMediaUpdateInput,
    ) -> Result<gen::ProductMediaUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        match saleor_rustify_db::catalog_writes::update_media(db, mid, input.alt.clone()).await {
            Ok(_) => Ok(gen::ProductMediaUpdate {
                product: None,
                errors: vec![],
            }),
            Err(e) => Ok(gen::ProductMediaUpdate {
                product: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    /// Dashboard `ProductMediaDelete`.
    async fn product_media_delete(
        &self,
        ctx: &Context<'_>,
        id: ID,
    ) -> Result<gen::ProductMediaDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        // Fetch the stored path BEFORE the row delete so the object can be
        // purged after commit (best-effort, Django `storage.delete` parity).
        let paths = saleor_rustify_db::catalog_writes::media_image_paths(db, &[mid]).await;
        let thumbs =
            saleor_rustify_db::catalog_writes::media_thumbnail_paths(db, &[mid]).await;
        match saleor_rustify_db::catalog_writes::delete_media(db, mid).await {
            Ok(_) => {
                for p in paths.into_iter().chain(thumbs) {
                    crate::storage::delete_upload(&p).await;
                }
                Ok(gen::ProductMediaDelete {
                    product: None,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::ProductMediaDelete {
                product: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    /// Dashboard `ProductMediaReorder`.
    async fn product_media_reorder(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "mediaIds")] media_ids: Vec<ID>,
        #[graphql(name = "productId")] product_id: ID,
    ) -> Result<gen::ProductMediaReorder> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let pid = match crate::common::split_gid(&product_id.0) {
            Some((ty, pk)) if ty == "Product" => match pk.parse::<i32>() {
                Ok(n) => n,
                Err(_) => {
                    return Ok(gen::ProductMediaReorder {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("productId".into()),
                            message: Some(format!("Invalid ID: {}", product_id.0)),
                            code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
            },
            _ => {
                return Ok(gen::ProductMediaReorder {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: Some("productId".into()),
                        message: Some(format!("Invalid ID: {}", product_id.0)),
                        code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                        attributes: None,
                        values: None,
                    }],
                });
            }
        };
        let mut mids: Vec<i32> = Vec::with_capacity(media_ids.len());
        for m in &media_ids {
            match crate::common::split_gid(&m.0) {
                Some((ty, pk)) if ty == "ProductMedia" => match pk.parse::<i32>() {
                    Ok(n) => mids.push(n),
                    Err(_) => {
                        return Ok(gen::ProductMediaReorder {
                            product: None,
                            errors: vec![gen::ProductError {
                                field: Some("mediaIds".into()),
                                message: Some(format!("Invalid ID: {}", m.0)),
                                code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                                attributes: None,
                                values: None,
                            }],
                        });
                    }
                },
                _ => {
                    return Ok(gen::ProductMediaReorder {
                        product: None,
                        errors: vec![gen::ProductError {
                            field: Some("mediaIds".into()),
                            message: Some(format!("Invalid ID: {}", m.0)),
                            code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                            attributes: None,
                            values: None,
                        }],
                    });
                }
            }
        }
        {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            let exists: Option<i32> =
                saleor_rustify_db::entities::product_product::Entity::find_by_id(pid)
                    .select_only()
                    .column(saleor_rustify_db::entities::product_product::Column::Id)
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
            if exists.is_none() {
                return Ok(gen::ProductMediaReorder {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: Some("productId".into()),
                        message: Some(format!("Couldn't resolve to a node: {}", product_id.0)),
                        code: Some(gen::ProductErrorCode::NOTFOUND),
                        attributes: None,
                        values: None,
                    }],
                });
            }
            let existing_ids: std::collections::HashSet<i32> =
                saleor_rustify_db::entities::product_productmedia::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productmedia::Column::Id)
                    .filter(saleor_rustify_db::entities::product_productmedia::Column::ProductId.eq(pid))
                    .into_tuple::<i32>()
                    .all(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .into_iter()
                    .collect();
            let req_set: std::collections::HashSet<i32> = mids.iter().copied().collect();
            if let Some(missing) = mids.iter().find(|id| !existing_ids.contains(id)) {
                return Ok(gen::ProductMediaReorder {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: Some("mediaIds".into()),
                        message: Some(format!(
                            "Couldn't resolve to a node: {}",
                            crate::common::gid("ProductMedia", *missing)
                        )),
                        code: Some(gen::ProductErrorCode::NOTFOUND),
                        attributes: None,
                        values: None,
                    }],
                });
            }
            if req_set.len() != existing_ids.len() || mids.len() != existing_ids.len() {
                return Ok(gen::ProductMediaReorder {
                    product: None,
                    errors: vec![gen::ProductError {
                        field: Some("mediaIds".into()),
                        message: Some("The number of media IDs must match the product's media.".into()),
                        code: Some(gen::ProductErrorCode::INVALID),
                        attributes: None,
                        values: None,
                    }],
                });
            }
        }
        match saleor_rustify_db::catalog_writes::reorder_media(db, &mids).await {
            Ok(_) => Ok(gen::ProductMediaReorder {
                product: product_node(db, pid).await.ok().flatten(),
                errors: vec![],
            }),
            Err(e) => Ok(gen::ProductMediaReorder {
                product: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    /// Dashboard `ProductMediaBulkDelete` (survivors commit).
    async fn product_media_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::ProductMediaBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mids: Vec<i32> = ids
            .iter()
            .filter_map(|m| saleor_rustify_db::catalog::parse_gid(&m.0))
            .collect();
        // Per-id loop (not the db bulk helper): only purge objects whose row
        // actually deleted — survivors-commit, same as Django.
        let mut n = 0;
        for mid in mids {
            let paths = saleor_rustify_db::catalog_writes::media_image_paths(db, &[mid]).await;
            let thumbs =
                saleor_rustify_db::catalog_writes::media_thumbnail_paths(db, &[mid]).await;
            if saleor_rustify_db::catalog_writes::delete_media(db, mid)
                .await
                .is_ok()
            {
                n += 1;
                for p in paths.into_iter().chain(thumbs) {
                    crate::storage::delete_upload(&p).await;
                }
            }
        }
        Ok(gen::ProductMediaBulkDelete {
            count: Some(n),
            errors: vec![],
        })
    }

    /// Dashboard `VariantMediaAssign`.
    async fn variant_media_assign(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "mediaId")] media_id: ID,
        #[graphql(name = "variantId")] variant_id: ID,
    ) -> Result<gen::VariantMediaAssign> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&media_id.0).unwrap_or(-1);
        let vid = saleor_rustify_db::catalog::parse_gid(&variant_id.0).unwrap_or(-1);
        match saleor_rustify_db::catalog_writes::set_variant_media(db, vid, mid, true).await {
            Ok(()) => Ok(gen::VariantMediaAssign {
                product_variant: assemble_variants(db, vec![vid])
                    .await?
                    .into_iter()
                    .next()
                    .map(|(_, v)| v),
                errors: vec![],
            }),
            Err(e) => {
                let msg = e.to_string();
                let err = if msg.to_lowercase().contains("already assigned") {
                    gen::ProductError {
                        field: Some("mediaId".into()),
                        message: Some("This media is already assigned.".into()),
                        code: Some(gen::ProductErrorCode::MEDIAALREADYASSIGNED),
                        attributes: None,
                        values: None,
                    }
                } else if msg.to_lowercase().contains("belong to this product") {
                    gen::ProductError {
                        field: Some("mediaId".into()),
                        message: Some("The given media doesn't belong to this product.".into()),
                        code: Some(gen::ProductErrorCode::NOTFOUND),
                        attributes: None,
                        values: None,
                    }
                } else {
                    perr(Some("mediaId".into()), msg)
                };
                Ok(gen::VariantMediaAssign {
                    product_variant: None,
                    errors: vec![err],
                })
            }
        }
    }

    /// Dashboard `VariantMediaUnassign`.
    async fn variant_media_unassign(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "mediaId")] media_id: ID,
        #[graphql(name = "variantId")] variant_id: ID,
    ) -> Result<gen::VariantMediaUnassign> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mid = saleor_rustify_db::catalog::parse_gid(&media_id.0).unwrap_or(-1);
        let vid = saleor_rustify_db::catalog::parse_gid(&variant_id.0).unwrap_or(-1);
        {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
            let assigned = saleor_rustify_db::entities::product_variantmedia::Entity::find()
                .filter(saleor_rustify_db::entities::product_variantmedia::Column::VariantId.eq(vid))
                .filter(saleor_rustify_db::entities::product_variantmedia::Column::MediaId.eq(mid))
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            if assigned.is_none() {
                return Ok(gen::VariantMediaUnassign {
                    product_variant: None,
                    errors: vec![gen::ProductError {
                        field: Some("mediaId".into()),
                        message: Some("This media is not assigned to this variant.".into()),
                        code: Some(gen::ProductErrorCode::INVALID),
                        attributes: None,
                        values: None,
                    }],
                });
            }
        }
        match saleor_rustify_db::catalog_writes::set_variant_media(db, vid, mid, false).await {
            Ok(()) => Ok(gen::VariantMediaUnassign {
                product_variant: None,
                errors: vec![],
            }),
            Err(e) => Ok(gen::VariantMediaUnassign {
                product_variant: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    /// admin-vip `productBulkPublish` (no upstream equivalent on either
    /// backend — see `bulk_publish` above for the shared logic).
    async fn product_bulk_publish(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
        #[graphql(name = "isPublished")] is_published: bool,
    ) -> Result<ProductBulkPublishPayload> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        bulk_publish(ctx, db, &ids, is_published).await
    }

    /// Dashboard `ProductBulkDelete` (survivors commit).
    async fn product_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::ProductBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let pids = match parse_typed_ids(&ids, "Product") {
            Ok(v) => v,
            Err(e) => {
                return Ok(gen::ProductBulkDelete {
                    count: Some(0),
                    errors: vec![e],
                });
            }
        };
        let mut errors = vec![];
        let mut count = 0i32;
        for pid in pids {
            // `delete_product` cascades media rows — purge their objects only
            // on successful row delete.
            let paths =
                saleor_rustify_db::catalog_writes::product_media_image_paths(db, pid).await;
            let thumbs =
                saleor_rustify_db::catalog_writes::product_media_thumbnail_paths(db, pid).await;
            match saleor_rustify_db::catalog_writes::delete_product(db, pid).await {
                Ok(()) => {
                    count += 1;
                    for p in paths.into_iter().chain(thumbs) {
                        crate::storage::delete_upload(&p).await;
                    }
                }
                Err(e) => errors.push(perr(None, e.to_string())),
            }
        }
        Ok(gen::ProductBulkDelete { count: Some(count), errors })
    }

    /// Dashboard `CategoryBulkDelete` (survivors commit).
    async fn category_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::CategoryBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let cids = match parse_typed_ids(&ids, "Category") {
            Ok(v) => v,
            Err(e) => {
                return Ok(gen::CategoryBulkDelete {
                    count: Some(0),
                    errors: vec![e],
                });
            }
        };
        let mut errors = vec![];
        let mut count = 0i32;
        for cid in cids {
            match saleor_rustify_db::catalog_writes::delete_category(db, cid).await {
                Ok(()) => count += 1,
                Err(e) => errors.push(perr(None, e.to_string())),
            }
        }
        Ok(gen::CategoryBulkDelete { count: Some(count), errors })
    }

    /// Dashboard `CollectionBulkDelete` (survivors commit).
    async fn collection_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::CollectionBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mut cids = Vec::with_capacity(ids.len());
        for i in &ids {
            match crate::common::split_gid(&i.0) {
                Some((ty, pk)) if ty == "Collection" => match pk.parse::<i32>() {
                    Ok(n) => cids.push(n),
                    Err(_) => {
                        return Ok(gen::CollectionBulkDelete {
                            count: Some(0),
                            errors: vec![gen::CollectionError {
                                field: Some("ids".into()),
                                message: Some(format!("Invalid ID: {}", i.0)),
                                code: Some("GRAPHQL_ERROR".into()),
                            }],
                        });
                    }
                },
                Some((ty, _)) => {
                    return Ok(gen::CollectionBulkDelete {
                        count: Some(0),
                        errors: vec![gen::CollectionError {
                            field: Some("ids".into()),
                            message: Some(format!("Must receive a Collection id: received {ty}")),
                            code: Some("GRAPHQL_ERROR".into()),
                        }],
                    });
                }
                None => match i.0.trim().parse::<i32>() {
                    Ok(n) => cids.push(n),
                    Err(_) => {
                        return Ok(gen::CollectionBulkDelete {
                            count: Some(0),
                            errors: vec![gen::CollectionError {
                                field: Some("ids".into()),
                                message: Some(format!("Invalid ID: {}", i.0)),
                                code: Some("GRAPHQL_ERROR".into()),
                            }],
                        });
                    }
                },
            }
        }
        let mut errors = vec![];
        let mut count = 0i32;
        for cid in cids {
            match saleor_rustify_db::catalog_writes::delete_collection(db, cid).await {
                Ok(()) => count += 1,
                Err(e) => errors.push(gen::CollectionError {
                    field: None,
                    message: Some(e.to_string()),
                    code: Some(crate::common::infer_error_code(&e.to_string()).to_string()),
                }),
            }
        }
        Ok(gen::CollectionBulkDelete { count: Some(count), errors })
    }

    /// Dashboard `CollectionChannelListingUpdate`.
    async fn collection_channel_listing_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        input: gen::CollectionChannelListingUpdateInput,
    ) -> Result<gen::CollectionChannelListingUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::CollectionChannelListingUpdate {
            collection: None,
            errors: vec![gen::CollectionChannelListingError {
                field: None,
                message: Some(m),
                code: None,
                channels: vec![],
            }],
        };
        if id.is_some() && external_reference.is_some() {
            return Ok(gen::CollectionChannelListingUpdate {
                collection: None,
                errors: vec![gen::CollectionChannelListingError {
                    field: None,
                    message: Some("Argument 'id' cannot be combined with 'externalReference'".into()),
                    code: Some("GRAPHQL_ERROR".into()),
                    channels: vec![],
                }],
            });
        }
        let cid = if let Some(ref raw_id) = id {
            match saleor_rustify_db::catalog::parse_gid(&raw_id.0) {
                Some(c) => c,
                None => {
                    return Ok(gen::CollectionChannelListingUpdate {
                        collection: None,
                        errors: vec![gen::CollectionChannelListingError {
                            field: Some("id".into()),
                            message: Some(format!("Couldn't resolve to a node: {}", raw_id.0)),
                            code: Some("NOT_FOUND".into()),
                            channels: vec![],
                        }],
                    });
                }
            }
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            let found: Option<i32> = saleor_rustify_db::entities::product_collection::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::product_collection::Column::Id)
                .filter(saleor_rustify_db::entities::product_collection::Column::ExternalReference.eq(ext.clone()))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            match found {
                Some(c) => c,
                None => {
                    return Ok(gen::CollectionChannelListingUpdate {
                        collection: None,
                        errors: vec![gen::CollectionChannelListingError {
                            field: Some("externalReference".into()),
                            message: Some(format!("Couldn't resolve to a node: {ext}")),
                            code: Some("NOT_FOUND".into()),
                            channels: vec![],
                        }],
                    });
                }
            }
        } else {
            return Ok(gen::CollectionChannelListingUpdate {
                collection: None,
                errors: vec![gen::CollectionChannelListingError {
                    field: None,
                    message: Some("At least one of arguments is required: 'id', 'externalReference'.".into()),
                    code: Some("GRAPHQL_ERROR".into()),
                    channels: vec![],
                }],
            });
        };
        let add_list = input.add_channels.clone().unwrap_or_default();
        let rem_list = input.remove_channels.clone().unwrap_or_default();
        let mut seen_add: std::collections::HashSet<String> =
            std::collections::HashSet::with_capacity(add_list.len());
        let mut dup_add: Vec<ID> = vec![];
        for l in &add_list {
            if !seen_add.insert(l.channel_id.0.clone())
                && !dup_add.iter().any(|d| d.0 == l.channel_id.0)
            {
                dup_add.push(l.channel_id.clone());
            }
        }
        if !dup_add.is_empty() {
            return Ok(gen::CollectionChannelListingUpdate {
                collection: None,
                errors: vec![gen::CollectionChannelListingError {
                    field: Some("addChannels".into()),
                    message: Some("Duplicated channel ID.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: dup_add,
                }],
            });
        }
        let mut seen_rem: std::collections::HashSet<String> =
            std::collections::HashSet::with_capacity(rem_list.len());
        let mut dup_rem: Vec<ID> = vec![];
        for c in &rem_list {
            if !seen_rem.insert(c.0.clone()) && !dup_rem.iter().any(|d| d.0 == c.0) {
                dup_rem.push(c.clone());
            }
        }
        if !dup_rem.is_empty() {
            return Ok(gen::CollectionChannelListingUpdate {
                collection: None,
                errors: vec![gen::CollectionChannelListingError {
                    field: Some("removeChannels".into()),
                    message: Some("Duplicated channel ID.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: dup_rem,
                }],
            });
        }
        let overlap: Vec<ID> = rem_list
            .iter()
            .filter(|c| seen_add.contains(&c.0))
            .cloned()
            .collect();
        if !overlap.is_empty() {
            return Ok(gen::CollectionChannelListingUpdate {
                collection: None,
                errors: vec![gen::CollectionChannelListingError {
                    field: Some("input".into()),
                    message: Some(
                        "A channel cannot be both added and removed at the same time.".into(),
                    ),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                    channels: overlap,
                }],
            });
        }
        let mut publish: Vec<(i32, bool, Option<chrono::DateTime<chrono::Utc>>)> = vec![];
        for l in add_list {
            if l.publication_date.is_some() && l.published_at.is_some() {
                return Ok(gen::CollectionChannelListingUpdate {
                    collection: None,
                    errors: vec![gen::CollectionChannelListingError {
                        field: Some("publicationDate".into()),
                        message: Some(
                            "Cannot provide both publicationDate and publishedAt.".into(),
                        ),
                        code: Some("INVALID".into()),
                        channels: vec![l.channel_id.clone()],
                    }],
                });
            }
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) else {
                return Ok(gen::CollectionChannelListingUpdate {
                    collection: None,
                    errors: vec![gen::CollectionChannelListingError {
                        field: Some("addChannels".into()),
                        message: Some(format!("Couldn't resolve to a node: {}", l.channel_id.0)),
                        code: Some("NOT_FOUND".into()),
                        channels: vec![l.channel_id.clone()],
                    }],
                });
            };
            let pub_at = l.published_at.or_else(|| {
                l.publication_date.as_deref().and_then(|s| {
                    chrono::NaiveDate::parse_from_str(s.trim(), "%Y-%m-%d")
                        .ok()
                        .and_then(|d| d.and_hms_opt(0, 0, 0))
                        .map(|ndt| chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(ndt, chrono::Utc))
                })
            });
            publish.push((ch, l.is_published.unwrap_or(true), pub_at));
        }
        let mut unpublish: Vec<i32> = Vec::with_capacity(rem_list.len());
        for c in &rem_list {
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&c.0) else {
                return Ok(gen::CollectionChannelListingUpdate {
                    collection: None,
                    errors: vec![gen::CollectionChannelListingError {
                        field: Some("removeChannels".into()),
                        message: Some(format!("Couldn't resolve to a node: {}", c.0)),
                        code: Some("NOT_FOUND".into()),
                        channels: vec![c.clone()],
                    }],
                });
            };
            unpublish.push(ch);
        }
        match saleor_rustify_db::catalog_writes::update_collection_listings_with_dates(
            db, cid, &publish, &unpublish,
        )
        .await
        {
            Ok(()) => Ok(gen::CollectionChannelListingUpdate {
                collection: collection_payload(db, cid).await.ok().flatten(),
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Dashboard `ProductBulkCreate` (Django import path): pre-validated
    /// rows so REJECT_EVERYTHING is truly all-or-nothing; media + preorder
    /// accepted-ignored with an honest per-row note.
    async fn product_bulk_create(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "errorPolicy")] error_policy: Option<gen::ErrorPolicyEnum>,
        products: Vec<gen::ProductBulkCreateInput>,
    ) -> Result<GqlProductBulkCreate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let strict = !matches!(
            error_policy,
            Some(gen::ErrorPolicyEnum::IGNOREFAILED) | Some(gen::ErrorPolicyEnum::REJECTFAILEDROWS)
        );
        // Pre-validation pass (type exists, slug fresh, SKUs fresh).
        let mut staged: Vec<(
            usize,
            std::result::Result<saleor_rustify_db::catalog_writes::NewBulkProduct, String>,
        )> = vec![];
        for (i, p) in products.iter().enumerate() {
            match bulk_product_from(db, p).await {
                Ok(nb) => staged.push((i, Ok(nb))),
                Err(e) => {
                    if strict {
                        return Ok(GqlProductBulkCreate {
                            count: Some(0),
                            results: vec![],
                            errors: vec![bulk_err(Some(format!("products.{i}")), e)],
                        });
                    }
                    staged.push((i, Err(e)));
                }
            }
        }
        let mut results: Vec<Option<GqlProductBulkResult>> =
            (0..products.len()).map(|_| None).collect();
        let mut n = 0;
        for (i, item) in staged {
            match item {
                Ok(nb) => match saleor_rustify_db::catalog_writes::create_bulk_product(db, &nb)
                    .await
                {
                    Ok(pid) => {
                        n += 1;
                        results[i] = Some(GqlProductBulkResult {
                            product: product_node(db, pid).await?,
                            errors: vec![],
                        });
                    }
                    Err(e) => {
                        results[i] = Some(GqlProductBulkResult {
                            product: None,
                            errors: vec![bulk_err(Some(format!("products.{i}")), e.to_string())],
                        });
                    }
                },
                Err(e) => {
                    results[i] = Some(GqlProductBulkResult {
                        product: None,
                        errors: vec![bulk_err(Some(format!("products.{i}")), e)],
                    });
                }
            }
        }
        Ok(GqlProductBulkCreate {
            count: Some(n),
            results: results
                .into_iter()
                .map(|r| {
                    r.unwrap_or(GqlProductBulkResult {
                        product: None,
                        errors: vec![],
                    })
                })
                .collect(),
            errors: vec![],
        })
    }

    /// Dashboard `UpdateProduct`: identity fields + category + collections +
    /// SEO + metadata. Attributes accepted-ignored (own milestone).
    async fn product_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        input: gen::ProductInput,
    ) -> Result<gen::ProductUpdate> {
        crate::product_crud::update(ctx, id, external_reference, input).await
    }

    async fn product_delete(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<gen::ProductDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let has_id = id.as_ref().is_some_and(|i| !i.0.trim().is_empty());
        let has_ext = external_reference
            .as_ref()
            .is_some_and(|e| !e.trim().is_empty());
        if has_id && has_ext {
            return Ok(gen::ProductDelete {
                errors: vec![gen::ProductError {
                    field: None,
                    message: Some(
                        "Argument 'id' cannot be combined with 'external_reference'".into(),
                    ),
                    code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                    attributes: None,
                    values: None,
                }],
                product: None,
            });
        }
        if !has_id && !has_ext {
            return Ok(gen::ProductDelete {
                errors: vec![gen::ProductError {
                    field: None,
                    message: Some(
                        "At least one of arguments is required: 'id', 'external_reference'."
                            .into(),
                    ),
                    code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                    attributes: None,
                    values: None,
                }],
                product: None,
            });
        }
        let raw_id = id.as_ref().map(|i| i.0.clone());
        let raw_ext = external_reference.clone();
        let Some(pid) = resolve_product(db, id, external_reference).await? else {
            let (field, msg) = if let Some(ext) = raw_ext.filter(|e| !e.trim().is_empty()) {
                (Some("externalReference".into()), format!("Couldn't resolve to a node: {ext}"))
            } else {
                (
                    Some("id".into()),
                    format!("Couldn't resolve to a node: {}", raw_id.unwrap_or_default()),
                )
            };
            return Ok(gen::ProductDelete {
                errors: vec![gen::ProductError {
                    field,
                    message: Some(msg),
                    code: Some(gen::ProductErrorCode::NOTFOUND),
                    attributes: None,
                    values: None,
                }],
                product: None,
            });
        };
        // Capture the product before deletion (upstream payload returns it).
        let deleted = product_node(db, pid).await?;
        let paths =
            saleor_rustify_db::catalog_writes::product_media_image_paths(db, pid).await;
        let thumbs =
            saleor_rustify_db::catalog_writes::product_media_thumbnail_paths(db, pid).await;
        match saleor_rustify_db::catalog_writes::delete_product(db, pid).await {
            Ok(()) => {
                for p in paths.into_iter().chain(thumbs) {
                    crate::storage::delete_upload(&p).await;
                }
                Ok(gen::ProductDelete {
                    errors: vec![],
                    product: deleted,
                })
            }
            Err(e) => Ok(gen::ProductDelete {
                errors: vec![perr(None, e.to_string())],
                product: deleted,
            }),
        }
    }

    async fn product_variant_create(
        &self,
        ctx: &Context<'_>,
        input: gen::ProductVariantCreateInput,
    ) -> Result<gen::ProductVariantCreate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let perr_c = |field: &str, msg: String, code: gen::ProductErrorCode| gen::ProductError {
            field: Some(field.to_string()),
            message: Some(msg),
            code: Some(code),
            attributes: None,
            values: None,
        };
        let Some(pid) = saleor_rustify_db::catalog::parse_gid(&input.product.0) else {
            return Ok(gen::ProductVariantCreate {
                product_variant: None,
                errors: vec![perr_c(
                    "product",
                    format!("Couldn't resolve to a node: {}", input.product.0),
                    gen::ProductErrorCode::NOTFOUND,
                )],
            });
        };
        {
            use sea_orm::{EntityTrait, QuerySelect};
            let exists = saleor_rustify_db::entities::product_product::Entity::find_by_id(pid)
                .select_only()
                .column(saleor_rustify_db::entities::product_product::Column::Id)
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some();
            if !exists {
                return Ok(gen::ProductVariantCreate {
                    product_variant: None,
                    errors: vec![perr_c(
                        "product",
                        format!("Couldn't resolve to a node: {}", input.product.0),
                        gen::ProductErrorCode::NOTFOUND,
                    )],
                });
            }
        }
        if input.quantity_limit_per_customer.is_some_and(|l| l <= 0) {
            return Ok(gen::ProductVariantCreate {
                product_variant: None,
                errors: vec![perr_c(
                    "quantityLimitPerCustomer",
                    "The quantity limit per customer must be positive.".into(),
                    gen::ProductErrorCode::INVALID,
                )],
            });
        }
        if let Some(ref w) = input.weight {
            if !w.0.trim().is_empty() {
                match parse_catalog_weight(&w.0) {
                    Some(val) if val >= 0.0 => {}
                    _ => {
                        return Ok(gen::ProductVariantCreate {
                            product_variant: None,
                            errors: vec![perr_c(
                                "weight",
                                "Product variant can't have negative weight.".into(),
                                gen::ProductErrorCode::INVALID,
                            )],
                        });
                    }
                }
            }
        }
        if let Some(ref sku) = input.sku {
            let trimmed = sku.trim();
            if !trimmed.is_empty() && variant_id_by_sku(db, trimmed).await?.is_some() {
                return Ok(gen::ProductVariantCreate {
                    product_variant: None,
                    errors: vec![perr_c(
                        "sku",
                        "Variant with this SKU already exists.".into(),
                        gen::ProductErrorCode::UNIQUE,
                    )],
                });
            }
        }
        if let Some(ref ext) = input.external_reference {
            let trimmed = ext.trim();
            if !trimmed.is_empty() {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                let clash = saleor_rustify_db::entities::product_productvariant::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                    .filter(
                        saleor_rustify_db::entities::product_productvariant::Column::ExternalReference
                            .eq(trimmed),
                    )
                    .into_tuple::<i32>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some();
                if clash {
                    return Ok(gen::ProductVariantCreate {
                        product_variant: None,
                        errors: vec![perr_c(
                            "externalReference",
                            "Product variant with this External reference already exists.".into(),
                            gen::ProductErrorCode::UNIQUE,
                        )],
                    });
                }
            }
        }
        let stocks_in = input.stocks.clone().unwrap_or_default();
        let mut parsed_stocks: Vec<(sea_orm::prelude::Uuid, i32)> =
            Vec::with_capacity(stocks_in.len());
        let mut seen_wh: std::collections::HashSet<String> = std::collections::HashSet::new();
        for s in &stocks_in {
            if !seen_wh.insert(s.warehouse.0.clone()) {
                return Ok(gen::ProductVariantCreate {
                    product_variant: None,
                    errors: vec![perr_c(
                        "stocks",
                        "Duplicated warehouse ID.".into(),
                        gen::ProductErrorCode::DUPLICATEDINPUTITEM,
                    )],
                });
            }
            let Some(wid) = crate::common::parse_uuid_gid(&s.warehouse.0) else {
                return Ok(gen::ProductVariantCreate {
                    product_variant: None,
                    errors: vec![perr_c(
                        "stocks",
                        format!("Couldn't resolve to a node: {}", s.warehouse.0),
                        gen::ProductErrorCode::NOTFOUND,
                    )],
                });
            };
            if s.quantity < 0 {
                return Ok(gen::ProductVariantCreate {
                    product_variant: None,
                    errors: vec![perr_c(
                        "stocks",
                        "Stock quantity cannot be negative.".into(),
                        gen::ProductErrorCode::INVALID,
                    )],
                });
            }
            parsed_stocks.push((wid, s.quantity));
        }
        let vid = match saleor_rustify_db::catalog_writes::create_variant(
            db,
            pid,
            input.sku.clone(),
            input.name.clone(),
            input.track_inventory.unwrap_or(true),
            input.quantity_limit_per_customer,
            input.external_reference.clone(),
        )
        .await
        {
            Ok(v) => v,
            Err(e) => {
                return Ok(gen::ProductVariantCreate {
                    product_variant: None,
                    errors: vec![perr(None, e.to_string())],
                })
            }
        };
        for (wid, qty) in parsed_stocks {
            if let Err(e) =
                saleor_rustify_db::catalog_writes::set_variant_stock(db, vid, wid, qty).await
            {
                let _ = saleor_rustify_db::catalog_writes::delete_variant(db, vid).await;
                return Ok(gen::ProductVariantCreate {
                    product_variant: None,
                    errors: vec![perr(Some("stocks".into()), e.to_string())],
                });
            }
        }
        {
            use sea_orm::{ConnectionTrait, Statement};
            let _ = db
                .execute(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "UPDATE product_product SET default_variant_id = $1 \
                     WHERE id = $2 AND default_variant_id IS NULL",
                    [vid.into(), pid.into()],
                ))
                .await;
        }
        let product_variant = assemble_variants(db, vec![vid])
            .await?
            .into_iter()
            .next()
            .map(|(_, v)| v);
        Ok(gen::ProductVariantCreate {
            product_variant,
            errors: vec![],
        })
    }

    async fn product_variant_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        input: gen::ProductVariantInput,
        sku: Option<String>,
    ) -> Result<gen::ProductVariantUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let perr_c = |field: &str, msg: String, code: gen::ProductErrorCode| gen::ProductError {
            field: Some(field.to_string()),
            message: Some(msg),
            code: Some(code),
            attributes: None,
            values: None,
        };
        let provided = usize::from(id.is_some())
            + usize::from(external_reference.is_some())
            + usize::from(sku.is_some());
        if provided > 1 {
            let msg = if id.is_some() && external_reference.is_some() {
                "Argument 'id' cannot be combined with 'external_reference'"
            } else if id.is_some() && sku.is_some() {
                "Argument 'id' cannot be combined with 'sku'"
            } else {
                "Argument 'external_reference' cannot be combined with 'sku'"
            };
            return Ok(gen::ProductVariantUpdate {
                product_variant: None,
                errors: vec![perr_c("id", msg.into(), gen::ProductErrorCode::GRAPHQLERROR)],
            });
        }
        let sel_ext = external_reference.clone();
        let sel_sku = sku.clone();
        let Some(vid) = resolve_variant(db, id, external_reference, sku).await? else {
            let (field, msg) = if let Some(er) = sel_ext {
                ("externalReference", format!("Couldn't resolve to a node: {er}"))
            } else if sel_sku.is_some() {
                ("sku", "variant not found".to_string())
            } else {
                ("id", "variant not found".to_string())
            };
            return Ok(gen::ProductVariantUpdate {
                product_variant: None,
                errors: vec![perr_c(field, msg, gen::ProductErrorCode::NOTFOUND)],
            });
        };
        if input.quantity_limit_per_customer.is_some_and(|l| l <= 0) {
            return Ok(gen::ProductVariantUpdate {
                product_variant: None,
                errors: vec![perr_c(
                    "quantityLimitPerCustomer",
                    "The quantity limit per customer must be positive.".into(),
                    gen::ProductErrorCode::INVALID,
                )],
            });
        }
        if let Some(ref w) = input.weight {
            if !w.0.trim().is_empty() {
                match parse_catalog_weight(&w.0) {
                    Some(val) if val >= 0.0 => {}
                    _ => {
                        return Ok(gen::ProductVariantUpdate {
                            product_variant: None,
                            errors: vec![perr_c(
                                "weight",
                                "Product variant can't have negative weight.".into(),
                                gen::ProductErrorCode::INVALID,
                            )],
                        });
                    }
                }
            }
        }
        if let Some(ref new_sku) = input.sku {
            let trimmed = new_sku.trim();
            if !trimmed.is_empty() {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                let clash = saleor_rustify_db::entities::product_productvariant::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                    .filter(
                        saleor_rustify_db::entities::product_productvariant::Column::Sku.eq(trimmed),
                    )
                    .filter(
                        saleor_rustify_db::entities::product_productvariant::Column::Id.ne(vid),
                    )
                    .into_tuple::<i32>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some();
                if clash {
                    return Ok(gen::ProductVariantUpdate {
                        product_variant: None,
                        errors: vec![perr_c(
                            "sku",
                            "Variant with this SKU already exists.".into(),
                            gen::ProductErrorCode::UNIQUE,
                        )],
                    });
                }
            }
        }
        if let Some(ref ext) = input.external_reference {
            let trimmed = ext.trim();
            if !trimmed.is_empty() {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                let clash = saleor_rustify_db::entities::product_productvariant::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                    .filter(
                        saleor_rustify_db::entities::product_productvariant::Column::ExternalReference
                            .eq(trimmed),
                    )
                    .filter(
                        saleor_rustify_db::entities::product_productvariant::Column::Id.ne(vid),
                    )
                    .into_tuple::<i32>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some();
                if clash {
                    return Ok(gen::ProductVariantUpdate {
                        product_variant: None,
                        errors: vec![perr_c(
                            "externalReference",
                            "Product variant with this External reference already exists.".into(),
                            gen::ProductErrorCode::UNIQUE,
                        )],
                    });
                }
            }
        }
        let (cur_md, cur_pmd) = read_meta(db, "product_productvariant", vid).await;
        let patch = saleor_rustify_db::catalog_writes::VariantPatch {
            sku: input.sku.clone().map(Some),
            name: input.name.clone(),
            track_inventory: input.track_inventory,
            quantity_limit_per_customer: input.quantity_limit_per_customer.map(Some),
            external_reference: input.external_reference.clone().map(Some),
            metadata: merged(cur_md, input.metadata.clone()),
            private_metadata: merged(cur_pmd, input.private_metadata.clone()),
            preorder_global_threshold: input
                .preorder
                .as_ref()
                .map(|p| p.global_threshold),
            preorder_end_date: input.preorder.as_ref().map(|p| p.end_date),
            is_preorder: input.preorder.as_ref().map(|_| true),
        };
        match saleor_rustify_db::catalog_writes::update_variant(db, vid, &patch).await {
            Ok(()) => {
                let product_variant = assemble_variants(db, vec![vid])
                    .await?
                    .into_iter()
                    .next()
                    .map(|(_, v)| v);
                Ok(gen::ProductVariantUpdate {
                    product_variant,
                    errors: vec![],
                })
            }
            Err(e) => Ok(gen::ProductVariantUpdate {
                product_variant: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    async fn product_variant_delete(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        sku: Option<String>,
    ) -> Result<gen::ProductVariantDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let provided = usize::from(id.is_some())
            + usize::from(external_reference.is_some())
            + usize::from(sku.is_some());
        if provided > 1 {
            let msg = if id.is_some() && external_reference.is_some() {
                "Argument 'id' cannot be combined with 'external_reference'"
            } else if id.is_some() && sku.is_some() {
                "Argument 'id' cannot be combined with 'sku'"
            } else {
                "Argument 'external_reference' cannot be combined with 'sku'"
            };
            return Ok(gen::ProductVariantDelete {
                product_variant: None,
                errors: vec![gen::ProductError {
                    field: Some("id".into()),
                    message: Some(msg.into()),
                    code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                    attributes: None,
                    values: None,
                }],
            });
        }
        let ext_copy = external_reference.clone();
        let Some(vid) = resolve_variant(db, id, external_reference, sku).await? else {
            let msg = match ext_copy {
                Some(er) => format!("Couldn't resolve to a node: {er}"),
                None => "variant not found".to_string(),
            };
            return Ok(gen::ProductVariantDelete {
                product_variant: None,
                errors: vec![gen::ProductError {
                    field: Some(if msg.starts_with("Couldn't resolve") { "externalReference" } else { "id" }.into()),
                    message: Some(msg),
                    code: Some(gen::ProductErrorCode::NOTFOUND),
                    attributes: None,
                    values: None,
                }],
            });
        };
        let product_variant = {
            let b = load_variant_batches(db, &[vid]).await.ok();
            let row = {
                use sea_orm::EntityTrait;
                saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid).one(db).await.ok().flatten()
            };
            match (b, row) {
                (Some(batches), Some(v)) => Some(build_variant(&batches, vid, v.name, v.sku.unwrap_or_default(), 0)),
                _ => None,
            }
        };
        match saleor_rustify_db::catalog_writes::delete_variant(db, vid).await {
            Ok(()) => Ok(gen::ProductVariantDelete { product_variant, errors: vec![] }),
            Err(e) => Ok(gen::ProductVariantDelete {
                product_variant: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    /// Dashboard ` productVariantChannelListingUpdate`: per-channel price /
    /// cost / prior upserts (id or sku locates the variant).
    async fn product_variant_channel_listing_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        input: Vec<gen::ProductVariantChannelListingAddInput>,
        sku: Option<String>,
    ) -> Result<gen::ProductVariantChannelListingUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(vid) = resolve_variant(db, id, None, sku).await? else {
            return Ok(gen::ProductVariantChannelListingUpdate {
                variant: None,
                errors: vec![lerr(Some("id".into()), "variant not found".into())],
            });
        };
        let mk = |field: Option<String>, msg: &str, code: &str, channels: Vec<ID>| {
            let mut e = lerr(field, msg.to_string());
            e.code = Some(code.to_string());
            e.channels = channels;
            e
        };
        // Duplicated channel ids -> DUPLICATED_INPUT_ITEM.
        let mut seen: std::collections::HashSet<String> = std::collections::HashSet::new();
        let mut dups: Vec<ID> = vec![];
        for l in &input {
            if !seen.insert(l.channel_id.0.clone()) && !dups.iter().any(|d| d.0 == l.channel_id.0) {
                dups.push(ID(l.channel_id.0.clone()));
            }
        }
        if !dups.is_empty() {
            return Ok(gen::ProductVariantChannelListingUpdate {
                variant: None,
                errors: vec![mk(Some("channelId".into()), "Duplicated channel ID.", "DUPLICATED_INPUT_ITEM", dups)],
            });
        }
        // Resolve channels and validate product assignment + price precision.
        let pid_prod: Option<i32> = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                .select_only()
                .column(saleor_rustify_db::entities::product_productvariant::Column::ProductId)
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        let mut parsed: Vec<(i32, String, rust_decimal::Decimal, Option<rust_decimal::Decimal>, Option<rust_decimal::Decimal>, Option<i32>, Option<bool>)> = vec![];
        let mut unassigned: Vec<ID> = vec![];
        let mut price_errs: Vec<gen::ProductChannelListingError> = vec![];
        for l in &input {
            let Some(ch) = saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) else {
                return Ok(gen::ProductVariantChannelListingUpdate {
                    variant: None,
                    errors: vec![lerr(Some("channelId".into()), "bad channel id".into())],
                });
            };
            use sea_orm::{ConnectionTrait, Statement};
            let cur_row = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT currency_code FROM channel_channel WHERE id = $1",
                    [ch.into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let currency = cur_row
                .and_then(|r| r.try_get::<String>("", "currency_code").ok())
                .unwrap_or_else(|| "USD".into());
            // Product must be assigned to the channel (ProductChannelListing).
            let assigned = if let Some(pid) = pid_prod {
                db.query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT 1 FROM product_productchannellisting WHERE product_id = $1 AND channel_id = $2 LIMIT 1",
                    [pid.into(), ch.into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some()
            } else {
                true
            };
            if !assigned {
                unassigned.push(ID(l.channel_id.0.clone()));
            }
            let precision = saleor_rustify_core::discount::currency_precision(&currency) as i32;
            let check_prec = |raw: &str, field: &str, errs: &mut Vec<gen::ProductChannelListingError>| {
                if let Ok(d) = raw.trim().parse::<rust_decimal::Decimal>() {
                    let scale = d.normalize().scale() as i32;
                    if scale > precision {
                        errs.push(mk(
                            Some(field.into()),
                            &format!("Value cannot have more than {precision} decimal places."),
                            "INVALID",
                            vec![ID(l.channel_id.0.clone())],
                        ));
                    }
                }
            };
            check_prec(&l.price.0, "price", &mut price_errs);
            if let Some(c) = l.cost_price.as_ref() {
                check_prec(&c.0, "costPrice", &mut price_errs);
            }
            if let Some(c) = l.prior_price.as_ref() {
                check_prec(&c.0, "priorPrice", &mut price_errs);
            }
            let price: rust_decimal::Decimal = match l.price.0.parse() {
                Ok(p) => p,
                Err(_) => {
                    return Ok(gen::ProductVariantChannelListingUpdate {
                        variant: None,
                        errors: vec![lerr(Some("price".into()), "bad price".into())],
                    })
                }
            };
            let cost: Option<rust_decimal::Decimal> =
                l.cost_price.as_ref().and_then(|c| c.0.parse().ok());
            let prior: Option<rust_decimal::Decimal> =
                l.prior_price.as_ref().and_then(|c| c.0.parse().ok());
            parsed.push((ch, l.channel_id.0.clone(), price, cost, prior, l.preorder_threshold, l.is_available_for_purchase));
        }
        let mut errors: Vec<gen::ProductChannelListingError> = vec![];
        if !unassigned.is_empty() {
            errors.push(mk(Some("input".into()), "Product not available in channels.", "PRODUCT_NOT_ASSIGNED_TO_CHANNEL", unassigned));
        }
        errors.extend(price_errs);
        if !errors.is_empty() {
            return Ok(gen::ProductVariantChannelListingUpdate { variant: None, errors });
        }
        for (ch, _gid, price, cost, prior, preorder, avail) in parsed {
            if let Err(e) = saleor_rustify_db::catalog_writes::upsert_variant_listing_full(
                db, vid, ch, price, cost, prior, avail, preorder, true,
            )
            .await
            {
                return Ok(gen::ProductVariantChannelListingUpdate {
                    variant: None,
                    errors: vec![lerr(None, e.to_string())],
                });
            }
        }
        let variant = assemble_variants(db, vec![vid])
            .await?
            .into_iter()
            .next()
            .map(|(_, v)| v);
        Ok(gen::ProductVariantChannelListingUpdate {
            variant,
            errors: vec![],
        })
    }

    async fn product_variant_stocks_create(
        &self,
        ctx: &Context<'_>,
        stocks: Vec<gen::StockInput>,
        #[graphql(name = "variantId")] variant_id: ID,
    ) -> Result<gen::ProductVariantStocksCreate> {
        use sea_orm::{ConnectionTrait, TransactionTrait};

        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(vid) = saleor_rustify_db::catalog::parse_gid(&variant_id.0) else {
            return Ok(gen::ProductVariantStocksCreate {
                product_variant: None,
                errors: vec![gen::BulkStockError {
                    field: Some("variantId".into()),
                    message: Some(format!("Invalid ID: {}", variant_id.0)),
                    code: Some("GRAPHQL_ERROR".into()),
                    index: None,
                }],
            });
        };
        if !stocks.is_empty() {
            let mut parsed: Vec<(usize, uuid::Uuid, i32)> = Vec::with_capacity(stocks.len());
            let mut errors: Vec<gen::BulkStockError> = vec![];
            for (idx, s) in stocks.iter().enumerate() {
                let wid = match crate::common::split_gid(&s.warehouse.0) {
                    Some((ty, pk)) if ty == "Warehouse" => pk.parse::<uuid::Uuid>().ok(),
                    Some(_) => None,
                    None => s.warehouse.0.trim().parse::<uuid::Uuid>().ok(),
                };
                match wid {
                    Some(w) => parsed.push((idx, w, s.quantity)),
                    None => errors.push(gen::BulkStockError {
                        field: Some("warehouse".into()),
                        message: Some(format!("Invalid ID: {}", s.warehouse.0)),
                        code: Some("GRAPHQL_ERROR".into()),
                        index: Some(idx as i32),
                    }),
                }
            }
            if !errors.is_empty() {
                return Ok(gen::ProductVariantStocksCreate {
                    product_variant: None,
                    errors,
                });
            }
            let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
            let w_ph: String = (2..=parsed.len() + 1)
                .map(|i| format!("${i}"))
                .collect::<Vec<_>>()
                .join(", ");
            let mut w_params: Vec<sea_orm::Value> = Vec::with_capacity(parsed.len() + 1);
            w_params.push(vid.into());
            for (_, w, _) in &parsed {
                w_params.push((*w).into());
            }
            let existing: std::collections::HashSet<uuid::Uuid> = txn
                .query_all(sea_orm::Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    format!(
                        "SELECT warehouse_id FROM warehouse_stock \
                         WHERE product_variant_id = $1 AND warehouse_id IN ({w_ph})"
                    ),
                    w_params,
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .into_iter()
                .filter_map(|r| r.try_get::<uuid::Uuid>("", "warehouse_id").ok())
                .collect();
            let mut seen = std::collections::HashSet::with_capacity(parsed.len());
            for (idx, w, _) in &parsed {
                if !seen.insert(*w) {
                    errors.push(gen::BulkStockError {
                        field: Some("warehouse".into()),
                        message: Some("Duplicated warehouse id.".into()),
                        code: Some("UNIQUE".into()),
                        index: Some(*idx as i32),
                    });
                }
                if existing.contains(w) {
                    errors.push(gen::BulkStockError {
                        field: Some("warehouse".into()),
                        message: Some(
                            "Stock for this warehouse already exists for this product variant."
                                .into(),
                        ),
                        code: Some("UNIQUE".into()),
                        index: Some(*idx as i32),
                    });
                }
            }
            if !errors.is_empty() {
                return Ok(gen::ProductVariantStocksCreate {
                    product_variant: None,
                    errors,
                });
            }
            for (_, wid, qty) in parsed {
                txn.execute(sea_orm::Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "INSERT INTO warehouse_stock \
                     (product_variant_id, warehouse_id, quantity, quantity_allocated) \
                     VALUES ($1, $2, $3, 0)",
                    vec![vid.into(), wid.into(), qty.into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            }
            txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        }
        let product_variant = assemble_variants(db, vec![vid])
            .await?
            .into_iter()
            .next()
            .map(|(_, v)| v);
        Ok(gen::ProductVariantStocksCreate {
            product_variant,
            errors: vec![],
        })
    }

    async fn product_variant_stocks_update(
        &self,
        ctx: &Context<'_>,
        sku: Option<String>,
        stocks: Vec<gen::StockInput>,
        #[graphql(name = "variantId")] variant_id: Option<ID>,
    ) -> Result<gen::ProductVariantStocksUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let vid = match resolve_variant(db, variant_id, None, sku).await? {
            Some(v) => v,
            None => {
                return Ok(gen::ProductVariantStocksUpdate {
                    product_variant: None,
                    errors: vec![serr(Some("variantId".into()), "variant not found".into())],
                })
            }
        };
        let mut seen_wids = std::collections::HashSet::new();
        let mut parsed_stocks = Vec::with_capacity(stocks.len());
        for (idx, s) in stocks.iter().enumerate() {
            let Some(wid) = crate::common::parse_uuid_gid(&s.warehouse.0) else {
                return Ok(gen::ProductVariantStocksUpdate {
                    product_variant: None,
                    errors: vec![serr(Some("warehouse".into()), "bad warehouse id".into())],
                });
            };
            if !seen_wids.insert(wid) {
                return Ok(gen::ProductVariantStocksUpdate {
                    product_variant: None,
                    errors: vec![gen::BulkStockError {
                        field: Some("warehouse".into()),
                        message: Some("Duplicated warehouse id.".into()),
                        code: Some("UNIQUE".into()),
                        index: Some(idx as i32),
                    }],
                });
            }
            parsed_stocks.push((wid, s.quantity));
        }
        for (wid, qty) in parsed_stocks {
            if let Err(e) =
                saleor_rustify_db::catalog_writes::set_variant_stock(db, vid, wid, qty).await
            {
                return Ok(gen::ProductVariantStocksUpdate {
                    product_variant: None,
                    errors: vec![serr(None, e.to_string())],
                });
            }
        }
        let product_variant = assemble_variants(db, vec![vid])
            .await?
            .into_iter()
            .next()
            .map(|(_, v)| v);
        Ok(gen::ProductVariantStocksUpdate {
            product_variant,
            errors: vec![],
        })
    }

    async fn category_create(
        &self,
        ctx: &Context<'_>,
        input: gen::CategoryInput,
        parent: Option<ID>,
    ) -> Result<gen::CategoryCreate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let name = input.name.clone().unwrap_or_default();
        if name.trim().is_empty() {
            return Ok(gen::CategoryCreate {
                errors: vec![perr(Some("name".into()), "name is required".into())],
                category: None,
            });
        }
        let slug = match input.slug.clone().filter(|x| !x.trim().is_empty()) {
            Some(s) => s,
            None => {
                let base = crate::common::slugify(&name);
                let mut candidate = base.clone();
                let mut n = 2i32;
                while saleor_rustify_db::catalog_writes::common::slug_taken(
                    db,
                    "product_category",
                    &candidate,
                    None,
                )
                .await
                .unwrap_or(false)
                {
                    candidate = format!("{base}-{n}");
                    n += 1;
                }
                candidate
            }
        };
        let pid = parent
            .map(|p| saleor_rustify_db::catalog::parse_gid(&p.0))
            .unwrap_or(None);
        // Duplicate external reference check (Saleor parity).
        if let Some(er) = input.external_reference.as_deref() {
            let st = sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT 1 FROM product_category WHERE external_reference = $1 LIMIT 1",
                [er.to_string().into()],
            );
            if let Ok(Some(_)) = sea_orm::ConnectionTrait::query_one(db, st).await {
                return Ok(gen::CategoryCreate {
                    errors: vec![gen::ProductError {
                        field: Some("externalReference".into()),
                        message: Some("Category with this External reference already exists.".into()),
                        code: Some(gen::ProductErrorCode::UNIQUE),
                        attributes: None,
                        values: None,
                    }],
                    category: None,
                });
            }
        }
        // Advisory lock for category tree (Saleor parity).
        let _ = sea_orm::ConnectionTrait::execute(db, sea_orm::Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT pg_advisory_xact_lock(21218, 1)".to_string(),
        )).await;
        match saleor_rustify_db::catalog_writes::create_category(
            db,
            &name,
            &slug,
            input.description.as_ref().map(|d| d.0.as_str()),
            pid,
            input.external_reference.as_deref(),
            input.full_description.as_ref().map(|d| d.0.as_str()),
        )
        .await
        {
            Ok(id) => Ok(gen::CategoryCreate {
                errors: vec![],
                category: category_payload(db, id).await?,
            }),
            Err(e) => Ok(gen::CategoryCreate {
                errors: vec![perr(None, e.to_string())],
                category: None,
            }),
        }
    }

    async fn category_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        input: gen::CategoryInput,
    ) -> Result<gen::CategoryUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        if id.is_some() && external_reference.is_some() {
            return Ok(gen::CategoryUpdate {
                errors: vec![gen::ProductError {
                    field: Some("id".into()),
                    message: Some(
                        "Argument 'id' cannot be combined with 'external_reference'".into(),
                    ),
                    code: Some(gen::ProductErrorCode::GRAPHQLERROR),
                    attributes: None,
                    values: None,
                }],
                category: None,
            });
        }
        let cid = if let Some(i) = id {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(n) => n,
                None => return Ok(gen::CategoryUpdate {
                    errors: vec![gen::ProductError {
                        field: Some("id".into()),
                        message: Some(format!("Couldn't resolve to a node: {}", i.0)),
                        code: Some(gen::ProductErrorCode::NOTFOUND),
                        attributes: None,
                        values: None,
                    }],
                    category: None,
                }),
            }
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            match saleor_rustify_db::entities::product_category::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::product_category::Column::Id)
                .filter(saleor_rustify_db::entities::product_category::Column::ExternalReference.eq(ext))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                Some(n) => n,
                None => return Ok(gen::CategoryUpdate {
                    errors: vec![gen::ProductError {
                        field: Some("externalReference".into()),
                        message: Some(format!("Couldn't resolve to a node: {ext}")),
                        code: Some(gen::ProductErrorCode::NOTFOUND),
                        attributes: None,
                        values: None,
                    }],
                    category: None,
                }),
            }
        } else {
            return Ok(gen::CategoryUpdate {
                errors: vec![perr(Some("id".into()), "id or externalReference is required".into())],
                category: None,
            });
        };
        if let Some(ref name) = input.name {
            if name.trim().is_empty() {
                return Ok(gen::CategoryUpdate {
                    errors: vec![gen::ProductError {
                        field: Some("name".into()),
                        message: Some("This field cannot be blank.".into()),
                        code: Some(gen::ProductErrorCode::REQUIRED),
                        attributes: None,
                        values: None,
                    }],
                    category: None,
                });
            }
        }
        if let Some(ref slug) = input.slug {
            if slug.trim().is_empty() {
                return Ok(gen::CategoryUpdate {
                    errors: vec![gen::ProductError {
                        field: Some("slug".into()),
                        message: Some("Slug value cannot be blank.".into()),
                        code: Some(gen::ProductErrorCode::REQUIRED),
                        attributes: None,
                        values: None,
                    }],
                    category: None,
                });
            }
        }
        if let Some(ref ext) = input.external_reference {
            if !ext.is_empty() {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                let clash = saleor_rustify_db::entities::product_category::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_category::Column::Id)
                    .filter(saleor_rustify_db::entities::product_category::Column::ExternalReference.eq(ext))
                    .filter(saleor_rustify_db::entities::product_category::Column::Id.ne(cid))
                    .into_tuple::<i32>()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some();
                if clash {
                    return Ok(gen::CategoryUpdate {
                        errors: vec![gen::ProductError {
                            field: Some("externalReference".into()),
                            message: Some("Category with this External reference already exists.".into()),
                            code: Some(gen::ProductErrorCode::UNIQUE),
                            attributes: None,
                            values: None,
                        }],
                        category: None,
                    });
                }
            }
        }
        let patch = saleor_rustify_db::catalog_writes::CategoryPatch {
            name: input.name.clone().map(|n| n.trim().to_string()),
            slug: input.slug.clone().map(|s| s.trim().to_string()),
            description: input.description.clone().map(|d| d.0.clone()),
            seo_title: input.seo.clone().and_then(|s| s.title),
            seo_description: input.seo.clone().and_then(|s| s.description),
            external_reference: input.external_reference.clone(),
            full_description: input.full_description.clone().map(|d| d.0.clone()),
        };
        match saleor_rustify_db::catalog_writes::update_category(db, cid, &patch).await {
            Ok(()) => Ok(gen::CategoryUpdate {
                errors: vec![],
                category: category_payload(db, cid).await?,
            }),
            Err(e) => {
                let msg = e.to_string();
                let err = if msg.to_lowercase().contains("slug already exists") {
                    gen::ProductError {
                        field: Some("slug".into()),
                        message: Some("Category with this Slug already exists.".into()),
                        code: Some(gen::ProductErrorCode::UNIQUE),
                        attributes: None,
                        values: None,
                    }
                } else {
                    perr(None, msg)
                };
                Ok(gen::CategoryUpdate {
                    errors: vec![err],
                    category: None,
                })
            }
        }
    }

    async fn category_delete(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<gen::CategoryDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let cid = if let Some(i) = id {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(n) => n,
                None => return Ok(gen::CategoryDelete {
                    category: None,
                    errors: vec![perr(Some("id".into()), "bad category id".into())],
                }),
            }
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            match saleor_rustify_db::entities::product_category::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::product_category::Column::Id)
                .filter(saleor_rustify_db::entities::product_category::Column::ExternalReference.eq(ext))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                Some(n) => n,
                None => return Ok(gen::CategoryDelete {
                    category: None,
                    errors: vec![perr(Some("externalReference".into()), "category not found".into())],
                }),
            }
        } else {
            return Ok(gen::CategoryDelete {
                category: None,
                errors: vec![perr(Some("id".into()), "id or externalReference is required".into())],
            });
        };
        let category = category_payload(db, cid).await.ok().flatten();
        match saleor_rustify_db::catalog_writes::delete_category(db, cid).await {
            Ok(()) => Ok(gen::CategoryDelete { category, errors: vec![] }),
            Err(e) => Ok(gen::CategoryDelete {
                category: None,
                errors: vec![perr(None, e.to_string())],
            }),
        }
    }

    async fn collection_create(
        &self,
        ctx: &Context<'_>,
        input: gen::CollectionCreateInput,
    ) -> Result<gen::CollectionCreate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let name = input.name.clone().unwrap_or_default();
        if name.trim().is_empty() {
            return Ok(gen::CollectionCreate {
                errors: vec![cerr(Some("name".into()), "name is required".into())],
                collection: None,
            });
        }
        let slug = match input.slug.clone().filter(|x| !x.trim().is_empty()) {
            Some(s) => s,
            None => {
                let base = crate::common::slugify(&name);
                let mut candidate = base.clone();
                let mut n = 2i32;
                while saleor_rustify_db::catalog_writes::common::slug_taken(
                    db,
                    "product_collection",
                    &candidate,
                    None,
                )
                .await
                .unwrap_or(false)
                {
                    candidate = format!("{base}-{n}");
                    n += 1;
                }
                candidate
            }
        };
        // Duplicate external reference check (Saleor parity).
        if let Some(er) = input.external_reference.as_deref() {
            let st = sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT 1 FROM product_collection WHERE external_reference = $1 LIMIT 1",
                [er.to_string().into()],
            );
            if let Ok(Some(_)) = sea_orm::ConnectionTrait::query_one(db, st).await {
                return Ok(gen::CollectionCreate {
                    errors: vec![gen::CollectionError {
                        field: Some("externalReference".into()),
                        message: Some("Collection with this External reference already exists.".into()),
                        code: Some("UNIQUE".to_string()),
                    }],
                    collection: None,
                });
            }
        }
        let prods: Vec<i32> = input
            .products
            .as_ref()
            .map(|p| {
                p.iter()
                    .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                    .collect()
            })
            .unwrap_or_default();
        match saleor_rustify_db::catalog_writes::create_collection(
            db,
            &name,
            &slug,
            input.description.as_ref().map(|d| d.0.as_str()),
            input.is_published.unwrap_or(false),
            &prods,
            input.external_reference.as_deref(),
            input.full_description.as_ref().map(|d| d.0.as_str()),
        )
        .await
        {
            Ok(id) => Ok(gen::CollectionCreate {
                errors: vec![],
                collection: collection_payload(db, id).await?,
            }),
            Err(e) => Ok(gen::CollectionCreate {
                errors: vec![cerr(None, e.to_string())],
                collection: None,
            }),
        }
    }

    async fn collection_update(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        input: gen::CollectionInput,
    ) -> Result<gen::CollectionUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        // Resolve id (id or externalReference) - Saleor parity.
        let has_id = id.is_some();
        let cid = if let Some(i) = id {
            saleor_rustify_db::catalog::parse_gid(&i.0)
        } else if let Some(er) = external_reference.as_deref() {
            // lookup by external reference
            use sea_orm::Statement;
            let st = Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT id FROM product_collection WHERE external_reference = $1 LIMIT 1",
                [er.to_string().into()],
            );
            match sea_orm::ConnectionTrait::query_one(db, st).await {
                Ok(Some(r)) => r.try_get::<i32>("", "id").ok(),
                _ => None,
            }
        } else {
            None
        };
        let Some(cid) = cid else {
            // missing identifiers or not found
            if external_reference.as_deref().map(|s| s.trim().is_empty()).unwrap_or(true) && !has_id {
                return Ok(gen::CollectionUpdate {
                    errors: vec![cerr(None, "At least one of arguments is required: 'id', 'external_reference'.".into())],
                    collection: None,
                });
            }
            return Ok(gen::CollectionUpdate {
                errors: vec![cerr(Some("externalReference".into()), "Couldn't resolve to a node".into())],
                collection: None,
            });
        };
        // Validation for blank slug/name (Saleor parity).
        match &input.slug {
            async_graphql::MaybeUndefined::Null => {
                return Ok(gen::CollectionUpdate {
                    errors: vec![gen::CollectionError { field: Some("slug".into()), message: Some("Slug value cannot be blank.".into()), code: Some("REQUIRED".to_string()) }],
                    collection: None,
                });
            }
            async_graphql::MaybeUndefined::Value(v) if v.trim().is_empty() => {
                return Ok(gen::CollectionUpdate {
                    errors: vec![gen::CollectionError { field: Some("slug".into()), message: Some("Slug value cannot be blank.".into()), code: Some("REQUIRED".to_string()) }],
                    collection: None,
                });
            }
            _ => {}
        }
        match &input.name {
            async_graphql::MaybeUndefined::Null => {
                return Ok(gen::CollectionUpdate {
                    errors: vec![gen::CollectionError { field: Some("name".into()), message: Some("This field cannot be blank.".into()), code: Some("REQUIRED".to_string()) }],
                    collection: None,
                });
            }
            async_graphql::MaybeUndefined::Value(v) if v.trim().is_empty() => {
                return Ok(gen::CollectionUpdate {
                    errors: vec![gen::CollectionError { field: Some("name".into()), message: Some("This field cannot be blank.".into()), code: Some("REQUIRED".to_string()) }],
                    collection: None,
                });
            }
            _ => {}
        }
        // Duplicate external reference check (Saleor parity).
        if let async_graphql::MaybeUndefined::Value(er) = &input.external_reference {
            let st = sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "SELECT 1 FROM product_collection WHERE external_reference = $1 AND id <> $2 LIMIT 1",
                [er.to_string().into(), cid.into()],
            );
            if let Ok(Some(_)) = sea_orm::ConnectionTrait::query_one(db, st).await {
                return Ok(gen::CollectionUpdate {
                    errors: vec![gen::CollectionError {
                        field: Some("externalReference".into()),
                        message: Some("Collection with this External reference already exists.".into()),
                        code: Some("UNIQUE".to_string()),
                    }],
                    collection: None,
                });
            }
        }
        // Clear background image if explicitly null.
        if let async_graphql::MaybeUndefined::Null = &input.background_image {
            let _ = sea_orm::ConnectionTrait::execute(db, sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE product_collection SET background_image = NULL, background_image_alt = '' WHERE id = $1",
                [cid.into()],
            )).await;
        }
        let patch = saleor_rustify_db::catalog_writes::CollectionPatch {
            name: match &input.name {
                async_graphql::MaybeUndefined::Value(v) => Some(v.clone()),
                _ => None,
            },
            slug: match &input.slug {
                async_graphql::MaybeUndefined::Value(v) => Some(v.clone()),
                _ => None,
            },
            description: input.description.clone().map(|d| d.0.clone()),
            is_published: input.is_published,
            seo_title: input.seo.clone().and_then(|s| s.title),
            seo_description: input.seo.clone().and_then(|s| s.description),
            // CollectionInput carries no products (dashboard manages
            // membership via collectionAdd/RemoveProducts).
            products: None,
            external_reference: match &input.external_reference {
                async_graphql::MaybeUndefined::Undefined => None,
                async_graphql::MaybeUndefined::Null => Some(None),
                async_graphql::MaybeUndefined::Value(v) => Some(Some(v.clone())),
            },
            full_description: input.full_description.clone().map(|d| d.0.clone()),
        };
        match saleor_rustify_db::catalog_writes::update_collection(db, cid, &patch).await {
            Ok(()) => Ok(gen::CollectionUpdate {
                errors: vec![],
                collection: collection_payload(db, cid).await?,
            }),
            Err(e) => {
                let msg = e.to_string();
                let (field, code, message) = if msg.contains("slug already exists") {
                    (Some("slug".to_string()), Some("UNIQUE".to_string()), "Collection with this Slug already exists.".to_string())
                } else if msg.contains("external") {
                    (Some("externalReference".to_string()), Some("UNIQUE".to_string()), "Collection with this External reference already exists.".to_string())
                } else {
                    (None, None, msg.clone())
                };
                Ok(gen::CollectionUpdate {
                    errors: vec![gen::CollectionError {
                        field,
                        message: Some(message),
                        code,
                    }],
                    collection: None,
                })
            }
        }
    }

    async fn collection_delete(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
    ) -> Result<gen::CollectionDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let cid = if let Some(i) = id {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(n) => n,
                None => return Ok(gen::CollectionDelete {
                    collection: None,
                    errors: vec![cerr(Some("id".into()), "bad collection id".into())],
                }),
            }
        } else if let Some(ref ext) = external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            match saleor_rustify_db::entities::product_collection::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::product_collection::Column::Id)
                .filter(saleor_rustify_db::entities::product_collection::Column::ExternalReference.eq(ext))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                Some(n) => n,
                None => return Ok(gen::CollectionDelete {
                    collection: None,
                    errors: vec![cerr(Some("externalReference".into()), "collection not found".into())],
                }),
            }
        } else {
            return Ok(gen::CollectionDelete {
                collection: None,
                errors: vec![cerr(Some("id".into()), "id or externalReference is required".into())],
            });
        };
        let collection = collection_payload(db, cid).await.ok().flatten();
        match saleor_rustify_db::catalog_writes::delete_collection(db, cid).await {
            Ok(()) => Ok(gen::CollectionDelete { collection, errors: vec![] }),
            Err(e) => Ok(gen::CollectionDelete {
                collection: None,
                errors: vec![cerr(None, e.to_string())],
            }),
        }
    }

    async fn collection_add_products(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "collectionId")] collection_id: ID,
        products: Vec<ID>,
    ) -> Result<gen::CollectionAddProducts> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let (Some(cid), prods) = (
            saleor_rustify_db::catalog::parse_gid(&collection_id.0),
            products
                .iter()
                .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                .collect::<Vec<_>>(),
        ) else {
            return Ok(gen::CollectionAddProducts {
                collection: None,
                errors: vec![cerr(
                    Some("collectionId".into()),
                    "bad collection id".into(),
                )],
            });
        };
        match saleor_rustify_db::catalog_writes::collection_add_products(db, cid, &prods).await {
            Ok(()) => Ok(gen::CollectionAddProducts { collection: collection_payload(db, cid).await.ok().flatten(), errors: vec![] }),
            Err(e) => Ok(gen::CollectionAddProducts {
                collection: None,
                errors: vec![cerr(None, e.to_string())],
            }),
        }
    }

    async fn collection_remove_products(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "collectionId")] collection_id: ID,
        products: Vec<ID>,
    ) -> Result<gen::CollectionRemoveProducts> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let (Some(cid), prods) = (
            saleor_rustify_db::catalog::parse_gid(&collection_id.0),
            products
                .iter()
                .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                .collect::<Vec<_>>(),
        ) else {
            return Ok(gen::CollectionRemoveProducts {
                collection: None,
                errors: vec![cerr(
                    Some("collectionId".into()),
                    "bad collection id".into(),
                )],
            });
        };
        match saleor_rustify_db::catalog_writes::collection_remove_products(db, cid, &prods).await {
            Ok(()) => Ok(gen::CollectionRemoveProducts {
                collection: collection_payload(db, cid).await.ok().flatten(),
                errors: vec![],
            }),
            Err(e) => Ok(gen::CollectionRemoveProducts {
                collection: None,
                errors: vec![cerr(None, e.to_string())],
            }),
        }
    }

    async fn collection_reorder_products(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "collectionId")] collection_id: Option<ID>,
        #[graphql(name = "collectionExternalReference")] collection_external_reference: Option<String>,
        moves: Vec<gen::MoveProductInput>,
    ) -> Result<gen::CollectionReorderProducts> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        if collection_id.is_some() && collection_external_reference.is_some() {
            return Ok(gen::CollectionReorderProducts {
                collection: None,
                errors: vec![cerr(
                    None,
                    "Argument 'collectionId' cannot be combined with 'collectionExternalReference'".into(),
                )],
            });
        }
        let cid = if let Some(ref raw_id) = collection_id {
            match saleor_rustify_db::catalog::parse_gid(&raw_id.0) {
                Some(c) => c,
                None => {
                    return Ok(gen::CollectionReorderProducts {
                        collection: None,
                        errors: vec![cerr(
                            Some("collectionId".into()),
                            format!("Couldn't resolve to a collection: {}", raw_id.0),
                        )],
                    });
                }
            }
        } else if let Some(ref ext) = collection_external_reference {
            use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
            let found: Option<i32> = saleor_rustify_db::entities::product_collection::Entity::find()
                .select_only()
                .column(saleor_rustify_db::entities::product_collection::Column::Id)
                .filter(saleor_rustify_db::entities::product_collection::Column::ExternalReference.eq(ext.clone()))
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            match found {
                Some(c) => c,
                None => {
                    return Ok(gen::CollectionReorderProducts {
                        collection: None,
                        errors: vec![cerr(
                            Some("collectionExternalReference".into()),
                            format!("Couldn't resolve to a node: {ext}"),
                        )],
                    });
                }
            }
        } else {
            return Ok(gen::CollectionReorderProducts {
                collection: None,
                errors: vec![cerr(
                    None,
                    "At least one of arguments is required: 'collectionId', 'collectionExternalReference'.".into(),
                )],
            });
        };
        let col_exists: Option<i32> = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::product_collection::Entity::find_by_id(cid)
                .select_only()
                .column(saleor_rustify_db::entities::product_collection::Column::Id)
                .into_tuple()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        if col_exists.is_none() {
            return Ok(gen::CollectionReorderProducts {
                collection: None,
                errors: vec![cerr(
                    Some(if collection_external_reference.is_some() {
                        "collectionExternalReference".into()
                    } else {
                        "collectionId".into()
                    }),
                    format!(
                        "Couldn't resolve to a collection: {}",
                        collection_external_reference
                            .as_deref()
                            .or_else(|| collection_id.as_ref().map(|i| i.0.as_str()))
                            .unwrap_or("")
                    ),
                )],
            });
        }
        let mut mv: Vec<(i32, i32)> = Vec::with_capacity(moves.len());
        for m in &moves {
            let Some(pid) = saleor_rustify_db::catalog::parse_gid(&m.product_id.0) else {
                return Ok(gen::CollectionReorderProducts {
                    collection: None,
                    errors: vec![cerr(
                        Some("moves".into()),
                        format!("Couldn't resolve to a product: {}", m.product_id.0),
                    )],
                });
            };
            let in_col: Option<i32> = {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                saleor_rustify_db::entities::product_collectionproduct::Entity::find()
                    .select_only()
                    .column(saleor_rustify_db::entities::product_collectionproduct::Column::ProductId)
                    .filter(
                        saleor_rustify_db::entities::product_collectionproduct::Column::CollectionId
                            .eq(cid),
                    )
                    .filter(
                        saleor_rustify_db::entities::product_collectionproduct::Column::ProductId
                            .eq(pid),
                    )
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            };
            if in_col.is_none() {
                return Ok(gen::CollectionReorderProducts {
                    collection: None,
                    errors: vec![cerr(
                        Some("moves".into()),
                        format!("Couldn't resolve to a product: {}", m.product_id.0),
                    )],
                });
            }
            mv.push((pid, m.sort_order.unwrap_or(0)));
        }
        match saleor_rustify_db::attribute_writes::reorder_collection_products(db, cid, &mv).await {
            Ok(()) => Ok(gen::CollectionReorderProducts {
                collection: collection_payload(db, cid).await?,
                errors: vec![],
            }),
            Err(e) => Ok(gen::CollectionReorderProducts {
                collection: None,
                errors: vec![cerr(Some("moves".into()), e.to_string())],
            }),
        }
    }

    /// Dashboard product-type attributes tab: assign PRODUCT/VARIANT scoped
    /// attributes with Django's validations (type, variant-only, coherence).
    async fn product_attribute_assign(
        &self,
        ctx: &Context<'_>,
        operations: Vec<gen::ProductAttributeAssignInput>,
        #[graphql(name = "productTypeId")] product_type_id: ID,
    ) -> Result<gen::ProductAttributeAssign> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::ProductAttributeAssign {
            product_type: None,
            errors: vec![perr(Some("operations".into()), m)],
        };
        let Some(pt) = saleor_rustify_db::catalog::parse_gid(&product_type_id.0) else {
            return Ok(err("bad product type id".into()));
        };
        let mut ops = vec![];
        for o in &operations {
            let Some(aid) = saleor_rustify_db::catalog::parse_gid(&o.id.0) else {
                return Ok(err("bad attribute id".into()));
            };
            let kind = match format!("{:?}", o.r#type).as_str() {
                "PRODUCT" => saleor_rustify_db::attribute_writes::AssignKind::Product,
                _ => saleor_rustify_db::attribute_writes::AssignKind::Variant,
            };
            ops.push(saleor_rustify_db::attribute_writes::AssignOp {
                attr_id: aid,
                kind,
                variant_selection: o.variant_selection.unwrap_or(false),
            });
        }
        match saleor_rustify_db::attribute_writes::assign_attributes(db, pt, &ops).await {
            Ok(()) => Ok(gen::ProductAttributeAssign {
                product_type: None,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn product_attribute_unassign(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "attributeIds")] attribute_ids: Vec<ID>,
        #[graphql(name = "productTypeId")] product_type_id: ID,
    ) -> Result<gen::ProductAttributeUnassign> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::ProductAttributeUnassign {
            product_type: None,
            errors: vec![perr(Some("attributeIds".into()), m)],
        };
        let Some(pt) = saleor_rustify_db::catalog::parse_gid(&product_type_id.0) else {
            return Ok(err("bad product type id".into()));
        };
        let aids: Vec<i32> = attribute_ids
            .iter()
            .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .collect();
        match saleor_rustify_db::attribute_writes::unassign_attributes(db, pt, &aids).await {
            Ok(_) => Ok(gen::ProductAttributeUnassign {
                product_type: None,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn product_attribute_assignment_update(
        &self,
        ctx: &Context<'_>,
        operations: Vec<gen::ProductAttributeAssignmentUpdateInput>,
        #[graphql(name = "productTypeId")] product_type_id: ID,
    ) -> Result<gen::ProductAttributeAssignmentUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::ProductAttributeAssignmentUpdate {
            product_type: None,
            errors: vec![perr(Some("operations".into()), m)],
        };
        let Some(pt) = saleor_rustify_db::catalog::parse_gid(&product_type_id.0) else {
            return Ok(err("bad product type id".into()));
        };
        let mut ops = vec![];
        for o in &operations {
            let Some(aid) = saleor_rustify_db::catalog::parse_gid(&o.id.0) else {
                return Ok(err("bad attribute id".into()));
            };
            ops.push((aid, o.variant_selection));
        }
        match saleor_rustify_db::attribute_writes::update_attribute_assignment(db, pt, &ops).await {
            Ok(()) => Ok(gen::ProductAttributeAssignmentUpdate {
                product_type: None,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn attribute_create(
        &self,
        ctx: &Context<'_>,
        input: gen::AttributeCreateInput,
    ) -> Result<gen::AttributeCreate> {
        let needed_perm = match attr_kind(&input.r#type).as_str() {
            "page-type" => "manage_page_types_and_attributes",
            "customer-type" => "manage_customer_types_and_attributes",
            _ => "manage_product_types_and_attributes",
        };
        let _ = crate::account::require_perm(ctx, needed_perm).await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::AttributeCreate {
            attribute: None,
            errors: vec![aerr(None, m)],
        };
        let create = saleor_rustify_db::attribute_writes::AttributeCreate {
            name: input.name.clone(),
            slug: input.slug.clone(),
            input_type: input
                .input_type
                .as_ref()
                .map(attr_input_type)
                .unwrap_or_else(|| "dropdown".into()),
            attr_type: attr_kind(&input.r#type),
            entity_type: input.entity_type.as_ref().map(entity_type_name),
            unit: input.unit.as_ref().map(|u| format!("{u:?}").to_lowercase()),
            value_required: input.value_required.unwrap_or(false),
            is_variant_only: input.is_variant_only.unwrap_or(false),
            external_reference: input.external_reference.clone(),
            reference_types: input
                .reference_types
                .as_ref()
                .map(|v| {
                    v.iter()
                        .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                        .collect()
                })
                .unwrap_or_default(),
        };
        let aid = match saleor_rustify_db::attribute_writes::create_attribute(db, &create).await {
            Ok(a) => a,
            Err(e) => return Ok(err(e.to_string())),
        };
        for v in input.values.as_ref().map(|v| v.as_slice()).unwrap_or(&[]) {
            if let Err(e) = saleor_rustify_db::attribute_writes::create_attribute_value(
                db,
                aid,
                &value_create(v),
            )
            .await
            {
                return Ok(gen::AttributeCreate {
                    attribute: None,
                    errors: vec![aerr(Some("values".into()), e.to_string())],
                });
            }
        }
        Ok(gen::AttributeCreate {
            attribute: attr_payload(db, aid).await?,
            errors: vec![],
        })
    }

    async fn attribute_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
        input: gen::AttributeUpdateInput,
    ) -> Result<gen::AttributeUpdate> {
        let _ = crate::account::require_any_perm(
            ctx,
            &[
                "manage_product_types_and_attributes",
                "manage_page_types_and_attributes",
                "manage_customer_types_and_attributes",
            ],
        )
        .await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::AttributeUpdate {
            attribute: None,
            errors: vec![aerr(None, m)],
        };
        let Some(aid) = resolve_attribute(db, id, external_reference).await? else {
            return Ok(gen::AttributeUpdate {
                attribute: None,
                errors: vec![aerr(Some("id".into()), "attribute not found".into())],
            });
        };
        let patch = saleor_rustify_db::attribute_writes::AttributePatch {
            name: input.name.clone(),
            slug: input.slug.clone(),
            unit: input.unit.as_ref().map(|u| format!("{u:?}").to_lowercase()),
            value_required: input.value_required,
            is_variant_only: input.is_variant_only,
            visible_in_storefront: input.visible_in_storefront,
            filterable_in_storefront: input.filterable_in_storefront,
            filterable_in_dashboard: input.filterable_in_dashboard,
            storefront_search_position: input.storefront_search_position,
            available_in_grid: input.available_in_grid,
            external_reference: input.external_reference.clone(),
            entity_type: None,
            reference_types: input.reference_types.as_ref().map(|v| {
                v.iter()
                    .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                    .collect()
            }),
        };
        let mut adds = vec![];
        for v in input
            .add_values
            .as_ref()
            .map(|v| v.as_slice())
            .unwrap_or(&[])
        {
            let Some(n) = v.name.clone().filter(|n| !n.trim().is_empty()) else {
                return Ok(gen::AttributeUpdate {
                    attribute: None,
                    errors: vec![aerr(Some("addValues".into()), "value name is required".into())],
                });
            };
            adds.push(saleor_rustify_db::attribute_writes::ValueCreate {
                name: n,
                value: v.value.clone(),
                plain_text: v.plain_text.clone(),
                rich_text: v.rich_text.as_ref().map(json_of),
                file_url: v.file_url.clone(),
                content_type: v.content_type.clone(),
                external_reference: v.external_reference.clone(),
            });
        }
        let removes: Vec<i32> = input
            .remove_values
            .as_ref()
            .map(|v| v.as_slice())
            .unwrap_or(&[])
            .iter()
            .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .collect();
        match saleor_rustify_db::attribute_writes::update_attribute(
            db, aid, &patch, &adds, &removes,
        )
        .await
        {
            Ok(()) => Ok(gen::AttributeUpdate {
                attribute: attr_payload(db, aid).await?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn attribute_delete(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
    ) -> Result<gen::AttributeDelete> {
        let _ = crate::account::require_any_perm(
            ctx,
            &[
                "manage_product_types_and_attributes",
                "manage_page_types_and_attributes",
                "manage_customer_types_and_attributes",
            ],
        )
        .await?;
        if id.is_some() && external_reference.is_some() {
            return Ok(gen::AttributeDelete {
                attribute: None,
                errors: vec![gen::AttributeError {
                    field: Some("id".into()),
                    message: Some(
                        "Argument 'id' cannot be combined with 'external_reference'".into(),
                    ),
                    code: Some("GRAPHQL_ERROR".into()),
                }],
            });
        }
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(aid) = resolve_attribute(db, id.clone(), external_reference.clone()).await? else {
            let (field, msg) = if let Some(ext) = external_reference {
                (
                    Some("externalReference".into()),
                    format!("Couldn't resolve to a node: {ext}"),
                )
            } else {
                (
                    Some("id".into()),
                    format!(
                        "Couldn't resolve to a node: {}",
                        id.map(|i| i.0).unwrap_or_default()
                    ),
                )
            };
            return Ok(gen::AttributeDelete {
                attribute: None,
                errors: vec![gen::AttributeError {
                    field,
                    message: Some(msg),
                    code: Some("NOT_FOUND".into()),
                }],
            });
        };
        let attr_type: Option<String> = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(aid)
                .select_only()
                .column(saleor_rustify_db::entities::attribute_attribute::Column::Type)
                .into_tuple()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        if let Some(ref ty) = attr_type {
            match ty.as_str() {
                "page-type" => {
                    crate::account::require_any_perm(
                        ctx,
                        &[
                            "manage_page_types_and_attributes",
                            "manage_product_types_and_attributes",
                        ],
                    )
                    .await?;
                }
                "customer-type" => {
                    crate::account::require_perm(ctx, "manage_customer_types_and_attributes")
                        .await?;
                }
                _ => {
                    crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
                }
            }
        }
        let attribute = assemble_attribute(db, aid).await.ok().flatten();
        match saleor_rustify_db::attribute_writes::delete_attribute(db, aid).await {
            Ok(()) => Ok(gen::AttributeDelete { attribute, errors: vec![] }),
            Err(e) => Ok(gen::AttributeDelete {
                attribute: None,
                errors: vec![aerr(None, e.to_string())],
            }),
        }
    }

    async fn attribute_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::AttributeBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let aids: Vec<i32> = ids
            .iter()
            .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .collect();
        match saleor_rustify_db::attribute_writes::bulk_delete_attributes(db, &aids).await {
            Ok(n) => Ok(gen::AttributeBulkDelete { count: Some(n as i32), errors: vec![] }),
            Err(e) => Ok(gen::AttributeBulkDelete {
                count: Some(0),
                errors: vec![aerr(None, e.to_string())],
            }),
        }
    }

    async fn attribute_value_create(
        &self,
        ctx: &Context<'_>,
        attribute: ID,
        input: gen::AttributeValueCreateInput,
    ) -> Result<gen::AttributeValueCreate> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::AttributeValueCreate {
            attribute: None,
            attribute_value: None,
            errors: vec![aerr(None, m)],
        };
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&attribute.0) else {
            return Ok(err("bad attribute id".into()));
        };
        match saleor_rustify_db::attribute_writes::create_attribute_value(
            db,
            aid,
            &value_create(&input),
        )
        .await
        {
            Ok(vid) => Ok(gen::AttributeValueCreate {
                attribute: attr_payload(db, aid).await?,
                attribute_value: attr_value_payload(db, vid).await?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn attribute_value_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
        input: gen::AttributeValueUpdateInput,
    ) -> Result<gen::AttributeValueUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |m: String| gen::AttributeValueUpdate {
            attribute: None,
            attribute_value: None,
            errors: vec![aerr(None, m)],
        };
        let Some(vid) = resolve_value(db, id, external_reference).await? else {
            return Ok(gen::AttributeValueUpdate {
                attribute: None,
                attribute_value: None,
                errors: vec![aerr(Some("id".into()), "attribute value not found".into())],
            });
        };
        // The parent attribute id for the payload: resolve via value row.
        use sea_orm::{EntityTrait, QuerySelect};
        let aid: Option<i32> =
            saleor_rustify_db::entities::attribute_attributevalue::Entity::find_by_id(vid)
                .select_only()
                .column(saleor_rustify_db::entities::attribute_attributevalue::Column::AttributeId)
                .into_tuple::<i32>()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?;
        let patch = saleor_rustify_db::attribute_writes::ValuePatch {
            name: input.name.clone(),
            value: input.value.clone(),
            plain_text: input.plain_text.clone(),
            rich_text: input.rich_text.as_ref().map(json_of),
            file_url: input.file_url.clone(),
            content_type: input.content_type.clone(),
            external_reference: input.external_reference.clone(),
        };
        match saleor_rustify_db::attribute_writes::update_attribute_value(db, vid, &patch).await {
            Ok(()) => Ok(gen::AttributeValueUpdate {
                attribute: match aid {
                    Some(a) => attr_payload(db, a).await?,
                    None => None,
                },
                attribute_value: attr_value_payload(db, vid).await?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn attribute_value_delete(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
    ) -> Result<gen::AttributeValueDelete> {
        let _ = crate::account::require_any_perm(
            ctx,
            &[
                "manage_product_types_and_attributes",
                "manage_page_types_and_attributes",
                "manage_customer_types_and_attributes",
            ],
        )
        .await?;
        if id.is_some() && external_reference.is_some() {
            return Ok(gen::AttributeValueDelete {
                attribute: None,
                attribute_value: None,
                errors: vec![gen::AttributeError {
                    field: Some("id".into()),
                    message: Some(
                        "Argument 'id' cannot be combined with 'external_reference'".into(),
                    ),
                    code: Some("GRAPHQL_ERROR".into()),
                }],
            });
        }
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(vid) = resolve_value(db, id.clone(), external_reference.clone()).await? else {
            let (field, msg) = if let Some(ext) = external_reference {
                (
                    Some("externalReference".into()),
                    format!("Couldn't resolve to a node: {ext}"),
                )
            } else {
                (
                    Some("id".into()),
                    format!(
                        "Couldn't resolve to a node: {}",
                        id.map(|i| i.0).unwrap_or_default()
                    ),
                )
            };
            return Ok(gen::AttributeValueDelete {
                attribute: None,
                attribute_value: None,
                errors: vec![gen::AttributeError {
                    field,
                    message: Some(msg),
                    code: Some("NOT_FOUND".into()),
                }],
            });
        };
        let row = {
            use sea_orm::EntityTrait;
            saleor_rustify_db::entities::attribute_attributevalue::Entity::find_by_id(vid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        let Some(r) = row else {
            return Ok(gen::AttributeValueDelete {
                attribute: None,
                attribute_value: None,
                errors: vec![gen::AttributeError {
                    field: Some("id".into()),
                    message: Some(format!(
                        "Couldn't resolve to a node: {}",
                        id.map(|i| i.0).unwrap_or_default()
                    )),
                    code: Some("NOT_FOUND".into()),
                }],
            });
        };
        // Enforce per-type attribute permission (exact Saleor AttributeValueDelete rules).
        let attr_type: Option<String> = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(r.attribute_id)
                .select_only()
                .column(saleor_rustify_db::entities::attribute_attribute::Column::Type)
                .into_tuple()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        match attr_type.as_deref() {
            Some("page-type") => {
                crate::account::require_any_perm(
                    ctx,
                    &[
                        "manage_page_types_and_attributes",
                        "manage_product_types_and_attributes",
                    ],
                )
                .await?;
            }
            Some("customer-type") => {
                crate::account::require_perm(ctx, "manage_customer_types_and_attributes").await?;
            }
            _ => {
                crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
            }
        }
        let attr = assemble_attribute(db, r.attribute_id).await.ok().flatten();
        let mut v = metadata::lit_attribute_value(
            crate::common::gid("AttributeValue", r.id),
            vec![],
            vec![],
        );
        v.name = Some(r.name);
        v.slug = Some(r.slug);
        v.value = Some(r.value);
        match saleor_rustify_db::attribute_writes::delete_attribute_value(db, vid).await {
            Ok(()) => Ok(gen::AttributeValueDelete {
                attribute: attr,
                attribute_value: Some(v),
                errors: vec![],
            }),
            Err(e) => Ok(gen::AttributeValueDelete {
                attribute: None,
                attribute_value: None,
                errors: vec![aerr(None, e.to_string())],
            }),
        }
    }

    async fn attribute_value_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Vec<ID>,
    ) -> Result<gen::AttributeValueBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let vids: Vec<i32> = ids
            .iter()
            .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .collect();
        match saleor_rustify_db::attribute_writes::bulk_delete_attribute_values(db, &vids).await {
            Ok(n) => Ok(gen::AttributeValueBulkDelete {
                count: Some(n as i32),
                errors: vec![],
            }),
            Err(e) => Ok(gen::AttributeValueBulkDelete {
                count: None,
                errors: vec![aerr(None, e.to_string())],
            }),
        }
    }

    async fn attribute_reorder_values(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "attributeId")] attribute_id: ID,
        moves: Vec<gen::ReorderInput>,
    ) -> Result<gen::AttributeReorderValues> {
        let _ = crate::account::require_any_perm(
            ctx,
            &[
                "manage_product_types_and_attributes",
                "manage_page_types_and_attributes",
                "manage_customer_types_and_attributes",
            ],
        )
        .await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let err = |field: Option<String>, m: String| gen::AttributeReorderValues {
            attribute: None,
            errors: vec![aerr(field, m)],
        };
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&attribute_id.0) else {
            return Ok(err(
                Some("attributeId".into()),
                format!("Couldn't resolve to an attribute: {}", attribute_id.0),
            ));
        };
        let attr_type: Option<String> = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(aid)
                .select_only()
                .column(saleor_rustify_db::entities::attribute_attribute::Column::Type)
                .into_tuple()
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        };
        let Some(ref ty) = attr_type else {
            return Ok(err(
                Some("attributeId".into()),
                format!("Couldn't resolve to an attribute: {}", attribute_id.0),
            ));
        };
        match ty.as_str() {
            "page-type" => {
                crate::account::require_any_perm(
                    ctx,
                    &[
                        "manage_page_types_and_attributes",
                        "manage_product_types_and_attributes",
                    ],
                )
                .await?;
            }
            "customer-type" => {
                crate::account::require_perm(ctx, "manage_customer_types_and_attributes").await?;
            }
            _ => {
                crate::account::require_perm(ctx, "manage_product_types_and_attributes").await?;
            }
        }
        let mut mv: Vec<(i32, i32)> = Vec::with_capacity(moves.len());
        for m in &moves {
            let Some(vid) = saleor_rustify_db::catalog::parse_gid(&m.id.0) else {
                return Ok(err(
                    Some("moves".into()),
                    format!("Couldn't resolve to an attribute value: {}", m.id.0),
                ));
            };
            let belongs: Option<i32> = {
                use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                saleor_rustify_db::entities::attribute_attributevalue::Entity::find_by_id(vid)
                    .select_only()
                    .column(saleor_rustify_db::entities::attribute_attributevalue::Column::Id)
                    .filter(
                        saleor_rustify_db::entities::attribute_attributevalue::Column::AttributeId
                            .eq(aid),
                    )
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            };
            if belongs.is_none() {
                return Ok(err(
                    Some("moves".into()),
                    format!("Couldn't resolve to an attribute value: {}", m.id.0),
                ));
            }
            mv.push((vid, m.sort_order.unwrap_or(0)));
        }
        match saleor_rustify_db::attribute_writes::reorder_attribute_values(db, aid, &mv).await {
            Ok(()) => Ok(gen::AttributeReorderValues {
                attribute: attr_payload(db, aid).await?,
                errors: vec![],
            }),
            Err(e) => Ok(err(Some("moves".into()), e.to_string())),
        }
    }

    /// Dashboard product save: bulk variant updates with nested stocks +
    /// channel listings. Honors `errorPolicy` (default `REJECT_EVERYTHING`).
    async fn product_variant_bulk_update(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "errorPolicy")] error_policy: Option<gen::ErrorPolicyEnum>,
        product: ID,
        variants: Vec<gen::ProductVariantBulkUpdateInput>,
    ) -> Result<gen::ProductVariantBulkUpdate> {
        let policy = error_policy.unwrap_or(gen::ErrorPolicyEnum::REJECTEVERYTHING);
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(pid) = saleor_rustify_db::catalog::parse_gid(&product.0) else {
            return Ok(gen::ProductVariantBulkUpdate {
                results: vec![],
                errors: vec![gen::ProductVariantBulkError {
                    field: Some("product".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", product.0)),
                    code: Some("NOT_FOUND".into()),
                    path: Some("product".into()),
                    attributes: vec![],
                    values: vec![],
                    warehouses: vec![],
                    channels: vec![],
                }],
            });
        };
        let berr = |field: Option<String>, m: String, code: Option<String>, warehouses: Vec<ID>, channels: Vec<ID>| {
            let f = field.or_else(|| crate::common::infer_error_field(&m));
            let c = code.unwrap_or_else(|| crate::common::infer_error_code(&m).to_string());
            gen::ProductVariantBulkError {
                path: f.clone(),
                field: f,
                message: Some(m),
                code: Some(c),
                attributes: vec![],
                values: vec![],
                warehouses,
                channels,
            }
        };
        // Pre-validate every row before mutating so REJECT_EVERYTHING /
        // REJECT_FAILED_ROWS never leave partial writes committed.
        let mut resolved_ids: Vec<Option<i32>> = Vec::with_capacity(variants.len());
        let mut pre_errors: Vec<Vec<gen::ProductVariantBulkError>> = vec![vec![]; variants.len()];
        let mut seen_skus: std::collections::HashSet<String> = std::collections::HashSet::new();
        let mut seen_exts: std::collections::HashSet<String> = std::collections::HashSet::new();
        for (idx, v) in variants.iter().enumerate() {
            let vid = match resolve_variant(db, Some(v.id.clone()), None, None).await? {
                Some(id) => id,
                None => {
                    resolved_ids.push(None);
                    pre_errors[idx].push(berr(
                        Some("id".into()),
                        format!("Couldn't resolve to a node: {}", v.id.0),
                        Some("NOT_FOUND".into()),
                        vec![],
                        vec![],
                    ));
                    continue;
                }
            };
            let owner_pid: Option<i32> = {
                use sea_orm::{EntityTrait, QuerySelect};
                saleor_rustify_db::entities::product_productvariant::Entity::find_by_id(vid)
                    .select_only()
                    .column(saleor_rustify_db::entities::product_productvariant::Column::ProductId)
                    .into_tuple()
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
            };
            if owner_pid != Some(pid) {
                resolved_ids.push(None);
                pre_errors[idx].push(berr(
                    Some("id".into()),
                    format!("Variant {} does not belong to product {}", v.id.0, product.0),
                    Some("NOT_FOUND".into()),
                    vec![],
                    vec![],
                ));
                continue;
            }
            resolved_ids.push(Some(vid));
            if v.quantity_limit_per_customer.is_some_and(|l| l <= 0) {
                pre_errors[idx].push(berr(
                    Some("quantityLimitPerCustomer".into()),
                    "quantity limit must be positive".into(),
                    Some("INVALID".into()),
                    vec![],
                    vec![],
                ));
            }
            if let Some(ref sku) = v.sku {
                if !sku.is_empty() {
                    if !seen_skus.insert(sku.clone()) {
                        pre_errors[idx].push(berr(
                            Some("sku".into()),
                            "Variant with this SKU already exists.".into(),
                            Some("UNIQUE".into()),
                            vec![],
                            vec![],
                        ));
                    } else {
                        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                        let clash = saleor_rustify_db::entities::product_productvariant::Entity::find()
                            .select_only()
                            .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                            .filter(saleor_rustify_db::entities::product_productvariant::Column::Sku.eq(sku))
                            .filter(saleor_rustify_db::entities::product_productvariant::Column::Id.ne(vid))
                            .into_tuple::<i32>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .is_some();
                        if clash {
                            pre_errors[idx].push(berr(
                                Some("sku".into()),
                                "Variant with this SKU already exists.".into(),
                                Some("UNIQUE".into()),
                                vec![],
                                vec![],
                            ));
                        }
                    }
                }
            }
            if let Some(ref ext) = v.external_reference {
                if !ext.is_empty() {
                    if !seen_exts.insert(ext.clone()) {
                        pre_errors[idx].push(berr(
                            Some("externalReference".into()),
                            "Product variant with this External reference already exists.".into(),
                            Some("UNIQUE".into()),
                            vec![],
                            vec![],
                        ));
                    } else {
                        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                        let clash = saleor_rustify_db::entities::product_productvariant::Entity::find()
                            .select_only()
                            .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                            .filter(saleor_rustify_db::entities::product_productvariant::Column::ExternalReference.eq(ext))
                            .filter(saleor_rustify_db::entities::product_productvariant::Column::Id.ne(vid))
                            .into_tuple::<i32>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .is_some();
                        if clash {
                            pre_errors[idx].push(berr(
                                Some("externalReference".into()),
                                "Product variant with this External reference already exists.".into(),
                                Some("UNIQUE".into()),
                                vec![],
                                vec![],
                            ));
                        }
                    }
                }
            }
            if let Some(ref s) = v.stocks {
                let mut seen_wh: std::collections::HashSet<String> = std::collections::HashSet::new();
                for c in s.create.as_deref().unwrap_or_default() {
                    if !seen_wh.insert(c.warehouse.0.clone()) {
                        pre_errors[idx].push(berr(
                            Some("warehouses".into()),
                            "Duplicated warehouse ID.".into(),
                            Some("DUPLICATED_INPUT_ITEM".into()),
                            vec![c.warehouse.clone()],
                            vec![],
                        ));
                    } else if crate::common::parse_uuid_gid(&c.warehouse.0).is_none() {
                        pre_errors[idx].push(berr(
                            Some("warehouses".into()),
                            format!("Invalid warehouse id: {}", c.warehouse.0),
                            Some("NOT_FOUND".into()),
                            vec![c.warehouse.clone()],
                            vec![],
                        ));
                    } else if c.quantity < 0 {
                        pre_errors[idx].push(berr(
                            Some("stocks".into()),
                            "stock quantity cannot be negative".into(),
                            Some("INVALID".into()),
                            vec![c.warehouse.clone()],
                            vec![],
                        ));
                    }
                }
                for u in s.update.as_deref().unwrap_or_default() {
                    if u.quantity < 0 {
                        pre_errors[idx].push(berr(
                            Some("stocks".into()),
                            "stock quantity cannot be negative".into(),
                            Some("INVALID".into()),
                            vec![],
                            vec![],
                        ));
                    }
                }
            }
            if let Some(ref l) = v.channel_listings {
                let mut seen_ch: std::collections::HashSet<String> = std::collections::HashSet::new();
                for c in l.create.as_deref().unwrap_or_default() {
                    if !seen_ch.insert(c.channel_id.0.clone()) {
                        pre_errors[idx].push(berr(
                            Some("channelListings".into()),
                            "Duplicated channel ID.".into(),
                            Some("DUPLICATED_INPUT_ITEM".into()),
                            vec![],
                            vec![c.channel_id.clone()],
                        ));
                        continue;
                    }
                    let Some(ch_id) = saleor_rustify_db::catalog::parse_gid(&c.channel_id.0) else {
                        pre_errors[idx].push(berr(
                            Some("channelId".into()),
                            format!("Invalid channel id: {}", c.channel_id.0),
                            Some("NOT_FOUND".into()),
                            vec![],
                            vec![c.channel_id.clone()],
                        ));
                        continue;
                    };
                    let ch_row = {
                        use sea_orm::{ConnectionTrait, Statement};
                        db.query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT c.currency_code, \
                                    EXISTS(SELECT 1 FROM product_productchannellisting pcl \
                                           WHERE pcl.product_id = $1 AND pcl.channel_id = c.id) AS assigned \
                             FROM channel_channel c WHERE c.id = $2",
                            [pid.into(), ch_id.into()],
                        ))
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                    };
                    let Some(r) = ch_row else {
                        pre_errors[idx].push(berr(
                            Some("channelId".into()),
                            format!("Couldn't resolve to a node: {}", c.channel_id.0),
                            Some("NOT_FOUND".into()),
                            vec![],
                            vec![c.channel_id.clone()],
                        ));
                        continue;
                    };
                    let assigned = r.try_get::<bool>("", "assigned").unwrap_or(false);
                    if !assigned {
                        pre_errors[idx].push(berr(
                            Some("channelListings".into()),
                            "Product is not assigned to the channel.".into(),
                            Some("PRODUCT_NOT_ASSIGNED_TO_CHANNEL".into()),
                            vec![],
                            vec![c.channel_id.clone()],
                        ));
                        continue;
                    }
                    let currency = r
                        .try_get::<String>("", "currency_code")
                        .unwrap_or_else(|_| "USD".into());
                    if c.price
                        .0
                        .parse::<rust_decimal::Decimal>()
                        .map(|p| p < rust_decimal::Decimal::ZERO)
                        .unwrap_or(true)
                    {
                        pre_errors[idx].push(berr(
                            Some("price".into()),
                            format!("Invalid price: {}", c.price.0),
                            Some("INVALID".into()),
                            vec![],
                            vec![c.channel_id.clone()],
                        ));
                    } else if decimal_exceeds_currency(&c.price.0, &currency) {
                        pre_errors[idx].push(berr(
                            Some("price".into()),
                            format!(
                                "Value cannot have more than {} decimal places.",
                                currency_max_decimals(&currency)
                            ),
                            Some("INVALID".into()),
                            vec![],
                            vec![c.channel_id.clone()],
                        ));
                    }
                }
                for u in l.update.as_deref().unwrap_or_default() {
                    if let Some(ref pstr) = u.price {
                        if pstr
                            .0
                            .parse::<rust_decimal::Decimal>()
                            .map(|p| p < rust_decimal::Decimal::ZERO)
                            .unwrap_or(true)
                        {
                            pre_errors[idx].push(berr(
                                Some("price".into()),
                                format!("Invalid price: {}", pstr.0),
                                Some("INVALID".into()),
                                vec![],
                                vec![],
                            ));
                        }
                    }
                }
            }
        }
        if matches!(policy, gen::ErrorPolicyEnum::REJECTEVERYTHING)
            && pre_errors.iter().any(|e| !e.is_empty())
        {
            let results = pre_errors
                .into_iter()
                .map(|errors| gen::ProductVariantBulkResult {
                    product_variant: None,
                    errors,
                })
                .collect();
            return Ok(gen::ProductVariantBulkUpdate {
                results,
                errors: vec![],
            });
        }
        let mut results = vec![];
        for (idx, v) in variants.iter().enumerate() {
            let mut errs = std::mem::take(&mut pre_errors[idx]);
            let Some(vid) = resolved_ids[idx] else {
                results.push(gen::ProductVariantBulkResult {
                    product_variant: None,
                    errors: errs,
                });
                continue;
            };
            if matches!(policy, gen::ErrorPolicyEnum::REJECTFAILEDROWS) && !errs.is_empty() {
                results.push(gen::ProductVariantBulkResult {
                    product_variant: None,
                    errors: errs,
                });
                continue;
            }
            let (cur_md, cur_pmd) = read_meta(db, "product_productvariant", vid).await;
            let patch = saleor_rustify_db::catalog_writes::VariantPatch {
                sku: v.sku.clone().map(Some),
                name: v.name.clone(),
                track_inventory: v.track_inventory,
                quantity_limit_per_customer: v.quantity_limit_per_customer.map(Some),
                external_reference: v.external_reference.clone().map(Some),
                metadata: merged(cur_md, v.metadata.clone()),
                private_metadata: merged(cur_pmd, v.private_metadata.clone()),
                preorder_global_threshold: None,
                preorder_end_date: None,
                is_preorder: None,
            };
            if let Err(e) = saleor_rustify_db::catalog_writes::update_variant(db, vid, &patch).await
            {
                errs.push(berr(None, e.to_string(), None, vec![], vec![]));
            }
            for e in apply_variant_sub(db, vid, v.stocks.clone(), v.channel_listings.clone()).await
            {
                errs.push(berr(Some(e.field), e.message, Some(e.code), e.warehouses, e.channels));
            }
            let pv = if errs.is_empty() {
                let b = load_variant_batches(db, &[vid]).await?;
                let (sku, name, _, _, _) =
                    b.vbase
                        .get(&vid)
                        .cloned()
                        .unwrap_or((None, String::new(), true, None, None));
                Some(build_variant(&b, vid, name, sku.unwrap_or_default(), 0))
            } else {
                None
            };
            results.push(gen::ProductVariantBulkResult {
                product_variant: pv,
                errors: errs,
            });
        }
        Ok(gen::ProductVariantBulkUpdate {
            results,
            errors: vec![],
        })
    }

    async fn product_variant_bulk_create(
        &self,
        ctx: &Context<'_>,
        #[graphql(name = "errorPolicy")] error_policy: Option<gen::ErrorPolicyEnum>,
        product: ID,
        variants: Vec<gen::ProductVariantBulkCreateInput>,
    ) -> Result<gen::ProductVariantBulkCreate> {
        let policy = error_policy.unwrap_or(gen::ErrorPolicyEnum::REJECTEVERYTHING);
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(pid) = saleor_rustify_db::catalog::parse_gid(&product.0) else {
            return Ok(gen::ProductVariantBulkCreate {
                product_variants: vec![],
                results: vec![],
                errors: vec![gen::BulkProductError {
                    field: Some("product".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", product.0)),
                    code: Some("NOT_FOUND".into()),
                    index: None,
                    channels: vec![],
                }],
            });
        };
        let berr = |field: Option<String>, m: String, code: Option<String>, warehouses: Vec<ID>, channels: Vec<ID>| {
            let f = field.or_else(|| crate::common::infer_error_field(&m));
            let c = code.unwrap_or_else(|| crate::common::infer_error_code(&m).to_string());
            gen::ProductVariantBulkError {
                path: f.clone(),
                field: f,
                message: Some(m),
                code: Some(c),
                attributes: vec![],
                values: vec![],
                warehouses,
                channels,
            }
        };
        // Pre-validate every row before inserting any variant so REJECT_EVERYTHING
        // / REJECT_FAILED_ROWS never leave partial rows in the database.
        let mut pre_errors: Vec<Vec<gen::ProductVariantBulkError>> = vec![vec![]; variants.len()];
        let mut seen_skus: std::collections::HashSet<String> = std::collections::HashSet::new();
        let mut seen_exts: std::collections::HashSet<String> = std::collections::HashSet::new();
        for (idx, v) in variants.iter().enumerate() {
            if v.quantity_limit_per_customer.is_some_and(|l| l <= 0) {
                pre_errors[idx].push(berr(
                    Some("quantityLimitPerCustomer".into()),
                    "quantity limit must be positive".into(),
                    Some("INVALID".into()),
                    vec![],
                    vec![],
                ));
            }
            if let Some(ref sku) = v.sku {
                if !sku.is_empty() {
                    if !seen_skus.insert(sku.clone()) {
                        pre_errors[idx].push(berr(
                            Some("sku".into()),
                            "Variant with this SKU already exists.".into(),
                            Some("UNIQUE".into()),
                            vec![],
                            vec![],
                        ));
                    } else if variant_id_by_sku(db, sku).await?.is_some() {
                        pre_errors[idx].push(berr(
                            Some("sku".into()),
                            "Variant with this SKU already exists.".into(),
                            Some("UNIQUE".into()),
                            vec![],
                            vec![],
                        ));
                    }
                }
            }
            if let Some(ref ext) = v.external_reference {
                if !ext.is_empty() {
                    if !seen_exts.insert(ext.clone()) {
                        pre_errors[idx].push(berr(
                            Some("externalReference".into()),
                            "Product variant with this External reference already exists.".into(),
                            Some("UNIQUE".into()),
                            vec![],
                            vec![],
                        ));
                    } else {
                        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                        let clash = saleor_rustify_db::entities::product_productvariant::Entity::find()
                            .select_only()
                            .column(saleor_rustify_db::entities::product_productvariant::Column::Id)
                            .filter(saleor_rustify_db::entities::product_productvariant::Column::ExternalReference.eq(ext))
                            .into_tuple::<i32>()
                            .one(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .is_some();
                        if clash {
                            pre_errors[idx].push(berr(
                                Some("externalReference".into()),
                                "Product variant with this External reference already exists.".into(),
                                Some("UNIQUE".into()),
                                vec![],
                                vec![],
                            ));
                        }
                    }
                }
            }
            if let Some(ref stocks) = v.stocks {
                let mut seen_wh: std::collections::HashSet<String> =
                    std::collections::HashSet::with_capacity(stocks.len());
                for s in stocks {
                    if !seen_wh.insert(s.warehouse.0.clone()) {
                        pre_errors[idx].push(berr(
                            Some("warehouses".into()),
                            "Duplicated warehouse ID.".into(),
                            Some("DUPLICATED_INPUT_ITEM".into()),
                            vec![s.warehouse.clone()],
                            vec![],
                        ));
                    } else if crate::common::parse_uuid_gid(&s.warehouse.0).is_none() {
                        pre_errors[idx].push(berr(
                            Some("warehouses".into()),
                            format!("Invalid warehouse id: {}", s.warehouse.0),
                            Some("NOT_FOUND".into()),
                            vec![s.warehouse.clone()],
                            vec![],
                        ));
                    } else if s.quantity < 0 {
                        pre_errors[idx].push(berr(
                            Some("stocks".into()),
                            "stock quantity cannot be negative".into(),
                            Some("INVALID".into()),
                            vec![s.warehouse.clone()],
                            vec![],
                        ));
                    }
                }
            }
            if let Some(ref listings) = v.channel_listings {
                let mut seen_ch: std::collections::HashSet<String> =
                    std::collections::HashSet::with_capacity(listings.len());
                for l in listings {
                    if !seen_ch.insert(l.channel_id.0.clone()) {
                        pre_errors[idx].push(berr(
                            Some("channelListings".into()),
                            "Duplicated channel ID.".into(),
                            Some("DUPLICATED_INPUT_ITEM".into()),
                            vec![],
                            vec![l.channel_id.clone()],
                        ));
                        continue;
                    }
                    let Some(ch_id) = saleor_rustify_db::catalog::parse_gid(&l.channel_id.0) else {
                        pre_errors[idx].push(berr(
                            Some("channelId".into()),
                            format!("Invalid channel id: {}", l.channel_id.0),
                            Some("NOT_FOUND".into()),
                            vec![],
                            vec![l.channel_id.clone()],
                        ));
                        continue;
                    };
                    let ch_row = {
                        use sea_orm::{ConnectionTrait, Statement};
                        db.query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT c.currency_code, \
                                    EXISTS(SELECT 1 FROM product_productchannellisting pcl \
                                           WHERE pcl.product_id = $1 AND pcl.channel_id = c.id) AS assigned \
                             FROM channel_channel c WHERE c.id = $2",
                            [pid.into(), ch_id.into()],
                        ))
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                    };
                    let Some(r) = ch_row else {
                        pre_errors[idx].push(berr(
                            Some("channelId".into()),
                            format!("Couldn't resolve to a node: {}", l.channel_id.0),
                            Some("NOT_FOUND".into()),
                            vec![],
                            vec![l.channel_id.clone()],
                        ));
                        continue;
                    };
                    let assigned = r.try_get::<bool>("", "assigned").unwrap_or(false);
                    if !assigned {
                        pre_errors[idx].push(berr(
                            Some("channelListings".into()),
                            "Product is not assigned to the channel.".into(),
                            Some("PRODUCT_NOT_ASSIGNED_TO_CHANNEL".into()),
                            vec![],
                            vec![l.channel_id.clone()],
                        ));
                        continue;
                    }
                    let currency = r
                        .try_get::<String>("", "currency_code")
                        .unwrap_or_else(|_| "USD".into());
                    if l.price
                        .0
                        .parse::<rust_decimal::Decimal>()
                        .map(|p| p < rust_decimal::Decimal::ZERO)
                        .unwrap_or(true)
                    {
                        pre_errors[idx].push(berr(
                            Some("price".into()),
                            format!("Invalid price: {}", l.price.0),
                            Some("INVALID".into()),
                            vec![],
                            vec![l.channel_id.clone()],
                        ));
                    } else if decimal_exceeds_currency(&l.price.0, &currency) {
                        pre_errors[idx].push(berr(
                            Some("price".into()),
                            format!(
                                "Value cannot have more than {} decimal places.",
                                currency_max_decimals(&currency)
                            ),
                            Some("INVALID".into()),
                            vec![],
                            vec![l.channel_id.clone()],
                        ));
                    }
                    if let Some(ref cp) = l.cost_price {
                        if decimal_exceeds_currency(&cp.0, &currency) {
                            pre_errors[idx].push(berr(
                                Some("costPrice".into()),
                                format!(
                                    "Value cannot have more than {} decimal places.",
                                    currency_max_decimals(&currency)
                                ),
                                Some("INVALID".into()),
                                vec![],
                                vec![l.channel_id.clone()],
                            ));
                        }
                    }
                    if let Some(ref pp) = l.prior_price {
                        if decimal_exceeds_currency(&pp.0, &currency) {
                            pre_errors[idx].push(berr(
                                Some("priorPrice".into()),
                                format!(
                                    "Value cannot have more than {} decimal places.",
                                    currency_max_decimals(&currency)
                                ),
                                Some("INVALID".into()),
                                vec![],
                                vec![l.channel_id.clone()],
                            ));
                        }
                    }
                }
            }
        }
        if matches!(policy, gen::ErrorPolicyEnum::REJECTEVERYTHING)
            && pre_errors.iter().any(|e| !e.is_empty())
        {
            let results = pre_errors
                .into_iter()
                .map(|errors| gen::ProductVariantBulkResult {
                    product_variant: None,
                    errors,
                })
                .collect();
            return Ok(gen::ProductVariantBulkCreate {
                product_variants: vec![],
                results,
                errors: vec![],
            });
        }
        let mut pvs = vec![];
        let mut results = vec![];
        for (idx, v) in variants.iter().enumerate() {
            let mut errs = std::mem::take(&mut pre_errors[idx]);
            if matches!(policy, gen::ErrorPolicyEnum::REJECTFAILEDROWS) && !errs.is_empty() {
                results.push(gen::ProductVariantBulkResult {
                    product_variant: None,
                    errors: errs,
                });
                continue;
            }
            let vid = match saleor_rustify_db::catalog_writes::create_variant(
                db,
                pid,
                v.sku.clone(),
                v.name.clone(),
                v.track_inventory.unwrap_or(true),
                v.quantity_limit_per_customer,
                v.external_reference.clone(),
            )
            .await
            {
                Ok(id) => id,
                Err(e) => {
                    errs.push(berr(None, e.to_string(), None, vec![], vec![]));
                    results.push(gen::ProductVariantBulkResult {
                        product_variant: None,
                        errors: errs,
                    });
                    continue;
                }
            };
            for e in apply_variant_sub(
                db,
                vid,
                v.stocks
                    .clone()
                    .map(|s| gen::ProductVariantStocksUpdateInput {
                        create: Some(s),
                        update: None,
                        remove: None,
                    }),
                v.channel_listings
                    .clone()
                    .map(|c| gen::ProductVariantChannelListingUpdateInput {
                        create: Some(c),
                        update: None,
                        remove: None,
                    }),
            )
            .await
            {
                errs.push(berr(Some(e.field), e.message, Some(e.code), e.warehouses, e.channels));
            }
            if !errs.is_empty() && matches!(policy, gen::ErrorPolicyEnum::REJECTFAILEDROWS) {
                let _ = saleor_rustify_db::catalog_writes::delete_variant(db, vid).await;
                results.push(gen::ProductVariantBulkResult {
                    product_variant: None,
                    errors: errs,
                });
                continue;
            }
            if errs.is_empty() {
                use sea_orm::{ConnectionTrait, Statement};
                let _ = db
                    .execute(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "UPDATE product_product SET default_variant_id = $1 \
                         WHERE id = $2 AND default_variant_id IS NULL",
                        [vid.into(), pid.into()],
                    ))
                    .await;
            }
            let pv = if errs.is_empty() {
                let b = load_variant_batches(db, &[vid]).await?;
                let (sku, name, _, _, _) =
                    b.vbase
                        .get(&vid)
                        .cloned()
                        .unwrap_or((None, String::new(), true, None, None));
                Some(build_variant(&b, vid, name, sku.unwrap_or_default(), 0))
            } else {
                None
            };
            if let Some(ref p) = pv {
                pvs.push(p.clone());
            }
            results.push(gen::ProductVariantBulkResult {
                product_variant: pv,
                errors: errs,
            });
        }
        Ok(gen::ProductVariantBulkCreate {
            product_variants: pvs,
            results,
            errors: vec![],
        })
    }

    async fn product_variant_bulk_delete(
        &self,
        ctx: &Context<'_>,
        ids: Option<Vec<ID>>,
        skus: Option<Vec<String>>,
    ) -> Result<gen::ProductVariantBulkDelete> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mut errs = vec![];
        let mut count = 0i32;
        for i in ids.unwrap_or_default() {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(vid) => {
                    match saleor_rustify_db::catalog_writes::delete_variant(db, vid).await {
                        Ok(()) => count += 1,
                        Err(e) => errs.push(perr(None, e.to_string())),
                    }
                }
                None => errs.push(perr(Some("ids".into()), "bad variant id".into())),
            }
        }
        // skus resolve via the variant table
        for s in skus.unwrap_or_default() {
            match resolve_variant(db, None, None, Some(s)).await? {
                Some(vid) => {
                    match saleor_rustify_db::catalog_writes::delete_variant(db, vid).await {
                        Ok(()) => count += 1,
                        Err(e) => errs.push(perr(None, e.to_string())),
                    }
                }
                None => errs.push(perr(Some("skus".into()), "variant not found".into())),
            }
        }
        Ok(gen::ProductVariantBulkDelete { count: Some(count), errors: errs })
    }

    /// Dashboard publish switches (product availability per channel).
    async fn product_channel_listing_update(
        &self,
        ctx: &Context<'_>,
        id: ID,
        input: gen::ProductChannelListingUpdateInput,
    ) -> Result<gen::ProductChannelListingUpdate> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let lerr = |m: String| gen::ProductChannelListingError {
            field: None,
            message: Some(m),
            code: None,
            channels: vec![],
            variants: vec![],
        };
        let Some(pid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::ProductChannelListingUpdate {
                product: None,
                errors: vec![lerr("bad product id".into())],
            });
        };
        for c in input.update_channels.clone().unwrap_or_default() {
            match saleor_rustify_db::catalog::parse_gid(&c.channel_id.0) {
                Some(ch) => {
                    if let Err(e) = saleor_rustify_db::catalog_writes::upsert_product_listing(
                        db,
                        pid,
                        ch,
                        c.is_published,
                        c.published_at.or_else(|| {
                            c.publication_date.as_deref().and_then(|s| {
                                chrono::DateTime::parse_from_rfc3339(s)
                                    .ok()
                                    .map(|d| d.with_timezone(&chrono::Utc))
                                    .or_else(|| {
                                        chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                                            .ok()
                                            .and_then(|d| d.and_hms_opt(0, 0, 0))
                                            .map(|dt| chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(dt, chrono::Utc))
                                    })
                            })
                        }),
                        c.visible_in_listings,
                        c.available_for_purchase_at.or_else(|| {
                            c.available_for_purchase_date.as_deref().and_then(|s| {
                                chrono::DateTime::parse_from_rfc3339(s)
                                    .ok()
                                    .map(|d| d.with_timezone(&chrono::Utc))
                                    .or_else(|| {
                                        chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                                            .ok()
                                            .and_then(|d| d.and_hms_opt(0, 0, 0))
                                            .map(|dt| chrono::DateTime::<chrono::Utc>::from_naive_utc_and_offset(dt, chrono::Utc))
                                    })
                            })
                        }),
                    )
                    .await
                    {
                        return Ok(gen::ProductChannelListingUpdate {
                            product: None,
                            errors: vec![lerr(e.to_string())],
                        });
                    }
                }
                None => {
                    return Ok(gen::ProductChannelListingUpdate {
                        product: None,
                        errors: vec![lerr("bad channel id".into())],
                    })
                }
            }
        }
        for r in input.remove_channels.clone().unwrap_or_default() {
            match saleor_rustify_db::catalog::parse_gid(&r.0) {
                Some(ch) => {
                    if let Err(e) =
                        saleor_rustify_db::catalog_writes::delete_product_listing(db, pid, ch).await
                    {
                        return Ok(gen::ProductChannelListingUpdate {
                            product: None,
                            errors: vec![lerr(e.to_string())],
                        });
                    }
                }
                None => {
                    return Ok(gen::ProductChannelListingUpdate {
                        product: None,
                        errors: vec![lerr("bad channel id".into())],
                    })
                }
            }
        }
        let ch = saleor_rustify_db::catalog::fallback_channel_slug();
        let product = match saleor_rustify_db::catalog::get_product_unlisted(db, &ch, pid).await {
            Ok(Some(row)) => assemble_list_products(db, vec![row])
                .await
                .ok()
                .and_then(|v| v.into_iter().next()),
            _ => None,
        };
        let product = match product {
            Some(p) => Some(p),
            None => {
                use sea_orm::EntityTrait;
                saleor_rustify_db::entities::product_product::Entity::find_by_id(pid)
                    .one(db)
                    .await
                    .ok()
                    .flatten()
                    .map(|p| gen::Product {
                        id: Some(ID(crate::common::gid("Product", p.id))),
                        available_for_purchase_at: None,
                        name: Some(p.name),
                        slug: Some(p.slug),
                        private_metadata: vec![],
                        metadata: vec![],
                        seo_title: p.seo_title,
                        seo_description: p.seo_description,
                        description: p.description.map(|v| gen::GenJSONString(v.to_string())),
                        product_type: None,
                        category: None,
                        created: Some(p.created_at.with_timezone(&chrono::Utc)),
                        updated_at: Some(p.updated_at.with_timezone(&chrono::Utc)),
                        weight: None,
                        default_variant: None,
                        rating: p.rating,
                        variants: None,
                        external_reference: p.external_reference,
                        is_available: None,
                        attributes: vec![],
                        channel_listings: vec![],
                        media: vec![],
                        collections: vec![],
                        is_available_for_purchase: None,
                        tax_class: None,
                    })
            }
        };
        Ok(gen::ProductChannelListingUpdate {
            product,
            errors: vec![],
        })
    }
}

/// Category node resolvers (list counts + details page relations).
/// Counts are single-row queries; the list page reads only totalCounts.
pub(crate) async fn category_children(
    db: &sea_orm::DatabaseConnection,
    cid_gid: &str,
    first: Option<i32>,
    after: Option<String>,
) -> Option<gen::CategoryCountableConnection> {
    use sea_orm::{ConnectionTrait, Statement};
    let cid = saleor_rustify_db::catalog::parse_gid(cid_gid)?;
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id, name, slug FROM product_category WHERE parent_id = $1 ORDER BY name, id",
            [cid.into()],
        ))
        .await
        .ok()?;
    let total = rows.len() as i32;
    let off = after
        .and_then(|c| crate::common::decode_cursor(&c))
        .unwrap_or(0);
    let lim = first.unwrap_or(20).clamp(1, 100) as usize;
    let edges: Vec<_> = rows
        .into_iter()
        .skip(off)
        .take(lim)
        .enumerate()
        .filter_map(|(idx, r)| {
            let (id, name, slug) = (
                r.try_get::<i32>("", "id").ok()?,
                r.try_get::<String>("", "name").ok()?,
                r.try_get::<String>("", "slug").ok()?,
            );
            let mut c = metadata::lit_category(crate::common::gid("Category", id), vec![], vec![]);
            c.name = Some(name);
            c.slug = Some(slug);
            Some(gen::CategoryCountableEdge {
                cursor: Some(crate::common::encode_cursor(off + idx)),
                node: Some(Box::new(c)),
            })
        })
        .collect();
    let start_cursor = edges.first().and_then(|e| e.cursor.clone());
    let end_cursor = edges.last().and_then(|e| e.cursor.clone());
    Some(gen::CategoryCountableConnection {
        page_info: Some(crate::common::PageInfo {
            has_next_page: off + edges.len() < total as usize,
            has_previous_page: off > 0,
            start_cursor,
            end_cursor,
        }),
        edges,
        total_count: Some(total),
    })
}

/// Subtree product count (Saleor counts descendants, not just direct).
pub(crate) async fn category_products(
    db: &sea_orm::DatabaseConnection,
    cid_gid: &str,
) -> Option<GqlProductConnection> {
    use sea_orm::{ConnectionTrait, Statement};
    let cid = saleor_rustify_db::catalog::parse_gid(cid_gid)?;
    let n: i32 = db.query_one(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT COUNT(p.id) AS n FROM product_category c JOIN product_category d ON d.tree_id = c.tree_id AND d.lft BETWEEN c.lft AND c.rght LEFT JOIN product_product p ON p.category_id = d.id WHERE c.id = $1",
        [cid.into()],
    )).await.ok()??.try_get::<i64>("", "n").ok()? as i32;
    Some(GqlProductConnection {
        total_count: Some(n),
        edges: vec![],
        page_info: crate::common::PageInfo {
            has_next_page: false,
            has_previous_page: false,
            start_cursor: None,
            end_cursor: None,
        },
    })
}

pub(crate) async fn category_ancestors(
    db: &sea_orm::DatabaseConnection,
    cid_gid: &str,
    first: Option<i32>,
) -> Option<gen::CategoryCountableConnection> {
    use sea_orm::{ConnectionTrait, Statement};
    let cid = saleor_rustify_db::catalog::parse_gid(cid_gid)?;
    let rows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT a.id, a.name, a.slug FROM product_category c JOIN product_category a ON a.tree_id = c.tree_id AND a.lft < c.lft AND c.lft < a.rght WHERE c.id = $1 ORDER BY a.lft",
        [cid.into()],
    )).await.ok()?;
    let total = rows.len() as i32;
    let lim = first.unwrap_or(100).clamp(1, 100) as usize;
    let edges: Vec<_> = rows
        .into_iter()
        .take(lim)
        .filter_map(|r| {
            let (id, name, slug) = (
                r.try_get::<i32>("", "id").ok()?,
                r.try_get::<String>("", "name").ok()?,
                r.try_get::<String>("", "slug").ok()?,
            );
            let mut c = metadata::lit_category(crate::common::gid("Category", id), vec![], vec![]);
            c.name = Some(name);
            c.slug = Some(slug);
            Some(gen::CategoryCountableEdge {
                cursor: None,
                node: Some(Box::new(c)),
            })
        })
        .collect();
    Some(gen::CategoryCountableConnection {
        page_info: Some(crate::common::PageInfo {
            has_next_page: false,
            has_previous_page: false,
            start_cursor: None,
            end_cursor: None,
        }),
        edges,
        total_count: Some(total),
    })
}

pub(crate) async fn category_bg_image(
    db: &sea_orm::DatabaseConnection,
    cid_gid: &str,
) -> Option<crate::account::GqlImage> {
    use sea_orm::{ConnectionTrait, Statement};
    let cid = saleor_rustify_db::catalog::parse_gid(cid_gid)?;
    let r = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT background_image, background_image_alt FROM product_category WHERE id = $1",
            [cid.into()],
        ))
        .await
        .ok()??;
    let path: String = r.try_get::<Option<String>>("", "background_image").ok()??;
    Some(crate::account::GqlImage {
        url: crate::common::media_url(&path),
        alt: r.try_get::<String>("", "background_image_alt").ok(),
    })
}

/// Collection products tab + list counts (real rows via the shared assembly).
pub(crate) async fn collection_products(
    db: &sea_orm::DatabaseConnection,
    coll_gid: &str,
    channel: Option<&str>,
    first: Option<i32>,
    after: Option<String>,
    include_cost_price: bool,
) -> Option<GqlProductConnection> {
    use sea_orm::{ConnectionTrait, Statement};
    let cid = saleor_rustify_db::catalog::parse_gid(coll_gid)?;
    let rows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT product_id FROM product_collectionproduct WHERE collection_id = $1 ORDER BY product_id",
        [cid.into()],
    )).await.ok()?;
    let ids: Vec<i32> = rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "product_id").ok())
        .collect();
    let total = ids.len() as i32;
    let off = after
        .and_then(|c| crate::common::decode_cursor(&c))
        .unwrap_or(0);
    let lim = first.unwrap_or(20).clamp(1, 100) as usize;
    let page: Vec<i32> = ids.into_iter().skip(off).take(lim).collect();
    if page.is_empty() {
        return Some(GqlProductConnection {
            total_count: Some(total),
            edges: vec![],
            page_info: crate::common::PageInfo {
                has_next_page: false,
                has_previous_page: off > 0,
                start_cursor: None,
                end_cursor: None,
            },
        });
    }
    let mut f = saleor_rustify_db::catalog::ProductListFilter::default();
    f.ids = page;
    // Pricing needs a channel: request-scoped when the gateway sends it,
    // else the deployment default (dashboard single-currency view).
    let ch = channel
        .map(|c| c.trim().to_string())
        .filter(|c| !c.is_empty())
        .unwrap_or_else(saleor_rustify_db::catalog::fallback_channel_slug);
    let items = saleor_rustify_db::catalog::list_products_filtered(db, &ch, &f, 100)
        .await
        .ok()?;
    let mut assembled = assemble_list_products(db, items).await.ok()?;
    if !include_cost_price {
        for p in &mut assembled {
            strip_product_cost_price(p);
        }
    }
    let edges: Vec<_> = assembled
        .into_iter()
        .enumerate()
        .map(|(idx, p)| GqlProductEdge {
            cursor: crate::common::encode_cursor(off + idx),
            node: p,
        })
        .collect();
    let start_cursor = edges.first().map(|e| e.cursor.clone());
    let end_cursor = edges.last().map(|e| e.cursor.clone());
    let has_next_page = off + edges.len() < total as usize;
    Some(GqlProductConnection {
        total_count: Some(total),
        edges,
        page_info: crate::common::PageInfo {
            has_next_page,
            has_previous_page: off > 0,
            start_cursor,
            end_cursor,
        },
    })
}

pub(crate) async fn collection_bg_image(
    db: &sea_orm::DatabaseConnection,
    coll_gid: &str,
) -> Option<crate::account::GqlImage> {
    use sea_orm::{ConnectionTrait, Statement};
    let cid = saleor_rustify_db::catalog::parse_gid(coll_gid)?;
    let r = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT background_image, background_image_alt FROM product_collection WHERE id = $1",
            [cid.into()],
        ))
        .await
        .ok()??;
    let path: String = r.try_get::<Option<String>>("", "background_image").ok()??;
    Some(crate::account::GqlImage {
        url: crate::common::media_url(&path),
        alt: r.try_get::<String>("", "background_image_alt").ok(),
    })
}

/// Shared per-variant stocks+listings applier for the bulk mutations.
/// Returns per-item error strings (empty = ok).
fn currency_max_decimals(currency: &str) -> u32 {
    match currency.trim().to_ascii_uppercase().as_str() {
        "BIF" | "CLP" | "DJF" | "GNF" | "ISK" | "JPY" | "KMF" | "KRW" | "PYG" | "RWF" | "UGX"
        | "UYI" | "VND" | "VUV" | "XAF" | "XOF" | "XPF" => 0,
        "BHD" | "IQD" | "JOD" | "KWD" | "LYD" | "OMR" | "TND" => 3,
        "CLF" => 4,
        _ => 2,
    }
}

fn decimal_exceeds_currency(raw: &str, currency: &str) -> bool {
    raw.trim()
        .parse::<rust_decimal::Decimal>()
        .map(|d| d.normalize().scale() > currency_max_decimals(currency))
        .unwrap_or(false)
}

struct VariantSubError {
    field: String,
    message: String,
    code: String,
    warehouses: Vec<ID>,
    channels: Vec<ID>,
}

async fn apply_variant_sub(
    db: &sea_orm::DatabaseConnection,
    vid: i32,
    stocks: Option<gen::ProductVariantStocksUpdateInput>,
    listings: Option<gen::ProductVariantChannelListingUpdateInput>,
) -> Vec<VariantSubError> {
    let mut errs = vec![];
    if let Some(s) = stocks {
        for c in s.create.clone().unwrap_or_default() {
            match crate::common::parse_uuid_gid(&c.warehouse.0) {
                Some(wid) => {
                    if let Err(e) = saleor_rustify_db::catalog_writes::set_variant_stock(
                        db, vid, wid, c.quantity,
                    )
                    .await
                    {
                        let m = e.to_string();
                        errs.push(VariantSubError {
                            field: "stocks".into(),
                            code: crate::common::infer_error_code(&m).to_string(),
                            message: m,
                            warehouses: vec![c.warehouse.clone()],
                            channels: vec![],
                        });
                    }
                }
                None => errs.push(VariantSubError {
                    field: "warehouses".into(),
                    message: format!("Invalid warehouse id: {}", c.warehouse.0),
                    code: "NOT_FOUND".into(),
                    warehouses: vec![c.warehouse.clone()],
                    channels: vec![],
                }),
            }
        }
        for u in s.update.clone().unwrap_or_default() {
            match saleor_rustify_db::catalog::parse_gid(&u.stock.0) {
                Some(sid) => {
                    let owner_res: std::result::Result<Option<i32>, sea_orm::DbErr> = {
                        use sea_orm::{EntityTrait, QuerySelect};
                        saleor_rustify_db::entities::warehouse_stock::Entity::find_by_id(sid)
                            .select_only()
                            .column(saleor_rustify_db::entities::warehouse_stock::Column::ProductVariantId)
                            .into_tuple()
                            .one(db)
                            .await
                    };
                    match owner_res {
                        Ok(Some(owner_vid)) if owner_vid == vid => {
                            if let Err(e) =
                                saleor_rustify_db::catalog_writes::update_stock_qty(db, sid, u.quantity)
                                    .await
                            {
                                let m = e.to_string();
                                errs.push(VariantSubError {
                                    field: "stocks".into(),
                                    code: crate::common::infer_error_code(&m).to_string(),
                                    message: m,
                                    warehouses: vec![],
                                    channels: vec![],
                                });
                            }
                        }
                        Ok(_) => errs.push(VariantSubError {
                            field: "stocks".into(),
                            message: format!("Stock {} does not belong to this variant", u.stock.0),
                            code: "NOT_FOUND".into(),
                            warehouses: vec![],
                            channels: vec![],
                        }),
                        Err(e) => {
                            let m = e.to_string();
                            errs.push(VariantSubError {
                                field: "stocks".into(),
                                code: crate::common::infer_error_code(&m).to_string(),
                                message: m,
                                warehouses: vec![],
                                channels: vec![],
                            });
                        }
                    }
                }
                None => errs.push(VariantSubError {
                    field: "stocks".into(),
                    message: format!("Invalid stock id: {}", u.stock.0),
                    code: "NOT_FOUND".into(),
                    warehouses: vec![],
                    channels: vec![],
                }),
            }
        }
        for w in s.remove.clone().unwrap_or_default() {
            // Saleor sends warehouse ids here.
            match crate::common::parse_uuid_gid(&w.0) {
                Some(wid) => {
                    if let Err(e) =
                        saleor_rustify_db::catalog_writes::delete_variant_stock(db, vid, wid).await
                    {
                        let m = e.to_string();
                        errs.push(VariantSubError {
                            field: "stocks".into(),
                            code: crate::common::infer_error_code(&m).to_string(),
                            message: m,
                            warehouses: vec![w.clone()],
                            channels: vec![],
                        });
                    }
                }
                None => errs.push(VariantSubError {
                    field: "warehouses".into(),
                    message: format!("Invalid warehouse id: {}", w.0),
                    code: "NOT_FOUND".into(),
                    warehouses: vec![w.clone()],
                    channels: vec![],
                }),
            }
        }
    }
    if let Some(l) = listings {
        // create-path entries (channelId + price)
        for c in l.create.clone().unwrap_or_default() {
            match saleor_rustify_db::catalog::parse_gid(&c.channel_id.0) {
                Some(ch) => {
                    let price = match c.price.0.parse::<rust_decimal::Decimal>() {
                        Ok(p) => p,
                        Err(_) => {
                            errs.push(VariantSubError {
                                field: "price".into(),
                                message: format!("Invalid price: {}", c.price.0),
                                code: "INVALID".into(),
                                warehouses: vec![],
                                channels: vec![c.channel_id.clone()],
                            });
                            continue;
                        }
                    };
                    let cost = c.cost_price.as_ref().and_then(|x| x.0.parse().ok());
                    let prior = c.prior_price.as_ref().and_then(|x| x.0.parse().ok());
                    if let Err(e) = saleor_rustify_db::catalog_writes::upsert_variant_listing(
                        db, vid, ch, price, cost, prior, c.is_available_for_purchase,
                    )
                    .await
                    {
                        let m = e.to_string();
                        errs.push(VariantSubError {
                            field: "channelListings".into(),
                            code: crate::common::infer_error_code(&m).to_string(),
                            message: m,
                            warehouses: vec![],
                            channels: vec![c.channel_id.clone()],
                        });
                    }
                }
                None => errs.push(VariantSubError {
                    field: "channelId".into(),
                    message: format!("Invalid channel id: {}", c.channel_id.0),
                    code: "NOT_FOUND".into(),
                    warehouses: vec![],
                    channels: vec![c.channel_id.clone()],
                }),
            }
        }
        // update-path entries (listing id + optional price)
        for u in l.update.clone().unwrap_or_default() {
            match saleor_rustify_db::catalog::parse_gid(&u.channel_listing.0) {
                Some(lid) => {
                    // resolve listing -> (variant, channel) for the upsert
                    let row: Option<(i32, i32)> = {
                        use sea_orm::{ConnectionTrait, Statement};
                        db.query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT variant_id, channel_id FROM product_productvariantchannellisting WHERE id = $1",
                            [lid.into()],
                        )).await.ok().flatten().and_then(|r| {
                            Some((r.try_get::<i32>("", "variant_id").ok()?, r.try_get::<i32>("", "channel_id").ok()?))
                        })
                    };
                    if let Some((owner_vid, ch)) = row {
                        if owner_vid != vid {
                            errs.push(VariantSubError {
                                field: "channelListings".into(),
                                message: format!("Channel listing {} does not belong to this variant", u.channel_listing.0),
                                code: "NOT_FOUND".into(),
                                warehouses: vec![],
                                channels: vec![ID(crate::common::gid("Channel", ch))],
                            });
                            continue;
                        }
                        // price required for the upsert path; absent price =
                        // cost/prior-only touch is a no-op we still accept.
                        if let Some(pstr) = u.price.as_ref() {
                            match pstr.0.parse::<rust_decimal::Decimal>() {
                                Ok(price) => {
                                    let cost = u.cost_price.as_ref().and_then(|x| x.0.parse().ok());
                                    let prior =
                                        u.prior_price.as_ref().and_then(|x| x.0.parse().ok());
                                    if let Err(e) =
                                        saleor_rustify_db::catalog_writes::upsert_variant_listing(
                                            db, vid, ch, price, cost, prior, u.is_available_for_purchase,
                                        )
                                        .await
                                    {
                                        let m = e.to_string();
                                        errs.push(VariantSubError {
                                            field: "channelListings".into(),
                                            code: crate::common::infer_error_code(&m).to_string(),
                                            message: m,
                                            warehouses: vec![],
                                            channels: vec![ID(crate::common::gid("Channel", ch))],
                                        });
                                    }
                                }
                                Err(_) => errs.push(VariantSubError {
                                    field: "price".into(),
                                    message: format!("Invalid price: {}", pstr.0),
                                    code: "INVALID".into(),
                                    warehouses: vec![],
                                    channels: vec![ID(crate::common::gid("Channel", ch))],
                                }),
                            }
                        }
                    } else {
                        errs.push(VariantSubError {
                            field: "channelListings".into(),
                            message: "channel listing not found".into(),
                            code: "NOT_FOUND".into(),
                            warehouses: vec![],
                            channels: vec![],
                        });
                    }
                }
                None => errs.push(VariantSubError {
                    field: "channelListings".into(),
                    message: format!("Invalid channel listing id: {}", u.channel_listing.0),
                    code: "NOT_FOUND".into(),
                    warehouses: vec![],
                    channels: vec![],
                }),
            }
        }
        for r in l.remove.clone().unwrap_or_default() {
            if let Some(lid) = saleor_rustify_db::catalog::parse_gid(&r.0) {
                let owner_res: std::result::Result<Option<i32>, sea_orm::DbErr> = {
                    use sea_orm::{EntityTrait, QuerySelect};
                    saleor_rustify_db::entities::product_productvariantchannellisting::Entity::find_by_id(lid)
                        .select_only()
                        .column(saleor_rustify_db::entities::product_productvariantchannellisting::Column::VariantId)
                        .into_tuple()
                        .one(db)
                        .await
                };
                match owner_res {
                    Ok(Some(owner_vid)) if owner_vid == vid => {
                        if let Err(e) =
                            saleor_rustify_db::catalog_writes::delete_variant_listing(db, lid).await
                        {
                            let m = e.to_string();
                            errs.push(VariantSubError {
                                field: "channelListings".into(),
                                code: crate::common::infer_error_code(&m).to_string(),
                                message: m,
                                warehouses: vec![],
                                channels: vec![],
                            });
                        }
                    }
                    Ok(_) => errs.push(VariantSubError {
                        field: "channelListings".into(),
                        message: format!("Channel listing {} does not belong to this variant", r.0),
                        code: "NOT_FOUND".into(),
                        warehouses: vec![],
                        channels: vec![],
                    }),
                    Err(e) => {
                        let m = e.to_string();
                        errs.push(VariantSubError {
                            field: "channelListings".into(),
                            code: crate::common::infer_error_code(&m).to_string(),
                            message: m,
                            warehouses: vec![],
                            channels: vec![],
                        });
                    }
                }
            } else {
                errs.push(VariantSubError {
                    field: "channelListings".into(),
                    message: format!("Invalid channel listing id: {}", r.0),
                    code: "NOT_FOUND".into(),
                    warehouses: vec![],
                    channels: vec![],
                });
            }
        }
    }
    errs
}

/// Full attribute assembly (details page): all scalars + reference types.
/// Choices/assigned-types ride REAL_METHODS (paginated).
pub(crate) async fn assemble_attribute(
    db: &sea_orm::DatabaseConnection,
    aid: i32,
) -> Result<Option<gen::Attribute>, String> {
    use sea_orm::{ConnectionTrait, Statement};
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id, name, slug, type, visible_in_storefront, filterable_in_storefront, \
                filterable_in_dashboard, available_in_grid, storefront_search_position, \
                value_required, is_variant_only, unit, input_type, entity_type, external_reference, \
                metadata, private_metadata \
         FROM attribute_attribute WHERE id = $1",
            [aid.into()],
        ))
        .await
        .map_err(|e| e.to_string())?;
    let Some(r) = rows.into_iter().next() else {
        return Ok(None);
    };
    let enum_name = |v: Option<String>| v.map(|s| s.to_uppercase().replace('-', "_"));
    let md = r
        .try_get::<serde_json::Value>("", "metadata")
        .map(|v| crate::common::json_to_metadata_items(&v))
        .unwrap_or_default();
    let pmd = r
        .try_get::<serde_json::Value>("", "private_metadata")
        .map(|v| crate::common::json_to_metadata_items(&v))
        .unwrap_or_default();
    let mut a = metadata::lit_attribute(crate::common::gid("Attribute", aid), md, pmd);
    a.name = r.try_get::<String>("", "name").ok();
    a.slug = r.try_get::<String>("", "slug").ok();
    a.r#type = enum_name(r.try_get::<String>("", "type").ok());
    a.visible_in_storefront = r.try_get::<bool>("", "visible_in_storefront").ok();
    a.filterable_in_storefront = r.try_get::<bool>("", "filterable_in_storefront").ok();
    a.unit = r.try_get::<Option<String>>("", "unit").ok().flatten();
    a.input_type = enum_name(r.try_get::<String>("", "input_type").ok());
    // reference types (union members, minimal id/name)
    let mut refs = vec![];
    for t in db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT t.id, t.name FROM attribute_attribute_reference_product_types r JOIN product_producttype t ON t.id = r.producttype_id WHERE r.attribute_id = $1",
        [aid.into()],
    )).await.map_err(|e| e.to_string())? {
        if let (Ok(tid), Ok(tname)) = (t.try_get::<i32>("", "id"), t.try_get::<String>("", "name")) {
            let mut pt = metadata::lit_product_type(crate::common::gid("ProductType", tid), vec![], vec![]);
            pt.name = Some(tname);
            refs.push(gen::ReferenceType::ProductType(pt));
        }
    }
    for t in db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "SELECT t.id, t.name FROM attribute_attribute_reference_page_types r JOIN page_pagetype t ON t.id = r.pagetype_id WHERE r.attribute_id = $1",
        [aid.into()],
    )).await.map_err(|e| e.to_string())? {
        if let (Ok(tid), Ok(tname)) = (t.try_get::<i32>("", "id"), t.try_get::<String>("", "name")) {
            let mut pt = metadata::lit_page_type(crate::common::gid("PageType", tid), vec![], vec![]);
            pt.name = Some(tname);
            refs.push(gen::ReferenceType::PageType(pt));
        }
    }
    a.value_required = r.try_get::<bool>("", "value_required").ok();
    a.available_in_grid = r.try_get::<bool>("", "available_in_grid").ok();
    a.storefront_search_position = r.try_get::<i32>("", "storefront_search_position").ok();
    a.entity_type = r
        .try_get::<Option<String>>("", "entity_type")
        .ok()
        .flatten()
        .map(|e| entity_type_enum_name(&e));
    a.reference_types = refs;
    Ok(Some(a))
}

/// Attribute choices (details values tab): searchable, paginated.
pub(crate) async fn attribute_choices(
    db: &sea_orm::DatabaseConnection,
    attr_gid: &str,
    search: Option<String>,
    first: Option<i32>,
    after: Option<String>,
) -> Option<gen::AttributeValueCountableConnection> {
    use sea_orm::{ConnectionTrait, Statement};
    let aid = saleor_rustify_db::catalog::parse_gid(attr_gid)?;
    // choices only for predefined-choice input types
    {
        use sea_orm::{ConnectionTrait, Statement};
        let rows = db.query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT input_type FROM attribute_attribute WHERE id = $1",
            [aid.into()],
        )).await.ok()?;
        let it = rows.into_iter().next().and_then(|r| r.try_get::<String>("", "input_type").ok()).unwrap_or_default().to_uppercase();
        if !["DROPDOWN", "MULTISELECT", "SWATCH"].contains(&it.as_str()) {
            return Some(gen::AttributeValueCountableConnection {
                page_info: Some(crate::common::PageInfo {
                    has_next_page: false,
                    has_previous_page: false,
                    start_cursor: None,
                    end_cursor: None,
                }),
                edges: vec![],
                total_count: Some(0),
            });
        }
    }
    let mut sql = "SELECT id, name, slug, value, boolean, date_time, rich_text, plain_text FROM attribute_attributevalue WHERE attribute_id = $1".to_string();
    let mut params: Vec<sea_orm::Value> = vec![aid.into()];
    if let Some(s) = search.as_ref().filter(|s| !s.trim().is_empty()) {
        params.push(format!("%{s}%").into());
        sql.push_str(" AND (name ILIKE $2 OR slug ILIKE $2)");
    }
    sql.push_str(" ORDER BY sort_order ASC NULLS LAST, id ASC");
    let rows = db
        .query_all(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            params,
        ))
        .await
        .ok()?;
    let total = rows.len() as i32;
    let off = after
        .and_then(|c| crate::common::decode_cursor(&c))
        .unwrap_or(0);
    let lim = first.unwrap_or(20).clamp(1, 100) as usize;
    let edges: Vec<_> = rows
        .into_iter()
        .skip(off)
        .take(lim)
        .enumerate()
        .filter_map(|(idx, r)| {
            let vid = r.try_get::<i32>("", "id").ok()?;
            let mut v = metadata::lit_attribute_value(
                crate::common::gid("AttributeValue", vid),
                vec![],
                vec![],
            );
            v.name = r.try_get::<String>("", "name").ok();
            v.slug = r.try_get::<String>("", "slug").ok();
            v.value = r.try_get::<String>("", "value").ok();
            v.boolean = r.try_get::<Option<bool>>("", "boolean").ok().flatten();
            v.date_time = r.try_get::<Option<chrono::DateTime<chrono::Utc>>>("", "date_time").ok().flatten();
            v.rich_text = r.try_get::<Option<serde_json::Value>>("", "rich_text").ok().flatten().and_then(|j| if j.is_null() { None } else { Some(gen::GenJSONString(j.to_string())) });
            v.plain_text = r.try_get::<Option<String>>("", "plain_text").ok().flatten();
            Some(gen::AttributeValueCountableEdge {
                node: Some(v),
                cursor: Some(crate::common::encode_cursor(off + idx)),
            })
        })
        .collect();
    let start_cursor = edges.first().and_then(|e| e.cursor.clone());
    let end_cursor = edges.last().and_then(|e| e.cursor.clone());
    Some(gen::AttributeValueCountableConnection {
        page_info: Some(crate::common::PageInfo {
            has_next_page: off + edges.len() < total as usize,
            has_previous_page: off > 0,
            start_cursor,
            end_cursor,
        }),
        total_count: Some(total),
        edges,
    })
}

/// Assigned types (details page): product vs variant type lists.
pub(crate) async fn attribute_assigned_types(
    db: &sea_orm::DatabaseConnection,
    attr_gid: &str,
    variant: bool,
) -> Option<gen::ProductTypeCountableConnection> {
    use sea_orm::{ConnectionTrait, Statement};
    let aid = saleor_rustify_db::catalog::parse_gid(attr_gid)?;
    let table = if variant {
        "attribute_attributevariant"
    } else {
        "attribute_attributeproduct"
    };
    let rows = db.query_all(Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        format!("SELECT t.id, t.name FROM {table} a JOIN product_producttype t ON t.id = a.product_type_id WHERE a.attribute_id = $1 ORDER BY t.name, t.id"),
        [aid.into()],
    )).await.ok()?;
    let total = rows.len() as i32;
    let edges: Vec<_> = rows
        .into_iter()
        .filter_map(|r| {
            let (tid, tname) = (
                r.try_get::<i32>("", "id").ok()?,
                r.try_get::<String>("", "name").ok()?,
            );
            let mut t =
                metadata::lit_product_type(crate::common::gid("ProductType", tid), vec![], vec![]);
            t.name = Some(tname);
            Some(gen::ProductTypeCountableEdge {
                cursor: None,
                node: Some(Box::new(t)),
            })
        })
        .collect();
    Some(gen::ProductTypeCountableConnection {
        total_count: Some(total as i32),
        page_info: Some(crate::common::PageInfo {
            has_next_page: false,
            has_previous_page: false,
            start_cursor: None,
            end_cursor: None,
        }),
        edges,
    })
}

/// `Product.assignedAttribute(slug)`: resolve one assigned attribute value.
/// Populated once attribute assignment is wired; returns None for unknown slugs.
pub(crate) async fn product_assigned_attribute(
    db: &sea_orm::DatabaseConnection,
    pid: i32,
    slug: &str,
) -> Result<Option<gen::AssignedAttribute>, String> {
    crate::product_crud::assigned_attribute(db, pid, slug).await
}

/// `Product.assignedAttributes(limit)`.
pub(crate) async fn product_assigned_attributes(
    db: &sea_orm::DatabaseConnection,
    pid: i32,
    limit: Option<i32>,
) -> Result<Vec<gen::AssignedAttribute>, Error> {
    crate::product_crud::assigned_attributes(db, pid, limit).await
}
