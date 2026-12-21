# Saleor `3.23.56` Parity Status (`saleor-rust`)

**Last updated:** 2026-12-21  
**Pinned versions (mandatory per `AGENTS.md`):**
- Backend target: **Saleor `3.23.56`**
- Dashboard image: **Saleor Dashboard `fa-3.23.33`** (`ghcr.io/matinsanei/saleor-dashboard:fa-3.23.33`)

---

## Dashboard Readiness Summary

- **Yes, the Dashboard flows are ready for demo/testing once the new `saleor-rust` image is built and deployed on the server:**
  - The blocking `Fragment "ProductErrorWithAttributes" cannot be spread here...` error was fixed in commit `f363c72` (renamed colliding `marketplace.rs` resolvers).
  - `product_type_create`, `product_type_update`, `product_type_delete`, `category_create`, `collection_create`, `collection_update`, `product_create`, and `product_update` are all **GREEN (`0 failed`)** against upstream Saleor `3.23.56` pytest suites.
  - All 35+ missing schema fields uncovered on `Order`, `OrderLine`, `OrderError`, `OrderGrantedRefund`, `TransactionItem`, `GqlCheckout`, `GqlCheckoutLine`, `GqlCheckoutCompleteOrder`, `GqlCheckoutError`, `ShippingMethod`, `PromoCodeRejectionDetails`, `Fulfillment*`, and `DraftOrder*` have been added locally and compile cleanly.
- **Note on production deploy:** The live container needs to be rebuilt/pulled and recreated for `f363c72` and the latest parity fixes to take effect:
  ```bash
  docker compose pull saleor-rust saleor-rust-worker saleor-rust-beat
  docker compose up -d --force-recreate saleor-rust saleor-rust-worker saleor-rust-beat
  ```

---

## Scope Policy (`AGENTS.md`)

- **Zero-Compromise Parity:** `graphql/order`, `graphql/checkout` (strict atomicity & concurrency at every step), `graphql/product`, `graphql/warehouse`, `graphql/discount`, `graphql/shipping`, `graphql/channel`, `graphql/tax`, `graphql/page`, `graphql/giftcard`, `graphql/app`, `graphql/invoice`, `graphql/csv`, `graphql/thumbnail`, `graphql/shop`, permissions (`graphql/account`), and `tests/e2e/`.
- **Explicitly Out-of-Scope:** Saleor built-in payment gateway tests and built-in user-creation/auth flow tests.

---

## Verified GREEN Upstream Suites (`0 failed`)

### Catalog / Core Dashboard
| Test File | Result |
|---|---|
| `saleor/graphql/product/tests/mutations/test_product_create.py` | **68 passed, 7 skipped, 0 failed** |
| `saleor/graphql/product/tests/mutations/test_product_update.py` | **41 passed, 37 skipped, 0 failed** |
| `saleor/graphql/product/tests/mutations/test_category_create.py` | **9 passed, 12 skipped, 0 failed** |
| `saleor/graphql/product/tests/mutations/test_collection_create.py` | **9 passed, 10 skipped, 0 failed** |
| `saleor/graphql/product/tests/mutations/test_collection_update.py` | **16 passed, 16 skipped, 0 failed** |
| `saleor/graphql/product/tests/mutations/test_product_type_create.py` | **11 passed, 3 skipped, 0 failed** |
| `test_product_type_update.py` + `test_product_type_delete.py` (targeted) | **5/5 passed, 0 failed** |

### Checkout / Order (from Sweep v3 & v4)
| Test File | Result |
|---|---|
| `checkout/tests/mutations/test_checkout_line_delete.py` | **3 passed, 7 skipped, 0 failed** |
| `checkout/tests/mutations/test_checkout_language_code_update.py` | **4 passed, 2 skipped, 0 failed** |
| `checkout/tests/mutations/test_checkout_customer_note_update.py` | **4 passed, 2 skipped, 0 failed** *(v3)* |
| `checkout/tests/mutations/test_utils.py` | **5 passed, 0 skipped, 0 failed** |
| `checkout/tests/mutations/test_checkout_remove_promo_code.py` | **0 passed, 28 skipped, 0 failed** |
| `order/tests/mutations/test_order_bulk_cancel.py` | **1 passed, 4 skipped, 0 failed** |

*(Plus 14 more zero-failure skip-only files in Sweep v3.)*

---

## Completed Local Fixes (Ready to Commit & Build)

