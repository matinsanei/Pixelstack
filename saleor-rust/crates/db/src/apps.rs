//! Saleor Apps (extensions) on Django's `app_*` tables.
//!
//! Mirrors `saleor/app/models.py` + `saleor/graphql/app/mutations/`:
//! - app tokens are shown once and stored **hashed** (`pbkdf2_sha256`,
//!   Django's `make_password`); verification filters by `token_last_4` and
//!   `check_password`s the candidates — exactly `AppTokenVerify`;
//! - only `is_active` apps whose `removed_at` is null authenticate;
//! - permissions resolve through `app_app_permissions` to codenames, the
//!   same strings staff checks use (`manage_orders`, `manage_gift_card`…).

use rand::Rng;
use saleor_rustify_core::auth::{self, PasswordCheck};
use sea_orm::{
    ActiveModelTrait, ColumnTrait, EntityTrait, QueryFilter, QuerySelect, Set,
};
use uuid::Uuid;

use crate::{
    entities::{
        app_app, app_app_permissions, app_appinstallation, app_appproblem, app_apptoken,
        permission_permission,
    },
    DbError, Result,
};

/// oauthlib's `generate_token` default: 30 urlsafe-ish chars. We use
/// alphanumerics (same alphabet as Django's random strings).
fn generate_token() -> String {
    const ALPHABET: &[u8] = b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let mut rng = rand::thread_rng();
    (0..30)
        .map(|_| ALPHABET[rng.gen_range(0..ALPHABET.len())] as char)
        .collect()
}

#[derive(Debug)]
pub struct AppTokenView {
    pub token_id: i32,
    pub app_id: i32,
    pub app_name: String,
}

