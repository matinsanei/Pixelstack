# Parallel Parity Run Summary

- **Workers**: 20
- **Files run**: 161 (7 green / 154 with failures)
- **Tests**: **2 passed**, **206 failed**, **8 skipped**
- **Wall time**: 1338.1s (22.3m)

## Top Root Causes

- ` 66` × `E   TypeError: 'NoneType' object is not subscriptable`
- ` 65` × `E     Use -v to get more diff`
- ` 12` × `E   IndexError: list index out of range`
- `  5` × `E   assert False is True`
- `  5` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  5` × `E   AssertionError: [{'message': 'Field "events" must not have a selection since type "JSON" has no `
- `  4` × `E   AssertionError: [{'message': 'Query Error: error returned from database: duplicate key value vio`
- `  2` × `E     + Melc`
- `  2` × `E   AssertionError: [{'message': 'Invalid value for argument "updateTaxClassRates.0.rate", expected `
- `  2` × `E   assert 0.0 == 5.45`
- `  2` × `E     + unfulfilled`
- `  2` × `E   AssertionError: [{'message': 'Invalid value for argument "input.attributes.6.numeric", expected `
- `  1` × `E   assert 79.96 == (79.96 - 19.99)`
- `  1` × `E     + GIFT_CARD_NOT_APPLICABLE`
- `  1` × `E    +    where 21.0 = float(21.0)`
- `  1` × `E    +  where 2.39 = round(((11.96 - 2.39) / 4), 2)`
- `  1` × `E     + Promo code has expired`
- `  1` × `E     + CHECKOUT_NOT_FULLY_PAID`
- `  1` × `E   assert [] != []`
- `  1` × `E     + This offer cannot be applied.`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/tests/e2e/vouchers/test_export_voucher_codes.py` | 0 | 14 | 0 | 278s |
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_calculate_correct_discount_for_sale_and_voucher.py` | 0 | 8 | 0 | 702s |
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_with_promotion_and_voucher.py` | 0 | 8 | 0 | 751s |
| ❌ | `saleor/tests/e2e/promotions/test_promotions_query_with_different_parameters.py` | 0 | 8 | 3 | 197s |
| ❌ | `saleor/tests/e2e/gift_cards/test_gift_cards.py` | 0 | 4 | 0 | 254s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_with_transaction_and_gift_card.py` | 0 | 3 | 0 | 243s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_apply_better_promotion_to_product.py` | 0 | 3 | 0 | 194s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_applied_on_checkout_with_subtotal_within_specified_range.py` | 0 | 2 | 0 | 239s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_use_voucher_for_cheapest_product.py` | 0 | 2 | 0 | 195s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_with_click_and_collect_calculate_simple_taxes_based_on_shipping_address.py` | 0 | 2 | 0 | 182s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_with_gift_card_recalculcates_status_for_other_checkout.py` | 0 | 2 | 0 | 170s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_catalog_promotion_and_shipping_voucher.py` | 0 | 2 | 0 | 126s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_line_voucher_and_click_and_collect.py` | 0 | 2 | 0 | 128s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_with_order_promotion_and_free_shipping.py` | 0 | 2 | 0 | 126s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_pay_for_total_checkout_with_gift_card.py` | 0 | 2 | 0 | 126s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_manual_total_discount_applied_on_draft_order.py` | 0 | 2 | 0 | 141s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order.py` | 0 | 2 | 0 | 115s |
| ❌ | `saleor/tests/e2e/orders/test_able_to_decide_if_address_is_saved_in_user_address_book.py` | 0 | 2 | 0 | 130s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_custom_price_and_fixed_promotion.py` | 0 | 1 | 0 | 153s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_custom_price_and_percentage_promotion.py` | 0 | 1 | 0 | 153s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_products_on_fixed_promotion.py` | 0 | 1 | 0 | 153s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_products_on_percentage_promotion.py` | 0 | 1 | 0 | 154s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_with_fixed_promotion_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 151s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_applied_on_checkout_with_specific_subtotal.py` | 0 | 1 | 0 | 161s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_discount_applied_on_checkout_with_specific_total_and_subtotal.py` | 0 | 1 | 0 | 157s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_fixed_sale.py` | 0 | 1 | 0 | 157s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_percentage_sale.py` | 0 | 1 | 0 | 158s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_fixed_sale.py` | 0 | 1 | 0 | 153s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_percentage_sale.py` | 0 | 1 | 0 | 153s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_with_fixed_sale_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 155s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_apply_voucher_to_the_specific_product_per_order.py` | 0 | 1 | 0 | 154s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_exceed_voucher_usage_limit.py` | 0 | 1 | 0 | 155s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_update_single_use_settings_after_usage.py` | 0 | 1 | 0 | 153s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_deleted_voucher.py` | 0 | 1 | 0 | 159s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_deleted_voucher_code.py` | 0 | 1 | 0 | 154s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_expired_voucher.py` | 0 | 1 | 0 | 131s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_not_started_voucher.py` | 0 | 1 | 0 | 130s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_user_cannot_use_voucher_for_staff_only.py` | 0 | 1 | 0 | 132s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_voucher_is_still_active_when_checkout_fails.py` | 0 | 1 | 0 | 130s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_voucher_is_still_active_when_payment_fails.py` | 0 | 1 | 0 | 129s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher.py` | 0 | 1 | 0 | 129s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher_should_not_result_in_negative_variant_price.py` | 0 | 1 | 0 | 129s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_quantity_of_items.py` | 0 | 1 | 0 | 129s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_spent_amount.py` | 0 | 1 | 0 | 149s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_percentage_voucher.py` | 0 | 1 | 0 | 148s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_voucher_limit_per_customer.py` | 0 | 1 | 0 | 150s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_voucher_with_min_item_quantity.py` | 0 | 1 | 0 | 146s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_only_one_voucher_per_checkout.py` | 0 | 1 | 0 | 149s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_should_be_able_to_remove_voucher_code_from_checkout.py` | 0 | 1 | 0 | 151s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_staff_user_can_use_voucher_for_staff_only.py` | 0 | 1 | 0 | 151s |
| ❌ | `saleor/tests/e2e/checkout/shipping/test_checkout_invalidate_price_based_shipping_on_voucher_add.py` | 0 | 1 | 0 | 149s |
| ❌ | `saleor/tests/e2e/checkout/shipping/test_use_external_shipping_methods_in_checkout.py` | 0 | 1 | 0 | 76s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_based_on_shipping_country.py` | 0 | 1 | 0 | 89s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_based_on_shipping_tax_class.py` | 0 | 1 | 0 | 90s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_for_products_without_shipping.py` | 0 | 1 | 0 | 97s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_product_tax_class.py` | 0 | 1 | 0 | 108s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_product_type_tax_class.py` | 0 | 1 | 0 | 102s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_complete_return_tax_error.py` | 0 | 1 | 0 | 117s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_order_create_from_checkout_return_tax_error.py` | 0 | 1 | 0 | 125s |
| ❌ | `saleor/tests/e2e/checkout/test_buy_gift_card_in_the_checkout.py` | 0 | 1 | 0 | 109s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_add_gift_card_before_email.py` | 0 | 1 | 0 | 106s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_not_save_cc_address_in_customer_address_book.py` | 0 | 1 | 0 | 106s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_respect_saving_address_settings.py` | 0 | 1 | 0 | 109s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_store_address_in_customer_addresses_after_updating_the_address.py` | 0 | 1 | 0 | 109s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_create_from_order.py` | 0 | 1 | 0 | 110s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_create_order_with_no_payment.py` | 0 | 1 | 0 | 89s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_create_partially_paid_order.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_should_be_able_to_remove_shipping_method.py` | 0 | 1 | 0 | 86s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_switch_from_cc_to_standard_delivery_method.py` | 0 | 1 | 0 | 95s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_unable_to_make_purchase_with_no_payment.py` | 0 | 1 | 0 | 90s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_use_multiple_gift_cards.py` | 0 | 1 | 0 | 89s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_gift_promotion_updates.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_shipping_method_with_min_order_value.py` | 0 | 1 | 0 | 82s |
| ❌ | `saleor/tests/e2e/checkout/test_guest_checkout_should_be_assigned_to_user_after_creating_the_account.py` | 0 | 1 | 0 | 70s |
| ❌ | `saleor/tests/e2e/checkout/test_guest_checkout_should_be_associated_with_user_account.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/checkout/test_guest_user_can_complete_checkout_without_saving_addresses.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/checkout/test_logged_customer_is_unable_to_buy_more_products_than_the_limit_per_customer.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/checkout/test_logged_in_customer_should_be_able_to_order_physical_product.py` | 0 | 1 | 0 | 86s |
| ❌ | `saleor/tests/e2e/checkout/test_logged_in_customer_should_not_be_able_to_buy_unavailable_product.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/checkout/test_pay_for_part_of_checkout_with_gift_card.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_is_unable_to_buy_unpublished_product.py` | 0 | 1 | 0 | 55s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_be_able_to_buy_by_click_and_collect.py` | 0 | 1 | 0 | 79s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_be_able_to_order_physical_product.py` | 0 | 1 | 0 | 75s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_not_be_able_to_buy_product_without_shipping_option.py` | 0 | 1 | 0 | 73s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_not_be_able_to_order_product_quantity_greater_than_stock.py` | 0 | 1 | 0 | 72s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_gift_promotion_applied_on_draft_order.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_manual_order_discount_and_voucher.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_product_with_percentage_promotion.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_from_the_same_category_on_fixed_promotion.py` | 0 | 1 | 0 | 80s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_order_promotion.py` | 0 | 1 | 0 | 73s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_voucher_entire.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_promotion.py` | 0 | 1 | 0 | 82s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_sale.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_percentage_sale.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_promotion_and_manual_order_discount.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_promotion_still_applied_to_the_order_when_promotion_is_removed.py` | 0 | 1 | 0 | 65s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order_cheapest_product.py` | 0 | 1 | 0 | 65s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_free_shipping.py` | 0 | 1 | 0 | 64s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_is_released_when_draft_order_is_deleted.py` | 0 | 1 | 0 | 62s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_and_manual_line_discount.py` | 0 | 1 | 0 | 67s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_cheapest_product.py` | 0 | 1 | 0 | 59s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_usage_includes_draft_orders.py` | 0 | 1 | 0 | 63s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_usage_is_released_when_voucher_is_removed.py` | 0 | 1 | 0 | 60s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_with_shipping_voucher_and_manual_order_discount.py` | 0 | 1 | 0 | 60s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_subtotal.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_total.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_draft_order_complete_return_tax_error.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_address.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_tax_class.py` | 0 | 1 | 0 | 76s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_tax_class.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_type_tax_class.py` | 0 | 1 | 0 | 72s |
| ❌ | `saleor/tests/e2e/orders/test_able_to_update_draft_order_after_bulk_order_creation_with_line_discount.py` | 0 | 1 | 0 | 64s |
| ❌ | `saleor/tests/e2e/orders/test_app_can_create_order_from_checkout.py` | 0 | 1 | 0 | 65s |
| ❌ | `saleor/tests/e2e/orders/test_cancel_fully_paid_order.py` | 0 | 1 | 0 | 57s |
| ❌ | `saleor/tests/e2e/orders/test_cancel_partially_paid_order.py` | 0 | 1 | 0 | 55s |
| ❌ | `saleor/tests/e2e/orders/test_cancel_unpaid_order.py` | 0 | 1 | 0 | 55s |
| ❌ | `saleor/tests/e2e/orders/test_cannot_fullfill_order_with_invalid_shipping_method.py` | 0 | 1 | 0 | 70s |
| ❌ | `saleor/tests/e2e/orders/test_changing_order_address_not_update_the_customer_one.py` | 0 | 1 | 0 | 61s |
| ❌ | `saleor/tests/e2e/orders/test_complete_draft_order_for_existing_customer.py` | 0 | 1 | 0 | 56s |
| ❌ | `saleor/tests/e2e/orders/test_delete_draft_order.py` | 0 | 1 | 0 | 60s |
| ❌ | `saleor/tests/e2e/orders/test_draft_order_complete_with_transaction.py` | 0 | 1 | 0 | 63s |
| ❌ | `saleor/tests/e2e/orders/test_draft_order_update_uses_denormalized_prices.py` | 0 | 1 | 0 | 63s |
| ❌ | `saleor/tests/e2e/orders/test_manage_products_on_draft_order.py` | 0 | 1 | 0 | 61s |
| ❌ | `saleor/tests/e2e/orders/test_order_cancel_fulfillment.py` | 0 | 1 | 0 | 60s |
| ❌ | `saleor/tests/e2e/orders/test_order_create_invoice_with_metadata.py` | 0 | 1 | 0 | 60s |
| ❌ | `saleor/tests/e2e/orders/test_order_created_by_staff_member.py` | 0 | 1 | 0 | 58s |
| ❌ | `saleor/tests/e2e/orders/test_order_fulfill_and_add_tracking.py` | 0 | 1 | 0 | 55s |
| ❌ | `saleor/tests/e2e/orders/test_order_in_channel_with_transaction_flow_as_mark_as_paid_strategy.py` | 0 | 1 | 0 | 54s |
| ❌ | `saleor/tests/e2e/orders/test_order_keep_address_information.py` | 0 | 1 | 0 | 51s |
| ❌ | `saleor/tests/e2e/orders/test_order_mark_as_paid.py` | 0 | 1 | 0 | 56s |
| ❌ | `saleor/tests/e2e/orders/test_order_staff_can_create_order_with_the_same_variant_in_multiple_lines_and_overwrite_prices.py` | 0 | 1 | 0 | 50s |
| ❌ | `saleor/tests/e2e/orders/test_order_staff_can_overwrite_prices.py` | 0 | 1 | 0 | 60s |
| ❌ | `saleor/tests/e2e/orders/test_order_void_once_voided_payment.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/test_order_void_payment.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/orders/test_unable_to_update_save_settings_after_order_completion.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/test_unable_to_void_order_marked_as_paid.py` | 0 | 1 | 0 | 76s |
| ❌ | `saleor/tests/e2e/orders/test_unable_to_void_order_without_payment.py` | 0 | 1 | 0 | 70s |
| ❌ | `saleor/tests/e2e/orders/test_update_draft_order_metadata.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_for_lines_with_price_0.py` | 0 | 1 | 0 | 58s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_with_100_percent_manual_discount.py` | 0 | 1 | 0 | 72s |
| ❌ | `saleor/tests/e2e/pages/test_create_page_with_all_attributes_types.py` | 0 | 1 | 0 | 74s |
| ❌ | `saleor/tests/e2e/product/test_create_product_with_all_attributes_types.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/product/test_create_product_with_restricted_reference_attributes.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/product/test_create_simple_product.py` | 0 | 1 | 0 | 69s |
| ❌ | `saleor/tests/e2e/product/test_product_no_longer_on_promotion_when_promotion_is_removed.py` | 0 | 1 | 0 | 63s |
| ❌ | `saleor/tests/e2e/product/test_should_create_variants_in_bulk.py` | 0 | 1 | 0 | 54s |
| ❌ | `saleor/tests/e2e/promotions/test_sale_updated_by_promotion_can_not_be_handled_by_sales.py` | 0 | 1 | 0 | 52s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_change_catalog_predicate.py` | 0 | 1 | 0 | 53s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_change_channel_in_promotion_rule.py` | 0 | 1 | 0 | 53s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_change_reward_value_type_in_promotion_rule.py` | 0 | 1 | 0 | 38s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_create_promotion_for_collections.py` | 0 | 1 | 0 | 39s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_translate_promotions.py` | 0 | 1 | 0 | 40s |
| ❌ | `saleor/tests/e2e/promotions/test_unable_to_have_promotion_rule_with_mixed_predicates.py` | 0 | 1 | 0 | 38s |
| ❌ | `saleor/tests/e2e/promotions/test_unable_to_query_nor_mutate_sale_updated_by_promotion_translations.py` | 0 | 1 | 0 | 39s |
| ✅ | `saleor/tests/e2e/checkout/test_checkout_create_order_transactions_and_active_payment.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/tests/e2e/checkout/test_checkout_create_order_transactions_and_inactive_payment.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/tests/e2e/orders/discounts/test_order_promotion_not_applied_when_not_within_time_range.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/tests/e2e/orders/test_bulk_delete_draft_orders.py` | 1 | 0 | 0 | 56s |
| ✅ | `saleor/tests/e2e/orders/test_expired_order_is_deleted_after_specified_time.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/tests/e2e/orders/test_order_is_expired_after_specific_time.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/tests/e2e/vouchers/test_staff_can_delete_vouchers_in_bulk.py` | 1 | 0 | 0 | 38s |