# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 62 (24 green / 38 with failures)
- **Tests**: **116 passed**, **220 failed**, **166 skipped**
- **Wall time**: 1209.1s (20.2m)

## Top Root Causes

- ` 20` × `E    +  where 0 = len([])`
- ` 20` × `Unknown field "_entities" on type `
- ` 19` × `Unknown field "field" on type `
- ` 19` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- ` 17` × `E   KeyError: 'extensions'`
- ` 12` × `Unknown field "app" on type `
- ` 10` × `E   RuntimeError: Needs to be run inside an atomic transaction`
- `  8` × `timeout after 600s`
- `  7` × `E   assert None`
- `  7` × `Unknown field "dataPrivacy" on type `
- `  5` × `E   saleor.app.models.AppProblem.MultipleObjectsReturned: get() returned more than one AppProblem --`
- `  4` × `E   AssertionError: assert None == 'permissions'`
- `  4` × `E     Use -v to get more diff`
- `  3` × `E   AssertionError: assert None == 'id'`
- `  3` × `E    +  where 200 = <RustResponse 200 '{"data":{"appProblemCreate":{"appProblem":{"id":"QXBwUHJvYmxl`
- `  3` × `Unknown field "user" on type `
- `  2` × `E    +      where <django.db.models.manager.Manager object at 0x7223407872c0> = AppInstallation.obje`
- `  2` × `E    +          where <django.db.models.manager.Manager object at 0x7f24cd6e3d40> = AppProblem.objec`
- `  2` × `E   IndexError: list index out of range`
- `  2` × `E   /graphql/ != /manifest`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/app/tests/queries/test_app_problems.py` | 1 | 21 | 0 | 600s |
| ❌ | `saleor/graphql/app/tests/queries/test_app_extension.py` | 5 | 16 | 0 | 581s |
| ❌ | `saleor/graphql/app/tests/queries/test_apps.py` | 0 | 15 | 5 | 419s |
| ❌ | `saleor/graphql/app/tests/queries/test_apps_installations.py` | 0 | 13 | 0 | 358s |
| ❌ | `saleor/graphql/core/tests/test_query_cost_validation.py` | 0 | 12 | 0 | 319s |
| ❌ | `saleor/graphql/core/tests/test_core_reordering.py` | 0 | 10 | 0 | 282s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_app.py` | 0 | 9 | 0 | 295s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_update.py` | 1 | 9 | 1 | 289s |
| ❌ | `saleor/graphql/core/federation/tests/test_schema.py` | 0 | 9 | 0 | 228s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_create_validation.py` | 2 | 8 | 0 | 318s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_activate.py` | 0 | 7 | 1 | 220s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_deactivate.py` | 0 | 7 | 1 | 220s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_fetch_manifest.py` | 0 | 7 | 35 | 223s |
| ❌ | `saleor/graphql/core/federation/tests/test_resolvers.py` | 0 | 7 | 0 | 183s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_delete.py` | 0 | 6 | 1 | 192s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_token_create.py` | 1 | 6 | 0 | 213s |
| ❌ | `saleor/graphql/app/tests/benchmarks/test_app_extensions.py` | 0 | 5 | 0 | 171s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_create_critical.py` | 1 | 5 | 0 | 190s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss.py` | 0 | 5 | 0 | 172s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_self_update.py` | 7 | 5 | 1 | 339s |
| ❌ | `saleor/graphql/app/tests/queries/test_apps_pagination.py` | 1 | 5 | 0 | 172s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_staff_with_ids.py` | 0 | 4 | 0 | 127s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_token_delete.py` | 3 | 4 | 0 | 204s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_create.py` | 3 | 3 | 1 | 212s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_delete_failed_installation.py` | 2 | 3 | 0 | 172s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_install.py` | 0 | 3 | 5 | 118s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_create_aggregation.py` | 3 | 3 | 0 | 190s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_staff_with_keys.py` | 0 | 2 | 0 | 80s |
| ❌ | `saleor/graphql/core/tests/test_federation.py` | 0 | 2 | 0 | 63s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_create.py` | 1 | 1 | 0 | 87s |
| ❌ | `saleor/graphql/app/tests/queries/test_app.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/app/tests/queries/test_app_extensions.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/core/tests/test_core.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/core/tests/test_graphql.py` | 9 | 1 | 2 | 282s |
| ❌ | `saleor/graphql/core/tests/test_scalars.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/core/tests/test_scalars_decimals.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/core/tests/test_validators.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/core/tests/test_view.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/app/tests/benchmarks/test_apps.py` | 0 | 0 | 2 | 14s |
| ✅ | `saleor/graphql/app/tests/mutations/test_app_problem_create_eviction.py` | 0 | 0 | 2 | 13s |
| ✅ | `saleor/graphql/app/tests/mutations/test_app_retry_install.py` | 0 | 0 | 7 | 5s |
| ✅ | `saleor/graphql/app/tests/mutations/test_app_token_verify.py` | 4 | 0 | 0 | 130s |
| ✅ | `saleor/graphql/app/tests/mutations/test_reenable_sync_webhooks.py` | 0 | 0 | 3 | 6s |
| ✅ | `saleor/graphql/app/tests/test_app_by_token_loader_use_cache.py` | 0 | 0 | 9 | 5s |
| ✅ | `saleor/graphql/core/tests/garbage_collection/test_asgiref.py` | 1 | 0 | 0 | 31s |
| ✅ | `saleor/graphql/core/tests/garbage_collection/test_django.py` | 1 | 0 | 0 | 30s |
| ✅ | `saleor/graphql/core/tests/garbage_collection/test_errors.py` | 3 | 0 | 2 | 82s |
| ✅ | `saleor/graphql/core/tests/garbage_collection/test_gzip.py` | 1 | 0 | 0 | 31s |
| ✅ | `saleor/graphql/core/tests/garbage_collection/test_oauth2.py` | 1 | 0 | 0 | 30s |
| ✅ | `saleor/graphql/core/tests/garbage_collection/test_promise.py` | 1 | 0 | 0 | 30s |
| ✅ | `saleor/graphql/core/tests/garbage_collection/test_saleor_context.py` | 2 | 0 | 0 | 59s |
| ✅ | `saleor/graphql/core/tests/test_base_mutation.py` | 6 | 0 | 8 | 171s |
| ✅ | `saleor/graphql/core/tests/test_context.py` | 4 | 0 | 0 | 108s |
| ✅ | `saleor/graphql/core/tests/test_converters.py` | 12 | 0 | 0 | 324s |
| ✅ | `saleor/graphql/core/tests/test_deprecated_field_monitoring.py` | 0 | 0 | 10 | 5s |
| ✅ | `saleor/graphql/core/tests/test_file_upload.py` | 0 | 0 | 9 | 5s |
| ✅ | `saleor/graphql/core/tests/test_file_validation.py` | 10 | 0 | 33 | 281s |
| ✅ | `saleor/graphql/core/tests/test_json_string_scalar.py` | 13 | 0 | 0 | 344s |
| ✅ | `saleor/graphql/core/tests/test_pagination.py` | 0 | 0 | 28 | 5s |
| ✅ | `saleor/graphql/core/types/tests/test_money.py` | 2 | 0 | 0 | 64s |
| ✅ | `saleor/graphql/core/validators/tests/test_alias_count_limit.py` | 8 | 0 | 0 | 194s |
| ✅ | `saleor/graphql/core/validators/tests/test_mutation_count_limit.py` | 7 | 0 | 0 | 176s |