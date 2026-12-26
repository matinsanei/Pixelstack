# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 40 (0 green / 40 with failures)
- **Tests**: **38 passed**, **109 failed**, **57 skipped**
- **Wall time**: 756.5s (12.6m)

## Top Root Causes

- ` 13` × `timeout after 360s`
- ` 10` × `E     Use -v to get more diff`
- `  7` × `E   AssertionError: assert None == 'reasonReference'`
- `  4` × `Unknown field "discountValue" on type `
- `  4` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  4` × `E   AssertionError: assert not [{'code': 'INVALID', 'field': None, 'message': 'app error: content er`
- `  4` × `E   AssertionError: assert None == 'orderLineId'`
- `  4` × `E    +  where False = <Page: Test page>.search_index_dirty`
- `  3` × `E   AssertionError: {'data': {'vouchers': {'edges': [{'node': {'type': 'ENTIRE_ORDER', 'name': None,`
- `  3` × `E   AssertionError: assert not [{'code': None, 'field': None, 'lines': [], 'message': 'bad transacti`
- `  3` × `E   AssertionError: assert not [{'code': None, 'field': None}]`
- `  3` × `E    +    where <TranslationErrorCode.NOT_FOUND: 'not_found'> = TranslationErrorCode.NOT_FOUND`
- `  3` × `E   AssertionError: assert None == 'slug'`
- `  2` × `E    +  where 1 = len([{'code': None, 'field': None, 'message': 'database error: Query Error: error `
- `  2` × `E   AssertionError: {'data': {'saleTranslate': {'sale': None, 'errors': [{'message': 'legacy sales n`
- `  2` × `E   AssertionError: {'data': {'vouchers': {'edges': [{'node': {'name': None}}, {'node': {'name': Non`
- `  2` × `E   AssertionError: assert None == 'lines'`
- `  2` × `E     + INVALID`
- `  2` × `E    +      where <django.db.models.fields.related_descriptors.create_reverse_many_to_one_manager.<l`
- `  2` × `E    +  where 1 = len([{'code': 'NOT_FOUND', 'field': None, 'message': 'order error: discount 000000`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_refund_products.py` | 0 | 9 | 13 | 295s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create_reason.py` | 0 | 9 | 0 | 312s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_update.py` | 3 | 8 | 2 | 307s |
| ❌ | `saleor/graphql/discount/tests/deprecated/test_voucher.py` | 0 | 5 | 0 | 193s |
| ❌ | `saleor/graphql/discount/tests/queries/test_vouchers.py` | 0 | 5 | 0 | 194s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create_line_reason.py` | 0 | 5 | 0 | 194s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_types_bulk_delete.py` | 2 | 5 | 1 | 261s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_gift_card_settings_update.py` | 1 | 5 | 0 | 225s |
| ❌ | `saleor/graphql/order/tests/deprecated/test_discount_order.py` | 0 | 4 | 0 | 143s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_delete.py` | 2 | 4 | 1 | 225s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_staff_notification_recipient_create.py` | 1 | 4 | 0 | 176s |
| ❌ | `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_create.py` | 3 | 3 | 2 | 200s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_approve.py` | 1 | 3 | 9 | 143s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_void.py` | 0 | 3 | 1 | 120s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_create.py` | 4 | 3 | 1 | 258s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_attribute_value_bulk_transalte.py` | 3 | 3 | 6 | 193s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_variant_bulk_translate.py` | 3 | 3 | 4 | 202s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_refund.py` | 0 | 2 | 3 | 63s |
| ❌ | `saleor/graphql/product/tests/queries/test_product_variants_where_unassigned_attribute.py` | 0 | 2 | 0 | 78s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_sale_translate.py` | 0 | 2 | 1 | 68s |
| ❌ | `saleor/graphql/warehouse/tests/mutations/test_warehouse_delete.py` | 0 | 2 | 8 | 110s |
| ❌ | `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_use_voucher_for_cheapest_product.py` | 0 | 2 | 0 | 110s |
| ❌ | `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_staff_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_activate.py` | 6 | 1 | 1 | 221s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_deactivate.py` | 6 | 1 | 1 | 179s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_sale_channel_listing_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_delete.py` | 3 | 1 | 1 | 116s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card_search.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_delete.py` | 0 | 1 | 2 | 40s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_complete.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_discount.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_update_shipping.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_price_create.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_price_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/tests/e2e/checkout/test_checkout_with_shipping_method_with_min_order_value.py` | 0 | 1 | 0 | 45s |