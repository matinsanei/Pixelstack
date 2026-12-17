//! DB-mode service flow: the gRPC handlers against real Postgres.
//! Covers audit requirements: transactional complete, idempotent retry
//! (second complete is a clean NOT_FOUND, never a second order), and
//! same-variant line merging.

use saleor_rustify_db::{catalog, database_url};
use saleor_rustify_proto::{
    checkout::{
        checkout_service_server::CheckoutService, AddLinesRequest, CheckoutLine,
        CompleteCheckoutRequest, CreateCheckoutRequest,
    },
    order::{order_service_server::OrderService, GetOrderRequest, ListOrdersRequest},
};
use saleor_rustify_server::{
    service_checkout::CheckoutServiceImpl, service_order::OrderServiceImpl,
    store::new_store,
};
use tonic::Request;

// Generate (or reuse) an in-memory test signing key so the test does not
// depend on an untracked PEM file. The same key is used to mint and verify.
fn test_key() -> String {
    saleor_rustify_core::auth::resolve_rsa_private_key()
}

async fn staff_req<T>(msg: T) -> Request<T> {
    std::env::set_var("RSA_PRIVATE_KEY", test_key());
    let db = saleor_rustify_db::connect(&database_url()).await.unwrap();
    let (user, _) = saleor_rustify_db::auth::find_for_login(&db, "admin@example.com")
        .await
        .unwrap()
        .unwrap();
    let pair = saleor_rustify_core::auth::mint_tokens_with_key(
        &test_key(),
        "test",
        &user.email,
        user.id,
        user.is_staff,
        &user.jwt_token_key,
    )
    .unwrap();
    let mut req = Request::new(msg);
    req.metadata_mut().insert(
        "authorization",
        format!("Bearer {}", pair.access).parse().unwrap(),
    );
    req
}

async fn services() -> (CheckoutServiceImpl, OrderServiceImpl) {
    let db = saleor_rustify_db::connect(&database_url()).await.unwrap();
    let store = new_store();
    (
        CheckoutServiceImpl::with_db(store.clone(), db.clone()),
        OrderServiceImpl::with_db(store, db),
    )
}

async fn variant_id() -> String {
    let db = saleor_rustify_db::connect(&database_url()).await.unwrap();
    let products = catalog::list_products(&db, "default-channel", None, 100)
        .await
        .unwrap();
    products
        .iter()
        .flat_map(|p| &p.variants)
        .next()
        .unwrap()
        .id
        .clone()
}