/// Register a minimal third-party app row (test/extension bootstrap).
/// Returns the app id. Callers own cleanup.
pub async fn create_app(
    db: &(impl sea_orm::ConnectionTrait + sea_orm::TransactionTrait),
    name: &str,
    permissions: &[&str],
) -> Result<i32> {
    use chrono::Utc;
    use serde_json::json;
        let txn = db.begin().await?;
    let row = app_app::ActiveModel {
        private_metadata: Set(json!({})),
        metadata: Set(json!({})),
        name: Set(name.to_string()),
        created_at: Set(Utc::now().into()),
        is_active: Set(true),
        identifier: Set(format!("test.{}", Uuid::new_v4())),
        r#type: Set("thirdparty".to_string()),
        is_installed: Set(true),
        uuid: Set(Uuid::new_v4()),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    let mut seen = std::collections::HashSet::new();
    for codename in permissions {
        if !seen.insert(*codename) {
            continue;
        }
        if let Some(perm) = permission_permission::Entity::find()
            .filter(permission_permission::Column::Codename.eq(*codename))
            .one(&txn)
            .await?
        {
            app_app_permissions::ActiveModel {
                app_id: Set(row.id),
                permission_id: Set(perm.id),
                ..Default::default()
            }
            .insert(&txn)
            .await?;
        }
    }
    txn.commit().await?;
    Ok(row.id)
}

/// Delete an app row with its tokens and permission grants (test cleanup).
pub async fn delete_app(db: &impl sea_orm::ConnectionTrait, app_id: i32) -> Result<()> {
    app_apptoken::Entity::delete_many()
        .filter(app_apptoken::Column::AppId.eq(app_id))
        .exec(db)
        .await?;
    app_app_permissions::Entity::delete_many()
        .filter(app_app_permissions::Column::AppId.eq(app_id))
        .exec(db)
        .await?;
    app_app::Entity::delete_by_id(app_id).exec(db).await?;
    Ok(())
}

/// Soft-delete an app (Saleor `appDelete`): sets `removed_at = NOW()` and
/// `is_active = false`. Returns `Ok(false)` if missing or already removed.
pub async fn soft_delete_app(db: &impl sea_orm::ConnectionTrait, app_id: i32) -> Result<bool> {
    let Some(app) = app_app::Entity::find_by_id(app_id).one(db).await? else {
        return Ok(false);
    };
    if app.removed_at.is_some() {
        return Ok(false);
    }
    let mut am: app_app::ActiveModel = app.into();
    am.removed_at = Set(Some(chrono::Utc::now().into()));
    am.is_active = Set(false);
    am.update(db).await?;
    Ok(true)
}

/// Mint an app token. Returns `(token_id, raw_token)` — the raw value is
/// never stored (only its hash + last 4), so it must be shown once.
pub async fn create_app_token(
    db: &impl sea_orm::ConnectionTrait,
    app_id: i32,
    name: &str,
) -> Result<(i32, String)> {
    let app = app_app::Entity::find_by_id(app_id)
        .one(db)
        .await?
        .ok_or_else(|| DbError::App(format!("app {app_id} not found")))?;
    if app.removed_at.is_some() {
        return Err(DbError::App(format!("app {app_id} not found")));
    }
    if !app.is_active {
        return Err(DbError::App(format!("app {app_id} is not active")));
    }
    let raw = generate_token();
    let row = app_apptoken::ActiveModel {
        name: Set(name.to_string()),
        auth_token: Set(auth::hash_password(&raw)),
        app_id: Set(app_id),
        token_last_4: Set(raw[raw.len() - 4..].to_string()),
        ..Default::default()
    }
    .insert(db)
    .await?;
    Ok((row.id, raw))
}

/// Verify a raw app token (`AppTokenVerify`).
pub async fn verify_app_token(
    db: &impl sea_orm::ConnectionTrait,
    raw: &str,
) -> Result<Option<AppTokenView>> {
    if raw.len() < 4 {
        return Ok(None);
    }
    let last4 = &raw[raw.len() - 4..];
    let candidates = app_apptoken::Entity::find()
        .filter(app_apptoken::Column::TokenLast4.eq(last4))
        .all(db)
        .await?;
    for tok in candidates {
        if !matches!(auth::verify_password(raw, &tok.auth_token), PasswordCheck::Ok) {
            continue;
        }
        let Some(app) = app_app::Entity::find_by_id(tok.app_id).one(db).await? else {
            continue;
        };
        if !app.is_active || app.removed_at.is_some() {
            continue;
        }
        return Ok(Some(AppTokenView {
            token_id: tok.id,
            app_id: app.id,
            app_name: app.name,
        }));
    }
    Ok(None)
}

/// Revoke (delete) an app token.
pub async fn revoke_app_token(
    db: &impl sea_orm::ConnectionTrait,
    token_id: i32,
) -> Result<bool> {
    let res = app_apptoken::Entity::delete_by_id(token_id).exec(db).await?;
    Ok(res.rows_affected > 0)
}

/// Permission codenames granted to an app.
pub async fn app_permissions(
    db: &impl sea_orm::ConnectionTrait,
    app_id: i32,
) -> Result<Vec<String>> {
    let perm_ids: Vec<i32> = app_app_permissions::Entity::find()
        .select_only()
        .column(app_app_permissions::Column::PermissionId)
        .filter(app_app_permissions::Column::AppId.eq(app_id))
        .into_tuple()
        .all(db)
        .await?;
    if perm_ids.is_empty() {
        return Ok(vec![]);
    }
    Ok(permission_permission::Entity::find()
        .select_only()
        .column(permission_permission::Column::Codename)
        .filter(permission_permission::Column::Id.is_in(perm_ids))
        .into_tuple()
        .all(db)
        .await?)
}

/// Staff-side view for the access layer: id, superuser/staff flags,
/// and the live `jwt_token_key` for revocation checks.
pub struct StaffIdentity {
    pub id: i32,
    pub email: String,
    pub is_staff: bool,
    pub is_superuser: bool,
    pub is_active: bool,
    pub jwt_token_key: String,
}

pub async fn staff_identity(
    db: &impl sea_orm::ConnectionTrait,
    user_id: i32,
) -> Result<Option<StaffIdentity>> {
    use crate::entities::account_user;
    let row: Option<(i32, String, bool, bool, bool, String)> =
        account_user::Entity::find_by_id(user_id)
            .select_only()
            .column(account_user::Column::Id)
            .column(account_user::Column::Email)
            .column(account_user::Column::IsStaff)
            .column(account_user::Column::IsSuperuser)
            .column(account_user::Column::IsActive)
            .column(account_user::Column::JwtTokenKey)
            .into_tuple()
            .one(db)
            .await?;
    Ok(row.map(|(id, email, is_staff, is_superuser, is_active, jwt_token_key)| {
        StaffIdentity { id, email, is_staff, is_superuser, is_active, jwt_token_key }
    }))
}

/// Update an app's name/identifier/permissions (Django `appUpdate`).
pub async fn update_app(
    db: &(impl sea_orm::ConnectionTrait + sea_orm::TransactionTrait),
    app_id: i32,
    name: Option<String>,
    identifier: Option<String>,
    permissions: Option<Vec<String>>,
) -> Result<()> {
        let txn = db.begin().await?;
    let app = app_app::Entity::find_by_id(app_id)
        .one(&txn)
        .await?
        .ok_or_else(|| DbError::App(format!("app {app_id} not found")))?;
    let mut am: app_app::ActiveModel = app.into();
    if let Some(n) = name {
        if n.trim().is_empty() {
            return Err(DbError::App("app name cannot be empty".into()));
        }
        am.name = Set(n.trim().to_string());
    }
    if let Some(i) = identifier.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) {
        am.identifier = Set(i);
    }
    am.update(&txn).await?;
    if let Some(perms) = permissions {
        app_app_permissions::Entity::delete_many()
            .filter(app_app_permissions::Column::AppId.eq(app_id))
            .exec(&txn)
            .await?;
        // Dedupe: a codename submitted twice would insert the same
        // (app_id, permission_id) pair twice and the second insert fails,
        // which used to drop the remaining grants in the same call.
        let mut seen = std::collections::HashSet::new();
        for codename in perms {
            if !seen.insert(codename.clone()) {
                continue;
            }
            if let Some(perm) = permission_permission::Entity::find()
                .filter(permission_permission::Column::Codename.eq(codename))
                .one(&txn)
                .await?
            {
                app_app_permissions::ActiveModel {
                    app_id: Set(app_id),
                    permission_id: Set(perm.id),
                    ..Default::default()
                }
                .insert(&txn)
                .await?;
            }
        }
    }
    txn.commit().await?;
    Ok(())
}

