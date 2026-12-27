# `/goal` Parity Progress Ledger

**Goal**: Maximize verified Saleor `3.23.49` parity (targeting ≥60% in-scope tests/files genuinely passing AND green, zero compiler warnings, zero fake passes, strict honesty on skips).

## Scope Universe
- **Upstream total**: `1,252` files / `13,282` tests
- **Out of scope**: `329` Django internal files (`4,207` tests) + `32` `graphql/payment` files (`563` tests)
- **In scope**: **`891` files / `8,512` tests**
- **60% target**: **`5,108` passed tests** / **`535` green files** (tracked strictly honestly)

## Baseline (before this `/goal` session)
- **Executed / triaged**: `381 / 891` files (`42.8%`) | `3,345 / 8,512` tests (`39.3%`)
- **Latest deduplicated results**: `889p / 1,797f / 659s` | `36` green files (`22` checkout/product + `14` waves A/B/C/D/spotcheck)

## Global SDL Gap Audit (2026-12-26)
- `Query` missing fields: **2** (`_entities`, `_service` — federation)
- `Mutation` missing fields: **1** (`shopFetchTaxRates`)
- `Edges` missing `cursor`: **23**
- `Connections` missing `totalCount`: **11** (`pageInfo`: **2**)
- `ObjectWithMetadata` missing `metafield`/`metafields`/`privateMetafield`/`privateMetafields`: **34 types × 4 = 136 fields**
- `Query` fields with missing args: **14**
- `Mutation` fields with missing args: **17**
- Scalar/Money/Date/ID type mismatches across entire schema: **24** (mostly `Date` vs `DateTime`/`String`)

## Completed Changes in This `/goal` Session (0 warnings, `cargo build` green)
- `GqlDate` scalar + `GiftCard*Input.expiryDate`, `GiftCard.expiryDate`, `GiftCardEvent.{expiryDate, oldExpiryDate}`
- `Order.original` (`Order` → `ID`), `Order.discount`, `Order.discountName`, `Order.shippingTaxRate`, `Order.translatedDiscountName`, `Order.availableCollectionPoints`, `OrderGrantRefundUpdate.grantedRefund`, `OrderLinesCreate.orderLines`, `OrderLineDiscountRemove.orderLine`, `OrderLineDelete.orderLine`, `FulfillmentApprove.fulfillment`, `FulfillmentUpdateTracking.fulfillment`, `Fulfillment.statusDisplay`, `OrderEvent.reference`, `OrderNoteAdd.event`, `OrderNoteUpdate.event`, `OrderAddNote.event`, `OrderLine.saleId`
- `OrderFulfill`: return structured `INSUFFICIENT_STOCK` on `field: "quantity"` instead of top-level GraphQL error; `FulfillmentReturnProducts`: `reason` optional
- `Page.{contentJson, created, assignedAttributes, assignedAttribute, attribute, publicationDate}`, `PageBulkDelete.count`, `PageTypeBulkDelete.count`, `PageBulkPublish.count`, `PageDelete.page`, `Attribute.filterableInDashboard`
- `GiftCardBulkCreate.count`, `GiftCardBulkDelete.count`, `GiftCardDelete.giftCard`, `GiftCard.{user, usedBy, usedByEmail, startDate, endDate}`
- `Invoice.{externalUrl, message, updatedAt}`, `ExportFile.message`
- **`ObjectWithMetadata`**: added `GqlMetadata` scalar + `metafield`/`metafields`/`privateMetafield`/`privateMetafields` on **all 33 types + interface**, added `Checkout(Checkout)` to `ObjectWithMetadata` & `Node`, gated `privateMetadata`/`privateMetafield`/`privateMetafields` with `require_staff_or_app`, added per-type permission map `perm_for_type` + `Payment` perm gate in `metadata.rs`
- Real DB metadata loading wired into `assemble_page`, `assemble_page_type`, `assemble_voucher`, `assemble_shipping_method`, `assemble_sale`, `assemble_tax_class`, `assemble_menu`, `site_all_metadata`, `warehouse_gen`, `account.rs` (`user.private_metadata`), `apps.rs` (`mini_app`), `catalog.rs` (`category`, `collection`, `category_payload`)
- `Query` missing args added globally: `page(slugLanguageCode, channel)`, `pages(channel)`, `product(slugLanguageCode, externalReference)`, `productVariant(externalReference)`, `category(slugLanguageCode)`, `collection(slugLanguageCode, channel)`, `order(externalReference)`, `draftOrders(where)`, `checkout(token)`, `attributes(where, search, channel)`, `exportFiles(sortBy)`, `sales(query)`, `vouchers(query)`
- **All 19 remaining `Edge.cursor` + all 9 remaining `Connection.totalCount` + `TaxConfigurationCountableConnection.pageInfo`** added globally
- Fixed `run_parallel.py` `OUT_DIR.resolve()` so relative `PARITY_OUT_DIR` paths never drop XMLs in `UPSTREAM_DIR`

