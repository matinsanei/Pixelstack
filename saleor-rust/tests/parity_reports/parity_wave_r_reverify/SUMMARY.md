# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 32 (3 green / 29 with failures)
- **Tests**: **65 passed**, **62 failed**, **56 skipped**
- **Wall time**: 619.4s (10.3m)

## Top Root Causes

- `  7` × `E   AssertionError: assert None == 'reasonReference'`
- `  6` × `E   IndexError: list index out of range`
- `  4` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  4` × `E   AssertionError: assert not [{'code': 'INVALID', 'field': None, 'message': 'app error: content er`
- `  4` × `E   Failed: DID NOT RAISE <class 'saleor.attribute.models.base.AttributeValue.DoesNotExist'>`
- `  3` × `E   assert None`
- `  2` × `E     + variant not found`
- `  2` × `E    +  where 0 = len([])`
- `  2` × `E   AssertionError: assert not [{'code': None, 'field': None, 'lines': []}]`
- `  1` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  1` × `E   AssertionError: {'data': {'orderNoteAdd': {'errors': [], 'order': {'id': 'T3JkZXI6ZWEzMmM1NzQtZG`
- `  1` × `E   AssertionError: {'data': {'orderRefund': {'order': None, 'errors': [{'code': 'INVALID', 'field':`
- `  1` × `E     + INVALID`
- `  1` × `E   AssertionError: {'data': {'orderVoid': {'order': None, 'errors': [{'field': None, 'message': 'or`
- `  1` × `E   AssertionError: {'data': {'orderLineDelete': {'errors': [{'field': None, 'message': 'database er`
- `  1` × `E    +    where Decimal('10.000') = <Order #UUID('2ddf9232-e859-4df6-bb28-1d6e2a66fd45')>.shipping_p`
- `  1` × `E   AssertionError: assert not {'id': 'T3JkZXJMaW5lOjU2MjA4NDI2LTNkZWItNGNhMS05MTdmLTBkZjcxOWQzZmNlM`
- `  1` × `E   AssertionError: {'data': {'orderFulfillmentApprove': {'fulfillment': {'status': 'FULFILLED'}, 'o`
- `  1` × `E     + INSUFFICIENT_STOCK`
- `  1` × `E     + quantity`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_create_reason.py` | 0 | 9 | 0 | 335s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_delete.py` | 0 | 6 | 1 | 235s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_delete.py` | 1 | 5 | 2 | 237s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_types_bulk_delete.py` | 2 | 5 | 1 | 267s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_delete.py` | 2 | 4 | 1 | 236s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_approve.py` | 1 | 3 | 9 | 153s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_line_delete.py` | 0 | 3 | 8 | 122s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_void.py` | 0 | 3 | 1 | 122s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_refund.py` | 0 | 2 | 3 | 91s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_create.py` | 5 | 2 | 1 | 268s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_delete.py` | 1 | 2 | 10 | 113s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_activate.py` | 1 | 1 | 1 | 107s |
| ❌ | `saleor/graphql/channel/tests/mutations/test_channel_deactivate.py` | 1 | 1 | 1 | 91s |
| ❌ | `saleor/graphql/checkout/tests/mutations/test_checkout_shipping_address_update.py` | 0 | 1 | 0 | 360s |
| ❌ | `saleor/graphql/checkout/tests/test_checkout_no_shipping_needed.py` | 1 | 1 | 0 | 59s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_catalogues_add.py` | 3 | 1 | 1 | 166s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_code_bulk_delete.py` | 2 | 1 | 1 | 124s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_create.py` | 3 | 1 | 2 | 122s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_delete.py` | 0 | 1 | 2 | 58s |
| ❌ | `saleor/graphql/meta/tests/queries/test_shop.py` | 2 | 1 | 0 | 125s |
| ❌ | `saleor/graphql/order/tests/benchmark/test_order.py` | 3 | 1 | 0 | 18s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_note_add.py` | 1 | 1 | 6 | 91s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_preorder_deactivate.py` | 4 | 1 | 2 | 195s |
| ❌ | `saleor/graphql/product/tests/mutations/test_unassign_variant_media.py` | 1 | 1 | 0 | 83s |
| ❌ | `saleor/graphql/shop/tests/queries/test_gift_card_settings.py` | 3 | 1 | 0 | 124s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_configurations.py` | 3 | 1 | 0 | 139s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_country_configuration.py` | 2 | 1 | 0 | 99s |
| ❌ | `saleor/graphql/tax/tests/queries/test_tax_country_configurations.py` | 2 | 1 | 0 | 98s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_collection_translate.py` | 3 | 1 | 0 | 167s |
| ✅ | `saleor/graphql/app/tests/mutations/test_app_activate.py` | 7 | 0 | 1 | 258s |
| ✅ | `saleor/graphql/app/tests/mutations/test_app_deactivate.py` | 7 | 0 | 1 | 257s |
| ✅ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_delete.py` | 4 | 0 | 1 | 152s |