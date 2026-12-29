//! Saleor `productCreate` / `productUpdate` parity: validation, persistence,
//! attribute assignment and the full `Product` payload.

use async_graphql::*;
use sea_orm::{ConnectionTrait, DatabaseBackend, Statement, Value as SVal};

use crate::catalog::GqlProductCreate;
use crate::context::GqlContext;
use crate::gen;

type Db = sea_orm::DatabaseConnection;

// ---------------------------------------------------------------------------
// Error helpers
// ---------------------------------------------------------------------------
fn perr(field: &str, message: impl Into<String>, code: gen::ProductErrorCode) -> gen::ProductError {
    gen::ProductError {
        field: Some(field.to_string()),
        message: Some(message.into()),
        code: Some(code),
        attributes: None,
        values: None,
    }
}

fn perr_attrs(
    message: impl Into<String>,
    code: gen::ProductErrorCode,
    attributes: Option<Vec<ID>>,
    values: Option<Vec<ID>>,
) -> gen::ProductError {
    gen::ProductError {
        field: Some("attributes".to_string()),
        message: Some(message.into()),
        code: Some(code),
        attributes,
        values,
    }
}

async fn q_one(
    db: &Db,
    sql: &str,
    params: Vec<SVal>,
) -> Result<Option<sea_orm::QueryResult>, Error> {
    db.query_one(Statement::from_sql_and_values(
        DatabaseBackend::Postgres,
        sql,
        params,
    ))
    .await
    .map_err(|e| Error::new(e.to_string()))
}

async fn q_all(
    db: &Db,
    sql: &str,
    params: Vec<SVal>,
) -> Result<Vec<sea_orm::QueryResult>, Error> {
    db.query_all(Statement::from_sql_and_values(
        DatabaseBackend::Postgres,
        sql,
        params,
    ))
    .await
    .map_err(|e| Error::new(e.to_string()))
}

async fn exec(db: &Db, sql: &str, params: Vec<SVal>) -> Result<u64, Error> {
    db.execute(Statement::from_sql_and_values(
        DatabaseBackend::Postgres,
        sql,
        params,
    ))
    .await
    .map(|r| r.rows_affected())
    .map_err(|e| Error::new(e.to_string()))
}

// ---------------------------------------------------------------------------
// Slug / weight helpers (mirror django.utils.text.slugify + Saleor weight)
// ---------------------------------------------------------------------------

fn slugify(s: &str) -> String {
    let s = crate::common::unidecode(s).to_lowercase();
    let mut filtered = String::new();
    for c in s.chars() {
        if c.is_alphanumeric() || c == '_' || c == '-' || c.is_whitespace() {
            filtered.push(c);
        }
    }
    let mut out = String::new();
    let mut prev_dash = false;
    for c in filtered.chars() {
        if c == '-' || c.is_whitespace() {
            if !prev_dash {
                out.push('-');
            }
            prev_dash = true;
        } else {
            out.push(c);
            prev_dash = false;
        }
    }
    out.trim_matches(|c| c == '-' || c == '_').to_string()
}

async fn default_weight_unit(db: &Db) -> String {
    let unit = q_one(
        db,
        "SELECT default_weight_unit FROM site_sitesettings LIMIT 1",
        vec![],
    )
    .await
    .ok()
    .flatten()
    .and_then(|r| r.try_get::<String>("", "default_weight_unit").ok())
    .unwrap_or_else(|| "kg".to_string());
    unit.to_uppercase()
}

fn grams_per_unit(unit: &str) -> Option<f64> {
    match unit.to_uppercase().as_str() {
        "G" | "GRAM" | "GRAMS" => Some(1.0),
        "KG" | "KILOGRAM" | "KILOGRAMS" => Some(1000.0),
        "LB" | "POUND" | "POUNDS" => Some(453.59237),
        "OZ" | "OUNCE" | "OUNCES" => Some(28.349523125),
        "TONNE" | "TONNES" | "T" => Some(1_000_000.0),
        _ => None,
    }
}

/// Parse a `WeightScalar` string. Returns grams. `None` when empty.
async fn weight_to_grams(db: &Db, raw: &str) -> Result<Option<f64>, String> {
    let mut s = raw.trim().to_string();
    if s.is_empty() {
        return Ok(None);
    }
    // inline string literal was passed as `"11.11"` (with quotes)
    if s.starts_with('"') && s.ends_with('"') && s.len() >= 2 {
        s = s[1..s.len() - 1].to_string();
    }
    let mut parts = s.split_whitespace();
    let value_part = parts.next().unwrap_or("");
    let value: f64 = value_part
        .parse()
        .map_err(|_| "Invalid weight value.".to_string())?;
    let unit = parts
        .next()
        .map(|u| u.to_uppercase())
        .unwrap_or_else(|| String::new());
    let mut unit = if unit.is_empty() {
        default_weight_unit(db).await
    } else {
        unit
    };
    if unit == "OUNCES" {
        unit = "OUNCE".to_string();
    }
    let grams = grams_per_unit(&unit)
        .ok_or_else(|| format!("Weight unit {unit} is not supported."))?;
    Ok(Some(value * grams))
}

async fn weight_value(db: &Db, grams: Option<f64>) -> Option<gen::Weight> {
    let g = grams?;
    let unit = default_weight_unit(db).await;
    let factor = grams_per_unit(&unit)?;
    let value = (g / factor * 1000.0).round() / 1000.0;
    Some(gen::Weight {
        unit: Some(unit),
        value: Some(value),
    })
}

fn weight_to_python_round(v: f64) -> f64 {
    (v * 1000.0).round() / 1000.0
}

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------
async fn category_by_ext_ref(db: &Db, ext: &str) -> Result<Option<i32>, Error> {
    Ok(q_one(
        db,
        "SELECT id FROM product_category WHERE external_reference = $1 LIMIT 1",
        vec![ext.into()],
    )
    .await?
    .and_then(|r| r.try_get::<i32>("", "id").ok()))
}

async fn collection_by_ext_ref(db: &Db, ext: &str) -> Result<Option<i32>, Error> {
    Ok(q_one(
        db,
        "SELECT id FROM product_collection WHERE external_reference = $1 LIMIT 1",
        vec![ext.into()],
    )
    .await?
    .and_then(|r| r.try_get::<i32>("", "id").ok()))
}

async fn product_by_ext_ref(db: &Db, ext: &str) -> Result<Option<i32>, Error> {
    Ok(q_one(
        db,
        "SELECT id FROM product_product WHERE external_reference = $1 LIMIT 1",
        vec![ext.into()],
    )
    .await?
    .and_then(|r| r.try_get::<i32>("", "id").ok()))
}

async fn slug_taken(db: &Db, slug: &str, exclude: Option<i32>) -> Result<bool, Error> {
    let row = match exclude {
        Some(id) => {
            q_one(
                db,
                "SELECT 1 FROM product_product WHERE slug = $1 AND id <> $2 LIMIT 1",
                vec![slug.into(), id.into()],
            )
            .await?
        }
        None => {
            q_one(
                db,
                "SELECT 1 FROM product_product WHERE slug = $1 LIMIT 1",
                vec![slug.into()],
            )
            .await?
        }
    };
    Ok(row.is_some())
}

async fn ext_ref_taken(db: &Db, ext: &str, exclude: Option<i32>) -> Result<bool, Error> {
    let row = match exclude {
        Some(id) => {
            q_one(
                db,
                "SELECT 1 FROM product_product WHERE external_reference = $1 AND id <> $2 LIMIT 1",
                vec![ext.into(), id.into()],
            )
            .await?
        }
        None => {
            q_one(
                db,
                "SELECT 1 FROM product_product WHERE external_reference = $1 LIMIT 1",
                vec![ext.into()],
            )
            .await?
        }
    };
    Ok(row.is_some())
}

#[allow(dead_code)]
async fn generate_unique_slug(db: &Db, name: &str, exclude: Option<i32>) -> Result<String, Error> {
    let mut base = slugify(name);
    if base.is_empty() {
        base = "-".to_string();
    }
    let mut candidate = base.clone();
    let mut n = 1;
    loop {
        // pattern: ^base($|-\d+$), like Saleor's iregex lookup
        let rows = match exclude {
            Some(id) => {
                q_all(
                    db,
                    "SELECT slug FROM product_product WHERE (slug = $1 OR slug ~ $2) AND id <> $3",
                    vec![base.clone().into(), format!("^{base}-[0-9]+$").into(), id.into()],
                )
                .await?
            }
            None => {
                q_all(
                    db,
                    "SELECT slug FROM product_product WHERE slug = $1 OR slug ~ $2",
                    vec![base.clone().into(), format!("^{base}-[0-9]+$").into()],
                )
                .await?
            }
        };
        let exists = rows.iter().any(|r| {
            r.try_get::<String>("", "slug").ok().as_deref() == Some(candidate.as_str())
        });
        if !exists && !slug_taken(db, &candidate, exclude).await? {
            return Ok(candidate);
        }
        n += 1;
        candidate = format!("{base}-{n}");
    }
}

// ---------------------------------------------------------------------------
// Attribute assignment
// ---------------------------------------------------------------------------
#[derive(Debug, Clone)]
struct AttrRow {
    id: i32,
    input_type: String,
    r#type: String,
    entity_type: Option<String>,
    value_required: bool,
}

async fn load_attr(db: &Db, id: Option<i32>, ext: Option<&str>) -> Result<Option<AttrRow>, Error> {
    let row = if let Some(id) = id {
        q_one(
            db,
            "SELECT id, input_type, \"type\", entity_type, value_required FROM attribute_attribute WHERE id = $1",
            vec![id.into()],
        )
        .await?
    } else if let Some(ext) = ext {
        q_one(
            db,
            "SELECT id, input_type, \"type\", entity_type, value_required FROM attribute_attribute WHERE external_reference = $1",
            vec![ext.into()],
        )
        .await?
    } else {
        None
    };
    Ok(row.map(|r| AttrRow {
        id: r.try_get("", "id").unwrap_or(0),
        input_type: r.try_get("", "input_type").unwrap_or_default(),
        r#type: r.try_get("", "type").unwrap_or_default(),
        entity_type: r.try_get("", "entity_type").ok().flatten(),
        value_required: r.try_get("", "value_required").unwrap_or(false),
    }))
}

async fn pt_attribute_ids(db: &Db, pt_id: i32) -> Result<Vec<i32>, Error> {
    let rows = q_all(
        db,
        "SELECT attribute_id FROM attribute_attributeproduct WHERE product_type_id = $1",
        vec![pt_id.into()],
    )
    .await?;
    Ok(rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "attribute_id").ok())
        .collect())
}


async fn unique_attr_value_slug(db: &Db, attr_id: i32, base: &str) -> Result<String, Error> {
    let rows = q_all(
        db,
        "SELECT slug FROM attribute_attributevalue WHERE attribute_id = $1",
        vec![attr_id.into()],
    )
    .await?;
    let existing: std::collections::HashSet<String> = rows
        .into_iter()
        .filter_map(|r| r.try_get::<String>("", "slug").ok())
        .collect();
    if !existing.contains(base) {
        return Ok(base.to_string());
    }
    let mut i = 2;
    loop {
        let cand = format!("{}-{}", base, i);
        if !existing.contains(&cand) {
            return Ok(cand);
        }
        i += 1;
    }
}