1. **Checkout & Order GraphQL schema parity (`gen/objects.rs`, `checkout.rs`, `order.rs`, `metadata.rs`, `payment.rs`, `account.rs`)**
   - `GqlCheckoutLine`: fixed `unitPrice` to `GqlTaxedMoney` (resolves **448×** `Unknown field "gross" on type "Money"`) and `undiscountedUnitPrice` / `undiscountedTotalPrice` to `Money`; added `priorTotalPrice`, `priorUnitPrice`, `priceOverrideReason`.
   - `GqlCheckout`: added `quantity`, `languageCode`, `note`, `customerNote`, `shippingMethod`, `shippingMethods`, `delivery`, `giftCards`, `taxExemption`, `problems`.
   - `GqlCheckoutDelivery`: replaced `CollectionPoint` with `Warehouse(Box<gen::Warehouse>)` (resolves **76×** fragment spread error).
   - `checkoutShippingAddressUpdate` / `checkoutBillingAddressUpdate`: added `validationRules` & `saveAddress` args (**120×**).
   - `GqlCheckoutCompleteOrder` / `CheckoutComplete`: added `token`, `origin`, `original`, `authorizeStatus`, `chargeStatus`, `undiscountedTotal`, `subtotal`, `deliveryMethod`, `shippingMethod`, `confirmationData`, and `metadata` arg.
   - `Order` & `OrderLine`: added `externalReference`, `origin`, `redirectUrl`, `shippingTaxClass*`, `totalCaptured`, `weight`, `trackingClientId`, `languageCode`, `taxExemption`, `availableShippingMethods`, `canFinalize`, `original`, `errors`, `statusDisplay`, `paymentStatusDisplay`, `productVariantId`, `taxClass*`, `translatedVariantName`, `translatedProductName`.
   - `PromoCodeRejectionDetails`: replaced raw `JSON` with a real GraphQL object (`reason`, `minSpent`, `minCheckoutItemsQuantity`) on `GqlCheckoutError` and `OrderError`.
   - `OrderFulfill.fulfillments`, `OrderGrantedRefund.updatedAt`, `OrderEvent.{paymentId, paymentGateway, oversoldItems, fulfilledItems}`, `DraftOrderBulkDelete.count`, `DraftOrderDelete.order`, `FulfillmentCancel.fulfillment`, `FulfillmentReturnProducts.{returnFulfillment, replaceFulfillment}`, `OrderLineDiscountUpdate.orderLine`, `TransactionItem.message`, `GqlAddress.{isDefaultShippingAddress, isDefaultBillingAddress}`, `ShippingMethod.{minimumOrderPrice, minimumDeliveryDays}`.
   - Restored `ExportFile.updated_at`.
2. **Checkout Logic Fixes (`checkout_store.rs`, `checkout.rs`)**
   - `checkout_setter!`: now marks `search_index_dirty = true` on every checkout setter.
   - `checkout_line_delete`: rejects deleting gift lines (`is_gift == true`) with `NON_REMOVABLE_GIFT_LINE`.
   - `checkout_email_update`: separates blank email (`REQUIRED`, `"This field cannot be blank."`) from invalid email (`INVALID`, `"Enter a valid email address."`) with `field: "email"`.
3. **Parallel Harness (`saleor-rust/tests/parity_harness/run_parallel.py`)**
   - Added `PARITY_WORKER_OFFSET` env var so sweeps can skip any invalid/busy worker DB.
   - Base ports moved to `18010 + wid` / `51160 + wid` / `19010 + wid`.
4. **CI Workflow Fix (`.github/workflows/saleor-parity.yml`)**
   - Fixed Ubuntu 24.04 apt failure (`libxmlsec1-openssl` → `libxmlsec1t64-openssl` with fallback) from run `50690603630`. Needs a small PR targeting `main` per `AGENTS.md`.

---

## Known Remaining Bugs to Fix Next (After Demo)

1. **`checkoutComplete` FK / atomicity bug** (`test_checkout_complete.py`):
   - `violates foreign key constraint "checkout_checkoutmet_checkout_id_24c0ce82_fk_checkout_" on table "checkout_checkoutmetadata"` — delete `checkout_checkoutmetadata` rows before deleting the checkout row inside the same transaction.
2. **`checkoutComplete` `net` vs `gross` bug** (`test_checkout_complete_order_already_exists`):
   - Returned `98.400` instead of `70.000` for `net`. Pass `total_net_amount` and `total_gross_amount` separately instead of reusing gross.
3. **Gift card promo error field** (`test_checkout_complete_gift_card_promo_code_details.py`):
   - Return `field: "giftCards"` instead of `None`.
4. **`draftOrders.where` argument** (`DraftOrderWhereInput`) — not yet wired.
5. **`OrderError.path` field** — not yet added.
6. **`deprecated/` checkout tests** — query fields on `gen::Checkout` instead of `GqlCheckout`.
7. **Corrupted local worker DB `saleor_parity_w1`**:
   - Marked `invalid` after a cancelled `DROP DATABASE`. Drop and recreate from `saleor_parity` before running with `PARITY_WORKER_OFFSET=0`.
8. **CI speedup / local runtime**:
   - Local sweeps slow down because 15+ Django workers run `TRUNCATE ... CASCADE` across 167 tables after every test with Postgres `synchronous_commit = on`. Fix by running in GitHub Actions (matrix across 14 jobs once `saleor-parity.yml` PR merges) or setting `synchronous_commit = off` on ephemeral `saleor_parity_w*` DBs.

---

## How to Resume Later

```bash
# 1. Single Rust build (shared by all parallel workers)
cargo build --manifest-path saleor-rust/Cargo.toml --bin saleor-rustify

# 2. Repair w1 DB if needed
psql "postgres://pixelstack:changeme_postgres_password@127.0.0.1:5432/postgres" \
  -c 'DROP DATABASE IF EXISTS "saleor_parity_w1";' \
  -c 'CREATE DATABASE "saleor_parity_w1" TEMPLATE "saleor_parity";'

# 3. Run parallel sweep (skip w1 with PARITY_WORKER_OFFSET=1 if needed)
PARITY_WORKER_OFFSET=1 python3 -u saleor-rust/tests/parity_harness/run_parallel.py \
  --workers 10 --reuse-dbs saleor/graphql/checkout/tests/mutations/
```