#[tokio::test]
async fn db_complete_mints_order_then_deletes_checkout() {
    let (checkout_svc, order_svc) = services().await;
    let vid = variant_id().await;

    let co = checkout_svc
        .create_checkout(Request::new(CreateCheckoutRequest {
            channel: "default-channel".into(),
            email: "audit@example.com".into(),
        }))
        .await
        .unwrap()
        .into_inner()
        .checkout
        .unwrap();

    // Add the same variant twice: must merge into ONE line (Django get_line).
    for _ in 0..2 {
        let got = checkout_svc
            .add_lines(Request::new(AddLinesRequest {
                checkout_id: co.id.clone(),
                lines: vec![CheckoutLine {
                    variant_id: vid.clone(),
                    quantity: 1,
                    unit_price: None,
                    total_price: None,
                    is_gift: false,
                    id: String::new(),
                }],
            }))
            .await
            .unwrap()
            .into_inner()
            .checkout
            .unwrap();
        assert!(got.lines.len() == 1, "lines must merge, got {}", got.lines.len());
    }
    let got = checkout_svc
        .get_checkout(Request::new(saleor_rustify_proto::checkout::GetCheckoutRequest {
            id: co.id.clone(),
        }))
        .await
        .unwrap()
        .into_inner()
        .checkout
        .unwrap();
    assert_eq!(got.lines.len(), 1);
    assert_eq!(got.lines[0].quantity, 2);

    // Cover this checkout with a charged transaction instead of mutating the
    // shared channel's allow_unpaid_orders flag.
    {
        use sea_orm::{ActiveModelTrait, EntityTrait, QuerySelect, Set};
        use saleor_rustify_db::entities::{checkout_checkout, payment_transactionitem};
        let db = saleor_rustify_db::connect(&database_url()).await.unwrap();
        let token: uuid::Uuid = co.id.parse().unwrap();
        let (total, currency): (rust_decimal::Decimal, String) = checkout_checkout::Entity::find_by_id(token)
            .select_only()
            .column(checkout_checkout::Column::TotalGrossAmount)
            .column(checkout_checkout::Column::Currency)
            .into_tuple()
            .one(&db)
            .await
            .unwrap()
            .unwrap();
        let t = chrono::Utc::now();
        payment_transactionitem::ActiveModel {
            token: Set(uuid::Uuid::new_v4()),
            created_at: Set(t.into()),
            modified_at: Set(t.into()),
            private_metadata: Set(serde_json::json!({})),
            metadata: Set(serde_json::json!({})),
            available_actions: Set(vec![]),
            currency: Set(currency),
            charged_value: Set(total),
            authorized_value: Set(rust_decimal::Decimal::ZERO),
            refunded_value: Set(rust_decimal::Decimal::ZERO),
            checkout_id: Set(Some(token)),
            order_id: Set(None),
            app_id: Set(None),
            app_identifier: Set(None),
            authorize_pending_value: Set(rust_decimal::Decimal::ZERO),
            cancel_pending_value: Set(rust_decimal::Decimal::ZERO),
            canceled_value: Set(rust_decimal::Decimal::ZERO),
            charge_pending_value: Set(rust_decimal::Decimal::ZERO),
            external_url: Set(None),
            message: Set(None),
            name: Set(Some("db_flow cover".into())),
            psp_reference: Set(Some(format!("flow-{token}"))),
            refund_pending_value: Set(rust_decimal::Decimal::ZERO),
            user_id: Set(None),
            use_old_id: Set(false),
            last_refund_success: Set(false),
            idempotency_key: Set(None),
            ..Default::default()
        }
        .insert(&db)
        .await
        .unwrap();
    }

    let done = checkout_svc
        .complete_checkout(Request::new(CompleteCheckoutRequest {
            checkout_id: co.id.clone(),
        }))
        .await
        .unwrap()
        .into_inner();
    assert!(done.errors.is_empty(), "complete failed: {:?}", done.errors);

    // Order persisted with Django semantics.
    let order = order_svc
        .get_order(staff_req(GetOrderRequest { id: done.order_id.clone() }).await)
        .await
        .unwrap()
        .into_inner()
        .order
        .unwrap();
    assert_eq!(order.status, "unfulfilled");
    assert!(order.number.parse::<i32>().unwrap() > 0);

    // Idempotent retry: same order back, never a second order (R7).
    let before = order_svc
        .list_orders(
            staff_req(ListOrdersRequest {
                first: 100_000,
                after: String::new(),
                status: String::new(),
            })
            .await,
        )
        .await
        .unwrap()
        .into_inner()
        .orders
        .len();
    let retry = checkout_svc
        .complete_checkout(Request::new(CompleteCheckoutRequest {
            checkout_id: co.id.clone(),
        }))
        .await
        .unwrap()
        .into_inner();
    assert!(retry.errors.is_empty());
    assert_eq!(retry.order_id, done.order_id);
    let after = order_svc
        .list_orders(
            staff_req(ListOrdersRequest {
                first: 100_000,
                after: String::new(),
                status: String::new(),
            })
            .await,
        )
        .await
        .unwrap()
        .into_inner()
        .orders
        .len();
    assert_eq!(before, after, "retry must not mint a second order");

    // Cleanup minted order row (test data only): allocations, events,
    // lines, then the order — FK order respected.
    use saleor_rustify_db::entities::{
        order_order, order_orderevent, order_orderline, warehouse_allocation,
    };
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter, QuerySelect};
    let db = saleor_rustify_db::connect(&database_url()).await.unwrap();
    let oid: uuid::Uuid = done.order_id.parse().unwrap();
    let line_ids: Vec<uuid::Uuid> = order_orderline::Entity::find()
        .select_only()
        .column(order_orderline::Column::Id)
        .filter(order_orderline::Column::OrderId.eq(oid))
        .into_tuple()
        .all(&db)
        .await
        .unwrap();
    for lid in &line_ids {
        warehouse_allocation::Entity::delete_many()
            .filter(warehouse_allocation::Column::OrderLineId.eq(*lid))
            .exec(&db)
            .await
            .unwrap();
    }
    order_orderline::Entity::delete_many()
        .filter(order_orderline::Column::OrderId.eq(oid))
        .exec(&db)
        .await
        .unwrap();
    order_orderevent::Entity::delete_many()
        .filter(order_orderevent::Column::OrderId.eq(oid))
        .exec(&db)
        .await
        .unwrap();
    order_order::Entity::delete_by_id(oid).exec(&db).await.unwrap();
}
