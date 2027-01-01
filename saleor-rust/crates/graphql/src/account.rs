//! Account / Auth GraphQL: `me { ...User }` — the boot-time query the
//! Dashboard blocks on. Thin wrapper over the same JWT + DB the gRPC
//! `AuthService` uses (RSA_PRIVATE_KEY, `account_user`).

use async_graphql::*;

use sea_orm::EntityTrait;
use crate::context::{Bearer, GqlContext};
use crate::gen;

/// Effective address-book limit for this request (Django `MAX_USER_ADDRESSES`).
fn max_user_addresses(ctx: &Context<'_>) -> i64 {
    ctx.data_opt::<crate::context::MaxUserAddresses>()
        .map(|m| m.0)
        .unwrap_or(saleor_rustify_db::account_writes::MAX_USER_ADDRESSES)
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "UserPermission", complex)]
pub struct GqlUserPermission { pub code: String, pub name: String }

#[ComplexObject]
impl GqlUserPermission {
    /// Saleor `UserPermission.sourcePermissionGroups(userId)` — Dashboard
    /// permission-group pages. No group membership index in this backend
    /// yet → empty (documented gap, zero-cost).
    #[graphql(name = "sourcePermissionGroups")]
    async fn source_permission_groups(&self, user_id: Option<ID>) -> Vec<crate::gen::Group> {
        let _ = user_id;
        vec![]
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "Image")]
pub struct GqlImage { pub url: String, pub alt: Option<String> }

fn aerr(code: &str, field: Option<String>, message: String) -> GqlAccountError {
    GqlAccountError { field, message, code: code.into(), address_type: None, attributes: None }
}

fn serr(field: Option<String>, message: String) -> gen::StaffError {
    let lower = message.to_lowercase();
    let (inferred_field, inferred_code) = if lower.contains("out-of-scope") {
        (Some("id".to_string()), "OUT_OF_SCOPE_USER".to_string())
    } else if lower.contains("already exists") && lower.contains("email") {
        (Some("email".to_string()), "UNIQUE".to_string())
    } else {
        (
            crate::common::infer_error_field(&message),
            crate::common::infer_error_code(&message).to_string(),
        )
    };
    gen::StaffError {
        field: field.or(inferred_field),
        message: Some(message),
        code: Some(inferred_code),
    }
}

fn gerr(field: Option<String>, message: String) -> gen::PermissionGroupError {
    let lower = message.to_lowercase();
    let (inferred_field, inferred_code) = if lower.contains("a group with this name already exists") {
        (Some("name".to_string()), "UNIQUE".to_string())
    } else if lower.contains("out-of-scope permissions") {
        (Some("addPermissions".to_string()), "OUT_OF_SCOPE_PERMISSION".to_string())
    } else if lower.contains("out-of-scope users") {
        (Some("addUsers".to_string()), "OUT_OF_SCOPE_USER".to_string())
    } else if lower.contains("non-staff user") {
        (Some("addUsers".to_string()), "ASSIGN_NON_STAFF_MEMBER".to_string())
    } else {
        (
            crate::common::infer_error_field(&message),
            crate::common::infer_error_code(&message).to_string(),
        )
    };
    gen::PermissionGroupError {
        field: field.or(inferred_field),
        message: Some(message),
        code: Some(inferred_code),
    }
}

fn cterr(field: Option<String>, message: String) -> gen::CustomerTypeCreateError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::CustomerTypeCreateError { field, message: Some(message), code: Some(code) }
}

trait FromCreate {
    fn from_create(field: Option<String>, message: String) -> Self;
}

macro_rules! impl_from_create {
    ($($ty:ty),*) => {
        $(impl FromCreate for $ty {
            fn from_create(field: Option<String>, message: String) -> Self {
                let code = crate::common::infer_error_code(&message).to_string();
                let field = field.or_else(|| crate::common::infer_error_field(&message));
                Self { field, message: Some(message), code: Some(code) }
            }
        })*
    };
}

macro_rules! impl_from_create_attrs {
    ($($ty:ty),*) => {
        $(impl FromCreate for $ty {
            fn from_create(field: Option<String>, message: String) -> Self {
                let code = crate::common::infer_error_code(&message).to_string();
                let field = field.or_else(|| crate::common::infer_error_field(&message));
                Self { field, message: Some(message), code: Some(code), attributes: vec![] }
            }
        })*
    };
}

impl_from_create!(
    gen::CustomerTypeUpdateError,
    gen::CustomerTypeDeleteError,
    gen::CustomerTypeUnassignAttributesError
);

impl_from_create_attrs!(
    gen::CustomerTypeAssignAttributesError
);

fn cterr_u(field: Option<String>, message: String) -> gen::CustomerTypeUpdateError {
    gen::CustomerTypeUpdateError::from_create(field, message)
}
fn cterr_d(field: Option<String>, message: String) -> gen::CustomerTypeDeleteError {
    gen::CustomerTypeDeleteError::from_create(field, message)
}
fn cterr_a(field: Option<String>, message: String) -> gen::CustomerTypeAssignAttributesError {
    gen::CustomerTypeAssignAttributesError::from_create(field, message)
}
fn cterr_un(field: Option<String>, message: String) -> gen::CustomerTypeUnassignAttributesError {
    gen::CustomerTypeUnassignAttributesError::from_create(field, message)
}

fn shop_err(message: String) -> gen::ShopError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = crate::common::infer_error_field(&message);
    gen::ShopError { field, message: Some(message), code: Some(code) }
}

/// Customer-type assembly with ordered attributes (modeling pages).
async fn assemble_customer_type(db: &sea_orm::DatabaseConnection, ct: i32) -> Result<Option<gen::CustomerType>, String> {
    assemble_customer_type_filtered(db, ct, true).await
}

async fn assemble_customer_type_filtered(
    db: &sea_orm::DatabaseConnection,
    ct: i32,
    include_hidden: bool,
) -> Result<Option<gen::CustomerType>, String> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
    let Some(m) = saleor_rustify_db::entities::account_customertype::Entity::find_by_id(ct)
        .one(db).await.map_err(|e| e.to_string())? else { return Ok(None) };
    let aids: Vec<i32> = saleor_rustify_db::entities::attribute_attributecustomertype::Entity::find()
        .select_only().column(saleor_rustify_db::entities::attribute_attributecustomertype::Column::AttributeId)
        .filter(saleor_rustify_db::entities::attribute_attributecustomertype::Column::CustomerTypeId.eq(ct))
        .order_by_with_nulls(
            saleor_rustify_db::entities::attribute_attributecustomertype::Column::SortOrder,
            sea_orm::Order::Asc,
            sea_orm::sea_query::NullOrdering::Last,
        )
        .order_by_asc(saleor_rustify_db::entities::attribute_attributecustomertype::Column::Id)
        .into_tuple::<i32>().all(db).await.map_err(|e| e.to_string())?;
    let mut attributes = vec![];
    for aid in aids {
        if !include_hidden {
            let vis: Option<bool> = saleor_rustify_db::entities::attribute_attribute::Entity::find_by_id(aid)
                .select_only()
                .column(saleor_rustify_db::entities::attribute_attribute::Column::VisibleInStorefront)
                .into_tuple::<bool>()
                .one(db)
                .await
                .map_err(|e| e.to_string())?;
            if vis != Some(true) {
                continue;
            }
        }
        if let Some(attr) = crate::catalog::assemble_attribute(db, aid).await.map_err(|e| e.to_string())? {
            attributes.push(attr);
        }
    }
    Ok(Some(gen::CustomerType {
        id: Some(ID(crate::common::gid("CustomerType", ct))),
        metadata: crate::common::json_to_metadata_items(&serde_json::to_value(&m.metadata).unwrap_or(serde_json::Value::Null)),
        name: Some(m.name),
        slug: Some(m.slug),
        is_default: Some(m.is_default),
        attributes,
    }))
}

/// Resolve a user's customer type, falling back to the default customer type
/// when `customer_type_id` is unset (matching Saleor 3.23 backfill behavior).
async fn resolve_user_customer_type(
    db: &sea_orm::DatabaseConnection,
    ct_id: Option<i32>,
) -> Result<Option<gen::CustomerType>, String> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let target = match ct_id {
        Some(id) => Some(id),
        None => saleor_rustify_db::entities::account_customertype::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::account_customertype::Column::Id)
            .filter(saleor_rustify_db::entities::account_customertype::Column::IsDefault.eq(true))
            .into_tuple::<i32>()
            .one(db)
            .await
            .map_err(|e| e.to_string())?,
    };
    match target {
        Some(id) => assemble_customer_type(db, id).await,
        None => Ok(None),
    }
}

async fn assemble_recipient(db: &sea_orm::DatabaseConnection, rid: i32) -> Result<Option<gen::StaffNotificationRecipient>, String> {
    let row = saleor_rustify_db::entities::account_staffnotificationrecipient::Entity::find_by_id(rid)
        .one(db).await.map_err(|e| e.to_string())?;
    let Some(r) = row else { return Ok(None) };
    let user = match r.user_id {
        Some(uid) => slim_user_row(db, uid).await.map_err(|e| e.to_string())?,
        None => None,
    };
    Ok(Some(gen::StaffNotificationRecipient {
        id: Some(ID(crate::common::gid("StaffNotificationRecipient", rid))),
        user,
        email: r.staff_email,
        active: Some(r.active),
    }))
}

pub(crate) fn bearer_token(ctx: &Context<'_>) -> Result<String> {
    ctx.data_opt::<Bearer>().map(|b| b.0.as_str().to_string())
        .or_else(|| ctx.data_opt::<GqlContext>().and_then(|g| g.bearer.clone()))
        .ok_or_else(|| Error::new("authentication required"))
}

/// Calling app from an app-token bearer (Django's app-context auth).
/// Staff JWTs are rejected — problems attach to apps, not users.
pub(crate) async fn app_caller(ctx: &Context<'_>, db: &sea_orm::DatabaseConnection) -> Result<i32> {
    let token = bearer_token(ctx)?;
    match saleor_rustify_db::apps::verify_app_token(db, &token).await {
        Ok(Some(v)) => Ok(v.app_id),
        Ok(None) => Err(Error::new("invalid app token")),
        Err(e) => Err(Error::new(e.to_string())),
    }
}

/// Scope gate for app-token callers: returns `Some(caller_app_id)` when the
/// `require_perm` actor is the app sentinel (`0`), else `None` for users.
pub(crate) async fn app_scope(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    actor: i32,
) -> Result<Option<i32>> {
    if actor != 0 {
        return Ok(None);
    }
    Ok(Some(app_caller(ctx, db).await?))
}

/// Authenticated requester: valid access JWT + active user + matching token
/// key (rotation revokes). Returns (user id, claims user id).
pub(crate) async fn requester(ctx: &Context<'_>, db: &sea_orm::DatabaseConnection) -> Result<(i32, String)> {    let token = bearer_token(ctx)?;
    let claims = saleor_rustify_core::auth::decode(&token).map_err(|e| Error::new(format!("auth: {e}")))?;
    if claims.token_type != saleor_rustify_core::auth::TOKEN_TYPE_ACCESS {
        return Err(Error::new("authentication required"));
    }
    let uid = saleor_rustify_core::auth::parse_user_global_id(&claims.user_id).unwrap_or(0);
    let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
        .one(db).await.map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("user not found"))?;
    if !user.is_active || user.jwt_token_key != claims.token {
        return Err(Error::new("authentication required"));
    }
    Ok((uid, claims.user_id))
}

/// Require an authenticated staff user (or superuser) or an active app token.
/// Used for `privateMetadata` / `privateMetafield` / `privateMetafields` reads.
pub(crate) async fn require_staff_or_app(ctx: &Context<'_>) -> Result<()> {
    let g = ctx.data::<GqlContext>()?;
    let db = g.db()?;
    if let Ok((uid, _)) = requester(ctx, db).await {
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Some(u) = user {
            if u.is_superuser || u.is_staff {
                return Ok(());
            }
        }
        return Err(crate::common::permission_denied(&[]));
    }
    if let Ok(token) = bearer_token(ctx) {
        if saleor_rustify_db::apps::verify_app_token(db, &token)
            .await
            .ok()
            .flatten()
            .is_some()
        {
            return Ok(());
        }
    }
    Err(crate::common::permission_denied(&[]))
}

/// Require permission to read a `User`'s `privateMetadata` / `privateMetafield(s)`.
/// Matches Saleor `private_user_permissions`: staff targets require `manage_staff`,
/// non-staff targets require `manage_users`. Looks up `is_staff` from DB if unknown.
pub(crate) async fn require_user_private_meta_perm(
    ctx: &Context<'_>,
    is_staff: Option<bool>,
    user_id: Option<&ID>,
) -> Result<()> {
    let target_is_staff = match is_staff {
        Some(b) => b,
        None => {
            let Some(uid) = user_id.and_then(|id| saleor_rustify_db::catalog::parse_gid(&id.0)) else {
                return Err(crate::common::permission_denied(&["manage_staff", "manage_users"]));
            };
            let g = ctx.data::<GqlContext>()?;
            let db = g.db()?;
            let Some(u) = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            else {
                return Err(crate::common::permission_denied(&[]));
            };
            u.is_staff
        }
    };
    let required = if target_is_staff {
        "manage_staff"
    } else {
        "manage_users"
    };
    require_perm(ctx, required).await?;
    Ok(())
}

/// Verify that the requesting staff user has access to `channel_id` according
/// to `account_group.restricted_access_to_channels` and `account_group_channels`.
/// Superusers and active app tokens bypass channel restrictions.
pub(crate) async fn require_channel_access(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    channel_id: i32,
) -> Result<()> {
    let Ok((uid, _)) = requester(ctx, db).await else {
        // Fail closed: only allow bypassing channel restrictions for a verified
        // active app token; reject unauthenticated/invalid bearers.
        if let Ok(token) = bearer_token(ctx) {
            if saleor_rustify_db::apps::verify_app_token(db, &token)
                .await
                .map_err(|e| Error::new(e.to_string()))?
                .is_some()
            {
                return Ok(());
            }
        }
        return Err(crate::common::permission_denied(&[]));
    };
    use sea_orm::{ConnectionTrait, Statement};
    let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    if user.as_ref().is_some_and(|u| u.is_superuser) {
        return Ok(());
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
    if rows.is_empty() {
        return Ok(());
    }
    let any_unrestricted = rows
        .iter()
        .any(|r| !r.try_get::<bool>("", "restricted_access_to_channels").unwrap_or(true));
    if any_unrestricted {
        return Ok(());
    }
    let gids: Vec<i32> = rows
        .iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect();
    if gids.is_empty() {
        return Err(crate::common::permission_denied(&[]));
    }
    let ph = (1..=gids.len())
        .map(|i| format!("${}", i + 1))
        .collect::<Vec<_>>()
        .join(", ");
    let mut params: Vec<sea_orm::Value> = Vec::with_capacity(gids.len() + 1);
    params.push(channel_id.into());
    params.extend(gids.into_iter().map(Into::into));
    let allowed = db
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            format!(
                "SELECT 1 FROM account_group_channels \
                 WHERE channel_id = $1 AND group_id IN ({ph}) LIMIT 1"
            ),
            params,
        ))
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .is_some();
    if allowed {
        Ok(())
    } else {
        Err(crate::common::permission_denied(&[]))
    }
}

/// Fine-grained permission gate (Django `permission_required`): superusers
/// bypass, staff users need the codename, and app tokens need the grant.
pub async fn require_perm(ctx: &Context<'_>, codename: &str) -> Result<i32> {
    require_any_perm(ctx, &[codename]).await
}

/// Like `require_perm`, but only accepts a real user (never an app token).
/// `require_any_perm` returns `0` as the app-caller sentinel; mutations that
/// record the actor as a user id must reject that sentinel before writing.
pub(crate) async fn require_user_perm(ctx: &Context<'_>, codename: &str) -> Result<i32> {
    let uid = require_perm(ctx, codename).await?;
    if uid == 0 {
        return Err(crate::common::permission_denied(&[codename]));
    }
    Ok(uid)
}

/// Any-of gate for queries readable by several roles (Django OR-perms),
/// supporting both user JWTs and app bearer tokens.
pub(crate) async fn require_any_perm(ctx: &Context<'_>, codenames: &[&str]) -> Result<i32> {
    let g = ctx.data::<GqlContext>()?;
    let db = g.db()?;
    if let Ok((uid, _)) = requester(ctx, db).await {
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        if user.is_superuser {
            return Ok(uid);
        }
        for c in codenames {
            if saleor_rustify_db::auth::has_permission(db, uid, c)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                return Ok(uid);
            }
        }
        return Err(crate::common::permission_denied(codenames));
    }
    let Ok(token) = bearer_token(ctx) else {
        return Err(crate::common::permission_denied(codenames));
    };
    if let Some(app) = saleor_rustify_db::apps::verify_app_token(db, &token)
        .await
        .map_err(|e| Error::new(e.to_string()))?
    {
        let grants = saleor_rustify_db::apps::app_permissions(db, app.app_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if codenames.iter().any(|c| grants.iter().any(|g| g == c)) {
            return Ok(0);
        }
        return Err(crate::common::permission_denied(codenames));
    }
    Err(crate::common::permission_denied(codenames))
}

/// Permission gate allowing either a staff user (or superuser) with `codename`,
/// or an active app bearer token whose app holds `codename`.
pub async fn require_user_or_app_perm(ctx: &Context<'_>, codename: &str) -> Result<()> {
    let g = ctx.data::<GqlContext>()?;
    let db = g.db()?;
    if let Ok((uid, _)) = requester(ctx, db).await {
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        if user.is_superuser
            || saleor_rustify_db::auth::has_permission(db, uid, codename)
                .await
                .map_err(|e| Error::new(e.to_string()))?
        {
            return Ok(());
        }
        return Err(crate::common::permission_denied(&[codename]));
    }
    let app_id = app_caller(ctx, db).await?;
    let perms = saleor_rustify_db::apps::app_permissions(db, app_id)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    if perms.iter().any(|p| p == codename) {
        return Ok(());
    }
    Err(crate::common::permission_denied(&[codename]))
}

fn lite_channel(c: &saleor_rustify_db::commerce::ChannelView) -> gen::Channel {
    gen::Channel {
        id: Some(ID(crate::common::gid("Channel", &c.id))),
        private_metadata: vec![],
        metadata: vec![],
        slug: Some(c.slug.clone()),
        name: Some(c.slug.clone()),
        is_active: Some(c.is_active),
        currency_code: Some(c.currency_code.clone()),
        has_orders: None,
        default_country: Some(crate::common::GqlCountryDisplay { code: "US".into(), country: "United States".into() }),
        warehouses: vec![],
        stock_settings: None,
        order_settings: None,
        checkout_settings: None,
        payment_settings: None,
        tax_configuration: None,
    }
}

pub fn to_gql_address(m: &saleor_rustify_db::entities::account_address::Model) -> crate::order::GqlAddress {
    crate::order::GqlAddress {
        id: ID(crate::common::gid("Address", m.id)),
        city: m.city.clone(),
        city_area: m.city_area.clone(),
        company_name: m.company_name.clone(),
        country: crate::common::GqlCountryDisplay { code: m.country.clone(), country: m.country.clone() },
        country_area: m.country_area.clone(),
        first_name: m.first_name.clone(),
        last_name: m.last_name.clone(),
        phone: Some(m.phone.clone()),
        postal_code: m.postal_code.clone(),
        street_address_1: m.street_address_1.clone(),
        street_address_2: m.street_address_2.clone(),
        metadata: crate::common::json_to_metadata_items(&serde_json::to_value(&m.metadata).unwrap_or(serde_json::Value::Null)),
        private_metadata: crate::common::json_to_metadata_items(&serde_json::to_value(&m.private_metadata).unwrap_or(serde_json::Value::Null)),
        is_default_shipping_address: Some(false),
        is_default_billing_address: Some(false),
    }
}

