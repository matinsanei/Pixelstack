# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 60 (11 green / 49 with failures)
- **Tests**: **56 passed**, **105 failed**, **67 skipped**
- **Wall time**: 857.7s (14.3m)

## Top Root Causes

- ` 37` × `E     Use -v to get more diff`
- ` 16` × `timeout after 360s`
- ` 11` × `E   AssertionError: Expected PermissionDenied extensions, got: {'data': None, 'errors': [{'message':`
- ` 10` × `E    +  where 0 = len([])`
- `  8` × `E   AssertionError: [{'message': 'database error: RecordNotFound Error: no active channel found in d`
- `  6` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  3` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  2` × `E   IndexError: list index out of range`
- `  1` × `Unknown field "permissions" on type `
- `  1` × `E     ?    ++`
- `  1` × `E   AssertionError: assert None == 'slug'`
- `  1` × `E     + month`
- `  1` × `E   AssertionError: [{'message': 'Unknown type "PromotionEventInterface"', 'locations': [{'line': 9,`
- `  1` × `E     + PREORDER_VARIANT_CANNOT_BE_DEACTIVATED`
- `  1` × `E   AssertionError: assert None == 'addAttributes'`
- `  1` × `Unknown field "giftsLimit" on type `
- `  1` × `E   AssertionError: [{'message': 'Unknown type "PromotionEventInterface"', 'locations': [{'line': 10`
- `  1` × `E     ?              ^`
- `  1` × `E     ?             ^^`
- `  1` × `E   AssertionError: assert {'variants': [{'id': 'UHJvZHVjdFZhcmlhbnQ6NQ=='}]} is None`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_update.py` | 0 | 10 | 16 | 360s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_cards.py` | 1 | 9 | 0 | 360s |
| ❌ | `saleor/graphql/product/tests/test_variant_unavailable_for_purchase.py` | 4 | 9 | 0 | 332s |
| ❌ | `saleor/graphql/checkout/tests/test_checkout_line_problems.py` | 2 | 8 | 8 | 360s |
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_calculate_correct_discount_for_sale_and_voucher.py` | 0 | 8 | 0 | 248s |
| ❌ | `saleor/tests/e2e/promotions/test_promotions_query_with_different_parameters.py` | 0 | 8 | 3 | 168s |
| ❌ | `saleor/graphql/account/tests/benchmark/test_account.py` | 0 | 4 | 3 | 11s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotion.py` | 1 | 3 | 12 | 169s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_catalog_promotion_and_shipping_voucher.py` | 0 | 2 | 0 | 86s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_line_voucher_and_click_and_collect.py` | 0 | 2 | 0 | 79s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_with_order_promotion_and_free_shipping.py` | 0 | 2 | 0 | 78s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_pay_for_total_checkout_with_gift_card.py` | 0 | 2 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_manual_total_discount_applied_on_draft_order.py` | 0 | 2 | 0 | 88s |
| ❌ | `saleor/graphql/account/tests/mutations/account/test_account_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/account/tests/queries/test_account_events.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/checkout/tests/test_checkout_problems.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_delete.py` | 0 | 1 | 4 | 41s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_code_bulk_delete.py` | 2 | 1 | 1 | 136s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card_filtering.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/order/tests/test_homepage.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_create.py` | 6 | 1 | 1 | 278s |
| ❌ | `saleor/graphql/page/tests/queries/test_pages_search.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_product_variant_bulk_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_bulk_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_preorder_deactivate.py` | 4 | 1 | 2 | 201s |
| ❌ | `saleor/graphql/shop/tests/queries/test_gift_card_settings.py` | 3 | 1 | 0 | 167s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_collection_translate.py` | 3 | 1 | 0 | 167s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_fixed_sale.py` | 0 | 1 | 0 | 44s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_percentage_sale.py` | 0 | 1 | 0 | 43s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_with_fixed_sale_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_apply_voucher_to_the_specific_product_per_order.py` | 0 | 1 | 0 | 43s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_gift_promotion_updates.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_gift_promotion_applied_on_draft_order.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_from_the_same_category_on_fixed_promotion.py` | 0 | 1 | 0 | 58s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_order_promotion.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_voucher_entire.py` | 0 | 1 | 0 | 43s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order_cheapest_product.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_and_manual_line_discount.py` | 0 | 1 | 0 | 42s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_cheapest_product.py` | 0 | 1 | 0 | 47s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_subtotal.py` | 0 | 1 | 0 | 46s |
| ❌ | `saleor/tests/e2e/orders/test_manage_products_on_draft_order.py` | 0 | 1 | 0 | 45s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_with_100_percent_manual_discount.py` | 0 | 1 | 0 | 40s |
| ❌ | `saleor/tests/e2e/promotions/test_sale_updated_by_promotion_can_not_be_handled_by_sales.py` | 0 | 1 | 0 | 24s |
| ❌ | `saleor/tests/e2e/promotions/test_unable_to_query_nor_mutate_sale_updated_by_promotion_translations.py` | 0 | 1 | 0 | 24s |
| ✅ | `saleor/graphql/channel/tests/mutations/test_channel_activate.py` | 2 | 0 | 1 | 109s |
| ✅ | `saleor/graphql/channel/tests/mutations/test_channel_deactivate.py` | 2 | 0 | 1 | 108s |
| ✅ | `saleor/graphql/checkout/tests/test_checkout_no_shipping_needed.py` | 2 | 0 | 0 | 110s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_voucher_catalogues_add.py` | 4 | 0 | 1 | 167s |
| ✅ | `saleor/graphql/menu/tests/mutations/test_menu_create.py` | 4 | 0 | 2 | 166s |
| ✅ | `saleor/graphql/menu/tests/mutations/test_menu_item_delete.py` | 1 | 0 | 2 | 81s |
| ✅ | `saleor/graphql/product/tests/mutations/test_product_variant_delete.py` | 3 | 0 | 10 | 136s |
| ✅ | `saleor/graphql/product/tests/mutations/test_unassign_variant_media.py` | 2 | 0 | 0 | 110s |
| ✅ | `saleor/graphql/tax/tests/queries/test_tax_configurations.py` | 4 | 0 | 0 | 167s |
| ✅ | `saleor/graphql/tax/tests/queries/test_tax_country_configuration.py` | 3 | 0 | 0 | 136s |
| ✅ | `saleor/graphql/tax/tests/queries/test_tax_country_configurations.py` | 3 | 0 | 0 | 136s |