//! Staff and customer user CRUD, activation, passwords, and lifecycles.

use chrono::Utc;
use sea_orm::{
    ActiveModelTrait, ColumnTrait, ConnectionTrait, DatabaseConnection, EntityTrait,
    QueryFilter, QuerySelect, Set, TransactionTrait,
};
use serde_json::json;
use uuid::Uuid;

use super::common::{
    default_customer_type_id, email_taken, fail, identity, in_scope, manageable_after_removal,
    new_token_key, not_manageable_permissions_after_user_removal, set_grants,
    update_user_search_vector, user_perm_codes,
};
use super::event::log_event;
use crate::{
    entities::{
        account_address, account_customerevent, account_user, account_user_addresses,
    },
    Result,
};

pub struct NewUser {
    pub email: String,
    pub first_name: String,
    pub last_name: String,
    pub is_active: bool,
    pub note: Option<String>,
    pub language_code: Option<String>,
    pub group_ids: Vec<i32>,
    pub permissions: Vec<String>,
    pub metadata: Option<serde_json::Value>,
    pub private_metadata: Option<serde_json::Value>,
    pub external_reference: Option<String>,
    pub customer_type_id: Option<i32>,
    pub is_confirmed: bool,
}

/// Merge incoming metadata keys over the stored object (Django
/// `update_metadata`: key-wise merge, never a wipe).
fn merge_meta(cur: &serde_json::Value, upd: &Option<serde_json::Value>) -> Option<serde_json::Value> {
    let upd = upd.as_ref()?;
    let mut base = cur.as_object().cloned().unwrap_or_default();
    if let Some(u) = upd.as_object() {
        for (k, v) in u {
            base.insert(k.clone(), v.clone());
        }
    }
    Some(serde_json::Value::Object(base))
}

/// Create a staff user (Django `StaffCreate`: forces `is_staff`, random
/// unusable password — login only after `setPassword`; out-of-scope users
/// rejected for non-superusers).
pub async fn create_staff(
    db: &DatabaseConnection,
    req_id: i32,
    input: &NewUser,
) -> Result<i32> {
    let email = input.email.trim().to_lowercase();
    if email.is_empty() || !email.contains('@') {
        return Err(fail("valid email is required"));
    }
    if email_taken(db, &email, None).await? {
        return Err(fail("a user with this email already exists"));
    }
    if let Some(ref ext) = input.external_reference {
        let exists = account_user::Entity::find()
            .filter(account_user::Column::ExternalReference.eq(ext.clone()))
            .one(db)
            .await?
            .is_some();
        if exists {
            return Err(fail("User with this External reference already exists."));
        }
    }
    let txn = db.begin().await?;
    let resolved_ct = match input.customer_type_id {
        Some(ct) => Some(ct),
        None => default_customer_type_id(&txn).await?,
    };
    // Unusable password marker (Django `set_unusable_password`): the hash
    // can never verify, so the account is login-dead until setPassword.
    let unusable = format!("!{}", Uuid::new_v4());
    let id = account_user::ActiveModel {
        email: Set(email.clone()),
        first_name: Set(input.first_name.clone()),
        last_name: Set(input.last_name.clone()),
        is_staff: Set(true),
        is_active: Set(input.is_active),
        is_confirmed: Set(input.is_confirmed),
        is_superuser: Set(false),
        password: Set(unusable),
        note: Set(input.note.clone()),
        language_code: Set(input.language_code.clone().unwrap_or_else(|| "en".into())),
        jwt_token_key: Set(new_token_key()),
        uuid: Set(Uuid::new_v4()),
        date_joined: Set(Utc::now().into()),
        updated_at: Set(Utc::now().into()),
        // search_document is Django-FTS maintained (our search is pg_trgm);
        // empty is the honest default, never a fake index.
        search_document: Set(String::new()),
        metadata: Set(input.metadata.clone().unwrap_or(json!({}))),
        private_metadata: Set(input.private_metadata.clone().unwrap_or(json!({}))),
        external_reference: Set(input.external_reference.clone()),
        customer_type_id: Set(resolved_ct),
        ..Default::default()
    }
    .insert(&txn)
    .await?
    .id;
    set_grants(&txn, id, Some(&input.group_ids), Some(&input.permissions)).await?;
    if !in_scope(&txn, req_id, id).await? {
        txn.rollback().await?;
        return Err(fail("you cannot manage users with out-of-scope permissions"));
    }
    update_user_search_vector(&txn, id).await?;
    log_event(&txn, id, "account_created", None, json!({})).await?;
    txn.commit().await?;
    Ok(id)
}

