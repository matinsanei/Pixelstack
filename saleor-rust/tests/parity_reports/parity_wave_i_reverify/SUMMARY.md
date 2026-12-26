# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 47 (10 green / 37 with failures)
- **Tests**: **84 passed**, **131 failed**, **91 skipped**
- **Wall time**: 898.4s (15.0m)

## Top Root Causes

- ` 13` × `E     Use -v to get more diff`
- ` 12` × `Unknown field "parent" on type `
- ` 11` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  9` × `Unknown field "translation" on type `
- `  6` × `Unknown field "name" on type `
- `  5` × `E   IndexError: list index out of range`
- `  5` × `E    +      where <django.db.models.fields.related_descriptors.create_reverse_many_to_one_manager.<l`
- `  5` × `timeout after 600s`
- `  4` × `E   Failed: DID NOT RAISE <class 'saleor.attribute.models.base.AttributeValue.DoesNotExist'>`
- `  4` × `E     ...Full output truncated (2 lines hidden), use '-vv' to show`
- `  3` × `Unknown field "menu" on type `
- `  3` × `Unknown field "language" on type `
- `  3` × `E    +    where <TranslationErrorCode.NOT_FOUND: 'not_found'> = TranslationErrorCode.NOT_FOUND`
- `  3` × `E     + navbar`
- `  2` × `E   AssertionError: {'data': {'menuItemBulkDelete': {'count': 0}}}`
- `  2` × `E     + footer`
- `  2` × `E   KeyError: 'errors'`
- `  2` × `E   assert 4 == 2`
- `  2` × `E   AssertionError: {'data': {'saleTranslate': {'sale': None, 'errors': [{'message': 'legacy sales n`
- `  2` × `E   AssertionError: Expected PermissionDenied extensions, got: {'data': None, 'errors': [{'message':`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_move.py` | 2 | 12 | 2 | 424s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_full_description.py` | 0 | 12 | 0 | 353s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_lines_create.py` | 2 | 10 | 36 | 337s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_granted_refunds.py` | 2 | 9 | 0 | 312s |
| ❌ | `saleor/graphql/order/tests/queries/test_order_events.py` | 2 | 7 | 0 | 268s |
| ❌ | `saleor/graphql/translations/tests/deprecated/test_translations.py` | 5 | 7 | 0 | 374s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menus_filtering.py` | 3 | 5 | 0 | 240s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menus_sorting.py` | 1 | 5 | 0 | 177s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_delete.py` | 1 | 5 | 2 | 169s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menu_item.py` | 4 | 4 | 0 | 256s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menus.py` | 0 | 4 | 0 | 139s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_media_translate.py` | 0 | 4 | 7 | 118s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_promotion_rule_translate.py` | 0 | 4 | 1 | 118s |
| ❌ | `saleor/graphql/translations/tests/test_product_media_translation.py` | 0 | 4 | 0 | 122s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_update.py` | 0 | 3 | 1 | 116s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menu.py` | 4 | 3 | 2 | 220s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_attribute_bulk_translate.py` | 3 | 3 | 4 | 176s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_attribute_value_bulk_transalte.py` | 3 | 3 | 6 | 176s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_bulk_translate.py` | 3 | 3 | 4 | 175s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_variant_bulk_translate.py` | 3 | 3 | 4 | 181s |
| ❌ | `saleor/graphql/menu/tests/bulk_mutations/test_menu_item_bulk_delete.py` | 0 | 2 | 1 | 83s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_update.py` | 0 | 2 | 1 | 83s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menu_items.py` | 2 | 2 | 0 | 130s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_sale_translate.py` | 0 | 2 | 1 | 67s |
| ❌ | `saleor/graphql/checkout/tests/mutations/test_checkout_billing_address_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/checkout/tests/mutations/test_checkout_shipping_address_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_delete.py` | 3 | 1 | 1 | 106s |
| ❌ | `saleor/graphql/menu/tests/deprecated/test_menu.py` | 0 | 1 | 0 | 55s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_create.py` | 3 | 1 | 2 | 132s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_delete.py` | 0 | 1 | 2 | 55s |
| ❌ | `saleor/graphql/meta/tests/queries/test_shop.py` | 2 | 1 | 0 | 102s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_discount.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_note_add.py` | 1 | 1 | 6 | 68s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_collection_translate.py` | 3 | 1 | 0 | 119s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_promotion_translate.py` | 0 | 1 | 4 | 36s |
| ❌ | `saleor/graphql/translations/tests/test_translations.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/menu/tests/bulk_mutations/test_menu_bulk_delete.py` | 1 | 0 | 1 | 53s |
| ✅ | `saleor/graphql/menu/tests/mutations/test_assign_navigation.py` | 1 | 0 | 0 | 54s |
| ✅ | `saleor/graphql/menu/tests/mutations/test_menu_delete.py` | 1 | 0 | 1 | 53s |
| ✅ | `saleor/graphql/menu/tests/mutations/test_menu_item_create.py` | 1 | 0 | 2 | 54s |
| ✅ | `saleor/graphql/meta/tests/queries/test_gift_card.py` | 8 | 0 | 0 | 230s |
| ✅ | `saleor/graphql/meta/tests/queries/test_warehouse.py` | 8 | 0 | 0 | 232s |
| ✅ | `saleor/graphql/page/tests/mutations/test_page_bulk_publish.py` | 2 | 0 | 0 | 73s |
| ✅ | `saleor/graphql/translations/tests/mutations/test_category_translate.py` | 2 | 0 | 0 | 64s |
| ✅ | `saleor/graphql/translations/tests/mutations/test_page_translate.py` | 4 | 0 | 0 | 118s |
| ✅ | `saleor/graphql/translations/tests/mutations/test_product_translate.py` | 4 | 0 | 0 | 118s |