async fn user_addresses(db: &sea_orm::DatabaseConnection, uid: i32) -> Result<Vec<crate::order::GqlAddress>, String> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let aids: Vec<i32> = saleor_rustify_db::entities::account_user_addresses::Entity::find()
        .select_only().column(saleor_rustify_db::entities::account_user_addresses::Column::AddressId)
        .filter(saleor_rustify_db::entities::account_user_addresses::Column::UserId.eq(uid))
        .into_tuple::<i32>().all(db).await.map_err(|e| format!("{e:?}"))?;
    let mut out = vec![];
    for aid in aids {
        if let Some(a) = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
            .one(db).await.map_err(|e| format!("{e:?}"))? {
            out.push(to_gql_address(&a));
        }
    }
    Ok(out)
}

async fn user_group_ids(db: &sea_orm::DatabaseConnection, uid: i32) -> Result<Vec<i32>, String> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    saleor_rustify_db::entities::account_user_groups::Entity::find()
        .select_only().column(saleor_rustify_db::entities::account_user_groups::Column::GroupId)
        .filter(saleor_rustify_db::entities::account_user_groups::Column::UserId.eq(uid))
        .into_tuple::<i32>().all(db).await.map_err(|e| format!("{e:?}"))
}

/// Full user assembly: identity + addresses + defaults + groups +
/// permissions + channels (dashboard details pages read all of these).
pub(crate) async fn assemble_user(db: &sea_orm::DatabaseConnection, uid: i32, claims_user_id: &str) -> Result<gen::User, String> {
    let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
        .one(db).await.map_err(|e| e.to_string())?
        .ok_or_else(|| "user not found".to_string())?;
    let perms = collect_permissions(db, uid).await.map_err(|e| e.to_string())?;
    let channels = saleor_rustify_db::commerce::list_channels(db).await.unwrap_or_default();
    let addresses = user_addresses(db, uid).await.map_err(|e| e.to_string())?;
    let gids = user_group_ids(db, uid).await.map_err(|e| e.to_string())?;
    let mut groups = vec![];
    for gid in &gids {
        if let Some(g) = assemble_group(db, *gid, true).await.map_err(|e| e.to_string())? {
            groups.push(g);
        }
    }
    let find_addr = |id: Option<i32>| -> Option<crate::order::GqlAddress> {
        id.and_then(|w| addresses.iter().find(|a| a.id.0 == crate::common::gid("Address", w)).cloned())
    };
    let default_shipping = find_addr(user.default_shipping_address_id);
    let default_billing = find_addr(user.default_billing_address_id);
    Ok(gen::User {
        id: Some(ID(crate::common::gid("User", claims_user_id))),
        private_metadata: crate::common::json_to_metadata_items(
            &serde_json::to_value(&user.private_metadata).unwrap_or(serde_json::Value::Null),
        ),
        metadata: crate::common::json_to_metadata_items(
            &serde_json::to_value(&user.metadata).unwrap_or(serde_json::Value::Null),
        ),
        email: Some(user.email),
        first_name: Some(user.first_name),
        last_name: Some(user.last_name),
        is_staff: Some(user.is_staff),
        is_active: Some(user.is_active),
        is_confirmed: Some(user.is_confirmed),
        addresses,
        note: user.note.clone(),
        user_permissions: perms.into_iter().map(|code| GqlUserPermission { code: code.clone(), name: code }).collect(),
        permission_groups: groups.clone(),
        editable_groups: groups,
        accessible_channels: channels.iter().map(lite_channel).collect(),
        restricted_access_to_channels: Some(false),
        default_shipping_address: default_shipping,
        default_billing_address: default_billing,
        external_reference: user.external_reference.clone(),
        customer_type: None,
        last_login: user.last_login.map(|t| t.into()),
        date_joined: Some(user.date_joined.into()),
    })
}

/// Permission-group assembly (dashboard group pages + `User.permissionGroups`).
async fn assemble_group(db: &sea_orm::DatabaseConnection, gid: i32, can_manage: bool) -> Result<Option<gen::Group>, String> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let Some(g) = saleor_rustify_db::entities::account_group::Entity::find_by_id(gid)
        .one(db).await.map_err(|e| e.to_string())? else { return Ok(None) };
    let member_ids: Vec<i32> = saleor_rustify_db::entities::account_user_groups::Entity::find()
        .select_only().column(saleor_rustify_db::entities::account_user_groups::Column::UserId)
        .filter(saleor_rustify_db::entities::account_user_groups::Column::GroupId.eq(gid))
        .into_tuple::<i32>().all(db).await.map_err(|e| e.to_string())?;
    let mut users = vec![];
    for uid in member_ids {
        // Slim rows break the User->Group->User cycle (dashboard refetches).
        if let Some(row) = slim_user_row(db, uid).await.map_err(|e| e.to_string())? {
            users.push(Box::new(row));
        }
    }
    let perm_ids: Vec<i32> = saleor_rustify_db::entities::account_group_permissions::Entity::find()
        .select_only().column(saleor_rustify_db::entities::account_group_permissions::Column::PermissionId)
        .filter(saleor_rustify_db::entities::account_group_permissions::Column::GroupId.eq(gid))
        .into_tuple::<i32>().all(db).await.map_err(|e| e.to_string())?;
    let mut permissions = vec![];
    for pid in perm_ids {
        if let Some(p) = saleor_rustify_db::entities::permission_permission::Entity::find_by_id(pid)
            .one(db).await.map_err(|e| e.to_string())? {
            permissions.push(crate::commerce::GqlPermission {
                code: crate::common::permission_enum_code(&p.codename),
                name: p.name,
            });
        }
    }
    let channel_ids: Vec<i32> = saleor_rustify_db::entities::account_group_channels::Entity::find()
        .select_only().column(saleor_rustify_db::entities::account_group_channels::Column::ChannelId)
        .filter(saleor_rustify_db::entities::account_group_channels::Column::GroupId.eq(gid))
        .into_tuple::<i32>().all(db).await.map_err(|e| e.to_string())?;
    let all_channels = saleor_rustify_db::commerce::list_channels(db).await.unwrap_or_default();
    let accessible_channels = if g.restricted_access_to_channels {
        all_channels
            .iter()
            .filter(|c| channel_ids.contains(&c.id))
            .map(lite_channel)
            .collect()
    } else {
        all_channels.iter().map(lite_channel).collect()
    };
    Ok(Some(gen::Group {
        id: Some(ID(crate::common::gid("Group", gid))),
        name: Some(g.name),
        users,
        permissions,
        user_can_manage: Some(can_manage),
        accessible_channels,
        restricted_access_to_channels: Some(g.restricted_access_to_channels),
    }))
}

async fn slim_user_row(db: &sea_orm::DatabaseConnection, uid: i32) -> Result<Option<gen::User>, String> {
    use sea_orm::{EntityTrait, QuerySelect};
    use saleor_rustify_db::entities::account_user::{Column as UCol, Entity as UEnt};
    let row: Option<(i32, String, String, String, bool, bool, chrono::DateTime<chrono::Utc>)> = UEnt::find_by_id(uid)
        .select_only()
        .column(UCol::Id).column(UCol::Email).column(UCol::FirstName).column(UCol::LastName)
        .column(UCol::IsStaff).column(UCol::IsActive).column(UCol::DateJoined)
        .into_tuple().one(db).await.map_err(|e| e.to_string())?;
    Ok(row.map(|(id, email, first, last, staff, active, joined)| slim_list_user(id, email, first, last, staff, active, joined)))
}

#[derive(Default)]
pub struct AccountQuery;

/// Compile Saleor `CustomerWhereInput` into a parameterized SeaORM `Condition`.
/// Returns `None` when a provided filter object has no usable operator
/// (upstream Saleor returns an empty queryset in that case).
fn customer_where_cond(w: &gen::CustomerWhereInput) -> Option<sea_orm::Condition> {
    use saleor_rustify_db::entities::account_user::Column as UCol;
    use sea_orm::sea_query::Expr;
    use sea_orm::{ColumnTrait, Condition};

    let mut cond = Condition::all();
    let mut matched_none = false;

    if let Some(ids_raw) = w.ids.as_ref() {
        let ids: Vec<i32> = ids_raw
            .iter()
            .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
            .collect();
        if ids.is_empty() {
            return None;
        }
        cond = cond.add(UCol::Id.is_in(ids));
    }
    let apply_str = |c: &mut Condition, f: Option<&gen::StringFilterInput>, col: UCol| -> bool {
        let Some(f) = f else { return true };
        if let Some(eq) = f.eq.as_ref() {
            *c = c.clone().add(col.eq(eq.clone()));
            return true;
        }
        if let Some(one) = f.one_of.as_ref() {
            if one.is_empty() {
                return false;
            }
            *c = c.clone().add(col.is_in(one.clone()));
            return true;
        }
        false
    };
    if !apply_str(&mut cond, w.email.as_ref(), UCol::Email)
        || !apply_str(&mut cond, w.first_name.as_ref(), UCol::FirstName)
        || !apply_str(&mut cond, w.last_name.as_ref(), UCol::LastName)
    {
        matched_none = true;
    }
    if let Some(a) = w.is_active {
        cond = cond.add(UCol::IsActive.eq(a));
    }
    if let Some(r) = w.date_joined.as_ref() {
        if r.gte.is_none() && r.lte.is_none() {
            return None;
        }
        if let Some(gte) = r.gte { cond = cond.add(UCol::DateJoined.gte(gte)); }
        if let Some(lte) = r.lte { cond = cond.add(UCol::DateJoined.lte(lte)); }
    }
    if let Some(r) = w.updated_at.as_ref() {
        if r.gte.is_none() && r.lte.is_none() {
            return None;
        }
        if let Some(gte) = r.gte { cond = cond.add(UCol::UpdatedAt.gte(gte)); }
        if let Some(lte) = r.lte { cond = cond.add(UCol::UpdatedAt.lte(lte)); }
    }
    if let Some(r) = w.placed_orders_at.as_ref() {
        if r.gte.is_none() && r.lte.is_none() {
            return None;
        }
        if let Some(gte) = r.gte {
            cond = cond.add(Expr::cust_with_values(
                "EXISTS (SELECT 1 FROM order_order o WHERE o.user_id = account_user.id AND o.created_at >= $1)",
                [gte],
            ));
        }
        if let Some(lte) = r.lte {
            cond = cond.add(Expr::cust_with_values(
                "EXISTS (SELECT 1 FROM order_order o WHERE o.user_id = account_user.id AND o.created_at <= $1)",
                [lte],
            ));
        }
    }
    if let Some(nf) = w.number_of_orders.as_ref() {
        if let Some(eq) = nf.eq {
            cond = cond.add(UCol::NumberOfOrders.eq(eq));
        } else if let Some(one) = nf.one_of.as_ref().filter(|v| !v.is_empty()) {
            cond = cond.add(UCol::NumberOfOrders.is_in(one.clone()));
        } else if let Some(r) = nf.range.as_ref() {
            if r.gte.is_none() && r.lte.is_none() {
                return None;
            }
            if let Some(gte) = r.gte { cond = cond.add(UCol::NumberOfOrders.gte(gte)); }
            if let Some(lte) = r.lte { cond = cond.add(UCol::NumberOfOrders.lte(lte)); }
        } else {
            return None;
        }
    }
    if let Some(md) = w.metadata.as_ref() {
        match md.value.as_ref() {
            None => {
                cond = cond.add(Expr::cust_with_values(
                    "(account_user.metadata ? $1)",
                    [md.key.clone()],
                ));
            }
            Some(v) => {
                if let Some(eq) = v.eq.as_ref() {
                    cond = cond.add(Expr::cust_with_values(
                        "(account_user.metadata ->> $1) = $2",
                        [md.key.clone(), eq.clone()],
                    ));
                } else if let Some(one) = v.one_of.as_ref().filter(|x| !x.is_empty()) {
                    let mut any = Condition::any();
                    for val in one {
                        any = any.add(Expr::cust_with_values(
                            "(account_user.metadata ->> $1) = $2",
                            [md.key.clone(), val.clone()],
                        ));
                    }
                    cond = cond.add(any);
                } else {
                    return None;
                }
            }
        }
    }
    if let Some(ct) = w.customer_type.as_ref() {
        if let Some(eq) = ct.eq.as_ref() {
            let Some(cid) = saleor_rustify_db::catalog::parse_gid(&eq.0) else { return None };
            cond = cond.add(UCol::CustomerTypeId.eq(cid));
        } else if let Some(one) = ct.one_of.as_ref() {
            let cids: Vec<i32> = one.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
            if cids.is_empty() {
                return None;
            }
            cond = cond.add(UCol::CustomerTypeId.is_in(cids));
        } else {
            return None;
        }
    }
    if let Some(af) = w.addresses.as_ref() {
        let mut used = false;
        if let Some(pf) = af.phone_number.as_ref() {
            used = true;
            if let Some(eq) = pf.eq.as_ref() {
                cond = cond.add(Expr::cust_with_values(
                    "EXISTS (SELECT 1 FROM account_user_addresses ua JOIN account_address a ON a.id = ua.address_id WHERE ua.user_id = account_user.id AND a.phone = $1)",
                    [eq.clone()],
                ));
            } else if let Some(one) = pf.one_of.as_ref().filter(|v| !v.is_empty()) {
                let mut any = Condition::any();
                for p in one {
                    any = any.add(Expr::cust_with_values(
                        "EXISTS (SELECT 1 FROM account_user_addresses ua JOIN account_address a ON a.id = ua.address_id WHERE ua.user_id = account_user.id AND a.phone = $1)",
                        [p.clone()],
                    ));
                }
                cond = cond.add(any);
            } else {
                return None;
            }
        }
        if let Some(cf) = af.country.as_ref() {
            used = true;
            if let Some(eq) = cf.eq.as_ref() {
                let cc = format!("{eq:?}").to_uppercase();
                cond = cond.add(Expr::cust_with_values(
                    "EXISTS (SELECT 1 FROM account_user_addresses ua JOIN account_address a ON a.id = ua.address_id WHERE ua.user_id = account_user.id AND a.country = $1)",
                    [cc],
                ));
            } else if let Some(one) = cf.one_of.as_ref().filter(|v| !v.is_empty()) {
                let mut any = Condition::any();
                for c in one {
                    any = any.add(Expr::cust_with_values(
                        "EXISTS (SELECT 1 FROM account_user_addresses ua JOIN account_address a ON a.id = ua.address_id WHERE ua.user_id = account_user.id AND a.country = $1)",
                        [format!("{c:?}").to_uppercase()],
                    ));
                }
                cond = cond.add(any);
            } else if let Some(not) = cf.not_one_of.as_ref().filter(|v| !v.is_empty()) {
                for c in not {
                    cond = cond.add(Expr::cust_with_values(
                        "NOT EXISTS (SELECT 1 FROM account_user_addresses ua JOIN account_address a ON a.id = ua.address_id WHERE ua.user_id = account_user.id AND a.country = $1)",
                        [format!("{c:?}").to_uppercase()],
                    ));
                }
            } else {
                return None;
            }
        }
        if !used {
            return None;
        }
    }
    if matched_none {
        return None;
    }
    if let Some(ands) = w.and.as_ref().filter(|v| !v.is_empty()) {
        for sub in ands {
            cond = cond.add(customer_where_cond(sub)?);
        }
    }
    if let Some(ors) = w.or.as_ref().filter(|v| !v.is_empty()) {
        let mut any = Condition::any();
        let mut got = false;
        for sub in ors {
            if let Some(sc) = customer_where_cond(sub) {
                any = any.add(sc);
                got = true;
            }
        }
        if !got {
            return None;
        }
        cond = cond.add(any);
    }
    Some(cond)
}

#[Object]
impl AccountQuery {
    /// Address validation rules (Django `addressValidationRules`).
    async fn address_validation_rules(
        &self,
        #[graphql(name = "countryCode")] country_code: gen::CountryCode,
        #[graphql(name = "countryArea")] country_area: Option<String>,
        city: Option<String>,
        #[graphql(name = "cityArea")] city_area: Option<String>,
    ) -> Result<gen::AddressValidationData> {
        let _ = (country_area, city, city_area);
        address_validation_rules(&country_code).await
    }

    async fn me(&self, ctx: &Context<'_>, channel: Option<String>) -> Result<Option<gen::User>> {
        let _ = channel;
        let bearer = ctx.data_opt::<Bearer>().map(|b| b.0.as_str().to_string())
            .or_else(|| ctx.data_opt::<GqlContext>().and_then(|g| g.bearer.clone()));
        let Some(token) = bearer else { return Ok(None) };
        let claims = saleor_rustify_core::auth::decode(&token).map_err(|e| Error::new(format!("auth: {e}")))?;
        if claims.token_type != saleor_rustify_core::auth::TOKEN_TYPE_ACCESS {
            return Ok(None);
        }
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let uid = saleor_rustify_core::auth::parse_user_global_id(&claims.user_id).unwrap_or(0);
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        if !user.is_active || user.jwt_token_key != claims.token {
            return Ok(None);
        }
        // Permissions: collect from direct + group grants (like server::access).
        let mut gql_user = assemble_user(db, uid, &claims.user_id).await.map_err(Error::new)?;
        gql_user.customer_type = resolve_user_customer_type(db, user.customer_type_id)
            .await
            .map_err(Error::new)?;
        Ok(Some(gql_user))
    }