/// Create a customer (Django `CustomerCreate`: `is_staff=False`, callers
/// with MANAGE_USERS only — enforced at GraphQL).
pub async fn create_customer(
    db: &DatabaseConnection,
    input: &NewUser,
) -> Result<i32> {
    let email = input.email.trim().to_lowercase();
    if email.is_empty() || !email.contains('@') {
        return Err(fail("valid email is required"));
    }
    if email_taken(db, &email, None).await? {
        return Err(fail("a user with this email already exists"));
    }
    if let Some(ref ext) = input.external_reference {
        let exists = account_user::Entity::find()
            .filter(account_user::Column::ExternalReference.eq(ext.clone()))
            .one(db)
            .await?
            .is_some();
        if exists {
            return Err(fail("User with this External reference already exists."));
        }
    }
    let txn = db.begin().await?;
    let resolved_ct = match input.customer_type_id {
        Some(ct) => Some(ct),
        None => default_customer_type_id(&txn).await?,
    };
    let unusable = format!("!{}", Uuid::new_v4());
    let id = account_user::ActiveModel {
        email: Set(email),
        first_name: Set(input.first_name.clone()),
        last_name: Set(input.last_name.clone()),
        is_staff: Set(false),
        is_active: Set(input.is_active),
        is_confirmed: Set(input.is_confirmed),
        is_superuser: Set(false),
        password: Set(unusable),
        note: Set(input.note.clone()),
        language_code: Set(input.language_code.clone().unwrap_or_else(|| "en".into())),
        jwt_token_key: Set(new_token_key()),
        uuid: Set(Uuid::new_v4()),
        date_joined: Set(Utc::now().into()),
        updated_at: Set(Utc::now().into()),
        // search_document is Django-FTS maintained (our search is pg_trgm);
        // empty is the honest default, never a fake index.
        search_document: Set(String::new()),
        metadata: Set(input.metadata.clone().unwrap_or(json!({}))),
        private_metadata: Set(input.private_metadata.clone().unwrap_or(json!({}))),
        external_reference: Set(input.external_reference.clone()),
        customer_type_id: Set(resolved_ct),
        ..Default::default()
    }
    .insert(&txn)
    .await?
    .id;
    set_grants(&txn, id, Some(&input.group_ids), Some(&input.permissions)).await?;
    update_user_search_vector(&txn, id).await?;
    log_event(&txn, id, "account_created", None, json!({})).await?;
    txn.commit().await?;
    Ok(id)
}

#[derive(Debug, Default)]
pub struct UserPatch {
    pub email: Option<String>,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub is_active: Option<bool>,
    pub note: Option<String>,
    pub language_code: Option<String>,
    pub group_ids: Option<Vec<i32>>,
    pub permissions: Option<Vec<String>>,
    pub metadata: Option<serde_json::Value>,
    pub private_metadata: Option<serde_json::Value>,
    pub external_reference: Option<String>,
    pub customer_type_id: Option<i32>,
    pub is_confirmed: Option<bool>,
}

