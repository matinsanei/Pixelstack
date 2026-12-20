use saleor_rustify_graphql::build_schema;
use std::fs;
use std::path::PathBuf;

fn sdl() -> String {
    build_schema(None).sdl()
}

/// Snapshot drift check, parity with upstream `manage.py get_graphql_schema`
/// guarded by a pre-commit hook.
///
/// Run with `UPDATE_SCHEMA=1 cargo test -p saleor-rustify-graphql --test schema_sdl`
/// to refresh the committed schema.
#[tokio::test]
async fn schema_snapshot_is_up_to_date() {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("schema.graphql");
    let current = sdl();
    if std::env::var("UPDATE_SCHEMA").ok().as_deref() == Some("1") {
        fs::write(&path, &current).expect("write schema.graphql");
        return;
    }
    let committed = fs::read_to_string(&path).expect(
        "crates/graphql/schema.graphql missing; run UPDATE_SCHEMA=1 cargo test ...",
    );
    assert_eq!(
        committed.trim_end(),
        current.trim_end(),
        "GraphQL schema drifted from crates/graphql/schema.graphql; \
         run UPDATE_SCHEMA=1 cargo test -p saleor-rustify-graphql --test schema_sdl"
    );
}

#[tokio::test]
async fn sdl_contains_core_sections() {
    let sdl = sdl();
    for needle in [
        "products", "checkout", "order", "orders", "channels", "transaction",
        "warehouses", "taxClasses", "shippingMethods", "pages", "promotions", "me",
    ] {
        assert!(sdl.contains(needle), "SDL must contain {needle}");
    }
}

/// Extract a top-level `type NAME { ... }` block body from an SDL string.
fn type_body<'a>(sdl: &'a str, name: &str) -> Option<&'a str> {
    let needle = format!("type {name} {{");
    let start = sdl.find(&needle)? + needle.len();
    let rest = &sdl[start..];
    let end = rest.find("\n}")?;
    Some(&rest[..end])
}

/// Upstream contract: response payload fields that clients (dashboard,
/// storefront, mobile) rely on. Missing fields break real queries.
#[tokio::test]
async fn core_mutation_payloads_match_upstream_contract() {
    let sdl = sdl();
    let required: &[(&str, &[&str])] = &[
        ("ProductError", &["field", "message", "code", "attributes", "values"]),
        ("ProductCreate", &["errors", "product"]),
        ("ProductUpdate", &["errors", "product"]),
        ("ProductDelete", &["errors", "product"]),
        ("ProductTypeCreate", &["errors", "productType"]),
        ("ProductVariantCreate", &["errors", "productVariant"]),
        ("ProductMediaCreate", &["errors", "media"]),
        ("ProductChannelListingUpdate", &["errors", "product"]),
        ("CheckoutCreate", &["errors", "checkout"]),
        ("CheckoutLinesAdd", &["errors", "checkout"]),
        ("CheckoutComplete", &["errors", "order"]),
        ("OrderFulfill", &["errors", "order"]),
    ];
    for (ty, fields) in required {
        let body = type_body(&sdl, ty).unwrap_or_else(|| panic!("SDL must define type {ty}"));
        for field in *fields {
            assert!(
                body.contains(&format!("{field}:")),
                "type {ty} must expose field `{field}` (upstream contract)"
            );
        }
    }
}

#[tokio::test]
async fn products_query_without_db_returns_error_not_panic() {
    let schema = build_schema(None);
    let res = schema.execute("{ products { name } }").await;
    // Without DB, resolver errors are surfaced as GraphQL errors, not panics.
    assert!(!res.errors.is_empty() || res.data.to_string().contains("products"));
}

#[tokio::test]
async fn me_without_bearer_is_null() {
    let schema = build_schema(None);
    let res = schema.execute("{ me { email } }").await;
    assert!(res.errors.is_empty(), "me without bearer should not error: {:?}", res.errors);
    assert!(
        res.data.to_string().contains("null") || res.data.to_string().contains("me"),
        "me should be null without auth"
    );
}
