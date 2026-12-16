//! Atomic completion contract: idempotent replay, single-transaction
//! mint+voucher+giftcard+allocate+event+delete, and full rollback on
//! insufficient stock. Covers audit R1–R7, E1, E13, RC3, RC8.

use saleor_rustify_db::{catalog, checkout_store, complete, database_url};
use sea_orm::DatabaseConnection;
use uuid::Uuid;

async fn db() -> DatabaseConnection {
    saleor_rustify_db::connect(&database_url())
        .await
        .expect("saleor postgres must be up (localhost:5434)")
}

fn stock_guard() -> fs2::FileLockGuard {
    fs2::FileLockGuard::new()
}

/// Build a checkout with 1 unit of a stocked variant; return (token, vid).
async fn stocked_checkout(db: &DatabaseConnection, qty: i32) -> (Uuid, i32) {
    let (ch_id, currency) = catalog::channel_info(db, "default-channel").await.unwrap();
    let token = checkout_store::create_checkout_row(db, ch_id, &currency, "complete@example.com")
        .await
        .unwrap();
    let products = catalog::list_products(db, "default-channel", None, 100)
        .await
        .unwrap();
    let candidate_vids: Vec<i32> = products
        .iter()
        .flat_map(|p| &p.variants)
        .filter(|v| v.quantity_available >= qty)
        .filter_map(|v| v.id.parse().ok())
        .collect();
    let pricing = catalog::checkout_pricing(db, "default-channel", &candidate_vids)
        .await
        .unwrap();
    // Pick a stocked variant with a positive price so the payment gate is
    // actually exercised (a zero-priced line would make the total zero).
    let vid: i32 = candidate_vids
        .iter()
        .copied()
        .find(|v| {
            pricing
                .get(v)
                .map(|p| p.0.amount > rust_decimal::Decimal::ZERO)
                .unwrap_or(false)
        })
        .expect("need a stocked, positive-priced variant");
    let unit = pricing[&vid].0.amount;
    checkout_store::add_line_row(db, token, vid, qty, unit, &currency, None)
        .await
        .unwrap();
    checkout_store::refresh_totals(db, token).await.unwrap();
    let (co, _) = checkout_store::load_checkout(db, token).await.unwrap().unwrap();
    let txn = saleor_rustify_db::payments::create_transaction(
        db,
        &saleor_rustify_db::payments::NewTransaction {
            checkout_id: Some(token),
            order_id: None,
            currency: currency.clone(),
            name: "test".into(),
            app_identifier: Some("test-manual".into()),
            idempotency_key: Some(format!("test-{token}")),
            available_actions: vec!["authorize".into()],
        },
    )
    .await
    .unwrap();
    saleor_rustify_db::payments::authorize(db, txn.id, co.total_gross_amount, &format!("test-auth-{token}"))
        .await
        .unwrap();
    use sea_orm::ConnectionTrait;
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE checkout_checkout SET authorize_status = 'full' WHERE token = $1",
        [token.into()],
    ))
    .await
    .unwrap();
    (token, vid)
}

mod fs2 {
    pub struct FileLockGuard {
        _f: std::fs::File,
    }
    impl FileLockGuard {
        pub fn new() -> Self {
            use fs2::FileExt;
            let f = std::fs::OpenOptions::new()
                .create(true)
                .write(true)
                .open("/tmp/rustify-stock.lock")
                .expect("lock file");
            f.lock_exclusive().expect("stock lock");
            Self { _f: f }
        }
    }
}

#[tokio::test]
async fn complete_mints_allocates_events_and_replays() {
    let _guard = stock_guard();
    let db = db().await;
    let (token, _vid) = stocked_checkout(&db, 1).await;

    let out = complete::complete_checkout(&db, token).await.unwrap();
    assert!(!out.replayed);
    assert!(out.status == "unfulfilled" || out.status == "unconfirmed");

    // Checkout is gone (same end state as Django).
    assert!(checkout_store::load_checkout(&db, token).await.unwrap().is_none());

    // Order stamped with the token + PLACED event.
    let (header, lines) = saleor_rustify_db::order_store::get_order_rows(&db, out.order_id)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(header.id, out.order_id);
    assert!(!lines.is_empty());
    use saleor_rustify_db::entities::order_orderevent;
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let placed = order_orderevent::Entity::find()
        .filter(order_orderevent::Column::OrderId.eq(out.order_id))
        .filter(order_orderevent::Column::Type.eq("placed"))
        .one(&db)
        .await
        .unwrap();
    assert!(placed.is_some(), "PLACED event must exist");

    // Allocations cover tracked lines (RC3).
    use saleor_rustify_db::entities::warehouse_allocation;
    for l in &lines {
        if l.variant_id.is_none() {
            continue;
        }
        let alloced: i32 = warehouse_allocation::Entity::find()
            .filter(warehouse_allocation::Column::OrderLineId.eq(l.id))
            .all(&db)
            .await
            .unwrap()
            .iter()
            .map(|a| a.quantity_allocated)
            .sum();
        // Tracked variants allocate fully; untracked skip (0).
        assert!(
            alloced == l.quantity || alloced == 0,
            "line {} qty {} allocated {alloced}",
            l.id,
            l.quantity
        );
    }

    // Idempotent replay: same order, no second mint.
    let again = complete::complete_checkout(&db, token).await.unwrap();
    assert!(again.replayed);
    assert_eq!(again.order_id, out.order_id);

    // Q5: replay writes NO second PLACED — the trail has exactly one.
    let placed_count = order_orderevent::Entity::find()
        .filter(order_orderevent::Column::OrderId.eq(out.order_id))
        .filter(order_orderevent::Column::Type.eq("placed"))
        .all(&db)
        .await
        .unwrap()
        .len();
    assert_eq!(placed_count, 1, "replay must not duplicate PLACED");

    // Reconciliation: a fresh atomic completion is fully consistent.
    let checks = saleor_rustify_db::reconcile::reconcile_order(&db, out.order_id)
        .await
        .unwrap();
    assert_eq!(checks.len(), 9);
    for c in &checks {
        assert!(c.ok, "{}: {}", c.name, c.detail);
    }
}

