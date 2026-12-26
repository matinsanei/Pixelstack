# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 50 (1 green / 49 with failures)
- **Tests**: **72 passed**, **252 failed**, **126 skipped**
- **Wall time**: 1156.8s (19.3m)

## Top Root Causes

- ` 25` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- ` 25` × `E    +  where 0 = len([])`
- ` 14` × `timeout after 480s`
- ` 13` × `Unknown field "id" on type `
- ` 10` × `E     Use -v to get more diff`
- ` 10` × `E   AssertionError: [{'message': 'database error: RecordNotFound Error: no active channel found in d`
- `  9` × `Unknown field "group" on type `
- `  8` × `E   Failed: DID NOT RAISE <class 'saleor.attribute.models.base.AttributeValue.DoesNotExist'>`
- `  7` × `Unknown field "user" on type `
- `  6` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  5` × `E   IndexError: list index out of range`
- `  5` × `Unknown argument "address" on field `
- `  5` × `E   AssertionError: Expected PermissionDenied extensions, got: {'data': None, 'errors': [{'message':`
- `  3` × `E    +  where 5 = len([{'node': {'assignedAttributes': [], 'attributes': [], 'content': None, 'conte`
- `  3` × `E    +  where False = <Page: Test page>.search_index_dirty`
- `  3` × `Unknown field "count" on type `
- `  3` × `E   AssertionError: assert not {'attributes': [{'availableInGrid': False, 'filterableInDashboard': F`
- `  3` × `E   KeyError: 'extensions'`
- `  2` × `E     + attribute not found`
- `  2` × `E   AssertionError: {'data': {'attributeDelete': {'errors': [], 'attribute': {'id': 'QXR0cmlidXRlOjE`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/app/tests/queries/test_apps.py` | 0 | 15 | 5 | 480s |
| ❌ | `saleor/graphql/account/tests/mutations/account/test_account_update.py` | 1 | 14 | 7 | 477s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_customer_create.py` | 2 | 13 | 4 | 480s |
| ❌ | `saleor/graphql/account/tests/queries/test_account_events.py` | 0 | 12 | 0 | 401s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_file_value_cleanup.py` | 2 | 11 | 1 | 306s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_staff_update.py` | 5 | 10 | 2 | 480s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_product.py` | 0 | 10 | 6 | 8s |
| ❌ | `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_create.py` | 4 | 9 | 1 | 436s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_app.py` | 0 | 9 | 0 | 307s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_delete.py` | 4 | 9 | 2 | 436s |
| ❌ | `saleor/graphql/menu/tests/mutations/test_menu_item_move.py` | 5 | 9 | 2 | 467s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_attribute_assign.py` | 2 | 9 | 0 | 370s |
| ❌ | `saleor/graphql/product/tests/test_bulk_delete.py` | 5 | 9 | 26 | 472s |
| ❌ | `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_delete.py` | 0 | 8 | 1 | 273s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update_reason.py` | 3 | 8 | 0 | 380s |
| ❌ | `saleor/graphql/page/tests/queries/test_pages.py` | 3 | 8 | 12 | 375s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_staff_delete.py` | 3 | 7 | 2 | 337s |
| ❌ | `saleor/graphql/product/tests/test_product_channel_listings_queries.py` | 0 | 7 | 1 | 252s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_bulk_delete.py` | 1 | 6 | 0 | 183s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_collection.py` | 1 | 6 | 9 | 41s |
| ❌ | `saleor/graphql/account/tests/benchmark/test_permission_group.py` | 0 | 5 | 1 | 19s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_types_bulk_delete.py` | 2 | 5 | 1 | 260s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_collection_channel_listing_update.py` | 0 | 5 | 0 | 187s |
| ❌ | `saleor/graphql/account/tests/benchmark/test_account.py` | 0 | 4 | 3 | 10s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_staff_create.py` | 2 | 4 | 5 | 207s |
| ❌ | `saleor/graphql/order/tests/mutations/test_fulfillment_approve.py` | 0 | 4 | 9 | 151s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_variant.py` | 0 | 4 | 1 | 7s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update_line_reason.py` | 0 | 3 | 0 | 123s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_line_delete.py` | 0 | 3 | 8 | 101s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_reorder_attribute_values.py` | 0 | 3 | 0 | 121s |
| ❌ | `saleor/graphql/product/tests/mutations/test_variant_channel_listing_availability_update.py` | 4 | 3 | 8 | 265s |
| ❌ | `saleor/graphql/discount/tests/benchmark/test_sales.py` | 0 | 2 | 0 | 10s |
| ❌ | `saleor/graphql/product/tests/benchmark/test_category.py` | 1 | 2 | 1 | 7s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_activate.py` | 6 | 1 | 1 | 185s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_deactivate.py` | 6 | 1 | 1 | 179s |
| ❌ | `saleor/graphql/app/tests/queries/test_app_problems.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/attribute/tests/mutations/test_attribute_value_delete.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/channel/tests/queries/test_channel.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/discount/tests/benchmark/test_promotions.py` | 0 | 1 | 0 | 7s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_create.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_delete.py` | 0 | 1 | 4 | 35s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_create.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/order/tests/mutations/test_draft_order_update.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_discount.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/order/tests/mutations/test_order_grant_refund_update.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/page/tests/queries/test_page.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/product/tests/deprecated/test_product_variant_bulk_create.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_create.py` | 0 | 1 | 0 | 480s |
| ❌ | `saleor/graphql/product/tests/test_product_prior_price.py` | 0 | 1 | 0 | 34s |
| ✅ | `saleor/graphql/core/tests/test_graphql.py` | 10 | 0 | 2 | 249s |