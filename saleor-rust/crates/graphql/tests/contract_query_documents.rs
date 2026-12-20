//! Client-document validation tests.
//!
//! These mirror upstream Saleor's integration tests: real GraphQL documents
//! (the ones the dashboard/storefront/mobile send) are validated against the
//! built schema. No database is needed: validation errors (unknown field,
//! unknown argument, bad fragment spread) surface before any resolver runs.
//!
//! This catches the class of failures like
//! `Fragment "ProductErrorWithAttributes" cannot be spread here`.

use saleor_rustify_graphql::build_schema;

/// Validation-level error markers. Resolver/auth/DB errors are ignored.
fn is_validation_error(msg: &str) -> bool {
    let m = msg.to_lowercase();
    // Runtime variable errors are not schema validation errors.
    if m.starts_with("variable ") {
        return false;
    }
    m.contains("unknown field")
        || m.contains("unknown argument")
        || m.contains("cannot be spread here")
        || m.contains("is not defined")
        || m.contains("syntax error")
        || m.contains("expected type")
        || m.contains("unknown fragment")
}

async fn assert_valid(name: &str, doc: &str) {
    let schema = build_schema(None);
    let res = schema.execute(doc).await;
    let bad: Vec<String> = res
        .errors
        .iter()
        .map(|e| e.message.clone())
        .filter(|m| is_validation_error(m))
        .collect();
    assert!(bad.is_empty(), "{name} has validation errors: {bad:#?}");
}

const PRODUCT_ERROR_FRAGMENT: &str = r#"
fragment ProductErrorWithAttributes on ProductError {
  field
  message
  code
  attributes
  values
}
"#;

#[tokio::test]
async fn product_create_document_is_valid() {
    let doc = format!(
        r#"
        {fragment}
        mutation CreateProduct($input: ProductCreateInput!) {{
          productCreate(input: $input) {{
            product {{ id name slug }}
            errors {{ ...ProductErrorWithAttributes }}
          }}
        }}
        "#,
        fragment = PRODUCT_ERROR_FRAGMENT
    );
    assert_valid("productCreate", &doc).await;
}

#[tokio::test]
async fn product_update_and_delete_documents_are_valid() {
    let update = format!(
        r#"
        {fragment}
        mutation UpdateProduct($id: ID!, $input: ProductInput!) {{
          productUpdate(id: $id, input: $input) {{
            product {{ id name }}
            errors {{ ...ProductErrorWithAttributes }}
          }}
        }}
        "#,
        fragment = PRODUCT_ERROR_FRAGMENT
    );
    assert_valid("productUpdate", &update).await;

    let delete = format!(
        r#"
        {fragment}
        mutation DeleteProduct($id: ID!) {{
          productDelete(id: $id) {{
            product {{ id name }}
            errors {{ ...ProductErrorWithAttributes }}
          }}
        }}
        "#,
        fragment = PRODUCT_ERROR_FRAGMENT
    );
    assert_valid("productDelete", &delete).await;
}

#[tokio::test]
async fn product_type_and_variant_documents_are_valid() {
    let doc = r#"
        mutation {
          productTypeCreate(input: {name: "T", slug: "t"}) {
            productType { id name }
            errors { field message code }
          }
        }
        "#;
    assert_valid("productTypeCreate", doc).await;

    let doc = r#"
        mutation {
          productVariantCreate(input: {product: "p", sku: "s"}) {
            productVariant { id sku }
            errors { field message code }
          }
        }
        "#;
    assert_valid("productVariantCreate", doc).await;
}

#[tokio::test]
async fn checkout_and_order_documents_are_valid() {
    let doc = r#"
        mutation {
          checkoutCreate(input: {channel: "default-channel", lines: []}) {
            checkout { id token }
            errors { field message code }
          }
        }
        "#;
    assert_valid("checkoutCreate", doc).await;

    let doc = r#"
        mutation {
          checkoutLinesAdd(id: "c", lines: []) {
            checkout { id }
            errors { field message code }
          }
        }
        "#;
    assert_valid("checkoutLinesAdd", doc).await;

    let doc = r#"
        mutation {
          checkoutComplete(id: "c") {
            order { id number }
            errors { field message code }
          }
        }
        "#;
    assert_valid("checkoutComplete", doc).await;

    let doc = r#"
        mutation {
          orderFulfill(order: "o", input: {lines: []}) {
            order { id status }
            errors { field message code }
          }
        }
        "#;
    assert_valid("orderFulfill", doc).await;
}

#[tokio::test]
async fn storefront_catalog_and_checkout_queries_are_valid() {
    let queries = [
        "{ shop { name defaultCountry { code } } }",
        "{ products(first: 10, channel: \"default-channel\") { edges { node { id name slug } } } }",
        "{ product(id: \"p\", channel: \"default-channel\") { id name } }",
        "{ channels { slug currencyCode } }",
        "{ checkout(id: \"c\") { id token totalPrice { gross { amount } } } }",
        "{ order(id: \"o\") { id number status } }",
        "{ me { id email } }",
    ];
    for q in queries {
        assert_valid("storefront query", q).await;
    }
}