async fn find_or_create_choice_value(
    db: &Db,
    attr_id: i32,
    value: &str,
) -> Result<Option<i32>, Error> {
    if let Some(r) = q_one(
        db,
        "SELECT id FROM attribute_attributevalue WHERE attribute_id = $1 AND (name = $2 OR slug = $2) LIMIT 1",
        vec![attr_id.into(), value.into()],
    )
    .await?
    {
        if let Ok(id) = r.try_get::<i32>("", "id") {
            return Ok(Some(id));
        }
    }
    let base = slugify(value);
    if base.is_empty() {
        return Ok(None);
    }
    let slug = unique_attr_value_slug(db, attr_id, &base).await?;
    let row = q_one(
        db,
        "INSERT INTO attribute_attributevalue (name, attribute_id, slug, sort_order, value, external_reference) VALUES ($1, $2, $3, NULL, $4, NULL) RETURNING id",
        vec![value.into(), attr_id.into(), slug.into(), String::new().into()],
    )
    .await?;
    Ok(row.and_then(|r| r.try_get::<i32>("", "id").ok()))
}

/// Insert a fresh hidden value row for a non-choice attribute and return its id.
async fn create_attr_value(
    db: &Db,
    attr_id: i32,
    name: &str,
    column: &str,
    val: SVal,
    slug_override: Option<&str>,
) -> Result<Option<i32>, Error> {
    let slug = if let Some(s) = slug_override {
        unique_attr_value_slug(db, attr_id, s).await?
    } else {
        let base = slugify(name);
        let base = if base.is_empty() { "value".to_string() } else { base };
        unique_attr_value_slug(db, attr_id, &base).await?
    };
    let cast = if column == "rich_text" { "::jsonb" } else { "" };
    let sql = format!(
        "INSERT INTO attribute_attributevalue (name, attribute_id, slug, sort_order, value, {column}) VALUES ($1, $2, $3, NULL, '', $4{cast}) RETURNING id"
    );
    let row = q_one(db, &sql, vec![name.into(), attr_id.into(), slug.into(), val]).await?;
    Ok(row.and_then(|r| r.try_get::<i32>("", "id").ok()))
}

