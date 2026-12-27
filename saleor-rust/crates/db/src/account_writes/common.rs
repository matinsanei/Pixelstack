//! Common guards and helpers for account writes.

use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect, Set,
};

use crate::{
    auth,
    entities::{account_group, account_user, account_user_groups, permission_permission},
    DbError, Result,
};

pub fn fail(msg: impl Into<String>) -> DbError {
    DbError::App(format!("account: {}", msg.into()))
}

/// Django `get_random_string(12)` for `jwt_token_key` (varchar(12)).
pub fn new_token_key() -> String {
    use rand::Rng;
    const ALPHABET: &[u8] = b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let mut rng = rand::thread_rng();
    (0..12).map(|_| ALPHABET[rng.gen_range(0..ALPHABET.len())] as char).collect()
}

/// Slim user identity for guards (never touches search_document).
pub struct Identity {
    pub is_staff: bool,
    pub is_superuser: bool,
}

pub async fn identity(db: &impl ConnectionTrait, uid: i32) -> Result<Option<Identity>> {
    Ok(account_user::Entity::find_by_id(uid)
        .select_only()
        .column(account_user::Column::IsStaff)
        .column(account_user::Column::IsSuperuser)
        .into_tuple::<(bool, bool)>()
        .one(db)
        .await?
        .map(|(is_staff, is_superuser)| Identity { is_staff, is_superuser }))
}

pub async fn email_taken(db: &impl ConnectionTrait, email: &str, except: Option<i32>) -> Result<bool> {
    let mut q = account_user::Entity::find()
        .select_only()
        .column(account_user::Column::Id)
        .filter(account_user::Column::Email.eq(email.to_lowercase()));
    if let Some(id) = except {
        q = q.filter(account_user::Column::Id.ne(id));
    }
    Ok(q.into_tuple::<i32>().one(db).await?.is_some())
}

/// Last-manageable guard: after removing `exclude` (deactivation, deletion,
/// or permission loss), is there still ≥1 active staffer with manage_staff?
/// Django: `get_not_manageable_permissions_when_deactivate_or_remove_users`.
pub async fn manageable_after_removal(
    db: &impl ConnectionTrait,
    exclude_user_id: Option<i32>,
) -> Result<bool> {
    let mut q = account_user::Entity::find()
        .select_only()
        .column(account_user::Column::Id)
        .filter(account_user::Column::IsStaff.eq(true))
        .filter(account_user::Column::IsActive.eq(true));
    if let Some(id) = exclude_user_id {
        q = q.filter(account_user::Column::Id.ne(id));
    }
    let ids: Vec<i32> = q.into_tuple::<i32>().all(db).await?;
    for id in ids {
        if auth::has_permission(db, id, "manage_staff").await.unwrap_or(false) {
            return Ok(true);
        }
    }
    Ok(false)
}

/// Build mapping: group_id -> (permission codenames, active user IDs).
async fn group_perms_and_active_users(
    db: &impl ConnectionTrait,
) -> Result<std::collections::HashMap<i32, (std::collections::HashSet<String>, std::collections::HashSet<i32>)>> {
    use sea_orm::{DatabaseBackend, Statement};
    let mut map: std::collections::HashMap<
        i32,
        (std::collections::HashSet<String>, std::collections::HashSet<i32>),
    > = std::collections::HashMap::new();
    let gids: Vec<i32> = account_group::Entity::find()
        .select_only()
        .column(account_group::Column::Id)
        .into_tuple::<i32>()
        .all(db)
        .await?;
    for gid in gids {
        map.entry(gid).or_default();
    }
    let perm_rows = db
        .query_all(Statement::from_string(
            DatabaseBackend::Postgres,
            "SELECT gp.group_id, p.codename \
             FROM account_group_permissions gp \
             JOIN permission_permission p ON p.id = gp.permission_id",
        ))
        .await?;
    for r in perm_rows {
        let gid: i32 = r.try_get("", "group_id")?;
        let code: String = r.try_get("", "codename")?;
        map.entry(gid).or_default().0.insert(code);
    }
    let user_rows = db
        .query_all(Statement::from_string(
            DatabaseBackend::Postgres,
            "SELECT ug.group_id, ug.user_id \
             FROM account_user_groups ug \
             JOIN account_user u ON u.id = ug.user_id \
             WHERE u.is_active = TRUE",
        ))
        .await?;
    for r in user_rows {
        let gid: i32 = r.try_get("", "group_id")?;
        let uid: i32 = r.try_get("", "user_id")?;
        map.entry(gid).or_default().1.insert(uid);
    }
    Ok(map)
}

