# Parallel Parity Run Summary

- **Workers**: 20
- **Files run**: 39 (3 green / 36 with failures)
- **Tests**: **49 passed**, **553 failed**, **226 skipped**
- **Wall time**: 2493.1s (41.6m)

## Top Root Causes

- ` 59` × `Unknown field "grantedRefund" on type `
- ` 58` × `Unknown field "discount" on type `
- ` 38` × `E   TypeError: 'NoneType' object is not subscriptable`
- ` 33` × `E   IndexError: list index out of range`
- ` 31` × `E   assert 1 == 0`
- ` 22` × `E    +  where 0 = len([])`
- ` 18` × `E   AssertionError: [{'message': 'Field "original" of type "Order" must have a selection of subfield`
- ` 17` × `E   AssertionError: assert not [{'code': None, 'field': None, 'lines': []}]`
- ` 16` × `E   KeyError: 'extensions'`
- ` 12` × `E   AssertionError: assert None == 'id'`
- ` 11` × `Unknown field "orderLines" on type `
- `  9` × `E   AssertionError: assert None == 'lines'`
- `  7` × `E   AssertionError: assert None == 'reasonReference'`
- `  7` × `E   AssertionError: [{'message': 'database error: Custom Error: insufficient stock in warehouse', 'l`
- `  7` × `E   AssertionError: assert None == 'voucherCode'`
- `  7` × `Unknown field "shippingTaxRate" on type `
- `  6` × `Unknown field "orderLine" on type `
- `  5` × `E     Use -v to get more diff`
- `  4` × `E   assert None is True`
- `  4` × `E   AssertionError: assert None == 'orderId'`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/order/tests/mutations/test_order_bulk_create.py` | 12 | 73 | 1 | 2450s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_create.py` | 0 | 63 | 6 | 2037s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_update.py` | 6 | 63 | 7 | 2159s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update.py` | 0 | 49 | 0 | 1640s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_discount.py` | 0 | 40 | 10 | 1616s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_complete.py` | 1 | 31 | 15 | 1445s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create.py` | 2 | 23 | 0 | 1206s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_update_shipping.py` | 3 | 22 | 4 | 804s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_delete.py` | 4 | 16 | 1 | 1165s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_promo_code_details.py` | 0 | 16 | 0 | 1001s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_mark_as_paid.py` | 1 | 14 | 0 | 664s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_lines_create.py` | 0 | 12 | 36 | 684s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_fulfill.py` | 0 | 11 | 30 | 774s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update_reason.py` | 0 | 11 | 0 | 650s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_line_update.py` | 0 | 11 | 12 | 611s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_return_products_reason.py` | 0 | 10 | 1 | 664s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_refund_products.py` | 0 | 9 | 13 | 609s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_return_products.py` | 0 | 9 | 11 | 611s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create_reason.py` | 0 | 9 | 0 | 569s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_update.py` | 1 | 9 | 18 | 469s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_cancel.py` | 0 | 7 | 2 | 498s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_price_expiration.py` | 0 | 7 | 0 | 389s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_bulk_delete.py` | 4 | 6 | 0 | 653s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create_line_reason.py` | 0 | 5 | 0 | 348s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_approve.py` | 0 | 4 | 9 | 281s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_confirm.py` | 0 | 4 | 6 | 280s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update_line_reason.py` | 0 | 3 | 0 | 218s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_line_delete.py` | 0 | 3 | 8 | 207s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_void.py` | 0 | 3 | 1 | 195s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_capture.py` | 0 | 2 | 3 | 144s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_note_add.py` | 0 | 2 | 6 | 117s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_refund.py` | 0 | 2 | 3 | 129s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_return_products_by_app.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_bulk_cancel.py` | 0 | 1 | 4 | 85s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_cancel.py` | 0 | 1 | 4 | 87s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_note_update.py` | 0 | 1 | 7 | 61s |
| ✅ | `saleor/graphql/order/tests/mutations/test_fulfillment_update_tracking.py` | 0 | 0 | 7 | 16s |
| ✅ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_utils.py` | 9 | 0 | 1 | 536s |
| ✅ | `saleor/graphql/order/tests/mutations/test_utils.py` | 6 | 0 | 0 | 328s |