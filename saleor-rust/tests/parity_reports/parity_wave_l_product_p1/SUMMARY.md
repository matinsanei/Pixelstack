# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 57 (8 green / 49 with failures)
- **Tests**: **95 passed**, **273 failed**, **226 skipped**
- **Wall time**: 1317.9s (22.0m)

## Top Root Causes

- ` 18` × `Unknown field "warehouses" on type `
- ` 15` × `E   TypeError: 'NoneType' object is not subscriptable`
- ` 12` × `Unknown argument "limit" on field `
- ` 11` × `E   assert []`
- ` 11` × `Unknown field "quantity" on type `
- `  9` × `E   AssertionError: [{'message': 'database error: RecordNotFound Error: no active channel found in d`
- `  8` × `Unknown field "collection" on type `
- `  8` × `timeout after 600s`
- `  7` × `Unknown field "category" on type `
- `  7` × `Unknown argument "externalReference" on field `
- `  7` × `Unknown field "channels" on type `
- `  6` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  6` × `Unknown field "publicationDate" on type `
- `  6` × `E    +  where 0 = len([])`
- `  5` × `E   IndexError: list index out of range`
- `  4` × `E     ?           ^`
- `  4` × `E    +  where 3 = len([{'node': {'id': 'UHJvZHVjdDox', 'name': 'Test product 1', 'slug': 'test-produ`
- `  4` × `E    +  where 3 = len([{'node': {'id': 'UHJvZHVjdDo0', 'name': 'Test product 1', 'slug': 'test-produ`
- `  4` × `E    +  where 3 = len([{'node': {'id': 'UHJvZHVjdDo3', 'name': 'Test product 1', 'slug': 'test-produ`
- `  4` × `E    +  where 3 = len([{'node': {'id': 'UHJvZHVjdDoxMA==', 'name': 'Test product 1', 'slug': 'test-p`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_date.py` | 0 | 24 | 0 | 549s |
| ❌ | `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_datetime.py` | 2 | 22 | 0 | 549s |
| ❌ | `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_boolean.py` | 0 | 20 | 0 | 470s |
| ❌ | `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes.py` | 0 | 18 | 0 | 435s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_product_variant_bulk_create.py` | 0 | 17 | 2 | 518s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_bulk_update.py` | 0 | 15 | 7 | 449s |
| ❌ | `saleor/graphql/product/tests/mutations/test_category_update.py` | 2 | 14 | 19 | 457s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_create.py` | 2 | 13 | 25 | 441s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_product.py` | 0 | 10 | 6 | 20s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_product.py` | 0 | 10 | 0 | 308s |
| ❌ | `saleor/graphql/product/tests/mutations/test_collection_channel_listing_update.py` | 4 | 9 | 2 | 370s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_collection.py` | 0 | 7 | 9 | 52s |
| ❌ | `saleor/graphql/product/tests/mutations/test_category_delete.py` | 0 | 7 | 14 | 219s |
| ❌ | `saleor/graphql/product/tests/mutations/test_variant_channel_listing_availability_update.py` | 0 | 7 | 8 | 197s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_collection_sorting.py` | 4 | 6 | 0 | 311s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_collection_channel_listing_update.py` | 0 | 5 | 0 | 167s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_delete.py` | 1 | 5 | 6 | 169s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_variant.py` | 0 | 4 | 1 | 19s |
| ❌ | `saleor/graphql/product/tests/mutations/test_collection_delete.py` | 0 | 4 | 14 | 127s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_media_create.py` | 0 | 4 | 17 | 126s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_stocks_create.py` | 2 | 4 | 3 | 190s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_stocks_delete.py` | 0 | 4 | 3 | 124s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_variant_stocks.py` | 0 | 3 | 5 | 19s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_product_sorting.py` | 0 | 3 | 2 | 123s |
| ❌ | `saleor/graphql/product/tests/mutations/test_collection_add_products.py` | 0 | 3 | 1 | 103s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_delete.py` | 0 | 3 | 10 | 91s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_set_default.py` | 0 | 3 | 0 | 99s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_stocks_update.py` | 6 | 3 | 10 | 267s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_category.py` | 1 | 2 | 1 | 19s |
| ❌ | `saleor/graphql/product/tests/mutations/test_assign_variant_media.py` | 1 | 2 | 0 | 103s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_media_reorder.py` | 0 | 2 | 1 | 67s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_type_create.py` | 9 | 2 | 3 | 334s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variants_reorder.py` | 0 | 2 | 0 | 65s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_homepage.py` | 1 | 1 | 0 | 19s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_product_bulk_create.py` | 0 | 1 | 0 | 18s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_product_variant_channel_listing_update.py` | 0 | 1 | 0 | 18s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_collection.py` | 0 | 1 | 0 | 51s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_product_channel_listing_update.py` | 0 | 1 | 8 | 51s |
| ❌ | `saleor/graphql/product/tests/mutations/test_category_collection_full_description.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_collection_remove_products.py` | 0 | 1 | 1 | 42s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_bulk_create.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_channel_listing_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_create.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_bulk_create.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_preorder_deactivate.py` | 4 | 1 | 2 | 150s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_unassign_variant_media.py` | 1 | 1 | 0 | 65s |
| ❌ | `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_numeric.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/product/tests/deprecated/test_utils.py` | 6 | 0 | 0 | 195s |
| ✅ | `saleor/graphql/product/tests/mutations/test_category_create.py` | 9 | 0 | 12 | 263s |
| ✅ | `saleor/graphql/product/tests/mutations/test_collection_create.py` | 9 | 0 | 10 | 263s |
| ✅ | `saleor/graphql/product/tests/mutations/test_collection_update.py` | 16 | 0 | 16 | 472s |
| ✅ | `saleor/graphql/product/tests/mutations/test_product_media_delete.py` | 0 | 0 | 1 | 5s |
| ✅ | `saleor/graphql/product/tests/mutations/test_product_media_update.py` | 0 | 0 | 2 | 5s |
| ✅ | `saleor/graphql/product/tests/mutations/test_product_type_delete.py` | 3 | 0 | 1 | 89s |
| ✅ | `saleor/graphql/product/tests/mutations/test_product_type_update.py` | 12 | 0 | 4 | 359s |