/// Django `get_not_manageable_permissions_after_group_deleting`.
pub async fn not_manageable_permissions_after_group_delete(
    db: &impl ConnectionTrait,
    gid: i32,
) -> Result<Vec<String>> {
    let mut groups_data = group_perms_and_active_users(db).await?;
    let Some((mut remaining, _)) = groups_data.remove(&gid) else {
        return Ok(vec![]);
    };
    if remaining.is_empty() {
        return Ok(vec![]);
    }
    let mut manage_staff_users: std::collections::HashSet<i32> = std::collections::HashSet::new();
    for (perms, users) in groups_data.values() {
        if !users.is_empty() && perms.contains("manage_staff") {
            remaining.retain(|p| !perms.contains(p));
            manage_staff_users.extend(users.iter().copied());
        }
    }
    if remaining.is_empty() {
        return Ok(vec![]);
    }
    if !manage_staff_users.is_empty() {
        for (perms, users) in groups_data.values() {
            if users.iter().any(|u| manage_staff_users.contains(u)) {
                remaining.retain(|p| !perms.contains(p));
            }
        }
    }
    let mut out: Vec<String> = remaining.into_iter().collect();
    out.sort();
    Ok(out)
}

/// Django `get_not_manageable_permissions_when_deactivate_or_remove_users` (single user).
pub async fn not_manageable_permissions_after_user_removal(
    db: &impl ConnectionTrait,
    target_uid: i32,
) -> Result<Vec<String>> {
    if !auth::has_permission(db, target_uid, "manage_staff").await.unwrap_or(false) {
        return Ok(vec![]);
    }
    let mut remaining: std::collections::HashSet<String> =
        user_perm_codes(db, target_uid).await?.into_iter().collect();
    if remaining.is_empty() {
        return Ok(vec![]);
    }
    let groups_data = group_perms_and_active_users(db).await?;
    let mut manage_staff_users: std::collections::HashSet<i32> = std::collections::HashSet::new();
    for (perms, users) in groups_data.values() {
        if !users.is_empty() && perms.contains("manage_staff") {
            manage_staff_users.extend(users.iter().copied());
        }
    }
    manage_staff_users.remove(&target_uid);
    if !manage_staff_users.is_empty() {
        for (perms, users) in groups_data.values() {
            if users.iter().any(|u| manage_staff_users.contains(u)) {
                remaining.retain(|p| !perms.contains(p));
            }
        }
    }
    let mut out: Vec<String> = remaining.into_iter().collect();
    out.sort();
    Ok(out)
}

/// Django `can_user_manage_group_channels`.
pub async fn can_manage_group_channels(
    db: &impl ConnectionTrait,
    req_id: i32,
    gid: i32,
) -> Result<bool> {
    use sea_orm::{DatabaseBackend, Statement};
    let req = identity(db, req_id).await?.ok_or_else(|| fail("requester not found"))?;
    if req.is_superuser {
        return Ok(true);
    }
    let req_groups = db
        .query_all(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            "SELECT g.id, g.restricted_access_to_channels \
             FROM account_user_groups ug \
             JOIN account_group g ON g.id = ug.group_id \
             WHERE ug.user_id = $1",
            [req_id.into()],
        ))
        .await?;
    // Users with no groups or any unrestricted group can access all channels.
    if req_groups.is_empty()
        || req_groups
            .iter()
            .any(|r| !r.try_get::<bool>("", "restricted_access_to_channels").unwrap_or(true))
    {
        return Ok(true);
    }
    let req_gids: Vec<i32> = req_groups
        .iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect();
    let ph = (1..=req_gids.len())
        .map(|i| format!("${i}"))
        .collect::<Vec<_>>()
        .join(", ");
    let params: Vec<sea_orm::Value> = req_gids.into_iter().map(Into::into).collect();
    let accessible: std::collections::HashSet<i32> = db
        .query_all(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            format!("SELECT DISTINCT channel_id FROM account_group_channels WHERE group_id IN ({ph})"),
            params,
        ))
        .await?
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "channel_id").ok())
        .collect();

    let restricted: Option<bool> = account_group::Entity::find_by_id(gid)
        .select_only()
        .column(account_group::Column::RestrictedAccessToChannels)
        .into_tuple::<bool>()
        .one(db)
        .await?;
    let Some(is_restricted) = restricted else {
        return Ok(false);
    };
    let group_channels: std::collections::HashSet<i32> = if is_restricted {
        crate::entities::account_group_channels::Entity::find()
            .select_only()
            .column(crate::entities::account_group_channels::Column::ChannelId)
            .filter(crate::entities::account_group_channels::Column::GroupId.eq(gid))
            .into_tuple::<i32>()
            .all(db)
            .await?
            .into_iter()
            .collect()
    } else {
        crate::entities::channel_channel::Entity::find()
            .select_only()
            .column(crate::entities::channel_channel::Column::Id)
            .into_tuple::<i32>()
            .all(db)
            .await?
            .into_iter()
            .collect()
    };
    Ok(group_channels.is_subset(&accessible))
}

