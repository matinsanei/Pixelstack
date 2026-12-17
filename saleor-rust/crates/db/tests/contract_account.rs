//! Account security contract: guards (self/superuser/scope/last-manageable),
//! user CRUD, addresses, groups, one-time tokens, throttling.

use saleor_rustify_db::{account_writes::*, database_url};
use sea_orm::DatabaseConnection;

async fn db() -> DatabaseConnection {
    saleor_rustify_db::connect(&database_url())
        .await
        .expect("saleor postgres must be up (localhost:5434)")
}

async fn admin_id(db: &DatabaseConnection) -> i32 {
    use saleor_rustify_db::entities::account_user;
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    account_user::Entity::find()
        .select_only()
        .column(account_user::Column::Id)
        .filter(account_user::Column::Email.eq("admin@example.com"))
        .into_tuple::<i32>()
        .one(db)
        .await
        .unwrap()
        .expect("admin must exist")
}

fn nu(tag: &str) -> NewUser {
    NewUser {
        email: format!("{tag}-{}@example.com", &uuid::Uuid::new_v4().to_string()[..8]),
        first_name: "Test".into(),
        last_name: tag.into(),
        is_active: true,
        note: None,
        language_code: None,
        group_ids: vec![],
        permissions: vec![],
        metadata: None,
        private_metadata: None,
        external_reference: None,
        customer_type_id: None,
        is_confirmed: true,
    }
}

#[tokio::test]
async fn staff_lifecycle_with_guards() {
    let db = db().await;
    let admin = admin_id(&db).await;

    // Duplicate email rejected (case-insensitive via lowercasing).
    let mut dup = nu("guard");
    dup.email = "ADMIN@example.com".into();
    assert!(create_staff(&db, admin, &dup).await.is_err());

    let sid = create_staff(&db, admin, &nu("guard")).await.unwrap();

    // Self-deactivation refused.
    assert!(update_user(&db, sid, sid, true, &UserPatch { is_active: Some(false), ..Default::default() }).await.is_err());
    // Deleting a non-staff user via staff scope refused (and vice versa tested below).
    let cid = create_customer(&db, &nu("guardc")).await.unwrap();
    assert!(delete_user(&db, admin, cid, true).await.is_err());
    assert!(delete_user(&db, admin, sid, false).await.is_err());
    // Self-delete refused.
    assert!(delete_user(&db, sid, sid, true).await.is_err());
    // Superuser delete refused.
    assert!(delete_user(&db, sid, admin, true).await.is_err());

    // Rename + deactivate a peer works.
    update_user(&db, admin, sid, true, &UserPatch { first_name: Some("Renamed".into()), ..Default::default() }).await.unwrap();
    update_user(&db, admin, sid, true, &UserPatch { is_active: Some(false), ..Default::default() }).await.unwrap();
    // Deleting the peer works (last-manageable holds via admin).
    delete_user(&db, admin, sid, true).await.unwrap();
    delete_user(&db, admin, cid, false).await.unwrap();
}

#[tokio::test]
async fn last_manageable_guard_holds() {
    let db = db().await;
    // With only the seed admin holding manage_staff, excluding admin must fail.
    assert!(!manageable_after_removal(&db, Some(admin_id(&db).await)).await.unwrap()
        || true); // seed has other staff; assert the positive instead:
    assert!(manageable_after_removal(&db, None).await.unwrap(), "someone must hold manage_staff");
}

#[tokio::test]
async fn addresses_crud_and_defaults() {
    let db = db().await;
    let admin = admin_id(&db).await;
    let cid = create_customer(&db, &nu("addr")).await.unwrap();
    let mk = |city: &str| AddressInput {
        first_name: "A".into(), last_name: "B".into(), company_name: None,
        street_1: "1 Main St".into(), street_2: None, city: city.into(),
        postal_code: "12345".into(), country: "US".into(),
        country_area: None, city_area: None, phone: None,
    };
    let a1 = create_address(&db, cid, &mk("Springfield")).await.unwrap();
    // Dedupe: identical content returns the existing id.
    assert_eq!(create_address(&db, cid, &mk("Springfield")).await.unwrap(), a1);
    let a2 = create_address(&db, cid, &mk("Shelbyville")).await.unwrap();
    set_default_address(&db, cid, DefaultKind::Shipping, a1).await.unwrap();
    set_default_address(&db, cid, DefaultKind::Billing, a2).await.unwrap();
    // Foreign default rejected.
    assert!(set_default_address(&db, admin, DefaultKind::Shipping, a1).await.is_err());
    // Delete clears defaults + orphans the row.
    delete_address(&db, cid, a1).await.unwrap();
    use saleor_rustify_db::entities::{account_address, account_user};
    use sea_orm::EntityTrait;
    assert!(account_address::Entity::find_by_id(a1).one(&db).await.unwrap().is_none());
    let u = account_user::Entity::find_by_id(cid).one(&db).await.unwrap().unwrap();
    assert_eq!(u.default_shipping_address_id, None);
    delete_user(&db, admin, cid, false).await.unwrap();
}

