//! Real metadata mutations (Saleor `updateMetadata` / `deleteMetadata` /
//! `updatePrivateMetadata` / `deletePrivateMetadata`).
//!
//! The generated stubs validate but persist nothing; these write through to
//! the Django tables' `metadata` / `private_metadata` JSONB columns (raw SQL
//! keyed by a static type->table map — Saleor's `ModelWithMetadata` set) and
//! return a minimal item carrying the merged metadata + Saleor global id.
//! Only global IDs are accepted: a bare int carries no type and would risk
//! writing the wrong table (product 137 vs category 137).

use async_graphql::{Context, Error, Object, Result, ID};
use sea_orm::{ConnectionTrait, Statement};

use crate::{
    common::{self, MetadataInput},
    context::GqlContext,
    gen,
};

#[derive(Default)]
pub struct MetadataMutation;

/// GraphQL type -> (django table, pk column, is-uuid).
fn target(ty: &str) -> Option<(&'static str, &'static str, bool)> {
    Some(match ty {
        "Product" => ("product_product", "id", false),
        "ProductVariant" => ("product_productvariant", "id", false),
        "Category" => ("product_category", "id", false),
        "Collection" => ("product_collection", "id", false),
        "ProductType" => ("product_producttype", "id", false),
        "ProductMedia" => ("product_productmedia", "id", false),
        "Attribute" => ("attribute_attribute", "id", false),
        "User" => ("account_user", "id", false),
        "Address" => ("account_address", "id", false),
        "Page" => ("page_page", "id", false),
        "PageType" => ("page_pagetype", "id", false),
        "Menu" => ("menu_menu", "id", false),
        "MenuItem" => ("menu_menuitem", "id", false),
        "Voucher" => ("discount_voucher", "id", false),
        "ShippingMethod" => ("shipping_shippingmethod", "id", false),
        "ShippingMethodType" => ("shipping_shippingmethod", "id", false),
        "ShippingZone" => ("shipping_shippingzone", "id", false),
        "TaxClass" => ("tax_taxclass", "id", false),
        "TaxConfiguration" => ("tax_taxconfiguration", "id", false),
        "GiftCard" => ("giftcard_giftcard", "id", false),
        "Channel" => ("channel_channel", "id", false),
        "Invoice" => ("invoice_invoice", "id", false),
        "Fulfillment" => ("order_fulfillment", "id", false),
        "App" => ("app_app", "id", false),
        "OrderLine" => ("order_orderline", "id", true),
        "Order" => ("order_order", "id", true),
        "Checkout" => ("checkout_checkout", "token", true),
        "Promotion" => ("discount_promotion", "id", true),
        "Sale" => ("discount_promotion", "old_sale_id", false),
        "Warehouse" => ("warehouse_warehouse", "id", true),
        "CustomerType" => ("account_customertype", "id", false),
        "Payment" => ("payment_payment", "id", false),
        "TransactionItem" => ("payment_transactionitem", "token", true),
        "Shop" => ("site_sitesettings", "site_id", false),
        _ => return None,
    })
}

/// Required Saleor permission codename(s) to mutate metadata on `ty`.
/// Mirrors `saleor/graphql/meta/permissions.py`.
fn perm_for_type(ty: &str, private: bool) -> Option<&'static [&'static str]> {
    Some(match ty {
        "Product" | "ProductVariant" | "Category" | "Collection" | "ProductMedia" => {
            &["manage_products"]
        }
        "ProductType" => &["manage_product_types_and_attributes"],
        "Attribute" => &[
            "manage_product_types_and_attributes",
            "manage_page_types_and_attributes",
        ],
        "Order" | "OrderLine" | "Fulfillment" => &["manage_orders", "handle_taxes"],
        "Invoice" => &["manage_orders"],
        "Checkout" if private => &["manage_checkouts", "handle_taxes"],
        "Checkout" => &[],
        "User" | "Address" => &["manage_users", "manage_staff"],
        "Page" => &["manage_pages"],
        "PageType" => &["manage_page_types_and_attributes"],
        "Menu" | "MenuItem" => &["manage_menus"],
        "Voucher" | "Promotion" | "Sale" => &["manage_discounts"],
        "ShippingMethod" | "ShippingMethodType" | "ShippingZone" => &["manage_shipping"],
        "TaxClass" | "TaxConfiguration" => &["manage_taxes", "handle_taxes"],
        "GiftCard" => &["manage_gift_card"],
        "Channel" => &["manage_channels"],
        "App" => &["manage_apps"],
        "Warehouse" => &["manage_products"],
        "Shop" => &["manage_settings"],
        "CustomerType" => &["manage_customer_types_and_attributes"],
        "Payment" => &["handle_payments"],
        "TransactionItem" => &["handle_payments", "manage_orders"],
        _ => return None,
    })
}

fn err_field(field: &str, code: &str, message: String) -> gen::MetadataError {
    gen::MetadataError {
        field: Some(field.to_string()),
        message: Some(message),
        code: Some(code.into()),
    }
}

/// Resolve calling app id from a Saleor third-party (app-user) RS256 JWT.
/// Mirrors Saleor `meta/permissions.py::app_permissions`, which trusts the
/// `app` claim ONLY for public metadata (never `privateMetadata`).
/// Signature and `exp` are verified via `saleor_rustify_core::auth::decode`
/// before any payload claim is inspected; both the user and app rows must
/// still be active in PostgreSQL.
async fn thirdparty_app_caller(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> Option<i32> {
    let token = crate::account::bearer_token(ctx).ok()?;
    let claims = saleor_rustify_core::auth::decode(&token).ok()?;
    if claims.token_type != "thirdparty" {
        return None;
    }
    let uid = saleor_rustify_core::auth::parse_user_global_id(&claims.user_id)?;
    let user_ok = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT 1 FROM account_user WHERE id = $1::int AND is_active = true AND jwt_token_key = $2 LIMIT 1",
            [uid.into(), claims.token.clone().into()],
        ))
        .await
        .ok()
        .flatten()
        .is_some();
    if !user_ok {
        return None;
    }
    use base64::Engine;
    let payload_b64 = token.split('.').nth(1)?;
    let payload_bytes = base64::engine::general_purpose::URL_SAFE_NO_PAD
        .decode(payload_b64)
        .ok()?;
    let payload: serde_json::Value = serde_json::from_slice(&payload_bytes).ok()?;
    let app_gid = payload.get("app")?.as_str()?;
    let (aty, araw) = common::split_gid_or_raw(app_gid)?;
    if aty != "App" {
        return None;
    }
    let aid: i32 = araw.trim().parse().ok()?;
    let app_ok = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT 1 FROM app_app WHERE id = $1::int AND is_active = true LIMIT 1",
            [aid.into()],
        ))
        .await
        .ok()
        .flatten()
        .is_some();
    app_ok.then_some(aid)
}