/// Update a user with Django's guards. `staff_scope` selects the mutation
/// family: staff updates refuse non-staff targets and vice versa.
pub async fn update_user(
    db: &DatabaseConnection,
    req_id: i32,
    target_id: i32,
    staff_scope: bool,
    patch: &UserPatch,
) -> Result<()> {
    let txn = db.begin().await?;
    let tgt = identity(&txn, target_id).await?.ok_or_else(|| fail("user not found"))?;
    if tgt.is_staff != staff_scope {
        txn.rollback().await?;
        return Err(fail(if staff_scope {
            "cannot manage a non-staff user here"
        } else {
            "cannot manage a staff account here"
        }));
    }
    if !in_scope(&txn, req_id, target_id).await? {
        txn.rollback().await?;
        return Err(fail("you cannot manage users with out-of-scope permissions"));
    }
    if let Some(false) = patch.is_active {
        if target_id == req_id {
            txn.rollback().await?;
            return Err(fail("you cannot deactivate your own account"));
        }
        if tgt.is_superuser {
            txn.rollback().await?;
            return Err(fail("you cannot deactivate a superuser account"));
        }
        if tgt.is_staff
            && !not_manageable_permissions_after_user_removal(&txn, target_id)
                .await?
                .is_empty()
        {
            txn.rollback().await?;
            return Err(fail("at least one active staff member with manage_staff must remain"));
        }
    }
    let m = account_user::Entity::find_by_id(target_id).one(&txn).await?.ok_or_else(|| fail("user not found"))?;
    // Capture metadata BEFORE the move into ActiveModel (merge below).
    let cur_md = serde_json::to_value(&m.metadata).unwrap_or(json!({}));
    let cur_pmd = serde_json::to_value(&m.private_metadata).unwrap_or(json!({}));
    let mut updated_email: Option<String> = None;
    {
        let mut am: account_user::ActiveModel = m.into();
        if let Some(e) = patch.email.as_ref() {
            let email = e.trim().to_lowercase();
            if email_taken(&txn, &email, Some(target_id)).await? {
                txn.rollback().await?;
                return Err(fail("a user with this email already exists"));
            }
            updated_email = Some(email.clone());
            am.email = Set(email);
        }
        if let Some(v) = patch.first_name.as_ref() {
            am.first_name = Set(v.clone());
        }
        if let Some(v) = patch.last_name.as_ref() {
            am.last_name = Set(v.clone());
        }
        if let Some(v) = patch.is_active {
            am.is_active = Set(v);
        }
        if patch.note.is_some() {
            am.note = Set(patch.note.clone());
        }
        if let Some(v) = patch.language_code.as_ref() {
            am.language_code = Set(v.clone());
        }
        if patch.external_reference.is_some() {
            if let Some(ref ext) = patch.external_reference {
                let dup = account_user::Entity::find()
                    .filter(account_user::Column::ExternalReference.eq(ext.clone()))
                    .filter(account_user::Column::Id.ne(target_id))
                    .one(&txn)
                    .await?
                    .is_some();
                if dup {
                    txn.rollback().await?;
                    return Err(fail("User with this External reference already exists."));
                }
            }
            am.external_reference = Set(patch.external_reference.clone());
        }
        if patch.customer_type_id.is_some() {
            am.customer_type_id = Set(patch.customer_type_id);
        }
        if let Some(v) = patch.is_confirmed {
            am.is_confirmed = Set(v);
        }
        if patch.metadata.is_some() || patch.private_metadata.is_some() {
            if let Some(merged) = merge_meta(&cur_md, &patch.metadata) {
                am.metadata = Set(merged);
            }
            if let Some(merged) = merge_meta(&cur_pmd, &patch.private_metadata) {
                am.private_metadata = Set(merged);
            }
        }
        am.updated_at = Set(Utc::now().into());
        am.update(&txn).await?;
    }
    if patch.group_ids.is_some() || patch.permissions.is_some() {
        let req_ident = identity(&txn, req_id)
            .await?
            .ok_or_else(|| fail("requester not found"))?;
        let req_prior_perms: std::collections::HashSet<String> = if req_ident.is_superuser {
            std::collections::HashSet::new()
        } else {
            user_perm_codes(&txn, req_id).await?.into_iter().collect()
        };
        set_grants(
            &txn,
            target_id,
            patch.group_ids.as_deref(),
            patch.permissions.as_deref(),
        )
        .await?;
        if !in_scope(&txn, req_id, target_id).await?
            || (!req_ident.is_superuser
                && target_id == req_id
                && user_perm_codes(&txn, target_id)
                    .await?
                    .iter()
                    .any(|code| !req_prior_perms.contains(code)))
        {
            txn.rollback().await?;
            return Err(fail("you cannot manage users with out-of-scope permissions"));
        }
        if !manageable_after_removal(&txn, None).await? {
            txn.rollback().await?;
            return Err(fail("at least one active staff member with manage_staff must remain"));
        }
    }
    if let Some(ref email_lc) = updated_email {
        if txn.get_database_backend() == sea_orm::DatabaseBackend::Postgres {
            txn.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE giftcard_giftcard \
                 SET created_by_id = $1, created_by_email = $2 \
                 WHERE created_by_id IS NULL AND lower(created_by_email) = $2",
                [target_id.into(), email_lc.clone().into()],
            ))
            .await?;
            txn.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE order_order \
                 SET user_id = $1 \
                 WHERE user_id IS NULL AND lower(user_email) = $2",
                [target_id.into(), email_lc.clone().into()],
            ))
            .await?;
            txn.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "UPDATE giftcard_giftcard \
                 SET search_index_dirty = TRUE \
                 WHERE created_by_id = $1 OR used_by_id = $1 OR lower(created_by_email) = $2",
                [target_id.into(), email_lc.clone().into()],
            ))
            .await?;
        }
    }
    update_user_search_vector(&txn, target_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Hard-delete a user (Django collector order): customer events → address
/// links (+ orphan addresses) → group/permission links → gift-card guard →
/// the row. Gift cards assigned to the user PROTECT the delete (Django
/// `deactivate_assigned_gift_cards` requirement surfaces as an error).
pub async fn delete_user(
    db: &DatabaseConnection,
    req_id: i32,
    target_id: i32,
    staff_scope: bool,
) -> Result<()> {
    let txn = db.begin().await?;
    let tgt = identity(&txn, target_id).await?.ok_or_else(|| fail("user not found"))?;
    if target_id == req_id {
        txn.rollback().await?;
        return Err(fail("you cannot delete your own account"));
    }
    if tgt.is_superuser {
        txn.rollback().await?;
        return Err(fail("you cannot delete a superuser account"));
    }
    if tgt.is_staff != staff_scope {
        txn.rollback().await?;
        return Err(fail(if staff_scope {
            "cannot delete a non-staff user here"
        } else {
            "cannot delete a staff account here"
        }));
    }
    if !in_scope(&txn, req_id, target_id).await? {
        txn.rollback().await?;
        return Err(fail("you cannot delete users with out-of-scope permissions"));
    }
    let req_super = identity(&txn, req_id).await?.map(|i| i.is_superuser).unwrap_or(false);
    if tgt.is_staff && !req_super {
        let left = not_manageable_permissions_after_user_removal(&txn, target_id).await?;
        if !left.is_empty() {
            txn.rollback().await?;
            return Err(fail(format!(
                "User cannot be removed, some of permissions will not be manageable: {}",
                left.join(", ")
            )));
        }
    }
    // Gift-card PROTECT (Django raises before the collector runs).
    let guarded: Vec<i32> = crate::entities::giftcard_giftcard::Entity::find()
        .select_only()
        .column(crate::entities::giftcard_giftcard::Column::Id)
        .filter(crate::entities::giftcard_giftcard::Column::AssignedToId.eq(target_id))
        .into_tuple::<i32>()
        .all(&txn)
        .await?;
    if !guarded.is_empty() {
        txn.rollback().await?;
        return Err(fail(format!(
            "user has {} assigned gift card(s) — unassign them first",
            guarded.len()
        )));
    }
    account_customerevent::Entity::delete_many()
        .filter(account_customerevent::Column::UserId.eq(target_id))
        .exec(&txn)
        .await?;
    hard_delete_collector(&txn, target_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Django collector order shared by staff/customer/own deletes: address
/// links (+ orphan addresses) → group/permission links → the row.
async fn hard_delete_collector(db: &impl ConnectionTrait, target_id: i32) -> Result<()> {
    let addr_ids: Vec<i32> = account_user_addresses::Entity::find()
        .select_only()
        .column(account_user_addresses::Column::AddressId)
        .filter(account_user_addresses::Column::UserId.eq(target_id))
        .into_tuple::<i32>()
        .all(db)
        .await?;
    account_user_addresses::Entity::delete_many()
        .filter(account_user_addresses::Column::UserId.eq(target_id))
        .exec(db)
        .await?;
    for aid in addr_ids {
        let others: Option<i32> = account_user_addresses::Entity::find()
            .select_only()
            .column(account_user_addresses::Column::UserId)
            .filter(account_user_addresses::Column::AddressId.eq(aid))
            .into_tuple::<i32>()
            .one(db)
            .await?;
        if others.is_none() {
            account_address::Entity::delete_by_id(aid).exec(db).await?;
        }
    }
    use crate::entities::{account_user_groups, account_user_user_permissions};
    // Preserve orders (Django Order.user has on_delete=SET_NULL).
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE order_order SET user_id = NULL WHERE user_id = $1",
        [target_id.into()],
    ))
    .await?;
    // Delete user-assigned attribute values and any unique values orphaned by the delete.
    let val_ids: Vec<i32> = db
        .query_all(sea_orm::Statement::from_sql_and_values(
            sea_orm::DatabaseBackend::Postgres,
            "SELECT value_id FROM attribute_assigneduserattributevalue WHERE user_id = $1",
            [target_id.into()],
        ))
        .await?
        .into_iter()
        .filter_map(|r| r.try_get::<i32>("", "value_id").ok())
        .collect();
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM attribute_assigneduserattributevalue WHERE user_id = $1",
        [target_id.into()],
    ))
    .await?;
    if !val_ids.is_empty() {
        for vid in val_ids {
            db.execute(sea_orm::Statement::from_sql_and_values(
                sea_orm::DatabaseBackend::Postgres,
                "DELETE FROM attribute_attributevalue av WHERE av.id = $1 AND EXISTS (SELECT 1 FROM attribute_attribute a WHERE a.id = av.attribute_id AND a.input_type IN ('plain-text', 'rich-text', 'numeric', 'date', 'date-time', 'file', 'boolean')) AND NOT EXISTS (SELECT 1 FROM attribute_assigneduserattributevalue u WHERE u.value_id = av.id)",
                [vid.into()],
            ))
            .await?;
        }
    }
    account_user_groups::Entity::delete_many()
        .filter(account_user_groups::Column::UserId.eq(target_id))
        .exec(db)
        .await?;
    account_user_user_permissions::Entity::delete_many()
        .filter(account_user_user_permissions::Column::UserId.eq(target_id))
        .exec(db)
        .await?;
    account_user::Entity::delete_by_id(target_id).exec(db).await?;
    Ok(())
}