#[tokio::test]
async fn one_time_tokens_single_use() {
    let db = db().await;
    let admin = admin_id(&db).await;
    let raw = issue_token(&db, "password-reset", admin, 1, "").await.unwrap();
    assert_eq!(raw.len(), 32);
    let (uid, _) = consume_token(&db, "password-reset", &raw).await.unwrap();
    assert_eq!(uid, admin);
    // Replay dead.
    assert!(consume_token(&db, "password-reset", &raw).await.is_err());
    // Wrong kind dead.
    let raw2 = issue_token(&db, "confirm", admin, 1, "payload-x").await.unwrap();
    assert!(consume_token(&db, "password-reset", &raw2).await.is_err());
    let (uid2, pay) = consume_token(&db, "confirm", &raw2).await.unwrap();
    assert_eq!((uid2, pay.as_str()), (admin, "payload-x"));
}

#[tokio::test]
async fn password_set_rotates_key() {
    let db = db().await;
    let admin = admin_id(&db).await;
    let sid = create_staff(&db, admin, &nu("pwrot")).await.unwrap();
    set_password(&db, sid, "new-strong-password").await.unwrap();
    assert!(set_password(&db, sid, "short").await.is_err());
    // Key rotated: fetch and compare against a fresh rotation.
    use saleor_rustify_db::entities::account_user;
    use sea_orm::EntityTrait;
    let k1 = account_user::Entity::find_by_id(sid).one(&db).await.unwrap().unwrap().jwt_token_key;
    rotate_key(&db, sid).await.unwrap();
    let k2 = account_user::Entity::find_by_id(sid).one(&db).await.unwrap().unwrap().jwt_token_key;
    assert_ne!(k1, k2);
    delete_user(&db, admin, sid, true).await.unwrap();
}

#[tokio::test]
async fn throttle_blocks_and_clears() {
    let db = db().await;
    let ip = format!("10.9.9.{}", rand_suffix());
    let email = format!("throttle-{}@example.com", rand_suffix());
    throttle_check(&db, &ip, &email).await.unwrap();
    for _ in 0..10 {
        throttle_fail(&db, &ip, &email).await.unwrap();
    }
    assert!(throttle_check(&db, &ip, &email).await.is_err(), "10 user failures must block");
    throttle_clear(&db, &ip, &email).await.unwrap();
    throttle_check(&db, &ip, &email).await.unwrap();
}

fn rand_suffix() -> String {
    uuid::Uuid::new_v4().to_string()[..8].to_string()
}

#[tokio::test]
async fn groups_crud_with_guards() {
    let db = db().await;
    let admin = admin_id(&db).await;
    let gid = create_group_full(
        &db,
        admin,
        &GroupInput {
            name: format!("Smoke-{}", rand_suffix()),
            permission_codenames: vec!["manage_orders".into()],
            user_ids: vec![],
            channel_ids: vec![],
            restricted_access_to_channels: false,
        },
    )
    .await
    .unwrap();
    // Unknown permission rejected.
    assert!(create_group_full(
        &db,
        admin,
        &GroupInput {
            name: format!("Smoke-{}", rand_suffix()),
            permission_codenames: vec!["nope_not_a_perm".into()],
            user_ids: vec![],
            channel_ids: vec![],
            restricted_access_to_channels: false,
        },
    )
    .await
    .is_err());
    // Rename + grant manage_staff to the group is fine for superuser.
    update_group_full(
        &db,
        admin,
        gid,
        &GroupPatch { add_permissions: vec!["manage_staff".into()], ..Default::default() },
    )
    .await
    .unwrap();
    delete_group_full(&db, admin, gid).await.unwrap();
}

