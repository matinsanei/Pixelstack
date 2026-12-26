# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 60 (25 green / 35 with failures)
- **Tests**: **99 passed**, **154 failed**, **93 skipped**
- **Wall time**: 1109.7s (18.5m)

## Top Root Causes

- ` 23` × `E   IndexError: list index out of range`
- ` 17` × `E   TypeError: 'NoneType' object is not subscriptable`
- ` 14` × `Unknown field "transactionSummaries" on type `
- ` 10` × `E     Use -v to get more diff`
- ` 10` × `E    +  where 0 = len([])`
- `  9` × `timeout after 600s`
- `  7` × `E   assert 0 == 1`
- `  6` × `E   assert True is False`
- `  5` × `Unknown field "_entities" on type `
- `  4` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  4` × `E     + INVALID`
- `  4` × `E   AssertionError: {'data': {'ordersTotal': None}}`
- `  4` × `E   AssertionError: [{'message': 'Failed to parse "DateTime": premature end of input (occurred while`
- `  3` × `E   AssertionError: {'data': {'orders': {'edges': []}}}`
- `  2` × `E     + NOT_FOUND`
- `  2` × `E    +  and   3 = <OrderLine: Test product (SKU_AA)>.quantity`
- `  2` × `E    +  where 1 = len([{'code': None, 'field': None, 'message': 'order error: discount 00000000-0000`
- `  2` × `E    +    where TaxedMoney(net=Money('60.000', 'USD'), gross=Money('78.400', 'USD')) = <Order #UUID(`
- `  2` × `E     + http://localhost:8000/media/products/product.jpg`
- `  2` × `E     + http://localhost:8000/media/products/image1.jpg`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/order/tests/test_homepage.py` | 2 | 18 | 0 | 509s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_transaction_summaries.py` | 0 | 14 | 0 | 453s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_line.py` | 2 | 13 | 3 | 485s |
| ❌ | `saleor/graphql/order/tests/queries/test_draft_order.py` | 6 | 11 | 6 | 540s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_granted_refunds.py` | 0 | 11 | 0 | 347s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_get_variants.py` | 0 | 10 | 0 | 296s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_events.py` | 0 | 9 | 0 | 271s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_total_balance.py` | 0 | 7 | 0 | 236s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_can_finalize.py` | 2 | 6 | 0 | 240s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_invoices.py` | 0 | 6 | 0 | 180s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_entity.py` | 0 | 5 | 0 | 143s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_shipping_method.py` | 4 | 5 | 0 | 286s |
| ❌ | `saleor/graphql/order/tests/deprecated/test_discount_order.py` | 0 | 4 | 0 | 118s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_with_sort.py` | 0 | 4 | 10 | 137s |
| ❌ | `saleor/graphql/order/tests/deprecated/test_order.py` | 0 | 3 | 9 | 85s |
| ❌ | `saleor/graphql/order/tests/queries/test_fulfillment.py` | 1 | 3 | 0 | 113s |
| ❌ | `saleor/graphql/order/tests/test_order_payment.py` | 2 | 3 | 0 | 170s |
| ❌ | `saleor/graphql/checkout/tests/deprecated/test_checkout_complete.py` | 2 | 2 | 2 | 123s |
| ❌ | `saleor/graphql/checkout/tests/deprecated/test_checkout_lines_add.py` | 0 | 2 | 2 | 63s |
| ❌ | `saleor/graphql/checkout/tests/deprecated/test_checkout_lines_update.py` | 0 | 2 | 2 | 64s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_payment_event.py` | 0 | 2 | 0 | 63s |
| ❌ | `saleor/graphql/checkout/tests/deprecated/test_checkout_create.py` | 0 | 1 | 0 | 45s |
| ❌ | `saleor/graphql/order/tests/benchmark/test_draft_order_update.py` | 0 | 1 | 0 | 17s |
| ❌ | `saleor/graphql/order/tests/benchmark/test_order.py` | 3 | 1 | 0 | 9s |
| ❌ | `saleor/graphql/order/tests/benchmark/test_order_bulk_create.py` | 0 | 1 | 0 | 7s |
| ❌ | `saleor/graphql/order/tests/benchmark/test_order_lines_create.py` | 0 | 1 | 1 | 7s |
| ❌ | `saleor/graphql/order/tests/queries/test_draft_order_with_filter.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_draft_order_with_where.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_order.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_amounts.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_by_token.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_with_filter.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_with_where.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_orders_search.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/queries/test_pagination.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout.py` | 1 | 0 | 0 | 46s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_billing_address_update.py` | 6 | 0 | 0 | 182s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_customer_attach.py` | 4 | 0 | 0 | 126s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_email_update.py` | 4 | 0 | 0 | 126s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_language_code_update.py` | 4 | 0 | 0 | 126s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_line_delete.py` | 2 | 0 | 3 | 64s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_promo_codes.py` | 7 | 0 | 0 | 214s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_shipping_address_update.py` | 2 | 0 | 2 | 64s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_checkout_shipping_method_update.py` | 5 | 0 | 0 | 154s |
| ✅ | `saleor/graphql/checkout/tests/deprecated/test_customer_detach_mutation.py` | 4 | 0 | 0 | 126s |
| ✅ | `saleor/graphql/order/tests/benchmark/test_fulfillment.py` | 1 | 0 | 0 | 16s |
| ✅ | `saleor/graphql/order/tests/benchmark/test_fulfillment_refund_and_return_products.py` | 0 | 0 | 2 | 6s |
| ✅ | `saleor/graphql/order/tests/benchmark/test_order_fulfill.py` | 0 | 0 | 2 | 5s |
| ✅ | `saleor/graphql/order/tests/dataloaders/test_order_shipping_methods.py` | 3 | 0 | 0 | 95s |
| ✅ | `saleor/graphql/order/tests/integration/test_bulk_order.py` | 0 | 0 | 5 | 7s |
| ✅ | `saleor/graphql/order/tests/integration/test_draft_order.py` | 0 | 0 | 3 | 6s |
| ✅ | `saleor/graphql/order/tests/integration/test_order.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/graphql/order/tests/queries/test_draft_order_with_sort.py` | 0 | 0 | 6 | 5s |
| ✅ | `saleor/graphql/order/tests/queries/test_order_excluded_shipping_methods.py` | 0 | 0 | 11 | 5s |
| ✅ | `saleor/graphql/order/tests/queries/test_order_tax.py` | 0 | 0 | 8 | 5s |
| ✅ | `saleor/graphql/order/tests/queries/test_orders.py` | 0 | 0 | 6 | 6s |
| ✅ | `saleor/graphql/order/tests/test_draft_order_validate.py` | 13 | 0 | 2 | 376s |
| ✅ | `saleor/graphql/order/tests/test_filters.py` | 0 | 0 | 6 | 5s |
| ✅ | `saleor/graphql/order/tests/test_order_clean.py` | 10 | 0 | 1 | 298s |
| ✅ | `saleor/graphql/order/tests/test_utils.py` | 9 | 0 | 0 | 230s |