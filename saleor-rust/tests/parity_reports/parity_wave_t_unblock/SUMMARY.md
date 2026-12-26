# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 31 (4 green / 27 with failures)
- **Tests**: **27 passed**, **41 failed**, **25 skipped**
- **Wall time**: 380.7s (6.3m)

## Top Root Causes

- ` 13` × `E     Use -v to get more diff`
- `  3` × `E   IndexError: list index out of range`
- `  2` × `E   assert 10.0 == 0`
- `  2` × `E     + UNFULFILLED`
- `  2` × `E   AssertionError: Expected PermissionDenied extensions, got: {'data': None, 'errors': [{'message':`
- `  2` × `E   assert 0.0 == 12.27`
- `  2` × `E   assert 0.0 == 7.73`
- `  2` × `Unknown field "discountValue" on type `
- `  1` × `E   assert False is True`
- `  1` × `E     ?                     ^^`
- `  1` × `E   assert 11.555555555555555 == (15.0 - 2.0)`
- `  1` × `E   AssertionError: assert None == 'id'`
- `  1` × `E   assert 0.0 == 10.91`
- `  1` × `E     + Invalid ID: UHJvZHVjdDoxMjM=`
- `  1` × `E     + Execution Error: error returned from database: duplicate key value violates unique constrain`
- `  1` × `E   assert 20.0 == 15.0`
- `  1` × `E   assert None == 1`
- `  1` × `E   AssertionError: assert None == 'Promotion: UHJvbW90aW9uOmI1YWViNTExLTBjYjctNGMzYS05NzQ3LTU3ZTI1O`
- `  1` × `E   AssertionError: assert None == 'Promotion: UHJvbW90aW9uOjQ1MTg3Mzg0LTVkN2EtNDcyNC04ZWJjLTVkZGZjY`
- `  1` × `E   assert 85.0 == 93.5`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_calculate_correct_discount_for_sale_and_voucher.py` | 0 | 8 | 0 | 313s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotion.py` | 1 | 3 | 12 | 229s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_catalog_promotion_and_shipping_voucher.py` | 0 | 2 | 0 | 84s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_line_voucher_and_click_and_collect.py` | 0 | 2 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_with_order_promotion_and_free_shipping.py` | 0 | 2 | 0 | 87s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_pay_for_total_checkout_with_gift_card.py` | 0 | 2 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_manual_total_discount_applied_on_draft_order.py` | 0 | 2 | 0 | 67s |
| ❌ | `saleor/graphql/checkout/tests/mutations/test_price_override_reason.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_code_bulk_delete.py` | 2 | 1 | 1 | 190s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_refund.py` | 1 | 1 | 3 | 155s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_create.py` | 6 | 1 | 1 | 286s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_collection_translate.py` | 3 | 1 | 0 | 221s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_fixed_sale.py` | 0 | 1 | 0 | 80s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_percentage_sale.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_with_fixed_sale_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 69s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_apply_voucher_to_the_specific_product_per_order.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_gift_promotion_updates.py` | 0 | 1 | 0 | 70s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_gift_promotion_applied_on_draft_order.py` | 0 | 1 | 0 | 53s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_from_the_same_category_on_fixed_promotion.py` | 0 | 1 | 0 | 40s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_order_promotion.py` | 0 | 1 | 0 | 41s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_voucher_entire.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order_cheapest_product.py` | 0 | 1 | 0 | 29s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_and_manual_line_discount.py` | 0 | 1 | 0 | 31s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_cheapest_product.py` | 0 | 1 | 0 | 31s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_subtotal.py` | 0 | 1 | 0 | 31s |
| ❌ | `saleor/tests/e2e/orders/test_manage_products_on_draft_order.py` | 0 | 1 | 0 | 29s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_with_100_percent_manual_discount.py` | 0 | 1 | 0 | 27s |
| ✅ | `saleor/graphql/meta/tests/queries/test_shop.py` | 3 | 0 | 0 | 196s |
| ✅ | `saleor/graphql/order/tests/mutations/test_order_note_add.py` | 2 | 0 | 6 | 163s |
| ✅ | `saleor/graphql/product/tests/mutations/test_product_variant_preorder_deactivate.py` | 5 | 0 | 2 | 244s |
| ✅ | `saleor/graphql/shop/tests/queries/test_gift_card_settings.py` | 4 | 0 | 0 | 224s |