## Live Waves
| Wave | Scope | Status | Pass | Fail | Skip | Green | Time |
|---|---|---|---:|---:|---:|---:|---:|
| Wave D v2 (partial 20) | `graphql/order/tests/mutations/` (20 files before path fix) | done | 6 | 88 | 114 | 2 (`test_order_note_update` new!) | — |
| Wave E (`meta` baseline) | `graphql/meta/` (36/38 files) | done | 42 | 331 | 43 | 0/36 | ~25m |
| **Verify v1 (`meta` + `order_fulfill`)** | 18 targeted files | **done** | **75** | **47** | **33** | **7/18** | **4.6m** |
| **Wave F (`checkout`)** | `graphql/checkout/` (57/58 files) | done | **512** | **271** | **325** | **22/57** | ~45m |
| **Wave G (`dep checkout` + `order_other`)** | 14 dep checkout + 46 order other (60 files, 16w, 600s cap) | done | **99** | **154** | **93** | **25/60** | **18.5m** |
| **Wave H (`attr` + `menu` + `trans`)** | 22 attr + 17 menu + 16 trans (55 files, 16w, 600s cap) | done | **63** | **211** | **53** | **2/55** | **24.8m** |
| **Wave I (re-verify)** | 47 files (`menu`, `trans`, `order`, `checkout`, `meta`, `page`, `giftcard`) | done | **84** | **131** | **91** | **10/47** | **15.0m** |
| **Wave J (`discount`)** | `graphql/discount/` (52 files, 16w, 600s cap) | done | **77** | **228** | **224** | **14/52** | **16.5m** |
| **Wave K (`app` + `core`)** | 33 app + 29 core (62 files, 16w, 600s cap) | done | **116** | **220** | **166** | **24/62** | **20.2m** |
| **Wave L (`product` p1)** | `graphql/product/` (57 files, 16w, 600s cap) | done | **95** | **273** | **226** | **8/57** | **22.0m** |
| **Wave M (`product` p2)** | `graphql/product/` (51/56 files, 5 slow cancelled) | done | **50** | **227** | **47** | **0/51** | — |
| **Wave N (tail + re-verify)** | 30 tail + 25 re-verify (`discount`/`product`/`app`) | done | **97** | **154** | **185** | **10/55** | **21.9m** |
| **Wave O (`account` non-auth)** | `graphql/account/` (59 non-auth files, 16w, 600s cap) | done | **67** | **281** | **71** | **3/59** | **24.1m** |
| **Wave P (unblocked re-verify)** | 48 unblocked files + `app_activate`/`deactivate` (50 files, 480s cap) | done | **72** | **252** | **126** | **1/50** | **19.3m** |
| **Wave Q (`infer_error_code` build)** | Global error codes across all 11 `*err()` helpers | building (`task-11085`) | — | — | — | — | — |

## Latest Deduplicated Snapshot (2026-12-27, after `3a64f65`)
- **Executed**: **`773 / 891` files (`86.8%`)**
- **Results**: **`160` GREEN files** (`18.0%` of 891, `20.7%` of executed — up from `24–36`!) | **`2,056p / 3,321f / 1,699s`** (`38.2%` pass rate excl. skips; **+1,167 passed** over `889` baseline!)
- **Note**: `saleor-rust/BENCHMARK.md` updated with all measured Dec 2026 4-step ACID purchase, Flash Sale, gRPC, 3k VU & 10k VU telemetry JSONs.
- **Postgres limits**: restored to `1.5 CPU / 1536m / 2g swap`.

## Deduplicated Total After Wave P
- **Executed**: **`771 / 891` files (`86.5%`)** | **`7,076 / 8,512` tests (`83.1%`)**
- **Results**: **`146` GREEN files** (up from `24`, **6.1×**) | **`1,595p / 3,782f / 1,699s`** (`29.7%` pass rate excl. skips)
- **Top module highlights**: `checkout` **31/57 green (68%)** | `core` **19/24 green** | `graphql/tests` **4/6 green (95%)** | `order` **18/76 green** | `discount` **15/50 green**
