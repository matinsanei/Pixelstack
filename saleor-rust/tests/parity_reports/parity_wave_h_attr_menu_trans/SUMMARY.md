# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 55 (2 green / 53 with failures)
- **Tests**: **63 passed**, **211 failed**, **53 skipped**
- **Wall time**: 1485.9s (24.8m)

## Top Root Causes

- ` 20` × `E     Use -v to get more diff`
- ` 16` × `Unknown field "menu" on type `
- ` 15` × `Unknown field "slug" on type `
- ` 13` × `Unknown field "attribute" on type `
- ` 13` × `Unknown field "attributeValue" on type `
- ` 13` × `timeout after 600s`
- `  9` × `Unknown field "translation" on type `
- `  8` × `E   KeyError: 'extensions'`
- `  8` × `E     + pl`
- `  6` × `Unknown field "name" on type `
- `  5` × `E     ?     ^`
- `  5` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  5` × `E    +  where 5 = len([{'node': {'name': 'Attr1'}}, {'node': {'name': 'Attr2'}}, {'node': {'name': '`
- `  4` × `E    +      where <django.db.models.fields.related_descriptors.create_reverse_many_to_one_manager.<l`
- `  4` × `Unknown field "count" on type `
- `  4` × `E    +  where 2 = len(<AttributeQuerySet [<Attribute: Example name 1>, <Attribute: Example name 2>]>`
- `  4` × `E   assert 1 == 0`
- `  4` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  4` × `E   IndexError: list index out of range`
- `  3` × `E     ?         ^`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_value_delete.py` | 0 | 20 | 1 | 578s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_bulk_create.py` | 2 | 15 | 2 | 489s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_delete.py` | 0 | 13 | 2 | 384s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_move.py` | 2 | 12 | 2 | 379s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_full_description.py` | 0 | 12 | 0 | 295s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_file_value_cleanup.py` | 2 | 11 | 1 | 389s |
| ❌ | `saleor/graphql/attribute/tests/queries/test_attribute_pagination.py` | 3 | 8 | 0 | 326s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_reorder_values.py` | 7 | 7 | 1 | 409s |
| ❌ | `saleor/graphql/attribute/tests/queries/test_attribute_filtering_with_channels.py` | 10 | 7 | 0 | 490s |
| ❌ | `saleor/graphql/translations/tests/deprecated/test_translations.py` | 5 | 7 | 0 | 334s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menu.py` | 1 | 6 | 2 | 210s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menus_filtering.py` | 2 | 6 | 0 | 238s |
| ❌ | `saleor/graphql/attribute/tests/queries/test_attributes_sort.py` | 1 | 5 | 0 | 172s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menu_item.py` | 3 | 5 | 0 | 236s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menus_sorting.py` | 1 | 5 | 0 | 178s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menus.py` | 0 | 4 | 0 | 125s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_media_translate.py` | 0 | 4 | 7 | 113s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_promotion_rule_translate.py` | 0 | 4 | 1 | 112s |
| ❌ | `saleor/graphql/translations/tests/test_product_media_translation.py` | 0 | 4 | 0 | 111s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_create.py` | 1 | 3 | 2 | 122s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_update.py` | 0 | 3 | 1 | 98s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_attribute_bulk_translate.py` | 3 | 3 | 4 | 179s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_attribute_value_bulk_transalte.py` | 3 | 3 | 6 | 175s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_collection_translate.py` | 1 | 3 | 0 | 112s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_bulk_translate.py` | 3 | 3 | 4 | 171s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_variant_bulk_translate.py` | 3 | 3 | 4 | 157s |
| ❌ | `saleor/graphql/attribute/tests/benchmark/test_attribute.py` | 2 | 2 | 0 | 16s |
| ❌ | `saleor/graphql/menu/tests/bulk_mutations/test_menu_item_bulk_delete.py` | 0 | 2 | 1 | 64s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_update.py` | 0 | 2 | 1 | 72s |
| ❌ | `saleor/graphql/menu/tests/queries/test_menu_items.py` | 2 | 2 | 0 | 125s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_category_translate.py` | 0 | 2 | 0 | 72s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_page_translate.py` | 2 | 2 | 0 | 112s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_product_translate.py` | 2 | 2 | 0 | 113s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_sale_translate.py` | 0 | 2 | 1 | 55s |
| ❌ | `saleor/graphql/attribute/tests/deprecated/test_attributes.py` | 0 | 1 | 0 | 40s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_bulk_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_create.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_value_create.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_value_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_bulk_delete.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/queries/test_attribute_filter.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/queries/test_attribute_query.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/queries/test_attribute_where.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/queries/test_selected_attribute.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/test_utils.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/attribute/tests/type_handlers/test_reference_handler.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/menu/tests/bulk_mutations/test_menu_bulk_delete.py` | 0 | 1 | 1 | 36s |
| ❌ | `saleor/graphql/menu/tests/deprecated/test_menu.py` | 0 | 1 | 0 | 33s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_delete.py` | 0 | 1 | 1 | 39s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_delete.py` | 0 | 1 | 2 | 28s |
| ❌ | `saleor/graphql/translations/tests/mutations/test_promotion_translate.py` | 0 | 1 | 4 | 34s |
| ❌ | `saleor/graphql/translations/tests/test_translations.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/menu/tests/mutations/test_assign_navigation.py` | 1 | 0 | 0 | 36s |
| ✅ | `saleor/graphql/menu/tests/mutations/test_menu_item_create.py` | 1 | 0 | 2 | 39s |