/// Activate/deactivate (Django `appActivate/Deactivate`).
pub async fn set_app_active(db: &impl sea_orm::ConnectionTrait, app_id: i32, active: bool) -> Result<()> {
    let app = app_app::Entity::find_by_id(app_id)
        .one(db)
        .await?
        .ok_or_else(|| DbError::App(format!("app {app_id} not found")))?;
    if app.removed_at.is_some() {
        return Err(DbError::App(format!("app {app_id} not found")));
    }
    let mut am: app_app::ActiveModel = app.into();
    am.is_active = Set(active);
    am.update(db).await?;
    Ok(())
}

#[derive(Debug)]
pub struct InstallationView {
    pub id: i32,
    pub status: String,
    pub message: Option<String>,
    pub app_name: String,
    pub manifest_url: String,
}

/// Open an installation job (Django `appInstall` creates the job row).
pub async fn open_installation(
    db: &impl sea_orm::ConnectionTrait,
    app_name: &str,
    manifest_url: &str,
) -> Result<i32> {
    use chrono::Utc;
    let row = app_appinstallation::ActiveModel {
        status: Set("pending".to_string()),
        message: Set(None),
        created_at: Set(Utc::now().into()),
        updated_at: Set(Utc::now().into()),
        app_name: Set(app_name.to_string()),
        manifest_url: Set(manifest_url.to_string()),
        uuid: Set(Uuid::new_v4()),
        brand_logo_default: Set(None),
        ..Default::default()
    }
    .insert(db)
    .await?;
    Ok(row.id)
}

