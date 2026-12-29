//! Apps GraphQL: `apps { ...InstalledApp }` + `appExtensions { ... }` —
//! boot-time Dashboard queries (InstalledApps, ExtensionList, AppAlerts).
//! Reads the real `app_app` / `app_appextension` rows Django manages;
//! alert sub-selections (`problems`, `webhooks.eventDeliveries`) resolve
//! empty (same "no alerts" state as a healthy Saleor).

use async_graphql::*;
use chrono::{DateTime, Utc};

use crate::common::{decode_cursor, encode_cursor, PageInfo};
use crate::context::GqlContext;
use crate::gen;

/// Check caller holds every permission in `perms`.
/// Returns `Ok(Ok(()))` if authorized, `Ok(Err(msg))` if out-of-scope,
/// or `Err(e)` for real DB/auth failures so callers never mask DB errors.
async fn ensure_caller_holds_perms_checked(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    uid: i32,
    perms: &[String],
) -> Result<std::result::Result<(), String>> {
    // `require_perm` returns 0 for app bearers. Check requested permissions
    // against the app's own grants instead of looking up a non-existent user 0.
    if uid == 0 {
        let token = crate::account::bearer_token(ctx)?;
        let app = saleor_rustify_db::apps::verify_app_token(db, &token)
            .await
            .map_err(|e| Error::new(e.to_string()))?
            .ok_or_else(|| crate::common::permission_denied(&[]))?;
        let grants = saleor_rustify_db::apps::app_permissions(db, app.app_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        for perm in perms {
            if !grants.iter().any(|g| g == perm) {
                return Ok(Err(format!("you cannot grant out-of-scope permission: {perm}")));
            }
        }
        return Ok(Ok(()));
    }
    use sea_orm::EntityTrait;
    let user = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .ok_or_else(|| Error::new("user not found"))?;
    if user.is_superuser {
        return Ok(Ok(()));
    }
    for perm in perms {
        if !saleor_rustify_db::auth::has_permission(db, uid, perm)
            .await
            .map_err(|e| Error::new(e.to_string()))?
        {
            return Ok(Err(format!("you cannot grant out-of-scope permission: {perm}")));
        }
    }
    Ok(Ok(()))
}

async fn ensure_caller_holds_perms(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    uid: i32,
    perms: &[String],
) -> std::result::Result<(), String> {
    match ensure_caller_holds_perms_checked(ctx, db, uid, perms).await {
        Ok(r) => r,
        Err(e) => Err(e.message),
    }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "EventDeliveryAttemptCountableConnection")]
pub struct GqlEventDeliveryAttemptConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlEventDeliveryAttemptEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: PageInfo,
}

#[derive(Clone, Default)]
pub struct GqlAppBrandLogo;

#[Object(name = "AppBrandLogo")]
impl GqlAppBrandLogo {
    /// Saleor `AppBrandLogo.default(size, format): String!` — logo URL.
    /// No brand assets in this backend → empty string (Dashboard hides it).
    async fn default(
        &self,
        size: Option<i32>,
        format: Option<IconThumbnailFormatEnum>,
    ) -> String {
        let _ = (size, format);
        String::new()
    }
}

/// Saleor `IconThumbnailFormatEnum` — Dashboard passes `format: WEBP`.
#[derive(Enum, Clone, Copy, PartialEq, Eq, Debug, Default)]
pub enum IconThumbnailFormatEnum {
    #[graphql(name = "ORIGINAL")]
    #[default]
    Original,
    #[graphql(name = "AVIF")]
    Avif,
    #[graphql(name = "WEBP")]
    Webp,
}

/// Saleor `AppTypeEnum` (`apps(filter: {type: THIRDPARTY})`).
/// Kept here (not generated) because `gen::AppFilterInput.type` references
/// this exact GraphQL name.
#[derive(Enum, Clone, Copy, PartialEq, Eq, Debug)]
pub enum AppTypeEnum {
    #[graphql(name = "LOCAL")]
    Local,
    #[graphql(name = "THIRDPARTY")]
    Thirdparty,
}

#[derive(SimpleObject, Clone, Default)]
#[graphql(name = "AppBrand")]
pub struct GqlAppBrand {
    pub logo: Option<GqlAppBrandLogo>,
}

#[derive(SimpleObject, Clone)]
pub struct GqlEventDeliveryAttemptEdge {
    pub node: gen::EventDeliveryAttempt,
    pub cursor: String,
}

#[derive(SimpleObject, Clone)]
pub struct GqlEventDeliveryEdge {
    pub node: gen::EventDelivery,
    pub cursor: String,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "EventDeliveryCountableConnection")]
pub struct GqlEventDeliveryConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlEventDeliveryEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: PageInfo,
}

#[derive(SimpleObject, Clone)]
pub struct GqlAppEdge {
    pub node: gen::App,
    pub cursor: String,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AppCountableConnection")]
pub struct GqlAppConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlAppEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: PageInfo,
}

/// Saleor `AppManifestRequiredSaleorVersion` (Dashboard 3.23.47).
#[derive(SimpleObject, Clone)]
#[graphql(name = "AppManifestRequiredSaleorVersion")]
pub struct GqlAppManifestRequiredSaleorVersion {
    pub constraint: String,
    pub satisfied: bool,
}

/// Saleor `CircuitBreakerStateEnum` (Dashboard 3.23.47).
#[derive(async_graphql::Enum, Copy, Clone, Eq, PartialEq)]
#[graphql(name = "CircuitBreakerStateEnum")]
pub enum GqlCircuitBreakerStateEnum {
    #[graphql(name = "CLOSED")]
    Closed,
    #[graphql(name = "HALF_OPEN")]
    HalfOpen,
    #[graphql(name = "OPEN")]
    Open,
}

/// Saleor `AppSelfUpdateErrorCode` (Saleor 3.23).
#[derive(async_graphql::Enum, Copy, Clone, Eq, PartialEq)]
#[graphql(name = "AppSelfUpdateErrorCode")]
pub enum GqlAppSelfUpdateErrorCode {
    #[graphql(name = "GRAPHQL_ERROR")]
    GraphqlError,
    #[graphql(name = "INVALID")]
    Invalid,
    #[graphql(name = "REQUIRED")]
    Required,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AppSelfUpdateError")]
pub struct GqlAppSelfUpdateError {
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: GqlAppSelfUpdateErrorCode,
}

#[derive(async_graphql::InputObject, Clone)]
#[graphql(name = "AppSelfUpdateInput")]
pub struct GqlAppSelfUpdateInput {
    #[graphql(name = "deprecationReason")]
    pub deprecation_reason: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AppSelfUpdate")]
pub struct GqlAppSelfUpdate {
    pub app: Option<gen::App>,
    pub errors: Vec<GqlAppSelfUpdateError>,
}

/// Saleor `AppExtension` — Dashboard `ExtensionList` fragment shape.
#[derive(SimpleObject, Clone)]
#[graphql(name = "AppExtension")]
pub struct GqlAppExtension {
    pub id: ID,
    pub label: String,
    pub identifier: Option<String>,
    pub url: String,
    #[graphql(name = "mountName")]
    pub mount_name: String,
    #[graphql(name = "targetName")]
    pub target_name: String,
    pub settings: serde_json::Value,
    #[graphql(name = "accessToken")]
    pub access_token: Option<String>,
    pub permissions: Vec<crate::commerce::GqlPermission>,
    pub app: gen::App,
}

#[derive(SimpleObject, Clone)]
pub struct GqlAppExtensionEdge {
    pub node: GqlAppExtension,
    pub cursor: String,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AppExtensionCountableConnection")]
pub struct GqlAppExtensionConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlAppExtensionEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: PageInfo,
}

#[derive(SimpleObject, Clone)]
pub struct GqlWebhookEvent {
    pub name: String,
    #[graphql(name = "eventType")]
    pub event_type: gen::WebhookEventTypeEnum,
}

#[derive(SimpleObject, Clone)]
pub struct GqlExportFileEdge { pub node: Option<gen::ExportFile> }

#[derive(SimpleObject, Clone)]
pub struct GqlExportFileConnection {
    #[graphql(name = "totalCount")]
    pub total_count: Option<i32>,
    pub edges: Vec<GqlExportFileEdge>,
    #[graphql(name = "pageInfo")]
    pub page_info: PageInfo,
}

#[derive(Default)]
pub struct AppsQuery;

#[Object]
impl AppsQuery {
    /// One app by id (Django `app`): requires `manage_apps` or self-app token.
    async fn app(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::App>> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let aid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let is_self_app = crate::account::app_caller(ctx, db)
            .await
            .is_ok_and(|a| a == aid);
        if !is_self_app {
            crate::account::require_perm(ctx, "manage_apps").await?;
        }
        use sea_orm::EntityTrait;
        let exists = saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if exists.is_none_or(|a| a.removed_at.is_some()) {
            return Ok(None);
        }
        mini_app(db, aid).await
    }

    /// Installation jobs (Django `appsInstallations`: requires `manage_apps`).
    async fn apps_installations(&self, ctx: &Context<'_>) -> Result<Vec<gen::AppInstallation>> {
        crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{EntityTrait, QueryOrder};
        let rows = saleor_rustify_db::entities::app_appinstallation::Entity::find()
            .order_by_desc(saleor_rustify_db::entities::app_appinstallation::Column::Id)
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        Ok(rows.iter().map(installation_view).collect())
    }

    /// Dashboard `InstalledApps*` / `AppHasProblems` / `AppFailedPendingWebhooks`.
    /// Requires `manage_apps`; excludes soft-deleted and uninstalled apps.
    async fn apps(
        &self,
        ctx: &Context<'_>,
        before: Option<String>,
        after: Option<String>,
        first: Option<i32>,
        last: Option<i32>,
        filter: Option<gen::AppFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::AppSortingInput>,
    ) -> Result<GqlAppConnection> {
        crate::account::require_perm(ctx, "manage_apps").await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let rows = load_apps(db, filter.as_ref(), sort_by.as_ref())
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len() as i32;
        let off = after.and_then(|c| decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(1, 100) as usize;
        let edges = rows
            .into_iter()
            .skip(off)
            .take(lim)
            .enumerate()
            .map(|(i, a)| GqlAppEdge { node: a, cursor: encode_cursor(off + i) })
            .collect();
        Ok(GqlAppConnection {
            total_count: Some(total),
            edges,
            page_info: PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None },
        })
    }

