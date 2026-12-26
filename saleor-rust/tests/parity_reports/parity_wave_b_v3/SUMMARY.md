# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 49 (1 green / 48 with failures)
- **Tests**: **1 passed**, **74 failed**, **3 skipped**
- **Wall time**: 506.6s (8.4m)

## Top Root Causes

- ` 29` × `E   AssertionError: [{'message': 'Query Error: error returned from database: duplicate key value vio`
- ` 15` × `E     Use -v to get more diff`
- ` 10` × `E   AssertionError: [{'message': 'Field "events" must not have a selection since type "JSON" has no `
- `  3` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  2` × `E   assert 10.0 == 75.0`
- `  2` × `E   assert 20.0 == 15.0`
- `  2` × `E   assert None is True`
- `  1` × `Unknown field "id" on type `
- `  1` × `E   assert 10.0 != 10.0`
- `  1` × `E    +  where 11.99 = round(11.990000000000002, 2)`
- `  1` × `E   assert 20.0 == 18.0`
- `  1` × `E   AssertionError: assert 20.0 == Decimal('18.00')`
- `  1` × `E    +  where 8.39 = round(8.39, 2)`
- `  1` × `E   assert 10.0 == (10.0 + 1.9)`
- `  1` × `E   IndexError: list index out of range`
- `  1` × `E   assert 0.0 == 0.42`
- `  1` × `E   assert 0.0 == 160.42`
- `  1` × `E   assert None is False`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_calculate_correct_discount_for_sale_and_voucher.py` | 0 | 8 | 0 | 358s |
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_with_promotion_and_voucher.py` | 0 | 8 | 0 | 368s |
| ❌ | `saleor/tests/e2e/promotions/test_promotions_query_with_different_parameters.py` | 0 | 8 | 3 | 182s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_catalog_promotion_and_shipping_voucher.py` | 0 | 2 | 0 | 126s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_line_voucher_and_click_and_collect.py` | 0 | 2 | 0 | 124s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_with_order_promotion_and_free_shipping.py` | 0 | 2 | 0 | 124s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_pay_for_total_checkout_with_gift_card.py` | 0 | 2 | 0 | 129s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_manual_total_discount_applied_on_draft_order.py` | 0 | 2 | 0 | 129s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_fixed_sale.py` | 0 | 1 | 0 | 80s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_percentage_sale.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_fixed_sale.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_percentage_sale.py` | 0 | 1 | 0 | 76s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_with_fixed_sale_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher.py` | 0 | 1 | 0 | 82s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher_should_not_result_in_negative_variant_price.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_quantity_of_items.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_spent_amount.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_only_one_voucher_per_checkout.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_should_be_able_to_remove_voucher_code_from_checkout.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_staff_user_can_use_voucher_for_staff_only.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_create_from_order.py` | 0 | 1 | 0 | 80s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_gift_promotion_updates.py` | 0 | 1 | 0 | 86s |
| ❌ | `saleor/tests/e2e/checkout/test_pay_for_part_of_checkout_with_gift_card.py` | 0 | 1 | 0 | 88s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_gift_promotion_applied_on_draft_order.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_product_with_percentage_promotion.py` | 0 | 1 | 0 | 86s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_promotion.py` | 0 | 1 | 0 | 85s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_sale.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_percentage_sale.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_promotion_and_manual_order_discount.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_promotion_still_applied_to_the_order_when_promotion_is_removed.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order_cheapest_product.py` | 0 | 1 | 0 | 60s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_and_manual_line_discount.py` | 0 | 1 | 0 | 59s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_cheapest_product.py` | 0 | 1 | 0 | 59s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_with_shipping_voucher_and_manual_order_discount.py` | 0 | 1 | 0 | 58s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_subtotal.py` | 0 | 1 | 0 | 64s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_address.py` | 0 | 1 | 0 | 65s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_tax_class.py` | 0 | 1 | 0 | 64s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_tax_class.py` | 0 | 1 | 0 | 66s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_type_tax_class.py` | 0 | 1 | 0 | 65s |
| ❌ | `saleor/tests/e2e/orders/test_cannot_fullfill_order_with_invalid_shipping_method.py` | 0 | 1 | 0 | 44s |
| ❌ | `saleor/tests/e2e/orders/test_manage_products_on_draft_order.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/orders/test_order_cancel_fulfillment.py` | 0 | 1 | 0 | 47s |
| ❌ | `saleor/tests/e2e/orders/test_order_created_by_staff_member.py` | 0 | 1 | 0 | 44s |
| ❌ | `saleor/tests/e2e/orders/test_order_fulfill_and_add_tracking.py` | 0 | 1 | 0 | 44s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_for_lines_with_price_0.py` | 0 | 1 | 0 | 39s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_with_100_percent_manual_discount.py` | 0 | 1 | 0 | 39s |
| ❌ | `saleor/tests/e2e/promotions/test_sale_updated_by_promotion_can_not_be_handled_by_sales.py` | 0 | 1 | 0 | 37s |
| ❌ | `saleor/tests/e2e/promotions/test_unable_to_query_nor_mutate_sale_updated_by_promotion_translations.py` | 0 | 1 | 0 | 33s |
| ✅ | `saleor/tests/e2e/checkout/test_checkout_should_be_able_to_remove_shipping_method.py` | 1 | 0 | 0 | 81s |