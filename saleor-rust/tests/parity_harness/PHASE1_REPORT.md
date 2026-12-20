# Parity harness Phase 1 — execution report

Local only. Upstream Saleor tests were not modified. No product code was
changed in this phase (per instruction: fix nothing until review).

## Environment

- Upstream: `/tmp/scratchpad/saleor-upstream` @ `3.23.56`
- Shared DB: `saleor_parity` on `127.0.0.1:5432` (schema + `django_migrations`
  copied from the running stack's `saleor_shop2`; isolated database, nothing
  else touched)
- Rust server: `target/debug/saleor-rustify` on `127.0.0.1:8010`, same DB,
  no Redis/cache in the server (`grep` for `OnceLock|DashMap|Redis` in
  `crates/graphql` + `crates/server` = none), so fixture rows are visible
  immediately
- Django side: `CACHE_URL=locmem://`, serial (`-n0`), `--reuse-db`,
  `django_db(transaction=True)` on every test, Django flush patched to
  `CASCADE` because saleor-rust keeps `rustygod_product_embedding` (FK to
  `product_product`) in the same schema
- Auth: RS256 test key from `saleor/tests/settings.py`; `RSA_PRIVATE_KEY`
  converted to PKCS#8 + `RSA_PUBLIC_KEY` exported, because
  `crates/core/src/auth.rs::decoding_key_from` parses the private key with
  `from_pkcs8_pem` (the Django test key is PKCS#1 `BEGIN RSA PRIVATE KEY`)

## Commands

See `README.md`. Summary:

```bash
/tmp/scratchpad/start_parity_server.sh
cd /tmp/scratchpad/saleor-upstream
DATABASE_URL=postgres://pixelstack:changeme_postgres_password@127.0.0.1:5432/saleor_parity \
CACHE_URL=locmem:// \
PYTHONPATH=/home/matin/Desktop/dev/PixelStack-Enterprise/saleor-rust/tests \
.venv/bin/python -m pytest -n0 -p no:randomly -p parity_harness.plugin --reuse-db \
  -q saleor/graphql/product/tests/mutations/test_product_create.py \
     saleor/graphql/product/tests/mutations/test_product_update.py \
  -rs --junitxml=/tmp/parity_both.xml
```

## Results (last full run, after server rebuild, faithful `JWT` header)

| File | Collected | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| `test_product_create.py` | 80 | 0 | 73 | 7 |
| `test_product_update.py` | 85 | 0 | 48 | 37 |
| **Total** | **165** | **0** | **121** | **44** |

Runtime: 618 s for 165 tests (≈3.7 s/test, mostly Postgres `TRUNCATE` per test).

### Skip reasons (44)

| Reason | Count |
|---|---:|
| `uses unittest.mock.patch` | 35 |
| `uses monkeypatch fixture` | 5 |
| `uses freezegun` | 4 |

All skips carry the exact reason in the pytest summary (`-rs`).

### Why 0 passed

Every node here passes `permissions=[permission_manage_products]` to
`post_graphql`. Upstream's helper first sends the request **without** the
permission and asserts `errors[0].extensions.exception.code ==
"PermissionDenied"`. Our server never gets that far, because three gaps stack
in this order:

1. The document itself fails GraphQL validation (`schema-mismatch`,
   `missing-field`).
2. Even with a valid document, `Authorization: JWT <token>` is ignored
   (`auth/permission`).
3. With `Authorization: Bearer <token>`, the server answers
   `permission denied: one of manage_products required` but without
   `extensions.exception.code`, so the assertion crashes
   (`error-object-shape`).

Tested directly with `RUST_PARITY_AUTH_PREFIX=Bearer` and a single test
(`test_update_product_name`): the response was
`{"data":null,"errors":[{"message":"permission denied: one of manage_products required","locations":[...],"path":["productUpdate"]}]}`
— no `extensions` key → `KeyError: 'extensions'`.

## Categorized failures (121)

| # tests | Category | Root cause | Example test |
|---:|---|---|---|
| 66 | `missing-field` | `Product.taxType` and `Product.chargeTaxes` do not exist on our `Product` type | `test_create_product_without_slug_and_not_allowed_characters_for_slug_in_name` |
| 8 | `missing-field` | `categoryExternalReference` missing on `ProductCreateInput` / `ProductInput` | `test_create_with_invalid_category_or_collection_external_references[...]` |
| 5 | `missing-field` | `collectionExternalReferences` missing on `ProductCreateInput` / `ProductInput` | `test_create_with_category_and_collection_external_references` |
| 1 | `missing-field` | `ProductUpdate.productErrors` (deprecated field) missing | `test_update_product_with_attribute_without_id_or_external_ref` |
| 1 | `missing-field` | `Product.assignedAttribute` missing | `test_update_product_without_supplying_required_product_attribute` |
| 1 | `missing-field` | `AssignedSwatchAttributeValue.hexColor` missing | `test_update_product_with_attribute_without_id_or_external_ref` (second query) |
| 1 | `error-object-shape` | validation errors carry no `extensions.exception.code` | every validation failure below |
| 39 | `auth/permission` | `Authorization: JWT ...` not parsed; server only reads `Bearer` / `authorization-bearer` (`crates/server/src/main.rs:239`) | all update tests with a valid selection set |
| 39 | `error-object-shape` | permission error has no `extensions.exception.code` (upstream shape: `{"extensions":{"exception":{"code":"PermissionDenied"}}}`) | `test_update_product_name` |
| 44 | — | skipped (`mock` / `monkeypatch` / `freezegun`) | — |

Counts for the `missing-field` rows overlap with `error-object-shape` (the
missing field causes the validation error; the shape gap is what makes the
helper crash). The dominant single blocker is `Product.taxType` +
`Product.chargeTaxes`.

## Minimal reproducers

**1. Missing `Product` fields**

Query (from `test_product_create.py`):

```graphql
mutation {
  productCreate(input: {$productType: ID!, name: "x"}) {
    product { id chargeTaxes taxType { taxCode description } }
    errors { field message code }
  }
}
```

Actual:
`{"data":null,"errors":[{"message":"Unknown field \"chargeTaxes\" on type \"Product\"."},{"message":"Unknown field \"taxType\" on type \"Product\"."}]}`

Expected: both fields exist; `chargeTaxes: Boolean`, `taxType: TaxType`
(see `saleor-3.23.56-schema.graphql`).

**2. Missing input fields**

```graphql
mutation {
  productCreate(input: {productType: "PT_1", categoryExternalReference: "c1"}) {
    product { id } errors { field message code }
  }
}
```

Actual: `Invalid value for argument "input", unknown field
"categoryExternalReference" of type "ProductCreateInput"`.

**3. `Authorization: JWT` ignored**

```bash
curl -s http://127.0.0.1:8010/graphql/ \
  -H 'Content-Type: application/json' \
  -H "Authorization: JWT $DJANGO_USER_TOKEN" \
  -d '{"query":"mutation { productUpdate(id: \"UHJvZHVjdDox\", input: {}) { errors { field message } } }"}'
```

Actual: `{"errors":[{"message":"authentication required","path":["productUpdate"]}]}`.

Same token with `Authorization: Bearer $DJANGO_USER_TOKEN` authenticates and
returns `permission denied: one of manage_products required`.

**4. Error object shape**

Upstream response (Django) for a permission error:

```json
{"data":null,"errors":[{"message":"You do not have permission to perform this action.","extensions":{"exception":{"code":"PermissionDenied"}},"path":["productUpdate"]}]}
```

Our response:

```json
{"data":null,"errors":[{"message":"permission denied: one of manage_products required","locations":[...],"path":["productUpdate"]}]}
```

Tests assert `content["errors"][0]["extensions"]["exception"]["code"]`.
Missing `extensions` breaks `assert_no_permission` in
`saleor/graphql/tests/utils.py:25`.

## Harness facts worth keeping

- `django_db(transaction=True)` + `-n0` is required: with the default
  transaction wrapping, fixture rows never reach the Rust process.
- `--reuse-db` with `settings.DATABASES["default"]["TEST"]["NAME"] =
  "saleor_parity"` makes pytest-django use the shared DB instead of creating
  `test_saleor_parity`.
- Django `flush` must be patched to `TRUNCATE ... CASCADE` because of
  `rustygod_product_embedding` (a Rust-owned table in the Saleor schema).
- `monkeypatch` must be detected from the test's own parameters, not from
  `item.fixturenames`: autouse fixtures pull in `monkeypatch` for every test,
  which silently skipped 80/80 tests on the first attempt.
- JWT: Django test settings embed a PKCS#1 key; `saleor-rust` decodes with
  `from_pkcs8_pem`, so convert to PKCS#8 or pass `RSA_PUBLIC_KEY`.
- The `target/debug/saleor-rustify` binary in the tree was older than the
  source (`ProductUpdate.product` was missing in the running binary); a
  rebuild changed 38 failures from "unknown field `product`" to the real
  auth/error-shape causes. Always rebuild before a run.

## Fix round 1 (product code)

Landed, verified with focused runs (not yet a full 165-test rerun):

- Schema: `Product.taxType`, `Product.chargeTaxes`, `Product.assignedAttribute`,
  `Product.assignedAttributes`, `ProductUpdate.productErrors`,
  `AssignedSwatchAttributeValue.hexColor`, `ProductCreateInput`/`ProductInput`
  `categoryExternalReference` + `collectionExternalReferences`,
  `ProductError.code` is now the `ProductErrorCode` enum. Snapshot
  `crates/graphql/schema.graphql` regenerated.
- Auth: `Authorization: JWT <token>` accepted again (`crates/server/src/main.rs`).
- Errors: permission failures now carry
  `extensions.exception.code = "PermissionDenied"` and the upstream message
  (`crates/graphql/src/common.rs::permission_denied`).
- `productCreate` / `productUpdate` rewritten in
  `crates/graphql/src/product_crud.rs`: validation (name/slug/weight/external
  refs/category + collection external refs), unique checks, slug generation,
  weight conversion (grams, default unit, 3-decimal rounding), metadata, full
  `Product` payload, and a first pass of attribute assignment.
- `WeightScalar` accepts `{value, unit}` and plain numbers/strings.

Sample verified results after the fix (serial, shared DB):
- `test_update_product_name`, `test_update_with_category_and_collection_external_references`,
  `test_update_with_empty_collection_external_references_clears_collections`,
  `test_update_product_with_non_unique_external_reference`: 4/4 passed.
- Earlier subset of 21 update tests: 12 passed before the payload SQL fix; the
  9 failures were the `v.input_type` column bug, since fixed.

Still open before 165/165: attribute value semantics (rich text / plain text /
file / references / numeric / dates / required checks, exact error
`attributes`/`values` lists), `productErrors` parity details, and a full
rerun of both files.