    /// Dashboard `ExtensionList` (`appExtensions(filter, first)`).
    async fn app_extensions(
        &self,
        ctx: &Context<'_>,
        filter: Option<gen::AppExtensionFilterInput>,
        first: Option<i32>,
        before: Option<String>,
        after: Option<String>,
        last: Option<i32>,
    ) -> Result<GqlAppExtensionConnection> {
        let _ = (before, last);
        crate::account::require_staff_or_app(ctx).await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let mut rows = load_extensions(db).await.map_err(|e| Error::new(e.to_string()))?;
        if let Some(f) = filter.as_ref() {
            if let Some(mounts) = f.mount_name.as_ref().filter(|v| !v.is_empty()) {
                let want: std::collections::HashSet<String> =
                    mounts.iter().map(|m| m.to_lowercase()).collect();
                rows.retain(|e| want.contains(&e.mount_name.to_lowercase()));
            }
            if let Some(target) = f.target_name.as_ref().filter(|s| !s.trim().is_empty()) {
                let want = target.trim().to_lowercase();
                rows.retain(|e| e.target_name.to_lowercase() == want);
            }
        }
        let total = rows.len() as i32;
        let off = after.and_then(|c| decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(100).clamp(1, 100) as usize;
        let edges = rows
            .into_iter()
            .skip(off)
            .take(lim)
            .enumerate()
            .map(|(i, e)| GqlAppExtensionEdge { node: e, cursor: encode_cursor(off + i) })
            .collect();
        Ok(GqlAppExtensionConnection {
            total_count: Some(total),
            edges,
            page_info: PageInfo { has_next_page: false, has_previous_page: false, start_cursor: None, end_cursor: None },
        })
    }

    async fn app_extension(&self, ctx: &Context<'_>, id: ID) -> Result<Option<GqlAppExtension>> {
        crate::account::require_staff_or_app(ctx).await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let eid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let rows = load_extensions(db).await.map_err(|e| Error::new(e.to_string()))?;
        Ok(rows.into_iter().find(|e| {
            saleor_rustify_db::catalog::parse_gid(&e.id.0).unwrap_or(-2) == eid
        }))
    }

    /// Events this backend emits that have Saleor enum equivalents (outbox
    /// fan-out). `checkout_completed` / `fulfillment_returned` are internal
    /// outbox names with no Saleor counterpart yet — documented, not faked.
    async fn webhook_events(&self) -> Result<Vec<GqlWebhookEvent>> {
        use gen::WebhookEventTypeEnum as E;
        Ok(vec![
            GqlWebhookEvent { name: "order_created".into(), event_type: E::ORDERCREATED },
            GqlWebhookEvent { name: "order_updated".into(), event_type: E::ORDERUPDATED },
            GqlWebhookEvent { name: "order_cancelled".into(), event_type: E::ORDERCANCELLED },
        ])
    }

    async fn webhook_sample_payload(
        &self, #[graphql(name = "eventType")] event_type: gen::WebhookEventTypeEnum,
    ) -> Result<Option<serde_json::Value>> {
        let name = format!("{event_type:?}");
        let sample = match name.as_str() {
            "ORDERCREATED" => serde_json::json!({"id": "T3JkZXI6MQ==", "number": "1", "status": "unfulfilled", "checkout_token": "00000000-0000-0000-0000-000000000000"}),
            "ORDERUPDATED" => serde_json::json!({"id": "T3JkZXI6MQ==", "number": "1", "status": "partially_fulfilled"}),
            "ORDERCANCELLED" => serde_json::json!({"id": "T3JkZXI6MQ==", "number": "1", "status": "canceled"}),
            "CHECKOUTCOMPLETED" => serde_json::json!({"id": "T3JkZXI6MQ==", "number": "1", "status": "unfulfilled", "checkout_token": "00000000-0000-0000-0000-000000000000"}),
            "FULFILLMENTRETURNED" => serde_json::json!({"order_id": "T3JkZXI6MQ==", "lines": []}),
            _ => serde_json::json!({"event": name}),
        };
        Ok(Some(sample))
    }

    /// Export files (real job rows; Django `exportFiles`).
    async fn export_files(
        &self, ctx: &Context<'_>,
        first: Option<i32>, after: Option<String>, before: Option<String>, last: Option<i32>,
        filter: Option<gen::ExportFileFilterInput>,
        #[graphql(name = "sortBy")] sort_by: Option<gen::ExportFileSortingInput>,
    ) -> Result<GqlExportFileConnection> {
        crate::account::require_any_perm(ctx, &["manage_products", "manage_gift_card", "manage_discounts", "manage_orders"]).await?;
        let _ = (before, last);
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
        let mut q = saleor_rustify_db::entities::csv_exportfile::Entity::find();
        if let Some(f) = filter.as_ref() {
            if let Some(st) = f.status {
                let s = format!("{st:?}").to_lowercase();
                q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::Status.eq(s));
            }
            if let Some(ca) = f.created_at.as_ref() {
                if let Some(gte) = ca.gte {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::CreatedAt.gte(gte.fixed_offset()));
                }
                if let Some(lte) = ca.lte {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::CreatedAt.lte(lte.fixed_offset()));
                }
            }
            if let Some(ua) = f.updated_at.as_ref() {
                if let Some(gte) = ua.gte {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::UpdatedAt.gte(gte.fixed_offset()));
                }
                if let Some(lte) = ua.lte {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::UpdatedAt.lte(lte.fixed_offset()));
                }
            }
            if let Some(u) = f.user.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                use sea_orm::{ConnectionTrait, Statement};
                let pat = format!("%{u}%");
                let rows = db.query_all(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT id FROM account_user WHERE first_name ILIKE $1 OR last_name ILIKE $1 OR email ILIKE $1",
                    [pat.into()],
                )).await.map_err(|e| Error::new(e.to_string()))?;
                let uids: Vec<i32> = rows.into_iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
                if uids.is_empty() {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::UserId.eq(-1));
                } else {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::UserId.is_in(uids));
                }
            }
            if let Some(a) = f.app.as_ref().map(|s| s.trim()).filter(|s| !s.is_empty()) {
                use sea_orm::{ConnectionTrait, Statement};
                let pat = format!("%{a}%");
                let rows = db.query_all(Statement::from_sql_and_values(
                    sea_orm::DatabaseBackend::Postgres,
                    "SELECT id FROM app_app WHERE name ILIKE $1",
                    [pat.into()],
                )).await.map_err(|e| Error::new(e.to_string()))?;
                let aids: Vec<i32> = rows.into_iter().filter_map(|r| r.try_get::<i32>("", "id").ok()).collect();
                if aids.is_empty() {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::AppId.eq(-1));
                } else {
                    q = q.filter(saleor_rustify_db::entities::csv_exportfile::Column::AppId.is_in(aids));
                }
            }
        }
        let desc = matches!(sort_by.as_ref().map(|s| s.direction), Some(gen::OrderDirection::DESC));
        q = match sort_by.as_ref().map(|s| s.field) {
            Some(gen::ExportFileSortField::STATUS) if desc => {
                q.order_by_desc(saleor_rustify_db::entities::csv_exportfile::Column::Status)
                    .order_by_desc(saleor_rustify_db::entities::csv_exportfile::Column::Id)
            }
            Some(gen::ExportFileSortField::STATUS) => {
                q.order_by_asc(saleor_rustify_db::entities::csv_exportfile::Column::Status)
                    .order_by_asc(saleor_rustify_db::entities::csv_exportfile::Column::Id)
            }
            Some(gen::ExportFileSortField::CREATEDAT) if desc => {
                q.order_by_desc(saleor_rustify_db::entities::csv_exportfile::Column::CreatedAt)
                    .order_by_desc(saleor_rustify_db::entities::csv_exportfile::Column::Id)
            }
            Some(gen::ExportFileSortField::CREATEDAT) => {
                q.order_by_asc(saleor_rustify_db::entities::csv_exportfile::Column::CreatedAt)
                    .order_by_asc(saleor_rustify_db::entities::csv_exportfile::Column::Id)
            }
            Some(gen::ExportFileSortField::UPDATEDAT | gen::ExportFileSortField::LASTMODIFIEDAT) if desc => {
                q.order_by_desc(saleor_rustify_db::entities::csv_exportfile::Column::UpdatedAt)
                    .order_by_desc(saleor_rustify_db::entities::csv_exportfile::Column::Id)
            }
            Some(gen::ExportFileSortField::UPDATEDAT | gen::ExportFileSortField::LASTMODIFIEDAT) => {
                q.order_by_asc(saleor_rustify_db::entities::csv_exportfile::Column::UpdatedAt)
                    .order_by_asc(saleor_rustify_db::entities::csv_exportfile::Column::Id)
            }
            None => q.order_by_desc(saleor_rustify_db::entities::csv_exportfile::Column::Id),
        };
        let rows = q
            .all(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let total = rows.len() as i32;
        let off = after.and_then(|c| decode_cursor(&c)).unwrap_or(0);
        let lim = first.unwrap_or(20).clamp(1, 100) as usize;
        let slice: Vec<_> = rows.into_iter().skip(off).take(lim).collect();
        let has_next_page = off + slice.len() < total as usize;
        let mut edges = vec![];
        for r in slice {
            let user = match r.user_id {
                Some(uid) => crate::account::assemble_user(db, uid, &uid.to_string()).await.ok(),
                None => None,
            };
            let app = match r.app_id {
                Some(aid) => mini_app(db, aid).await.ok().flatten(),
                None => None,
            };
            let events = load_export_events(ctx, db, r.id).await;
            let node = gen::ExportFile {
                id: Some(ID(crate::common::gid("ExportFile", r.id))),
                status: Some(r.status.to_uppercase()),
                url: r.content_file.filter(|p| !p.is_empty()).map(|p| crate::common::media_url(&p)),
                created_at: Some(r.created_at.into()),
                updated_at: Some(r.updated_at.into()),
                user,
                app,
                events,
            };
            edges.push(GqlExportFileEdge { node: Some(node) });
        }
        Ok(GqlExportFileConnection {
            total_count: Some(total),
            edges,
            page_info: PageInfo { has_next_page, has_previous_page: off > 0, start_cursor: None, end_cursor: None },
        })
    }

    /// One export file (Django `exportFile`).
    async fn export_file(&self, ctx: &Context<'_>, id: ID) -> Result<Option<gen::ExportFile>> {
        crate::account::require_any_perm(ctx, &["manage_products", "manage_gift_card", "manage_discounts", "manage_orders"]).await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        use base64::Engine as _;
        let invalid_err = || {
            let mut se = Error::new(format!("Invalid ID: {}. Expected: ExportFile.", id.0))
                .into_server_error(ctx.item.pos);
            se.path.push(async_graphql::PathSegment::Field("exportFile".to_string()));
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
        let Some((kind, pk)) = decoded.split_once(':') else {
            ctx.add_error(invalid_err());
            return Ok(None);
        };
        if kind != "ExportFile" {
            return Ok(None);
        }
        let Ok(jid) = pk.parse::<i32>() else {
            ctx.add_error(invalid_err());
            return Ok(None);
        };
        export_file_view(ctx, db, jid).await
    }
}

struct AppRow {
    id: i32,
    name: String,
    identifier: String,
    is_active: bool,
    app_type: String,
    app_url: Option<String>,
    manifest_url: Option<String>,
    homepage_url: Option<String>,
    support_url: Option<String>,
    version: Option<String>,
    about_app: Option<String>,
    data_privacy_url: Option<String>,
    created_at: DateTime<Utc>,
    deprecation_reason: Option<String>,
}

fn to_gql(
    a: &AppRow,
    metadata: Vec<crate::common::MetadataItem>,
    private_metadata: Vec<crate::common::MetadataItem>,
    permissions: Vec<crate::commerce::GqlPermission>,
    tokens: Vec<gen::AppToken>,
    webhooks: Vec<gen::Webhook>,
) -> gen::App {
    gen::App {
        id: Some(ID(crate::common::gid("App", a.id))),
        private_metadata,
        metadata,
        identifier: Some(a.identifier.clone()),
        permissions,
        created: Some(a.created_at),
        is_active: Some(a.is_active),
        name: Some(a.name.clone()),
        r#type: Some(a.app_type.clone()),
        tokens,
        webhooks,
        about_app: a.about_app.clone(),
        data_privacy_url: a.data_privacy_url.clone(),
        homepage_url: a.homepage_url.clone(),
        support_url: a.support_url.clone(),
        app_url: a.app_url.clone(),
        manifest_url: a.manifest_url.clone(),
        version: a.version.clone(),
        access_token: None,
        author: None,
        brand: None,
        deprecation_reason: a.deprecation_reason.clone(),
    }
}

fn to_row(m: &saleor_rustify_db::entities::app_app::Model) -> AppRow {
    AppRow {
        id: m.id,
        name: m.name.clone(),
        identifier: m.identifier.clone(),
        is_active: m.is_active,
        app_type: m.r#type.clone(),
        app_url: m.app_url.clone(),
        manifest_url: m.manifest_url.clone(),
        homepage_url: m.homepage_url.clone(),
        support_url: m.support_url.clone(),
        version: m.version.clone(),
        about_app: m.about_app.clone(),
        data_privacy_url: m.data_privacy_url.clone(),
        created_at: m.created_at.with_timezone(&Utc),
        deprecation_reason: m.deprecation_reason.clone(),
    }
}