async fn assign_product_attributes(
    db: &Db,
    pt_id: i32,
    pid: i32,
    inputs: &[gen::AttributeValueInput],
    errors: &mut Vec<gen::ProductError>,
) -> Result<(), Error> {
    if inputs.is_empty() {
        return Ok(());
    }
    let allowed = pt_attribute_ids(db, pt_id).await?;
    for inp in inputs {
        let attr_gid = inp.id.as_ref().map(|i| i.0.clone());
        let attr_id = attr_gid
            .as_deref()
            .and_then(saleor_rustify_db::catalog::parse_gid);
        if inp.id.is_some() && inp.external_reference.is_some() {
            errors.push(perr(
                "attributes",
                "Argument 'id' cannot be combined with 'externalReference'",
                gen::ProductErrorCode::REQUIRED,
            ));
            continue;
        }
        if attr_id.is_none() && inp.external_reference.is_none() {
            errors.push(perr_attrs(
                "Attribute id or external reference is required.",
                gen::ProductErrorCode::REQUIRED,
                None,
                None,
            ));
            continue;
        }
        let attr = load_attr(db, attr_id, inp.external_reference.as_deref()).await?;
        let Some(attr) = attr else {
            let label = attr_gid
                .clone()
                .or_else(|| inp.external_reference.clone())
                .unwrap_or_default();
            errors.push(perr_attrs(
                format!("Couldn't resolve to a node: {label}"),
                gen::ProductErrorCode::NOTFOUND,
                None,
                None,
            ));
            continue;
        };
        if !allowed.contains(&attr.id) {
            errors.push(perr_attrs(
                format!(
                    "Attribute {} is not assigned to this product type.",
                    crate::common::gid("Attribute", attr.id)
                ),
                gen::ProductErrorCode::ATTRIBUTECANNOTBEASSIGNED,
                Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                None,
            ));
            continue;
        }

        let mut value_ids: Vec<i32> = vec![];
        // Track existing file AttributeValue rows assigned to this (product, attr)
        // so identical file URLs are reused and replaced/cleared orphans are removed.
        let old_file_vals: Vec<(i32, Option<String>)> = if attr.input_type == "file" {
            q_all(
                db,
                "SELECT v.id, v.file_url FROM attribute_assignedproductattributevalue ap \
                 JOIN attribute_attributevalue v ON v.id = ap.value_id \
                 WHERE ap.product_id = $1 AND v.attribute_id = $2",
                vec![pid.into(), attr.id.into()],
            )
            .await?
            .into_iter()
            .filter_map(|r| {
                Some((
                    r.try_get::<i32>("", "id").ok()?,
                    r.try_get::<Option<String>>("", "file_url").ok().flatten(),
                ))
            })
            .collect()
        } else {
            vec![]
        };
        let selectable = matches!(
            attr.input_type.as_str(),
            "dropdown" | "multiselect" | "swatch"
        ) || attr.r#type == "swatch";

        if selectable {
            // Detect id+value provided simultaneously.
            let mut both_provided = false;
            if let Some(d) = inp.dropdown.as_ref() {
                if d.id.is_some() && d.value.is_some() {
                    both_provided = true;
                }
                if d.id.is_some() && d.external_reference.is_some() {
                    both_provided = true;
                }
            }
            if let Some(sw) = inp.swatch.as_ref() {
                if sw.id.is_some() && sw.value.is_some() {
                    both_provided = true;
                }
                if sw.id.is_some() && sw.external_reference.is_some() {
                    both_provided = true;
                }
            }
            if let Some(ms) = inp.multiselect.as_ref() {
                let has_id = ms.iter().any(|m| m.id.is_some());
                let has_value = ms.iter().any(|m| m.value.is_some());
                let has_ext = ms.iter().any(|m| m.external_reference.is_some());
                if has_id && has_value {
                    both_provided = true;
                }
                if has_id && has_ext {
                    both_provided = true;
                }
                for m in ms {
                    if m.id.is_some() && m.value.is_some() {
                        both_provided = true;
                    }
                    if m.id.is_some() && m.external_reference.is_some() {
                        both_provided = true;
                    }
                }
            }
            if both_provided {
                errors.push(perr_attrs(
                    "Attribute values cannot be assigned by both id and value.",
                    gen::ProductErrorCode::INVALID,
                    Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                    None,
                ));
                continue;
            }

            // Duplicate detection for multiselect.
            if attr.input_type == "multiselect" {
                let mut seen_ids = std::collections::HashSet::new();
                let mut seen_vals = std::collections::HashSet::new();
                let mut dup = false;
                if let Some(ms) = inp.multiselect.as_ref() {
                    for m in ms {
                        if let Some(i) = m.id.as_ref() {
                            if !seen_ids.insert(i.0.clone()) {
                                dup = true;
                            }
                        }
                        if let Some(v) = m.value.as_ref() {
                            if !seen_vals.insert(v.clone()) {
                                dup = true;
                            }
                        }
                        if let Some(e) = m.external_reference.as_ref() {
                            if !seen_vals.insert(e.clone()) {
                                dup = true;
                            }
                        }
                    }
                }
                if let Some(vs) = inp.values.as_ref() {
                    let mut seen = std::collections::HashSet::new();
                    for v in vs {
                        let j = &v.0;
                        let s = match j {
                            serde_json::Value::String(s) => s.clone(),
                            serde_json::Value::Number(n) => n.to_string(),
                            serde_json::Value::Bool(b) => b.to_string(),
                            serde_json::Value::Null => String::new(),
                            _ => j.to_string(),
                        };
                        if !seen.insert(s) {
                            dup = true;
                        }
                    }
                }
                if dup {
                    errors.push(perr_attrs(
                        "Duplicated attribute values are provided.",
                        gen::ProductErrorCode::DUPLICATEDINPUTITEM,
                        Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                        None,
                    ));
                    continue;
                }
            }

            // Collect id-based selected values.
            let mut id_based: Vec<i32> = vec![];
            let mut has_value = false;

            // dropdown
            if let Some(d) = inp.dropdown.as_ref() {
                if let Some(i) = d.id.as_ref() {
                    if let Some(vid) = saleor_rustify_db::catalog::parse_gid(&i.0) {
                        // validate attribute ownership
                        let ok = q_one(
                            db,
                            "SELECT 1 FROM attribute_attributevalue WHERE id = $1 AND attribute_id = $2",
                            vec![vid.into(), attr.id.into()],
                        )
                        .await?
                        .is_some();
                        if ok {
                            id_based.push(vid);
                            has_value = true;
                        } else {
                            errors.push(perr_attrs(
                                "Couldn't resolve to a node.".to_string(),
                                gen::ProductErrorCode::NOTFOUND,
                                Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                None,
                            ));
                            continue;
                        }
                    }
                } else if let Some(er) = d.external_reference.as_ref() {
                    let row = q_one(
                        db,
                        "SELECT id FROM attribute_attributevalue WHERE attribute_id = $1 AND external_reference = $2",
                        vec![attr.id.into(), er.clone().into()],
                    )
                    .await?;
                    if let Some(r) = row {
                        if let Ok(vid) = r.try_get::<i32>("", "id") {
                            id_based.push(vid);
                            has_value = true;
                        }
                    } else {
                        errors.push(perr_attrs(
                            format!("Couldn't resolve to a node: {er}"),
                            gen::ProductErrorCode::NOTFOUND,
                            Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                            None,
                        ));
                        continue;
                    }
                }
            }
            // swatch
            if let Some(sw) = inp.swatch.as_ref() {
                if let Some(i) = sw.id.as_ref() {
                    if let Some(vid) = saleor_rustify_db::catalog::parse_gid(&i.0) {
                        let ok = q_one(
                            db,
                            "SELECT 1 FROM attribute_attributevalue WHERE id = $1 AND attribute_id = $2",
                            vec![vid.into(), attr.id.into()],
                        )
                        .await?
                        .is_some();
                        if ok {
                            id_based.push(vid);
                            has_value = true;
                        } else {
                            errors.push(perr_attrs(
                                "Couldn't resolve to a node.".to_string(),
                                gen::ProductErrorCode::NOTFOUND,
                                Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                None,
                            ));
                            continue;
                        }
                    }
                } else if let Some(er) = sw.external_reference.as_ref() {
                    let row = q_one(
                        db,
                        "SELECT id FROM attribute_attributevalue WHERE attribute_id = $1 AND external_reference = $2",
                        vec![attr.id.into(), er.clone().into()],
                    )
                    .await?;
                    if let Some(r) = row {
                        if let Ok(vid) = r.try_get::<i32>("", "id") {
                            id_based.push(vid);
                            has_value = true;
                        }
                    } else {
                        errors.push(perr_attrs(
                            format!("Couldn't resolve to a node: {er}"),
                            gen::ProductErrorCode::NOTFOUND,
                            Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                            None,
                        ));
                        continue;
                    }
                }
            }
            // multiselect items
            if let Some(ms) = inp.multiselect.as_ref() {
                for m in ms {
                    if let Some(i) = m.id.as_ref() {
                        if let Some(vid) = saleor_rustify_db::catalog::parse_gid(&i.0) {
                            let ok = q_one(
                                db,
                                "SELECT 1 FROM attribute_attributevalue WHERE id = $1 AND attribute_id = $2",
                                vec![vid.into(), attr.id.into()],
                            )
                            .await?
                            .is_some();
                            if ok {
                                id_based.push(vid);
                                has_value = true;
                            } else {
                                errors.push(perr_attrs(
                                    "Couldn't resolve to a node.".to_string(),
                                    gen::ProductErrorCode::NOTFOUND,
                                    Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                    None,
                                ));
                                // break out by setting a flag? We'll continue outer
                            }
                        }
                    } else if let Some(er) = m.external_reference.as_ref() {
                        let row = q_one(
                            db,
                            "SELECT id FROM attribute_attributevalue WHERE attribute_id = $1 AND external_reference = $2",
                            vec![attr.id.into(), er.clone().into()],
                        )
                        .await?;
                        if let Some(r) = row {
                            if let Ok(vid) = r.try_get::<i32>("", "id") {
                                id_based.push(vid);
                                has_value = true;
                            }
                        } else {
                            errors.push(perr_attrs(
                                format!("Couldn't resolve to a node: {er}"),
                                gen::ProductErrorCode::NOTFOUND,
                                Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                None,
                            ));
                        }
                    }
                }
            }

            // collect value strings
            let mut raw_values: Vec<String> = vec![];
            if let Some(vs) = inp.values.as_ref() {
                for v in vs {
                    let j = &v.0;
                    let s = match j {
                        serde_json::Value::String(s) => s.clone(),
                        serde_json::Value::Number(n) => n.to_string(),
                        serde_json::Value::Bool(b) => b.to_string(),
                        serde_json::Value::Null => String::new(),
                        _ => j.to_string(),
                    };
                    raw_values.push(s);
                }
            }
            if let Some(d) = inp.dropdown.as_ref() {
                if let Some(v) = d.value.clone() {
                    raw_values.push(v);
                }
            }
            if let Some(sw) = inp.swatch.as_ref() {
                if let Some(v) = sw.value.clone() {
                    raw_values.push(v);
                }
            }
            if let Some(ms) = inp.multiselect.as_ref() {
                for m in ms {
                    if let Some(v) = m.value.clone() {
                        raw_values.push(v);
                    }
                }
            }
            if !raw_values.is_empty() {
                has_value = true;
            }

            // value required check for missing value
            if !has_value && attr.value_required {
                errors.push(perr_attrs(
                    "Attribute expects a value but none were given.",
                    gen::ProductErrorCode::REQUIRED,
                    Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                    None,
                ));
                continue;
            }

            if attr.input_type != "multiselect" && raw_values.len() + id_based.len() > 1 {
                errors.push(perr_attrs(
                    "Attribute must take only one value.",
                    gen::ProductErrorCode::INVALID,
                    Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                    None,
                ));
                continue;
            }

            for rv in raw_values {
                if rv.trim().is_empty() {
                    if attr.value_required {
                        let msg = if rv == "" {
                            "Attribute expects a value but none were given."
                        } else {
                            "Attribute values cannot be blank."
                        };
                        errors.push(perr_attrs(
                            msg.to_string(),
                            gen::ProductErrorCode::REQUIRED,
                            Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                            None,
                        ));
                    }
                    continue;
                }
                if rv.len() > 250 {
                    errors.push(perr_attrs(
                        "Attribute value length is exceeded.",
                        gen::ProductErrorCode::INVALID,
                        Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                        None,
                    ));
                    continue;
                }
                match find_or_create_choice_value(db, attr.id, &rv).await? {
                    Some(vid) => value_ids.push(vid),
                    None => {
                        // For dropdown/multiselect invalid value
                        errors.push(perr_attrs(
                            "Invalid attribute value.".to_string(),
                            gen::ProductErrorCode::INVALID,
                            Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                            None,
                        ));
                    }
                }
            }

            // push id_based
            for vid in id_based {
                value_ids.push(vid);
            }

            if !value_ids.is_empty() {
                // dedup value_ids
                let mut seen = std::collections::HashSet::new();
                value_ids.retain(|x| seen.insert(*x));
            }
        } else {
            let mut made: Option<i32> = None;
            if let Some(rt) = inp.rich_text.as_ref() {
                let plain = editorjs_plaintext(&rt.0);
                let name = if plain.trim().is_empty() {
                    crate::common::gid("Value", attr.id)
                } else {
                    plain
                };
                let slug = format!("product-{}_{}", pid, attr.id);
                made = create_attr_value(db, attr.id, &name, "rich_text", rt.0.clone().into(), Some(&slug)).await?;
            } else if let Some(pt) = inp.plain_text.as_ref() {
                let name = if pt.trim().is_empty() {
                    String::new()
                } else {
                    pt.clone()
                };
                if name.is_empty() {
                    if attr.value_required {
                        errors.push(perr_attrs(
                            "The attribute value cannot be empty.",
                            gen::ProductErrorCode::REQUIRED,
                            Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                None,
                        ));
                    }
                } else {
                    let slug = format!("product-{}_{}", pid, attr.id);
                    made = create_attr_value(db, attr.id, &name, "plain_text", pt.clone().into(), Some(&slug))
                        .await?;
                }
            } else if let Some(b) = inp.boolean {
                let name = if b { "Boolean: Yes".to_string() } else { "Boolean: No".to_string() };
                let slug = format!("{}_{}", attr.id, if b { "true" } else { "false" });
                let existing: Option<i32> = q_one(
                    db,
                    "SELECT id FROM attribute_attributevalue WHERE attribute_id = $1 AND slug = $2",
                    vec![attr.id.into(), slug.clone().into()],
                )
                .await?
                .and_then(|r| r.try_get::<i32>("", "id").ok());
                if let Some(vid) = existing {
                    made = Some(vid);
                } else {
                    made = create_attr_value(db, attr.id, &name, "boolean", b.into(), Some(&slug)).await?;
                }
            } else if let Some(dt) = inp.date_time.or(inp.date) {
                let name = dt.to_rfc3339();
                made = create_attr_value(
                    db,
                    attr.id,
                    &name,
                    "date_time",
                    dt.naive_utc().into(),
                    None,
                )
                .await?;
            } else if let Some(num) = inp.numeric.as_ref() {
                let text_owned = match num {
                    serde_json::Value::String(s) => s.trim().to_string(),
                    serde_json::Value::Number(n) => n.to_string(),
                    other => other.to_string(),
                };
                let text = text_owned.as_str();
                match text.parse::<f64>() {
                    Ok(n) => {
                        let slug = format!("product-{}_{}", pid, attr.id);
                        let existing: Option<i32> = q_one(
                            db,
                            "SELECT id FROM attribute_attributevalue WHERE attribute_id = $1 AND slug = $2",
                            vec![attr.id.into(), slug.clone().into()],
                        )
                        .await?
                        .and_then(|r| r.try_get::<i32>("", "id").ok());
                        if let Some(vid) = existing {
                            let _ = exec(
                                db,
                                "UPDATE attribute_attributevalue SET name = $1, numeric = $2 WHERE id = $3",
                                vec![text.into(), n.into(), vid.into()],
                            )
                            .await;
                            made = Some(vid);
                        } else {
                            let row = q_one(
                                db,
                                "INSERT INTO attribute_attributevalue (name, attribute_id, slug, sort_order, value, numeric) VALUES ($1, $2, $3, NULL, '', $4) RETURNING id",
                                vec![text.into(), attr.id.into(), slug.into(), n.into()],
                            )
                            .await?;
                            made = row.and_then(|r| r.try_get::<i32>("", "id").ok());
                        }
                    }
                    Err(_) => errors.push(perr_attrs(
                        "Value must be numeric.",
                        gen::ProductErrorCode::INVALID,
                        Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                None,
                    )),
                }
            } else if let Some(f) = inp.file.as_ref() {
                if f.trim().is_empty() {
                    if attr.value_required {
                        errors.push(perr_attrs(
                            "The attribute value cannot be empty.",
                            gen::ProductErrorCode::REQUIRED,
                            Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                            None,
                        ));
                    }
                } else if let Some((existing_id, _)) = old_file_vals
                    .iter()
                    .find(|(_, u)| u.as_deref() == Some(f.as_str()))
                {
                    made = Some(*existing_id);
                } else {
                    let name = f.rsplit('/').next().unwrap_or(f).to_string();
                    let row = q_one(
                        db,
                        "INSERT INTO attribute_attributevalue (name, attribute_id, slug, value, file_url, content_type) VALUES ($1, $2, $3, '', $4, $5) RETURNING id",
                        vec![
                            name.clone().into(),
                            attr.id.into(),
                            unique_attr_value_slug(db, attr.id, &slugify(&name)).await?.into(),
                            f.clone().into(),
                            inp.content_type.clone().into(),
                        ],
                    )
                    .await?;
                    made = row.and_then(|r| r.try_get::<i32>("", "id").ok());
                }
            } else if attr.input_type == "file" {
                if attr.value_required {
                    errors.push(perr_attrs(
                        "The attribute value cannot be empty.",
                        gen::ProductErrorCode::REQUIRED,
                        Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                        None,
                    ));
                }
            } else if let Some(vs) = inp.values.as_ref() {
                // plain list of values for non-selectable attribute
                if let Some(v) = vs.first() {
                    let vstr = {
                        let j = &v.0;
                        match j {
                            serde_json::Value::String(s) => s.clone(),
                            serde_json::Value::Number(n) => n.to_string(),
                            serde_json::Value::Bool(b) => b.to_string(),
                            serde_json::Value::Null => String::new(),
                            _ => j.to_string(),
                        }
                    };
                    if !vstr.trim().is_empty() {
                        if attr.input_type == "numeric" {
                            let text = vstr.trim();
                            match text.parse::<f64>() {
                                Ok(n) => {
                                    let base = format!("product-{}_{}", pid, attr.id);
                                    let slug = unique_attr_value_slug(db, attr.id, &base).await?;
                                    let existing: Option<i32> = q_one(
                                        db,
                                        "SELECT id FROM attribute_attributevalue WHERE attribute_id = $1 AND slug = $2",
                                        vec![attr.id.into(), slug.clone().into()],
                                    )
                                    .await?
                                    .and_then(|r| r.try_get::<i32>("", "id").ok());
                                    if let Some(vid) = existing {
                                        let _ = exec(
                                            db,
                                            "UPDATE attribute_attributevalue SET name = $1, numeric = $2 WHERE id = $3",
                                            vec![text.into(), n.into(), vid.into()],
                                        )
                                        .await;
                                        made = Some(vid);
                                    } else {
                                        let row = q_one(
                                            db,
                                            "INSERT INTO attribute_attributevalue (name, attribute_id, slug, sort_order, value, numeric) VALUES ($1, $2, $3, NULL, '', $4) RETURNING id",
                                            vec![text.into(), attr.id.into(), slug.into(), n.into()],
                                        )
                                        .await?;
                                        made = row.and_then(|r| r.try_get::<i32>("", "id").ok());
                                    }
                                }
                                Err(_) => errors.push(perr_attrs(
                                    "Value must be numeric.",
                                    gen::ProductErrorCode::INVALID,
                                    Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                    None,
                                )),
                            }
                        } else {
                            made = create_attr_value(db, attr.id, &vstr, "plain_text", vstr.clone().into(), None).await?;
                        }
                    } else if attr.value_required {
                        errors.push(perr_attrs(
                            "The attribute value cannot be empty.",
                            gen::ProductErrorCode::REQUIRED,
                            Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                None,
                        ));
                    }
                }
            } else if inp.reference.is_some() || inp.references.is_some() {
                let ids: Vec<String> = match (&inp.reference, &inp.references) {
                    (Some(r), _) => vec![r.0.clone()],
                    (_, Some(rs)) => rs.iter().map(|i| i.0.clone()).collect(),
                    _ => vec![],
                };
                let mut col = "reference_product_id";
                if let Some(et) = attr.entity_type.as_deref() {
                    col = match et {
                        "Product" => "reference_product_id",
                        "ProductVariant" => "reference_variant_id",
                        "Page" => "reference_page_id",
                        "Category" => "reference_category_id",
                        "Collection" => "reference_collection_id",
                        _ => "reference_product_id",
                    };
                }
                if ids.is_empty() && attr.value_required {
                    errors.push(perr_attrs(
                        "The attribute value cannot be empty.",
                        gen::ProductErrorCode::REQUIRED,
                        Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                        None,
                    ));
                }
                for gid in ids {
                    if let Some(ref_id) = saleor_rustify_db::catalog::parse_gid(&gid) {
                        let expected_gid_type = match attr.entity_type.as_deref() {
                            Some("Product") => "Product",
                            Some("ProductVariant") => "ProductVariant",
                            Some("Page") => "Page",
                            Some("Category") => "Category",
                            Some("Collection") => "Collection",
                            _ => "",
                        };
                        let actual_gid_type = crate::common::split_gid(&gid).map(|(t, _)| t).unwrap_or_default();
                        if !expected_gid_type.is_empty() && actual_gid_type != expected_gid_type {
                            errors.push(perr_attrs(
                                "Invalid reference type.".to_string(),
                                gen::ProductErrorCode::INVALID,
                                Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                None,
                            ));
                            continue;
                        }
                        let exists = match attr.entity_type.as_deref() {
                            Some("Product") => q_one(db, "SELECT 1 FROM product_product WHERE id = $1", vec![ref_id.into()]).await?.is_some(),
                            Some("ProductVariant") => q_one(db, "SELECT 1 FROM product_productvariant WHERE id = $1", vec![ref_id.into()]).await?.is_some(),
                            Some("Page") => q_one(db, "SELECT 1 FROM page_page WHERE id = $1", vec![ref_id.into()]).await?.is_some(),
                            Some("Category") => q_one(db, "SELECT 1 FROM product_category WHERE id = $1", vec![ref_id.into()]).await?.is_some(),
                            Some("Collection") => q_one(db, "SELECT 1 FROM product_collection WHERE id = $1", vec![ref_id.into()]).await?.is_some(),
                            _ => true,
                        };
                        if !exists {
                            errors.push(perr_attrs(
                                "Invalid reference type.".to_string(),
                                gen::ProductErrorCode::INVALID,
                                Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                None,
                            ));
                            continue;
                        }
                        // available choices restriction
                        let restricted = match attr.entity_type.as_deref() {
                            Some("Product") => {
                                let allowed_rows = q_all(
                                    db,
                                    "SELECT producttype_id FROM attribute_attribute_reference_product_types WHERE attribute_id = $1",
                                    vec![attr.id.into()],
                                )
                                .await?;
                                let allowed: Vec<i32> = allowed_rows
                                    .into_iter()
                                    .filter_map(|r| r.try_get::<i32>("", "producttype_id").ok())
                                    .collect();
                                if allowed.is_empty() {
                                    false
                                } else {
                                    let pt: Option<i32> = q_one(
                                        db,
                                        "SELECT product_type_id FROM product_product WHERE id = $1",
                                        vec![ref_id.into()],
                                    )
                                    .await?
                                    .and_then(|r| r.try_get::<i32>("", "product_type_id").ok());
                                    !pt.map(|p| allowed.contains(&p)).unwrap_or(false)
                                }
                            }
                            Some("ProductVariant") => {
                                let allowed_rows = q_all(
                                    db,
                                    "SELECT producttype_id FROM attribute_attribute_reference_product_types WHERE attribute_id = $1",
                                    vec![attr.id.into()],
                                )
                                .await?;
                                let allowed: Vec<i32> = allowed_rows
                                    .into_iter()
                                    .filter_map(|r| r.try_get::<i32>("", "producttype_id").ok())
                                    .collect();
                                if allowed.is_empty() {
                                    false
                                } else {
                                    let pt: Option<i32> = q_one(
                                        db,
                                        "SELECT p.product_type_id FROM product_productvariant v JOIN product_product p ON p.id = v.product_id WHERE v.id = $1",
                                        vec![ref_id.into()],
                                    )
                                    .await?
                                    .and_then(|r| r.try_get::<i32>("", "product_type_id").ok());
                                    !pt.map(|p| allowed.contains(&p)).unwrap_or(false)
                                }
                            }
                            Some("Page") => {
                                let allowed_rows = q_all(
                                    db,
                                    "SELECT pagetype_id FROM attribute_attribute_reference_page_types WHERE attribute_id = $1",
                                    vec![attr.id.into()],
                                )
                                .await?;
                                let allowed: Vec<i32> = allowed_rows
                                    .into_iter()
                                    .filter_map(|r| r.try_get::<i32>("", "pagetype_id").ok())
                                    .collect();
                                if allowed.is_empty() {
                                    false
                                } else {
                                    let pt: Option<i32> = q_one(
                                        db,
                                        "SELECT page_type_id FROM page_page WHERE id = $1",
                                        vec![ref_id.into()],
                                    )
                                    .await?
                                    .and_then(|r| r.try_get::<i32>("", "page_type_id").ok());
                                    !pt.map(|p| allowed.contains(&p)).unwrap_or(false)
                                }
                            }
                            _ => false,
                        };
                        if restricted {
                            errors.push(perr_attrs(
                                "Invalid reference, must be an object from available choices defined by reference types on attribute.".to_string(),
                                gen::ProductErrorCode::INVALID,
                                Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                                None,
                            ));
                            continue;
                        }
                        let name = match attr.entity_type.as_deref() {
                            Some("Product") => q_one(db, "SELECT name FROM product_product WHERE id = $1", vec![ref_id.into()]).await?.and_then(|r| r.try_get::<String>("", "name").ok()).unwrap_or_else(|| crate::common::gid("Value", ref_id)),
                            Some("ProductVariant") => q_one(db, "SELECT p.name || ': ' || v.name AS name FROM product_productvariant v JOIN product_product p ON p.id = v.product_id WHERE v.id = $1", vec![ref_id.into()]).await?.and_then(|r| r.try_get::<String>("", "name").ok()).unwrap_or_else(|| crate::common::gid("Value", ref_id)),
                            Some("Page") => q_one(db, "SELECT title FROM page_page WHERE id = $1", vec![ref_id.into()]).await?.and_then(|r| r.try_get::<String>("", "title").ok()).unwrap_or_else(|| crate::common::gid("Value", ref_id)),
                            Some("Category") => q_one(db, "SELECT name FROM product_category WHERE id = $1", vec![ref_id.into()]).await?.and_then(|r| r.try_get::<String>("", "name").ok()).unwrap_or_else(|| crate::common::gid("Value", ref_id)),
                            Some("Collection") => q_one(db, "SELECT name FROM product_collection WHERE id = $1", vec![ref_id.into()]).await?.and_then(|r| r.try_get::<String>("", "name").ok()).unwrap_or_else(|| crate::common::gid("Value", ref_id)),
                            _ => crate::common::gid("Value", ref_id),
                        };
                        let slug = format!("{}_{}", pid, ref_id);
                        if let Some(vid) =
                            create_attr_value(db, attr.id, &name, col, ref_id.into(), Some(&slug)).await?
                        {
                            value_ids.push(vid);
                        }
                    }
                }
                made = None;
            } else if attr.value_required {
                errors.push(perr_attrs(
                    "The attribute value cannot be empty.",
                    gen::ProductErrorCode::REQUIRED,
                    Some(vec![ID(crate::common::gid("Attribute", attr.id))]),
                None,
                ));
            }

            if let Some(m) = made {
                value_ids.push(m);
            }
        }

        // Replace or clear existing assignment for this attribute.
        exec(
            db,
            "DELETE FROM attribute_assignedproductattributevalue WHERE product_id = $1 AND value_id IN (SELECT id FROM attribute_attributevalue WHERE attribute_id = $2)",
            vec![pid.into(), attr.id.into()],
        )
        .await?;
        for (i, vid) in value_ids.iter().enumerate() {
            exec(
                db,
                "INSERT INTO attribute_assignedproductattributevalue (sort_order, value_id, product_id) VALUES ($1, $2, $3)",
                vec![(i as i32).into(), (*vid).into(), pid.into()],
            )
            .await?;
        }
        // Delete orphaned file-type AttributeValue rows no longer referenced anywhere.
        for (old_id, _) in old_file_vals {
            if !value_ids.contains(&old_id) {
                let still_used = q_one(
                    db,
                    "SELECT 1 FROM attribute_assignedproductattributevalue WHERE value_id = $1 \
                     UNION ALL SELECT 1 FROM attribute_assignedvariantattributevalue WHERE value_id = $1 \
                     UNION ALL SELECT 1 FROM attribute_assignedpageattributevalue WHERE value_id = $1 \
                     UNION ALL SELECT 1 FROM attribute_assigneduserattributevalue WHERE value_id = $1 \
                     LIMIT 1",
                    vec![old_id.into()],
                )
                .await?
                .is_some();
                if !still_used {
                    exec(
                        db,
                        "DELETE FROM attribute_attributevaluetranslation WHERE attribute_value_id = $1",
                        vec![old_id.into()],
                    )
                    .await?;
                    exec(
                        db,
                        "DELETE FROM attribute_attributevalue WHERE id = $1",
                        vec![old_id.into()],
                    )
                    .await?;
                }
            }
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Product payload
// ---------------------------------------------------------------------------
pub(crate) async fn product_payload(db: &Db, pid: i32) -> Result<Option<gen::Product>, Error> {
    let Some(r) = q_one(
        db,
        "SELECT id, name, slug, description::text AS description, seo_title, seo_description, rating, product_type_id, category_id, external_reference, weight, metadata::text AS metadata, private_metadata::text AS private_metadata, updated_at, created_at FROM product_product WHERE id = $1",
        vec![pid.into()],
    )
    .await?
    else {
        return Ok(None);
    };
    let name: String = r.try_get("", "name").unwrap_or_default();
    let slug: String = r.try_get("", "slug").unwrap_or_default();
    let description: Option<String> = r.try_get("", "description").ok().flatten();
    let seo_title: Option<String> = r.try_get("", "seo_title").ok().flatten();
    let seo_description: Option<String> = r.try_get("", "seo_description").ok().flatten();
    let rating: Option<f64> = r.try_get("", "rating").ok().flatten();
    let external_reference: Option<String> = r.try_get("", "external_reference").ok().flatten();
    let weight_grams: Option<f64> = r.try_get("", "weight").ok().flatten();
    let metadata_raw: Option<String> = r.try_get("", "metadata").ok().flatten();
    let private_raw: Option<String> = r.try_get("", "private_metadata").ok().flatten();
    let updated_at: Option<chrono::DateTime<chrono::Utc>> = r
        .try_get("", "updated_at")
        .ok()
        .flatten()
        .map(|d: chrono::DateTime<chrono::FixedOffset>| d.with_timezone(&chrono::Utc));
    let created: Option<chrono::DateTime<chrono::Utc>> = r
        .try_get("", "created_at")
        .ok()
        .flatten()
        .map(|d: chrono::DateTime<chrono::FixedOffset>| d.with_timezone(&chrono::Utc));
    let pt_id: i32 = r.try_get("", "product_type_id").unwrap_or(0);
    let cat_id: Option<i32> = r.try_get("", "category_id").ok().flatten();

    let metadata: serde_json::Value = metadata_raw
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(serde_json::Value::Null);
    let private_metadata: serde_json::Value = private_raw
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or(serde_json::Value::Null);

    // product type
    let product_type = match q_one(
        db,
        "SELECT id, name, slug, has_variants FROM product_producttype WHERE id = $1",
        vec![pt_id.into()],
    )
    .await?
    {
        Some(r) => {
            let mut t = crate::metadata::lit_product_type(
                crate::common::gid("ProductType", pt_id),
                vec![],
                vec![],
            );
            t.name = r.try_get("", "name").ok();
            t.slug = r.try_get("", "slug").ok();
            t.has_variants = r.try_get("", "has_variants").ok();
            Some(t)
        }
        None => None,
    };
    // category
    let category = match cat_id {
        Some(cid) => {
            match q_one(
                db,
                "SELECT id, name, slug FROM product_category WHERE id = $1",
                vec![cid.into()],
            )
            .await?
            {
                Some(r) => {
                    let mut c = crate::metadata::lit_category(
                        crate::common::gid("Category", cid),
                        vec![],
                        vec![],
                    );
                    c.name = r.try_get("", "name").ok();
                    c.slug = r.try_get("", "slug").ok();
                    Some(c)
                }
                None => None,
            }
        }
        None => None,
    };
    // collections
    let coll_rows = q_all(
        db,
        "SELECT c.id, c.name, c.slug FROM product_collectionproduct cp JOIN product_collection c ON c.id = cp.collection_id WHERE cp.product_id = $1 ORDER BY c.id",
        vec![pid.into()],
    )
    .await?;
    let collections: Vec<gen::Collection> = coll_rows
        .into_iter()
        .filter_map(|r| {
            let cid: i32 = r.try_get("", "id").ok()?;
            let mut c = crate::metadata::lit_collection(
                crate::common::gid("Collection", cid),
                vec![],
                vec![],
            );
            c.name = r.try_get("", "name").ok();
            c.slug = r.try_get("", "slug").ok();
            Some(c)
        })
        .collect();
    // attributes (SelectedAttribute): include every attribute assigned to the
    // product type, with an empty value list when nothing is assigned.
    let pt_attr_rows = q_all(
        db,
        "SELECT attribute_id FROM attribute_attributeproduct WHERE product_type_id = $1 ORDER BY sort_order NULLS LAST, id",
        vec![pt_id.into()],
    )
    .await?;
    let pt_attr_ids: Vec<i32> = pt_attr_rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "attribute_id").ok())
        .collect();

    // attribute metadata
    let mut attr_meta: std::collections::HashMap<i32, (Option<String>, Option<String>, Option<String>)> =
        std::collections::HashMap::new();
    if !pt_attr_ids.is_empty() {
        // fetch in one query
        let placeholders: Vec<String> = (1..=pt_attr_ids.len()).map(|i| format!("${}", i)).collect();
        let sql = format!(
            "SELECT id, name, slug, input_type FROM attribute_attribute WHERE id IN ({})",
            placeholders.join(",")
        );
        let mut params: Vec<SVal> = vec![];
        for id in &pt_attr_ids {
            params.push((*id).into());
        }
        let meta_rows = q_all(db, &sql, params).await?;
        for r in meta_rows {
            if let Ok(id) = r.try_get::<i32>("", "id") {
                attr_meta.insert(
                    id,
                    (
                        r.try_get("", "name").ok(),
                        r.try_get("", "slug").ok(),
                        r.try_get("", "input_type").ok(),
                    ),
                );
            }
        }
    }

    let attr_rows = q_all(
        db,
        "SELECT ap.sort_order, v.id AS vid, v.name AS vname, v.slug AS vslug, v.value AS vvalue, v.rich_text::text AS vrich, v.plain_text AS vplain, v.boolean AS vbool, v.date_time AS vdatetime, v.file_url AS vfile, v.content_type AS vctype, v.reference_product_id AS vprod, v.reference_variant_id AS vvar, v.reference_page_id AS vpage, v.reference_category_id AS vcat, v.reference_collection_id AS vcoll, a.id AS aid, a.name AS aname, a.slug AS aslug, a.input_type AS ainput FROM attribute_assignedproductattributevalue ap JOIN attribute_attributevalue v ON v.id = ap.value_id JOIN attribute_attribute a ON a.id = v.attribute_id WHERE ap.product_id = $1 ORDER BY ap.sort_order NULLS LAST, ap.id",
        vec![pid.into()],
    )
    .await?;
    // assigned values grouped by attribute
    let mut values_by_attr: std::collections::HashMap<i32, Vec<gen::AttributeValue>> =
        std::collections::HashMap::new();
    for r in attr_rows {
        let aid: i32 = match r.try_get("", "aid") {
            Ok(v) => v,
            Err(_) => continue,
        };
        let vid: i32 = r.try_get("", "vid").unwrap_or(0);
        let mut av = crate::metadata::lit_attribute_value(
            crate::common::gid("AttributeValue", vid),
            vec![],
            vec![],
        );
        av.name = r.try_get("", "vname").ok();
        av.slug = r.try_get("", "vslug").ok();
        let vval: Option<String> = r.try_get("", "vvalue").ok();
        if let Some(v) = vval.filter(|s| !s.is_empty()) {
            av.value = Some(v);
        }
        av.plain_text = r.try_get("", "vplain").ok().flatten();
        av.boolean = r.try_get("", "vbool").ok().flatten();
        av.date_time = r
            .try_get::<Option<chrono::DateTime<chrono::FixedOffset>>>("", "vdatetime")
            .ok()
            .flatten()
            .map(|d| d.with_timezone(&chrono::Utc));
        av.date = av.date_time;
        if let Some(rich) = r.try_get::<Option<String>>("", "vrich").ok().flatten() {
            if rich != "null" {
                av.rich_text = Some(gen::GenJSONString(rich));
            }
        }
        if let Some(furl) = r.try_get::<String>("", "vfile").ok().filter(|s| !s.is_empty()) {
            av.file = Some(gen::File {
                url: Some(crate::common::media_url(&furl)),
                content_type: r.try_get("", "vctype").ok().flatten(),
            });
        }
        let ref_gid = if let Some(id) = r.try_get::<Option<i32>>("", "vprod").ok().flatten() {
            Some(crate::common::gid("Product", id))
        } else if let Some(id) = r.try_get::<Option<i32>>("", "vvar").ok().flatten() {
            Some(crate::common::gid("ProductVariant", id))
        } else if let Some(id) = r.try_get::<Option<i32>>("", "vpage").ok().flatten() {
            Some(crate::common::gid("Page", id))
        } else if let Some(id) = r.try_get::<Option<i32>>("", "vcat").ok().flatten() {
            Some(crate::common::gid("Category", id))
        } else if let Some(id) = r.try_get::<Option<i32>>("", "vcoll").ok().flatten() {
            Some(crate::common::gid("Collection", id))
        } else {
            None
        };
        av.reference = ref_gid.map(ID);
        values_by_attr.entry(aid).or_default().push(av);
    }

    let mut attrs: Vec<gen::SelectedAttribute> = vec![];
    for aid in pt_attr_ids {
        let meta = attr_meta.get(&aid);
        let mut a = crate::metadata::lit_attribute(
            crate::common::gid("Attribute", aid),
            vec![],
            vec![],
        );
        if let Some((n, sl, it)) = meta {
            a.name = n.clone();
            a.slug = sl.clone();
            a.input_type = it.clone();
        }
        attrs.push(gen::SelectedAttribute {
            attribute: Some(a),
            values: values_by_attr.remove(&aid).unwrap_or_default(),
        });
    }

    // variants (minimal for `variants { name }` and productVariants edges)
    let var_rows = q_all(
        db,
        "SELECT id, name, sku FROM product_productvariant WHERE product_id = $1 ORDER BY id",
        vec![pid.into()],
    )
    .await?;
    let variants: Vec<gen::ProductVariant> = var_rows
        .into_iter()
        .filter_map(|r| {
            let vid: i32 = r.try_get("", "id").ok()?;
            let mut v = crate::metadata::lit_product_variant(
                crate::common::gid("ProductVariant", vid),
                vec![],
                vec![],
            );
            v.name = r.try_get("", "name").ok();
            v.sku = r.try_get("", "sku").ok();
            Some(v)
        })
        .collect();

    let tax_class = match q_one(
        db,
        "SELECT tc.id, tc.name FROM product_product p JOIN product_producttype pt ON pt.id = p.product_type_id LEFT JOIN tax_taxclass tc ON tc.id = COALESCE(p.tax_class_id, pt.tax_class_id) WHERE p.id = $1",
        vec![pid.into()],
    )
    .await?
    {
        Some(r) => r.try_get::<Option<i32>>("", "id").ok().flatten().map(|tcid| {
            let mut t = crate::metadata::lit_tax_class(
                crate::common::gid("TaxClass", tcid),
                vec![],
                vec![],
            );
            t.name = r.try_get("", "name").ok();
            t
        }),
        None => None,
    };

    Ok(Some(gen::Product {
        id: Some(ID(crate::common::gid("Product", pid))),
        private_metadata: crate::common::json_to_metadata_items(&private_metadata),
        metadata: crate::common::json_to_metadata_items(&metadata),
        seo_title,
        seo_description,
        name: Some(name),
        description: description.map(gen::GenJSONString),
        product_type,
        slug: Some(slug),
        category,
        created,
        updated_at,
        weight: weight_value(db, weight_grams).await,
        default_variant: variants.first().cloned(),
        rating,
        is_available: None,
        attributes: attrs,
        channel_listings: vec![],
        media: vec![],
        collections,
        available_for_purchase_at: None,
        is_available_for_purchase: None,
        tax_class,
        variants: Some(variants),
        external_reference,
    }))
}

// ---------------------------------------------------------------------------
// Assigned attributes (Product.assignedAttributes)
// ---------------------------------------------------------------------------
pub(crate) async fn assigned_attributes(
    db: &Db,
    pid: i32,
    limit: Option<i32>,
) -> Result<Vec<gen::AssignedAttribute>, Error> {
    // product type of this product
    let pt_id: i32 = match q_one(db, "SELECT product_type_id FROM product_product WHERE id = $1", vec![pid.into()]).await? {
        Some(r) => r.try_get("", "product_type_id").unwrap_or(0),
        None => 0,
    };

    // all attributes of the product type, in order
    let pt_attr_rows = if pt_id > 0 {
        q_all(db, "SELECT attribute_id FROM attribute_attributeproduct WHERE product_type_id = $1 ORDER BY sort_order NULLS LAST, id", vec![pt_id.into()]).await?
    } else {
        vec![]
    };
    let pt_attr_ids: Vec<i32> = pt_attr_rows.into_iter().filter_map(|r| r.try_get::<i32>("", "attribute_id").ok()).collect();

    // assigned value rows
    let rows = q_all(
        db,
        "SELECT v.id AS vid, v.name AS vname, v.slug AS vslug, v.value AS vvalue, v.rich_text::text AS vrich, v.plain_text AS vplain, v.boolean AS vbool, v.date_time AS vdatetime, v.numeric AS vnumeric, v.file_url AS vfile, v.content_type AS vctype, v.reference_product_id AS vprod, v.reference_variant_id AS vvar, v.reference_page_id AS vpage, v.reference_category_id AS vcat, v.reference_collection_id AS vcoll, pp.slug AS vpage_slug, pr.slug AS vprod_slug, pv.sku AS vvar_sku, pc.slug AS vcat_slug, pcol.slug AS vcoll_slug, a.id AS aid, a.name AS aname, a.slug AS aslug, a.input_type AS ainput, a.\"type\" AS atype, a.entity_type AS aentity FROM attribute_assignedproductattributevalue ap JOIN attribute_attributevalue v ON v.id = ap.value_id JOIN attribute_attribute a ON a.id = v.attribute_id LEFT JOIN page_page pp ON pp.id = v.reference_page_id LEFT JOIN product_product pr ON pr.id = v.reference_product_id LEFT JOIN product_productvariant pv ON pv.id = v.reference_variant_id LEFT JOIN product_category pc ON pc.id = v.reference_category_id LEFT JOIN product_collection pcol ON pcol.id = v.reference_collection_id WHERE ap.product_id = $1 ORDER BY ap.sort_order NULLS LAST, ap.id",
        vec![pid.into()],
    )
    .await?;

    assigned_attributes_for(db, pt_attr_ids, rows, limit).await
}

pub(crate) async fn variant_assigned_attributes(
    db: &Db,
    vid: i32,
    limit: Option<i32>,
    variant_selection: Option<gen::VariantAttributeScope>,
) -> Result<Vec<gen::AssignedAttribute>, Error> {
    let pt_id: i32 = match q_one(
        db,
        "SELECT p.product_type_id FROM product_productvariant pv JOIN product_product p ON p.id = pv.product_id WHERE pv.id = $1",
        vec![vid.into()],
    )
    .await?
    {
        Some(r) => r.try_get("", "product_type_id").unwrap_or(0),
        None => 0,
    };

    let scope_sql = match variant_selection {
        Some(gen::VariantAttributeScope::VARIANTSELECTION) => " AND variant_selection = TRUE",
        Some(gen::VariantAttributeScope::NOTVARIANTSELECTION) => " AND variant_selection = FALSE",
        _ => "",
    };
    let pt_attr_rows = if pt_id > 0 {
        let sql = format!(
            "SELECT attribute_id FROM attribute_attributevariant WHERE product_type_id = $1{scope_sql} ORDER BY sort_order NULLS LAST, id"
        );
        q_all(db, &sql, vec![pt_id.into()]).await?
    } else {
        vec![]
    };
    let pt_attr_ids: Vec<i32> = pt_attr_rows
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "attribute_id").ok())
        .collect();

    let rows = q_all(
        db,
        "SELECT v.id AS vid, v.name AS vname, v.slug AS vslug, v.value AS vvalue, v.rich_text::text AS vrich, v.plain_text AS vplain, v.boolean AS vbool, v.date_time AS vdatetime, v.numeric AS vnumeric, v.file_url AS vfile, v.content_type AS vctype, v.reference_product_id AS vprod, v.reference_variant_id AS vvar, v.reference_page_id AS vpage, v.reference_category_id AS vcat, v.reference_collection_id AS vcoll, pp.slug AS vpage_slug, pr.slug AS vprod_slug, pv.sku AS vvar_sku, pc.slug AS vcat_slug, pcol.slug AS vcoll_slug, a.id AS aid, a.name AS aname, a.slug AS aslug, a.input_type AS ainput, a.\"type\" AS atype, a.entity_type AS aentity FROM attribute_assignedvariantattributevalue av JOIN attribute_assignedvariantattribute ava ON ava.id = av.assignment_id JOIN attribute_attributevalue v ON v.id = av.value_id JOIN attribute_attribute a ON a.id = v.attribute_id LEFT JOIN page_page pp ON pp.id = v.reference_page_id LEFT JOIN product_product pr ON pr.id = v.reference_product_id LEFT JOIN product_productvariant pv ON pv.id = v.reference_variant_id LEFT JOIN product_category pc ON pc.id = v.reference_category_id LEFT JOIN product_collection pcol ON pcol.id = v.reference_collection_id WHERE ava.variant_id = $1 ORDER BY av.sort_order NULLS LAST, av.id",
        vec![vid.into()],
    )
    .await?;

    let allowed: Option<std::collections::HashSet<i32>> = match variant_selection {
        Some(gen::VariantAttributeScope::VARIANTSELECTION)
        | Some(gen::VariantAttributeScope::NOTVARIANTSELECTION) => {
            Some(pt_attr_ids.iter().copied().collect())
        }
        _ => None,
    };
    let filtered_rows = match allowed {
        Some(set) => rows
            .into_iter()
            .filter(|r| r.try_get::<i32>("", "aid").map(|id| set.contains(&id)).unwrap_or(false))
            .collect(),
        None => rows,
    };
    assigned_attributes_for(db, pt_attr_ids, filtered_rows, limit).await
}

