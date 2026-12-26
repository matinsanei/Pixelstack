# Parallel Parity Run Summary

- **Workers**: 16
- **Files run**: 55 (10 green / 45 with failures)
- **Tests**: **97 passed**, **154 failed**, **185 skipped**
- **Wall time**: 1316.5s (21.9m)

## Top Root Causes

- ` 14` × `E   AssertionError: [{'message': 'Field "events" must not have a selection since type "JSON" has no `
- ` 13` × `E   TypeError: 'NoneType' object is not subscriptable`
- ` 13` × `timeout after 600s`
- ` 11` × `E   AssertionError: Expected PermissionDenied extensions, got: {'data': None, 'errors': [{'message':`
- ` 11` × `Unknown field "quantity" on type `
- `  9` × `Unknown field "pluginsErrors" on type `
- `  8` × `Unknown field "payload" on type `
- `  8` × `E    +  where 0 = len([])`
- `  6` × `E   Failed: DID NOT RAISE <class 'saleor.attribute.models.base.AttributeValue.DoesNotExist'>`
- `  4` × `E   KeyError: 'extensions'`
- `  4` × `E   IndexError: list index out of range`
- `  4` × `E   assert []`
- `  4` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  3` × `E    +  where 200 = <RustResponse 200 '{"data":null,"errors":[{"message":"Invalid value for argument`
- `  3` × `E   assert 50.0 == 40.65`
- `  3` × `E     Use -v to get more diff`
- `  3` × `E   assert None`
- `  2` × `E   AssertionError: assert None == 'id'`
- `  2` × `Unknown field "taskId" on type `
- `  2` × `E     + variant not found`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_bulk_update.py` | 0 | 15 | 7 | 410s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_create.py` | 0 | 13 | 20 | 500s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_rule_update.py` | 0 | 10 | 16 | 421s |
| ❌ | `saleor/graphql/plugins/tests/test_mutation_plugin_update.py` | 0 | 10 | 2 | 471s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_voucher_update.py` | 6 | 8 | 13 | 517s |
| ❌ | `saleor/graphql/webhook/tests/mutations/test_webhook_trigger.py` | 0 | 7 | 5 | 413s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_delete.py` | 0 | 6 | 1 | 192s |
| ❌ | `saleor/graphql/discount/tests/queries/test_sale.py` | 1 | 6 | 0 | 326s |
| ❌ | `saleor/graphql/discount/tests/queries/test_sales.py` | 0 | 5 | 0 | 241s |
| ❌ | `saleor/graphql/product/tests/mutations/test_category_delete.py` | 2 | 5 | 14 | 270s |
| ❌ | `saleor/graphql/product/tests/test_product_pricing.py` | 0 | 5 | 0 | 157s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss.py` | 1 | 4 | 0 | 140s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_staff_with_ids.py` | 0 | 4 | 0 | 123s |
| ❌ | `saleor/graphql/product/tests/test_product_discounted_price.py` | 3 | 4 | 2 | 218s |
| ❌ | `saleor/graphql/webhook/tests/queries/test_event_delivery_sort.py` | 0 | 4 | 0 | 279s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotion.py` | 1 | 3 | 12 | 193s |
| ❌ | `saleor/graphql/discount/tests/queries/test_promotions.py` | 0 | 3 | 1 | 142s |
| ❌ | `saleor/graphql/notifications/tests/test_external_notification_query.py` | 0 | 3 | 2 | 166s |
| ❌ | `saleor/graphql/product/tests/mutations/test_collection_delete.py` | 1 | 3 | 14 | 181s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_stocks_update.py` | 6 | 3 | 10 | 278s |
| ❌ | `saleor/graphql/webhook/tests/mutations/test_delivery_retry.py` | 1 | 3 | 1 | 277s |
| ❌ | `saleor/graphql/webhook/tests/queries/test_event_delivery_query.py` | 0 | 3 | 0 | 232s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_staff_with_keys.py` | 0 | 2 | 0 | 80s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_type_create.py` | 9 | 2 | 3 | 325s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_delete.py` | 1 | 2 | 10 | 103s |
| ❌ | `saleor/graphql/webhook/tests/queries/test_event_delivery_filter.py` | 0 | 2 | 0 | 189s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_activate.py` | 6 | 1 | 1 | 221s |
| ❌ | `saleor/graphql/app/tests/mutations/test_app_deactivate.py` | 6 | 1 | 1 | 209s |
| ❌ | `saleor/graphql/discount/tests/mutations/test_promotion_create.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/plugins/tests/queries/test_plugin.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/plugins/tests/queries/test_plugins.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/product/tests/mutations/test_product_variant_preorder_deactivate.py` | 4 | 1 | 2 | 165s |
| ❌ | `saleor/graphql/tests/test_metrics.py` | 9 | 1 | 3 | 472s |
| ❌ | `saleor/graphql/tests/test_middleware.py` | 0 | 1 | 0 | 69s |
| ❌ | `saleor/graphql/tests/test_tracing.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/tests/test_utils.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/benchmark/test_webhook_events.py` | 0 | 1 | 0 | 34s |
| ❌ | `saleor/graphql/webhook/tests/deprecated/test_webhook.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/mutations/test_webhook_create.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/mutations/test_webhook_delete.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/mutations/test_webhook_dry_run.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/mutations/test_webhook_update.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/queries/test_webhook.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/test_subscription_payload.py` | 0 | 1 | 0 | 600s |
| ❌ | `saleor/graphql/webhook/tests/test_subscription_query.py` | 0 | 1 | 0 | 600s |
| ✅ | `saleor/graphql/discount/tests/mutations/test_voucher_delete.py` | 2 | 0 | 12 | 158s |
| ✅ | `saleor/graphql/notifications/tests/test_external_notification_dispatch.py` | 0 | 0 | 1 | 21s |
| ✅ | `saleor/graphql/product/tests/mutations/test_collection_add_products.py` | 3 | 0 | 1 | 119s |
| ✅ | `saleor/graphql/tests/test_context.py` | 3 | 0 | 1 | 164s |
| ✅ | `saleor/graphql/tests/test_decorators.py` | 11 | 0 | 0 | 518s |
| ✅ | `saleor/graphql/tests/test_error.py` | 6 | 0 | 0 | 294s |
| ✅ | `saleor/graphql/tests/test_storefront_traffic.py` | 10 | 0 | 0 | 462s |
| ✅ | `saleor/graphql/webhook/tests/pregenerated_subscription/test_utils.py` | 5 | 0 | 0 | 320s |
| ✅ | `saleor/graphql/webhook/tests/queries/test_sample_payload.py` | 0 | 0 | 30 | 31s |
| ✅ | `saleor/graphql/webhook/tests/test_pagination.py` | 0 | 0 | 0 | 31s |