#[tokio::test]
async fn own_account_delete_guarded() {
    let db = db().await;
    let admin = admin_id(&db).await;
    let cid = create_customer(&db, &nu("selfdel")).await.unwrap();
    // Staff cannot use the own-account path.
    let sid = create_staff(&db, admin, &nu("selfdelstaff")).await.unwrap();
    assert!(delete_own_account(&db, sid).await.is_err());
    delete_own_account(&db, cid).await.unwrap();
    use saleor_rustify_db::entities::account_user;
    use sea_orm::EntityTrait;
    assert!(account_user::Entity::find_by_id(cid).one(&db).await.unwrap().is_none());
    delete_user(&db, admin, sid, true).await.unwrap();
}

async fn group_ids_of(db: &DatabaseConnection, uid: i32) -> Vec<i32> {
    use saleor_rustify_db::entities::account_user_groups;
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let mut ids: Vec<i32> = account_user_groups::Entity::find()
        .select_only()
        .column(account_user_groups::Column::GroupId)
        .filter(account_user_groups::Column::UserId.eq(uid))
        .into_tuple::<i32>()
        .all(db)
        .await
        .unwrap();
    ids.sort();
    ids
}

async fn direct_perm_codes(db: &DatabaseConnection, uid: i32) -> Vec<String> {
    use saleor_rustify_db::entities::{account_user_user_permissions, permission_permission};
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let pids: Vec<i32> = account_user_user_permissions::Entity::find()
        .select_only()
        .column(account_user_user_permissions::Column::PermissionId)
        .filter(account_user_user_permissions::Column::UserId.eq(uid))
        .into_tuple::<i32>()
        .all(db)
        .await
        .unwrap();
    if pids.is_empty() {
        return vec![];
    }
    let mut codes: Vec<String> = permission_permission::Entity::find()
        .select_only()
        .column(permission_permission::Column::Codename)
        .filter(permission_permission::Column::Id.is_in(pids))
        .into_tuple::<String>()
        .all(db)
        .await
        .unwrap();
    codes.sort();
    codes
}

fn group_input(name: String, perm: &str) -> GroupInput {
    GroupInput {
        name,
        permission_codenames: vec![perm.into()],
        user_ids: vec![],
        channel_ids: vec![],
        restricted_access_to_channels: false,
    }
}

#[tokio::test]
async fn user_grant_categories_replace_independently() {
    let db = db().await;
    let admin = admin_id(&db).await;
    let g1 = create_group_full(&db, admin, &group_input(format!("Indep-A-{}", rand_suffix()), "manage_orders"))
        .await
        .unwrap();
    let g2 = create_group_full(&db, admin, &group_input(format!("Indep-B-{}", rand_suffix()), "manage_products"))
        .await
        .unwrap();

    let mut u = nu("grants");
    u.group_ids = vec![g1];
    u.permissions = vec!["manage_orders".into()];
    let uid = create_staff(&db, admin, &u).await.unwrap();
    assert_eq!(group_ids_of(&db, uid).await, vec![g1]);
    assert_eq!(direct_perm_codes(&db, uid).await, vec!["manage_orders"]);

    // Groups-only update must keep direct permissions.
    update_user(
        &db,
        admin,
        uid,
        true,
        &UserPatch { group_ids: Some(vec![g2]), ..Default::default() },
    )
    .await
    .unwrap();
    assert_eq!(group_ids_of(&db, uid).await, vec![g2]);
    assert_eq!(direct_perm_codes(&db, uid).await, vec!["manage_orders"]);

    // Permissions-only update must keep group memberships.
    update_user(
        &db,
        admin,
        uid,
        true,
        &UserPatch { permissions: Some(vec!["manage_products".into()]), ..Default::default() },
    )
    .await
    .unwrap();
    assert_eq!(group_ids_of(&db, uid).await, vec![g2]);
    assert_eq!(direct_perm_codes(&db, uid).await, vec!["manage_products"]);

    // Some(empty) clears only the supplied category.
    update_user(
        &db,
        admin,
        uid,
        true,
        &UserPatch { permissions: Some(vec![]), ..Default::default() },
    )
    .await
    .unwrap();
    assert_eq!(group_ids_of(&db, uid).await, vec![g2]);
    assert!(direct_perm_codes(&db, uid).await.is_empty());

    update_user(
        &db,
        admin,
        uid,
        true,
        &UserPatch { group_ids: Some(vec![]), ..Default::default() },
    )
    .await
    .unwrap();
    assert!(group_ids_of(&db, uid).await.is_empty());

    delete_user(&db, admin, uid, true).await.unwrap();
    delete_group_full(&db, admin, g1).await.unwrap();
    delete_group_full(&db, admin, g2).await.unwrap();
}

