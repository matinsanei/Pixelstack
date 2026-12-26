# Parallel Parity Run Summary

- **Workers**: 10
- **Files run**: 77 (3 green / 74 with failures)
- **Tests**: **45 passed**, **607 failed**, **110 skipped**
- **Wall time**: 3817.9s (63.6m)

## Top Root Causes

- `164` × `E   KeyError: 'extensions'`
- ` 53` × `E   AssertionError: assert 'errors' in {'data': {'pages': {'edges': [], 'totalCount': 0}}}`
- ` 18` × `Unknown argument "slugLanguageCode" on field `
- ` 17` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  9` × `E   AssertionError: {'data': {'giftCards': {'edges': [], 'totalCount': 0}}}`
- `  9` × `Unknown field "filterableInDashboard" on type `
- `  8` × `E   AssertionError: assert None == 'orderId'`
- `  7` × `E   assert 3 == 1`
- `  6` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  6` × `E     Use -v to get more diff`
- `  6` × `E    +  where False = <Page: Test page>.search_index_dirty`
- `  6` × `Unknown field "assignedAttributes" on type `
- `  5` × `Unknown field "count" on type `
- `  5` × `E    +  and   0 = len([])`
- `  5` × `Unknown field "contentJson" on type `
- `  4` × `E    +  where 0 = len([])`
- `  4` × `E   AssertionError: assert not [{'code': None, 'field': None, 'message': 'app error: content error: `
- `  4` × `E   AssertionError: [{'message': 'Failed to parse "DateTime": premature end of input (occurred while`
- `  4` × `E   assert 3 == 2`
- `  3` × `E   StopIteration`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_validation.py` | 0 | 53 | 0 | 1914s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card_filtering.py` | 0 | 34 | 0 | 1078s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_update.py` | 1 | 29 | 2 | 1333s |
| ❌ | `saleor/graphql/page/tests/queries/test_page.py` | 0 | 26 | 0 | 1377s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card.py` | 0 | 25 | 0 | 719s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_create.py` | 0 | 21 | 6 | 642s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_multiple_arguments.py` | 0 | 21 | 0 | 1080s |
| ❌ | `saleor/graphql/page/tests/queries/test_pages_search.py` | 3 | 17 | 0 | 1158s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_numeric.py` | 0 | 15 | 0 | 547s |
| ❌ | `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_create.py` | 0 | 14 | 1 | 869s |
| ❌ | `saleor/graphql/csv/tests/queries/test_export_files.py` | 0 | 13 | 0 | 836s |
| ❌ | `saleor/graphql/page/tests/queries/test_page_type.py` | 3 | 13 | 0 | 995s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_update.py` | 2 | 12 | 1 | 533s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_date.py` | 0 | 12 | 0 | 430s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_datetime.py` | 0 | 12 | 0 | 450s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_create.py` | 4 | 11 | 5 | 688s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card_search.py` | 0 | 11 | 0 | 363s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_attribute_assign.py` | 0 | 11 | 0 | 280s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_cards.py` | 0 | 10 | 0 | 297s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_boolean.py` | 0 | 10 | 0 | 314s |
| ❌ | `saleor/graphql/page/tests/queries/test_pages.py` | 1 | 10 | 12 | 614s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card_sorting.py` | 0 | 9 | 0 | 306s |
| ❌ | `saleor/graphql/invoice/tests/test_invoice_create.py` | 0 | 9 | 0 | 238s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes.py` | 0 | 9 | 0 | 347s |
| ❌ | `saleor/graphql/csv/tests/queries/test_export_file.py` | 0 | 8 | 0 | 566s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_update.py` | 3 | 8 | 2 | 332s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_metadata.py` | 0 | 8 | 0 | 318s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_bulk_delete.py` | 0 | 7 | 0 | 184s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_types_bulk_delete.py` | 0 | 7 | 1 | 208s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_assign_user.py` | 1 | 6 | 0 | 476s |
| ❌ | `saleor/graphql/invoice/tests/test_invoice_request.py` | 0 | 6 | 4 | 163s |
| ❌ | `saleor/graphql/invoice/tests/test_invoice_update.py` | 0 | 6 | 0 | 153s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_delete.py` | 0 | 6 | 2 | 154s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_categories.py` | 0 | 6 | 0 | 280s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_collections.py` | 0 | 6 | 0 | 224s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_pages.py` | 0 | 6 | 0 | 214s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_products.py` | 0 | 6 | 0 | 217s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_variants.py` | 0 | 6 | 0 | 227s |
| ❌ | `saleor/graphql/csv/tests/mutations/test_export_voucher_codes.py` | 1 | 5 | 4 | 458s |
| ❌ | `saleor/graphql/giftcard/tests/benchmark/test_gift_card_queries.py` | 0 | 5 | 0 | 36s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_add_note.py` | 0 | 5 | 1 | 355s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_balance_adjust.py` | 1 | 5 | 0 | 414s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card_tags_filtering.py` | 0 | 5 | 0 | 150s |
| ❌ | `saleor/graphql/giftcard/tests/test_user_delete_deactivates_assigned_cards.py` | 0 | 5 | 0 | 147s |
| ❌ | `saleor/graphql/giftcard/tests/benchmark/test_gift_card_mutations.py` | 0 | 4 | 0 | 130s |
| ❌ | `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_activate.py` | 1 | 4 | 1 | 391s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_activate.py` | 2 | 4 | 1 | 392s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_delete.py` | 0 | 4 | 1 | 251s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_cards_currencies.py` | 0 | 4 | 0 | 195s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_delete.py` | 2 | 4 | 1 | 154s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_reorder_attributes.py` | 2 | 4 | 0 | 153s |
| ❌ | `saleor/graphql/page/tests/queries/test_page_types_sorting_and_filtering.py` | 7 | 4 | 0 | 727s |
| ❌ | `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_delete.py` | 0 | 3 | 1 | 243s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_deactivate.py` | 2 | 3 | 1 | 335s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_unassign_user.py` | 1 | 3 | 0 | 251s |
| ❌ | `saleor/graphql/giftcard/tests/queries/test_gift_card_tags.py` | 0 | 3 | 0 | 92s |
| ❌ | `saleor/graphql/invoice/tests/test_invoice_delete.py` | 0 | 3 | 1 | 84s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_reorder_attribute_values.py` | 0 | 3 | 0 | 83s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_type_create.py` | 4 | 3 | 1 | 171s |
| ❌ | `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_deactivate.py` | 2 | 2 | 1 | 371s |
| ❌ | `saleor/graphql/giftcard/tests/deprecated/test_gift_card_query.py` | 0 | 2 | 0 | 169s |
| ❌ | `saleor/graphql/page/tests/benchmark/test_page_type.py` | 0 | 2 | 1 | 7s |
| ❌ | `saleor/graphql/page/tests/deprecated/test_page_create.py` | 0 | 2 | 0 | 57s |
| ❌ | `saleor/graphql/page/tests/deprecated/test_page_update.py` | 0 | 2 | 0 | 57s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_attribute_unassign.py` | 2 | 2 | 0 | 109s |
| ❌ | `saleor/graphql/page/tests/mutations/test_page_bulk_publish.py` | 0 | 2 | 0 | 65s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_page_type.py` | 0 | 2 | 0 | 131s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_slug.py` | 0 | 2 | 0 | 90s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_unassigned_attribute.py` | 0 | 2 | 0 | 91s |
| ❌ | `saleor/graphql/giftcard/tests/deprecated/test_gift_card_mutations.py` | 0 | 1 | 0 | 115s |
| ❌ | `saleor/graphql/giftcard/tests/mutations/test_gift_card_resend.py` | 0 | 1 | 5 | 71s |
| ❌ | `saleor/graphql/invoice/tests/test_invoice_request_delete.py` | 0 | 1 | 4 | 35s |
| ❌ | `saleor/graphql/invoice/tests/test_send_invoice_notification.py` | 0 | 1 | 5 | 27s |
| ❌ | `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_ids.py` | 0 | 1 | 0 | 37s |
| ✅ | `saleor/graphql/csv/tests/mutations/test_export_gift_cards.py` | 0 | 0 | 8 | 23s |
| ✅ | `saleor/graphql/csv/tests/mutations/test_export_products.py` | 0 | 0 | 27 | 24s |
| ✅ | `saleor/graphql/page/tests/deprecated/test_page_sorting.py` | 0 | 0 | 10 | 5s |