/// Self-service account deletion (Django `AccountDelete`): own non-staff
/// accounts only, same gift-card PROTECT + collector as staff deletes.
pub async fn delete_own_account(db: &DatabaseConnection, user_id: i32) -> Result<()> {
    let txn = db.begin().await?;
    let tgt = identity(&txn, user_id).await?.ok_or_else(|| fail("user not found"))?;
    if tgt.is_staff || tgt.is_superuser {
        txn.rollback().await?;
        return Err(fail("staff accounts cannot be deleted here"));
    }
    let guarded: Vec<String> = crate::entities::giftcard_giftcard::Entity::find()
        .select_only()
        .column(crate::entities::giftcard_giftcard::Column::Code)
        .filter(crate::entities::giftcard_giftcard::Column::AssignedToId.eq(user_id))
        .into_tuple::<String>()
        .all(&txn)
        .await?;
    if !guarded.is_empty() {
        txn.rollback().await?;
        return Err(fail("unassign your gift cards before deleting the account"));
    }
    account_customerevent::Entity::delete_many()
        .filter(account_customerevent::Column::UserId.eq(user_id))
        .exec(&txn)
        .await?;
    hard_delete_collector(&txn, user_id).await?;
    txn.commit().await?;
    Ok(())
}

/// Result of a bulk user operation with per-target failure reasons.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct BulkUserOutcome {
    pub count: u64,
    pub errors: Vec<(i32, String)>,
}