/// Default customer type ID (`WHERE is_default = TRUE`), if seeded.
pub async fn default_customer_type_id(db: &impl ConnectionTrait) -> Result<Option<i32>> {
    Ok(crate::entities::account_customertype::Entity::find()
        .select_only()
        .column(crate::entities::account_customertype::Column::Id)
        .filter(crate::entities::account_customertype::Column::IsDefault.eq(true))
        .into_tuple::<i32>()
        .one(db)
        .await?)
}

/// Recompute `account_user.search_vector` from identity fields and all linked
/// or default addresses (Django `update_user_search_vector` parity).
pub async fn update_user_search_vector(db: &impl ConnectionTrait, uid: i32) -> Result<()> {
    use sea_orm::{DatabaseBackend, Statement};
    if db.get_database_backend() != DatabaseBackend::Postgres {
        return Ok(());
    }
    db.execute(Statement::from_sql_and_values(
        DatabaseBackend::Postgres,
        "UPDATE account_user u \
         SET search_vector = to_tsvector( \
             'simple', \
             COALESCE(u.email, '') || ' ' || \
             COALESCE(u.first_name, '') || ' ' || \
             COALESCE(u.last_name, '') || ' ' || \
             COALESCE(( \
                 SELECT string_agg( \
                     COALESCE(a.first_name, '') || ' ' || \
                     COALESCE(a.last_name, '') || ' ' || \
                     COALESCE(a.city, '') || ' ' || \
                     COALESCE(a.country, '') || ' ' || \
                     COALESCE(a.street_address_1, '') || ' ' || \
                     COALESCE(a.postal_code, '') || ' ' || \
                     COALESCE(a.company_name, '') || ' ' || \
                     COALESCE(a.phone, ''), \
                     ' ' \
                 ) \
                 FROM account_address a \
                 WHERE a.id = u.default_shipping_address_id \
                    OR a.id = u.default_billing_address_id \
                    OR EXISTS ( \
                        SELECT 1 FROM account_user_addresses ua \
                        WHERE ua.user_id = u.id AND ua.address_id = a.id \
                    ) \
             ), '') \
         ) \
         WHERE u.id = $1",
        [uid.into()],
    ))
    .await?;
    Ok(())
}

/// Check channel access when creating a permission group (Django `PermissionGroupCreate`).
/// Returns `Ok(Ok(()))` if allowed, or `Ok(Err((field, message)))` if out of scope.
pub async fn check_group_create_channels(
    db: &impl ConnectionTrait,
    req_id: i32,
    restricted: bool,
    channel_ids: &[i32],
) -> Result<std::result::Result<(), (String, String)>> {
    use sea_orm::{DatabaseBackend, Statement};
    let req = identity(db, req_id).await?.ok_or_else(|| fail("requester not found"))?;
    if req.is_superuser {
        return Ok(Ok(()));
    }
    let req_groups = db
        .query_all(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            "SELECT g.id, g.restricted_access_to_channels \
             FROM account_user_groups ug \
             JOIN account_group g ON g.id = ug.group_id \
             WHERE ug.user_id = $1",
            [req_id.into()],
        ))
        .await?;
    if req_groups.is_empty()
        || req_groups
            .iter()
            .any(|r| !r.try_get::<bool>("", "restricted_access_to_channels").unwrap_or(true))
    {
        return Ok(Ok(()));
    }
    if !restricted {
        return Ok(Err((
            "restrictedAccessToChannels".to_string(),
            "You can't create a group with unrestricted access to channels.".to_string(),
        )));
    }
    let req_gids: Vec<i32> = req_groups
        .iter()
        .filter_map(|r| r.try_get::<i32>("", "id").ok())
        .collect();
    let ph = (1..=req_gids.len())
        .map(|i| format!("${i}"))
        .collect::<Vec<_>>()
        .join(", ");
    let params: Vec<sea_orm::Value> = req_gids.into_iter().map(Into::into).collect();
    let accessible: std::collections::HashSet<i32> = db
        .query_all(Statement::from_sql_and_values(
            DatabaseBackend::Postgres,
            format!("SELECT DISTINCT channel_id FROM account_group_channels WHERE group_id IN ({ph})"),
            params,
        ))
        .await?
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "channel_id").ok())
        .collect();
    if channel_ids.iter().any(|cid| !accessible.contains(cid)) {
        return Ok(Err((
            "addChannels".to_string(),
            "You can't add channel that is out of your scope.".to_string(),
        )));
    }
    Ok(Ok(()))
}

