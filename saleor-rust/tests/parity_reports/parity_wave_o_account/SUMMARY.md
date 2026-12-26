# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 59 (3 green / 56 with failures)
- **Tests**: **67 passed**, **281 failed**, **71 skipped**
- **Wall time**: 1443.5s (24.1m)

## Top Root Causes

- ` 55` × `Unknown field "permissions" on type `
- ` 22` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- ` 15` × `E    +  where 0 = len([])`
- ` 13` × `Unknown field "events" on type `
- ` 12` × `Unknown field "_entities" on type `
- ` 11` × `Unknown argument "customerId" on field `
- ` 11` × `timeout after 600s`
- ` 10` × `E   KeyError: 'extensions'`
- ` 10` × `Unknown field "languageCode" on type `
- `  9` × `Unknown field "group" on type `
- `  9` × `E     Use -v to get more diff`
- `  8` × `Unknown field "user" on type `
- `  7` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  5` × `E   AssertionError: {'data': {'accountAddressUpdate': {'address': None, 'user': None, 'errors': [{'c`
- `  5` × `E   AssertionError: assert None == 'attributeIds'`
- `  5` × `Unknown field "checkout" on type `
- `  5` × `Unknown field "checkoutTokens" on type `
- `  3` × `Unknown field "countryCode" on type `
- `  3` × `E   AssertionError: assert None == 'streetAddress1'`
- `  3` × `Unknown field "assignedAttribute" on type `

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/account/tests/queries/test_me.py` | 0 | 19 | 9 | 600s |
| ❌ | `saleor/graphql/account/tests/mutations/account/test_account_update.py` | 0 | 15 | 7 | 505s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_customer_create.py` | 0 | 15 | 4 | 504s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_staff_update.py` | 0 | 15 | 2 | 496s |
| ❌ | `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_create.py` | 0 | 13 | 1 | 436s |
| ❌ | `saleor/graphql/account/tests/queries/test_address.py` | 1 | 13 | 0 | 446s |
| ❌ | `saleor/graphql/account/tests/queries/test_account_events.py` | 0 | 12 | 0 | 374s |
| ❌ | `saleor/graphql/account/tests/mutations/account/test_account_address_create.py` | 3 | 11 | 1 | 479s |
| ❌ | `saleor/graphql/account/tests/queries/test_user_assigned_attributes.py` | 0 | 11 | 0 | 339s |
| ❌ | `saleor/graphql/account/tests/queries/test_staff_users_filtering.py` | 12 | 9 | 0 | 530s |
| ❌ | `saleor/graphql/account/tests/bulk_mutations/test_staff_bulk_delete.py` | 0 | 8 | 1 | 279s |
| ❌ | `saleor/graphql/account/tests/mutations/account/test_account_address_update.py` | 0 | 8 | 1 | 278s |
| ❌ | `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_delete.py` | 0 | 8 | 1 | 284s |
| ❌ | `saleor/graphql/account/tests/queries/test_customer_types.py` | 3 | 8 | 0 | 355s |
| ❌ | `saleor/graphql/account/tests/test_i18n.py` | 0 | 8 | 5 | 268s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_customer_delete.py` | 0 | 7 | 3 | 241s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_staff_delete.py` | 3 | 7 | 2 | 344s |
| ❌ | `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_assign_attributes.py` | 4 | 6 | 1 | 356s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_staff_create.py` | 0 | 6 | 5 | 200s |
| ❌ | `saleor/graphql/account/tests/queries/test_customer_type_attributes.py` | 2 | 6 | 0 | 258s |
| ❌ | `saleor/graphql/account/tests/benchmark/test_permission_group.py` | 0 | 5 | 1 | 22s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_address_create.py` | 1 | 5 | 1 | 226s |
| ❌ | `saleor/graphql/account/tests/queries/test_permission_group.py` | 0 | 5 | 0 | 158s |
| ❌ | `saleor/graphql/account/tests/benchmark/test_account.py` | 0 | 4 | 3 | 22s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_address_update.py` | 0 | 4 | 2 | 156s |
| ❌ | `saleor/graphql/account/tests/queries/test_address_validation_rules.py` | 0 | 4 | 0 | 123s |
| ❌ | `saleor/graphql/account/tests/queries/test_user_customer_type.py` | 0 | 4 | 0 | 140s |
| ❌ | `saleor/graphql/account/tests/bulk_mutations/test_user_bulk_set_active.py` | 1 | 3 | 0 | 155s |
| ❌ | `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_create.py` | 3 | 3 | 2 | 224s |
| ❌ | `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_delete.py` | 1 | 3 | 1 | 155s |
| ❌ | `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_reorder_attributes.py` | 1 | 3 | 1 | 149s |
| ❌ | `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_update.py` | 6 | 3 | 1 | 320s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_address_delete.py` | 0 | 3 | 1 | 100s |
| ❌ | `saleor/graphql/account/tests/benchmark/test_customer_type.py` | 0 | 2 | 0 | 23s |
| ❌ | `saleor/graphql/account/tests/mutations/account/test_account_address_delete.py` | 0 | 2 | 1 | 86s |
| ❌ | `saleor/graphql/account/tests/mutations/account/test_account_set_default_address.py` | 1 | 2 | 0 | 124s |
| ❌ | `saleor/graphql/account/tests/mutations/authentication/test_tokens_deactivate_all.py` | 0 | 2 | 1 | 86s |
| ❌ | `saleor/graphql/account/tests/benchmark/test_customer_bulk_update.py` | 0 | 1 | 0 | 23s |
| ❌ | `saleor/graphql/account/tests/bulk_mutations/test_customer_bulk_delete.py` | 0 | 1 | 3 | 43s |
| ❌ | `saleor/graphql/account/tests/bulk_mutations/test_customer_bulk_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_unassign_attributes.py` | 5 | 1 | 1 | 210s |
| ❌ | `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_address_set_default.py` | 0 | 1 | 0 | 41s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_customer_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_user_avatar_delete.py` | 1 | 1 | 0 | 61s |
| ❌ | `saleor/graphql/account/tests/mutations/staff/test_user_avatar_update.py` | 0 | 1 | 3 | 37s |
| ❌ | `saleor/graphql/account/tests/queries/test_customers.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/queries/test_customers_filtering.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/queries/test_customers_sorting.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/queries/test_customers_where_attributes.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/queries/test_customers_where_filtering.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/queries/test_permission_groups_filtering.py` | 4 | 1 | 0 | 171s |
| ❌ | `saleor/graphql/account/tests/queries/test_staff_users_sorting.py` | 7 | 1 | 0 | 281s |
| ❌ | `saleor/graphql/account/tests/queries/test_user.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/account/tests/queries/test_users.py` | 3 | 1 | 0 | 140s |
| ❌ | `saleor/graphql/account/tests/test_account_utils.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/account/tests/mutations/account/test_send_confirmation_email.py` | 0 | 0 | 6 | 18s |
| ✅ | `saleor/graphql/account/tests/queries/test_permission_groups.py` | 3 | 0 | 0 | 105s |
| ✅ | `saleor/graphql/account/tests/queries/test_permission_groups_sorting.py` | 2 | 0 | 0 | 72s |