/// Shared write path. `input` merges (update), `drop_keys` deletes;
/// `private` selects the column. Uses atomic PostgreSQL JSONB operators
/// (`||` / `-`) with `RETURNING` so concurrent updates never lose keys.
async fn apply(
    ctx: &Context<'_>,
    id: &ID,
    input: &[MetadataInput],
    drop_keys: &[String],
    private: bool,
) -> Result<(Vec<gen::MetadataError>, Option<gen::ObjectWithMetadata>), Error> {
    let g = ctx.data::<GqlContext>()?;
    let db = g.db().map_err(Error::new)?;
    let (mut ty, mut raw) = match common::split_gid_or_raw(&id.0) {
        Some((t, r)) => (t, r.trim().to_string()),
        None => {
            // Parity with Saleor `get_object_type_name_and_pk`: allow raw UUID
            // Order.id or Checkout.token directly.
            if uuid::Uuid::parse_str(&id.0).is_ok() {
                let ord = db
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT 1 FROM order_order WHERE id = $1::uuid LIMIT 1",
                        [id.0.clone().into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                if ord.is_some() {
                    ("Order".to_string(), id.0.clone())
                } else {
                    let chk = db
                        .query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT 1 FROM checkout_checkout WHERE token = $1::uuid LIMIT 1",
                            [id.0.clone().into()],
                        ))
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    if chk.is_some() {
                        ("Checkout".to_string(), id.0.clone())
                    } else {
                        return Ok((
                            vec![err_field("id", "GRAPHQL_ERROR", "Couldn't resolve to a node.".into())],
                            None,
                        ));
                    }
                }
            } else {
                return Ok((
                    vec![err_field("id", "INVALID", "Couldn't resolve to a node.".into())],
                    None,
                ));
            }
        }
    };
    // Self-heal double-encoded ids (base64("User:<global>")) instead of
    // INVALID: the write lands on the right row either way, and the warn
    // below tells us where the bad id came from.
    let mut table_opt = if ty == "Sale" && raw.parse::<uuid::Uuid>().is_ok() {
        Some(("discount_promotion", "id", true))
    } else {
        target(&ty)
    };
    if table_opt.is_some() {
        let is_uuid = table_opt.map(|t| t.2).unwrap_or(false);
        let bad = (is_uuid && raw.parse::<uuid::Uuid>().is_err())
            || (!is_uuid && raw.parse::<i32>().is_err());
        if bad {
            if let Some((ity, iraw)) = common::unsplit_double(&raw) {
                tracing::warn!(
                    "metadata: double-encoded id healed: {} -> {}:{}",
                    id.0,
                    ity,
                    iraw
                );
                if target(&ity).is_some() {
                    ty = ity;
                    raw = iraw;
                    table_opt = target(&ty);
                }
            }
        }
    }
    let (table, pk_col, is_uuid) = match table_opt {
        Some(t) => t,
        None => {
            // Known GraphQL Node types that do not implement ModelWithMetadata
            // return NOT_FOUND (Saleor `validate_model_is_model_with_metadata`);
            // unknown/typo type names (e.g. `Che3kout`) return GRAPHQL_ERROR.
            if matches!(ty.as_str(), "Group" | "PermissionGroup") {
                return Ok((
                    vec![err_field(
                        "id",
                        "NOT_FOUND",
                        format!("Couldn't resolve to a item with meta: {}", id.0),
                    )],
                    None,
                ));
            }
            return Ok((
                vec![err_field(
                    "id",
                    "GRAPHQL_ERROR",
                    format!("Invalid type: {ty}"),
                )],
                None,
            ));
        }
    };
    let cast = if is_uuid { "uuid" } else { "int" };
    if is_uuid && raw.parse::<uuid::Uuid>().is_err() {
        return Ok((vec![err_field("id", "INVALID", format!("bad uuid in id {raw}"))], None));
    }
    if !is_uuid && raw.parse::<i32>().is_err() {
        return Ok((vec![err_field("id", "INVALID", format!("bad int id {raw}"))], None));
    }
    // Fine-grained permission check matching Saleor `meta/permissions.py`.
    let mut allow_private_read = true;
    match ty.as_str() {
        "User" => {
            let target_uid: i32 = raw.parse().unwrap_or(-1);
            let is_self = !private
                && crate::account::requester(ctx, db)
                    .await
                    .is_ok_and(|(uid, _)| uid == target_uid);
            if is_self {
                allow_private_read = false;
            } else {
                let target_row = db
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT is_staff FROM account_user WHERE id = $1::int",
                        [target_uid.into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?;
                let Some(tr) = target_row else {
                    if private {
                        return Err(crate::common::permission_denied(&[]));
                    }
                    return Ok((
                        vec![err_field("id", "NOT_FOUND", "Couldn't resolve user.".into())],
                        None,
                    ));
                };
                let is_staff = tr.try_get::<bool>("", "is_staff").unwrap_or(true);
                let needed = if is_staff { "manage_staff" } else { "manage_users" };
                crate::account::require_perm(ctx, needed).await?;
            }
        }
        "Address" => {
            let target_aid: i32 = raw.parse().unwrap_or(-1);
            let exists = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT 1 FROM account_address WHERE id = $1::int LIMIT 1",
                    [target_aid.into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some();
            if !exists {
                return Ok((
                    vec![err_field("id", "NOT_FOUND", "Couldn't resolve address.".into())],
                    None,
                ));
            }
            let is_owner = if !private {
                match crate::account::requester(ctx, db).await {
                    Ok((uid, _)) => db
                        .query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT 1 FROM account_user_addresses WHERE address_id = $1::int AND user_id = $2::int LIMIT 1",
                            [target_aid.into(), uid.into()],
                        ))
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .is_some(),
                    Err(_) => false,
                }
            } else {
                false
            };
            if is_owner {
                allow_private_read = false;
            } else {
                let has_staff_owner = db
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT 1 FROM account_user_addresses ua JOIN account_user u ON u.id = ua.user_id WHERE ua.address_id = $1::int AND u.is_staff = true LIMIT 1",
                        [target_aid.into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some();
                if has_staff_owner {
                    crate::account::require_perm(ctx, "manage_staff").await?;
                } else {
                    let is_warehouse = db
                        .query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT 1 FROM warehouse_warehouse WHERE address_id = $1::int LIMIT 1",
                            [target_aid.into()],
                        ))
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .is_some();
                    if is_warehouse {
                        if private {
                            return Err(crate::common::permission_denied(&[]));
                        }
                        crate::account::require_perm(ctx, "manage_products").await?;
                    } else {
                        let is_site = db
                            .query_one(Statement::from_sql_and_values(
                                sea_orm::DatabaseBackend::Postgres,
                                "SELECT 1 FROM site_sitesettings WHERE company_address_id = $1::int LIMIT 1",
                                [target_aid.into()],
                            ))
                            .await
                            .map_err(|e| Error::new(e.to_string()))?
                            .is_some();
                        if is_site {
                            if private {
                                return Err(crate::common::permission_denied(&[]));
                            }
                            crate::account::require_perm(ctx, "manage_settings").await?;
                        } else {
                            crate::account::require_perm(ctx, "manage_users").await?;
                        }
                    }
                }
            }
        }
        "App" => {
            let target_aid: i32 = raw.parse().unwrap_or(-1);
            let is_opaque_self = crate::account::app_caller(ctx, db)
                .await
                .is_ok_and(|aid| aid == target_aid);
            if !is_opaque_self {
                let is_thirdparty_self = !private
                    && thirdparty_app_caller(ctx, db)
                        .await
                        .is_some_and(|aid| aid == target_aid);
                if is_thirdparty_self {
                    allow_private_read = false;
                } else {
                    crate::account::require_perm(ctx, "manage_apps").await?;
                }
            }
        }
        "Attribute" => {
            let target_aid: i32 = raw.parse().unwrap_or(-1);
            let row = db
                .query_one(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT type FROM attribute_attribute WHERE id = $1::int LIMIT 1",
                    [target_aid.into()],
                ))
                .await
                .map_err(|e| Error::new(e.to_string()))?;
            let Some(ar) = row else {
                return Ok((
                    vec![err_field("id", "NOT_FOUND", "Couldn't resolve attribute.".into())],
                    None,
                ));
            };
            let atype = ar.try_get::<String>("", "type").unwrap_or_default();
            let needed = match atype.as_str() {
                "page-type" => "manage_page_types_and_attributes",
                "customer-type" => "manage_customer_types_and_attributes",
                _ => "manage_product_types_and_attributes",
            };
            crate::account::require_perm(ctx, needed).await?;
        }
        "Payment" if !private => {
            let target_pid: i32 = raw.parse().unwrap_or(-1);
            let is_app = crate::account::app_caller(ctx, db).await.is_ok();
            let req_user = crate::account::requester(ctx, db).await.ok();
            let is_staff = match &req_user {
                Some((uid, _)) => match db
                    .query_one(Statement::from_sql_and_values(
                        sea_orm::DatabaseBackend::Postgres,
                        "SELECT is_staff FROM account_user WHERE id = $1::int LIMIT 1",
                        [(*uid).into()],
                    ))
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                {
                    Some(r) => r.try_get::<bool>("", "is_staff").unwrap_or(true),
                    None => true,
                },
                None => false,
            };
            if is_app || is_staff {
                crate::account::require_perm(ctx, "handle_payments").await?;
            } else {
                let req_uid = req_user.map(|(uid, _)| uid).filter(|&u| u > 0);
                let is_owner = match req_uid {
                    Some(uid) => db
                        .query_one(Statement::from_sql_and_values(
                            sea_orm::DatabaseBackend::Postgres,
                            "SELECT 1 FROM payment_payment p JOIN order_order o ON o.id = p.order_id WHERE p.id = $1::int AND o.user_id = $2::int LIMIT 1",
                            [target_pid.into(), uid.into()],
                        ))
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .is_some(),
                    None => false,
                };
                if is_owner {
                    allow_private_read = false;
                } else {
                    crate::account::require_perm(ctx, "handle_payments").await?;
                }
            }
        }
        _ => {
            if let Some(perms) = perm_for_type(&ty, private) {
                if perms.is_empty() {
                    // Public Checkout metadata: no permission required.
                    allow_private_read = false;
                } else {
                    crate::account::require_any_perm(ctx, perms).await?;
                }
            } else {
                crate::account::require_staff_or_app(ctx).await?;
            }
        }
    }
    if input.iter().any(|i| i.key.trim().is_empty()) {
        return Ok((
            vec![err_field("input", "REQUIRED", "Key cannot be empty.".into())],
            None,
        ));
    }
    let col = if private {
        "private_metadata"
    } else {
        "metadata"
    };
    let sib_col = if private {
        "metadata"
    } else {
        "private_metadata"
    };
    let merge_obj = if !input.is_empty() {
        let mut map = serde_json::Map::new();
        for i in input {
            map.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
        }
        Some(serde_json::Value::Object(map).to_string())
    } else {
        None
    };
    let drop_json = if !drop_keys.is_empty() {
        Some(serde_json::to_string(drop_keys).map_err(|e| Error::new(e.to_string()))?)
    } else {
        None
    };
    let touch_clause = |table: &str, ty: &str, col: &str, new_expr: &str| -> String {
        if ty == "Checkout" {
            format!(", last_change = CASE WHEN COALESCE({col}, '{{}}'::jsonb) IS DISTINCT FROM ({new_expr}) THEN NOW() ELSE last_change END")
        } else if matches!(
            table,
            "account_user"
                | "discount_promotion"
                | "order_order"
                | "product_product"
                | "product_productvariant"
                | "product_category"
        ) {
            ", updated_at = NOW()".to_string()
        } else if matches!(table, "payment_payment" | "payment_transactionitem") {
            ", modified_at = NOW()".to_string()
        } else {
            String::new()
        }
    };
    let (sql, vals): (String, Vec<sea_orm::Value>) = match (merge_obj, drop_json) {
        (Some(m), None) => {
            let new_expr = format!("COALESCE({col}, '{{}}'::jsonb) || $1::jsonb");
            let touch = touch_clause(table, &ty, col, &new_expr);
            (
                format!(
                    "UPDATE {table} SET {col} = {new_expr}{touch} \
                     WHERE {pk_col} = $2::{cast} \
                     RETURNING {col}, {sib_col}"
                ),
                vec![m.into(), raw.clone().into()],
            )
        }
        (None, Some(d)) => {
            let new_expr = format!(
                "COALESCE({col}, '{{}}'::jsonb) - ARRAY(SELECT jsonb_array_elements_text($1::jsonb))"
            );
            let touch = touch_clause(table, &ty, col, &new_expr);
            (
                format!(
                    "UPDATE {table} SET {col} = {new_expr}{touch} \
                     WHERE {pk_col} = $2::{cast} \
                     RETURNING {col}, {sib_col}"
                ),
                vec![d.into(), raw.clone().into()],
            )
        }
        (Some(m), Some(d)) => {
            let new_expr = format!(
                "(COALESCE({col}, '{{}}'::jsonb) || $1::jsonb) - ARRAY(SELECT jsonb_array_elements_text($2::jsonb))"
            );
            let touch = touch_clause(table, &ty, col, &new_expr);
            (
                format!(
                    "UPDATE {table} SET {col} = {new_expr}{touch} \
                     WHERE {pk_col} = $3::{cast} \
                     RETURNING {col}, {sib_col}"
                ),
                vec![m.into(), d.into(), raw.clone().into()],
            )
        }
        (None, None) => (
            format!("SELECT {col}, {sib_col} FROM {table} WHERE {pk_col} = $1::{cast}"),
            vec![raw.clone().into()],
        ),
    };
    let stmt = Statement::from_sql_and_values(sea_orm::DatabaseBackend::Postgres, sql, vals);
    let row = db
        .query_one(stmt)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some(row) = row else {
        return Ok((
            vec![err_field("id", "NOT_FOUND", format!("{ty} {raw} not found"))],
            None,
        ));
    };
    let cur_val: serde_json::Value = row
        .try_get::<serde_json::Value>("", col)
        .unwrap_or(serde_json::Value::Null);
    if ty == "Checkout" && (!input.is_empty() || !drop_keys.is_empty()) {
        // Saleor 3.23 stores Checkout metadata in `checkout_checkoutmetadata`.
        // Apply merge/drop directly against that row (starting from existing row if present)
        // so Django-created CheckoutMetadata entries aren't wiped by empty legacy columns.
        let mut base = match db
            .query_one(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                format!("SELECT {col} FROM checkout_checkoutmetadata WHERE checkout_id = $1::uuid"),
                vec![raw.clone().into()],
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .and_then(|r| r.try_get::<serde_json::Value>("", col).ok())
            .and_then(|v| v.as_object().cloned())
        {
            Some(m) => m,
            None => cur_val.as_object().cloned().unwrap_or_default(),
        };
        for i in input {
            base.insert(i.key.clone(), serde_json::Value::String(i.value.clone()));
        }
        for k in drop_keys {
            base.remove(k);
        }
        let synced = serde_json::Value::Object(base);
        let val_json = serde_json::to_string(&synced).unwrap_or_else(|_| "{}".into());
        db.execute(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!(
                "INSERT INTO checkout_checkoutmetadata (checkout_id, metadata, private_metadata) \
                 VALUES ($1::uuid, CASE WHEN '{col}' = 'metadata' THEN $2::jsonb ELSE '{{}}'::jsonb END, CASE WHEN '{col}' = 'private_metadata' THEN $2::jsonb ELSE '{{}}'::jsonb END) \
                 ON CONFLICT (checkout_id) DO UPDATE SET {col} = $2::jsonb"
            ),
            vec![raw.clone().into(), val_json.clone().into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        db.execute(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!("UPDATE checkout_checkout SET {col} = $2::jsonb, last_change = NOW() WHERE token = $1::uuid"),
            vec![raw.clone().into(), val_json.into()],
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?;
        let items = common::json_to_metadata_items(&synced);
        let sib_items = if !private && !allow_private_read {
            vec![]
        } else {
            let sib_val: serde_json::Value = row
                .try_get::<serde_json::Value>("", sib_col)
                .unwrap_or(serde_json::Value::Null);
            common::json_to_metadata_items(&sib_val)
        };
        let (md, pmd) = if private {
            (sib_items, items)
        } else {
            (items, sib_items)
        };
        let item_gid = if common::split_gid_or_raw(&id.0).is_some() {
            id.0.clone()
        } else {
            common::gid(&ty, &raw)
        };
        return Ok((vec![], build_item(&ty, item_gid, md, pmd)));
    }
    let items = common::json_to_metadata_items(&cur_val);
    let sib_items = if !private && !allow_private_read {
        vec![]
    } else {
        let sib_val: serde_json::Value = row
            .try_get::<serde_json::Value>("", sib_col)
            .unwrap_or(serde_json::Value::Null);
        common::json_to_metadata_items(&sib_val)
    };
    let (md, pmd) = if private {
        (sib_items, items)
    } else {
        (items, sib_items)
    };
    let item_gid = if common::split_gid_or_raw(&id.0).is_some() {
        id.0.clone()
    } else {
        common::gid(&ty, &raw)
    };
    Ok((vec![], build_item(&ty, item_gid, md, pmd)))
}

/// Minimal item: global id + both metadata lists (all dashboard selects).
#[allow(clippy::too_many_lines)]
fn build_item(
    ty: &str,
    gid: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> Option<gen::ObjectWithMetadata> {
    Some(match ty {
        "Product" => gen::ObjectWithMetadata::Product(lit_product(gid, metadata, private_metadata)),
        "ProductVariant" => gen::ObjectWithMetadata::ProductVariant(lit_product_variant(
            gid,
            metadata,
            private_metadata,
        )),
        "Category" => {
            gen::ObjectWithMetadata::Category(lit_category(gid, metadata, private_metadata))
        }
        "Collection" => {
            gen::ObjectWithMetadata::Collection(lit_collection(gid, metadata, private_metadata))
        }
        "ProductType" => {
            gen::ObjectWithMetadata::ProductType(lit_product_type(gid, metadata, private_metadata))
        }
        "ProductMedia" => gen::ObjectWithMetadata::ProductMedia(lit_product_media(
            gid,
            metadata,
            private_metadata,
        )),
        "Attribute" => {
            gen::ObjectWithMetadata::Attribute(lit_attribute(gid, metadata, private_metadata))
        }
        "User" => gen::ObjectWithMetadata::User(lit_user(gid, metadata, private_metadata)),
        "Address" => gen::ObjectWithMetadata::Address(crate::order::GqlAddress {
            id: ID(gid),
            city: String::new(),
            city_area: String::new(),
            company_name: String::new(),
            country: common::GqlCountryDisplay {
                code: String::new(),
                country: String::new(),
            },
            country_area: String::new(),
            first_name: String::new(),
            last_name: String::new(),
            phone: None,
            postal_code: String::new(),
            street_address_1: String::new(),
            street_address_2: String::new(),
            metadata,
            private_metadata,
            is_default_shipping_address: None,
            is_default_billing_address: None,
        }),
        "Page" => gen::ObjectWithMetadata::Page(lit_page(gid, metadata, private_metadata)),
        "PageType" => {
            gen::ObjectWithMetadata::PageType(lit_page_type(gid, metadata, private_metadata))
        }
        "Menu" => gen::ObjectWithMetadata::Menu(lit_menu(gid, metadata, private_metadata)),
        "MenuItem" => {
            gen::ObjectWithMetadata::MenuItem(lit_menu_item(gid, metadata, private_metadata))
        }
        "Voucher" => gen::ObjectWithMetadata::Voucher(lit_voucher(gid, metadata, private_metadata)),
        "ShippingMethod" => gen::ObjectWithMetadata::ShippingMethod(lit_shipping_method(
            gid,
            metadata,
            private_metadata,
        )),
        "ShippingMethodType" => gen::ObjectWithMetadata::ShippingMethodType(
            lit_shipping_method_type(gid, metadata, private_metadata),
        ),
        "ShippingZone" => gen::ObjectWithMetadata::ShippingZone(lit_shipping_zone(
            gid,
            metadata,
            private_metadata,
        )),
        "TaxClass" => {
            gen::ObjectWithMetadata::TaxClass(lit_tax_class(gid, metadata, private_metadata))
        }
        "TaxConfiguration" => gen::ObjectWithMetadata::TaxConfiguration(gen::TaxConfiguration {
            id: Some(ID(gid)),
            private_metadata,
            metadata,
            channel: None,
            charge_taxes: None,
            tax_calculation_strategy: None,
            display_gross_prices: None,
            prices_entered_with_tax: None,
            countries: vec![],
            tax_app_id: None,
            use_weighted_tax_for_shipping: None,
        }),
        "GiftCard" => {
            gen::ObjectWithMetadata::GiftCard(lit_gift_card(gid, metadata, private_metadata))
        }
        "Channel" => gen::ObjectWithMetadata::Channel(lit_channel(gid, metadata, private_metadata)),
        "Invoice" => gen::ObjectWithMetadata::Invoice(lit_invoice(gid, metadata, private_metadata)),
        "Fulfillment" => {
            gen::ObjectWithMetadata::Fulfillment(lit_fulfillment(gid, metadata, private_metadata))
        }
        "App" => gen::ObjectWithMetadata::App(lit_app(gid, metadata, private_metadata)),
        "OrderLine" => {
            gen::ObjectWithMetadata::OrderLine(lit_order_line(gid, metadata, private_metadata))
        }
        "Order" => gen::ObjectWithMetadata::Order(lit_order(gid, metadata, private_metadata)),
        "Checkout" => gen::ObjectWithMetadata::Checkout(gen::Checkout {
            id: Some(ID(gid)),
            created: None,
            tax_exemption: Some(false),
            metadata,
            private_metadata,
        }),
        "Promotion" => {
            gen::ObjectWithMetadata::Promotion(lit_promotion(gid, metadata, private_metadata))
        }
        "Sale" => gen::ObjectWithMetadata::Sale(gen::Sale {
            id: Some(ID(gid)),
            private_metadata,
            metadata,
            name: None,
            r#type: None,
            start_date: None,
            end_date: None,
            channel_listings: vec![],
        }),
        "Warehouse" => {
            gen::ObjectWithMetadata::Warehouse(lit_warehouse(gid, metadata, private_metadata))
        }
        "CustomerType" => gen::ObjectWithMetadata::CustomerType(gen::CustomerType {
            id: Some(ID(gid)),
            metadata,
            name: None,
            slug: None,
            is_default: None,
            attributes: vec![],
        }),
        "Payment" => gen::ObjectWithMetadata::Payment(gen::Payment {
            id: Some(ID(gid)),
            private_metadata,
            metadata,
            gateway: None,
            is_active: None,
            modified: None,
            payment_method_type: None,
            actions: vec![],
            total: None,
            captured_amount: None,
            transactions: vec![],
            available_capture_amount: None,
            available_refund_amount: None,
        }),
        "TransactionItem" => gen::ObjectWithMetadata::TransactionItem(gen::TransactionItem {
            id: Some(ID(gid)),
            private_metadata,
            metadata,
            created_at: None,
            actions: vec![],
            authorized_amount: None,
            authorize_pending_amount: None,
            refunded_amount: None,
            refund_pending_amount: None,
            canceled_amount: None,
            cancel_pending_amount: None,
            charged_amount: None,
            charge_pending_amount: None,
            message: None,
            name: None,
            psp_reference: None,
            events: vec![],
            created_by: None,
            external_url: None,
            payment_method_details: None,
        }),
        "Shop" => gen::ObjectWithMetadata::Shop(gen::Shop {
            id: Some(ID(gid)),
            private_metadata,
            metadata,
            available_payment_gateways: vec![],
            available_external_authentications: vec![],
            channel_currencies: vec![],
            default_country: None,
            default_mail_sender_name: None,
            default_mail_sender_address: None,
            description: None,
            domain: None,
            languages: vec![],
            name: None,
            permissions: vec![],
            fulfillment_auto_approve: None,
            fulfillment_allow_unpaid: None,
            allow_storefront_traffic: None,
            default_weight_unit: None,
            reserve_stock_duration_anonymous_user: None,
            reserve_stock_duration_authenticated_user: None,
            limit_quantity_per_checkout: None,
            company_address: None,
            customer_set_password_url: None,
            staff_notification_recipients: vec![],
            enable_account_confirmation_by_email: None,
            limits: None,
            announcements: vec![],
            version: None,
            available_tax_apps: vec![],
            preserve_all_address_fields: None,
            password_login_mode: None,
            use_legacy_shipping_zone_stock_availability: None,
            use_legacy_update_webhook_emission: None,
        }),
        _ => return None,
    })
}

fn meta_err(field: Option<&str>, code: &str, msg: impl Into<String>) -> gen::MetadataError {
    gen::MetadataError {
        field: field.map(str::to_string),
        message: Some(msg.into()),
        code: Some(code.to_string()),
    }
}

async fn resolve_meta_id(
    ctx: &Context<'_>,
    id: Option<ID>,
    external_reference: Option<String>,
    obj_type: Option<gen::ExternalReferenceTypeEnum>,
) -> std::result::Result<ID, Result<gen::MetadataError, Error>> {
    if id.is_some() && external_reference.is_some() {
        return Err(Ok(meta_err(
            None,
            "GRAPHQL_ERROR",
            "Argument 'id' cannot be combined with 'externalReference'",
        )));
    }
    if obj_type.is_some() && external_reference.is_none() {
        return Err(Ok(meta_err(
            Some("type"),
            "INVALID",
            "Argument 'type' can only be used with 'externalReference'.",
        )));
    }
    if let Some(raw_id) = id {
        return Ok(raw_id);
    }
    let Some(ext) = external_reference else {
        return Err(Ok(meta_err(
            None,
            "GRAPHQL_ERROR",
            "At least one of arguments is required: 'id', 'externalReference'.",
        )));
    };
    let Some(ty) = obj_type else {
        return Err(Ok(meta_err(
            Some("type"),
            "REQUIRED",
            "Argument 'type' is required when 'externalReference' is provided.",
        )));
    };
    let (perms, table, gql_type): (&[&str], &str, &str) = match ty {
        gen::ExternalReferenceTypeEnum::ATTRIBUTE => (&["manage_product_types_and_attributes", "manage_page_types_and_attributes"], "attribute_attribute", "Attribute"),
        gen::ExternalReferenceTypeEnum::CATEGORY => (&["manage_products"], "product_category", "Category"),
        gen::ExternalReferenceTypeEnum::COLLECTION => (&["manage_products"], "product_collection", "Collection"),
        gen::ExternalReferenceTypeEnum::ORDER => (&["manage_orders", "handle_taxes"], "order_order", "Order"),
        gen::ExternalReferenceTypeEnum::PRODUCT => (&["manage_products"], "product_product", "Product"),
        gen::ExternalReferenceTypeEnum::PRODUCTVARIANT => (&["manage_products"], "product_productvariant", "ProductVariant"),
        gen::ExternalReferenceTypeEnum::PROMOTION => (&["manage_discounts"], "discount_promotion", "Promotion"),
        gen::ExternalReferenceTypeEnum::VOUCHER => (&["manage_discounts"], "discount_voucher", "Voucher"),
        gen::ExternalReferenceTypeEnum::WAREHOUSE => (&["manage_products"], "warehouse_warehouse", "Warehouse"),
    };
    // Check permission BEFORE lookup so unauthorized callers never probe existence.
    if let Err(e) = crate::account::require_any_perm(ctx, perms).await {
        return Err(Err(e));
    }
    let db = match ctx.data::<GqlContext>().and_then(|g| g.db().map_err(Error::new)) {
        Ok(d) => d,
        Err(e) => return Err(Err(e)),
    };
    use sea_orm::{ConnectionTrait, Statement};
    let sql = format!("SELECT id::text AS pk FROM {table} WHERE external_reference = $1 LIMIT 1");
    let row = match db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            sql,
            [ext.clone().into()],
        ))
        .await
    {
        Ok(r) => r,
        Err(e) => return Err(Err(Error::new(e.to_string()))),
    };
    let Some(pk) = row.and_then(|r| r.try_get::<String>("", "pk").ok()) else {
        return Err(Ok(meta_err(
            Some("externalReference"),
            "NOT_FOUND",
            format!("Couldn't resolve to a node: {ext}"),
        )));
    };
    Ok(ID(crate::common::gid(gql_type, pk)))
}

#[Object]
impl MetadataMutation {
    async fn update_metadata(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        #[graphql(name = "type")] obj_type: Option<gen::ExternalReferenceTypeEnum>,
        input: Vec<MetadataInput>,
    ) -> Result<gen::UpdateMetadata> {
        let resolved = match resolve_meta_id(ctx, id, external_reference, obj_type).await {
            Ok(i) => i,
            Err(Ok(e)) => return Ok(gen::UpdateMetadata { errors: vec![e], item: None }),
            Err(Err(e)) => return Err(e),
        };
        let (errors, item) = apply(ctx, &resolved, &input, &[], false).await?;
        Ok(gen::UpdateMetadata { errors, item })
    }
    async fn delete_metadata(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        #[graphql(name = "type")] obj_type: Option<gen::ExternalReferenceTypeEnum>,
        keys: Vec<String>,
    ) -> Result<gen::DeleteMetadata> {
        let resolved = match resolve_meta_id(ctx, id, external_reference, obj_type).await {
            Ok(i) => i,
            Err(Ok(e)) => return Ok(gen::DeleteMetadata { errors: vec![e], item: None }),
            Err(Err(e)) => return Err(e),
        };
        let (errors, item) = apply(ctx, &resolved, &[], &keys, false).await?;
        Ok(gen::DeleteMetadata { errors, item })
    }
    async fn update_private_metadata(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        #[graphql(name = "type")] obj_type: Option<gen::ExternalReferenceTypeEnum>,
        input: Vec<MetadataInput>,
    ) -> Result<gen::UpdatePrivateMetadata> {
        let resolved = match resolve_meta_id(ctx, id, external_reference, obj_type).await {
            Ok(i) => i,
            Err(Ok(e)) => return Ok(gen::UpdatePrivateMetadata { errors: vec![e], item: None }),
            Err(Err(e)) => return Err(e),
        };
        let (errors, item) = apply(ctx, &resolved, &input, &[], true).await?;
        Ok(gen::UpdatePrivateMetadata { errors, item })
    }
    async fn delete_private_metadata(
        &self,
        ctx: &Context<'_>,
        id: Option<ID>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        #[graphql(name = "type")] obj_type: Option<gen::ExternalReferenceTypeEnum>,
        keys: Vec<String>,
    ) -> Result<gen::DeletePrivateMetadata> {
        let resolved = match resolve_meta_id(ctx, id, external_reference, obj_type).await {
            Ok(i) => i,
            Err(Ok(e)) => return Ok(gen::DeletePrivateMetadata { errors: vec![e], item: None }),
            Err(Err(e)) => return Err(e),
        };
        let (errors, item) = apply(ctx, &resolved, &[], &keys, true).await?;
        Ok(gen::DeletePrivateMetadata { errors, item })
    }
}

pub(crate) fn lit_product(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Product {
    gen::Product {
        id: Some(ID(id)),
        available_for_purchase_at: None,
        private_metadata,
        metadata,
        seo_title: None,
        seo_description: None,
        name: None,
        description: None,
        product_type: None,
        slug: None,
        category: None,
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
    }
}

pub(crate) fn lit_product_variant(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::ProductVariant {
    gen::ProductVariant {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        sku: None,
        product: None,
        track_inventory: None,
        quantity_limit_per_customer: None,
        weight: None,
        channel_listings: vec![],
        media: vec![],
        stocks: vec![],
        quantity_available: None,
        updated_at: None,
    }
}

pub(crate) fn lit_category(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Category {
    gen::Category {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        seo_title: None,
        seo_description: None,
        name: None,
        description: None,
        full_description: None,
        slug: None,
        parent: None,
        level: None,
        updated_at: None,
        external_reference: None,
    }
}

pub(crate) fn lit_collection(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Collection {
    gen::Collection {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        seo_title: None,
        seo_description: None,
        name: None,
        description: None,
        full_description: None,
        slug: None,
        channel_listings: vec![],
        external_reference: None,
    }
}

pub(crate) fn lit_product_type(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::ProductType {
    gen::ProductType {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        slug: None,
        has_variants: None,
        is_shipping_required: None,
        weight: None,
        kind: None,
        tax_class: None,
        assigned_variant_attributes: vec![],
        product_attributes: vec![],
    }
}

pub(crate) fn lit_product_media(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::ProductMedia {
    gen::ProductMedia {
        id: Some(ID(id)),
        r#type: None,
        private_metadata,
        metadata,
        sort_order: None,
        alt: None,
        oembed_data: None,
    }
}

pub(crate) fn lit_attribute(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Attribute {
    gen::Attribute {
        id: Some(ID(id)),
        r#type: None,
        private_metadata,
        metadata,
        input_type: None,
        entity_type: None,
        reference_types: vec![],
        name: None,
        slug: None,
        unit: None,
        value_required: None,
        visible_in_storefront: None,
        with_choices: None,
        filterable_in_storefront: None,
        available_in_grid: None,
        storefront_search_position: None,
    }
}

pub(crate) fn lit_user(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::User {
    gen::User {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        email: None,
        first_name: None,
        last_name: None,
        is_staff: None,
        is_active: None,
        is_confirmed: None,
        addresses: vec![],
        note: None,
        user_permissions: vec![],
        permission_groups: vec![],
        editable_groups: vec![],
        accessible_channels: vec![],
        restricted_access_to_channels: None,
        default_shipping_address: None,
        default_billing_address: None,
        external_reference: None,
        customer_type: None,
        last_login: None,
        date_joined: None,
    }
}

pub(crate) fn lit_page(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Page {
    gen::Page {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        seo_title: None,
        seo_description: None,
        title: None,
        content: None,
        published_at: None,
        is_published: None,
        slug: None,
        page_type: None,
        attributes: vec![],
    }
}

pub(crate) fn lit_page_type(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::PageType {
    gen::PageType {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        slug: None,
        attributes: vec![],
        has_pages: None,
    }
}

pub(crate) fn lit_menu(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Menu {
    gen::Menu {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        items: vec![],
    }
}

pub(crate) fn lit_menu_item(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::MenuItem {
    gen::MenuItem {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        menu: None,
        category: None,
        collection: None,
        page: None,
        level: None,
        children: vec![],
        url: None,
    }
}

pub(crate) fn lit_voucher(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Voucher {
    gen::Voucher {
        id: Some(ID(id)),
        r#type: None,
        private_metadata,
        metadata,
        name: None,
        external_reference: None,
        code: None,
        usage_limit: None,
        used: None,
        start_date: None,
        end_date: None,
        apply_once_per_order: None,
        apply_once_per_customer: None,
        single_use: None,
        only_for_staff: None,
        min_checkout_items_quantity: None,
        countries: vec![],
        discount_value_type: None,
        channel_listings: vec![],
    }
}

pub(crate) fn lit_warehouse(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Warehouse {
    gen::Warehouse {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        slug: None,
        email: None,
        is_private: None,
        address: None,
        click_and_collect_option: None,
        company_name: None,
        external_reference: None,
    }
}

pub(crate) fn lit_shipping_method(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::ShippingMethod {
    gen::ShippingMethod {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        price: None,
        active: None,
        message: None,
        minimum_order_price: None,
        minimum_delivery_days: None,
    }
}

pub(crate) fn lit_shipping_zone(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::ShippingZone {
    gen::ShippingZone {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        default: None,
        price_range: None,
        countries: vec![],
        shipping_methods: vec![],
        warehouses: vec![],
        channels: vec![],
        description: None,
    }
}

pub(crate) fn lit_tax_class(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::TaxClass {
    gen::TaxClass {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        name: None,
        countries: vec![],
    }
}

pub(crate) fn lit_gift_card(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::GiftCard {
    gen::GiftCard {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        display_code: None,
        last4_code_chars: None,
        code: None,
        created: None,
        created_by: None,
        created_by_email: None,
        assigned_to: None,
        assigned_to_email: None,
        last_used_on: None,
        expiry_date: None,
        app: None,
        product: None,
        events: vec![],
        tags: vec![],
        bought_in_channel: None,
        is_active: None,
        initial_balance: None,
        current_balance: None,
    }
}

pub(crate) fn lit_channel(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Channel {
    gen::Channel {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        slug: None,
        name: None,
        is_active: None,
        currency_code: None,
        has_orders: None,
        default_country: None,
        warehouses: vec![],
        stock_settings: None,
        order_settings: None,
        checkout_settings: None,
        payment_settings: None,
        tax_configuration: None,
    }
}

pub(crate) fn lit_invoice(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Invoice {
    gen::Invoice {
        private_metadata,
        metadata,
        status: None,
        created_at: None,
        id: Some(ID(id)),
        number: None,
        url: None,
        order: None,
    }
}

pub(crate) fn lit_fulfillment(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Fulfillment {
    gen::Fulfillment {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        fulfillment_order: None,
        status: None,
        tracking_number: None,
        created: None,
        lines: vec![],
        warehouse: None,
        shipping_refunded_amount: None,
        total_refunded_amount: None,
        reason: None,
        reason_reference: None,
    }
}

pub(crate) fn lit_app(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::App {
    gen::App {
        id: Some(ID(id)),
        r#type: None,
        private_metadata,
        metadata,
        identifier: None,
        permissions: vec![],
        created: None,
        is_active: None,
        name: None,
        tokens: vec![],
        webhooks: vec![],
        about_app: None,
        data_privacy_url: None,
        homepage_url: None,
        support_url: None,
        app_url: None,
        manifest_url: None,
        version: None,
        access_token: None,
        author: None,
        brand: None,
        deprecation_reason: None,
    }
}

pub(crate) fn lit_order(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Order {
    gen::Order {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        created: None,
        updated_at: None,
        status: None,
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
        number: None,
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
        available_shipping_methods: vec![],
        can_finalize: None,
        original: None,
        errors: vec![],
        status_display: None,
        payment_status_display: None,
    }
}

pub(crate) fn lit_promotion(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::Promotion {
    gen::Promotion {
        id: Some(ID(id)),
        r#type: None,
        private_metadata,
        metadata,
        name: None,
        external_reference: None,
        description: None,
        start_date: None,
        end_date: None,
        rules: vec![],
    }
}

pub(crate) fn lit_order_line(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::OrderLine {
    gen::OrderLine {
        id: Some(ID(id)),
        private_metadata,
        metadata,
        product_name: None,
        variant_name: None,
        product_sku: None,
        is_shipping_required: None,
        quantity: None,
        quantity_fulfilled: None,
        tax_rate: None,
        unit_price: None,
        undiscounted_unit_price: None,
        unit_discount: None,
        unit_discount_reason: None,
        unit_discount_value: None,
        unit_discount_type: None,
        total_price: None,
        undiscounted_total_price: None,
        is_price_overridden: None,
        price_override_reason: None,
        variant: None,
        allocations: vec![],
        quantity_to_fulfill: None,
        tax_class: None,
        voucher_code: None,
        is_gift: None,
        discounts: vec![],
        product_variant_id: None,
        tax_class_name: None,
        tax_class_metadata: vec![],
        tax_class_private_metadata: vec![],
        translated_variant_name: None,
        translated_product_name: None,
    }
}

pub(crate) fn lit_attribute_value(
    id: String,
    _metadata: Vec<crate::common::MetadataItem>,
    _private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::AttributeValue {
    gen::AttributeValue {
        id: Some(ID(id)),
        name: None,
        slug: None,
        value: None,
        input_type: None,
        reference: None,
        file: None,
        rich_text: None,
        plain_text: None,
        boolean: None,
        date: None,
        date_time: None,
    }
}

pub(crate) fn lit_shipping_method_type(
    id: String,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
) -> gen::ShippingMethodType {
    gen::ShippingMethodType {
        id: Some(ID(id)),
        r#type: None,
        private_metadata,
        metadata,
        name: None,
        description: None,
        channel_listings: vec![],
        postal_code_rules: vec![],
        minimum_order_weight: None,
        maximum_order_weight: None,
        maximum_delivery_days: None,
        minimum_delivery_days: None,
        tax_class: None,
    }
}