/// Out-of-scope guard for non-superusers (Django `get_out_of_scope_users`):
/// a staffer can only manage users whose permissions ⊆ their own.
pub async fn in_scope(db: &impl ConnectionTrait, req_id: i32, target_id: i32) -> Result<bool> {
    let req = identity(db, req_id).await?.ok_or_else(|| fail("requester not found"))?;
    if req.is_superuser {
        return Ok(true);
    }
    let tgt = identity(db, target_id).await?.ok_or_else(|| fail("user not found"))?;
    if tgt.is_superuser {
        return Ok(false);
    }
    let want = user_perm_codes(db, target_id).await?;
    if want.is_empty() {
        return Ok(true);
    }
    let req_perms: std::collections::HashSet<String> =
        user_perm_codes(db, req_id).await?.into_iter().collect();
    Ok(want.iter().all(|code| req_perms.contains(code)))
}

pub async fn user_perm_codes(db: &impl ConnectionTrait, uid: i32) -> Result<Vec<String>> {
    use crate::entities::{account_group_permissions, account_user_user_permissions};
    let mut pids: Vec<i32> = account_user_user_permissions::Entity::find()
        .select_only()
        .column(account_user_user_permissions::Column::PermissionId)
        .filter(account_user_user_permissions::Column::UserId.eq(uid))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    let gids: Vec<i32> = account_user_groups::Entity::find()
        .select_only()
        .column(account_user_groups::Column::GroupId)
        .filter(account_user_groups::Column::UserId.eq(uid))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    if !gids.is_empty() {
        let mut gp: Vec<i32> = account_group_permissions::Entity::find()
            .select_only()
            .column(account_group_permissions::Column::PermissionId)
            .filter(account_group_permissions::Column::GroupId.is_in(gids))
            .into_tuple::<i32>()
            .all(db)
            .await?;
        pids.append(&mut gp);
    }
    pids.sort();
    pids.dedup();
    let mut codes = vec![];
    for pid in pids {
        if let Some(p) = permission_permission::Entity::find_by_id(pid).one(db).await? {
            codes.push(p.codename);
        }
    }
    Ok(codes)
}

pub async fn perm_id(db: &impl ConnectionTrait, codename: &str) -> Result<Option<i32>> {
    Ok(permission_permission::Entity::find()
        .select_only()
        .column(permission_permission::Column::Id)
        .filter(permission_permission::Column::Codename.eq(codename))
        .into_tuple::<i32>()
        .one(db)
        .await?)
}

/// Replace a user's direct permissions and/or group memberships.
/// Only the fields supplied as `Some(...)` are replaced; `None` preserves existing grants.
pub async fn set_grants(
    db: &impl ConnectionTrait,
    user_id: i32,
    group_ids: Option<&[i32]>,
    perm_codenames: Option<&[String]>,
) -> Result<()> {
    use crate::entities::{account_user_groups, account_user_user_permissions};
    let mut unique_gids = vec![];
    if let Some(gids) = group_ids {
        // Groups must exist (Django validates).
        let mut seen_gids = std::collections::HashSet::new();
        for gid in gids {
            if seen_gids.insert(*gid) {
                let ok = account_group::Entity::find_by_id(*gid)
                    .select_only()
                    .column(account_group::Column::Id)
                    .into_tuple::<i32>()
                    .one(db)
                    .await?
                    .is_some();
                if !ok {
                    return Err(fail(format!("permission group {gid} not found")));
                }
                unique_gids.push(*gid);
            }
        }
    }
    let mut pids = vec![];
    if let Some(codes) = perm_codenames {
        let mut seen_pids = std::collections::HashSet::new();
        for code in codes {
            let Some(pid) = perm_id(db, code).await? else {
                return Err(fail(format!("unknown permission {code}")));
            };
            if seen_pids.insert(pid) {
                pids.push(pid);
            }
        }
    }
    if group_ids.is_some() {
        account_user_groups::Entity::delete_many()
            .filter(account_user_groups::Column::UserId.eq(user_id))
            .exec(db)
            .await?;
        for gid in unique_gids {
            account_user_groups::ActiveModel {
                user_id: Set(user_id),
                group_id: Set(gid),
                ..Default::default()
            }
            .insert(db)
            .await?;
        }
    }
    if perm_codenames.is_some() {
        account_user_user_permissions::Entity::delete_many()
            .filter(account_user_user_permissions::Column::UserId.eq(user_id))
            .exec(db)
            .await?;
        for pid in pids {
            account_user_user_permissions::ActiveModel {
                user_id: Set(user_id),
                permission_id: Set(pid),
                ..Default::default()
            }
            .insert(db)
            .await?;
        }
    }
    Ok(())
}
