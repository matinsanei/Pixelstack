# Parallel Parity Run Summary

- **Workers**: 20
- **Files run**: 161 (5 green / 156 with failures)
- **Tests**: **0 passed**, **208 failed**, **8 skipped**
- **Wall time**: 1210.8s (20.2m)

## Top Root Causes

- ` 43` × `E     Use -v to get more diff`
- ` 43` × `E   TypeError: 'NoneType' object is not subscriptable`
- ` 25` × `Unknown field "amount" on type `
- ` 17` × `Unknown field "userEmail" on type `
- ` 11` × `E   IndexError: list index out of range`
- `  7` × `Unknown field "quantityLimitPerCustomer" on type `
- `  5` × `E   assert False is True`
- `  5` × `E     + Hawthorne`
- `  5` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  5` × `E   AssertionError: [{'message': 'Field "events" must not have a selection since type "JSON" has no `
- `  3` × `E   AssertionError: [{'message': 'Query Error: error returned from database: duplicate key value vio`
- `  3` × `Unknown field "id" on type `
- `  2` × `E     + Melc`
- `  2` × `E   AssertionError: [{'message': 'Invalid value for argument "updateTaxClassRates.0.rate", expected `
- `  2` × `Unknown field "path" on type `
- `  1` × `E   DETAIL:  Key (country, tax_class_id)=(PL, 1704) already exists.`
- `  1` × `E   DETAIL:  Key (country, tax_class_id)=(PL, 1832) already exists.`
- `  1` × `E   DETAIL:  Key (country, tax_class_id)=(PL, 1810) already exists.`
- `  1` × `E   DETAIL:  Key (country, tax_class_id)=(PL, 1811) already exists.`
- `  1` × `Unknown field "voucher" on type `

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/tests/e2e/vouchers/test_export_voucher_codes.py` | 0 | 14 | 0 | 408s |
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_calculate_correct_discount_for_sale_and_voucher.py` | 0 | 8 | 0 | 599s |
| ❌ | `saleor/tests/e2e/checkout/discounts/test_checkout_with_promotion_and_voucher.py` | 0 | 8 | 0 | 660s |
| ❌ | `saleor/tests/e2e/promotions/test_promotions_query_with_different_parameters.py` | 0 | 8 | 3 | 271s |
| ❌ | `saleor/tests/e2e/gift_cards/test_gift_cards.py` | 0 | 4 | 0 | 305s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_with_transaction_and_gift_card.py` | 0 | 3 | 0 | 263s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_apply_better_promotion_to_product.py` | 0 | 3 | 0 | 267s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_applied_on_checkout_with_subtotal_within_specified_range.py` | 0 | 2 | 0 | 182s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_use_voucher_for_cheapest_product.py` | 0 | 2 | 0 | 184s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_with_click_and_collect_calculate_simple_taxes_based_on_shipping_address.py` | 0 | 2 | 0 | 162s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_with_gift_card_recalculcates_status_for_other_checkout.py` | 0 | 2 | 0 | 175s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_catalog_promotion_and_shipping_voucher.py` | 0 | 2 | 0 | 153s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_line_voucher_and_click_and_collect.py` | 0 | 2 | 0 | 160s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_with_order_promotion_and_free_shipping.py` | 0 | 2 | 0 | 179s |
| ❌ | `saleor/tests/e2e/checkout/zero_total/test_pay_for_total_checkout_with_gift_card.py` | 0 | 2 | 0 | 176s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_manual_total_discount_applied_on_draft_order.py` | 0 | 2 | 0 | 171s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order.py` | 0 | 2 | 0 | 164s |
| ❌ | `saleor/tests/e2e/orders/test_able_to_decide_if_address_is_saved_in_user_address_book.py` | 0 | 2 | 0 | 165s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_custom_price_and_fixed_promotion.py` | 0 | 1 | 0 | 96s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_custom_price_and_percentage_promotion.py` | 0 | 1 | 0 | 93s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_products_on_fixed_promotion.py` | 0 | 1 | 0 | 101s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_products_on_percentage_promotion.py` | 0 | 1 | 0 | 102s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_with_fixed_promotion_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 99s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_applied_on_checkout_with_specific_subtotal.py` | 0 | 1 | 0 | 103s |
| ❌ | `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_discount_applied_on_checkout_with_specific_total_and_subtotal.py` | 0 | 1 | 0 | 104s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_fixed_sale.py` | 0 | 1 | 0 | 100s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_percentage_sale.py` | 0 | 1 | 0 | 97s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_fixed_sale.py` | 0 | 1 | 0 | 102s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_percentage_sale.py` | 0 | 1 | 0 | 101s |
| ❌ | `saleor/tests/e2e/checkout/discounts/sales/test_checkout_with_fixed_sale_should_not_result_in_negative_price.py` | 0 | 1 | 0 | 94s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_apply_voucher_to_the_specific_product_per_order.py` | 0 | 1 | 0 | 99s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_exceed_voucher_usage_limit.py` | 0 | 1 | 0 | 101s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_update_single_use_settings_after_usage.py` | 0 | 1 | 0 | 101s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_deleted_voucher.py` | 0 | 1 | 0 | 104s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_deleted_voucher_code.py` | 0 | 1 | 0 | 92s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_expired_voucher.py` | 0 | 1 | 0 | 101s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_not_started_voucher.py` | 0 | 1 | 0 | 120s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_user_cannot_use_voucher_for_staff_only.py` | 0 | 1 | 0 | 131s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_voucher_is_still_active_when_checkout_fails.py` | 0 | 1 | 0 | 147s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_voucher_is_still_active_when_payment_fails.py` | 0 | 1 | 0 | 144s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher.py` | 0 | 1 | 0 | 122s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher_should_not_result_in_negative_variant_price.py` | 0 | 1 | 0 | 127s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_quantity_of_items.py` | 0 | 1 | 0 | 122s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_spent_amount.py` | 0 | 1 | 0 | 122s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_percentage_voucher.py` | 0 | 1 | 0 | 124s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_voucher_limit_per_customer.py` | 0 | 1 | 0 | 127s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_voucher_with_min_item_quantity.py` | 0 | 1 | 0 | 127s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_only_one_voucher_per_checkout.py` | 0 | 1 | 0 | 123s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_should_be_able_to_remove_voucher_code_from_checkout.py` | 0 | 1 | 0 | 126s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_staff_user_can_use_voucher_for_staff_only.py` | 0 | 1 | 0 | 151s |
| ❌ | `saleor/tests/e2e/checkout/shipping/test_checkout_invalidate_price_based_shipping_on_voucher_add.py` | 0 | 1 | 0 | 143s |
| ❌ | `saleor/tests/e2e/checkout/shipping/test_use_external_shipping_methods_in_checkout.py` | 0 | 1 | 0 | 80s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_based_on_shipping_country.py` | 0 | 1 | 0 | 73s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_based_on_shipping_tax_class.py` | 0 | 1 | 0 | 76s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_for_products_without_shipping.py` | 0 | 1 | 0 | 93s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_product_tax_class.py` | 0 | 1 | 0 | 93s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_product_type_tax_class.py` | 0 | 1 | 0 | 89s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_checkout_complete_return_tax_error.py` | 0 | 1 | 0 | 88s |
| ❌ | `saleor/tests/e2e/checkout/taxes/test_order_create_from_checkout_return_tax_error.py` | 0 | 1 | 0 | 92s |
| ❌ | `saleor/tests/e2e/checkout/test_buy_gift_card_in_the_checkout.py` | 0 | 1 | 0 | 82s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_add_gift_card_before_email.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_not_save_cc_address_in_customer_address_book.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_respect_saving_address_settings.py` | 0 | 1 | 0 | 82s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_complete_store_address_in_customer_addresses_after_updating_the_address.py` | 0 | 1 | 0 | 79s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_create_from_order.py` | 0 | 1 | 0 | 100s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_create_order_with_no_payment.py` | 0 | 1 | 0 | 93s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_create_partially_paid_order.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_should_be_able_to_remove_shipping_method.py` | 0 | 1 | 0 | 80s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_switch_from_cc_to_standard_delivery_method.py` | 0 | 1 | 0 | 90s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_unable_to_make_purchase_with_no_payment.py` | 0 | 1 | 0 | 106s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_use_multiple_gift_cards.py` | 0 | 1 | 0 | 110s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_gift_promotion_updates.py` | 0 | 1 | 0 | 103s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_shipping_method_with_min_order_value.py` | 0 | 1 | 0 | 107s |
| ❌ | `saleor/tests/e2e/checkout/test_guest_checkout_should_be_assigned_to_user_after_creating_the_account.py` | 0 | 1 | 0 | 112s |
| ❌ | `saleor/tests/e2e/checkout/test_guest_checkout_should_be_associated_with_user_account.py` | 0 | 1 | 0 | 111s |
| ❌ | `saleor/tests/e2e/checkout/test_guest_user_can_complete_checkout_without_saving_addresses.py` | 0 | 1 | 0 | 110s |
| ❌ | `saleor/tests/e2e/checkout/test_logged_customer_is_unable_to_buy_more_products_than_the_limit_per_customer.py` | 0 | 1 | 0 | 105s |
| ❌ | `saleor/tests/e2e/checkout/test_logged_in_customer_should_be_able_to_order_physical_product.py` | 0 | 1 | 0 | 113s |
| ❌ | `saleor/tests/e2e/checkout/test_logged_in_customer_should_not_be_able_to_buy_unavailable_product.py` | 0 | 1 | 0 | 105s |
| ❌ | `saleor/tests/e2e/checkout/test_pay_for_part_of_checkout_with_gift_card.py` | 0 | 1 | 0 | 111s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_is_unable_to_buy_unpublished_product.py` | 0 | 1 | 0 | 76s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_be_able_to_buy_by_click_and_collect.py` | 0 | 1 | 0 | 75s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_be_able_to_order_physical_product.py` | 0 | 1 | 0 | 104s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_not_be_able_to_buy_product_without_shipping_option.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/checkout/test_unlogged_customer_should_not_be_able_to_order_product_quantity_greater_than_stock.py` | 0 | 1 | 0 | 83s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_gift_promotion_applied_on_draft_order.py` | 0 | 1 | 0 | 91s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_manual_order_discount_and_voucher.py` | 0 | 1 | 0 | 92s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_product_with_percentage_promotion.py` | 0 | 1 | 0 | 75s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_from_the_same_category_on_fixed_promotion.py` | 0 | 1 | 0 | 102s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_order_promotion.py` | 0 | 1 | 0 | 105s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_voucher_entire.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_promotion.py` | 0 | 1 | 0 | 91s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_sale.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_percentage_sale.py` | 0 | 1 | 0 | 74s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_products_on_promotion_and_manual_order_discount.py` | 0 | 1 | 0 | 99s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_promotion_still_applied_to_the_order_when_promotion_is_removed.py` | 0 | 1 | 0 | 82s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order_cheapest_product.py` | 0 | 1 | 0 | 88s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_free_shipping.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_is_released_when_draft_order_is_deleted.py` | 0 | 1 | 0 | 76s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_and_manual_line_discount.py` | 0 | 1 | 0 | 81s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_cheapest_product.py` | 0 | 1 | 0 | 103s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_usage_includes_draft_orders.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_voucher_usage_is_released_when_voucher_is_removed.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_order_with_shipping_voucher_and_manual_order_discount.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_subtotal.py` | 0 | 1 | 0 | 104s |
| ❌ | `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_total.py` | 0 | 1 | 0 | 96s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_draft_order_complete_return_tax_error.py` | 0 | 1 | 0 | 96s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_address.py` | 0 | 1 | 0 | 99s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_tax_class.py` | 0 | 1 | 0 | 100s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_tax_class.py` | 0 | 1 | 0 | 96s |
| ❌ | `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_type_tax_class.py` | 0 | 1 | 0 | 96s |
| ❌ | `saleor/tests/e2e/orders/test_able_to_update_draft_order_after_bulk_order_creation_with_line_discount.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/orders/test_app_can_create_order_from_checkout.py` | 0 | 1 | 0 | 96s |
| ❌ | `saleor/tests/e2e/orders/test_bulk_delete_draft_orders.py` | 0 | 1 | 0 | 108s |
| ❌ | `saleor/tests/e2e/orders/test_cancel_fully_paid_order.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/orders/test_cancel_partially_paid_order.py` | 0 | 1 | 0 | 71s |
| ❌ | `saleor/tests/e2e/orders/test_cancel_unpaid_order.py` | 0 | 1 | 0 | 73s |
| ❌ | `saleor/tests/e2e/orders/test_cannot_fullfill_order_with_invalid_shipping_method.py` | 0 | 1 | 0 | 74s |
| ❌ | `saleor/tests/e2e/orders/test_changing_order_address_not_update_the_customer_one.py` | 0 | 1 | 0 | 99s |
| ❌ | `saleor/tests/e2e/orders/test_complete_draft_order_for_existing_customer.py` | 0 | 1 | 0 | 74s |
| ❌ | `saleor/tests/e2e/orders/test_delete_draft_order.py` | 0 | 1 | 0 | 85s |
| ❌ | `saleor/tests/e2e/orders/test_draft_order_complete_with_transaction.py` | 0 | 1 | 0 | 106s |
| ❌ | `saleor/tests/e2e/orders/test_draft_order_update_uses_denormalized_prices.py` | 0 | 1 | 0 | 86s |
| ❌ | `saleor/tests/e2e/orders/test_manage_products_on_draft_order.py` | 0 | 1 | 0 | 79s |
| ❌ | `saleor/tests/e2e/orders/test_order_cancel_fulfillment.py` | 0 | 1 | 0 | 79s |
| ❌ | `saleor/tests/e2e/orders/test_order_create_invoice_with_metadata.py` | 0 | 1 | 0 | 88s |
| ❌ | `saleor/tests/e2e/orders/test_order_created_by_staff_member.py` | 0 | 1 | 0 | 88s |
| ❌ | `saleor/tests/e2e/orders/test_order_fulfill_and_add_tracking.py` | 0 | 1 | 0 | 92s |
| ❌ | `saleor/tests/e2e/orders/test_order_in_channel_with_transaction_flow_as_mark_as_paid_strategy.py` | 0 | 1 | 0 | 93s |
| ❌ | `saleor/tests/e2e/orders/test_order_keep_address_information.py` | 0 | 1 | 0 | 93s |
| ❌ | `saleor/tests/e2e/orders/test_order_mark_as_paid.py` | 0 | 1 | 0 | 88s |
| ❌ | `saleor/tests/e2e/orders/test_order_staff_can_create_order_with_the_same_variant_in_multiple_lines_and_overwrite_prices.py` | 0 | 1 | 0 | 89s |
| ❌ | `saleor/tests/e2e/orders/test_order_staff_can_overwrite_prices.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/orders/test_order_void_once_voided_payment.py` | 0 | 1 | 0 | 99s |
| ❌ | `saleor/tests/e2e/orders/test_order_void_payment.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/test_unable_to_update_save_settings_after_order_completion.py` | 0 | 1 | 0 | 79s |
| ❌ | `saleor/tests/e2e/orders/test_unable_to_void_order_marked_as_paid.py` | 0 | 1 | 0 | 67s |
| ❌ | `saleor/tests/e2e/orders/test_unable_to_void_order_without_payment.py` | 0 | 1 | 0 | 79s |
| ❌ | `saleor/tests/e2e/orders/test_update_draft_order_metadata.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_for_lines_with_price_0.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/orders/zero_total/test_0_total_order_with_100_percent_manual_discount.py` | 0 | 1 | 0 | 85s |
| ❌ | `saleor/tests/e2e/pages/test_create_page_with_all_attributes_types.py` | 0 | 1 | 0 | 84s |
| ❌ | `saleor/tests/e2e/product/test_create_product_with_all_attributes_types.py` | 0 | 1 | 0 | 79s |
| ❌ | `saleor/tests/e2e/product/test_create_product_with_restricted_reference_attributes.py` | 0 | 1 | 0 | 70s |
| ❌ | `saleor/tests/e2e/product/test_create_simple_product.py` | 0 | 1 | 0 | 87s |
| ❌ | `saleor/tests/e2e/product/test_product_no_longer_on_promotion_when_promotion_is_removed.py` | 0 | 1 | 0 | 73s |
| ❌ | `saleor/tests/e2e/product/test_should_create_variants_in_bulk.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/promotions/test_sale_updated_by_promotion_can_not_be_handled_by_sales.py` | 0 | 1 | 0 | 78s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_change_catalog_predicate.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_change_channel_in_promotion_rule.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_change_reward_value_type_in_promotion_rule.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_create_promotion_for_collections.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/promotions/test_staff_can_translate_promotions.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/promotions/test_unable_to_have_promotion_rule_with_mixed_predicates.py` | 0 | 1 | 0 | 77s |
| ❌ | `saleor/tests/e2e/promotions/test_unable_to_query_nor_mutate_sale_updated_by_promotion_translations.py` | 0 | 1 | 0 | 72s |
| ❌ | `saleor/tests/e2e/vouchers/test_staff_can_delete_vouchers_in_bulk.py` | 0 | 1 | 0 | 62s |
| ✅ | `saleor/tests/e2e/checkout/test_checkout_create_order_transactions_and_active_payment.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/tests/e2e/checkout/test_checkout_create_order_transactions_and_inactive_payment.py` | 0 | 0 | 1 | 5s |
| ✅ | `saleor/tests/e2e/orders/discounts/test_order_promotion_not_applied_when_not_within_time_range.py` | 0 | 0 | 1 | 6s |
| ✅ | `saleor/tests/e2e/orders/test_expired_order_is_deleted_after_specified_time.py` | 0 | 0 | 1 | 8s |
| ✅ | `saleor/tests/e2e/orders/test_order_is_expired_after_specific_time.py` | 0 | 0 | 1 | 8s |