/// Bulk delete with per-row guards (Django collects per-object errors; a
/// guarded row never aborts the survivors). Returns deleted count and per-target errors.
pub async fn bulk_delete_users_detailed(
    db: &DatabaseConnection,
    req_id: i32,
    ids: &[i32],
    staff_scope: bool,
) -> Result<BulkUserOutcome> {
    let mut out = BulkUserOutcome::default();
    for id in ids {
        match delete_user(db, req_id, *id, staff_scope).await {
            Ok(()) => out.count += 1,
            Err(e) => out.errors.push((*id, e.to_string())),
        }
    }
    Ok(out)
}

/// Bulk delete with per-row guards (Django collects per-object errors; a
/// guarded row never aborts the survivors). Returns deleted count.
pub async fn bulk_delete_users(
    db: &DatabaseConnection,
    req_id: i32,
    ids: &[i32],
    staff_scope: bool,
) -> Result<u64> {
    Ok(bulk_delete_users_detailed(db, req_id, ids, staff_scope).await?.count)
}

/// Bulk activate/deactivate (Django `UserBulkSetActive` guards) with per-target errors.
pub async fn bulk_set_active_detailed(
    db: &DatabaseConnection,
    req_id: i32,
    ids: &[i32],
    is_active: bool,
) -> Result<BulkUserOutcome> {
    let mut out = BulkUserOutcome::default();
    for id in ids {
        let Some(ident) = identity(db, *id).await? else {
            out.errors.push((*id, "user not found".to_string()));
            continue;
        };
        if *id == req_id {
            out.errors.push((*id, "Cannot activate or deactivate your own account.".to_string()));
            continue;
        }
        if ident.is_superuser {
            out.errors.push((*id, "Cannot activate or deactivate superuser's account.".to_string()));
            continue;
        }
        let patch = UserPatch { is_active: Some(is_active), ..Default::default() };
        match update_user(db, req_id, *id, ident.is_staff, &patch).await {
            Ok(()) => out.count += 1,
            Err(e) => out.errors.push((*id, e.to_string())),
        }
    }
    Ok(out)
}