async fn assigned_attributes_for(
    db: &Db,
    pt_attr_ids: Vec<i32>,
    rows: Vec<sea_orm::QueryResult>,
    limit: Option<i32>,
) -> Result<Vec<gen::AssignedAttribute>, Error> {
    let lim = limit.unwrap_or(100).max(0) as usize;

    // group rows by attribute
    let mut groups: std::collections::HashMap<i32, Vec<sea_orm::QueryResult>> = std::collections::HashMap::new();
    let mut group_order: Vec<i32> = vec![];
    for r in rows {
        let aid: i32 = match r.try_get("", "aid") { Ok(v) => v, Err(_) => continue };
        if !groups.contains_key(&aid) { group_order.push(aid); }
        groups.entry(aid).or_default().push(r);
    }

    // metadata for all attributes (assigned or not)
    let mut meta: std::collections::HashMap<i32, (Option<String>, Option<String>, Option<String>, Option<String>)> = std::collections::HashMap::new();
    let all_ids: Vec<i32> = if pt_attr_ids.is_empty() { group_order.clone() } else { pt_attr_ids.clone() };
    if !all_ids.is_empty() {
        let placeholders: Vec<String> = (1..=all_ids.len()).map(|i| format!("${}", i)).collect();
        let sql = format!("SELECT id, name, slug, input_type, entity_type FROM attribute_attribute WHERE id IN ({})", placeholders.join(","));
        let mut params: Vec<SVal> = vec![];
        for id in &all_ids { params.push((*id).into()); }
        let meta_rows = q_all(db, &sql, params).await?;
        for r in meta_rows {
            if let Ok(id) = r.try_get::<i32>("", "id") {
                meta.insert(id, (
                    r.try_get("", "name").ok(),
                    r.try_get("", "slug").ok(),
                    r.try_get("", "input_type").ok(),
                    r.try_get::<String>("", "entity_type").ok(),
                ));
            }
        }
    }

    // iterate over attribute list (product type order, or assigned order fallback)
    let iter_ids: Vec<i32> = if pt_attr_ids.is_empty() { group_order.clone() } else { pt_attr_ids.clone() };

    let mut out = vec![];
    for aid in iter_ids.into_iter().take(lim) {
        let (aname, aslug, ainput, aentity) = meta.get(&aid).cloned().unwrap_or((None, None, None, None));
        let input_type = ainput.clone().unwrap_or_default();
        let entity_type = aentity;

        let mut attr = crate::metadata::lit_attribute(
            crate::common::gid("Attribute", aid),
            vec![],
            vec![],
        );
        attr.name = aname;
        attr.slug = aslug;
        attr.input_type = ainput.map(|s| s.to_uppercase().replace('-', "_"));
        attr.entity_type = entity_type.as_deref().map(|raw| match raw.trim() {
            "ProductVariant" | "Productvariant" | "product-variant" | "product_variant" => {
                "PRODUCT_VARIANT".into()
            }
            "Page" | "page" => "PAGE".into(),
            "Product" | "product" => "PRODUCT".into(),
            "Category" | "category" => "CATEGORY".into(),
            "Collection" | "collection" => "COLLECTION".into(),
            other => other.to_uppercase().replace('-', "_"),
        });

        let grp = groups.get(&aid);
        let first = grp.and_then(|g| g.first());

        let node = match input_type.as_str() {
            "swatch" => {
                let r = first;
                let hex: Option<String> = r.and_then(|x| x.try_get::<Option<String>>("", "vvalue").ok().flatten()).filter(|s| !s.is_empty());
                let file_url: Option<String> = r.and_then(|x| x.try_get("", "vfile").ok().flatten());
                let file = file_url.map(|f| gen::File {
                    url: Some(crate::common::media_url(&f)),
                    content_type: r.and_then(|x| x.try_get("", "vctype").ok().flatten()),
                });
                gen::AssignedAttribute::AssignedSwatchAttribute(gen::AssignedSwatchAttribute {
                    attribute: Some(attr),
                    value: r.map(|x| gen::AssignedSwatchAttributeValue {
                        name: x.try_get("", "vname").ok().flatten(),
                        slug: x.try_get("", "vslug").ok().flatten(),
                        hex_color: hex,
                        file,
                    }),
                })
            }
            "dropdown" => {
                gen::AssignedAttribute::AssignedSingleChoiceAttribute(gen::AssignedSingleChoiceAttribute {
                    attribute: Some(attr),
                    value: first.map(|x| gen::AssignedChoiceAttributeValue {
                        name: x.try_get("", "vname").ok().flatten(),
                        slug: x.try_get("", "vslug").ok().flatten(),
                    }),
                })
            }
            "multiselect" => {
                let vals: Vec<gen::AssignedChoiceAttributeValue> = grp.map(|g| g.iter().map(|x| gen::AssignedChoiceAttributeValue {
                    name: x.try_get("", "vname").ok().flatten(),
                    slug: x.try_get("", "vslug").ok().flatten(),
                }).collect()).unwrap_or_default();
                gen::AssignedAttribute::AssignedMultiChoiceAttribute(gen::AssignedMultiChoiceAttribute {
                    attribute: Some(attr),
                    value: vals,
                })
            }
            "numeric" => {
                let v: Option<f64> = first.and_then(|x| x.try_get("", "vnumeric").ok().flatten());
                gen::AssignedAttribute::AssignedNumericAttribute(gen::AssignedNumericAttribute {
                    attribute: Some(attr),
                    value: v,
                })
            }
            "boolean" => {
                let v: Option<bool> = first.and_then(|x| x.try_get("", "vbool").ok().flatten());
                gen::AssignedAttribute::AssignedBooleanAttribute(gen::AssignedBooleanAttribute {
                    attribute: Some(attr),
                    value: v,
                })
            }
            "date" => {
                let dt = first.and_then(|x| x.try_get::<Option<chrono::DateTime<chrono::FixedOffset>>>("", "vdatetime").ok().flatten()).map(|d| d.with_timezone(&chrono::Utc));
                gen::AssignedAttribute::AssignedDateAttribute(gen::AssignedDateAttribute {
                    attribute: Some(attr),
                    value: dt,
                })
            }
            "date-time" => {
                let dt = first.and_then(|x| x.try_get::<Option<chrono::DateTime<chrono::FixedOffset>>>("", "vdatetime").ok().flatten()).map(|d| d.with_timezone(&chrono::Utc));
                gen::AssignedAttribute::AssignedDateTimeAttribute(gen::AssignedDateTimeAttribute {
                    attribute: Some(attr),
                    value: dt,
                })
            }
            "file" => {
                let file = first.and_then(|x| x.try_get::<Option<String>>("", "vfile").ok().flatten().filter(|s| !s.is_empty())).map(|f| gen::File {
                    url: Some(crate::common::media_url(&f)),
                    content_type: first.and_then(|x| x.try_get("", "vctype").ok().flatten()),
                });
                gen::AssignedAttribute::AssignedFileAttribute(gen::AssignedFileAttribute {
                    attribute: Some(attr),
                    value: file,
                })
            }
            "plain-text" => {
                gen::AssignedAttribute::AssignedPlainTextAttribute(gen::AssignedPlainTextAttribute {
                    attribute: Some(attr),
                    value: first.and_then(|x| x.try_get("", "vplain").ok().flatten().or_else(|| x.try_get("", "vname").ok().flatten())),
                })
            }
            "rich-text" => {
                let rich = first.and_then(|x| x.try_get::<Option<String>>("", "vrich").ok().flatten());
                let val = rich.and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok()).unwrap_or(serde_json::Value::Null);
                gen::AssignedAttribute::AssignedTextAttribute(gen::AssignedTextAttribute {
                    attribute: Some(attr),
                    value: Some(val),
                })
            }
            "reference" => {
                let et = entity_type.clone().unwrap_or_default();
                match et.as_str() {
                    "Category" => {
                        let vals: Vec<_> = grp.map(|g| g.iter().filter_map(|x| x.try_get::<Option<i32>>("", "vcat").ok().flatten().map(|id| {
                            let mut c = crate::metadata::lit_category(crate::common::gid("Category", id), vec![], vec![]);
                            c.slug = x.try_get::<Option<String>>("", "vcat_slug").ok().flatten();
                            c
                        })).collect()).unwrap_or_default();
                        gen::AssignedAttribute::AssignedMultiCategoryReferenceAttribute(gen::AssignedMultiCategoryReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    "Collection" => {
                        let vals: Vec<_> = grp.map(|g| g.iter().filter_map(|x| x.try_get::<Option<i32>>("", "vcoll").ok().flatten().map(|id| {
                            let mut c = crate::metadata::lit_collection(crate::common::gid("Collection", id), vec![], vec![]);
                            c.slug = x.try_get::<Option<String>>("", "vcoll_slug").ok().flatten();
                            c
                        })).collect()).unwrap_or_default();
                        gen::AssignedAttribute::AssignedMultiCollectionReferenceAttribute(gen::AssignedMultiCollectionReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    "Page" => {
                        let vals: Vec<_> = grp.map(|g| g.iter().filter_map(|x| x.try_get::<Option<i32>>("", "vpage").ok().flatten().map(|id| {
                            let mut p = crate::metadata::lit_page(crate::common::gid("Page", id), vec![], vec![]);
                            p.slug = x.try_get::<Option<String>>("", "vpage_slug").ok().flatten();
                            p
                        })).collect()).unwrap_or_default();
                        gen::AssignedAttribute::AssignedMultiPageReferenceAttribute(gen::AssignedMultiPageReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    "ProductVariant" => {
                        let vals: Vec<_> = grp.map(|g| g.iter().filter_map(|x| x.try_get::<Option<i32>>("", "vvar").ok().flatten().map(|id| {
                            let mut v = crate::metadata::lit_product_variant(crate::common::gid("ProductVariant", id), vec![], vec![]);
                            v.sku = x.try_get::<Option<String>>("", "vvar_sku").ok().flatten();
                            v
                        })).collect()).unwrap_or_default();
                        gen::AssignedAttribute::AssignedMultiProductVariantReferenceAttribute(gen::AssignedMultiProductVariantReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                    _ => {
                        let vals: Vec<_> = grp.map(|g| g.iter().filter_map(|x| x.try_get::<Option<i32>>("", "vprod").ok().flatten().map(|id| {
                            let mut p = crate::metadata::lit_product(crate::common::gid("Product", id), vec![], vec![]);
                            p.slug = x.try_get::<Option<String>>("", "vprod_slug").ok().flatten();
                            p
                        })).collect()).unwrap_or_default();
                        gen::AssignedAttribute::AssignedMultiProductReferenceAttribute(gen::AssignedMultiProductReferenceAttribute { attribute: Some(attr), value: vals })
                    }
                }
            }
            "single-reference" => {
                let et = entity_type.clone().unwrap_or_default();
                match et.as_str() {
                    "Category" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vcat").ok().flatten().map(|id| {
                                let mut c = crate::metadata::lit_category(crate::common::gid("Category", id), vec![], vec![]);
                                c.slug = x.try_get::<Option<String>>("", "vcat_slug").ok().flatten();
                                c
                            })
                        });
                        gen::AssignedAttribute::AssignedSingleCategoryReferenceAttribute(gen::AssignedSingleCategoryReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    "Collection" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vcoll").ok().flatten().map(|id| {
                                let mut c = crate::metadata::lit_collection(crate::common::gid("Collection", id), vec![], vec![]);
                                c.slug = x.try_get::<Option<String>>("", "vcoll_slug").ok().flatten();
                                c
                            })
                        });
                        gen::AssignedAttribute::AssignedSingleCollectionReferenceAttribute(gen::AssignedSingleCollectionReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    "Page" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vpage").ok().flatten().map(|id| {
                                let mut p = crate::metadata::lit_page(crate::common::gid("Page", id), vec![], vec![]);
                                p.slug = x.try_get::<Option<String>>("", "vpage_slug").ok().flatten();
                                p
                            })
                        });
                        gen::AssignedAttribute::AssignedSinglePageReferenceAttribute(gen::AssignedSinglePageReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    "ProductVariant" => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vvar").ok().flatten().map(|id| {
                                let mut v = crate::metadata::lit_product_variant(crate::common::gid("ProductVariant", id), vec![], vec![]);
                                v.sku = x.try_get::<Option<String>>("", "vvar_sku").ok().flatten();
                                v
                            })
                        });
                        gen::AssignedAttribute::AssignedSingleProductVariantReferenceAttribute(gen::AssignedSingleProductVariantReferenceAttribute { attribute: Some(attr), value: v })
                    }
                    _ => {
                        let v = first.and_then(|x| {
                            x.try_get::<Option<i32>>("", "vprod").ok().flatten().map(|id| {
                                let mut p = crate::metadata::lit_product(crate::common::gid("Product", id), vec![], vec![]);
                                p.slug = x.try_get::<Option<String>>("", "vprod_slug").ok().flatten();
                                p
                            })
                        });
                        gen::AssignedAttribute::AssignedSingleProductReferenceAttribute(gen::AssignedSingleProductReferenceAttribute { attribute: Some(attr), value: v })
                    }
                }
            }
            _ => gen::AssignedAttribute::AssignedPlainTextAttribute(gen::AssignedPlainTextAttribute {
                attribute: Some(attr),
                value: first.and_then(|x| x.try_get("", "vplain").ok().flatten().or_else(|| x.try_get("", "vname").ok().flatten())),
            }),
        };
        out.push(node);
    }
    Ok(out)
}
pub(crate) async fn assigned_attribute(
    db: &Db,
    pid: i32,
    slug: &str,
) -> Result<Option<gen::AssignedAttribute>, String> {
    let rows = assigned_attributes(db, pid, Some(1000)).await.map_err(|_| "query failed".to_string())?;
    Ok(rows.into_iter().find(|a| {
        let attr = match a {
            gen::AssignedAttribute::AssignedTextAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedPlainTextAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedSwatchAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedNumericAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedBooleanAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedDateAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedDateTimeAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedFileAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedSingleChoiceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedMultiChoiceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedSingleProductReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedMultiProductReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedSingleProductVariantReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedMultiProductVariantReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedSingleCategoryReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedMultiCategoryReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedSingleCollectionReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedMultiCollectionReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedSinglePageReferenceAttribute(x) => x.attribute.as_ref(),
            gen::AssignedAttribute::AssignedMultiPageReferenceAttribute(x) => x.attribute.as_ref(),
        };
        attr.and_then(|a| a.slug.as_deref()) == Some(slug)
    }))
}

