# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 18 (5 green / 13 with failures)
- **Tests**: **40 passed**, **27 failed**, **30 skipped**
- **Wall time**: 498.1s (8.3m)

## Top Root Causes

- `  4` × `E     Use -v to get more diff`
- `  2` × `E   assert 10.0 == 0`
- `  2` × `E   IndexError: list index out of range`
- `  2` × `E     + UNFULFILLED`
- `  2` × `E   assert 24.222034672759037 == 24.22`
- `  2` × `E   assert 11.03953897870978 == 11.04`
- `  2` × `E   assert 18.700191404210894 == 18.7`
- `  2` × `E   assert 24.503953189667474 == 24.5`
- `  1` × `E   assert False is True`
- `  1` × `E     ?                     ^^`
- `  1` × `E   assert 11.555555555555555 == (15.0 - 2.0)`
- `  1` × `E   assert None == 1`
- `  1` × `E   AssertionError: assert {'createdBy': {'id': 'VXNlcjo1'}, 'type': 'PROMOTION_CREATED'} in [{'crea`
- `  1` × `E    +  where False = all(<generator object test_query_promotion_event_created_by_hidden_for_app_wit`
- `  1` × `E    +  where 0 = len([])`
- `  1` × `E    +      where <django.db.models.fields.related_descriptors.create_reverse_many_to_one_manager.<l`
- `  1` × `timeout after 480s`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_calculate_correct_discount_for_sale_and_voucher.py` | 0 | 8 | 0 | 282s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotion.py` | 1 | 3 | 12 | 174s |
| ❌ | `saleor/graphql/checkout/tests/test_checkout_problems.py` | 13 | 2 | 5 | 400s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_catalog_promotion_and_shipping_voucher.py` | 0 | 2 | 0 | 115s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_line_voucher_and_click_and_collect.py` | 0 | 2 | 0 | 122s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_with_order_promotion_and_free_shipping.py` | 0 | 2 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_pay_for_total_checkout_with_gift_card.py` | 0 | 2 | 0 | 81s |
| ❌ | `saleor/graphql/checkout/tests/mutations/test_price_override_reason.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_fixed_sale.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_percentage_sale.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_with_fixed_sale_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_apply_voucher_to_the_specific_product_per_order.py` | 0 | 1 | 0 | 86s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_gift_promotion_updates.py` | 0 | 1 | 0 | 84s |
| ✅ | `saleor/graphql/checkout/tests/test_checkout_line_problems.py` | 10 | 0 | 8 | 309s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_voucher_code_bulk_delete.py` | 3 | 0 | 1 | 144s |
| ✅ | `saleor/graphql/order/tests/mutations/test_order_refund.py` | 2 | 0 | 3 | 119s |
| ✅ | `saleor/graphql/page/tests/mutations/test_page_type_create.py` | 7 | 0 | 1 | 242s |
| ✅ | `saleor/graphql/translations/tests/mutations/test_collection_translate.py` | 4 | 0 | 0 | 175s |