/// Full-model select over `app_app` (excludes soft-deleted and uninstalled apps,
/// applies `AppFilterInput` + `AppSortingInput`, loads permissions & metadata).
async fn load_apps(
    db: &sea_orm::DatabaseConnection,
    filter: Option<&gen::AppFilterInput>,
    sort_by: Option<&gen::AppSortingInput>,
) -> Result<Vec<gen::App>, sea_orm::DbErr> {
    use sea_orm::{ColumnTrait, Condition, EntityTrait, QueryFilter, QueryOrder};
    use saleor_rustify_db::entities::app_app;
    let mut cond = Condition::all()
        .add(app_app::Column::RemovedAt.is_null())
        .add(app_app::Column::IsInstalled.eq(true));
    if let Some(f) = filter {
        if let Some(s) = f.search.as_ref().filter(|s| !s.trim().is_empty()) {
            use sea_orm::sea_query::{Expr, Func};
            cond = cond.add(
                Expr::expr(Func::lower(Expr::col(app_app::Column::Name)))
                    .like(format!("%{}%", s.trim().to_lowercase())),
            );
        }
        if let Some(active) = f.is_active {
            cond = cond.add(app_app::Column::IsActive.eq(active));
        }
        if let Some(ty) = f.r#type {
            let db_ty = match ty {
                AppTypeEnum::Local => "local",
                AppTypeEnum::Thirdparty => "thirdparty",
            };
            cond = cond.add(app_app::Column::Type.eq(db_ty));
        }
    }
    let asc = sort_by
        .map(|s| matches!(s.direction, gen::OrderDirection::ASC))
        .unwrap_or(true);
    let mut q = app_app::Entity::find().filter(cond);
    q = match sort_by.map(|s| &s.field) {
        Some(gen::AppSortField::NAME) => {
            if asc {
                q.order_by_asc(app_app::Column::Name).order_by_asc(app_app::Column::Id)
            } else {
                q.order_by_desc(app_app::Column::Name).order_by_desc(app_app::Column::Id)
            }
        }
        Some(gen::AppSortField::CREATIONDATE) => {
            if asc {
                q.order_by_asc(app_app::Column::CreatedAt).order_by_asc(app_app::Column::Id)
            } else {
                q.order_by_desc(app_app::Column::CreatedAt).order_by_desc(app_app::Column::Id)
            }
        }
        None => q.order_by_asc(app_app::Column::Name).order_by_asc(app_app::Column::Id),
    };
    let rows = q.all(db).await?;
    let mut out = Vec::with_capacity(rows.len());
    for m in &rows {
        let perms = saleor_rustify_db::apps::app_permissions(db, m.id)
            .await
            .map_err(|e| sea_orm::DbErr::Custom(e.to_string()))?
            .into_iter()
            .map(|c| {
                let code = c.to_uppercase();
                crate::commerce::GqlPermission { code: code.clone(), name: code }
            })
            .collect();
        let tokens = saleor_rustify_db::entities::app_apptoken::Entity::find()
            .filter(saleor_rustify_db::entities::app_apptoken::Column::AppId.eq(m.id))
            .order_by_asc(saleor_rustify_db::entities::app_apptoken::Column::Id)
            .all(db)
            .await?
            .into_iter()
            .map(|t| gen::AppToken {
                id: Some(ID(crate::common::gid("AppToken", t.id))),
                name: Some(t.name),
                auth_token: Some(t.token_last_4),
            })
            .collect();
        let webhooks = saleor_rustify_db::entities::webhook_webhook::Entity::find()
            .filter(saleor_rustify_db::entities::webhook_webhook::Column::AppId.eq(m.id))
            .order_by_asc(saleor_rustify_db::entities::webhook_webhook::Column::Id)
            .all(db)
            .await?
            .into_iter()
            .map(|w| gen::Webhook {
                id: Some(ID(crate::common::gid("Webhook", w.id))),
                name: w.name,
                sync_events: vec![],
                async_events: vec![],
                app: None,
                target_url: Some(w.target_url),
                is_active: Some(w.is_active),
                secret_key: w.secret_key,
                subscription_query: w.subscription_query,
                custom_headers: w.custom_headers.and_then(|v| v.as_str().map(|s| gen::GenJSONString(s.to_string()))),
                payload_generation: match w.payload_generation.to_uppercase().as_str() {
                    "IMMEDIATE" => Some(gen::WebhookPayloadGenerationEnum::IMMEDIATE),
                    _ => Some(gen::WebhookPayloadGenerationEnum::DEFERRED),
                },
            })
            .collect();
        out.push(to_gql(
            &to_row(m),
            crate::common::json_to_metadata_items(&m.metadata),
            crate::common::json_to_metadata_items(&m.private_metadata),
            perms,
            tokens,
            webhooks,
        ));
    }
    Ok(out)
}

/// Extensions for a single app (used by `App.extensions`).
pub(crate) async fn load_extensions_for_app(
    db: &sea_orm::DatabaseConnection,
    app_id: i32,
) -> Result<Vec<GqlAppExtension>, sea_orm::DbErr> {
    let rows = load_extensions(db).await?;
    Ok(rows
        .into_iter()
        .filter(|e| {
            e.app
                .id
                .as_ref()
                .and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0))
                == Some(app_id)
        })
        .collect())
}

/// Slim select over `app_appextension` + parent app + extension permissions.
async fn load_extensions(
    db: &sea_orm::DatabaseConnection,
) -> Result<Vec<GqlAppExtension>, sea_orm::DbErr> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder, QuerySelect};
    use saleor_rustify_db::entities::{app_app, app_appextension, app_appextension_permissions, permission_permission};
    let exts: Vec<(i32, String, String, i32, String, String, serde_json::Value, Option<String>, Option<String>)> =
        app_appextension::Entity::find()
            .select_only()
            .column(app_appextension::Column::Id)
            .column(app_appextension::Column::Label)
            .column(app_appextension::Column::Url)
            .column(app_appextension::Column::AppId)
            .column(app_appextension::Column::Mount)
            .column(app_appextension::Column::Target)
            .column(app_appextension::Column::Settings)
            .column(app_appextension::Column::Identifier)
            .column(app_appextension::Column::HttpTargetMethod)
            .order_by_asc(app_appextension::Column::Id)
            .into_tuple()
            .all(db)
            .await?;
    // Parent apps in one pass: exclude inactive or soft-deleted apps (upstream parity).
    let app_ids: Vec<i32> = exts.iter().map(|e| e.3).collect();
    let mut app_map: std::collections::HashMap<i32, gen::App> = std::collections::HashMap::new();
    if !app_ids.is_empty() {
        let apps = app_app::Entity::find()
            .filter(app_app::Column::Id.is_in(app_ids))
            .filter(app_app::Column::RemovedAt.is_null())
            .filter(app_app::Column::IsActive.eq(true))
            .all(db)
            .await?;
        for m in &apps {
            let row = to_row(m);
            app_map.insert(
                row.id,
                to_gql(
                    &row,
                    crate::common::json_to_metadata_items(&m.metadata),
                    crate::common::json_to_metadata_items(&m.private_metadata),
                    vec![],
                    vec![],
                    vec![],
                ),
            );
        }
    }
    let mut out = Vec::with_capacity(exts.len());
    for (id, label, url, app_id, mount, target, mut settings, identifier, http_target_method) in exts {
        let Some(app) = app_map.get(&app_id).cloned() else {
            continue;
        };
        if target.eq_ignore_ascii_case("widget")
            && settings.as_object().is_some_and(|o| o.is_empty())
        {
            if let Some(method) = http_target_method.filter(|m| !m.trim().is_empty()) {
                settings = serde_json::json!({ "widgetTarget": { "method": method } });
            }
        }
        let perm_ids: Vec<i32> = app_appextension_permissions::Entity::find()
            .select_only()
            .column(app_appextension_permissions::Column::PermissionId)
            .filter(app_appextension_permissions::Column::AppextensionId.eq(id))
            .into_tuple()
            .all(db)
            .await?;
        let mut permissions = Vec::new();
        for pid in perm_ids {
            if let Some(p) = permission_permission::Entity::find_by_id(pid).one(db).await? {
                permissions.push(crate::commerce::GqlPermission {
                    code: crate::common::permission_enum_code(&p.codename),
                    name: p.name,
                });
            }
        }
        out.push(GqlAppExtension {
            id: ID(crate::common::gid("AppExtension", id)),
            label,
            identifier,
            url,
            mount_name: mount.to_uppercase(),
            target_name: target.to_uppercase(),
            settings,
            access_token: None,
            permissions,
            app,
        });
    }
    Ok(out)
}

/// Channel slug for channel-dependent export filters (Django injects the
/// channel into the filter scope the same way): first `exportInfo` channel,
/// else default-channel.
async fn channel_slug_for_export(
    db: &sea_orm::DatabaseConnection,
    info: Option<&gen::ExportInfoInput>,
) -> String {
    let cid = info
        .and_then(|i| i.channels.clone().unwrap_or_default().into_iter().next())
        .and_then(|c| saleor_rustify_db::catalog::parse_gid(&c.0));
    if let Some(id) = cid {
        use sea_orm::{EntityTrait, QuerySelect};
        if let Ok(Some(slug)) = saleor_rustify_db::entities::channel_channel::Entity::find_by_id(id)
            .select_only()
            .column(saleor_rustify_db::entities::channel_channel::Column::Slug)
            .into_tuple::<String>()
            .one(db)
            .await
        {
            return slug;
        }
    }
    saleor_rustify_db::catalog::fallback_channel_slug()
}

#[derive(Default)]
pub struct AppsMutation;

fn wherr(field: Option<String>, message: String) -> gen::WebhookError {
    gen::WebhookError { field, message: Some(message), code: None }
}

/// Event enums → stored lowercase snake_case strings (Django's event registry).
fn graphql_enum_snake<E: async_graphql::InputType>(e: &E) -> String {
    match e.to_value() {
        async_graphql::Value::Enum(name) => name.to_string().to_ascii_lowercase(),
        _ => String::new(),
    }
}

fn hook_events(input_events: Option<Vec<gen::WebhookEventTypeEnum>>, input_async: Option<Vec<gen::WebhookEventTypeAsyncEnum>>, input_sync: Option<Vec<gen::WebhookEventTypeSyncEnum>>) -> Vec<String> {
    let mut out = vec![];
    for e in input_events.unwrap_or_default() {
        let s = graphql_enum_snake(&e);
        if !s.is_empty() { out.push(s); }
    }
    for e in input_async.unwrap_or_default() {
        let s = graphql_enum_snake(&e);
        if !s.is_empty() { out.push(s); }
    }
    for e in input_sync.unwrap_or_default() {
        let s = graphql_enum_snake(&e);
        if !s.is_empty() { out.push(s); }
    }
    out.sort();
    out.dedup();
    out
}