#[tokio::test]
async fn complete_rolls_back_on_insufficient_stock() {
    let _guard = stock_guard();
    let db = db().await;
    let (token, _vid) = stocked_checkout(&db, 1).await;
    // Blow the quantity past any warehouse: allocation must fail and the
    // checkout must survive untouched (all-or-nothing).
    let (_, lines) = checkout_store::load_checkout(&db, token).await.unwrap().unwrap();
    // Bump line qty to absurd via direct update of the checkout line.
    use saleor_rustify_db::entities::checkout_checkoutline;
    use sea_orm::{ActiveModelTrait, EntityTrait, Set};
    let line = checkout_checkoutline::Entity::find_by_id(lines[0].id)
        .one(&db)
        .await
        .unwrap()
        .unwrap();
    let mut am: checkout_checkoutline::ActiveModel = line.into();
    am.quantity = Set(1_000_000);
    am.update(&db).await.unwrap();
    checkout_store::refresh_totals(&db, token).await.unwrap();
    let (co_bumped, _) = checkout_store::load_checkout(&db, token).await.unwrap().unwrap();
    let txn_bumped = saleor_rustify_db::payments::create_transaction(
        &db,
        &saleor_rustify_db::payments::NewTransaction {
            checkout_id: Some(token),
            order_id: None,
            currency: co_bumped.currency.clone(),
            name: "test-bumped".into(),
            app_identifier: Some("test-manual".into()),
            idempotency_key: Some(format!("test-bumped-{token}")),
            available_actions: vec!["authorize".into()],
        },
    )
    .await
    .unwrap();
    saleor_rustify_db::payments::authorize(
        &db,
        txn_bumped.id,
        co_bumped.total_gross_amount,
        &format!("test-bumped-auth-{token}"),
    )
    .await
    .unwrap();

    let err = complete::complete_checkout(&db, token).await.unwrap_err();
    assert!(err.to_string().contains("insufficient stock"), "{err}");

    // Nothing persisted: checkout intact, no order stamped.
    let (co, lines) = checkout_store::load_checkout(&db, token).await.unwrap().unwrap();
    assert_eq!(lines.len(), 1);
    assert_eq!(co.token, token);
    use saleor_rustify_db::entities::order_order;
    use sea_orm::{ColumnTrait, QueryFilter};
    let orphan = order_order::Entity::find()
        .filter(order_order::Column::CheckoutToken.eq(token.to_string()))
        .one(&db)
        .await
        .unwrap();
    assert!(orphan.is_none(), "rolled-back completion must not mint");

    checkout_store::delete_checkout_row(&db, token).await.unwrap();
}

#[tokio::test]
async fn complete_unknown_token_is_not_found() {
    let db = db().await;
    let err = complete::complete_checkout(&db, Uuid::new_v4()).await.unwrap_err();
    assert!(err.to_string().contains("not found"), "{err}");
}

#[tokio::test]
async fn complete_rejects_unpaid_checkout() {
    let _guard = stock_guard();
    let db = db().await;
    let (token, _vid) = stocked_checkout(&db, 1).await;
    checkout_store::refresh_totals(&db, token).await.unwrap();
    let (co, _lines) = checkout_store::load_checkout(&db, token)
        .await
        .unwrap()
        .unwrap();
    assert!(
        co.total_gross_amount > rust_decimal::Decimal::ZERO,
        "fixture must have a positive total so the payment gate is exercised"
    );
    use sea_orm::{ColumnTrait, ConnectionTrait, EntityTrait, QueryFilter, QuerySelect};
    let prev_allow_unpaid: bool = saleor_rustify_db::entities::channel_channel::Entity::find()
        .select_only()
        .column(saleor_rustify_db::entities::channel_channel::Column::AllowUnpaidOrders)
        .filter(saleor_rustify_db::entities::channel_channel::Column::Slug.eq("default-channel"))
        .into_tuple::<bool>()
        .one(&db)
        .await
        .unwrap()
        .unwrap_or(false);
    db.execute(sea_orm::Statement::from_string(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE channel_channel SET allow_unpaid_orders = FALSE WHERE slug = 'default-channel'".into(),
    ))
    .await
    .unwrap();
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "DELETE FROM payment_transactionitem WHERE checkout_id = $1",
        [token.into()],
    ))
    .await
    .unwrap();
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE checkout_checkout SET authorize_status = 'none', charge_status = 'none' WHERE token = $1",
        [token.into()],
    ))
    .await
    .unwrap();
    let res = complete::complete_checkout(&db, token).await;
    db.execute(sea_orm::Statement::from_sql_and_values(
        sea_orm::DatabaseBackend::Postgres,
        "UPDATE channel_channel SET allow_unpaid_orders = $1 WHERE slug = 'default-channel'",
        [prev_allow_unpaid.into()],
    ))
    .await
    .unwrap();
    let err = res.unwrap_err();
    assert!(err.to_string().contains("not authorized"), "{err}");
    checkout_store::delete_checkout_row(&db, token).await.unwrap();
}