/// Mark an installation finished/failed.
pub async fn finish_installation(
    db: &impl sea_orm::ConnectionTrait,
    id: i32,
    status: &str,
    message: Option<String>,
) -> Result<()> {
    use chrono::Utc;
    let row = app_appinstallation::Entity::find_by_id(id)
        .one(db)
        .await?
        .ok_or_else(|| DbError::App(format!("installation {id} not found")))?;
    let mut am: app_appinstallation::ActiveModel = row.into();
    am.status = Set(status.to_string());
    am.message = Set(message);
    am.updated_at = Set(Utc::now().into());
    am.update(db).await?;
    Ok(())
}

/// Delete a failed installation (Django `appDeleteFailedInstallation`).
pub async fn delete_failed_installation(
    db: &(impl sea_orm::ConnectionTrait + sea_orm::TransactionTrait),
    id: i32,
) -> Result<InstallationView> {
    use crate::entities::app_appinstallation_permissions;
    let txn = db.begin().await?;
    let row = app_appinstallation::Entity::find_by_id(id)
        .one(&txn)
        .await?
        .ok_or_else(|| DbError::App(format!("installation {id} not found")))?;
    if row.status != "failed" {
        txn.rollback().await?;
        return Err(DbError::App("only failed installations can be deleted".into()));
    }
    let view = InstallationView {
        id: row.id,
        status: row.status.clone(),
        message: row.message.clone(),
        app_name: row.app_name.clone(),
        manifest_url: row.manifest_url.clone(),
    };
    app_appinstallation_permissions::Entity::delete_many()
        .filter(app_appinstallation_permissions::Column::AppinstallationId.eq(id))
        .exec(&txn)
        .await?;
    let am: app_appinstallation::ActiveModel = row.into();
    am.delete(&txn).await?;
    txn.commit().await?;
    Ok(view)
}

/// Dismiss problems (Django `appProblemDismiss`): by ids, by keys, or all
/// of an app's. When `app_id` is `Some`, ALL id/key filters are strictly
/// scoped to that app so callers cannot dismiss another app's problems.
/// Staff identity is recorded when `dismissed_by` is provided.
pub async fn dismiss_problems(
    db: &impl sea_orm::ConnectionTrait,
    ids: &[i32],
    keys: &[String],
    app_id: Option<i32>,
    dismissed_by: Option<(i32, String)>,
) -> Result<i32> {
    use chrono::Utc;
    let now = Utc::now();
    let mut seen = std::collections::HashSet::new();
    let mut mark_ids = Vec::new();
    for id in ids {
        let mut q = app_appproblem::Entity::find().filter(app_appproblem::Column::Id.eq(*id));
        if let Some(aid) = app_id {
            q = q.filter(app_appproblem::Column::AppId.eq(aid));
        }
        if let Some(row) = q.one(db).await? {
            if seen.insert(row.id) {
                mark_ids.push(row);
            }
        }
    }
    if !keys.is_empty() {
        let mut q = app_appproblem::Entity::find()
            .filter(app_appproblem::Column::Key.is_in(keys.to_vec()));
        if let Some(aid) = app_id {
            q = q.filter(app_appproblem::Column::AppId.eq(aid));
        }
        for row in q.all(db).await? {
            if seen.insert(row.id) {
                mark_ids.push(row);
            }
        }
    }
    let mut n = 0;
    for row in mark_ids {
        if row.dismissed {
            continue;
        }
        let mut am: app_appproblem::ActiveModel = row.into();
        am.dismissed = Set(true);
        am.updated_at = Set(now.into());
        if let Some((uid, ref email)) = dismissed_by {
            am.dismissed_by_user_id = Set(Some(uid));
            am.dismissed_by_user_email = Set(Some(email.clone()));
        }
        am.update(db).await?;
        n += 1;
    }
    Ok(n)
}