/// Bulk activate/deactivate (Django `UserBulkSetActive` guards).
pub async fn bulk_set_active(
    db: &DatabaseConnection,
    req_id: i32,
    ids: &[i32],
    is_active: bool,
) -> Result<u64> {
    Ok(bulk_set_active_detailed(db, req_id, ids, is_active).await?.count)
}

/// Set a password + rotate `jwt_token_key` (kills access+refresh everywhere,
/// including leaked sessions — Django `set_password` + key rotation).
pub async fn set_password(db: &impl ConnectionTrait, user_id: i32, raw: &str) -> Result<()> {
    if raw.len() < 8 {
        return Err(fail("password must be at least 8 characters"));
    }
    let hash = saleor_rustify_core::auth::hash_password(raw);
    let Some(u) = account_user::Entity::find_by_id(user_id).one(db).await? else {
        return Err(fail("user not found"));
    };
    let mut am: account_user::ActiveModel = u.into();
    am.password = Set(hash);
    am.jwt_token_key = Set(new_token_key());
    am.updated_at = Set(Utc::now().into());
    am.update(db).await?;
    Ok(())
}

/// Rotate `jwt_token_key` (Django `tokensDeactivateAll`).
pub async fn rotate_key(db: &impl ConnectionTrait, user_id: i32) -> Result<()> {
    let Some(u) = account_user::Entity::find_by_id(user_id).one(db).await? else {
        return Err(fail("user not found"));
    };
    let mut am: account_user::ActiveModel = u.into();
    am.jwt_token_key = Set(new_token_key());
    am.update(db).await?;
    Ok(())
}

/// Confirm + activate (Django `confirmAccount`).
pub async fn confirm_user(db: &impl ConnectionTrait, user_id: i32) -> Result<()> {
    let Some(u) = account_user::Entity::find_by_id(user_id).one(db).await? else {
        return Err(fail("user not found"));
    };
    let mut am: account_user::ActiveModel = u.into();
    am.is_confirmed = Set(true);
    am.is_active = Set(true);
    am.update(db).await?;
    log_event(db, user_id, "account_activated", None, json!({})).await?;
    Ok(())
}

pub async fn bump_last_login(db: &impl ConnectionTrait, user_id: i32) -> Result<()> {
    if let Some(u) = account_user::Entity::find_by_id(user_id).one(db).await? {
        let mut am: account_user::ActiveModel = u.into();
        am.last_login = Set(Some(Utc::now().into()));
        am.update(db).await?;
    }
    Ok(())
}

/// Self-service email change (post token verification): uniqueness-checked
/// direct row update (staff-scope guards don't apply to one's own email).
pub async fn set_own_email(db: &impl ConnectionTrait, user_id: i32, new_email: &str) -> Result<()> {
    let email = new_email.trim().to_lowercase();
    if email.is_empty() || !email.contains('@') {
        return Err(fail("valid email is required"));
    }
    if email_taken(db, &email, Some(user_id)).await? {
        return Err(fail("a user with this email already exists"));
    }
    let Some(u) = account_user::Entity::find_by_id(user_id).one(db).await? else {
        return Err(fail("user not found"));
    };
    let mut am: account_user::ActiveModel = u.into();
    am.email = Set(email);
    am.updated_at = Set(Utc::now().into());
    am.update(db).await?;
    Ok(())
}