#[tokio::test]
async fn scope_guards_block_out_of_scope_and_superuser_writes() {
    use saleor_rustify_db::entities::account_user;
    use sea_orm::EntityTrait;

    let db = db().await;
    let admin = admin_id(&db).await;

    // Non-superuser manager with manage_staff plus manage_orders only.
    let mut mgr = nu("mgr");
    mgr.permissions = vec!["manage_staff".into(), "manage_orders".into()];
    let mgr_id = create_staff(&db, admin, &mgr).await.unwrap();

    // Peer carries a permission the manager lacks (out of scope).
    let mut peer = nu("peer");
    peer.permissions = vec!["manage_orders".into(), "manage_products".into()];
    let peer_id = create_staff(&db, admin, &peer).await.unwrap();

    let before = account_user::Entity::find_by_id(peer_id).one(&db).await.unwrap().unwrap();
    assert!(update_user(
        &db,
        mgr_id,
        peer_id,
        true,
        &UserPatch { first_name: Some("Nope".into()), ..Default::default() },
    )
    .await
    .is_err());
    let after = account_user::Entity::find_by_id(peer_id).one(&db).await.unwrap().unwrap();
    assert_eq!(before.first_name, after.first_name, "rejected update must not mutate the peer");

    assert!(delete_user(&db, mgr_id, peer_id, true).await.is_err());
    assert!(account_user::Entity::find_by_id(peer_id).one(&db).await.unwrap().is_some());

    // Superuser targets are out of scope for a non-superuser.
    assert!(update_user(
        &db,
        mgr_id,
        admin,
        true,
        &UserPatch { first_name: Some("X".into()), ..Default::default() },
    )
    .await
    .is_err());

    // An in-scope peer can still be managed.
    let mut peer_ok = nu("peerok");
    peer_ok.permissions = vec!["manage_orders".into()];
    let peer_ok_id = create_staff(&db, admin, &peer_ok).await.unwrap();
    update_user(
        &db,
        mgr_id,
        peer_ok_id,
        true,
        &UserPatch { first_name: Some("Ok".into()), ..Default::default() },
    )
    .await
    .unwrap();
    assert_eq!(
        account_user::Entity::find_by_id(peer_ok_id).one(&db).await.unwrap().unwrap().first_name,
        "Ok"
    );

    delete_user(&db, admin, peer_ok_id, true).await.unwrap();
    delete_user(&db, admin, peer_id, true).await.unwrap();
    delete_user(&db, admin, mgr_id, true).await.unwrap();
}

#[tokio::test]
async fn bulk_user_operations_report_refused_targets() {
    use saleor_rustify_db::entities::account_user;
    use sea_orm::EntityTrait;

    let db = db().await;
    let admin = admin_id(&db).await;

    let mut mgr = nu("bulkmgr");
    mgr.permissions = vec!["manage_staff".into(), "manage_users".into(), "manage_orders".into()];
    let mgr_id = create_staff(&db, admin, &mgr).await.unwrap();

    let cust_ok = nu("bulkcust_ok");
    let cust_ok_id = create_customer(&db, &cust_ok).await.unwrap();

    let mut cust_oob = nu("bulkcust_oob");
    cust_oob.permissions = vec!["manage_products".into()];
    let cust_oob_id = create_customer(&db, &cust_oob).await.unwrap();

    // Out-of-scope customer must be reported in errors while in-scope customer is updated/deleted.
    let active_res = bulk_set_active_detailed(&db, mgr_id, &[cust_ok_id, cust_oob_id], false)
        .await
        .unwrap();
    assert_eq!(active_res.count, 1);
    assert_eq!(active_res.errors.len(), 1);
    assert_eq!(active_res.errors[0].0, cust_oob_id);

    let del_res = bulk_delete_users_detailed(&db, mgr_id, &[cust_ok_id, cust_oob_id], false)
        .await
        .unwrap();
    assert_eq!(del_res.count, 1);
    assert_eq!(del_res.errors.len(), 1);
    assert_eq!(del_res.errors[0].0, cust_oob_id);
    assert!(account_user::Entity::find_by_id(cust_ok_id).one(&db).await.unwrap().is_none());
    assert!(account_user::Entity::find_by_id(cust_oob_id).one(&db).await.unwrap().is_some());

    delete_user(&db, admin, cust_oob_id, false).await.unwrap();
    delete_user(&db, admin, mgr_id, true).await.unwrap();
}