// ---------------------------------------------------------------------------
// productCreate
// ---------------------------------------------------------------------------
#[allow(dead_code)]
pub(crate) async fn create(
    ctx: &Context<'_>,
    input: gen::ProductCreateInput,
) -> Result<GqlProductCreate> {
    let _ = crate::account::require_perm(ctx, "manage_products").await?;
    let g = ctx.data::<GqlContext>()?;
    let db = g.db()?;
    let mut errors: Vec<gen::ProductError> = vec![];

    // productType
    let pt = match input
        .product_type
        .0
        .trim()
        .is_empty()
        .then_some(None)
        .unwrap_or_else(|| saleor_rustify_db::catalog::parse_gid(&input.product_type.0))
    {
        Some(id) => q_one(
            db,
            "SELECT id, tax_class_id FROM product_producttype WHERE id = $1",
            vec![id.into()],
        )
        .await?
        .and_then(|r| {
            let id = r.try_get::<i32>("", "id").ok()?;
            let tax: Option<i32> = r.try_get("", "tax_class_id").ok().flatten();
            Some((id, tax))
        }),
        None => None,
    };
    let Some((pt_id, pt_tax_class)) = pt else {
        errors.push(perr(
            "productType",
            "This field cannot be null.",
            gen::ProductErrorCode::REQUIRED,
        ));
        return Ok(GqlProductCreate {
            product: None,
            errors,
        });
    };

    // name
    let name = input.name.clone().unwrap_or_default();
    if name.trim().is_empty() {
        errors.push(perr(
            "name",
            "This field cannot be blank.",
            gen::ProductErrorCode::REQUIRED,
        ));
    }

    // references: category / collections
    let mut category_id: Option<i32> = input
        .category
        .as_ref()
        .and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0));
    if let Some(er) = input
        .category_external_reference
        .as_deref()
        .filter(|s| !s.is_empty())
    {
        if input.category.is_some() {
            errors.push(perr(
                "categoryExternalReference",
                "Argument 'category' cannot be combined with 'categoryExternalReference'",
                gen::ProductErrorCode::INVALID,
            ));
        } else {
            match category_by_ext_ref(db, er).await? {
                Some(id) => category_id = Some(id),
                None => errors.push(perr(
                    "categoryExternalReference",
                    format!("Couldn't resolve to a node: {er}"),
                    gen::ProductErrorCode::NOTFOUND,
                )),
            }
        }
    }
    let mut collections: Option<Vec<i32>> = None;
    if let Some(c) = input.collections.as_ref() {
        let mut ids = vec![];
        let mut valid = true;
        for i in c {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(id) => ids.push(id),
                None => {
                    valid = false;
                    errors.push(perr(
                        "collections",
                        "Invalid ID.".to_string(),
                        gen::ProductErrorCode::GRAPHQLERROR,
                    ));
                }
            }
        }
        if valid {
            collections = Some(ids);
        }
    }
    if let Some(refs) = input.collection_external_references.as_ref() {
        if input.collections.is_some() {
            errors.push(perr(
                "collectionExternalReferences",
                "Argument 'collections' cannot be combined with 'collectionExternalReferences'",
                gen::ProductErrorCode::INVALID,
            ));
        } else {
            let mut ids = vec![];
            let mut seen = std::collections::HashSet::new();
            for r in refs {
                if !seen.insert(r.clone()) {
                    continue;
                }
                match collection_by_ext_ref(db, r).await? {
                    Some(id) => ids.push(id),
                    None => errors.push(perr(
                        "collectionExternalReferences",
                        format!("Couldn't resolve to a node: {r}"),
                        gen::ProductErrorCode::NOTFOUND,
                    )),
                }
            }
            collections = Some(ids);
        }
    }

    // weight
    let mut weight_grams: Option<f64> = None;
    if let Some(w) = input.weight.as_ref() {
        match weight_to_grams(db, &w.0).await {
            Ok(Some(g)) if g < 0.0 => {
                errors.push(perr(
                    "weight",
                    "Product can't have negative weight.",
                    gen::ProductErrorCode::INVALID,
                ));
            }
            Ok(Some(g)) => weight_grams = Some(g),
            Ok(None) => {}
            Err(e) => {
                errors.push(perr("weight", e, gen::ProductErrorCode::INVALID));
            }
        }
    }

    // external reference
    if let Some(er) = input.external_reference.as_deref() {
        if er.trim().is_empty() {
            // empty string is stored as NULL in Saleor? keep None
        } else if ext_ref_taken(db, er, None).await? {
            errors.push(perr(
                "externalReference",
                "Product with this External reference already exists.",
                gen::ProductErrorCode::UNIQUE,
            ));
        }
    }

    // slug
    let slug: String = match input.slug.as_deref().map(|s| s.trim()) {
        Some(s) if !s.is_empty() => s.to_string(),
        _ => generate_unique_slug(db, &name, None).await?,
    };
    if slug_taken(db, &slug, None).await? {
        errors.push(perr(
            "slug",
            "Product with this Slug already exists.",
            gen::ProductErrorCode::UNIQUE,
        ));
    }

    if !errors.is_empty() {
        return Ok(GqlProductCreate {
            product: None,
            errors,
        });
    }

    // insert
    let now = chrono::Utc::now();
    let metadata = crate::common::merge_metadata(
        &serde_json::json!({}),
        input.metadata.as_deref().unwrap_or(&[]),
    );
    let private_metadata = crate::common::merge_metadata(
        &serde_json::json!({}),
        input.private_metadata.as_deref().unwrap_or(&[]),
    );
    let description = input.description.as_ref().map(|d| d.0.clone());
    let description_plain = description
        .as_deref()
        .map(editorjs_plaintext)
        .unwrap_or_default();
    let seo_title = input.seo.as_ref().and_then(|s| s.title.clone());
    let seo_description = input.seo.as_ref().and_then(|s| s.description.clone());
    let tax_class_id = input
        .tax_class
        .as_ref()
        .and_then(|t| saleor_rustify_db::catalog::parse_gid(&t.0))
        .or(pt_tax_class);
    let ext_ref = input
        .external_reference
        .clone()
        .filter(|s| !s.trim().is_empty());

    let row = q_one(
        db,
        "INSERT INTO product_product (name, description, updated_at, product_type_id, category_id, seo_description, seo_title, weight, metadata, private_metadata, slug, description_plaintext, rating, search_document, created_at, search_index_dirty, tax_class_id, external_reference) VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, $13, '', $14, TRUE, $15, $16) RETURNING id",
        vec![
            name.clone().into(),
            description.clone().into(),
            now.into(),
            pt_id.into(),
            category_id.into(),
            seo_description.into(),
            seo_title.into(),
            weight_grams.into(),
            metadata.to_string().into(),
            private_metadata.to_string().into(),
            slug.clone().into(),
            description_plain.into(),
            input.rating.into(),
            now.into(),
            tax_class_id.into(),
            ext_ref.into(),
        ],
    )
    .await?;
    let Some(pid) = row.and_then(|r| r.try_get::<i32>("", "id").ok()) else {
        return Err(Error::new("failed to create product"));
    };
    if let Some(colls) = collections.as_ref() {
        for c in colls {
            exec(
                db,
                "INSERT INTO product_collectionproduct (collection_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
                vec![(*c).into(), pid.into()],
            )
            .await?;
        }
    }
    if let Some(attrs) = input.attributes.as_ref() {
        assign_product_attributes(db, pt_id, pid, attrs, &mut errors).await?;
    }
    if !errors.is_empty() {
        // roll back the created product when attributes are invalid
        let _ = exec(db, "DELETE FROM product_product WHERE id = $1", vec![pid.into()]).await;
        return Ok(GqlProductCreate {
            product: None,
            errors,
        });
    }
    Ok(GqlProductCreate {
        product: product_payload(db, pid).await?,
        errors,
    })
}