    /// Dashboard customer list: non-staff users with search/filter/where/sort.
    /// Saleor `customers` = `is_staff=False`; per-row `orders { totalCount }`
    /// resolves via the real `User.orders` method.
    async fn customers(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::CustomerFilterInput>,
        #[graphql(name = "where")] where_input: Option<gen::CustomerWhereInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::UserSortingInput>,
        search: Option<String>,
    ) -> Result<gen::UserCountableConnection> {
        require_any_perm(ctx, &["manage_users", "manage_orders"]).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use saleor_rustify_db::entities::account_user::{Column as UCol, Entity as UEnt};
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut cond = Condition::all().add(UCol::IsStaff.eq(false));
        let mut search_terms: Vec<String> = vec![];
        if let Some(s) = search.clone() { search_terms.push(s); }
        if let Some(flt) = filter.as_ref() {
            let ids = crate::catalog::gid_vec(flt.ids.clone());
            if !ids.is_empty() { cond = cond.add(UCol::Id.is_in(ids)); }
            if let Some(s) = flt.search.as_ref() { search_terms.push(s.clone()); }
        }
        if let Some(w) = where_input.as_ref() {
            match customer_where_cond(w) {
                Some(wc) => cond = cond.add(wc),
                None => {
                    return Ok(gen::UserCountableConnection {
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
            if let Some(attrs) = w.attributes.as_ref().filter(|a| !a.is_empty()) {
                let matched = crate::catalog::user_ids_matching_attrs(db, attrs)
                    .await
                    .map_err(Error::new)?;
                if matched.is_empty() {
                    return Ok(gen::UserCountableConnection {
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
                cond = cond.add(UCol::Id.is_in(matched));
            }
        }
        for s in search_terms.iter().map(|s| s.trim()).filter(|s| !s.is_empty()) {
            let like = format!("%{s}%");
            cond = cond.add(Condition::any()
                .add(UCol::Email.like(like.clone()))
                .add(UCol::FirstName.like(like.clone()))
                .add(UCol::LastName.like(like)));
        }
        let mut q = UEnt::find().filter(cond);
        let asc = sort_by.as_ref().map(|s| matches!(s.direction, gen::OrderDirection::ASC)).unwrap_or(true);
        q = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::UserSortField::EMAIL) => if asc { q.order_by_asc(UCol::Email) } else { q.order_by_desc(UCol::Email) },
            Some(gen::UserSortField::FIRSTNAME) => if asc { q.order_by_asc(UCol::FirstName) } else { q.order_by_desc(UCol::FirstName) },
            Some(gen::UserSortField::LASTNAME) => if asc { q.order_by_asc(UCol::LastName) } else { q.order_by_desc(UCol::LastName) },
            Some(gen::UserSortField::CREATEDAT) => if asc { q.order_by_asc(UCol::DateJoined) } else { q.order_by_desc(UCol::DateJoined) },
            _ => q.order_by_asc(UCol::Email),
        };
        // Slim select: full-model decode crashes on search_vector (tsvector).
        let rows: Vec<(i32, String, String, String, bool, bool, chrono::DateTime<chrono::Utc>)> = q
            .select_only()
            .column(UCol::Id)
            .column(UCol::Email)
            .column(UCol::FirstName)
            .column(UCol::LastName)
            .column(UCol::IsStaff)
            .column(UCol::IsActive)
            .column(UCol::DateJoined)
            .into_tuple()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len() as i32;
        let (start, end, has_previous_page, has_next_page) = crate::common::page_window(
            rows.len(),
            first,
            after.as_deref(),
            last,
            before.as_deref(),
            100,
        );
        let mut edges = vec![];
        for (i, (uid, email, first, last, staff, active, joined)) in rows.into_iter().skip(start).take(end.saturating_sub(start)).enumerate() {
            // Slim row: the list fragment needs identity fields only, and
            // per-row orders resolve via the real User.orders method.
            let node = slim_list_user(uid, email, first, last, staff, active, joined);
            edges.push(gen::UserCountableEdge {
                node: Some(node),
                cursor: Some(crate::common::encode_cursor(start + i + 1)),
            });
        }
        let start_cursor = edges.first().and_then(|e| e.cursor.clone());
        let end_cursor = edges.last().and_then(|e| e.cursor.clone());
        Ok(gen::UserCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page, has_previous_page, start_cursor, end_cursor }),
            edges,
            total_count: Some(total),
        })
    }

    /// Saleor `user(id, email, externalReference)` (dashboard customer details).
    async fn user(
        &self, ctx: &Context<'_>,
        id: Option<ID>, email: Option<String>, external_reference: Option<String>,
    ) -> Result<Option<gen::User>> {
        require_any_perm(ctx, &["manage_staff", "manage_users", "manage_orders"]).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use saleor_rustify_db::entities::account_user::{Column as UCol, Entity as UEnt};
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        let uid: Option<i32> = if let Some(i) = id {
            saleor_rustify_db::catalog::parse_gid(&i.0)
        } else if let Some(e) = email {
            UEnt::find().select_only().column(UCol::Id)
                .filter(UCol::Email.eq(e))
                .into_tuple::<i32>().one(db).await.map_err(|e| Error::new(e.to_string()))?
        } else if let Some(x) = external_reference {
            UEnt::find().select_only().column(UCol::Id)
                .filter(UCol::ExternalReference.eq(x))
                .into_tuple::<i32>().one(db).await.map_err(|e| Error::new(e.to_string()))?
        } else { None };
        match uid {
            None => Ok(None),
            Some(uid) => {
                let wants_ct = ctx.look_ahead().field("customerType").exists();
                let can_see_ct = require_any_perm(ctx, &["manage_staff", "manage_users"]).await.is_ok();
                if wants_ct && !can_see_ct {
                    return Err(crate::common::permission_denied(&["manage_staff", "manage_users"]));
                }
                let mut gql_user = assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?;
                if can_see_ct {
                    let ct_id: Option<i32> = UEnt::find_by_id(uid)
                        .select_only()
                        .column(UCol::CustomerTypeId)
                        .into_tuple::<Option<i32>>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                        .flatten();
                    gql_user.customer_type = resolve_user_customer_type(db, ct_id)
                        .await
                        .map_err(Error::new)?;
                }
                Ok(Some(gql_user))
            }
        }
    }

    /// Dashboard staff list (Django `resolve_staff_users` = `is_staff=True`).
    async fn staff_users(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::StaffUserInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::UserSortingInput>,
    ) -> Result<Option<gen::UserCountableConnection>> {
        crate::account::require_perm(ctx, "manage_staff").await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        use sea_orm::{ConnectionTrait, Statement};
        let mut clauses = vec!["u.is_staff = TRUE".to_string()];
        let mut params: Vec<sea_orm::Value> = vec![];
        if let Some(f) = filter.as_ref() {
            let ids = crate::catalog::gid_vec(f.ids.clone());
            if !ids.is_empty() {
                let start = params.len() + 1;
                let ph: Vec<String> = (start..start + ids.len()).map(|i| format!("${i}")).collect();
                clauses.push(format!("u.id IN ({})", ph.join(", ")));
                params.extend(ids.into_iter().map(Into::into));
            }
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                for tok in s.split_whitespace() {
                    let idx = params.len() + 1;
                    clauses.push(format!(
                        "(u.email ILIKE ${idx} OR u.first_name ILIKE ${idx} OR u.last_name ILIKE ${idx} \
                         OR EXISTS (SELECT 1 FROM account_address a \
                                    WHERE (a.id = u.default_shipping_address_id \
                                           OR a.id = u.default_billing_address_id \
                                           OR EXISTS (SELECT 1 FROM account_user_addresses ua \
                                                      WHERE ua.user_id = u.id AND ua.address_id = a.id)) \
                                      AND (a.first_name ILIKE ${idx} OR a.last_name ILIKE ${idx} \
                                           OR a.city ILIKE ${idx} OR a.country ILIKE ${idx})))"
                    ));
                    params.push(format!("%{tok}%").into());
                }
            }
            match f.status.as_ref().map(|s| format!("{s:?}")).as_deref() {
                Some("ACTIVE") => clauses.push("u.is_active = TRUE".to_string()),
                Some("DEACTIVATED") => clauses.push("u.is_active = FALSE".to_string()),
                _ => {}
            }
        }
        let asc = sort_by.as_ref().map(|s| matches!(s.direction, gen::OrderDirection::ASC)).unwrap_or(true);
        let dir = if asc { "ASC" } else { "DESC" };
        let order_clause = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::UserSortField::ORDERCOUNT) => format!("COUNT(o.id) {dir}, u.email {dir}"),
            Some(gen::UserSortField::EMAIL) => format!("u.email {dir}"),
            Some(gen::UserSortField::FIRSTNAME) => format!("u.first_name {dir}, u.last_name {dir}, u.id {dir}"),
            Some(gen::UserSortField::LASTNAME) => format!("u.last_name {dir}, u.first_name {dir}, u.id {dir}"),
            Some(gen::UserSortField::CREATEDAT) => format!("u.date_joined {dir}, u.id {dir}"),
            _ => "u.email ASC".to_string(),
        };
        let join_orders = matches!(sort_by.as_ref().map(|s| &s.field), Some(gen::UserSortField::ORDERCOUNT));
        let sql = if join_orders {
            format!(
                "SELECT u.id, u.email, u.first_name, u.last_name, u.is_staff, u.is_active, u.date_joined \
                 FROM account_user u \
                 LEFT JOIN order_order o ON o.user_id = u.id \
                 WHERE {} \
                 GROUP BY u.id \
                 ORDER BY {order_clause}",
                clauses.join(" AND ")
            )
        } else {
            format!(
                "SELECT u.id, u.email, u.first_name, u.last_name, u.is_staff, u.is_active, u.date_joined \
                 FROM account_user u \
                 WHERE {} \
                 ORDER BY {order_clause}",
                clauses.join(" AND ")
            )
        };
        let qrows = db
            .query_all(Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                sql,
                params,
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let rows: Vec<(i32, String, String, String, bool, bool, chrono::DateTime<chrono::Utc>)> = qrows
            .into_iter()
            .map(|r| {
                Ok((
                    r.try_get::<i32>("", "id")?,
                    r.try_get::<String>("", "email")?,
                    r.try_get::<String>("", "first_name")?,
                    r.try_get::<String>("", "last_name")?,
                    r.try_get::<bool>("", "is_staff")?,
                    r.try_get::<bool>("", "is_active")?,
                    r.try_get::<chrono::DateTime<chrono::Utc>>("", "date_joined")?,
                ))
            })
            .collect::<std::result::Result<Vec<_>, sea_orm::DbErr>>()
            .map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len() as i32;
        let mut edges = vec![];
        for (i, (uid, email, first, last, staff, active, joined)) in rows.into_iter().skip(off).take(lim).enumerate() {
            edges.push(gen::UserCountableEdge {
                node: Some(slim_list_user(uid, email, first, last, staff, active, joined)),
                cursor: Some(crate::common::encode_cursor(off + i)),
            });
        }
        Ok(Some(gen::UserCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page: off + lim < total as usize, has_previous_page: off > 0, start_cursor: None, end_cursor: None }),
            edges,
            total_count: Some(total),
        }))
    }

    /// Dashboard permission-group list (Django `resolve_permission_groups`).
    async fn permission_groups(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::PermissionGroupFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::PermissionGroupSortingInput>,
    ) -> Result<Option<gen::GroupCountableConnection>> {
        crate::account::require_perm(ctx, "manage_staff").await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        use saleor_rustify_db::entities::account_group::{Column as GCol, Entity as GEnt};
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        let mut cond = Condition::all();
        if let Some(f) = filter.as_ref() {
            let ids = crate::catalog::gid_vec(f.ids.clone());
            if !ids.is_empty() { cond = cond.add(GCol::Id.is_in(ids)); }
            if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
                // Match Django `name__trigram_similar=value` (pg_trgm `%` operator)
                // using a SeaQuery binary expr so placeholder numbering never collides.
                use sea_orm::sea_query::{BinOper, Expr};
                cond = cond.add(
                    Expr::col(GCol::Name)
                        .binary(BinOper::Custom("%"), Expr::val(s.trim().to_string())),
                );
            }
        }
        let mut q = GEnt::find().filter(cond);
        let desc = sort_by.as_ref().map(|s| s.direction == gen::OrderDirection::DESC).unwrap_or(false);
        q = if desc { q.order_by_desc(GCol::Name) } else { q.order_by_asc(GCol::Name) };
        let rows: Vec<(i32,)> = q.select_only().column(GCol::Id)
            .into_tuple().all(db).await.map_err(|e| Error::new(e.to_string()))?;
        let mut edges = vec![];
        for (i, (gid,)) in rows.iter().skip(off).take(lim).enumerate() {
            if let Some(node) = assemble_group(db, *gid, true).await.map_err(Error::new)? {
                edges.push(gen::GroupCountableEdge { cursor: Some(crate::common::encode_cursor(off + i)), node: Some(node) });
            }
        }
        Ok(Some(gen::GroupCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page: off + lim < rows.len(), has_previous_page: off > 0, start_cursor: None, end_cursor: None }),
            edges,
            total_count: Some(rows.len() as i32),
        }))
    }

    /// Dashboard permission-group details.
    async fn permission_group(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::Group>> {
        crate::account::require_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(gid) = saleor_rustify_db::catalog::parse_gid(&id.0) else { return Ok(None) };
        assemble_group(db, gid, true).await.map_err(Error::new)
    }

    /// Single address (Django: MANAGE_USERS sees any, otherwise only owned).
    async fn address(&self, ctx: &Context<'_>, id: ID) -> Result<Option<crate::order::GqlAddress>> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&id.0) else { return Ok(None) };
        let addr = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?;
        let Some(a) = addr else { return Ok(None) };
        if crate::account::require_any_perm(ctx, &["manage_users", "manage_staff", "manage_orders"]).await.is_ok() {
            return Ok(Some(to_gql_address(&a)));
        }
        // Owner path: bearer must own the address.
        let (uid, _) = requester(ctx, db).await?;
        if address_owner(db, aid).await?.is_some_and(|o| o == uid) {
            return Ok(Some(to_gql_address(&a)));
        }
        Err(crate::common::permission_denied(&["manage_users", "manage_staff", "manage_orders"]))
    }

    // ------------------------------------------------------------------
    // Customer types (dashboard modeling section)
    // ------------------------------------------------------------------

    async fn customer_type(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::CustomerType>> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(ct) = saleor_rustify_db::catalog::parse_gid(&id.0) else { return Ok(None) };
        let include_hidden =
            require_any_perm(ctx, &["manage_customer_types_and_attributes", "manage_users"])
                .await
                .is_ok();
        assemble_customer_type_filtered(db, ct, include_hidden).await.map_err(Error::new)
    }

    async fn customer_types(
        &self, ctx: &Context<'_>,
        #[graphql(name = "where")] where_input: Option<gen::CustomerTypeWhereInput>,
        search: Option<String>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::CustomerTypeSortingInput>,
        before: Option<String>, after: Option<String>, first: Option<i32>, last: Option<i32>,
    ) -> Result<Option<gen::CustomerTypeCountableConnection>> {
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let include_hidden =
            require_any_perm(ctx, &["manage_customer_types_and_attributes", "manage_users"])
                .await
                .is_ok();
        let off = after.and_then(|c| crate::common::decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        use saleor_rustify_db::entities::account_customertype::{Column as CCol, Entity as CEnt};
        use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
        fn apply_where(cond: Condition, w: &gen::CustomerTypeWhereInput) -> Condition {
            let mut c = cond;
            let ids = crate::catalog::gid_vec(w.ids.clone());
            if !ids.is_empty() { c = c.add(CCol::Id.is_in(ids)); }
            let (eq, one) = crate::catalog::str_filter(w.name.clone());
            if let Some(e) = eq { c = c.add(CCol::Name.eq(e)); }
            if !one.is_empty() { c = c.add(CCol::Name.is_in(one)); }
            let (seq, sone) = crate::catalog::str_filter(w.slug.clone());
            if let Some(e) = seq { c = c.add(CCol::Slug.eq(e)); }
            if !sone.is_empty() { c = c.add(CCol::Slug.is_in(sone)); }
            if let Some(d) = w.is_default { c = c.add(CCol::IsDefault.eq(d)); }
            for sub in w.and.as_ref().map(|v| v.as_slice()).unwrap_or(&[]) {
                c = c.add(apply_where(Condition::all(), sub));
            }
            if let Some(orw) = w.or.as_ref().filter(|v| !v.is_empty()) {
                let mut any = Condition::any();
                for sub in orw { any = any.add(apply_where(Condition::all(), sub)); }
                c = c.add(any);
            }
            c
        }
        let mut cond = Condition::all();
        if let Some(w) = where_input.as_ref() { cond = apply_where(cond, w); }
        if let Some(s) = search.as_ref().filter(|s| !s.trim().is_empty()) {
            use sea_orm::sea_query::{Expr, Func};
            let pat = format!("%{}%", s.trim().to_lowercase());
            cond = cond.add(
                Condition::any()
                    .add(Expr::expr(Func::lower(Expr::col(CCol::Name))).like(pat.clone()))
                    .add(Expr::expr(Func::lower(Expr::col(CCol::Slug))).like(pat)),
            );
        }
        let mut q = CEnt::find().filter(cond);
        let desc = sort_by.as_ref().map(|s| s.direction == gen::OrderDirection::DESC).unwrap_or(false);
        q = match sort_by.as_ref().map(|s| &s.field) {
            Some(gen::CustomerTypeSortField::SLUG) => if desc { q.order_by_desc(CCol::Slug) } else { q.order_by_asc(CCol::Slug) },
            _ => if desc { q.order_by_desc(CCol::Name) } else { q.order_by_asc(CCol::Name) },
        };
        let rows: Vec<i32> = q.select_only().column(CCol::Id)
            .into_tuple::<i32>().all(db).await.map_err(|e| Error::new(e.to_string()))?;
        let mut edges = vec![];
        for (i, ct) in rows.iter().skip(off).take(lim).enumerate() {
            if let Some(node) = assemble_customer_type_filtered(db, *ct, include_hidden).await.map_err(Error::new)? {
                edges.push(gen::CustomerTypeCountableEdge { cursor: Some(crate::common::encode_cursor(off + i)), node: Some(node) });
            }
        }
        Ok(Some(gen::CustomerTypeCountableConnection {
            page_info: Some(crate::common::PageInfo { has_next_page: off + lim < rows.len(), has_previous_page: off > 0, start_cursor: None, end_cursor: None }),
            edges,
            total_count: Some(rows.len() as i32),
        }))
    }

}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CreateToken")]
pub struct GqlTokenCreate {
    pub token: String,
    #[graphql(name = "refreshToken")]
    pub refresh_token: String,
    pub user: Option<gen::User>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AccountError", complex)]
pub struct GqlAccountError {
    pub field: Option<String>,
    pub message: String,
    pub code: String,
    #[graphql(name = "addressType")]
    pub address_type: Option<String>,
    pub attributes: Option<Vec<String>>,
}

#[ComplexObject]
impl GqlAccountError {
    /// Saleor `AccountError.permissions` (empty when no specific permissions
    /// are attached; exposed via `#[ComplexObject]` to keep struct literals stable).
    async fn permissions(&self) -> Vec<gen::PermissionEnum> {
        vec![]
    }

    async fn users(&self) -> Vec<ID> {
        vec![]
    }
}

#[derive(InputObject, Clone, Debug)]
pub struct AccountInput {
    #[graphql(name = "firstName")]
    pub first_name: Option<String>,
    #[graphql(name = "lastName")]
    pub last_name: Option<String>,
    #[graphql(name = "languageCode")]
    pub language_code: Option<String>,
    #[graphql(name = "defaultBillingAddress")]
    pub default_billing_address: Option<gen::AddressInput>,
    #[graphql(name = "defaultShippingAddress")]
    pub default_shipping_address: Option<gen::AddressInput>,
    pub metadata: Option<Vec<crate::common::MetadataInput>>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "UpdateAccount")]
pub struct GqlAccountUpdate {
    pub user: Option<gen::User>,
    pub errors: Vec<GqlAccountError>,
}

/// Custom (non-dashboard-schema) auth payloads — same error shape as
/// Saleor, exposed for API completeness (storefront + tooling).
#[derive(SimpleObject, Clone)]
pub struct GqlTokenVerify {
    #[graphql(name = "isValid")]
    pub is_valid: bool,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlDeactivateAll {
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlBulkResult {
    pub count: Option<i32>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerBulkUpdateError")]
pub struct GqlCustomerBulkUpdateError {
    pub path: Option<String>,
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
    pub attributes: Vec<ID>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerBulkResult")]
pub struct GqlCustomerBulkResult {
    pub customer: Option<gen::User>,
    pub errors: Vec<GqlCustomerBulkUpdateError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "CustomerBulkUpdate")]
pub struct GqlCustomerBulkUpdate {
    pub count: i32,
    pub results: Vec<GqlCustomerBulkResult>,
    pub errors: Vec<GqlCustomerBulkUpdateError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlAccountRegister {
    pub user: Option<gen::User>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlConfirmResult {
    pub user: Option<gen::User>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlAccountDelete {
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlEmailChange {
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlAccountAddressCreate {
    pub user: Option<gen::User>,
    pub address: Option<crate::order::GqlAddress>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AccountAddressUpdate")]
pub struct GqlAccountAddressUpdate {
    pub user: Option<gen::User>,
    pub address: Option<crate::order::GqlAddress>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AccountAddressDelete")]
pub struct GqlAccountAddressDelete {
    pub user: Option<gen::User>,
    pub address: Option<crate::order::GqlAddress>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalVerify")]
pub struct GqlExternalVerify {
    pub user: Option<gen::User>,
    #[graphql(name = "isValid")]
    pub is_valid: Option<bool>,
    #[graphql(name = "verifyData")]
    pub verify_data: Option<serde_json::Value>,
    pub errors: Vec<GqlAccountError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AccountSetDefaultAddress")]
pub struct GqlAccountSetDefaultAddress {
    pub user: Option<gen::User>,
    pub errors: Vec<GqlAccountError>,
}

/// Address validation rules (Django `addressValidationRules`, backed by
/// the `i18naddress` dataset there). Compact built-in table here: full US
/// state + CA province choices, standard allowed-fields everywhere, EU
/// refused like Django. Covers the dashboard AddressEdit form.
async fn address_validation_rules(
    country_code: &gen::CountryCode,
) -> Result<gen::AddressValidationData, Error> {
    let cc = format!("{country_code:?}");
    if cc == "EU" {
        return Err(Error::new("Cannot validate address for EU country code."));
    }
    let allowed = vec![
        "name", "organization", "street_address", "locality", "dependent_locality",
        "postal_code", "sorting_code", "administrative_area", "country",
    ]
    .into_iter()
    .map(|s| s.to_string())
    .collect();
    let choices: Vec<gen::ChoiceValue> = match cc.as_str() {
        "US" => US_STATES.iter().map(|(raw, verbose)| gen::ChoiceValue {
            raw: Some(raw.to_string()),
            verbose: Some(verbose.to_string()),
        }).collect(),
        "CA" => CA_PROVINCES.iter().map(|(raw, verbose)| gen::ChoiceValue {
            raw: Some(raw.to_string()),
            verbose: Some(verbose.to_string()),
        }).collect(),
        _ => vec![],
    };
    Ok(gen::AddressValidationData { allowed_fields: allowed, country_area_choices: choices, country_code: Some(cc) })
}

pub(crate) fn us_state_names() -> &'static [(&'static str, &'static str)] {
    US_STATES
}

const US_STATES: &[(&str, &str)] = &[
    ("AL", "Alabama"), ("AK", "Alaska"), ("AZ", "Arizona"), ("AR", "Arkansas"),
    ("CA", "California"), ("CO", "Colorado"), ("CT", "Connecticut"), ("DE", "Delaware"),
    ("DC", "District of Columbia"), ("FL", "Florida"), ("GA", "Georgia"), ("HI", "Hawaii"),
    ("ID", "Idaho"), ("IL", "Illinois"), ("IN", "Indiana"), ("IA", "Iowa"),
    ("KS", "Kansas"), ("KY", "Kentucky"), ("LA", "Louisiana"), ("ME", "Maine"),
    ("MD", "Maryland"), ("MA", "Massachusetts"), ("MI", "Michigan"), ("MN", "Minnesota"),
    ("MS", "Mississippi"), ("MO", "Missouri"), ("MT", "Montana"), ("NE", "Nebraska"),
    ("NV", "Nevada"), ("NH", "New Hampshire"), ("NJ", "New Jersey"), ("NM", "New Mexico"),
    ("NY", "New York"), ("NC", "North Carolina"), ("ND", "North Dakota"), ("OH", "Ohio"),
    ("OK", "Oklahoma"), ("OR", "Oregon"), ("PA", "Pennsylvania"), ("RI", "Rhode Island"),
    ("SC", "South Carolina"), ("SD", "South Dakota"), ("TN", "Tennessee"), ("TX", "Texas"),
    ("UT", "Utah"), ("VT", "Vermont"), ("VA", "Virginia"), ("WA", "Washington"),
    ("WV", "West Virginia"), ("WI", "Wisconsin"), ("WY", "Wyoming"),
];

const CA_PROVINCES: &[(&str, &str)] = &[
    ("AB", "Alberta"), ("BC", "British Columbia"), ("MB", "Manitoba"), ("NB", "New Brunswick"),
    ("NL", "Newfoundland and Labrador"), ("NS", "Nova Scotia"), ("ON", "Ontario"),
    ("PE", "Prince Edward Island"), ("QC", "Quebec"), ("SK", "Saskatchewan"),
    ("NT", "Northwest Territories"), ("NU", "Nunavut"), ("YT", "Yukon"),
];

async fn resolve_user_id(db: &sea_orm::DatabaseConnection, id: Option<ID>, ext: Option<String>) -> Result<Option<i32>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    use saleor_rustify_db::entities::account_user::{Column as UCol, Entity as UEnt};
    if let Some(i) = id {
        return Ok(saleor_rustify_db::catalog::parse_gid(&i.0));
    }
    if let Some(x) = ext {
        return Ok(UEnt::find().select_only().column(UCol::Id)
            .filter(UCol::ExternalReference.eq(x))
            .into_tuple::<i32>().one(db).await.map_err(|e| Error::new(e.to_string()))?);
    }
    Ok(None)
}

async fn address_owner(db: &sea_orm::DatabaseConnection, addr_id: i32) -> Result<Option<i32>> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    saleor_rustify_db::entities::account_user_addresses::Entity::find()
        .select_only().column(saleor_rustify_db::entities::account_user_addresses::Column::UserId)
        .filter(saleor_rustify_db::entities::account_user_addresses::Column::AddressId.eq(addr_id))
        .into_tuple::<i32>().one(db).await.map_err(|e| Error::new(e.to_string()))
}

fn address_input_of(input: &gen::AddressInput) -> saleor_rustify_db::account_writes::AddressInput {
    saleor_rustify_db::account_writes::AddressInput {
        first_name: input.first_name.clone().unwrap_or_default(),
        last_name: input.last_name.clone().unwrap_or_default(),
        company_name: input.company_name.clone(),
        street_1: input.street_address1.clone().unwrap_or_default(),
        street_2: input.street_address2.clone(),
        city: input.city.clone().unwrap_or_default(),
        postal_code: input.postal_code.clone().unwrap_or_default(),
        country: input.country.as_ref().map(|c| format!("{c:?}")).unwrap_or_default(),
        country_area: input.country_area.clone(),
        city_area: input.city_area.clone(),
        phone: input.phone.clone(),
    }
}

fn valid_postal_code(country: &str, postal: &str) -> bool {
    let p = postal.trim();
    match country {
        "PL" => {
            let b = p.as_bytes();
            b.len() == 6
                && b[0].is_ascii_digit()
                && b[1].is_ascii_digit()
                && b[2] == b'-'
                && b[3].is_ascii_digit()
                && b[4].is_ascii_digit()
                && b[5].is_ascii_digit()
        }
        "US" => {
            let digits = p.replace('-', "");
            (p.len() == 5 && digits.len() == 5 && digits.bytes().all(|c| c.is_ascii_digit()))
                || (p.len() == 10
                    && p.as_bytes()[5] == b'-'
                    && digits.len() == 9
                    && digits.bytes().all(|c| c.is_ascii_digit()))
        }
        _ => true,
    }
}

async fn preserve_all_address_fields(db: &sea_orm::DatabaseConnection) -> bool {
    use sea_orm::{EntityTrait, QuerySelect};
    saleor_rustify_db::entities::site_sitesettings::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::site_sitesettings::Column::PreserveAllAddressFields)
        .into_tuple::<bool>()
        .one(db)
        .await
        .ok()
        .flatten()
        .unwrap_or(false)
}

async fn validate_and_normalize_address(
    db: &sea_orm::DatabaseConnection,
    ai: &mut saleor_rustify_db::account_writes::AddressInput,
    skip_validation: bool,
) -> std::result::Result<(), (&'static str, String)> {
    if skip_validation {
        return Ok(());
    }
    if !ai.postal_code.trim().is_empty() && !valid_postal_code(&ai.country, &ai.postal_code) {
        return Err(("postalCode", "Invalid value".to_string()));
    }
    if matches!(ai.country.as_str(), "US" | "PL" | "DE" | "XK" | "CZ") {
        ai.city = ai.city.to_uppercase();
    }
    if ai.country == "CH" && !preserve_all_address_fields(db).await {
        ai.country_area = Some(String::new());
    }
    Ok(())
}

async fn validate_redirect_url(
    db: &sea_orm::DatabaseConnection,
    raw: &str,
) -> std::result::Result<(), String> {
    let parsed = reqwest::Url::parse(raw.trim())
        .map_err(|_| "Enter a valid URL.".to_string())?;
    match parsed.scheme() {
        "http" | "https" => {}
        _ => return Err("Enter a valid URL.".to_string()),
    }
    let Some(host) = parsed.host_str().map(|h| h.to_ascii_lowercase()) else {
        return Err("Enter a valid URL.".to_string());
    };
    if let Ok(allowed) = std::env::var("ALLOWED_CLIENT_HOSTS") {
        let hosts: Vec<String> = allowed
            .split(',')
            .map(|s| s.trim().to_ascii_lowercase())
            .filter(|s| !s.is_empty())
            .collect();
        if !hosts.is_empty() {
            let ok = hosts.iter().any(|h| h == "*" || h == &host || host.ends_with(&format!(".{h}")));
            return if ok {
                Ok(())
            } else {
                Err("This URL is not allowed.".to_string())
            };
        }
    }
    use sea_orm::{ConnectionTrait, Statement};
    let site_host = db
        .query_one(Statement::from_string(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT domain FROM django_site LIMIT 1",
        ))
        .await
        .ok()
        .flatten()
        .and_then(|r| r.try_get::<String>("", "domain").ok())
        .map(|d| d.split(':').next().unwrap_or("").to_ascii_lowercase());
    let allowed_default = host == "localhost"
        || host == "127.0.0.1"
        || host == "testserver"
        || host == "example.com"
        || host == "www.example.com"
        || site_host.as_deref().is_some_and(|d| !d.is_empty() && d == host);
    if allowed_default {
        Ok(())
    } else {
        Err("This URL is not allowed.".to_string())
    }
}

/// Default addresses riding on customer create/update (Django CustomerInput).
async fn apply_default_addresses(
    db: &impl sea_orm::ConnectionTrait,
    uid: i32,
    shipping: Option<&gen::AddressInput>,
    billing: Option<&gen::AddressInput>,
) -> Result<(), String> {
    if let Some(s) = shipping {
        let aid = saleor_rustify_db::account_writes::create_address(db, uid, &address_input_of(s)).await.map_err(|e| e.to_string())?;
        saleor_rustify_db::account_writes::set_default_address(db, uid, saleor_rustify_db::account_writes::DefaultKind::Shipping, aid).await.map_err(|e| e.to_string())?;
    }
    if let Some(b) = billing {
        let aid = saleor_rustify_db::account_writes::create_address(db, uid, &address_input_of(b)).await.map_err(|e| e.to_string())?;
        saleor_rustify_db::account_writes::set_default_address(db, uid, saleor_rustify_db::account_writes::DefaultKind::Billing, aid).await.map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[derive(Default)]
pub struct AccountMutation;

#[derive(SimpleObject, Clone)]
#[graphql(name = "SendConfirmationEmail")]
pub struct GqlSendConfirmationEmail {
    pub errors: Vec<GqlAccountError>,
}

#[Object]
impl AccountMutation {
    /// Dashboard login: mirrors `saleor/account` tokenCreate (email+password → RS256 JWTs).
    /// Uses the same `RSA_PRIVATE_KEY` and `account_user` rows Django uses.
    async fn token_create(&self, ctx: &Context<'_>, email: String, password: String) -> Result<GqlTokenCreate> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        // Throttle first (Django checks BEFORE password work; unknown emails
        // get a dummy verify so timing doesn't leak existence).
        let ip = "unknown";
        let bad = |field: Option<String>, code: &str, message: &str| GqlTokenCreate {
            token: String::new(), refresh_token: String::new(), user: None,
            errors: vec![GqlAccountError { address_type: None, attributes: None, field, message: message.into(), code: code.into() }],
        };
        if saleor_rustify_db::account_writes::throttle_check(db, ip, &email).await.is_err() {
            return Ok(bad(None, "LOGIN_THROTTLED", "Too many login attempts, try again later"));
        }
        let fail = || async {
            let _ = saleor_rustify_db::account_writes::throttle_fail(db, ip, &email).await;
            // Dummy verify: equalize timing for unknown emails (Django throttling).
            let _ = saleor_rustify_core::auth::verify_password(&password, "pbkdf2_sha256$600000$dummy$dummy");
        };
        let email_lc = email.trim().to_lowercase();
        let Some((user, hash)) = saleor_rustify_db::auth::find_for_login(db, &email_lc).await.map_err(|e| Error::new(e.to_string()))? else {
            fail().await;
            return Ok(bad(Some("email".into()), "INVALID_CREDENTIALS", "Invalid credentials"));
        };
        if !user.is_active {
            fail().await;
            return Ok(bad(None, "INACTIVE", "User is inactive"));
        }
        // Load confirmation state (Django ACCOUNT_NOT_CONFIRMED).
        let confirmed: bool = saleor_rustify_db::entities::account_user::Entity::find_by_id(user.id)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .map(|u| u.is_confirmed).unwrap_or(true);
        if !confirmed {
            fail().await;
            return Ok(bad(None, "ACCOUNT_NOT_CONFIRMED", "Account needs confirmation"));
        }
        let ok = matches!(saleor_rustify_core::auth::verify_password(&password, &hash), saleor_rustify_core::auth::PasswordCheck::Ok);
        if !ok {
            fail().await;
            return Ok(bad(Some("password".into()), "INVALID_CREDENTIALS", "Invalid credentials"));
        }
        let _ = saleor_rustify_db::account_writes::throttle_clear(db, ip, &email).await;
        let _ = saleor_rustify_db::account_writes::bump_last_login(db, user.id).await;
        let pair = saleor_rustify_core::auth::mint_tokens("http://localhost:8000/graphql/", &user.email, user.id, user.is_staff, &user.jwt_token_key).map_err(|e| Error::new(format!("mint: {e}")))?;
        let claims = saleor_rustify_core::auth::decode(&pair.access).map_err(|e| Error::new(format!("decode: {e}")))?;
        let gql_user = assemble_user(db, user.id, &claims.user_id).await.map_err(Error::new)?;
        Ok(GqlTokenCreate { token: pair.access, refresh_token: pair.refresh, user: Some(gql_user), errors: vec![] })
    }

    /// Dashboard profile + navigation pins (`UserAccountUpdate`,
    /// `UpdateUserNavigationPins`): merges names/metadata into the same
    /// `account_user` row Django uses, returns refreshed `user`.
    async fn account_update(
        &self,
        ctx: &Context<'_>,
        input: AccountInput,
        #[graphql(name = "customerId")] customer_id: Option<ID>,
    ) -> Result<GqlAccountUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let (uid, claims_uid) = if let Ok(v) = requester(ctx, db).await {
            if customer_id.is_some() {
                return Ok(GqlAccountUpdate {
                    user: None,
                    errors: vec![aerr(
                        "INVALID",
                        Some("customerId".into()),
                        "This field can be used by apps only.".into(),
                    )],
                });
            }
            v
        } else if crate::account::app_caller(ctx, db).await.is_ok() {
            // App callers require IMPERSONATE_USER and must pass customerId.
            require_perm(ctx, "impersonate_user").await?;
            let Some(cid) = customer_id else {
                return Ok(GqlAccountUpdate {
                    user: None,
                    errors: vec![aerr(
                        "REQUIRED",
                        Some("customerId".into()),
                        "This field is required when the mutation is run by app.".into(),
                    )],
                });
            };
            let Some(target_uid) = saleor_rustify_db::catalog::parse_gid(&cid.0) else {
                return Ok(GqlAccountUpdate {
                    user: None,
                    errors: vec![aerr(
                        "NOT_FOUND",
                        Some("customerId".into()),
                        format!("Couldn't resolve to a node: {}", cid.0),
                    )],
                });
            };
            (target_uid, target_uid.to_string())
        } else {
            return Ok(err_update("AUTHENTICATION_REQUIRED", "Authentication required"));
        };
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?;
        let Some(user) = user else {
            return Ok(GqlAccountUpdate {
                user: None,
                errors: vec![aerr(
                    "NOT_FOUND",
                    Some("customerId".into()),
                    "User not found.".into(),
                )],
            });
        };
        {
            use sea_orm::{ActiveModelTrait, Set, TransactionTrait};
            let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
            let current_meta = serde_json::to_value(&user.metadata).unwrap_or(serde_json::Value::Null);
            let mut am: saleor_rustify_db::entities::account_user::ActiveModel = user.into();
            if let Some(first) = input.first_name { am.first_name = Set(first); }
            if let Some(last) = input.last_name { am.last_name = Set(last); }
            if let Some(lang) = input.language_code { am.language_code = Set(lang); }
            if let Some(meta) = input.metadata {
                am.metadata = Set(crate::common::merge_metadata(&current_meta, &meta).into());
            }
            am.update(&txn).await.map_err(|e| Error::new(e.to_string()))?;
            if input.default_shipping_address.is_some() || input.default_billing_address.is_some() {
                if let Err(m) = apply_default_addresses(
                    &txn,
                    uid,
                    input.default_shipping_address.as_ref(),
                    input.default_billing_address.as_ref(),
                )
                .await
                {
                    let _ = txn.rollback().await;
                    return Ok(GqlAccountUpdate {
                        user: None,
                        errors: vec![aerr("INVALID", None, m)],
                    });
                }
            }
            txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        }
        let gql_user = assemble_user(db, uid, &claims_uid).await.map_err(Error::new)?;
        Ok(GqlAccountUpdate { user: Some(gql_user), errors: vec![] })
    }

    async fn token_refresh(&self, ctx: &Context<'_>, refresh_token: String) -> Result<GqlTokenCreate> {        let claims = saleor_rustify_core::auth::decode(&refresh_token).map_err(|e| Error::new(format!("auth: {e}")))?;
        if claims.token_type != saleor_rustify_core::auth::TOKEN_TYPE_REFRESH {
            return Ok(GqlTokenCreate { token: String::new(), refresh_token: String::new(), user: None, errors: vec![GqlAccountError { address_type: None, attributes: None, field: None, message: "Invalid refresh token".into(), code: "INVALID".into() }] });
        }
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let uid = saleor_rustify_core::auth::parse_user_global_id(&claims.user_id).unwrap_or(0);
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid).one(db).await.map_err(|e| Error::new(e.to_string()))?.ok_or_else(|| Error::new("user not found"))?;
        if !user.is_active {
            return Ok(GqlTokenCreate { token: String::new(), refresh_token: String::new(), user: None, errors: vec![GqlAccountError { address_type: None, attributes: None, field: None, message: "User is inactive".into(), code: "INACTIVE".into() }] });
        }
        // Rotate check: Django invalidates refresh if jwt_token_key changed.
        if user.jwt_token_key != claims.token {
            return Ok(GqlTokenCreate { token: String::new(), refresh_token: String::new(), user: None, errors: vec![GqlAccountError { address_type: None, attributes: None, field: None, message: "Token expired".into(), code: "EXPIRED".into() }] });
        }
        let pair = saleor_rustify_core::auth::mint_tokens("http://localhost:8000/graphql/", &user.email, user.id, user.is_staff, &user.jwt_token_key).map_err(|e| Error::new(format!("mint: {e}")))?;
        let gql_user = assemble_user(db, user.id, &claims.user_id).await.map_err(Error::new)?;
        Ok(GqlTokenCreate { token: pair.access, refresh_token: pair.refresh, user: Some(gql_user), errors: vec![] })
    }

    // ------------------------------------------------------------------
    // Staff / customer management (MANAGE_STAFF / MANAGE_USERS)
    // ------------------------------------------------------------------

    async fn staff_create(&self, ctx: &Context<'_>, input: gen::StaffCreateInput) -> Result<gen::StaffCreate> {
        let req = require_user_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::StaffCreate { user: None, errors: vec![serr(None, m)] };
        let Some(email) = input.email.clone().filter(|e| !e.trim().is_empty()) else {
            return Ok(err("email is required".into()));
        };
        if let Some(ref ru) = input.redirect_url {
            if let Err(msg) = validate_redirect_url(db, ru).await {
                return Ok(gen::StaffCreate {
                    user: None,
                    errors: vec![gen::StaffError {
                        field: Some("redirectUrl".into()),
                        message: Some(msg),
                        code: Some("INVALID".into()),
                    }],
                });
            }
        }
        let nu = saleor_rustify_db::account_writes::NewUser {
            email,
            first_name: input.first_name.clone().unwrap_or_default(),
            last_name: input.last_name.clone().unwrap_or_default(),
            is_active: input.is_active.unwrap_or(true),
            note: input.note.clone(),
            language_code: None,
            group_ids: crate::catalog::gid_vec(input.add_groups.clone()),
            permissions: vec![],
            metadata: input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            private_metadata: input.private_metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            external_reference: None,
            customer_type_id: None,
            is_confirmed: true,
        };
        match saleor_rustify_db::account_writes::create_staff(db, req, &nu).await {
            Ok(uid) => Ok(gen::StaffCreate {
                user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn staff_update(&self, ctx: &Context<'_>, id: ID, input: gen::StaffUpdateInput) -> Result<gen::StaffUpdate> {
        let req = require_user_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::StaffUpdate { user: None, errors: vec![serr(None, m)] };
        let Some(uid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad user id".into()));
        };
        // add/remove group semantics (Django StaffUpdateInput).
        let add_gids = crate::catalog::gid_vec(input.add_groups.clone());
        let rem_gids = crate::catalog::gid_vec(input.remove_groups.clone());
        let dup_gids: Vec<i32> = add_gids
            .iter()
            .copied()
            .filter(|id| rem_gids.contains(id))
            .collect();
        if !dup_gids.is_empty() {
            return Ok(gen::StaffUpdate {
                user: None,
                errors: vec![gen::StaffError {
                    field: None,
                    message: Some("The same group cannot be added and removed.".into()),
                    code: Some("DUPLICATED_INPUT_ITEM".into()),
                }],
            });
        }
        let req_super = saleor_rustify_db::account_writes::identity(db, req)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .is_some_and(|i| i.is_superuser);
        if !req_super && (!add_gids.is_empty() || !rem_gids.is_empty()) {
            use sea_orm::{ColumnTrait, QueryFilter, QuerySelect};
            let req_perms: std::collections::HashSet<String> =
                saleor_rustify_db::account_writes::user_perm_codes(db, req)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .into_iter()
                    .collect();
            let mut scope_errors = Vec::new();
            for (field, gids) in [("addGroups", &add_gids), ("removeGroups", &rem_gids)] {
                let mut oos = false;
                for gid in gids {
                    let pids: Vec<i32> = saleor_rustify_db::entities::account_group_permissions::Entity::find()
                        .select_only()
                        .column(saleor_rustify_db::entities::account_group_permissions::Column::PermissionId)
                        .filter(saleor_rustify_db::entities::account_group_permissions::Column::GroupId.eq(*gid))
                        .into_tuple::<i32>()
                        .all(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?;
                    if !pids.is_empty() {
                        let codes: Vec<String> = saleor_rustify_db::entities::permission_permission::Entity::find()
                            .select_only()
                            .column(saleor_rustify_db::entities::permission_permission::Column::Codename)
                            .filter(saleor_rustify_db::entities::permission_permission::Column::Id.is_in(pids))
                            .into_tuple::<String>()
                            .all(db)
                            .await
                            .map_err(|e| Error::new(e.to_string()))?;
                        if codes.iter().any(|c| !req_perms.contains(c)) {
                            oos = true;
                            break;
                        }
                    }
                }
                if oos {
                    scope_errors.push(gen::StaffError {
                        field: Some(field.into()),
                        message: Some("You can't manage groups with out-of-scope permissions.".into()),
                        code: Some("OUT_OF_SCOPE_GROUP".into()),
                    });
                }
            }
            if !scope_errors.is_empty() {
                return Ok(gen::StaffUpdate { user: None, errors: scope_errors });
            }
        }
        let group_ids = if input.add_groups.is_some() || input.remove_groups.is_some() {
            let mut cur = user_group_ids(db, uid).await.map_err(Error::new)?;
            for a in add_gids {
                if !cur.contains(&a) { cur.push(a); }
            }
            for r in rem_gids {
                cur.retain(|x| x != &r);
            }
            Some(cur)
        } else { None };
        let patch = saleor_rustify_db::account_writes::UserPatch {
            email: input.email.clone(),
            first_name: input.first_name.clone(),
            last_name: input.last_name.clone(),
            is_active: input.is_active,
            note: input.note.clone(),
            language_code: None,
            group_ids,
            permissions: None,
            metadata: input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            private_metadata: input.private_metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            external_reference: None,
            customer_type_id: None,
            is_confirmed: None,
        };
        match saleor_rustify_db::account_writes::update_user(db, req, uid, true, &patch).await {
            Ok(()) => Ok(gen::StaffUpdate {
                user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
                errors: vec![],
            }),
            Err(e) => {
                let msg = e.to_string();
                let lower = msg.to_lowercase();
                if lower.contains("at least one active staff member with manage_staff") {
                    return Ok(gen::StaffUpdate {
                        user: None,
                        errors: vec![gen::StaffError {
                            field: Some("isActive".into()),
                            message: Some(msg),
                            code: Some("LEFT_NOT_MANAGEABLE_PERMISSION".into()),
                        }],
                    });
                }
                Ok(err(msg))
            }
        }
    }

    async fn staff_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::StaffDelete> {
        let req = require_user_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(uid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::StaffDelete { user: None, errors: vec![serr(Some("id".into()), "bad user id".into())] });
        };
        let existing = assemble_user(db, uid, &uid.to_string()).await.ok();
        match saleor_rustify_db::account_writes::delete_user(db, req, uid, true).await {
            Ok(()) => Ok(gen::StaffDelete { user: existing, errors: vec![] }),
            Err(e) => {
                let msg = e.to_string();
                let lower = msg.to_lowercase();
                let (field, code) = if lower.contains("will not be manageable") {
                    (Some("id".into()), "LEFT_NOT_MANAGEABLE_PERMISSION")
                } else if lower.contains("out-of-scope") {
                    (Some("id".into()), "OUT_OF_SCOPE_USER")
                } else if lower.contains("user not found") {
                    (Some("id".into()), "NOT_FOUND")
                } else {
                    (Some("id".into()), crate::common::infer_error_code(&msg))
                };
                Ok(gen::StaffDelete {
                    user: None,
                    errors: vec![gen::StaffError {
                        field,
                        message: Some(msg),
                        code: Some(code.to_string()),
                    }],
                })
            }
        }
    }

    async fn staff_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<GqlBulkResult> {
        let req = require_user_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut uids = Vec::with_capacity(ids.len());
        let mut errors = Vec::new();
        for i in &ids {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(uid) => uids.push(uid),
                None => errors.push(aerr("INVALID", Some("ids".into()), format!("invalid user id '{}'", i.0))),
            }
        }
        match saleor_rustify_db::account_writes::bulk_delete_users_detailed(db, req, &uids, true).await {
            Ok(out) => {
                for (uid, msg) in out.errors {
                    let gid = crate::common::gid("User", uid);
                    errors.push(aerr("INVALID", Some(gid.clone()), format!("user {gid}: {msg}")));
                }
                Ok(GqlBulkResult { count: Some(out.count as i32), errors })
            }
            Err(e) => {
                errors.push(aerr("INVALID", None, e.to_string()));
                Ok(GqlBulkResult { count: None, errors })
            }
        }
    }

    async fn customer_create(&self, ctx: &Context<'_>, input: gen::UserCreateInput) -> Result<gen::CustomerCreate> {
        let _req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::CustomerCreate { user: None, errors: vec![aerr("INVALID", None, m)] };
        let Some(email) = input.email.clone().filter(|e| !e.trim().is_empty()) else {
            return Ok(err("email is required".into()));
        };
        if let Some(ref ru) = input.redirect_url {
            if let Err(msg) = validate_redirect_url(db, ru).await {
                return Ok(gen::CustomerCreate {
                    user: None,
                    errors: vec![aerr("INVALID", Some("redirectUrl".into()), msg)],
                });
            }
        }
        if let Some(ref md) = input.metadata {
            if md.iter().any(|m| m.key.trim().is_empty()) {
                return Ok(gen::CustomerCreate {
                    user: None,
                    errors: vec![aerr("REQUIRED", Some("metadata".into()), "Metadata key cannot be empty.".into())],
                });
            }
        }
        if let Some(ref pmd) = input.private_metadata {
            if pmd.iter().any(|m| m.key.trim().is_empty()) {
                return Ok(gen::CustomerCreate {
                    user: None,
                    errors: vec![aerr("REQUIRED", Some("privateMetadata".into()), "Metadata key cannot be empty.".into())],
                });
            }
        }
        let customer_type_id = match input.customer_type.as_ref() {
            Some(ct) => match saleor_rustify_db::catalog::parse_gid(&ct.0) {
                Some(id) => Some(id),
                None => {
                    return Ok(gen::CustomerCreate {
                        user: None,
                        errors: vec![aerr("NOT_FOUND", Some("customerType".into()), format!("Couldn't resolve to a node: {}", ct.0))],
                    });
                }
            },
            None => None,
        };
        let nu = saleor_rustify_db::account_writes::NewUser {
            email,
            first_name: input.first_name.clone().unwrap_or_default(),
            last_name: input.last_name.clone().unwrap_or_default(),
            is_active: input.is_active.unwrap_or(true),
            note: input.note.clone(),
            language_code: input.language_code.as_ref().map(|l| crate::gen::language_code_value(l).to_string()),
            group_ids: vec![],
            permissions: vec![],
            metadata: input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            private_metadata: input.private_metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            external_reference: input.external_reference.clone(),
            customer_type_id,
            is_confirmed: input.is_confirmed.unwrap_or(true),
        };
        match saleor_rustify_db::account_writes::create_customer(db, &nu).await {
            Ok(uid) => {
                // Default addresses ride on the create (Django CustomerInput).
                if let Err(e) = apply_default_addresses(db, uid, input.default_shipping_address.as_ref(), input.default_billing_address.as_ref()).await {
                    return Ok(err(e));
                }
                Ok(gen::CustomerCreate {
                    user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
                    errors: vec![],
                })
            }
            // Django returns UNIQUE on duplicate email / externalReference.
            Err(e) => {
                let raw = e.to_string();
                let msg = raw
                    .strip_prefix("app error: account: ")
                    .or_else(|| raw.strip_prefix("app error: "))
                    .unwrap_or(&raw)
                    .to_string();
                let lower = msg.to_lowercase();
                let (code, field) = if lower.contains("external reference") {
                    ("UNIQUE", Some("externalReference".into()))
                } else if lower.contains("already exists") {
                    ("UNIQUE", Some("email".into()))
                } else {
                    ("INVALID", None)
                };
                Ok(gen::CustomerCreate { user: None, errors: vec![aerr(code, field, msg)] })
            }
        }
    }

    async fn customer_update(
        &self, ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>, input: gen::CustomerInput,
    ) -> Result<gen::CustomerUpdate> {
        let _req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::CustomerUpdate { user: None, errors: vec![aerr("INVALID", None, m)] };
        if id.is_some() && external_reference.is_some() {
            return Ok(gen::CustomerUpdate {
                user: None,
                errors: vec![aerr(
                    "GRAPHQL_ERROR",
                    None,
                    "Argument 'id' cannot be combined with 'external_reference'".into(),
                )],
            });
        }
        let ext_ref_for_err = external_reference.clone();
        let Some(uid) = resolve_user_id(db, id, external_reference).await? else {
            let (field, msg) = if let Some(ext) = ext_ref_for_err {
                (Some("externalReference".into()), format!("Couldn't resolve to a node: {ext}"))
            } else {
                (Some("id".into()), "user not found".into())
            };
            return Ok(gen::CustomerUpdate { user: None, errors: vec![aerr("NOT_FOUND", field, msg)] });
        };
        let customer_type_id = match input.customer_type.as_ref() {
            Some(ct) => match saleor_rustify_db::catalog::parse_gid(&ct.0) {
                Some(id) => Some(id),
                None => {
                    return Ok(gen::CustomerUpdate {
                        user: None,
                        errors: vec![aerr("NOT_FOUND", Some("customerType".into()), format!("Couldn't resolve to a node: {}", ct.0))],
                    });
                }
            },
            None => None,
        };
        let patch = saleor_rustify_db::account_writes::UserPatch {
            email: input.email.clone(),
            first_name: input.first_name.clone(),
            last_name: input.last_name.clone(),
            is_active: input.is_active,
            note: input.note.clone(),
            language_code: input.language_code.as_ref().map(|l| crate::gen::language_code_value(l).to_string()),
            group_ids: None,
            permissions: None,
            metadata: input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            private_metadata: input.private_metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            external_reference: input.external_reference.clone(),
            customer_type_id,
            is_confirmed: input.is_confirmed,
        };
        match saleor_rustify_db::account_writes::update_user(db, _req, uid, false, &patch).await {
            Ok(()) => {
                if let Err(e) = apply_default_addresses(db, uid, input.default_shipping_address.as_ref(), input.default_billing_address.as_ref()).await {
                    return Ok(err(e));
                }
                Ok(gen::CustomerUpdate {
                    user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
                    errors: vec![],
                })
            }
            Err(e) => {
                let raw = e.to_string();
                let msg = raw
                    .strip_prefix("app error: account: ")
                    .or_else(|| raw.strip_prefix("app error: "))
                    .unwrap_or(&raw)
                    .to_string();
                let lower = msg.to_lowercase();
                let (code, field) = if lower.contains("external reference") {
                    ("UNIQUE", Some("externalReference".into()))
                } else if lower.contains("already exists") {
                    ("UNIQUE", Some("email".into()))
                } else {
                    ("INVALID", None)
                };
                Ok(gen::CustomerUpdate { user: None, errors: vec![aerr(code, field, msg)] })
            }
        }
    }

    async fn customer_delete(
        &self, ctx: &Context<'_>,
        #[graphql(name = "externalReference")] external_reference: Option<String>,
        id: Option<ID>,
    ) -> Result<gen::CustomerDelete> {
        let req = require_user_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(uid) = resolve_user_id(db, id, external_reference).await? else {
            return Ok(gen::CustomerDelete { user: None, errors: vec![aerr("NOT_FOUND", Some("id".into()), "user not found".into())] });
        };
        let snapshot = assemble_user(db, uid, &uid.to_string()).await.ok();
        match saleor_rustify_db::account_writes::delete_user(db, req, uid, false).await {
            Ok(()) => {
                let _ = saleor_rustify_db::account_writes::log_event(db, req, "customer_deleted", None, serde_json::json!({"user_id": uid})).await;
                Ok(gen::CustomerDelete { user: snapshot, errors: vec![] })
            }
            Err(e) => Ok(gen::CustomerDelete { user: None, errors: vec![aerr("INVALID", None, e.to_string())] }),
        }
    }

    async fn customer_bulk_delete(&self, ctx: &Context<'_>, ids: Vec<ID>) -> Result<gen::CustomerBulkDelete> {
        let req = require_user_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut uids = Vec::with_capacity(ids.len());
        let mut errors = Vec::new();
        for i in &ids {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(uid) => uids.push(uid),
                None => errors.push(aerr("INVALID", Some("ids".into()), format!("invalid user id '{}'", i.0))),
            }
        }
        match saleor_rustify_db::account_writes::bulk_delete_users_detailed(db, req, &uids, false).await {
            Ok(out) => {
                for (uid, msg) in out.errors {
                    let gid = crate::common::gid("User", uid);
                    errors.push(aerr("INVALID", Some(gid.clone()), format!("user {gid}: {msg}")));
                }
                Ok(gen::CustomerBulkDelete { errors })
            }
            Err(e) => {
                errors.push(aerr("INVALID", None, e.to_string()));
                Ok(gen::CustomerBulkDelete { errors })
            }
        }
    }

    async fn user_bulk_set_active(&self, ctx: &Context<'_>, ids: Vec<ID>, #[graphql(name = "isActive")] is_active: bool) -> Result<GqlBulkResult> {
        let req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut uids = Vec::with_capacity(ids.len());
        let mut errors = Vec::new();
        for i in &ids {
            match saleor_rustify_db::catalog::parse_gid(&i.0) {
                Some(uid) => uids.push(uid),
                None => errors.push(aerr("INVALID", Some("ids".into()), format!("invalid user id '{}'", i.0))),
            }
        }
        match saleor_rustify_db::account_writes::bulk_set_active_detailed(db, req, &uids, is_active).await {
            Ok(out) => {
                for (uid, msg) in out.errors {
                    let gid = crate::common::gid("User", uid);
                    errors.push(aerr("INVALID", Some(gid), msg));
                }
                Ok(GqlBulkResult { count: Some(out.count as i32), errors })
            }
            Err(e) => {
                errors.push(aerr("INVALID", None, e.to_string()));
                Ok(GqlBulkResult { count: None, errors })
            }
        }
    }

    // ------------------------------------------------------------------
    // Staff-managed addresses (dashboard customer/staff details pages)
    // ------------------------------------------------------------------

    async fn address_create(&self, ctx: &Context<'_>, input: gen::AddressInput, #[graphql(name = "userId")] user_id: ID) -> Result<gen::AddressCreate> {
        let _req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::AddressCreate { user: None, address: None, errors: vec![aerr("INVALID", None, m)] };
        let Some(uid) = saleor_rustify_db::catalog::parse_gid(&user_id.0) else {
            return Ok(err("bad user id".into()));
        };
        let mut ai = address_input_of(&input);
        let skip = input.skip_validation.unwrap_or(false);
        if let Err((field, msg)) = validate_and_normalize_address(db, &mut ai, skip).await {
            return Ok(gen::AddressCreate {
                user: None,
                address: None,
                errors: vec![aerr("INVALID", Some(field.into()), msg)],
            });
        }
        match saleor_rustify_db::account_writes::create_address_limited(db, uid, &ai, max_user_addresses(ctx)).await {
            Ok(aid) => {
                let meta_val = input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v));
                if let Err(e) = saleor_rustify_db::account_writes::apply_address_extras(
                    db, aid, meta_val.as_ref(), input.skip_validation,
                ).await {
                    return Ok(err(e.to_string()));
                }
                let addr = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?
                    .ok_or_else(|| Error::new("address vanished"))?;
                Ok(gen::AddressCreate {
                    user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
                    address: Some(to_gql_address(&addr)),
                    errors: vec![],
                })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn address_update(&self, ctx: &Context<'_>, id: ID, input: gen::AddressInput) -> Result<gen::AddressUpdate> {
        let _req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::AddressUpdate { user: None, address: None, errors: vec![aerr("INVALID", None, m)] };
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad address id".into()));
        };
        let Some(owner) = address_owner(db, aid).await? else {
            return Ok(gen::AddressUpdate { user: None, address: None, errors: vec![aerr("NOT_FOUND", Some("id".into()), "address not found".into())] });
        };
        let skip = input.skip_validation.unwrap_or(false);
        let existing_addr = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let eff_country = input
            .country
            .as_ref()
            .map(|c| format!("{c:?}"))
            .or_else(|| existing_addr.as_ref().map(|a| a.country.clone()))
            .unwrap_or_default();
        let mut norm_city = input.city.clone();
        let mut norm_country_area = input.country_area.clone();
        if !skip {
            if let Some(ref pc) = input.postal_code {
                if !pc.trim().is_empty() && !valid_postal_code(&eff_country, pc) {
                    return Ok(gen::AddressUpdate {
                        user: None,
                        address: None,
                        errors: vec![aerr("INVALID", Some("postalCode".into()), "Invalid value".into())],
                    });
                }
            }
            if eff_country == "PL" || eff_country == "XK" {
                norm_city = norm_city.map(|c| c.to_uppercase());
            }
            if eff_country == "CH" && !preserve_all_address_fields(db).await {
                norm_country_area = Some(String::new());
            }
        }
        let patch = saleor_rustify_db::account_writes::AddressPatch {
            first_name: input.first_name.clone(), last_name: input.last_name.clone(),
            company_name: input.company_name.clone(), street_1: input.street_address1.clone(),
            street_2: input.street_address2.clone(), city: norm_city,
            postal_code: input.postal_code.clone(),
            country: input.country.as_ref().map(|c| format!("{c:?}")),
            country_area: norm_country_area, city_area: input.city_area.clone(),
            phone: input.phone.clone(),
        };
        match saleor_rustify_db::account_writes::update_address(db, owner, aid, &patch).await {
            Ok(()) => {
                let meta_val = input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v));
                if let Err(e) = saleor_rustify_db::account_writes::apply_address_extras(
                    db, aid, meta_val.as_ref(), input.skip_validation,
                ).await {
                    return Ok(err(e.to_string()));
                }
                let addr = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?
                    .ok_or_else(|| Error::new("address vanished"))?;
                let user = assemble_user(db, owner, &owner.to_string()).await.ok();
                Ok(gen::AddressUpdate { user, address: Some(to_gql_address(&addr)), errors: vec![] })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn address_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::AddressDelete> {
        let _req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::AddressDelete { user: None, errors: vec![aerr("INVALID", None, m)] };
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad address id".into()));
        };
        let Some(owner) = address_owner(db, aid).await? else {
            return Ok(gen::AddressDelete { user: None, errors: vec![aerr("NOT_FOUND", Some("id".into()), "address not found".into())] });
        };
        match saleor_rustify_db::account_writes::delete_address(db, owner, aid).await {
            Ok(()) => Ok(gen::AddressDelete {
                user: Some(assemble_user(db, owner, &owner.to_string()).await.map_err(Error::new)?),
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn address_set_default(
        &self, ctx: &Context<'_>,
        #[graphql(name = "addressId")] address_id: ID,
        #[graphql(name = "type")] address_type: gen::AddressTypeEnum,
        #[graphql(name = "userId")] user_id: ID,
    ) -> Result<gen::AddressSetDefault> {
        let _req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |field: &str, m: String| gen::AddressSetDefault {
            user: None,
            errors: vec![aerr("INVALID", Some(field.into()), m)],
        };
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&address_id.0) else {
            return Ok(err("addressId", "bad id".into()));
        };
        let Some(uid) = saleor_rustify_db::catalog::parse_gid(&user_id.0) else {
            return Ok(err("userId", "bad id".into()));
        };
        let kind = match format!("{address_type:?}").as_str() {
            "BILLING" => saleor_rustify_db::account_writes::DefaultKind::Billing,
            _ => saleor_rustify_db::account_writes::DefaultKind::Shipping,
        };
        match saleor_rustify_db::account_writes::set_default_address(db, uid, kind, aid).await {
            Ok(()) => Ok(gen::AddressSetDefault {
                user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
                errors: vec![],
            }),
            Err(e) => Ok(err("addressId", e.to_string())),
        }
    }

    /// Resend the confirmation email to the authenticated user (Django
    /// `sendConfirmationEmail`). Mail failures never fail the mutation —
    /// the token is also logged (console-backend parity in dev).
    async fn send_confirmation_email(
        &self, ctx: &Context<'_>, channel: String, #[graphql(name = "redirectUrl")] redirect_url: String,
    ) -> Result<GqlSendConfirmationEmail> {
        let _ = channel;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlSendConfirmationEmail { errors: vec![aerr("INVALID", None, m)] };
        let (uid, _) = match requester(ctx, db).await {
            Ok(u) => u,
            Err(_) => return Ok(err("authentication required".into())),
        };
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        if user.is_confirmed {
            return Ok(err("account is already confirmed".into()));
        }
        let token = saleor_rustify_db::account_writes::issue_token(db, "confirm", uid, 24 * 7, &user.email)
            .await.map_err(|e| Error::new(e.to_string()))?;
        tracing::info!("account-confirm token for {}: {}", user.email, token);
        if let Err(e) = crate::mail::send_confirmation(&user.email, &redirect_url, &token).await {
            tracing::warn!("confirmation mail to {} failed: {e:?}", user.email);
        }
        Ok(GqlSendConfirmationEmail { errors: vec![] })
    }

    /// Own address update (Django `accountAddressUpdate`): must own the row,
    /// or be an app with `MANAGE_USERS`.
    async fn account_address_update(&self, ctx: &Context<'_>, id: ID, input: gen::AddressInput) -> Result<GqlAccountAddressUpdate> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAccountAddressUpdate { user: None, address: None, errors: vec![aerr("INVALID", None, m)] };
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad address id".into()));
        };
        let skip = input.skip_validation.unwrap_or(false);
        let uid = if let Ok((u, _)) = requester(ctx, db).await {
            if skip && require_perm(ctx, "manage_users").await.is_err() {
                return Err(crate::common::permission_denied(&["manage_users"]));
            }
            u
        } else if app_caller(ctx, db).await.is_ok() {
            require_perm(ctx, "manage_users").await?;
            match address_owner(db, aid).await? {
                Some(owner) => owner,
                None => {
                    return Ok(GqlAccountAddressUpdate {
                        user: None,
                        address: None,
                        errors: vec![aerr("NOT_FOUND", Some("id".into()), "address not found".into())],
                    });
                }
            }
        } else {
            return Err(crate::common::permission_denied(&[]));
        };
        let existing_addr = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let eff_country = input
            .country
            .as_ref()
            .map(|c| format!("{c:?}"))
            .or_else(|| existing_addr.as_ref().map(|a| a.country.clone()))
            .unwrap_or_default();
        let mut norm_city = input.city.clone();
        let mut norm_country_area = input.country_area.clone();
        if !skip {
            if let Some(ref pc) = input.postal_code {
                if !pc.trim().is_empty() && !valid_postal_code(&eff_country, pc) {
                    return Ok(GqlAccountAddressUpdate {
                        user: None,
                        address: None,
                        errors: vec![aerr("INVALID", Some("postalCode".into()), "Invalid value".into())],
                    });
                }
            }
            if eff_country == "PL" || eff_country == "XK" {
                norm_city = norm_city.map(|c| c.to_uppercase());
            }
            if eff_country == "CH" && !preserve_all_address_fields(db).await {
                norm_country_area = Some(String::new());
            }
        }
        let patch = saleor_rustify_db::account_writes::AddressPatch {
            first_name: input.first_name.clone(),
            last_name: input.last_name.clone(),
            company_name: input.company_name.clone(),
            street_1: input.street_address1.clone(),
            street_2: input.street_address2.clone(),
            city: norm_city,
            postal_code: input.postal_code.clone(),
            country: input.country.as_ref().map(|c| format!("{c:?}")),
            country_area: norm_country_area,
            city_area: input.city_area.clone(),
            phone: input.phone.clone(),
        };
        if let Err(e) = saleor_rustify_db::account_writes::update_address(db, uid, aid, &patch).await {
            let msg = e.to_string();
            if msg.contains("does not belong to this user") {
                return Err(crate::common::permission_denied(&[]));
            }
            return Ok(err(msg));
        }
        let meta_val = input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v));
        if let Err(e) = saleor_rustify_db::account_writes::apply_address_extras(
            db, aid, meta_val.as_ref(), input.skip_validation,
        ).await {
            return Ok(err(e.to_string()));
        }
        let addr = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("address vanished"))?;
        Ok(GqlAccountAddressUpdate {
            user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
            address: Some(to_gql_address(&addr)),
            errors: vec![],
        })
    }

    /// Own address delete (Django `accountAddressDelete`).
    async fn account_address_delete(&self, ctx: &Context<'_>, id: ID) -> Result<GqlAccountAddressDelete> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAccountAddressDelete { user: None, address: None, errors: vec![aerr("INVALID", Some("id".into()), m)] };
        let (uid, _) = match requester(ctx, db).await {
            Ok(u) => u,
            Err(_) => return Err(crate::common::permission_denied(&[])),
        };
        let aid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let existing = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(e) = saleor_rustify_db::account_writes::delete_address(db, uid, aid).await {
            let msg = e.to_string();
            if msg.contains("does not belong to this user") {
                return Err(crate::common::permission_denied(&[]));
            }
            return Ok(err(msg));
        }
        Ok(GqlAccountAddressDelete {
            user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
            address: existing.as_ref().map(to_gql_address),
            errors: vec![],
        })
    }
    /// External authentication URL (Django `externalAuthenticationUrl`):
    /// no external-auth plugin is installed here, so the honest result is
    /// an error naming the missing plugin (same as Django without one).
    async fn external_authentication_url(
        &self, input: gen::GenJSONString, #[graphql(name = "pluginId")] plugin_id: String,
    ) -> Result<gen::ExternalAuthenticationUrl> {
        let _ = input;
        Ok(gen::ExternalAuthenticationUrl {
            authentication_data: None,
            errors: vec![GqlAccountError {
                field: None,
                message: format!("external authentication plugin {plugin_id} is not configured"),
                code: "NOT_FOUND".to_string(),
                address_type: None,
                attributes: None,
            }],
        })
    }

    /// External logout (Django `externalLogout`): same honest gap.
    async fn external_logout(
        &self, input: gen::GenJSONString, #[graphql(name = "pluginId")] plugin_id: String,
    ) -> Result<gen::ExternalLogout> {
        let _ = input;
        Ok(gen::ExternalLogout {
            logout_data: None,
            errors: vec![GqlAccountError {
                field: None,
                message: format!("external authentication plugin {plugin_id} is not configured"),
                code: "NOT_FOUND".to_string(),
                address_type: None,
                attributes: None,
            }],
        })
    }

    /// External token obtain (Django `externalObtainAccessTokens`): same gap.
    async fn external_obtain_access_tokens(
        &self, input: gen::GenJSONString, #[graphql(name = "pluginId")] plugin_id: String,
    ) -> Result<gen::ExternalObtainAccessTokens> {
        let _ = input;
        Ok(gen::ExternalObtainAccessTokens {
            token: None,
            refresh_token: None,
            user: None,
            errors: vec![GqlAccountError {
                field: None,
                message: format!("external authentication plugin {plugin_id} is not configured"),
                code: "NOT_FOUND".to_string(),
                address_type: None,
                attributes: None,
            }],
        })
    }

    /// External token refresh (Django `externalRefresh`): same gap.
    async fn external_refresh(
        &self, input: gen::GenJSONString, #[graphql(name = "pluginId")] plugin_id: String,
    ) -> Result<gen::ExternalRefresh> {        let _ = input;
        Ok(gen::ExternalRefresh {
            token: None,
            refresh_token: None,
            user: None,
            errors: vec![GqlAccountError {
                field: None,
                message: format!("external authentication plugin {plugin_id} is not configured"),
                code: "NOT_FOUND".to_string(),
                address_type: None,
                attributes: None,
            }],
        })
    }

    /// External verify (Django `externalVerify`): same gap — no plugin
    /// can vouch for the payload.
    async fn external_verify(
        &self, input: gen::GenJSONString, #[graphql(name = "pluginId")] plugin_id: String,
    ) -> Result<GqlExternalVerify> {
        let _ = input;
        Ok(GqlExternalVerify {
            user: None,
            is_valid: Some(false),
            verify_data: None,
            errors: vec![GqlAccountError {
                field: None,
                message: format!("external authentication plugin {plugin_id} is not configured"),
                code: "NOT_FOUND".to_string(),
                address_type: None,
                attributes: None,
            }],
        })
    }

    /// Own default address (Django `accountSetDefaultAddress`).
    async fn account_set_default_address(
        &self, ctx: &Context<'_>, id: ID, r#type: gen::AddressTypeEnum,
    ) -> Result<GqlAccountSetDefaultAddress> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAccountSetDefaultAddress { user: None, errors: vec![aerr("INVALID", Some("id".into()), m)] };
        let (uid, _) = match requester(ctx, db).await {
            Ok(u) => u,
            Err(_) => return Err(crate::common::permission_denied(&[])),
        };
        let aid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let kind = match format!("{type:?}").as_str() {
            "BILLING" => saleor_rustify_db::account_writes::DefaultKind::Billing,
            _ => saleor_rustify_db::account_writes::DefaultKind::Shipping,
        };
        if let Err(e) = saleor_rustify_db::account_writes::set_default_address(db, uid, kind, aid).await {
            return Ok(err(e.to_string()));
        }
        Ok(GqlAccountSetDefaultAddress {
            user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
            errors: vec![],
        })
    }

    /// Own-address creation (Django `accountAddressCreate`: no customerId =
    /// self; app callers require `IMPERSONATE_USER` and must pass `customerId`).
    async fn account_address_create(
        &self, ctx: &Context<'_>,
        #[graphql(name = "customerId")] customer_id: Option<ID>,
        input: gen::AddressInput,
        #[graphql(name = "type")] address_type: Option<gen::AddressTypeEnum>,
    ) -> Result<GqlAccountAddressCreate> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAccountAddressCreate { user: None, address: None, errors: vec![aerr("INVALID", None, m)] };
        let skip = input.skip_validation.unwrap_or(false);
        let uid = if let Ok((u, _)) = requester(ctx, db).await {
            if customer_id.is_some() {
                return Ok(GqlAccountAddressCreate {
                    user: None,
                    address: None,
                    errors: vec![aerr(
                        "INVALID",
                        Some("customerId".into()),
                        "This field can be used by apps only.".into(),
                    )],
                });
            }
            if skip && require_perm(ctx, "manage_users").await.is_err() {
                return Err(crate::common::permission_denied(&["manage_users"]));
            }
            u
        } else if app_caller(ctx, db).await.is_ok() {
            require_perm(ctx, "impersonate_user").await?;
            let Some(cid) = customer_id.as_ref() else {
                return Ok(GqlAccountAddressCreate {
                    user: None,
                    address: None,
                    errors: vec![aerr(
                        "REQUIRED",
                        Some("customerId".into()),
                        "This field is required when the mutation is run by app.".into(),
                    )],
                });
            };
            match crate::common::split_gid(&cid.0) {
                Some((ref t, ref pk)) if t == "User" => match pk.parse::<i32>() {
                    Ok(u) => u,
                    Err(_) => {
                        return Ok(GqlAccountAddressCreate {
                            user: None,
                            address: None,
                            errors: vec![aerr(
                                "GRAPHQL_ERROR",
                                Some("customerId".into()),
                                format!("Invalid ID: {}. Expected: User.", cid.0),
                            )],
                        });
                    }
                },
                _ => {
                    return Ok(GqlAccountAddressCreate {
                        user: None,
                        address: None,
                        errors: vec![aerr(
                            "GRAPHQL_ERROR",
                            Some("customerId".into()),
                            format!("Invalid ID: {}. Expected: User.", cid.0),
                        )],
                    });
                }
            }
        } else {
            return Err(crate::common::permission_denied(&[]));
        };
        let mut ai = address_input_of(&input);
        if let Err((field, msg)) = validate_and_normalize_address(db, &mut ai, skip).await {
            return Ok(GqlAccountAddressCreate {
                user: None,
                address: None,
                errors: vec![GqlAccountError {
                    field: Some(field.into()),
                    message: msg,
                    code: "INVALID".into(),
                    address_type: address_type.as_ref().map(|t| format!("{t:?}")),
                    attributes: None,
                }],
            });
        }
        match saleor_rustify_db::account_writes::create_address_limited(db, uid, &ai, max_user_addresses(ctx)).await {
            Ok(aid) => {
                let meta_val = input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v));
                if let Err(e) = saleor_rustify_db::account_writes::apply_address_extras(
                    db, aid, meta_val.as_ref(), input.skip_validation,
                ).await {
                    return Ok(err(e.to_string()));
                }
                if let Some(t) = address_type.as_ref() {
                    let kind = match format!("{t:?}").as_str() {
                        "BILLING" => saleor_rustify_db::account_writes::DefaultKind::Billing,
                        _ => saleor_rustify_db::account_writes::DefaultKind::Shipping,
                    };
                    let _ = saleor_rustify_db::account_writes::set_default_address(db, uid, kind, aid).await;
                }
                let addr = saleor_rustify_db::entities::account_address::Entity::find_by_id(aid)
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?
                    .ok_or_else(|| Error::new("address vanished"))?;
                Ok(GqlAccountAddressCreate {
                    user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
                    address: Some(to_gql_address(&addr)),
                    errors: vec![],
                })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    // ------------------------------------------------------------------
    // Permission groups (MANAGE_STAFF)
    // ------------------------------------------------------------------

    async fn permission_group_create(&self, ctx: &Context<'_>, input: gen::PermissionGroupCreateInput) -> Result<gen::PermissionGroupCreate> {
        let req = require_user_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let perm_codes: Vec<String> = input
            .add_permissions
            .as_ref()
            .map(|v| v.as_slice())
            .unwrap_or(&[])
            .iter()
            .map(|p| crate::common::permission_enum_codename(*p).to_string())
            .collect();
        let user_ids = crate::catalog::gid_vec(input.add_users.clone());
        let channel_ids = crate::catalog::gid_vec(input.add_channels.clone());
        let restricted = input.restricted_access_to_channels.unwrap_or(false);

        // Pre-validate permission scope and non-staff users together so both errors
        // are reported when present (Django `test_permission_group_create_mutation_lack_of_permission_and_customer_user`).
        let mut pre_errors = Vec::new();
        let req_super = saleor_rustify_db::account_writes::identity(db, req)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .is_some_and(|i| i.is_superuser);
        if !req_super {
            let mut oos = false;
            for c in &perm_codes {
                if !saleor_rustify_db::auth::has_permission(db, req, c)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                {
                    oos = true;
                    break;
                }
            }
            if oos {
                pre_errors.push(gen::PermissionGroupError {
                    field: Some("addPermissions".into()),
                    code: Some("OUT_OF_SCOPE_PERMISSION".into()),
                    message: Some("you cannot grant out-of-scope permissions".into()),
                });
            }
        }
        let mut has_non_staff = false;
        for uid in &user_ids {
            if let Some(ident) = saleor_rustify_db::account_writes::identity(db, *uid)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                if !ident.is_staff {
                    has_non_staff = true;
                    break;
                }
            }
        }
        if has_non_staff {
            pre_errors.push(gen::PermissionGroupError {
                field: Some("addUsers".into()),
                code: Some("ASSIGN_NON_STAFF_MEMBER".into()),
                message: Some("Cannot assign non-staff user to permission group.".into()),
            });
        }
        if !pre_errors.is_empty() {
            return Ok(gen::PermissionGroupCreate { group: None, errors: pre_errors });
        }

        let gi = saleor_rustify_db::account_writes::GroupInput {
            name: input.name.clone(),
            permission_codenames: perm_codes,
            user_ids,
            channel_ids,
            restricted_access_to_channels: restricted,
        };
        match saleor_rustify_db::account_writes::create_group_full(db, req, &gi).await {
            Ok(gid) => Ok(gen::PermissionGroupCreate {
                group: assemble_group(db, gid, true).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => {
                let msg = e.to_string();
                if let Some(rest) = msg.split_once("out-of-scope channel:").map(|(_, r)| r) {
                    let (field, inner) = rest.split_once(':').unwrap_or(("addChannels", rest));
                    return Ok(gen::PermissionGroupCreate {
                        group: None,
                        errors: vec![gen::PermissionGroupError {
                            field: Some(field.to_string()),
                            code: Some("OUT_OF_SCOPE_CHANNEL".into()),
                            message: Some(inner.to_string()),
                        }],
                    });
                }
                Ok(gen::PermissionGroupCreate { group: None, errors: vec![gerr(None, msg)] })
            }
        }
    }

    async fn permission_group_update(&self, ctx: &Context<'_>, id: ID, input: gen::PermissionGroupUpdateInput) -> Result<gen::PermissionGroupUpdate> {
        let req = require_user_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::PermissionGroupUpdate { group: None, errors: vec![gerr(None, m)] };
        let Some(gid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad group id".into()));
        };
        let codes = |v: Option<Vec<gen::PermissionEnum>>| v.as_ref().map(|x| x.as_slice()).unwrap_or(&[])
            .iter().map(|p| crate::common::permission_enum_codename(*p).to_string()).collect::<Vec<_>>();
        let patch = saleor_rustify_db::account_writes::GroupPatch {
            name: input.name.clone(),
            add_permissions: codes(input.add_permissions.clone()),
            remove_permissions: codes(input.remove_permissions.clone()),
            add_users: crate::catalog::gid_vec(input.add_users.clone()),
            remove_users: crate::catalog::gid_vec(input.remove_users.clone()),
            add_channels: crate::catalog::gid_vec(input.add_channels.clone()),
            remove_channels: crate::catalog::gid_vec(input.remove_channels.clone()),
            restricted_access_to_channels: input.restricted_access_to_channels,
        };
        match saleor_rustify_db::account_writes::update_group_full(db, req, gid, &patch).await {
            Ok(()) => Ok(gen::PermissionGroupUpdate {
                group: assemble_group(db, gid, true).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn permission_group_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::PermissionGroupDelete> {
        let req = require_user_perm(ctx, "manage_staff").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(gid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::PermissionGroupDelete {
                group: None,
                errors: vec![gerr(Some("id".into()), "bad group id".into())],
            });
        };
        let existing = assemble_group(db, gid, true).await.ok().flatten();
        match saleor_rustify_db::account_writes::delete_group_full(db, req, gid).await {
            Ok(()) => {
                // Django deletes M2M rows before serializing the returned group.
                let group = existing.map(|mut grp| {
                    grp.permissions.clear();
                    grp.users.clear();
                    grp
                });
                Ok(gen::PermissionGroupDelete { group, errors: vec![] })
            }
            Err(e) => {
                let msg = e.to_string();
                let lower = msg.to_lowercase();
                let (field, code) = if lower.contains("out-of-scope permissions") {
                    (None, "OUT_OF_SCOPE_PERMISSION")
                } else if lower.contains("channels out of your scope") {
                    (None, "OUT_OF_SCOPE_CHANNEL")
                } else if lower.contains("will not be manageable") {
                    (Some("id".into()), "LEFT_NOT_MANAGEABLE_PERMISSION")
                } else if lower.contains("last group") {
                    (Some("id".into()), "CANNOT_REMOVE_FROM_LAST_GROUP")
                } else if lower.contains("permission group not found") {
                    (Some("id".into()), "NOT_FOUND")
                } else {
                    (None, crate::common::infer_error_code(&msg))
                };
                Ok(gen::PermissionGroupDelete {
                    group: None,
                    errors: vec![gen::PermissionGroupError {
                        field,
                        message: Some(msg),
                        code: Some(code.to_string()),
                    }],
                })
            }
        }
    }

    // ------------------------------------------------------------------
    // Password / registration / self-service (custom roots + dashboard)
    // ------------------------------------------------------------------

    async fn password_change(&self, ctx: &Context<'_>, #[graphql(name = "newPassword")] new_password: String, #[graphql(name = "oldPassword")] old_password: Option<String>) -> Result<gen::PasswordChange> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::PasswordChange { errors: vec![aerr("INVALID", None, m)] };
        let (uid, _) = match requester(ctx, db).await {
            Ok(v) => v,
            Err(_) => return Ok(err("authentication required".into())),
        };
        // Old password verified unless the account has an unusable one.
        let hash: Option<String> = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?.map(|u| u.password);
        if let Some(h) = hash {
            if !h.starts_with('!') {
                let Some(old) = old_password.filter(|o| !o.is_empty()) else {
                    return Ok(err("old password is required".into()));
                };
                if !matches!(saleor_rustify_core::auth::verify_password(&old, &h), saleor_rustify_core::auth::PasswordCheck::Ok) {
                    return Ok(err("old password is incorrect".into()));
                }
            }
        }
        match saleor_rustify_db::account_writes::set_password(db, uid, &new_password).await {
            Ok(()) => {
                let _ = saleor_rustify_db::account_writes::log_event(db, uid, "password_changed", None, serde_json::json!({})).await;
                Ok(gen::PasswordChange { errors: vec![] })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn request_password_reset(
        &self, ctx: &Context<'_>,
        channel: Option<String>, email: String, #[graphql(name = "redirectUrl")] redirect_url: String,
    ) -> Result<gen::RequestPasswordReset> {
        let _ = (channel, redirect_url);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        // Never leak existence (Django returns success for unknown emails).
        if let Some((user, _)) = saleor_rustify_db::auth::find_for_login(db, &email.trim().to_lowercase()).await.map_err(|e| Error::new(e.to_string()))? {
            if let Ok(raw) = saleor_rustify_db::account_writes::issue_token(db, "password-reset", user.id, 1, "").await {
                let _ = saleor_rustify_db::account_writes::log_event(db, user.id, "password_reset_link_sent", None, serde_json::json!({})).await;
                // Console-backend parity: the token is logged, not emailed
                // (no SMTP wired; see checklist). Grep the log in dev.
                tracing::info!("password-reset token for {}: {}", user.email, raw);
            }
        }
        Ok(gen::RequestPasswordReset { errors: vec![] })
    }

    async fn set_password(&self, ctx: &Context<'_>, email: String, password: String, token: String) -> Result<gen::SetPassword> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::SetPassword { token: None, refresh_token: None, user: None, errors: vec![aerr("INVALID", None, m)] };
        let (uid, _) = match saleor_rustify_db::account_writes::consume_token(db, "password-reset", &token).await {
            Ok(v) => v,
            Err(e) => return Ok(err(e.to_string())),
        };
        // The token is bound to the email it was issued for.
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        if user.email.to_lowercase() != email.trim().to_lowercase() {
            return Ok(err("token does not match this email".into()));
        }
        if let Err(e) = saleor_rustify_db::account_writes::set_password(db, uid, &password).await {
            return Ok(err(e.to_string()));
        }
        let _ = saleor_rustify_db::account_writes::log_event(db, uid, "password_reset", None, serde_json::json!({})).await;
        if !user.is_active {
            return Ok(gen::SetPassword { token: None, refresh_token: None, user: None, errors: vec![aerr("INACTIVE", None, "User is inactive".into())] });
        }
        // set_password rotated jwt_token_key: re-read so the fresh claims
        // carry the CURRENT key (else the new tokens are born revoked).
        let fresh = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        let pair = saleor_rustify_core::auth::mint_tokens("http://localhost:8000/graphql/", &fresh.email, fresh.id, fresh.is_staff, &fresh.jwt_token_key).map_err(|e| Error::new(format!("mint: {e}")))?;
        let gql_user = assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?;
        Ok(gen::SetPassword { token: Some(pair.access), refresh_token: Some(pair.refresh), user: Some(gql_user), errors: vec![] })
    }

    // ------------------------------------------------------------------
    // Custom auth roots (Saleor API surface absent from dashboard schema)
    // ------------------------------------------------------------------

    async fn token_verify(&self, ctx: &Context<'_>, token: String) -> Result<GqlTokenVerify> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlTokenVerify { is_valid: false, errors: vec![aerr("INVALID", None, m)] };
        let claims = match saleor_rustify_core::auth::decode(&token) {
            Ok(c) => c,
            Err(e) => return Ok(err(format!("auth: {e}"))),
        };
        if claims.token_type != saleor_rustify_core::auth::TOKEN_TYPE_ACCESS
            && claims.token_type != saleor_rustify_core::auth::TOKEN_TYPE_REFRESH {
            return Ok(err("not an access or refresh token".into()));
        }
        let uid = saleor_rustify_core::auth::parse_user_global_id(&claims.user_id).unwrap_or(0);
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?;
        match user {
            Some(u) if u.is_active && u.jwt_token_key == claims.token => Ok(GqlTokenVerify { is_valid: true, errors: vec![] }),
            Some(_) => Ok(err("token revoked or user inactive".into())),
            None => Ok(err("user not found".into())),
        }
    }

    async fn tokens_deactivate_all(&self, ctx: &Context<'_>) -> Result<GqlDeactivateAll> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (uid, _) = match requester(ctx, db).await {
            Ok(v) => v,
            Err(_) => return Ok(GqlDeactivateAll { errors: vec![aerr("AUTHENTICATION_REQUIRED", None, "authentication required".into())] }),
        };
        match saleor_rustify_db::account_writes::rotate_key(db, uid).await {
            Ok(()) => Ok(GqlDeactivateAll { errors: vec![] }),
            Err(e) => Ok(GqlDeactivateAll { errors: vec![aerr("INVALID", None, e.to_string())] }),
        }
    }

    async fn account_register(&self, ctx: &Context<'_>, input: gen::AccountRegisterInput) -> Result<GqlAccountRegister> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAccountRegister { user: None, errors: vec![aerr("INVALID", None, m)] };
        if input.password.len() < 8 {
            return Ok(err("password must be at least 8 characters".into()));
        }
        // Anti-enumeration parity with Saleor 3.23: if email already exists,
        // return an empty errors list without creating a duplicate row.
        {
            use sea_orm::{EntityTrait, QueryFilter};
            let existing = saleor_rustify_db::entities::account_user::Entity::find()
                .filter(
                    sea_orm::sea_query::Expr::expr(sea_orm::sea_query::Func::lower(
                        sea_orm::sea_query::Expr::col(
                            saleor_rustify_db::entities::account_user::Column::Email,
                        ),
                    ))
                    .eq(input.email.trim().to_lowercase()),
                )
                .one(db)
                .await
                .ok()
                .flatten();
            if existing.is_some() {
                return Ok(GqlAccountRegister { user: None, errors: vec![] });
            }
        }
        let require_confirm = {
            use sea_orm::{EntityTrait, QuerySelect};
            saleor_rustify_db::entities::site_sitesettings::Entity::find()
                .select_only()
                .column(
                    saleor_rustify_db::entities::site_sitesettings::Column::EnableAccountConfirmationByEmail,
                )
                .into_tuple::<bool>()
                .one(db)
                .await
                .ok()
                .flatten()
                .unwrap_or(true)
        };
        let nu = saleor_rustify_db::account_writes::NewUser {
            email: input.email.clone(),
            first_name: input.first_name.clone().unwrap_or_default(),
            last_name: input.last_name.clone().unwrap_or_default(),
            is_active: !require_confirm,
            note: None,
            language_code: input.language_code.as_ref().map(|l| crate::gen::language_code_value(l).to_string()),
            group_ids: vec![],
            permissions: vec![],
            metadata: input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
            private_metadata: None,
            external_reference: None,
            customer_type_id: None,
            is_confirmed: !require_confirm,
        };
        let uid = match saleor_rustify_db::account_writes::create_customer(db, &nu).await {
            Ok(u) => u,
            Err(e) => return Ok(err(e.to_string())),
        };
        // Usable password from day one (Django AccountRegister sets it).
        if let Err(e) = saleor_rustify_db::account_writes::set_password(db, uid, &input.password).await {
            return Ok(err(e.to_string()));
        }
        let token = saleor_rustify_db::account_writes::issue_token(db, "confirm", uid, 24 * 7, &nu.email).await.map_err(|e| Error::new(e.to_string()))?;
        tracing::info!("account-confirm token for {}: {}", nu.email, token);
        Ok(GqlAccountRegister {
            user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
            errors: vec![],
        })
    }

    async fn confirm_account(&self, ctx: &Context<'_>, token: String, email: Option<String>) -> Result<GqlConfirmResult> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlConfirmResult { user: None, errors: vec![aerr("INVALID", None, m)] };
        let (uid, payload) = match saleor_rustify_db::account_writes::consume_token(db, "confirm", &token).await {
            Ok(v) => v,
            Err(e) => return Ok(err(e.to_string())),
        };
        // Saleor binds the confirmation to the account email: when the
        // caller passes `email`, it must match the token payload (new
        // tokens) or the account email (legacy empty-payload tokens).
        if let Some(given) = email.as_ref().map(|e| e.trim().to_lowercase()).filter(|e| !e.is_empty()) {
            let bound = if payload.trim().is_empty() {
                use sea_orm::EntityTrait;
                saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                    .one(db).await.map_err(|e| Error::new(e.to_string()))?
                    .map(|u| u.email.to_lowercase())
            } else {
                Some(payload.trim().to_lowercase())
            };
            if bound.as_deref() != Some(given.as_str()) {
                return Ok(err("invalid confirmation token for this email".into()));
            }
        }
        if let Err(e) = saleor_rustify_db::account_writes::confirm_user(db, uid).await {
            return Ok(err(e.to_string()));
        }
        Ok(GqlConfirmResult {
            user: Some(assemble_user(db, uid, &uid.to_string()).await.map_err(Error::new)?),
            errors: vec![],
        })
    }

    async fn account_request_deletion(&self, ctx: &Context<'_>, #[graphql(name = "redirectUrl")] redirect_url: Option<String>) -> Result<GqlAccountDelete> {
        let _ = redirect_url;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (uid, _) = match requester(ctx, db).await {
            Ok(v) => v,
            Err(_) => return Ok(GqlAccountDelete { errors: vec![aerr("AUTHENTICATION_REQUIRED", None, "authentication required".into())] }),
        };
        match saleor_rustify_db::account_writes::issue_token(db, "account-delete", uid, 24, "").await {
            Ok(raw) => {
                tracing::info!("account-delete token for user {uid}: {raw}");
                Ok(GqlAccountDelete { errors: vec![] })
            }
            Err(e) => Ok(GqlAccountDelete { errors: vec![aerr("INVALID", None, e.to_string())] }),
        }
    }

    async fn account_delete(&self, ctx: &Context<'_>, token: String) -> Result<GqlAccountDelete> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAccountDelete { errors: vec![aerr("INVALID", None, m)] };
        let (uid, _) = match saleor_rustify_db::account_writes::consume_token(db, "account-delete", &token).await {
            Ok(v) => v,
            Err(e) => return Ok(err(e.to_string())),
        };
        match saleor_rustify_db::account_writes::delete_own_account(db, uid).await {
            Ok(()) => Ok(GqlAccountDelete { errors: vec![] }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn request_email_change(
        &self, ctx: &Context<'_>,
        password: String, #[graphql(name = "newEmail")] new_email: String, #[graphql(name = "redirectUrl")] redirect_url: String,
    ) -> Result<GqlEmailChange> {
        let _ = redirect_url;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlEmailChange { errors: vec![aerr("INVALID", None, m)] };
        let (uid, _) = match requester(ctx, db).await {
            Ok(v) => v,
            Err(_) => return Ok(err("authentication required".into())),
        };
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
            .one(db).await.map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| Error::new("user not found"))?;
        if !user.password.starts_with('!')
            && !matches!(saleor_rustify_core::auth::verify_password(&password, &user.password), saleor_rustify_core::auth::PasswordCheck::Ok) {
            return Ok(err("incorrect password".into()));
        }
        let email = new_email.trim().to_lowercase();
        if email.is_empty() || !email.contains('@') {
            return Ok(err("valid email is required".into()));
        }
        match saleor_rustify_db::account_writes::issue_token(db, "email-change", uid, 1, &email).await {
            Ok(raw) => {
                let _ = saleor_rustify_db::account_writes::log_event(db, uid, "email_changed_request", None, serde_json::json!({"new_email": email})).await;
                tracing::info!("email-change token for user {uid}: {raw}");
                Ok(GqlEmailChange { errors: vec![] })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn confirm_email_change(&self, ctx: &Context<'_>, token: String) -> Result<GqlEmailChange> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlEmailChange { errors: vec![aerr("INVALID", None, m)] };
        let (uid, new_email) = match saleor_rustify_db::account_writes::consume_token(db, "email-change", &token).await {
            Ok(v) => v,
            Err(e) => return Ok(err(e.to_string())),
        };
        match saleor_rustify_db::account_writes::set_own_email(db, uid, &new_email).await {
            Ok(()) => {
                let _ = saleor_rustify_db::account_writes::log_event(db, uid, "email_changed", None, serde_json::json!({"new_email": new_email})).await;
                Ok(GqlEmailChange { errors: vec![] })
            }
            Err(e) => Ok(err(e.to_string())),
        }
    }

    // ------------------------------------------------------------------
    // Customer-type / bulk / notification mutations
    // ------------------------------------------------------------------

    async fn customer_type_create(&self, ctx: &Context<'_>, input: gen::CustomerTypeCreateInput) -> Result<gen::CustomerTypeCreate> {
        require_perm(ctx, "manage_customer_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::CustomerTypeCreate { customer_type: None, errors: vec![cterr(None, m)] };
        let name_missing = input.name.as_deref().map(str::trim).unwrap_or("").is_empty();
        let slug_missing = input.slug.as_deref().map(str::trim).unwrap_or("").is_empty();
        if name_missing {
            let mut errors = vec![cterr(Some("name".into()), "This field is required.".into())];
            if slug_missing {
                errors.push(cterr(Some("slug".into()), "This field is required.".into()));
            }
            return Ok(gen::CustomerTypeCreate { customer_type: None, errors });
        }
        let c = saleor_rustify_db::customer_types::CustomerTypeCreate {
            name: input.name.clone(), slug: input.slug.clone(), is_default: input.is_default.unwrap_or(false),
        };
        match saleor_rustify_db::customer_types::create_customer_type(db, &c).await {
            Ok(ct) => Ok(gen::CustomerTypeCreate {
                customer_type: assemble_customer_type(db, ct).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn customer_type_update(&self, ctx: &Context<'_>, id: ID, input: gen::CustomerTypeUpdateInput) -> Result<gen::CustomerTypeUpdate> {
        require_perm(ctx, "manage_customer_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| {
            let mut e = cterr_u(
                if m.contains("unset default") { Some("isDefault".into()) } else { None },
                m.clone(),
            );
            if m.contains("unset default") {
                e.code = Some("CANNOT_UNSET_DEFAULT".into());
            }
            gen::CustomerTypeUpdate { customer_type: None, errors: vec![e] }
        };
        let Some(ct) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad customer type id".into()));
        };
        let patch = saleor_rustify_db::customer_types::CustomerTypePatch {
            name: input.name.clone(), slug: input.slug.clone(), is_default: input.is_default,
        };
        match saleor_rustify_db::customer_types::update_customer_type(db, ct, &patch).await {
            Ok(()) => Ok(gen::CustomerTypeUpdate {
                customer_type: assemble_customer_type(db, ct).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn customer_type_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::CustomerTypeDelete> {
        require_perm(ctx, "manage_customer_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| {
            let f = if m.contains("default customer type") || m.contains("not found") || m.contains("bad customer type id") {
                Some("id".into())
            } else {
                None
            };
            let mut e = cterr_d(f, m.clone());
            if m.contains("default customer type") {
                e.code = Some("CANNOT_DELETE_DEFAULT".into());
            }
            gen::CustomerTypeDelete { customer_type: None, errors: vec![e] }
        };
        let Some(ct) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad customer type id".into()));
        };
        let existing = assemble_customer_type(db, ct).await.ok().flatten();
        match saleor_rustify_db::customer_types::delete_customer_type(db, ct).await {
            Ok(()) => Ok(gen::CustomerTypeDelete { customer_type: existing, errors: vec![] }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn customer_type_assign_attributes(
        &self, ctx: &Context<'_>,
        #[graphql(name = "attributeIds")] attribute_ids: Vec<ID>,
        #[graphql(name = "customerTypeId")] customer_type_id: ID,
    ) -> Result<gen::CustomerTypeAssignAttributes> {
        use base64::Engine as _;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
        const ATTRIBUTES_LIMIT: usize = 100;
        require_perm(ctx, "manage_customer_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        if attribute_ids.len() > ATTRIBUTES_LIMIT {
            return Ok(gen::CustomerTypeAssignAttributes {
                customer_type: None,
                errors: vec![gen::CustomerTypeAssignAttributesError {
                    field: Some("attributeIds".into()),
                    code: Some("INVALID".into()),
                    message: Some(format!("Cannot assign more than {ATTRIBUTES_LIMIT} attributes in a single mutation.")),
                    attributes: vec![],
                }],
            });
        }
        let parse_typed_int = |raw: &str, expected: &str| -> std::result::Result<i32, String> {
            let decoded = base64::engine::general_purpose::STANDARD
                .decode(raw.as_bytes())
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .ok_or_else(|| format!("Invalid ID: {raw}. Expected: {expected}."))?;
            let Some((kind, pk)) = decoded.split_once(':') else {
                return Err(format!("Invalid ID: {raw}. Expected: {expected}."));
            };
            if kind != expected {
                return Err(format!("Invalid ID: {raw}. Expected: {expected}."));
            }
            pk.parse::<i32>()
                .map_err(|_| format!("Invalid ID: {raw}. Expected: {expected}."))
        };
        let ct = match parse_typed_int(&customer_type_id.0, "CustomerType") {
            Ok(id) => id,
            Err(m) => {
                return Ok(gen::CustomerTypeAssignAttributes {
                    customer_type: None,
                    errors: vec![gen::CustomerTypeAssignAttributesError {
                        field: Some("customerTypeId".into()),
                        code: Some("GRAPHQL_ERROR".into()),
                        message: Some(m),
                        attributes: vec![],
                    }],
                });
            }
        };
        let ct_exists = saleor_rustify_db::entities::account_customertype::Entity::find_by_id(ct)
            .select_only()
            .column(saleor_rustify_db::entities::account_customertype::Column::Id)
            .into_tuple::<i32>()
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .is_some();
        if !ct_exists {
            return Ok(gen::CustomerTypeAssignAttributes {
                customer_type: None,
                errors: vec![gen::CustomerTypeAssignAttributesError {
                    field: Some("customerTypeId".into()),
                    code: Some("NOT_FOUND".into()),
                    message: Some(format!("Couldn't resolve to a node: {}", customer_type_id.0)),
                    attributes: vec![],
                }],
            });
        }
        let mut aids: Vec<i32> = Vec::with_capacity(attribute_ids.len());
        for raw in &attribute_ids {
            match parse_typed_int(&raw.0, "Attribute") {
                Ok(id) => aids.push(id),
                Err(m) => {
                    return Ok(gen::CustomerTypeAssignAttributes {
                        customer_type: None,
                        errors: vec![gen::CustomerTypeAssignAttributesError {
                            field: Some("attributeIds".into()),
                            code: Some("GRAPHQL_ERROR".into()),
                            message: Some(m),
                            attributes: vec![],
                        }],
                    });
                }
            }
        }
        let found_rows: Vec<(i32, String)> = saleor_rustify_db::entities::attribute_attribute::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::attribute_attribute::Column::Id)
            .column(saleor_rustify_db::entities::attribute_attribute::Column::Type)
            .filter(saleor_rustify_db::entities::attribute_attribute::Column::Id.is_in(aids.clone()))
            .into_tuple::<(i32, String)>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let type_map: std::collections::HashMap<i32, String> = found_rows.into_iter().collect();
        let mut errors = Vec::new();
        let missing: Vec<ID> = aids
            .iter()
            .filter(|id| !type_map.contains_key(id))
            .map(|id| ID(crate::common::gid("Attribute", *id)))
            .collect();
        if !missing.is_empty() {
            errors.push(gen::CustomerTypeAssignAttributesError {
                field: Some("attributeIds".into()),
                code: Some("NOT_FOUND".into()),
                message: Some("Some of the attributes do not exist.".into()),
                attributes: missing,
            });
        }
        let invalid: Vec<ID> = type_map
            .iter()
            .filter(|(_, ty)| ty.as_str() != "customer-type")
            .map(|(id, _)| ID(crate::common::gid("Attribute", *id)))
            .collect();
        if !invalid.is_empty() {
            errors.push(gen::CustomerTypeAssignAttributesError {
                field: Some("attributeIds".into()),
                code: Some("INVALID".into()),
                message: Some("Only customer attributes can be assigned.".into()),
                attributes: invalid,
            });
        }
        let already_ids: Vec<i32> = saleor_rustify_db::entities::attribute_attributecustomertype::Entity::find()
            .select_only()
            .column(saleor_rustify_db::entities::attribute_attributecustomertype::Column::AttributeId)
            .filter(saleor_rustify_db::entities::attribute_attributecustomertype::Column::CustomerTypeId.eq(ct))
            .filter(saleor_rustify_db::entities::attribute_attributecustomertype::Column::AttributeId.is_in(aids.clone()))
            .into_tuple::<i32>()
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if !already_ids.is_empty() {
            errors.push(gen::CustomerTypeAssignAttributesError {
                field: Some("attributeIds".into()),
                code: Some("ATTRIBUTE_ALREADY_ASSIGNED".into()),
                message: Some("Some of the attributes have been already assigned to this customer type.".into()),
                attributes: already_ids
                    .into_iter()
                    .map(|id| ID(crate::common::gid("Attribute", id)))
                    .collect(),
            });
        }
        if !errors.is_empty() {
            return Ok(gen::CustomerTypeAssignAttributes { customer_type: None, errors });
        }
        match saleor_rustify_db::customer_types::assign_attributes(db, ct, &aids).await {
            Ok(()) => Ok(gen::CustomerTypeAssignAttributes {
                customer_type: assemble_customer_type(db, ct).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => Ok(gen::CustomerTypeAssignAttributes {
                customer_type: None,
                errors: vec![cterr_a(Some("attributeIds".into()), e.to_string())],
            }),
        }
    }

    async fn customer_type_unassign_attributes(
        &self, ctx: &Context<'_>,
        #[graphql(name = "attributeIds")] attribute_ids: Vec<ID>,
        #[graphql(name = "customerTypeId")] customer_type_id: ID,
    ) -> Result<gen::CustomerTypeUnassignAttributes> {
        require_perm(ctx, "manage_customer_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::CustomerTypeUnassignAttributes { customer_type: None, errors: vec![cterr_un(None, m)] };
        if attribute_ids.len() > 100 {
            return Ok(gen::CustomerTypeUnassignAttributes {
                customer_type: None,
                errors: vec![gen::CustomerTypeUnassignAttributesError {
                    field: Some("attributeIds".into()),
                    code: Some("INVALID".into()),
                    message: Some("Cannot unassign more than 100 attributes in a single mutation.".into()),
                }],
            });
        }
        let Some(ct) = saleor_rustify_db::catalog::parse_gid(&customer_type_id.0) else {
            return Ok(err("bad customer type id".into()));
        };
        let aids: Vec<i32> = attribute_ids.iter().filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect();
        match saleor_rustify_db::customer_types::unassign_attributes(db, ct, &aids).await {
            Ok(_) => Ok(gen::CustomerTypeUnassignAttributes {
                customer_type: assemble_customer_type(db, ct).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn customer_type_reorder_attributes(
        &self, ctx: &Context<'_>,
        #[graphql(name = "customerTypeId")] customer_type_id: ID,
        moves: Vec<gen::ReorderInput>,
    ) -> Result<gen::CustomerTypeReorderAttributes> {
        use base64::Engine as _;
        require_perm(ctx, "manage_customer_types_and_attributes").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let parse_typed_int = |raw: &str, expected: &str| -> std::result::Result<i32, String> {
            let decoded = base64::engine::general_purpose::STANDARD
                .decode(raw.as_bytes())
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .ok_or_else(|| format!("Invalid ID: {raw}. Expected: {expected}."))?;
            let Some((kind, pk)) = decoded.split_once(':') else {
                return Err(format!("Invalid ID: {raw}. Expected: {expected}."));
            };
            if kind != expected {
                return Err(format!("Invalid ID: {raw}. Expected: {expected}."));
            }
            pk.parse::<i32>()
                .map_err(|_| format!("Invalid ID: {raw}. Expected: {expected}."))
        };
        let ct = match parse_typed_int(&customer_type_id.0, "CustomerType") {
            Ok(id) => id,
            Err(m) => {
                return Ok(gen::CustomerTypeReorderAttributes {
                    customer_type: None,
                    errors: vec![gen::CustomerTypeReorderAttributesError {
                        field: Some("customerTypeId".into()),
                        code: Some("GRAPHQL_ERROR".into()),
                        message: Some(m),
                        attributes: vec![],
                    }],
                });
            }
        };
        let mut mv: Vec<(i32, i32)> = Vec::with_capacity(moves.len());
        for m in &moves {
            match parse_typed_int(&m.id.0, "Attribute") {
                Ok(id) => mv.push((id, m.sort_order.unwrap_or(0))),
                Err(msg) => {
                    return Ok(gen::CustomerTypeReorderAttributes {
                        customer_type: None,
                        errors: vec![gen::CustomerTypeReorderAttributesError {
                            field: Some("moves".into()),
                            code: Some("NOT_FOUND".into()),
                            message: Some(msg),
                            attributes: vec![],
                        }],
                    });
                }
            }
        }
        match saleor_rustify_db::customer_types::reorder_attributes(db, ct, &mv).await {
            Ok(()) => Ok(gen::CustomerTypeReorderAttributes {
                customer_type: assemble_customer_type(db, ct).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => {
                let msg = e.to_string();
                let lower = msg.to_lowercase();
                let (field, code, out_msg) = if lower.contains("customer type not found") {
                    (
                        Some("customerTypeId".into()),
                        "NOT_FOUND",
                        format!("Couldn't resolve to a customer type: {}", customer_type_id.0),
                    )
                } else if lower.contains("not assigned to this customer type") {
                    (
                        Some("moves".into()),
                        "NOT_FOUND",
                        "Couldn't resolve to an attribute.".into(),
                    )
                } else {
                    (None, crate::common::infer_error_code(&msg), msg)
                };
                Ok(gen::CustomerTypeReorderAttributes {
                    customer_type: None,
                    errors: vec![gen::CustomerTypeReorderAttributesError {
                        field,
                        code: Some(code.to_string()),
                        message: Some(out_msg),
                        attributes: vec![],
                    }],
                })
            }
        }
    }

    async fn customer_bulk_update(
        &self,
        ctx: &Context<'_>,
        customers: Vec<gen::CustomerBulkUpdateInput>,
        #[graphql(name = "errorPolicy")] error_policy: Option<gen::ErrorPolicyEnum>,
    ) -> Result<GqlCustomerBulkUpdate> {
        let req = require_perm(ctx, "manage_users").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let mut results: Vec<GqlCustomerBulkResult> = Vec::with_capacity(customers.len());
        let mut errors: Vec<GqlCustomerBulkUpdateError> = Vec::new();
        let mut count = 0;
        let reject_all = matches!(error_policy, Some(gen::ErrorPolicyEnum::REJECTEVERYTHING));
        for (idx, item) in customers.iter().enumerate() {
            let mut row_errs: Vec<GqlCustomerBulkUpdateError> = Vec::new();
            let mk_err = |code: &str, field: Option<&str>, msg: String| GqlCustomerBulkUpdateError {
                path: field.map(str::to_string),
                field: field.map(str::to_string),
                message: Some(msg),
                code: Some(code.to_string()),
                attributes: vec![],
            };
            if item.id.is_some() && item.external_reference.is_some() {
                row_errs.push(mk_err(
                    "INVALID",
                    Some("id"),
                    "Argument 'id' cannot be combined with 'externalReference'.".into(),
                ));
            }
            let uid = if row_errs.is_empty() {
                match resolve_user_id(db, item.id.clone(), item.external_reference.clone()).await? {
                    Some(u) => Some(u),
                    None => {
                        let (field, msg) = if let Some(ref ext) = item.external_reference {
                            ("externalReference", format!("Couldn't resolve to a node: {ext}"))
                        } else if let Some(ref gid) = item.id {
                            ("id", format!("Couldn't resolve to a node: {}", gid.0))
                        } else {
                            ("id", "At least one of arguments is required: 'id', 'externalReference'.".into())
                        };
                        row_errs.push(mk_err("NOT_FOUND", Some(field), msg));
                        None
                    }
                }
            } else {
                None
            };
            if let Some(uid) = uid {
                let input = &item.input;
                let patch = saleor_rustify_db::account_writes::UserPatch {
                    email: input.email.clone(),
                    first_name: input.first_name.clone(),
                    last_name: input.last_name.clone(),
                    is_active: input.is_active,
                    note: input.note.clone(),
                    language_code: input.language_code.as_ref().map(|l| crate::gen::language_code_value(l).to_string()),
                    group_ids: None,
                    permissions: None,
                    metadata: input.metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
                    private_metadata: input.private_metadata.as_ref().map(|v| crate::common::merge_metadata(&serde_json::Value::Null, v)),
                    external_reference: input.external_reference.clone(),
                    customer_type_id: input.customer_type.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)),
                    is_confirmed: input.is_confirmed,
                };
                match saleor_rustify_db::account_writes::update_user(db, req, uid, false, &patch).await {
                    Ok(()) => {
                        if let Err(e) = apply_default_addresses(
                            db,
                            uid,
                            input.default_shipping_address.as_ref(),
                            input.default_billing_address.as_ref(),
                        ).await {
                            row_errs.push(mk_err("INVALID", None, e));
                        } else {
                            count += 1;
                            let customer = assemble_user(db, uid, &uid.to_string()).await.ok();
                            results.push(GqlCustomerBulkResult { customer, errors: vec![] });
                            continue;
                        }
                    }
                    Err(e) => {
                        let raw = e.to_string();
                        let msg = raw
                            .strip_prefix("app error: account: ")
                            .or_else(|| raw.strip_prefix("app error: "))
                            .unwrap_or(&raw)
                            .to_string();
                        let lower = msg.to_lowercase();
                        let (code, field) = if lower.contains("external reference") {
                            ("UNIQUE", Some("externalReference"))
                        } else if lower.contains("already exists") {
                            ("UNIQUE", Some("email"))
                        } else {
                            ("INVALID", None)
                        };
                        row_errs.push(mk_err(code, field, msg));
                    }
                }
            }
            for e in &row_errs {
                errors.push(GqlCustomerBulkUpdateError {
                    path: e.path.clone().or_else(|| Some(format!("customers.{idx}"))),
                    field: e.field.clone().or_else(|| Some(format!("customers.{idx}"))),
                    message: e.message.clone(),
                    code: e.code.clone(),
                    attributes: vec![],
                });
            }
            results.push(GqlCustomerBulkResult { customer: None, errors: row_errs });
        }
        if reject_all && !errors.is_empty() {
            count = 0;
        }
        Ok(GqlCustomerBulkUpdate { count, results, errors })
    }

    // ------------------------------------------------------------------
    // Staff notification recipients (MANAGE_SETTINGS)
    // ------------------------------------------------------------------

    async fn staff_notification_recipient_create(&self, ctx: &Context<'_>, input: gen::StaffNotificationRecipientInput) -> Result<gen::StaffNotificationRecipientCreate> {
        require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::StaffNotificationRecipientCreate { staff_notification_recipient: None, errors: vec![shop_err(m)] };
        let uid = input.user.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0));
        match saleor_rustify_db::account_writes::create_notification_recipient(db, uid, input.email.clone(), input.active.unwrap_or(true)).await {
            Ok(rid) => Ok(gen::StaffNotificationRecipientCreate {
                staff_notification_recipient: assemble_recipient(db, rid).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    async fn staff_notification_recipient_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::StaffNotificationRecipientDelete> {
        require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(rid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::StaffNotificationRecipientDelete { errors: vec![shop_err("bad id".into())] });
        };
        match saleor_rustify_db::account_writes::delete_notification_recipient(db, rid).await {
            Ok(()) => Ok(gen::StaffNotificationRecipientDelete { errors: vec![] }),
            Err(e) => Ok(gen::StaffNotificationRecipientDelete { errors: vec![shop_err(e.to_string())] }),
        }
    }

    /// Update a staff notification recipient (Django
    /// `staffNotificationRecipientUpdate`).
    async fn staff_notification_recipient_update(
        &self, ctx: &Context<'_>, id: ID, input: gen::StaffNotificationRecipientInput,
    ) -> Result<GqlStaffNotificationRecipientUpdate> {
        require_perm(ctx, "manage_settings").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlStaffNotificationRecipientUpdate {
            staff_notification_recipient: None,
            errors: vec![shop_err(m)],
        };
        let Some(rid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err("bad id".into()));
        };
        let uid = input.user.as_ref().map(|i| saleor_rustify_db::catalog::parse_gid(&i.0));
        let email = input.email.as_ref().map(|e| {
            let t = e.trim();
            if t.is_empty() { None } else { Some(t.to_string()) }
        });
        if uid.is_none() && matches!(email, Some(None)) {
            return Ok(GqlStaffNotificationRecipientUpdate {
                staff_notification_recipient: None,
                errors: vec![gen::ShopError {
                    field: Some("staffNotification".into()),
                    code: Some("INVALID".into()),
                    message: Some("User and email cannot be set empty".into()),
                }],
            });
        }
        match saleor_rustify_db::account_writes::update_notification_recipient(
            db, rid, uid, email, input.active,
        ).await {
            Ok(()) => Ok(GqlStaffNotificationRecipientUpdate {
                staff_notification_recipient: assemble_recipient(db, rid).await.map_err(Error::new)?,
                errors: vec![],
            }),
            Err(e) => {
                let msg = e.to_string();
                if msg.contains("User and email cannot be set empty") {
                    return Ok(GqlStaffNotificationRecipientUpdate {
                        staff_notification_recipient: None,
                        errors: vec![gen::ShopError {
                            field: Some("staffNotification".into()),
                            code: Some("INVALID".into()),
                            message: Some("User and email cannot be set empty".into()),
                        }],
                    });
                }
                Ok(err(msg))
            }
        }
    }
}

fn err_update(code: &str, message: &str) -> GqlAccountUpdate {
    GqlAccountUpdate {
        user: None,
        errors: vec![GqlAccountError { address_type: None, attributes: None, field: None, message: message.into(), code: code.into() }],
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "StaffNotificationRecipientUpdate")]
pub struct GqlStaffNotificationRecipientUpdate {
    #[graphql(name = "staffNotificationRecipient")]
    pub staff_notification_recipient: Option<gen::StaffNotificationRecipient>,
    pub errors: Vec<gen::ShopError>,
}

/// Slim customer-list row (identity fields only; see `customers`).
/// Full gen::User constructor — permissions empty (list fragment doesn't
/// read them), orders resolve per-row via the real `User.orders` method.
fn slim_list_user(
    uid: i32,
    email: String,
    first_name: String,
    last_name: String,
    is_staff: bool,
    is_active: bool,
    date_joined: chrono::DateTime<chrono::Utc>,
) -> gen::User {
    gen::User {
        id: Some(ID(crate::common::gid("User", uid))),
        private_metadata: vec![],
        metadata: vec![],
        email: Some(email),
        first_name: Some(first_name),
        last_name: Some(last_name),
        is_staff: Some(is_staff),
        is_active: Some(is_active),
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
        date_joined: Some(date_joined.into()),
    }
}

async fn collect_permissions(db: &sea_orm::DatabaseConnection, user_id: i32) -> Result<Vec<String>, sea_orm::DbErr> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    use saleor_rustify_db::entities::{account_user_user_permissions, permission_permission, account_user_groups, account_group_permissions};
    let mut codes: Vec<String> = vec![];
    // Direct permissions
    let direct_pids: Vec<i32> = account_user_user_permissions::Entity::find()
        .select_only().column(account_user_user_permissions::Column::PermissionId)
        .filter(account_user_user_permissions::Column::UserId.eq(user_id))
        .into_tuple::<i32>().all(db).await?;
    for pid in direct_pids {
        if let Some(p) = permission_permission::Entity::find_by_id(pid).one(db).await? {
            codes.push(p.codename);
        }
    }
    // Group permissions
    let groups: Vec<i32> = account_user_groups::Entity::find()
        .select_only().column(account_user_groups::Column::GroupId)
        .filter(account_user_groups::Column::UserId.eq(user_id))
        .into_tuple::<i32>().all(db).await?;
    if !groups.is_empty() {
        let pids: Vec<i32> = account_group_permissions::Entity::find()
            .select_only().column(account_group_permissions::Column::PermissionId)
            .filter(account_group_permissions::Column::GroupId.is_in(groups))
            .into_tuple::<i32>().all(db).await?;
        for pid in pids {
            if let Some(p) = permission_permission::Entity::find_by_id(pid).one(db).await? {
                codes.push(p.codename);
            }
        }
    }
    if codes.is_empty() {
        // Fallback for populatedb admin (superuser bypass in server::access).
        // Return ALL permissions so Dashboard menu renders (was 5, now all).
        let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(user_id).one(db).await?.unwrap();
        if user.is_superuser {
            let all: Vec<(i32, String)> = saleor_rustify_db::entities::permission_permission::Entity::find()
                .select_only().column(saleor_rustify_db::entities::permission_permission::Column::Id)
                .column(saleor_rustify_db::entities::permission_permission::Column::Codename)
                .into_tuple::<(i32, String)>().all(db).await?.into_iter().collect();
            codes = all.into_iter().map(|(_, c)| c).collect();
            if codes.is_empty() {
                codes = vec!["manage_orders".into(), "manage_products".into(), "manage_channels".into(), "manage_staff".into(), "manage_apps".into(), "manage_discounts".into(), "manage_gift_card".into(), "manage_menus".into(), "manage_pages".into(), "manage_shipping".into(), "manage_taxes".into()];
            }
        }
    }
    codes.sort(); codes.dedup();
    // Saleor returns PermissionEnum names (MANAGE_PRODUCTS), not raw codenames.
    Ok(codes.into_iter().map(|c| crate::common::permission_enum_code(&c)).collect())
}
