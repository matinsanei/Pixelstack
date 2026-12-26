# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 52 (14 green / 38 with failures)
- **Tests**: **77 passed**, **228 failed**, **224 skipped**
- **Wall time**: 990.8s (16.5m)

## Top Root Causes

- ` 31` × `E    +  where 0 = len([])`
- ` 30` × `E   IndexError: list index out of range`
- ` 24` × `Unknown field "promotion" on type `
- ` 12` × `Unknown field "updatedAt" on type `
- ` 10` × `Unknown field "discountValue" on type `
- ` 10` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  7` × `E   assert []`
- `  6` × `Unknown argument "externalReference" on field `
- `  6` × `E   AssertionError: assert not [{'channels': [], 'code': None, 'field': None, 'message': 'app error:`
- `  5` × `E   AssertionError: assert None == 'id'`
- `  5` × `E   AssertionError: Expected PermissionDenied extensions, got: {'data': None, 'errors': [{'message':`
- `  4` × `E   AssertionError: {'data': {'voucher': None}}`
- `  4` × `E     Use -v to get more diff`
- `  3` × `E   AssertionError: {'data': {'vouchers': {'edges': [{'node': {'type': 'ENTIRE_ORDER', 'name': None,`
- `  3` × `E     ?        ^^`
- `  3` × `E     ?        ^`
- `  2` × `Unknown field "vat" on type `
- `  2` × `E   AssertionError: assert None == 'endDate'`
- `  2` × `E   KeyError: 'extensions'`
- `  2` × `E   AssertionError: {'data': {'vouchers': {'edges': [{'node': {'name': None}}, {'node': {'name': Non`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/discount/tests/queries/test_sales_sorting.py` | 1 | 21 | 0 | 528s |
| ❌ | `saleor/graphql/discount/tests/queries/test_sales_filtering.py` | 2 | 17 | 0 | 497s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_create.py` | 0 | 16 | 7 | 448s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_sale_channel_listing_update.py` | 0 | 15 | 0 | 455s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_channel_listing_update.py` | 3 | 15 | 1 | 505s |
| ❌ | `saleor/graphql/discount/tests/queries/test_vouchers_filtering.py` | 0 | 14 | 6 | 371s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_create.py` | 4 | 13 | 24 | 506s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_create.py` | 0 | 13 | 20 | 408s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_update.py` | 3 | 11 | 13 | 403s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_update.py` | 0 | 10 | 16 | 321s |
| ❌ | `saleor/graphql/discount/tests/queries/test_voucher.py` | 0 | 10 | 0 | 284s |
| ❌ | `saleor/graphql/discount/tests/queries/test_sale.py` | 0 | 7 | 0 | 241s |
| ❌ | `saleor/graphql/discount/tests/queries/test_vouchers_pagination.py` | 1 | 7 | 8 | 212s |
| ❌ | `saleor/graphql/discount/tests/queries/test_sales_pagination.py` | 0 | 6 | 6 | 200s |
| ❌ | `saleor/graphql/discount/tests/deprecated/test_voucher.py` | 0 | 5 | 0 | 159s |
| ❌ | `saleor/graphql/discount/tests/queries/test_sales.py` | 0 | 5 | 0 | 168s |
| ❌ | `saleor/graphql/discount/tests/queries/test_vouchers.py` | 0 | 5 | 0 | 169s |
| ❌ | `saleor/graphql/discount/tests/deprecated/test_discount.py` | 0 | 4 | 0 | 129s |
| ❌ | `saleor/graphql/discount/tests/deprecated/test_voucher_create.py` | 1 | 4 | 1 | 157s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_sale_catalogues_add.py` | 0 | 3 | 5 | 100s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotion.py` | 1 | 3 | 12 | 118s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotions.py` | 0 | 3 | 1 | 98s |
| ❌ | `saleor/graphql/discount/tests/benchmark/test_sales.py` | 0 | 2 | 0 | 16s |
| ❌ | `saleor/graphql/discount/tests/benchmark/test_vouchers.py` | 0 | 2 | 0 | 16s |
| ❌ | `saleor/graphql/discount/tests/deprecated/test_voucher_update.py` | 0 | 2 | 1 | 82s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_sale_catalogues_remove.py` | 0 | 2 | 4 | 69s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotions_sorting.py` | 0 | 2 | 6 | 63s |
| ❌ | `saleor/graphql/discount/tests/benchmark/test_promotion_create.py` | 0 | 1 | 1 | 17s |
| ❌ | `saleor/graphql/discount/tests/benchmark/test_promotions.py` | 0 | 1 | 0 | 16s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_delete.py` | 0 | 1 | 4 | 37s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_sale_create.py` | 0 | 1 | 5 | 44s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_sale_delete.py` | 0 | 1 | 2 | 43s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_sale_update.py` | 0 | 1 | 15 | 42s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_catalogues_add.py` | 3 | 1 | 1 | 114s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_code_bulk_delete.py` | 2 | 1 | 1 | 82s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_delete.py` | 1 | 1 | 12 | 52s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotions_filtering.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/discount/tests/queries/test_vouchers_sorting.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/discount/tests/benchmark/test_promotion_delete.py` | 0 | 0 | 2 | 14s |
| ✅ | `saleor/graphql/discount/tests/benchmark/test_promotion_rule_create.py` | 0 | 0 | 2 | 14s |
| ✅ | `saleor/graphql/discount/tests/benchmark/test_promotion_rule_delete.py` | 0 | 0 | 1 | 14s |
| ✅ | `saleor/graphql/discount/tests/benchmark/test_promotion_rule_update.py` | 0 | 0 | 1 | 12s |
| ✅ | `saleor/graphql/discount/tests/benchmark/test_promotion_update.py` | 0 | 0 | 1 | 14s |
| ✅ | `saleor/graphql/discount/tests/benchmark/test_voucher_code_bulk_delete.py` | 0 | 0 | 1 | 14s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_promotion_bulk_delete.py` | 3 | 0 | 1 | 103s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_promotion_delete.py` | 0 | 0 | 15 | 13s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_promotion_update.py` | 0 | 0 | 23 | 10s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_sale_bulk_delete.py` | 0 | 0 | 4 | 13s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_voucher_bulk_delete.py` | 1 | 0 | 1 | 42s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_voucher_catalogues_remove.py` | 1 | 0 | 0 | 37s |
| ✅ | `saleor/graphql/discount/tests/test_utils.py` | 22 | 0 | 0 | 464s |
| ✅ | `saleor/graphql/discount/tests/test_validators.py` | 28 | 0 | 0 | 559s |