/// Best-effort EditorJS → plaintext (only the common paragraph/header blocks).
fn editorjs_plaintext(json: &str) -> String {
    let Ok(v) = serde_json::from_str::<serde_json::Value>(json) else {
        return String::new();
    };
    let mut out = String::new();
    if let Some(blocks) = v.get("blocks").and_then(|b| b.as_array()) {
        for b in blocks {
            if let Some(text) = b.get("data").and_then(|d| d.get("text")).and_then(|t| t.as_str()) {
                if !out.is_empty() {
                    out.push('\n');
                }
                out.push_str(&strip_tags(text));
            }
        }
    }
    out
}

fn strip_tags(s: &str) -> String {
    let mut out = String::new();
    let mut in_tag = false;
    for c in s.chars() {
        match c {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(c),
            _ => {}
        }
    }
    out
}

// ---------------------------------------------------------------------------
// productUpdate
// ---------------------------------------------------------------------------
pub(crate) async fn update(
    ctx: &Context<'_>,
    id: Option<ID>,
    external_reference: Option<String>,
    input: gen::ProductInput,
) -> Result<gen::ProductUpdate> {
    let _ = crate::account::require_perm(ctx, "manage_products").await?;
    let g = ctx.data::<GqlContext>()?;
    let db = g.db()?;
    let mut errors: Vec<gen::ProductError> = vec![];

    // resolve target
    let pid: Option<i32> = if id.is_some() && external_reference.is_some() {
        errors.push(perr(
            // upstream puts argument errors under the first clashing arg name
            "externalReference",
            "Argument 'id' cannot be combined with 'external_reference'",
            gen::ProductErrorCode::INVALID,
        ));
        None
    } else if let Some(i) = id.as_ref() {
        saleor_rustify_db::catalog::parse_gid(&i.0)
    } else if let Some(er) = external_reference.as_deref() {
        let p = product_by_ext_ref(db, er).await?;
        if p.is_none() && errors.is_empty() {
            errors.push(perr(
                "id",
                format!("Couldn't resolve to a node: {er}"),
                gen::ProductErrorCode::NOTFOUND,
            ));
        }
        p
    } else {
        None
    };
    if errors.is_empty() && pid.is_none() {
        errors.push(perr(
            "id",
            "Couldn't resolve to a node: None",
            gen::ProductErrorCode::NOTFOUND,
        ));
    }
    let Some(pid) = pid else {
        return Ok(gen::ProductUpdate {
            errors,
            product: None,
        });
    };
    let Some(cur) = q_one(
        db,
        "SELECT id, name, slug, product_type_id, tax_class_id FROM product_product WHERE id = $1",
        vec![pid.into()],
    )
    .await?
    else {
        errors.push(perr(
            "id",
            format!("Couldn't resolve to a node: {}", crate::common::gid("Product", pid)),
            gen::ProductErrorCode::NOTFOUND,
        ));
        return Ok(gen::ProductUpdate {
            errors,
            product: None,
        });
    };
    let pt_id: i32 = cur.try_get("", "product_type_id").unwrap_or(0);
    let cur_tax_class: Option<i32> = cur.try_get("", "tax_class_id").ok().flatten();

    // slug (checked first so blank slug wins over blank name)
    let new_slug: Option<String> = match &input.slug {
        async_graphql::MaybeUndefined::Undefined => None,
        async_graphql::MaybeUndefined::Null => {
            errors.push(perr(
                "slug",
                "Slug value cannot be blank.",
                gen::ProductErrorCode::REQUIRED,
            ));
            None
        }
        async_graphql::MaybeUndefined::Value(v) => {
            if v.trim().is_empty() {
                errors.push(perr(
                    "slug",
                    "Slug value cannot be blank.",
                    gen::ProductErrorCode::REQUIRED,
                ));
                None
            } else {
                let s = v.trim().to_string();
                if slug_taken(db, &s, Some(pid)).await? {
                    errors.push(perr(
                        "slug",
                        "Product with this Slug already exists.",
                        gen::ProductErrorCode::UNIQUE,
                    ));
                }
                Some(s)
            }
        }
    };
    // name
    let new_name: Option<String> = match &input.name {
        async_graphql::MaybeUndefined::Undefined => None,
        async_graphql::MaybeUndefined::Null => {
            errors.push(perr(
                "name",
                "This field cannot be blank.",
                gen::ProductErrorCode::REQUIRED,
            ));
            None
        }
        async_graphql::MaybeUndefined::Value(v) => {
            if v.trim().is_empty() {
                errors.push(perr(
                    "name",
                    "This field cannot be blank.",
                    gen::ProductErrorCode::REQUIRED,
                ));
                None
            } else {
                Some(v.clone())
            }
        }
    };
    // external reference
    if let Some(er) = input.external_reference.as_deref() {
        if !er.trim().is_empty() && ext_ref_taken(db, er, Some(pid)).await? {
            errors.push(perr(
                "externalReference",
                "Product with this External reference already exists.",
                gen::ProductErrorCode::UNIQUE,
            ));
        }
    }
    // weight
    let mut weight_grams: Option<f64> = None;
    if let Some(w) = input.weight.as_ref() {
        match weight_to_grams(db, &w.0).await {
            Ok(Some(g)) if g < 0.0 => errors.push(perr(
                "weight",
                "Product can't have negative weight.",
                gen::ProductErrorCode::INVALID,
            )),
            Ok(Some(g)) => weight_grams = Some(g),
            Ok(None) => {}
            Err(e) => errors.push(perr("weight", e, gen::ProductErrorCode::INVALID)),
        }
    }
    // category / collections references
    let mut category_id: Option<Option<i32>> = input
        .category
        .as_ref()
        .map(|c| saleor_rustify_db::catalog::parse_gid(&c.0));
    if let Some(er) = input
        .category_external_reference
        .as_deref()
        .filter(|s| !s.is_empty())
    {
        if input.category.is_some() {
            errors.push(perr(
                "categoryExternalReference",
                "Argument 'category' cannot be combined with 'categoryExternalReference'",
                gen::ProductErrorCode::INVALID,
            ));
        } else {
            match category_by_ext_ref(db, er).await? {
                Some(id) => category_id = Some(Some(id)),
                None => errors.push(perr(
                    "categoryExternalReference",
                    format!("Couldn't resolve to a node: {er}"),
                    gen::ProductErrorCode::NOTFOUND,
                )),
            }
        }
    }
    let mut collections: Option<Vec<i32>> = None;
    if let Some(c) = input.collections.as_ref() {
        let mut ids = vec![];
        let mut valid = true;
        for i in c {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(id) => ids.push(id),
                None => {
                    valid = false;
                    errors.push(perr(
                        "collections",
                        "Invalid ID.".to_string(),
                        gen::ProductErrorCode::GRAPHQLERROR,
                    ));
                }
            }
        }
        if valid {
            collections = Some(ids);
        }
    }
    if let Some(refs) = input.collection_external_references.as_ref() {
        if input.collections.is_some() {
            errors.push(perr(
                "collectionExternalReferences",
                "Argument 'collections' cannot be combined with 'collectionExternalReferences'",
                gen::ProductErrorCode::INVALID,
            ));
        } else {
            let mut ids = vec![];
            let mut seen = std::collections::HashSet::new();
            for r in refs {
                if !seen.insert(r.clone()) {
                    continue;
                }
                match collection_by_ext_ref(db, r).await? {
                    Some(id) => ids.push(id),
                    None => errors.push(perr(
                        "collectionExternalReferences",
                        format!("Couldn't resolve to a node: {r}"),
                        gen::ProductErrorCode::NOTFOUND,
                    )),
                }
            }
            collections = Some(ids);
        }
    }

    if !errors.is_empty() {
        return Ok(gen::ProductUpdate {
            errors,
            product: None,
        });
    }

    let (cur_md, cur_pmd) = read_meta(db, pid).await;
    let patch = saleor_rustify_db::catalog_writes::ProductPatch {
        name: new_name,
        slug: new_slug,
        description: match input.description.clone() {
            async_graphql::MaybeUndefined::Undefined => None,
            async_graphql::MaybeUndefined::Null => Some(None),
            async_graphql::MaybeUndefined::Value(v) => Some(Some(v.0.clone())),
        },
        category_id,
        seo_title: input.seo.as_ref().and_then(|s| s.title.clone()),
        seo_description: input.seo.as_ref().and_then(|s| s.description.clone()),
        rating: input.rating,
        tax_class_id: input
            .tax_class
            .as_ref()
            .map(|t| saleor_rustify_db::catalog::parse_gid(&t.0)),
        charge_taxes: input.charge_taxes,
        weight: weight_grams,
        external_reference: input
            .external_reference
            .clone()
            .filter(|s| !s.trim().is_empty()),
        collections,
        metadata: input
            .metadata
            .as_ref()
            .map(|m| crate::common::merge_metadata(&cur_md, m)),
        private_metadata: input
            .private_metadata
            .as_ref()
            .map(|m| crate::common::merge_metadata(&cur_pmd, m)),
    };
    if let Err(e) =
        saleor_rustify_db::catalog_writes::update_product(db, pid, &patch).await
    {
        return Ok(gen::ProductUpdate {
            errors: vec![perr("id", e.to_string(), gen::ProductErrorCode::INVALID)],
            product: None,
        });
    }
    let _ = (cur_tax_class, pt_id);
    if let Some(attrs) = input.attributes.as_ref() {
        assign_product_attributes(db, pt_id, pid, attrs, &mut errors).await?;
    }
    if !errors.is_empty() {
        return Ok(gen::ProductUpdate {
            errors,
            product: None,
        });
    }
    Ok(gen::ProductUpdate {
        errors,
        product: product_payload(db, pid).await?,
    })
}

async fn read_meta(
    db: &Db,
    pid: i32,
) -> (serde_json::Value, serde_json::Value) {
    let row = q_one(
        db,
        "SELECT metadata, private_metadata FROM product_product WHERE id = $1",
        vec![pid.into()],
    )
    .await
    .ok()
    .flatten();
    let md = row
        .as_ref()
        .and_then(|r| r.try_get::<serde_json::Value>("", "metadata").ok())
        .unwrap_or_else(|| serde_json::json!({}));
    let pmd = row
        .as_ref()
        .and_then(|r| r.try_get::<serde_json::Value>("", "private_metadata").ok())
        .unwrap_or_else(|| serde_json::json!({}));
    (md, pmd)
}

// re-export unused helper to avoid dead-code warnings if referenced later
#[allow(dead_code)]
fn _round(v: f64) -> f64 {
    weight_to_python_round(v)
}