/// Webhook assembly (events split by sync/async registry).
pub(crate) async fn assemble_webhook(db: &sea_orm::DatabaseConnection, hid: i32) -> Result<Option<gen::Webhook>, Error> {
    use sea_orm::EntityTrait;
    let w = saleor_rustify_db::entities::webhook_webhook::Entity::find_by_id(hid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some(w) = w else { return Ok(None) };
    let events = saleor_rustify_db::webhooks::hook_events(db, hid).await.map_err(|e| Error::new(e.to_string()))?;
    // Sync registry (subset Django treats as synchronous).
    const SYNC: &[&str] = &[
        "payment_list_gateways", "payment_authorize", "payment_capture", "payment_refund",
        "payment_void", "payment_confirm", "payment_process", "order_filter_shipping_methods",
        "checkout_filter_shipping_methods", "shipping_list_methods_for_checkout",
        "order_calculate_taxes", "checkout_calculate_taxes",
        "stored_payment_method_delete_requested", "transaction_charge_requested",
        "transaction_refund_requested", "transaction_cancelation_requested", "payment_gateway_initialize_session",
        "transaction_initialize_session", "transaction_process_session", "list_stored_payment_methods",
        "stored_payment_method_request_delete",
    ];
    let mut sync_events = vec![];
    let mut async_events = vec![];
    for ev in events {
        let name = ev.clone();
        let item_a = gen::WebhookEventAsync { name: Some(name.clone()), event_type: Some(ev.clone()) };
        let item_s = gen::WebhookEventSync { name: Some(name), event_type: Some(ev) };
        if SYNC.contains(&item_s.event_type.as_deref().unwrap_or("")) {
            sync_events.push(item_s);
        } else {
            async_events.push(item_a);
        }
    }
    let app = mini_app(db, w.app_id).await?;
    Ok(Some(gen::Webhook {
        id: Some(ID(crate::common::gid("Webhook", hid))),
        name: w.name.clone(),
        sync_events,
        async_events,
        app: app.map(Box::new),
        target_url: Some(w.target_url.clone()),
        is_active: Some(w.is_active),
        secret_key: w.secret_key.clone(),
        subscription_query: w.subscription_query.clone(),
        custom_headers: w.custom_headers.clone().and_then(|v| v.as_str().map(|s| gen::GenJSONString(s.to_string()))),
        payload_generation: match w.payload_generation.to_uppercase().as_str() {
            "IMMEDIATE" => Some(gen::WebhookPayloadGenerationEnum::IMMEDIATE),
            _ => Some(gen::WebhookPayloadGenerationEnum::DEFERRED),
        },
    }))
}

pub(crate) async fn mini_app(db: &sea_orm::DatabaseConnection, aid: i32) -> Result<Option<gen::App>, Error> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
    let a = saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let Some(a) = a else { return Ok(None) };
    if a.removed_at.is_some() {
        return Ok(None);
    }
    let permissions = saleor_rustify_db::apps::app_permissions(db, aid)
        .await
        .map_err(|e| Error::new(e.to_string()))?
        .into_iter()
        .map(|c| {
            let code = c.to_uppercase();
            crate::commerce::GqlPermission { code: code.clone(), name: code }
        })
        .collect();
    let token_rows = saleor_rustify_db::entities::app_apptoken::Entity::find()
        .filter(saleor_rustify_db::entities::app_apptoken::Column::AppId.eq(aid))
        .order_by_asc(saleor_rustify_db::entities::app_apptoken::Column::Id)
        .all(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    let tokens = token_rows
        .into_iter()
        .map(|t| gen::AppToken {
            id: Some(ID(crate::common::gid("AppToken", t.id))),
            name: Some(t.name),
            auth_token: Some(t.token_last_4),
        })
        .collect();
    Ok(Some(gen::App {
        id: Some(ID(crate::common::gid("App", aid))),
        private_metadata: crate::common::json_to_metadata_items(&a.private_metadata),
        metadata: crate::common::json_to_metadata_items(&a.metadata),
        identifier: Some(a.identifier.clone()),
        permissions,
        created: Some(a.created_at.into()),
        is_active: Some(a.is_active),
        name: Some(a.name.clone()),
        r#type: Some(a.r#type.clone()),
        tokens,
        webhooks: vec![],
        about_app: a.about_app.clone(),
        data_privacy_url: a.data_privacy_url.clone(),
        homepage_url: a.homepage_url.clone(),
        support_url: a.support_url.clone(),
        app_url: a.app_url.clone(),
        manifest_url: a.manifest_url.clone(),
        version: a.version.clone(),
        access_token: None,
        author: a.author.clone(),
        brand: None,
        deprecation_reason: a.deprecation_reason.clone(),
    }))
}

/// Match Saleor webhook mutation permissions:
/// `(AppPermission.MANAGE_APPS, AuthorizationFilters.AUTHENTICATED_APP)`.
/// Returns `Ok(Some(app_id))` when called by an authenticated app (caller must
/// scope operations to `app_id`), or `Ok(None)` for staff with `manage_apps`.
async fn require_app_or_manage_apps(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
) -> Result<Option<i32>> {
    if let Ok(app_id) = crate::account::app_caller(ctx, db).await {
        return Ok(Some(app_id));
    }
    let _ = crate::account::require_user_perm(ctx, "manage_apps").await?;
    Ok(None)
}

#[Object]
impl AppsMutation {
    /// Create a webhook on an app (Django `webhookCreate`).
    async fn webhook_create(&self, ctx: &Context<'_>, input: gen::WebhookCreateInput) -> Result<gen::WebhookCreate> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let caller_app = require_app_or_manage_apps(ctx, db).await?;
        let err = |m: String| gen::WebhookCreate { errors: vec![wherr(None, m)], webhook: None };
        let app_id = match input.app.as_ref().and_then(|a| saleor_rustify_db::catalog::parse_gid(&a.0)) {
            Some(a) => a,
            None => match caller_app {
                Some(a) => a,
                None => return Ok(err("app is required".into())),
            },
        };
        if let Some(caller_app) = caller_app {
            if app_id != caller_app {
                return Ok(err("permission denied: app can only create webhooks for itself".into()));
            }
        }
        let headers = match input.custom_headers.as_ref() {
            Some(h) => serde_json::from_str::<serde_json::Value>(&h.0).unwrap_or(serde_json::Value::Null),
            None => serde_json::Value::Null,
        };
        let hid = match saleor_rustify_db::webhooks::create_hook(db, &saleor_rustify_db::webhooks::NewHook {
            name: input.name.clone(),
            identifier: input.identifier.clone(),
            target_url: input.target_url.clone(),
            events: hook_events(input.events.clone(), input.async_events.clone(), input.sync_events.clone()),
            app_id,
            is_active: input.is_active.unwrap_or(true),
            secret_key: input.secret_key.clone(),
            subscription_query: input.query.clone(),
            custom_headers: headers,
            payload_generation: input.payload_generation.map(|e| format!("{e:?}").to_lowercase()),
        }).await {
            Ok(id) => id,
            Err(e) => return Ok(err(e.to_string())),
        };
        Ok(gen::WebhookCreate { errors: vec![], webhook: assemble_webhook(db, hid).await? })
    }

    /// Update a webhook (Django `webhookUpdate`; staff use `id`, apps may use `id` or `identifier`).
    async fn webhook_update(
        &self, ctx: &Context<'_>, id: Option<ID>, identifier: Option<String>, input: gen::WebhookUpdateInput,
    ) -> Result<gen::WebhookUpdate> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let caller_app = require_app_or_manage_apps(ctx, db).await?;
        let err = |m: String| gen::WebhookUpdate { errors: vec![wherr(None, m)], webhook: None };
        let hid = match id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) {
            Some(h) => h,
            None => match (identifier.as_deref(), caller_app) {
                (Some(ident), Some(app_id)) => {
                    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                    match saleor_rustify_db::entities::webhook_webhook::Entity::find()
                        .select_only()
                        .column(saleor_rustify_db::entities::webhook_webhook::Column::Id)
                        .filter(saleor_rustify_db::entities::webhook_webhook::Column::AppId.eq(app_id))
                        .filter(saleor_rustify_db::entities::webhook_webhook::Column::Identifier.eq(ident))
                        .into_tuple::<i32>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                    {
                        Some(h) => h,
                        None => return Ok(err(format!("Couldn't resolve webhook with identifier: {ident}"))),
                    }
                }
                _ => return Ok(err("id is required for staff updates".into())),
            },
        };
        if let Some(caller_app) = caller_app {
            use sea_orm::EntityTrait;
            let row = saleor_rustify_db::entities::webhook_webhook::Entity::find_by_id(hid)
                .one(db).await.map_err(|e| Error::new(e.to_string()))?;
            match row {
                Some(w) if w.app_id == caller_app => {}
                _ => return Ok(err("permission denied: webhook belongs to another app".into())),
            }
        }
        let headers = input.custom_headers.as_ref().map(|h| serde_json::from_str::<serde_json::Value>(&h.0).unwrap_or(serde_json::Value::Null));
        let has_events = input.events.is_some() || input.async_events.is_some() || input.sync_events.is_some();
        if let Err(e) = saleor_rustify_db::webhooks::update_hook(db, hid, &saleor_rustify_db::webhooks::HookPatch {
            name: input.name.clone().map(Some),
            target_url: input.target_url.clone(),
            events: has_events.then(|| hook_events(input.events.clone(), input.async_events.clone(), input.sync_events.clone())),
            is_active: input.is_active,
            secret_key: input.secret_key.clone().map(Some),
            subscription_query: input.query.clone().map(Some),
            custom_headers: headers,
            payload_generation: input.payload_generation.map(|e| Some(format!("{e:?}").to_lowercase())),
        }).await {
            return Ok(err(e.to_string()));
        }
        Ok(gen::WebhookUpdate { errors: vec![], webhook: assemble_webhook(db, hid).await? })
    }

    /// Delete a webhook (Django `webhookDelete`; staff use `id`, apps may use `id` or `identifier`).
    async fn webhook_delete(&self, ctx: &Context<'_>, id: Option<ID>, identifier: Option<String>) -> Result<gen::WebhookDelete> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let caller_app = require_app_or_manage_apps(ctx, db).await?;
        let hid = match id.as_ref().and_then(|i| saleor_rustify_db::catalog::parse_gid(&i.0)) {
            Some(h) => h,
            None => match (identifier.as_deref(), caller_app) {
                (Some(ident), Some(app_id)) => {
                    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
                    match saleor_rustify_db::entities::webhook_webhook::Entity::find()
                        .select_only()
                        .column(saleor_rustify_db::entities::webhook_webhook::Column::Id)
                        .filter(saleor_rustify_db::entities::webhook_webhook::Column::AppId.eq(app_id))
                        .filter(saleor_rustify_db::entities::webhook_webhook::Column::Identifier.eq(ident))
                        .into_tuple::<i32>()
                        .one(db)
                        .await
                        .map_err(|e| Error::new(e.to_string()))?
                    {
                        Some(h) => h,
                        None => return Ok(gen::WebhookDelete { errors: vec![wherr(None, format!("Couldn't resolve webhook with identifier: {ident}"))], webhook: None }),
                    }
                }
                _ => return Ok(gen::WebhookDelete { errors: vec![wherr(None, "id is required".into())], webhook: None }),
            },
        };
        let existing_webhook = assemble_webhook(db, hid).await.ok().flatten();
        if let Some(caller_app) = caller_app {
            use sea_orm::EntityTrait;
            let row = saleor_rustify_db::entities::webhook_webhook::Entity::find_by_id(hid)
                .one(db).await.map_err(|e| Error::new(e.to_string()))?;
            match row {
                Some(w) if w.app_id == caller_app => {}
                _ => return Ok(gen::WebhookDelete { errors: vec![wherr(None, "permission denied: webhook belongs to another app".into())], webhook: None }),
            }
        }
        match saleor_rustify_db::webhooks::delete_hook(db, hid).await {
            Ok(()) => Ok(gen::WebhookDelete { errors: vec![], webhook: existing_webhook }),
            Err(e) => Ok(gen::WebhookDelete { errors: vec![wherr(None, e.to_string())], webhook: None }),
        }
    }

    /// Dry-run: build the object's current payload (the subscription query
    /// AST itself isn't executed — that needs a full subscription engine;
    /// the returned payload is what the query selects from).
    async fn webhook_dry_run(
        &self, ctx: &Context<'_>,
        #[graphql(name = "objectId")] object_id: ID, query: String,
    ) -> Result<gen::WebhookDryRun> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| {
            let low = m.to_ascii_lowercase();
            let code = if low.contains("not found") {
                gen::WebhookDryRunErrorCode::NOTFOUND
            } else if low.contains("invalid") {
                gen::WebhookDryRunErrorCode::INVALIDID
            } else if low.contains("permission") {
                gen::WebhookDryRunErrorCode::MISSINGPERMISSION
            } else if low.contains("unsupported") || low.contains("not supported") {
                gen::WebhookDryRunErrorCode::TYPENOTSUPPORTED
            } else {
                gen::WebhookDryRunErrorCode::GRAPHQLERROR
            };
            gen::WebhookDryRun {
                payload: None,
                errors: vec![gen::WebhookDryRunError { field: None, message: Some(m), code: Some(code) }],
            }
        };
        let _ = query;
        let raw = &object_id.0;
        let payload = dry_run_payload(ctx, db, raw).await;
        match payload {
            Ok(p) => Ok(gen::WebhookDryRun {
                payload: Some(gen::GenJSONString(p)),
                errors: vec![],
            }),
            Err(e) => Ok(err(e)),
        }
    }

    /// Export products to CSV/XLSX (Django `exportProducts`): synchronous file
    /// job, ALL/IDS/FILTER scope, served from the media mount. FILTER
    /// resolves through the same list-filter predicates (channel from
    /// `exportInfo.channels`, else default-channel — Django injects the
    /// channel for channel-dependent filters the same way).
    async fn export_products(&self, ctx: &Context<'_>, input: gen::ExportProductsInput) -> Result<GqlExportProducts> {
        let _ = crate::account::require_perm(ctx, "manage_products").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (uid, _) = crate::account::requester(ctx, db).await.unwrap_or((0, String::new()));
        let err = |m: String| GqlExportProducts {
            export_file: None,
            errors: vec![gen::ExportError { field: None, message: Some(m), code: None }],
        };
        let format = match input.file_type {
            gen::FileTypesEnum::CSV => saleor_rustify_db::exports::ExportFormat::Csv,
            gen::FileTypesEnum::XLSX => saleor_rustify_db::exports::ExportFormat::Xlsx,
        };
        let ids = match input.scope {
            gen::ExportScope::IDS => Some(
                input.ids.clone().unwrap_or_default().iter()
                    .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect::<Vec<_>>(),
            ),
            gen::ExportScope::FILTER => {
                let Some(flt) = input.filter.as_ref() else {
                    return Ok(err("You must provide filter input.".into()));
                };
                let ch = channel_slug_for_export(db, input.export_info.as_ref()).await;
                let f = crate::catalog::product_list_filter(Some(flt), None);
                Some(saleor_rustify_db::catalog::product_ids_filtered(db, &ch, &f).await.map_err(|e| Error::new(e.to_string()))?)
            }
            _ => None,
        };
        match saleor_rustify_db::exports::export_products(db, (uid > 0).then_some(uid), ids, format).await {
            Ok(job) => Ok(GqlExportProducts { export_file: export_file_view(ctx, db, job).await?, errors: vec![] }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Export gift cards to CSV/XLSX (Django `exportGiftCards`).
    async fn export_gift_cards(&self, ctx: &Context<'_>, input: gen::ExportGiftCardsInput) -> Result<GqlExportGiftCards> {
        let _ = crate::account::require_perm(ctx, "manage_gift_card").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (uid, _) = crate::account::requester(ctx, db).await.unwrap_or((0, String::new()));
        let err = |m: String| GqlExportGiftCards {
            export_file: None,
            errors: vec![gen::ExportError { field: None, message: Some(m), code: None }],
        };
        let format = match input.file_type {
            gen::FileTypesEnum::CSV => saleor_rustify_db::exports::ExportFormat::Csv,
            gen::FileTypesEnum::XLSX => saleor_rustify_db::exports::ExportFormat::Xlsx,
        };
        let ids = match input.scope {
            gen::ExportScope::IDS => Some(
                input.ids.clone().unwrap_or_default().iter()
                    .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect::<Vec<_>>(),
            ),
            gen::ExportScope::FILTER => {
                let Some(flt) = input.filter.as_ref() else {
                    return Ok(err("You must provide filter input.".into()));
                };
                let f = saleor_rustify_db::giftcards::GiftCardListFilter {
                    is_active: flt.is_active,
                    code_like: flt.code.clone(),
                    currency: flt.currency.clone(),
                    created_by_email: flt.created_by_email.clone(),
                    used: flt.used,
                    product_ids: flt.products.clone().unwrap_or_default().iter()
                        .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect(),
                    tags: flt.tags.clone().unwrap_or_default(),
                    used_by_ids: flt.used_by.clone().unwrap_or_default().iter()
                        .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect(),
                    assigned_to_ids: flt.assigned_to.clone().unwrap_or_default().iter()
                        .filter_map(|i| saleor_rustify_db::catalog::parse_gid(&i.0)).collect(),
                    current_balance_gte: flt.current_balance.as_ref().and_then(|r| r.gte).map(rust_decimal::Decimal::from_f64_retain).flatten(),
                    current_balance_lte: flt.current_balance.as_ref().and_then(|r| r.lte).map(rust_decimal::Decimal::from_f64_retain).flatten(),
                    initial_balance_gte: flt.initial_balance.as_ref().and_then(|r| r.gte).map(rust_decimal::Decimal::from_f64_retain).flatten(),
                    initial_balance_lte: flt.initial_balance.as_ref().and_then(|r| r.lte).map(rust_decimal::Decimal::from_f64_retain).flatten(),
                };
                Some(saleor_rustify_db::giftcards::giftcard_ids_filtered(db, &f).await.map_err(|e| Error::new(e.to_string()))?)
            }
            _ => None,
        };
        match saleor_rustify_db::exports::export_gift_cards(db, (uid > 0).then_some(uid), ids, format).await {
            Ok(job) => Ok(GqlExportGiftCards { export_file: export_file_view(ctx, db, job).await?, errors: vec![] }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Export voucher codes to CSV/XLSX (Django `exportVoucherCodes`).
    async fn export_voucher_codes(&self, ctx: &Context<'_>, input: gen::ExportVoucherCodesInput) -> Result<GqlExportVoucherCodes> {
        let _ = crate::account::require_perm(ctx, "manage_discounts").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let (uid, _) = crate::account::requester(ctx, db).await.unwrap_or((0, String::new()));
        let err_coded = |field: Option<&str>, code: &str, m: String| GqlExportVoucherCodes {
            export_file: None,
            errors: vec![gen::ExportError {
                field: field.map(str::to_string),
                message: Some(m),
                code: Some(code.to_string()),
            }],
        };
        let has_voucher = input.voucher_id.is_some();
        let has_ids = input.ids.as_ref().is_some_and(|v| !v.is_empty());
        if has_voucher && has_ids {
            return Ok(err_coded(
                None,
                "GRAPHQL_ERROR",
                "Argument 'voucher_id' cannot be combined with 'ids'".into(),
            ));
        }
        if !has_voucher && !has_ids {
            return Ok(err_coded(
                None,
                "GRAPHQL_ERROR",
                "At least one of arguments is required: 'voucher_id', 'ids'.".into(),
            ));
        }
        let vid = if let Some(v) = input.voucher_id.as_ref() {
            match crate::common::split_gid(&v.0) {
                Some((ref t, ref pk)) if t == "Voucher" => match pk.parse::<i32>() {
                    Ok(id) => Some(id),
                    Err(_) => {
                        return Ok(err_coded(
                            Some("voucherId"),
                            "INVALID",
                            "Invalid voucher ID.".into(),
                        ));
                    }
                },
                _ => {
                    return Ok(err_coded(
                        Some("voucherId"),
                        "INVALID",
                        "Invalid voucher ID.".into(),
                    ));
                }
            }
        } else {
            None
        };
        let cids = if let Some(raw_ids) = input.ids.as_ref().filter(|v| !v.is_empty()) {
            let mut out = Vec::with_capacity(raw_ids.len());
            for i in raw_ids {
                match crate::common::split_gid(&i.0) {
                    Some((ref t, ref pk)) if t == "VoucherCode" => match uuid::Uuid::parse_str(pk) {
                        Ok(u) => out.push(u),
                        Err(_) => {
                            return Ok(err_coded(
                                Some("ids"),
                                "INVALID",
                                "Invalid voucher code IDs.".into(),
                            ));
                        }
                    },
                    _ => {
                        return Ok(err_coded(
                            Some("ids"),
                            "INVALID",
                            "Invalid voucher code IDs.".into(),
                        ));
                    }
                }
            }
            Some(out)
        } else {
            None
        };
        let format = match input.file_type {
            gen::FileTypesEnum::CSV => saleor_rustify_db::exports::ExportFormat::Csv,
            gen::FileTypesEnum::XLSX => saleor_rustify_db::exports::ExportFormat::Xlsx,
        };
        match saleor_rustify_db::exports::export_voucher_codes(db, (uid > 0).then_some(uid), vid, cids, format).await {
            Ok(job) => Ok(GqlExportVoucherCodes { export_file: export_file_view(ctx, db, job).await?, errors: vec![] }),
            Err(e) => Ok(err_coded(None, crate::common::infer_error_code(&e.to_string()), e.to_string())),
        }
    }

    /// External notification trigger (Django `externalNotificationTrigger`):
    /// fans a NOTIFY_USER outbox event for the ids; delivery itself rides
    /// the webhook worker like all other notifications.
    async fn external_notification_trigger(
        &self, ctx: &Context<'_>,
        channel: String,
        input: gen::ExternalNotificationTriggerInput,
        #[graphql(name = "pluginId")] plugin_id: Option<String>,
    ) -> Result<GqlExternalNotificationTrigger> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let _ = plugin_id;
        let payload = serde_json::json!({
            "ids": input.ids.iter().map(|i| &i.0).collect::<Vec<_>>(),
            "external_event_type": input.external_event_type,
            "extra_payload": input.extra_payload.as_ref().map(|p| p.0.clone()),
        })
        .to_string();
        match saleor_rustify_db::webhooks::trigger_event(db, "notify_user", Some(&channel), &payload).await {
            Ok(_) => Ok(GqlExternalNotificationTrigger { errors: vec![] }),
            Err(e) => Ok(GqlExternalNotificationTrigger {
                errors: vec![GqlExternalNotificationError { field: None, message: Some(e.to_string()), code: None }],
            }),
        }
    }

    /// Register an app manually (Django `appCreate`): row + first token.
    async fn app_create(&self, ctx: &Context<'_>, input: gen::AppInput) -> Result<gen::AppCreate> {
        use sea_orm::TransactionTrait;
        let req_id = crate::account::require_user_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::AppCreate {
            auth_token: None,
            errors: vec![apperr(None, m)],
            app: None,
        };
        let name = input.name.clone().unwrap_or_default();
        if name.trim().is_empty() {
            return Ok(err("name is required".into()));
        }
        let perms: Vec<&'static str> = input.permissions.clone().unwrap_or_default().iter().map(|p| crate::common::permission_enum_codename(*p)).collect();
        let mut missing_perms: Vec<String> = vec![];
        let mut out_of_scope_msg: Option<String> = None;
        for p in &perms {
            let one = [(*p).to_string()];
            if let Err(m) = ensure_caller_holds_perms_checked(ctx, db, req_id, &one).await? {
                missing_perms.push(crate::common::permission_enum_code(p));
                if out_of_scope_msg.is_none() {
                    out_of_scope_msg = Some(m);
                }
            }
        }
        if let Some(m) = out_of_scope_msg {
            let mut e = apperr_coded(Some("permissions".into()), "OUT_OF_SCOPE_PERMISSION", m);
            e.permissions = missing_perms;
            return Ok(gen::AppCreate {
                auth_token: None,
                errors: vec![e],
                app: None,
            });
        }
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        let aid = match saleor_rustify_db::apps::create_app(&txn, &name, &perms).await {
            Ok(id) => id,
            Err(e) => {
                let _ = txn.rollback().await;
                return Ok(err(e.to_string()));
            }
        };
        let target_ident = input
            .identifier
            .clone()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| crate::common::gid("App", aid));
        if let Err(e) = saleor_rustify_db::apps::update_app(&txn, aid, None, Some(target_ident), None).await {
            let _ = txn.rollback().await;
            return Ok(err(e.to_string()));
        }
        let raw = match saleor_rustify_db::apps::create_app_token(&txn, aid, "default").await {
            Ok((_, r)) => r,
            Err(e) => {
                let _ = txn.rollback().await;
                return Ok(err(e.to_string()));
            }
        };
        txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        Ok(gen::AppCreate {
            auth_token: Some(raw),
            errors: vec![],
            app: mini_app(db, aid).await?,
        })
    }

    /// Update an app (Django `appUpdate`).
    async fn app_update(&self, ctx: &Context<'_>, id: ID, input: gen::AppInput) -> Result<gen::AppUpdate> {
        use sea_orm::{ConnectionTrait, DatabaseBackend, EntityTrait, Statement, TransactionTrait};
        let req_id = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::AppUpdate {
                errors: vec![apperr_coded(Some("id".into()), "NOT_FOUND", format!("Couldn't resolve to a node: {}", id.0))],
                app: None,
            });
        };
        let perms = input.permissions.clone().map(|v| v.iter().map(|p| crate::common::permission_enum_codename(*p).to_string()).collect::<Vec<_>>());
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        if txn.get_database_backend() == DatabaseBackend::Postgres {
            txn.execute(Statement::from_sql_and_values(
                DatabaseBackend::Postgres,
                "SELECT pg_advisory_xact_lock(732420, $1)",
                [aid.into()],
            ))
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        }
        let target = saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
            .one(&txn)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if target.is_none_or(|a| a.removed_at.is_some()) {
            let _ = txn.rollback().await;
            return Ok(gen::AppUpdate {
                errors: vec![apperr_coded(Some("id".into()), "NOT_FOUND", format!("Couldn't resolve to a node: {}", id.0))],
                app: None,
            });
        }
        let existing = saleor_rustify_db::apps::app_permissions(&txn, aid)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(_m) = ensure_caller_holds_perms_checked(ctx, db, req_id, &existing).await? {
            let _ = txn.rollback().await;
            return Ok(gen::AppUpdate {
                errors: vec![apperr_coded(Some("id".into()), "OUT_OF_SCOPE_APP", "You can't edit this app.".into())],
                app: None,
            });
        }
        if let Some(ref p) = perms {
            let mut missing_perms: Vec<String> = vec![];
            let mut out_of_scope_msg: Option<String> = None;
            for code in p {
                let one = [code.clone()];
                if let Err(m) = ensure_caller_holds_perms_checked(ctx, db, req_id, &one).await? {
                    let enum_name = crate::common::permission_enum_code(code);
                    if !missing_perms.contains(&enum_name) {
                        missing_perms.push(enum_name);
                    }
                    if out_of_scope_msg.is_none() {
                        out_of_scope_msg = Some(m);
                    }
                }
            }
            if let Some(m) = out_of_scope_msg {
                let _ = txn.rollback().await;
                let mut e = apperr_coded(Some("permissions".into()), "OUT_OF_SCOPE_PERMISSION", m);
                e.permissions = missing_perms;
                return Ok(gen::AppUpdate {
                    errors: vec![e],
                    app: None,
                });
            }
        }
        match saleor_rustify_db::apps::update_app(&txn, aid, input.name.clone(), input.identifier.clone(), perms).await {
            Ok(()) => {
                txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
                Ok(gen::AppUpdate { errors: vec![], app: mini_app(db, aid).await? })
            }
            Err(e) => {
                let _ = txn.rollback().await;
                Ok(gen::AppUpdate { errors: vec![apperr(None, e.to_string())], app: None })
            }
        }
    }

    /// Delete an app (Django `appDelete`: soft-delete with scope & removed checks).
    async fn app_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::AppDelete> {
        let caller = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(gen::AppDelete {
                errors: vec![apperr_coded(
                    Some("id".into()),
                    "NOT_FOUND",
                    format!("Couldn't resolve to a node: {}", id.0),
                )],
                app: None,
            });
        };
        use sea_orm::EntityTrait;
        let existing = saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let Some(existing) = existing.filter(|a| a.removed_at.is_none()) else {
            return Ok(gen::AppDelete {
                errors: vec![apperr_coded(
                    Some("id".into()),
                    "NOT_FOUND",
                    format!("Couldn't resolve to a node: {}", id.0),
                )],
                app: None,
            });
        };
        let target_perms = saleor_rustify_db::apps::app_permissions(db, existing.id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(_e) = ensure_caller_holds_perms_checked(ctx, db, caller, &target_perms).await? {
            return Ok(gen::AppDelete {
                errors: vec![apperr_coded(
                    Some("id".into()),
                    "OUT_OF_SCOPE_APP",
                    "You can't delete this app.".into(),
                )],
                app: None,
            });
        }
        match saleor_rustify_db::apps::soft_delete_app(db, aid).await {
            Ok(true) => Ok(gen::AppDelete {
                errors: vec![],
                app: mini_app(db, aid).await?,
            }),
            Ok(false) => Ok(gen::AppDelete {
                errors: vec![apperr_coded(
                    Some("id".into()),
                    "NOT_FOUND",
                    format!("Couldn't resolve to a node: {}", id.0),
                )],
                app: None,
            }),
            Err(e) => Ok(gen::AppDelete {
                errors: vec![apperr(Some("id".into()), e.to_string())],
                app: None,
            }),
        }
    }

    /// Activate an app (Django `appActivate`).
    async fn app_activate(&self, ctx: &Context<'_>, id: ID) -> Result<gen::AppActivate> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let aid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        match saleor_rustify_db::apps::set_app_active(db, aid, true).await {
            Ok(()) => Ok(gen::AppActivate { app: mini_app(db, aid).await.ok().flatten(), errors: vec![] }),
            Err(e) => Ok(gen::AppActivate { app: None, errors: vec![apperr(None, e.to_string())] }),
        }
    }

    /// Deactivate an app (Django `appDeactivate`).
    async fn app_deactivate(&self, ctx: &Context<'_>, id: ID) -> Result<gen::AppDeactivate> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let aid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        match saleor_rustify_db::apps::set_app_active(db, aid, false).await {
            Ok(()) => Ok(gen::AppDeactivate { app: mini_app(db, aid).await.ok().flatten(), errors: vec![] }),
            Err(e) => Ok(gen::AppDeactivate { app: None, errors: vec![apperr(None, e.to_string())] }),
        }
    }

    /// Mint an app token (Django `appTokenCreate`; raw value shown once).
    async fn app_token_create(&self, ctx: &Context<'_>, input: gen::AppTokenInput) -> Result<gen::AppTokenCreate> {
        use sea_orm::EntityTrait;
        let caller = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err_coded = |code: &str, m: String| gen::AppTokenCreate {
            auth_token: None,
            errors: vec![apperr_coded(Some("app".into()), code, m)],
            app_token: None,
        };
        let Some(aid) = saleor_rustify_db::catalog::parse_gid(&input.app.0) else {
            return Ok(err_coded("NOT_FOUND", format!("Couldn't resolve to a node: {}", input.app.0)));
        };
        let app = saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if app.is_none_or(|a| a.removed_at.is_some()) {
            return Ok(err_coded("NOT_FOUND", format!("Couldn't resolve to a node: {}", input.app.0)));
        }
        let target_perms = saleor_rustify_db::apps::app_permissions(db, aid)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(_m) = ensure_caller_holds_perms_checked(ctx, db, caller, &target_perms).await? {
            return Ok(err_coded("OUT_OF_SCOPE_APP", "You can't manage this app.".into()));
        }
        let name = input.name.clone().unwrap_or_else(|| "token".to_string());
        match saleor_rustify_db::apps::create_app_token(db, aid, &name).await {
            Ok((tid, raw)) => {
                let last4: String = raw.chars().rev().take(4).collect::<Vec<_>>().into_iter().rev().collect();
                Ok(gen::AppTokenCreate {
                    auth_token: Some(raw),
                    errors: vec![],
                    app_token: Some(gen::AppToken {
                        id: Some(ID(crate::common::gid("AppToken", tid))),
                        name: Some(name),
                        auth_token: Some(last4),
                    }),
                })
            }
            Err(e) => Ok(gen::AppTokenCreate {
                auth_token: None,
                errors: vec![apperr(Some("app".into()), e.to_string())],
                app_token: None,
            }),
        }
    }

    /// Revoke an app token (Django `appTokenDelete`).
    async fn app_token_delete(&self, ctx: &Context<'_>, id: ID) -> Result<gen::AppTokenDelete> {
        use sea_orm::EntityTrait;
        let caller = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err_coded = |code: &str, m: String| gen::AppTokenDelete {
            errors: vec![apperr_coded(Some("id".into()), code, m)],
            app_token: None,
        };
        let Some(tid) = saleor_rustify_db::catalog::parse_gid(&id.0) else {
            return Ok(err_coded("NOT_FOUND", format!("Couldn't resolve to a node: {}", id.0)));
        };
        let tok = saleor_rustify_db::entities::app_apptoken::Entity::find_by_id(tid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let Some(tok) = tok else {
            return Ok(err_coded("NOT_FOUND", format!("Couldn't resolve to a node: {}", id.0)));
        };
        let app = saleor_rustify_db::entities::app_app::Entity::find_by_id(tok.app_id)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if app.is_none_or(|a| a.removed_at.is_some()) {
            return Ok(err_coded("NOT_FOUND", format!("Couldn't resolve to a node: {}", id.0)));
        }
        let target_perms = saleor_rustify_db::apps::app_permissions(db, tok.app_id)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        if let Err(_m) = ensure_caller_holds_perms_checked(ctx, db, caller, &target_perms).await? {
            return Ok(err_coded("OUT_OF_SCOPE_APP", "You can't delete this app token.".into()));
        }
        let snapshot = gen::AppToken {
            id: Some(ID(crate::common::gid("AppToken", tok.id))),
            name: Some(tok.name.clone()),
            auth_token: Some(tok.token_last_4.clone()),
        };
        match saleor_rustify_db::apps::revoke_app_token(db, tid).await {
            Ok(true) => Ok(gen::AppTokenDelete { errors: vec![], app_token: Some(snapshot) }),
            Ok(false) => Ok(err_coded("NOT_FOUND", format!("Couldn't resolve to a node: {}", id.0))),
            Err(e) => Ok(gen::AppTokenDelete { errors: vec![apperr(Some("id".into()), e.to_string())], app_token: None }),
        }
    }

    /// Verify an app token (Django `AppTokenVerify`).
    async fn app_token_verify(&self, ctx: &Context<'_>, token: String) -> Result<GqlAppTokenVerify> {
        let _ = ctx;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        match saleor_rustify_db::apps::verify_app_token(db, &token).await {
            Ok(Some(_)) => Ok(GqlAppTokenVerify { valid: true, errors: vec![] }),
            Ok(None) => Ok(GqlAppTokenVerify { valid: false, errors: vec![] }),
            Err(e) => Ok(GqlAppTokenVerify {
                valid: false,
                errors: vec![apperr(None, e.to_string())],
            }),
        }
    }

    /// Fetch an app manifest (Django `appFetchManifest`): real HTTP fetch.
    async fn app_fetch_manifest(&self, ctx: &Context<'_>, #[graphql(name = "manifestUrl")] manifest_url: String) -> Result<gen::AppFetchManifest> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let err = |m: String| gen::AppFetchManifest { manifest: None, errors: vec![apperr(None, m)] };
        let validated = match crate::net_security::validate_external_url(&manifest_url).await {
            Ok(v) => v,
            Err(e) => return Ok(err(format!("invalid manifest URL: {e}"))),
        };
        let client = match crate::net_security::build_pinned_client(&validated, std::time::Duration::from_secs(10)) {
            Ok(c) => c,
            Err(e) => return Ok(err(e)),
        };
        let body = match client.get(validated.url).send().await {
            Ok(r) => match r.json::<serde_json::Value>().await {
                Ok(v) => v,
                Err(e) => return Ok(err(format!("manifest is not valid JSON: {e}"))),
            },
            Err(e) => return Ok(err(format!("could not fetch manifest: {e}"))),
        };
        Ok(gen::AppFetchManifest { manifest: Some(manifest_view(&body)), errors: vec![] })
    }

    /// Install an app from a manifest (Django `appInstall`): fetch, create
    /// the app row + permissions, close the installation job.
    async fn app_install(&self, ctx: &Context<'_>, input: gen::AppInstallInput) -> Result<gen::AppInstall> {
        use sea_orm::TransactionTrait;
        let req_id = crate::account::require_user_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::AppInstall { errors: vec![apperr(None, m)], app_installation: None };
        let want: Vec<String> = input.permissions.clone().unwrap_or_default().iter().map(|p| crate::common::permission_enum_codename(*p).to_string()).collect();
        let mut missing_perms: Vec<String> = vec![];
        let mut out_of_scope_msg: Option<String> = None;
        for code in &want {
            let one = [code.clone()];
            if let Err(m) = ensure_caller_holds_perms_checked(ctx, db, req_id, &one).await? {
                let enum_name = crate::common::permission_enum_code(code);
                if !missing_perms.contains(&enum_name) {
                    missing_perms.push(enum_name);
                }
                if out_of_scope_msg.is_none() {
                    out_of_scope_msg = Some(m);
                }
            }
        }
        if let Some(m) = out_of_scope_msg {
            let mut e = apperr_coded(Some("permissions".into()), "OUT_OF_SCOPE_PERMISSION", m);
            e.permissions = missing_perms;
            return Ok(gen::AppInstall { errors: vec![e], app_installation: None });
        }
        let validated = match crate::net_security::validate_external_url(&input.manifest_url).await {
            Ok(v) => v,
            Err(e) => {
                return Ok(gen::AppInstall {
                    errors: vec![apperr_coded(
                        Some("manifestUrl".into()),
                        "INVALID_URL_FORMAT",
                        format!("invalid manifest URL: {e}"),
                    )],
                    app_installation: None,
                });
            }
        };
        let client = match crate::net_security::build_pinned_client(&validated, std::time::Duration::from_secs(10)) {
            Ok(c) => c,
            Err(e) => return Ok(err(e)),
        };
        let job = match saleor_rustify_db::apps::open_installation(db, &input.app_name, &input.manifest_url).await {
            Ok(j) => j,
            Err(e) => return Ok(err(e.to_string())),
        };
        let body = match client.get(validated.url).send().await {
            Ok(r) => match r.json::<serde_json::Value>().await {
                Ok(v) => v,
                Err(e) => {
                    let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some(format!("manifest is not valid JSON: {e}"))).await;
                    return Ok(err(format!("manifest is not valid JSON: {e}")));
                }
            },
            Err(e) => {
                let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some(format!("could not fetch manifest: {e}"))).await;
                return Ok(err(format!("could not fetch manifest: {e}")));
            }
        };
        // Requested permissions must cover the manifest's (Django parity).

        let need: Vec<String> = body.get("permissions").and_then(|p| p.as_array()).map(|a| {
            a.iter().filter_map(|x| x.as_str()).map(|s| s.to_lowercase()).collect()
        }).unwrap_or_default();
        if need.iter().any(|n| !want.contains(n)) {
            let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some("manifest permissions exceed granted permissions".to_string())).await;
            return Ok(err("manifest permissions exceed granted permissions".into()));
        }
        if let Err(m) = ensure_caller_holds_perms(ctx, db, req_id, &want).await {
            let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some(m.clone())).await;
            return Ok(err(m));
        }
        let name = body.get("name").and_then(|v| v.as_str()).unwrap_or(&input.app_name).to_string();
        let txn = db.begin().await.map_err(|e| Error::new(e.to_string()))?;
        let want_refs: Vec<&str> = want.iter().map(|s| s.as_str()).collect();
        let aid = match saleor_rustify_db::apps::create_app(&txn, &name, &want_refs).await {
            Ok(id) => id,
            Err(e) => {
                let _ = txn.rollback().await;
                let msg = e.to_string();
                let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some(msg.clone())).await;
                return Ok(err(msg));
            }
        };
        if let Some(ident) = body.get("id").and_then(|v| v.as_str()).or_else(|| body.get("identifier").and_then(|v| v.as_str())) {
            if let Err(e) = saleor_rustify_db::apps::update_app(&txn, aid, None, Some(ident.to_string()), None).await {
                let _ = txn.rollback().await;
                let msg = e.to_string();
                let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some(msg.clone())).await;
                return Ok(err(msg));
            }
        }
        if input.activate_after_installation == Some(false) {
            if let Err(e) = saleor_rustify_db::apps::set_app_active(&txn, aid, false).await {
                let _ = txn.rollback().await;
                let msg = e.to_string();
                let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some(msg.clone())).await;
                return Ok(err(msg));
            }
        }
        if let Err(e) = saleor_rustify_db::apps::finish_installation(&txn, job, "success", None).await {
            let _ = txn.rollback().await;
            let msg = e.to_string();
            let _ = saleor_rustify_db::apps::finish_installation(db, job, "failed", Some(msg.clone())).await;
            return Ok(err(msg));
        }
        txn.commit().await.map_err(|e| Error::new(e.to_string()))?;
        Ok(gen::AppInstall { errors: vec![], app_installation: installation_row(db, job).await? })
    }

    /// Retry a failed installation (Django `appRetryInstall`).
    async fn app_retry_install(
        &self, ctx: &Context<'_>,
        #[graphql(name = "activateAfterInstallation")] activate_after_installation: Option<bool>, id: ID,
    ) -> Result<gen::AppRetryInstall> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| gen::AppRetryInstall { errors: vec![apperr(None, m)], app_installation: None };
        let jid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        let _ = activate_after_installation;
        // Retry re-opens the job as pending (the install worker — here the
        // next appInstall call — picks it up; Django re-queues the same way).
        use sea_orm::EntityTrait;
        let row = saleor_rustify_db::entities::app_appinstallation::Entity::find_by_id(jid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let Some(row) = row else { return Ok(err("installation not found".into())) };
        if row.status != "failed" {
            return Ok(err("only failed installations can be retried".into()));
        }
        if let Err(e) = saleor_rustify_db::apps::finish_installation(db, jid, "pending", None).await {
            return Ok(err(e.to_string()));
        }
        Ok(gen::AppRetryInstall { errors: vec![], app_installation: installation_row(db, jid).await? })
    }

    /// Delete a failed installation (Django `appDeleteFailedInstallation`).
    async fn app_delete_failed_installation(&self, ctx: &Context<'_>, id: ID) -> Result<gen::AppDeleteFailedInstallation> {
        // Saleor 3.23 `AppDeleteFailedInstallation` requires only `MANAGE_APPS`
        // (deleting a failed installation record grants no permissions).
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let jid = saleor_rustify_db::catalog::parse_gid(&id.0).unwrap_or(-1);
        match saleor_rustify_db::apps::delete_failed_installation(db, jid).await {
            Ok(r) => Ok(gen::AppDeleteFailedInstallation {
                errors: vec![],
                app_installation: Some(gen::AppInstallation {
                    id: Some(ID(crate::common::gid("AppInstallation", r.id))),
                    status: Some(r.status.to_uppercase()),
                    message: r.message.clone(),
                    app_name: Some(r.app_name.clone()),
                    manifest_url: Some(r.manifest_url.clone()),
                    brand: None,
                }),
            }),
            Err(e) => {
                let msg = e.to_string();
                let err = if msg.to_lowercase().contains("only failed installations") {
                    apperr_coded(Some("id".into()), "INVALID_STATUS", msg)
                } else {
                    apperr(Some("id".into()), msg)
                };
                Ok(gen::AppDeleteFailedInstallation {
                    errors: vec![err],
                    app_installation: None,
                })
            }
        }
    }

    /// Dismiss app problems (Django `appProblemDismiss`): apps dismiss their
    /// own problems via `byApp`; staff with `manage_apps` dismiss via
    /// `byStaffWithIds` / `byStaffWithKeys` (recording user id & email).
    async fn app_problem_dismiss(&self, ctx: &Context<'_>, input: gen::AppProblemDismissInput) -> Result<gen::AppProblemDismiss> {
        use base64::Engine as _;
        use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
        const MAX_ITEMS_LIMIT: usize = 100;
        let err = |m: String| gen::AppProblemDismiss {
            errors: vec![gen::AppProblemDismissError {
                field: None,
                code: Some("INVALID".into()),
                message: Some(m),
            }],
        };
        let parse_typed_int_gid = |raw: &str, expected: &str| -> std::result::Result<i32, String> {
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

        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        // Upstream allows either an authenticated app OR a staff user with MANAGE_APPS.
        let caller_app = crate::account::app_caller(ctx, db).await.ok();
        let caller_uid = if caller_app.is_none() {
            Some(crate::account::require_user_perm(ctx, "manage_apps").await?)
        } else {
            None
        };

        // Match Django validate_one_of_args_is_in_mutation (empty byApp {} counts as omitted).
        let by_app_non_empty = input
            .by_app
            .as_ref()
            .filter(|b| b.ids.is_some() || b.keys.is_some());
        let mut provided: Vec<&str> = Vec::new();
        if by_app_non_empty.is_some() {
            provided.push("byApp");
        }
        if input.by_staff_with_ids.is_some() {
            provided.push("byStaffWithIds");
        }
        if input.by_staff_with_keys.is_some() {
            provided.push("byStaffWithKeys");
        }
        if provided.is_empty() {
            return Ok(err(
                "At least one of arguments is required: 'byApp', 'byStaffWithIds', 'byStaffWithKeys'."
                    .into(),
            ));
        }
        if provided.len() > 1 {
            return Ok(err(format!(
                "Argument '{}' cannot be combined with '{}'",
                provided[0], provided[1]
            )));
        }

        let mut ids = vec![];
        let mut keys = vec![];
        let mut app_id = None;
        let mut dismissed_by = None;

        if let Some(b) = by_app_non_empty {
            let Some(aid) = caller_app else {
                return Ok(err("Only app callers can use 'byApp'.".into()));
            };
            let has_ids = b.ids.as_ref().is_some_and(|v| !v.is_empty());
            let has_keys = b.keys.as_ref().is_some_and(|v| !v.is_empty());
            if has_ids && has_keys {
                return Ok(err("Cannot specify both 'ids' and 'keys'.".into()));
            }
            if !has_ids && !has_keys {
                return Ok(err("Must provide either 'ids' or 'keys'.".into()));
            }
            app_id = Some(aid);
            if let Some(raw_ids) = b.ids.as_ref().filter(|v| !v.is_empty()) {
                if raw_ids.len() > MAX_ITEMS_LIMIT {
                    return Ok(err(format!("Cannot specify more than {MAX_ITEMS_LIMIT} items.")));
                }
                for i in raw_ids {
                    match parse_typed_int_gid(&i.0, "AppProblem") {
                        Ok(id) => ids.push(id),
                        Err(m) => return Ok(err(m)),
                    }
                }
                let other_exists = saleor_rustify_db::entities::app_appproblem::Entity::find()
                    .filter(saleor_rustify_db::entities::app_appproblem::Column::Id.is_in(ids.clone()))
                    .filter(saleor_rustify_db::entities::app_appproblem::Column::AppId.ne(aid))
                    .one(db)
                    .await
                    .map_err(|e| Error::new(e.to_string()))?
                    .is_some();
                if other_exists {
                    return Ok(err("Cannot dismiss problems belonging to other apps.".into()));
                }
            }
            if let Some(raw_keys) = b.keys.as_ref().filter(|v| !v.is_empty()) {
                if raw_keys.len() > MAX_ITEMS_LIMIT {
                    return Ok(err(format!("Cannot specify more than {MAX_ITEMS_LIMIT} items.")));
                }
                keys.extend(raw_keys.clone());
            }
        } else {
            if caller_app.is_some() {
                return Ok(err("App callers cannot use this input. Use 'byApp' instead.".into()));
            }
            let uid = caller_uid.unwrap_or(0);
            if let Some(u) = saleor_rustify_db::entities::account_user::Entity::find_by_id(uid)
                .one(db)
                .await
                .map_err(|e| Error::new(e.to_string()))?
            {
                dismissed_by = Some((u.id, u.email));
            }
            if let Some(b) = input.by_staff_with_ids.as_ref() {
                if b.ids.len() > MAX_ITEMS_LIMIT {
                    return Ok(gen::AppProblemDismiss {
                        errors: vec![gen::AppProblemDismissError {
                            field: Some("ids".into()),
                            code: Some("INVALID".into()),
                            message: Some(format!("Cannot specify more than {MAX_ITEMS_LIMIT} items.")),
                        }],
                    });
                }
                for i in &b.ids {
                    match parse_typed_int_gid(&i.0, "AppProblem") {
                        Ok(id) => ids.push(id),
                        Err(m) => return Ok(err(m)),
                    }
                }
            }
            if let Some(b) = input.by_staff_with_keys.as_ref() {
                if b.keys.len() > MAX_ITEMS_LIMIT {
                    return Ok(gen::AppProblemDismiss {
                        errors: vec![gen::AppProblemDismissError {
                            field: Some("keys".into()),
                            code: Some("INVALID".into()),
                            message: Some(format!("Cannot specify more than {MAX_ITEMS_LIMIT} items.")),
                        }],
                    });
                }
                keys.extend(b.keys.clone());
                match parse_typed_int_gid(&b.app.0, "App") {
                    Ok(a) => app_id = Some(a),
                    Err(m) => return Ok(err(m)),
                }
            }
        }
        match saleor_rustify_db::apps::dismiss_problems(db, &ids, &keys, app_id, dismissed_by).await {
            Ok(_) => Ok(gen::AppProblemDismiss { errors: vec![] }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Record an app problem (Django `appProblemCreate`): staff-reported
    /// runtime issue on the caller's app (derived from the bearer token).
    async fn app_problem_create(&self, ctx: &Context<'_>, input: gen::AppProblemCreateInput) -> Result<GqlAppProblemCreate> {
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let err = |m: String| GqlAppProblemCreate { app_problem: None, errors: vec![apperr(None, m)] };
        // Caller app from the bearer (staff/customers cannot create app problems;
        // upstream requires AUTHENTICATED_APP and raises PermissionDenied).
        let aid = match crate::account::app_caller(ctx, db).await {
            Ok(a) => a,
            Err(_) => return Err(crate::common::permission_denied(&[])),
        };
        if input.message.chars().count() < 3 {
            return Ok(GqlAppProblemCreate {
                app_problem: None,
                errors: vec![apperr_coded(Some("message".into()), "INVALID", "String should have at least 3 characters".into())],
            });
        }
        if input.key.chars().count() < 3 {
            return Ok(GqlAppProblemCreate {
                app_problem: None,
                errors: vec![apperr_coded(Some("key".into()), "INVALID", "String should have at least 3 characters".into())],
            });
        }
        if input.key.chars().count() > 128 {
            return Ok(GqlAppProblemCreate {
                app_problem: None,
                errors: vec![apperr_coded(Some("key".into()), "INVALID", "String should have at most 128 characters".into())],
            });
        }
        if let Some(ct) = input.critical_threshold {
            if ct < 1 {
                return Ok(GqlAppProblemCreate {
                    app_problem: None,
                    errors: vec![apperr_coded(Some("criticalThreshold".into()), "INVALID", "criticalThreshold must be at least 1.".into())],
                });
            }
        }
        if let Some(ap) = input.aggregation_period {
            if ap < 0 {
                return Ok(GqlAppProblemCreate {
                    app_problem: None,
                    errors: vec![apperr_coded(Some("aggregationPeriod".into()), "INVALID", "aggregationPeriod must be non-negative.".into())],
                });
            }
        }
        match saleor_rustify_db::apps::create_problem(
            db, aid, &input.message, &input.key,
            input.critical_threshold, input.aggregation_period,
        ).await {
            Ok(pid) => Ok(GqlAppProblemCreate { app_problem: assemble_problem(db, pid).await?, errors: vec![] }),
            Err(e) => Ok(err(e.to_string())),
        }
    }

    /// Re-enable an app's sync webhooks (Django `appReenableSyncWebhooks`).
    async fn app_reenable_sync_webhooks(&self, ctx: &Context<'_>, #[graphql(name = "appId")] app_id: ID) -> Result<GqlAppReenableSyncWebhooks> {
        let _ = crate::account::require_perm(ctx, "manage_apps").await?;
        let g = ctx.data::<GqlContext>()?; let db = g.db()?;
        let aid = saleor_rustify_db::catalog::parse_gid(&app_id.0).unwrap_or(-1);
        match saleor_rustify_db::apps::reenable_sync_webhooks(db, aid).await {
            Ok(()) => Ok(GqlAppReenableSyncWebhooks { errors: vec![], app: mini_app(db, aid).await? }),
            Err(e) => Ok(GqlAppReenableSyncWebhooks { errors: vec![apperr(None, e.to_string())], app: None }),
        }
    }

    /// Update fields on the calling app (Saleor 3.23 `appSelfUpdate`).
    async fn app_self_update(
        &self,
        ctx: &Context<'_>,
        input: GqlAppSelfUpdateInput,
    ) -> Result<GqlAppSelfUpdate> {
        let g = ctx.data::<GqlContext>()?;
        let db = g.db()?;
        let aid = match crate::account::app_caller(ctx, db).await {
            Ok(a) => a,
            Err(_) => return Err(crate::common::permission_denied(&[])),
        };
        use sea_orm::{ActiveModelTrait, EntityTrait, Set};
        let row = saleor_rustify_db::entities::app_app::Entity::find_by_id(aid)
            .one(db)
            .await
            .map_err(|e| Error::new(e.to_string()))?;
        let Some(row) = row else {
            return Ok(GqlAppSelfUpdate {
                app: None,
                errors: vec![GqlAppSelfUpdateError {
                    field: None,
                    message: Some("App not found.".into()),
                    code: GqlAppSelfUpdateErrorCode::Invalid,
                }],
            });
        };
        if let Some(reason) = input.deprecation_reason {
            let trimmed = reason.trim();
            let new_val = if trimmed.is_empty() {
                None
            } else if trimmed.chars().count() > 2048 {
                let mut s: String = trimmed.chars().take(2047).collect();
                s.push('…');
                Some(s)
            } else {
                Some(trimmed.to_string())
            };
            let mut am: saleor_rustify_db::entities::app_app::ActiveModel = row.into();
            am.deprecation_reason = Set(new_val);
            if let Err(e) = am.update(db).await {
                return Ok(GqlAppSelfUpdate {
                    app: None,
                    errors: vec![GqlAppSelfUpdateError {
                        field: Some("deprecationReason".into()),
                        message: Some(e.to_string()),
                        code: GqlAppSelfUpdateErrorCode::GraphqlError,
                    }],
                });
            }
        }
        Ok(GqlAppSelfUpdate {
            app: mini_app(db, aid).await?,
            errors: vec![],
        })
    }
}

/// One installation row → payload.
async fn installation_row(db: &sea_orm::DatabaseConnection, jid: i32) -> Result<Option<gen::AppInstallation>, Error> {
    use sea_orm::EntityTrait;
    let row = saleor_rustify_db::entities::app_appinstallation::Entity::find_by_id(jid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    Ok(row.as_ref().map(installation_view))
}

/// Export payloads (dashboard-selected shapes; codegen missed these roots).
#[derive(SimpleObject, Clone)]
#[graphql(name = "ExportGiftCards")]
pub struct GqlExportGiftCards {
    #[graphql(name = "exportFile")]
    pub export_file: Option<gen::ExportFile>,
    pub errors: Vec<gen::ExportError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ExportVoucherCodes")]
pub struct GqlExportVoucherCodes {
    #[graphql(name = "exportFile")]
    pub export_file: Option<gen::ExportFile>,
    pub errors: Vec<gen::ExportError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ExportProducts")]
pub struct GqlExportProducts {
    #[graphql(name = "exportFile")]
    pub export_file: Option<gen::ExportFile>,
    pub errors: Vec<gen::ExportError>,
}

async fn load_export_events(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    export_file_id: i32,
) -> Vec<gen::ExportEvent> {
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QueryOrder};
    let rows = match saleor_rustify_db::entities::csv_exportevent::Entity::find()
        .filter(saleor_rustify_db::entities::csv_exportevent::Column::ExportFileId.eq(export_file_id))
        .order_by_asc(saleor_rustify_db::entities::csv_exportevent::Column::Date)
        .order_by_asc(saleor_rustify_db::entities::csv_exportevent::Column::Id)
        .all(db)
        .await
    {
        Ok(r) => r,
        Err(_) => return vec![],
    };
    let req_uid = crate::account::requester(ctx, db).await.ok().map(|(uid, _)| uid).filter(|&u| u > 0);
    let has_manage_staff = req_uid.is_some() && crate::account::require_perm(ctx, "manage_staff").await.is_ok();
    let can_see_app = crate::account::require_perm(ctx, "manage_apps").await.is_ok();
    let wants_event_user = ctx.look_ahead().field("events").field("user").exists();
    let mut out = Vec::with_capacity(rows.len());
    for (idx, e) in rows.into_iter().enumerate() {
        let ev_type = match e.r#type.as_str() {
            "export_pending" => gen::ExportEventsEnum::EXPORTPENDING,
            "export_success" => gen::ExportEventsEnum::EXPORTSUCCESS,
            "export_failed" => gen::ExportEventsEnum::EXPORTFAILED,
            "export_deleted" => gen::ExportEventsEnum::EXPORTDELETED,
            "exported_file_sent" => gen::ExportEventsEnum::EXPORTEDFILESENT,
            "export_failed_info_sent" => gen::ExportEventsEnum::EXPORTFAILEDINFOSENT,
            _ => gen::ExportEventsEnum::EXPORTPENDING,
        };
        let can_see_user = has_manage_staff || (req_uid.is_some() && e.user_id == req_uid);
        let user = if can_see_user {
            match e.user_id {
                Some(uid) => crate::account::assemble_user(db, uid, &uid.to_string()).await.ok(),
                None => None,
            }
        } else {
            if req_uid.is_none() && wants_event_user && e.user_id.is_some() {
                let err = crate::common::permission_denied(&["manage_staff", "owner"]);
                let mut se = err.into_server_error(ctx.item.pos);
                se.path.push(async_graphql::PathSegment::Field("exportFile".to_string()));
                se.path.push(async_graphql::PathSegment::Field("events".to_string()));
                se.path.push(async_graphql::PathSegment::Index(idx));
                se.path.push(async_graphql::PathSegment::Field("user".to_string()));
                ctx.add_error(se);
            }
            None
        };
        let app = if can_see_app {
            match e.app_id {
                Some(aid) => mini_app(db, aid).await.ok().flatten(),
                None => None,
            }
        } else {
            None
        };
        let message = e.parameters.get("message").and_then(|v| v.as_str()).map(|s| s.to_string()).unwrap_or_default();
        out.push(gen::ExportEvent {
            id: Some(ID(crate::common::gid("ExportEvent", e.id))),
            date: Some(e.date.with_timezone(&Utc)),
            r#type: Some(ev_type),
            user,
            app,
            message: Some(message),
        });
    }
    out
}

/// Export-file row → dashboard payload (url via the media mount).
async fn export_file_view(ctx: &Context<'_>, db: &sea_orm::DatabaseConnection, job: i32) -> Result<Option<gen::ExportFile>, Error> {
    use sea_orm::EntityTrait;
    let Some(r) = saleor_rustify_db::entities::csv_exportfile::Entity::find_by_id(job)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?
    else {
        return Ok(None);
    };
    let req_uid = crate::account::requester(ctx, db).await.ok().map(|(uid, _)| uid).filter(|&u| u > 0);
    let can_see_user = req_uid.is_some()
        && (r.user_id == req_uid || crate::account::require_perm(ctx, "manage_staff").await.is_ok());
    let user = if can_see_user {
        match r.user_id {
            Some(uid) => crate::account::assemble_user(db, uid, &uid.to_string()).await.ok(),
            None => None,
        }
    } else {
        if req_uid.is_none() && r.user_id.is_some() && ctx.look_ahead().field("user").exists() {
            let err = crate::common::permission_denied(&["manage_staff", "owner"]);
            let mut se = err.into_server_error(ctx.item.pos);
            se.path.push(async_graphql::PathSegment::Field("exportFile".to_string()));
            se.path.push(async_graphql::PathSegment::Field("user".to_string()));
            ctx.add_error(se);
        }
        None
    };
    let app = match r.app_id {
        Some(aid) => mini_app(db, aid).await.ok().flatten(),
        None => None,
    };
    let events = load_export_events(ctx, db, r.id).await;
    Ok(Some(gen::ExportFile {
        id: Some(ID(crate::common::gid("ExportFile", r.id))),
        status: Some(r.status.to_uppercase()),
        url: r.content_file.filter(|p| !p.is_empty()).map(|p| crate::common::media_url(&p)),
        created_at: Some(r.created_at.into()),
        updated_at: Some(r.updated_at.into()),
        user,
        app,
        events,
    }))
}

/// Object payload for dry-run (real ids + status, per object kind).
async fn dry_run_payload(
    ctx: &Context<'_>,
    db: &sea_orm::DatabaseConnection,
    gid: &str,
) -> std::result::Result<String, String> {
    use base64::Engine as _;
    let text = base64::engine::general_purpose::STANDARD
        .decode(gid)
        .ok()
        .and_then(|b| String::from_utf8(b).ok())
        .unwrap_or_default();
    let (kind, pk) = text.split_once(':').unwrap_or(("", ""));
    match kind {
        "Order" => {
            // Order payloads expose customer/amount data: require the order
            // permission before loading the row (dry-run itself needs manage_apps).
            crate::account::require_perm(ctx, "manage_orders")
                .await
                .map_err(|e| e.message)?;
            let oid = pk.parse::<uuid::Uuid>().map_err(|_| "bad order id".to_string())?;
            match saleor_rustify_db::order_store::get_order_rows(db, oid).await.map_err(|e| e.to_string())? {
                Some((h, _)) => Ok(serde_json::json!({
                    "id": gid, "number": h.number.to_string(), "status": h.status.to_uppercase(),
                    "user_email": h.user_email, "total_gross_amount": h.total_gross_amount.to_string(),
                    "currency": h.currency,
                }).to_string()),
                None => Err("order not found".to_string()),
            }
        }
        "Product" => Ok(serde_json::json!({"id": gid}).to_string()),
        "Checkout" => Ok(serde_json::json!({"id": gid}).to_string()),
        _ => Err(format!("dry run for {kind} is not supported")),
    }
}

fn apperr(field: Option<String>, message: String) -> gen::AppError {
    let code = crate::common::infer_error_code(&message).to_string();
    let field = field.or_else(|| crate::common::infer_error_field(&message));
    gen::AppError { field, message: Some(message), code: Some(code), permissions: vec![] }
}

fn apperr_coded(field: Option<String>, code: &str, message: String) -> gen::AppError {
    gen::AppError { field, message: Some(message), code: Some(code.to_string()), permissions: vec![] }
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AppProblemCreate")]
pub struct GqlAppProblemCreate {
    #[graphql(name = "appProblem")]
    pub app_problem: Option<gen::AppProblem>,
    pub errors: Vec<gen::AppError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AppReenableSyncWebhooks")]
pub struct GqlAppReenableSyncWebhooks {
    pub app: Option<gen::App>,
    pub errors: Vec<gen::AppError>,
}

/// App-problem row → node.
async fn assemble_problem(db: &sea_orm::DatabaseConnection, pid: i32) -> Result<Option<gen::AppProblem>, Error> {
    use sea_orm::EntityTrait;
    let r = saleor_rustify_db::entities::app_appproblem::Entity::find_by_id(pid)
        .one(db)
        .await
        .map_err(|e| Error::new(e.to_string()))?;
    Ok(r.map(|p| gen::AppProblem {
        id: Some(ID(crate::common::gid("AppProblem", p.id))),
        created_at: Some(p.created_at.into()),
        updated_at: Some(p.updated_at.into()),
        count: Some(p.count),
        is_critical: Some(p.is_critical),
        dismissed: Some(gen::AppProblemDismissed {
            by: None,
            user_email: p.dismissed_by_user_email.clone(),
            user_id: None,
        }),
        message: Some(p.message.clone()),
        key: Some(p.key.clone()),
    }))
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalNotificationTrigger")]
pub struct GqlExternalNotificationTrigger {
    pub errors: Vec<GqlExternalNotificationError>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "ExternalNotificationError")]
pub struct GqlExternalNotificationError {
    pub field: Option<String>,
    pub message: Option<String>,
    pub code: Option<String>,
}

#[derive(SimpleObject, Clone)]
#[graphql(name = "AppTokenVerify")]
pub struct GqlAppTokenVerify {
    pub valid: bool,
    pub errors: Vec<gen::AppError>,
}

/// App installation row → payload.
fn installation_view(r: &saleor_rustify_db::entities::app_appinstallation::Model) -> gen::AppInstallation {
    gen::AppInstallation {
        id: Some(ID(crate::common::gid("AppInstallation", r.id))),
        status: Some(r.status.to_uppercase()),
        message: r.message.clone(),
        app_name: Some(r.app_name.clone()),
        manifest_url: Some(r.manifest_url.clone()),
        brand: None,
    }
}

/// Manifest JSON → dashboard payload (permissions named by codename).
fn manifest_view(v: &serde_json::Value) -> gen::Manifest {
    let perms: Vec<crate::commerce::GqlPermission> = v
        .get("permissions")
        .and_then(|p| p.as_array())
        .map(|a| {
            a.iter()
                .filter_map(|x| x.as_str())
                .map(|c| crate::commerce::GqlPermission { code: c.to_string(), name: c.to_string() })
                .collect()
        })
        .unwrap_or_default();
    let exts: Vec<gen::AppManifestExtension> = v
        .get("extensions")
        .and_then(|p| p.as_array())
        .map(|a| {
            a.iter()
                .map(|x| gen::AppManifestExtension {
                    permissions: vec![],
                    label: x.get("label").and_then(|v| v.as_str()).map(|s| s.to_string()),
                    url: x.get("url").and_then(|v| v.as_str()).map(|s| s.to_string()),
                    mount_name: x.get("mount").and_then(|v| v.as_str()).map(|s| s.to_string()),
                    target_name: x.get("target").and_then(|v| v.as_str()).map(|s| s.to_string()),
                })
                .collect()
        })
        .unwrap_or_default();
    let s = |k: &str| v.get(k).and_then(|x| x.as_str()).map(|x| x.to_string());
    gen::Manifest {
        identifier: s("id").or_else(|| s("identifier")),
        version: s("version"),
        name: s("name"),
        about: s("about"),
        permissions: perms,
        app_url: s("appUrl"),
        token_target_url: s("tokenTargetUrl"),
        data_privacy: s("dataPrivacy"),
        data_privacy_url: s("dataPrivacyUrl"),
        homepage_url: s("homepageUrl"),
        support_url: s("supportUrl"),
        extensions: exts,
        brand: None,
        required_saleor_version: v
            .get("requiredSaleorVersion")
            .and_then(|x| x.as_str())
            .map(|c| GqlAppManifestRequiredSaleorVersion {
                constraint: c.to_string(),
                satisfied: true,
            }),
    }
}