/// Record an app problem (Django `appProblemCreate`): locks the parent app row
/// in a transaction and aggregates non-dismissed problems sharing `(app_id, key)`
/// within `aggregation_period` minutes (default 60; 0 disables aggregation).
pub async fn create_problem(
    db: &(impl sea_orm::ConnectionTrait + sea_orm::TransactionTrait),
    app_id: i32,
    message: &str,
    key: &str,
    critical_threshold: Option<i32>,
    aggregation_period: Option<i32>,
) -> Result<i32> {
    use chrono::{Duration, Utc};
    use sea_orm::{ConnectionTrait, QueryOrder, Statement};
    let txn = db.begin().await?;
    // Serialize all problem writes for this app (Saleor `app_qs_select_for_update`).
    let exists = txn
        .query_one(Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT id FROM app_app WHERE id = $1 FOR UPDATE",
            [app_id.into()],
        ))
        .await?;
    if exists.is_none() {
        return Err(DbError::App(format!("app {app_id} not found")));
    }
    let msg = if message.chars().count() > 2048 {
        let mut s: String = message.chars().take(2045).collect();
        s.push_str("...");
        s
    } else {
        message.to_string()
    };
    let now = Utc::now();
    let period = aggregation_period.unwrap_or(60);
    if period > 0 {
        let cutoff = now - Duration::minutes(i64::from(period));
        if let Some(existing) = app_appproblem::Entity::find()
            .filter(app_appproblem::Column::AppId.eq(app_id))
            .filter(app_appproblem::Column::Key.eq(key))
            .filter(app_appproblem::Column::Dismissed.eq(false))
            .order_by_desc(app_appproblem::Column::UpdatedAt)
            .one(&txn)
            .await?
        {
            if existing.updated_at >= cutoff.fixed_offset() {
                let new_count = existing.count + 1;
                let is_critical = critical_threshold.is_some_and(|t| new_count >= t);
                let pid = existing.id;
                let mut am: app_appproblem::ActiveModel = existing.into();
                am.count = Set(new_count);
                am.message = Set(msg);
                am.is_critical = Set(is_critical);
                am.updated_at = Set(now.into());
                am.update(&txn).await?;
                txn.commit().await?;
                return Ok(pid);
            }
        }
    }
    let is_critical = critical_threshold.is_some_and(|t| 1 >= t);
    let row = app_appproblem::ActiveModel {
        created_at: Set(now.into()),
        updated_at: Set(now.into()),
        message: Set(msg),
        key: Set(key.to_string()),
        count: Set(1),
        is_critical: Set(is_critical),
        dismissed: Set(false),
        dismissed_by_user_email: Set(None),
        app_id: Set(app_id),
        dismissed_by_user_id: Set(None),
        ..Default::default()
    }
    .insert(&txn)
    .await?;
    txn.commit().await?;
    Ok(row.id)
}

/// Re-enable an app's webhooks (Django `appReenableSyncWebhooks`): flip
/// every inactive hook of the app back on (Django targets sync ones that
/// the circuit breaker disabled; without breaker state, all inactive).
pub async fn reenable_sync_webhooks(db: &impl sea_orm::ConnectionTrait, app_id: i32) -> Result<()> {
    use crate::entities::webhook_webhook;
    if app_app::Entity::find_by_id(app_id).one(db).await?.is_none() {
        return Err(DbError::App(format!("app {app_id} not found")));
    }
    let rows = webhook_webhook::Entity::find()
        .filter(webhook_webhook::Column::AppId.eq(app_id))
        .filter(webhook_webhook::Column::IsActive.eq(false))
        .all(db)
        .await?;
    for w in rows {
        let mut am: webhook_webhook::ActiveModel = w.into();
        am.is_active = Set(true);
        am.update(db).await?;
    }
    Ok(())
}
