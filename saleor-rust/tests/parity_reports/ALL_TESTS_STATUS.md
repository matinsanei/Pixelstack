# Saleor Upstream Test Parity Status (Full Ledger)

- **Generated**: `2026-12-27 21:59 UTC`
- **Source commit**: `6b17db8` (branch `client/embroidery-demo`)
- **Pinned upstream**: Saleor `3.23` (`/home/matin/Desktop/dev/saleor-upstream-3.23-latest`)
- **Honesty rule**: Skips are **never** counted as passes. All-skip files (`0p/0f/Ns`) are **never** counted as green. Timeout placeholders never overwrite an earlier real XML.

## 1. Executive Summary

| Metric | Value | Percentage |
|---|---:|---:|
| Total upstream `test_*.py` files discovered | **1252** | 100.0% |
| In-scope files (`graphql/**` excl. payment/auth + `tests/e2e/**`) | **871** | 69.6% |
| Out-of-scope files (payment, auth, Django internals) | **381** | 30.4% |
| In-scope files **tested** (have XML report) | **771** | 88.5% of in-scope |
| In-scope files **not run yet** | **100** | 11.5% of in-scope |
| **GREEN** files (`fail=0` and `pass>0`) | **273** | 31.3% of in-scope (35.4% of tested) |
| **FAIL** files (`fail>0`) | **454** | 52.1% of in-scope |
| **ALL_SKIP** files (`0p/0f/Ns`, NOT green) | **44** | 5.1% of in-scope |
| Total test cases collected in latest XMLs (in-scope) | **7179** | 100.0% |
| **Passed** test cases (in-scope) | **2775** | **50.8%** excl. skips (38.7% of collected) |
| **Failed** test cases (in-scope) | **2686** | 49.2% excl. skips (37.4% of collected) |
| **Skipped** test cases (in-scope) | **1718** | 23.9% of collected |

> **Note**: Including `4` tested files outside the strict `graphql/**`+`tests/e2e/**` filter (e.g. `saleor/thumbnail/tests/test_views.py` `34p/0f` GREEN), the overall deduplicated XML scoreboard across all **777** unique XMLs is **274 GREEN / 2,809 passed / 2,707 failed / 1,736 skipped (50.92% excl. skips)**.

## 2. Breakdown by Module

| Module | In-Scope | Tested | Green | Fail | All-Skip | Not Run | OOS | Pass | Fail (cases) | Skip | Pass % (excl. skip) | Skip % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `account` | 0 | 0 | **0** | 0 | 0 | 0 | 7 | 0 | 0 | 0 | — | — |
| `app` | 0 | 0 | **0** | 0 | 0 | 0 | 9 | 0 | 0 | 0 | — | — |
| `asgi` | 0 | 0 | **0** | 0 | 0 | 0 | 6 | 0 | 0 | 0 | — | — |
| `attribute` | 0 | 0 | **0** | 0 | 0 | 0 | 2 | 0 | 0 | 0 | — | — |
| `channel` | 0 | 0 | **0** | 0 | 0 | 0 | 1 | 0 | 0 | 0 | — | — |
| `checkout` | 0 | 0 | **0** | 0 | 0 | 0 | 26 | 0 | 0 | 0 | — | — |
| `core` | 0 | 0 | **0** | 0 | 0 | 0 | 47 | 0 | 0 | 0 | — | — |
| `csv` | 0 | 0 | **0** | 0 | 0 | 0 | 6 | 0 | 0 | 0 | — | — |
| `discount` | 0 | 0 | **0** | 0 | 0 | 0 | 16 | 0 | 0 | 0 | — | — |
| `giftcard` | 0 | 0 | **0** | 0 | 0 | 0 | 7 | 0 | 0 | 0 | — | — |
| `graphql/account` | 56 | 46 | **23** | 23 | 0 | 10 | 20 | 193 | 124 | 55 | 60.9% | 14.8% |
| `graphql/app` | 33 | 31 | **16** | 10 | 5 | 2 | 0 | 163 | 44 | 74 | 78.7% | 26.3% |
| `graphql/attribute` | 22 | 10 | **0** | 10 | 0 | 12 | 0 | 45 | 71 | 7 | 38.8% | 5.7% |
| `graphql/channel` | 11 | 11 | **4** | 7 | 0 | 0 | 0 | 76 | 95 | 27 | 44.4% | 13.6% |
| `graphql/checkout` | 58 | 57 | **38** | 16 | 3 | 1 | 0 | 614 | 169 | 325 | 78.4% | 29.3% |
| `graphql/core` | 29 | 24 | **16** | 5 | 3 | 5 | 0 | 82 | 40 | 92 | 67.2% | 43.0% |
| `graphql/csv` | 5 | 5 | **2** | 1 | 2 | 0 | 0 | 24 | 3 | 39 | 88.9% | 59.1% |
| `graphql/discount` | 52 | 50 | **10** | 31 | 9 | 2 | 0 | 108 | 195 | 224 | 35.6% | 42.5% |
| `graphql/giftcard` | 27 | 27 | **8** | 19 | 0 | 0 | 0 | 67 | 144 | 19 | 31.8% | 8.3% |
| `graphql/invoice` | 6 | 6 | **6** | 0 | 0 | 0 | 0 | 26 | 0 | 14 | 100.0% | 35.0% |
| `graphql/menu` | 17 | 17 | **8** | 9 | 0 | 0 | 0 | 38 | 30 | 15 | 55.9% | 18.1% |
| `graphql/meta` | 38 | 36 | **24** | 12 | 0 | 2 | 0 | 315 | 58 | 43 | 84.5% | 10.3% |
| `graphql/notifications` | 2 | 2 | **0** | 1 | 1 | 0 | 0 | 0 | 3 | 3 | 0.0% | 50.0% |
| `graphql/order` | 85 | 76 | **26** | 39 | 11 | 9 | 0 | 274 | 524 | 308 | 34.3% | 27.8% |
| `graphql/page` | 39 | 39 | **7** | 31 | 1 | 0 | 0 | 82 | 306 | 38 | 21.1% | 8.9% |
| `graphql/payment` | 0 | 0 | **0** | 0 | 0 | 0 | 32 | 0 | 0 | 0 | — | — |
| `graphql/plugins` | 3 | 1 | **0** | 1 | 0 | 2 | 0 | 0 | 10 | 2 | 0.0% | 16.7% |
| `graphql/product` | 113 | 82 | **29** | 50 | 2 | 32 | 0 | 302 | 440 | 308 | 40.7% | 29.3% |
| `graphql/shipping` | 16 | 16 | **5** | 11 | 0 | 0 | 0 | 49 | 48 | 25 | 50.5% | 20.5% |
| `graphql/shop` | 18 | 18 | **11** | 7 | 0 | 0 | 0 | 72 | 93 | 6 | 43.6% | 3.5% |
| `graphql/tax` | 13 | 13 | **9** | 4 | 0 | 0 | 0 | 62 | 19 | 2 | 76.5% | 2.4% |
| `graphql/tests` | 8 | 6 | **4** | 2 | 0 | 2 | 0 | 39 | 2 | 4 | 95.1% | 8.9% |
| `graphql/translations` | 16 | 15 | **14** | 1 | 0 | 1 | 0 | 73 | 4 | 31 | 94.8% | 28.7% |
| `graphql/warehouse` | 15 | 15 | **7** | 7 | 1 | 0 | 0 | 58 | 43 | 13 | 57.4% | 11.4% |
| `graphql/webhook` | 17 | 9 | **2** | 5 | 1 | 9 | 0 | 9 | 17 | 36 | 34.6% | 58.1% |
| `invoice` | 0 | 0 | **0** | 0 | 0 | 0 | 1 | 0 | 0 | 0 | — | — |
| `order` | 0 | 0 | **0** | 0 | 0 | 0 | 29 | 0 | 0 | 0 | — | — |
| `page` | 0 | 0 | **0** | 0 | 0 | 0 | 3 | 0 | 0 | 0 | — | — |
| `payment` | 0 | 0 | **0** | 0 | 0 | 0 | 20 | 0 | 0 | 0 | — | — |
| `permission` | 0 | 0 | **0** | 0 | 0 | 0 | 2 | 0 | 0 | 0 | — | — |
| `plugins` | 0 | 0 | **0** | 0 | 0 | 0 | 52 | 0 | 0 | 0 | — | — |
| `product` | 0 | 0 | **0** | 0 | 0 | 0 | 15 | 0 | 0 | 0 | — | — |
| `shipping` | 0 | 0 | **0** | 0 | 0 | 0 | 4 | 0 | 0 | 0 | — | — |
| `site` | 0 | 0 | **0** | 0 | 0 | 0 | 1 | 0 | 0 | 0 | — | — |
| `tax` | 0 | 0 | **0** | 0 | 0 | 0 | 6 | 0 | 0 | 0 | — | — |
| `tests/e2e` | 172 | 161 | **4** | 152 | 5 | 11 | 0 | 4 | 204 | 8 | 1.9% | 3.7% |
| `tests/test_cache_key_warning.py` | 0 | 0 | **0** | 0 | 0 | 0 | 1 | 0 | 0 | 0 | — | — |
| `tests/test_db_connections.py` | 0 | 0 | **0** | 0 | 0 | 0 | 1 | 0 | 0 | 0 | — | — |
| `tests/test_image_pixel_limit.py` | 0 | 0 | **0** | 0 | 0 | 0 | 1 | 0 | 0 | 0 | — | — |
| `thumbnail` | 0 | 0 | **0** | 0 | 0 | 0 | 3 | 0 | 0 | 0 | — | — |
| `warehouse` | 0 | 0 | **0** | 0 | 0 | 0 | 14 | 0 | 0 | 0 | — | — |
| `webhook` | 0 | 0 | **0** | 0 | 0 | 0 | 49 | 0 | 0 | 0 | — | — |

## 3. In-Scope — GREEN Files (273 files)

| File | Status | Pass | Fail | Skip | Total | Pass % (excl. skip) | Skip % | Wave | Date |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| `saleor/graphql/account/tests/bulk_mutations/test_user_bulk_set_active.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/account/test_account_address_delete.py` | **GREEN** | 2 | 0 | 1 | 3 | 100.0% | 33.3% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/account/test_account_address_update.py` | **GREEN** | 8 | 0 | 1 | 9 | 100.0% | 11.1% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/account/test_account_set_default_address.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_assign_attributes.py` | **GREEN** | 10 | 0 | 1 | 11 | 100.0% | 9.1% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_create.py` | **GREEN** | 6 | 0 | 2 | 8 | 100.0% | 25.0% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_delete.py` | **GREEN** | 4 | 0 | 1 | 5 | 100.0% | 20.0% | `parity_wave_z_green11` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_reorder_attributes.py` | **GREEN** | 4 | 0 | 1 | 5 | 100.0% | 20.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_unassign_attributes.py` | **GREEN** | 6 | 0 | 1 | 7 | 100.0% | 14.3% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/account/tests/mutations/customer_type/test_customer_type_update.py` | **GREEN** | 9 | 0 | 1 | 10 | 100.0% | 10.0% | `parity_wave_z_green11` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/staff/test_address_create.py` | **GREEN** | 6 | 0 | 1 | 7 | 100.0% | 14.3% | `parity_wave_freebuff_verify` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/staff/test_address_set_default.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/staff/test_user_avatar_delete.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/staff/test_user_avatar_update.py` | **GREEN** | 1 | 0 | 3 | 4 | 100.0% | 75.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/queries/test_account_events.py` | **GREEN** | 12 | 0 | 0 | 12 | 100.0% | 0.0% | `parity_wave_z_green6` | 2026-12-27 |
| `saleor/graphql/account/tests/queries/test_customer_type_attributes.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/queries/test_permission_groups.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/queries/test_permission_groups_filtering.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/account/tests/queries/test_permission_groups_sorting.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/queries/test_staff_users_filtering.py` | **GREEN** | 21 | 0 | 0 | 21 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/queries/test_staff_users_sorting.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/account/tests/queries/test_user_customer_type.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/account/tests/queries/test_users.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/app/tests/benchmarks/test_app_extensions.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_activate.py` | **GREEN** | 7 | 0 | 1 | 8 | 100.0% | 12.5% | `parity_wave_r_reverify` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_create.py` | **GREEN** | 6 | 0 | 1 | 7 | 100.0% | 14.3% | `parity_wave_z_green11` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_deactivate.py` | **GREEN** | 7 | 0 | 1 | 8 | 100.0% | 12.5% | `parity_wave_r_reverify` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_delete.py` | **GREEN** | 6 | 0 | 1 | 7 | 100.0% | 14.3% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_delete_failed_installation.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_problem_create.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_problem_create_aggregation.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_problem_create_critical.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_self_update.py` | **GREEN** | 12 | 0 | 1 | 13 | 100.0% | 7.7% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_token_create.py` | **GREEN** | 7 | 0 | 0 | 7 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_token_delete.py` | **GREEN** | 7 | 0 | 0 | 7 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_token_verify.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_update.py` | **GREEN** | 10 | 0 | 1 | 11 | 100.0% | 9.1% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/app/tests/queries/test_app_problems.py` | **GREEN** | 22 | 0 | 0 | 22 | 100.0% | 0.0% | `parity_wave_batchA` | 2026-12-27 |
| `saleor/graphql/app/tests/queries/test_apps_pagination.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/channel/tests/dataloaders/test_by_transaction.py` | **GREEN** | 10 | 0 | 0 | 10 | 100.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/channel/tests/mutations/test_base_channel_listing.py` | **GREEN** | 9 | 0 | 0 | 9 | 100.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/channel/tests/mutations/test_channel_activate.py` | **GREEN** | 2 | 0 | 1 | 3 | 100.0% | 33.3% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/channel/tests/mutations/test_channel_deactivate.py` | **GREEN** | 2 | 0 | 1 | 3 | 100.0% | 33.3% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_billing_address_update.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_complete.py` | **GREEN** | 4 | 0 | 2 | 6 | 100.0% | 33.3% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_customer_attach.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_email_update.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_language_code_update.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_line_delete.py` | **GREEN** | 2 | 0 | 3 | 5 | 100.0% | 60.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_lines_update.py` | **GREEN** | 2 | 0 | 2 | 4 | 100.0% | 50.0% | `parity_wave_z_targeted` | 2026-12-27 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_promo_codes.py` | **GREEN** | 7 | 0 | 0 | 7 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_shipping_address_update.py` | **GREEN** | 2 | 0 | 2 | 4 | 100.0% | 50.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_shipping_method_update.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_customer_detach_mutation.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_add_promo_code.py` | **GREEN** | 43 | 0 | 5 | 48 | 100.0% | 10.4% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_add_promo_code_rejection_details.py` | **GREEN** | 16 | 0 | 0 | 16 | 100.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_billing_address_update.py` | **GREEN** | 30 | 0 | 3 | 33 | 100.0% | 9.1% | `parity_wave_y_big10` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_complete.py` | **GREEN** | 5 | 0 | 10 | 15 | 100.0% | 66.7% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_complete_gift_card_promo_code_details.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_complete_price_override.py` | **GREEN** | 21 | 0 | 0 | 21 | 100.0% | 0.0% | `parity_wave_z_next` | 2026-12-27 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_customer_attach.py` | **GREEN** | 10 | 0 | 2 | 12 | 100.0% | 16.7% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_customer_detach.py` | **GREEN** | 6 | 0 | 2 | 8 | 100.0% | 25.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_customer_note_update.py` | **GREEN** | 4 | 0 | 2 | 6 | 100.0% | 33.3% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_delete.py` | **GREEN** | 9 | 0 | 0 | 9 | 100.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_delivery_method_update.py` | **GREEN** | 16 | 0 | 33 | 49 | 100.0% | 67.3% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_email_update.py` | **GREEN** | 6 | 0 | 2 | 8 | 100.0% | 25.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_language_code_update.py` | **GREEN** | 4 | 0 | 2 | 6 | 100.0% | 33.3% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_line_delete.py` | **GREEN** | 3 | 0 | 7 | 10 | 100.0% | 70.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_lines_delete.py` | **GREEN** | 5 | 0 | 6 | 11 | 100.0% | 54.5% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_promo_code_reason_disclosure.py` | **GREEN** | 21 | 0 | 0 | 21 | 100.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_shipping_address_update.py` | **GREEN** | 35 | 0 | 10 | 45 | 100.0% | 22.2% | `parity_wave_z1_reverify` | 2026-12-27 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_shipping_method_update.py` | **GREEN** | 6 | 0 | 16 | 22 | 100.0% | 72.7% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_price_override_reason.py` | **GREEN** | 19 | 0 | 0 | 19 | 100.0% | 0.0% | `parity_wave_y_big10` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_utils.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/test_checkout_discount_expiration.py` | **GREEN** | 4 | 0 | 5 | 9 | 100.0% | 55.6% | `parity_wave_freebuff_fix` | 2026-12-27 |
| `saleor/graphql/checkout/tests/test_checkout_line_problems.py` | **GREEN** | 10 | 0 | 8 | 18 | 100.0% | 44.4% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/checkout/tests/test_checkout_no_shipping_needed.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/checkout/tests/test_checkout_problems.py` | **GREEN** | 15 | 0 | 5 | 20 | 100.0% | 25.0% | `parity_wave_y_big10` | 2026-12-26 |
| `saleor/graphql/checkout/tests/test_checkout_promo_codes.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/test_utils.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/core/tests/garbage_collection/test_asgiref.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/garbage_collection/test_django.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/garbage_collection/test_errors.py` | **GREEN** | 3 | 0 | 2 | 5 | 100.0% | 40.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/garbage_collection/test_gzip.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/garbage_collection/test_oauth2.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/garbage_collection/test_promise.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/garbage_collection/test_saleor_context.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/test_base_mutation.py` | **GREEN** | 6 | 0 | 8 | 14 | 100.0% | 57.1% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/test_context.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/test_converters.py` | **GREEN** | 12 | 0 | 0 | 12 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/test_file_validation.py` | **GREEN** | 10 | 0 | 33 | 43 | 100.0% | 76.7% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/test_graphql.py` | **GREEN** | 10 | 0 | 2 | 12 | 100.0% | 16.7% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/core/tests/test_json_string_scalar.py` | **GREEN** | 13 | 0 | 0 | 13 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/types/tests/test_money.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/validators/tests/test_alias_count_limit.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/validators/tests/test_mutation_count_limit.py` | **GREEN** | 7 | 0 | 0 | 7 | 100.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/csv/tests/mutations/test_export_voucher_codes.py` | **GREEN** | 6 | 0 | 4 | 10 | 100.0% | 40.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/csv/tests/queries/test_export_files.py` | **GREEN** | 13 | 0 | 0 | 13 | 100.0% | 0.0% | `parity_wave_z_next` | 2026-12-27 |
| `saleor/graphql/discount/tests/mutations/test_promotion_bulk_delete.py` | **GREEN** | 3 | 0 | 1 | 4 | 100.0% | 25.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_sale_channel_listing_update.py` | **GREEN** | 15 | 0 | 0 | 15 | 100.0% | 0.0% | `parity_wave_batchA_green` | 2026-12-27 |
| `saleor/graphql/discount/tests/mutations/test_voucher_bulk_delete.py` | **GREEN** | 1 | 0 | 1 | 2 | 100.0% | 50.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_voucher_catalogues_add.py` | **GREEN** | 4 | 0 | 1 | 5 | 100.0% | 20.0% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_voucher_catalogues_remove.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_voucher_code_bulk_delete.py` | **GREEN** | 3 | 0 | 1 | 4 | 100.0% | 25.0% | `parity_wave_u_unblock` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_voucher_delete.py` | **GREEN** | 2 | 0 | 12 | 14 | 100.0% | 85.7% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_promotion.py` | **GREEN** | 4 | 0 | 12 | 16 | 100.0% | 75.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/discount/tests/test_utils.py` | **GREEN** | 22 | 0 | 0 | 22 | 100.0% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/test_validators.py` | **GREEN** | 28 | 0 | 0 | 28 | 100.0% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_deactivate.py` | **GREEN** | 4 | 0 | 1 | 5 | 100.0% | 20.0% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_activate.py` | **GREEN** | 6 | 0 | 1 | 7 | 100.0% | 14.3% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_add_note.py` | **GREEN** | 5 | 0 | 1 | 6 | 100.0% | 16.7% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_deactivate.py` | **GREEN** | 5 | 0 | 1 | 6 | 100.0% | 16.7% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_delete.py` | **GREEN** | 4 | 0 | 1 | 5 | 100.0% | 20.0% | `parity_wave_r_reverify` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_resend.py` | **GREEN** | 1 | 0 | 5 | 6 | 100.0% | 83.3% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_unassign_user.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/giftcard/tests/queries/test_gift_card.py` | **GREEN** | 25 | 0 | 0 | 25 | 100.0% | 0.0% | `parity_wave_batchA_green` | 2026-12-27 |
| `saleor/graphql/invoice/tests/test_invoice_create.py` | **GREEN** | 9 | 0 | 0 | 9 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/invoice/tests/test_invoice_delete.py` | **GREEN** | 3 | 0 | 1 | 4 | 100.0% | 25.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/invoice/tests/test_invoice_request.py` | **GREEN** | 6 | 0 | 4 | 10 | 100.0% | 40.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/invoice/tests/test_invoice_request_delete.py` | **GREEN** | 1 | 0 | 4 | 5 | 100.0% | 80.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/invoice/tests/test_invoice_update.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/invoice/tests/test_send_invoice_notification.py` | **GREEN** | 1 | 0 | 5 | 6 | 100.0% | 83.3% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/menu/tests/bulk_mutations/test_menu_bulk_delete.py` | **GREEN** | 1 | 0 | 1 | 2 | 100.0% | 50.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_assign_navigation.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_menu_create.py` | **GREEN** | 4 | 0 | 2 | 6 | 100.0% | 33.3% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_menu_delete.py` | **GREEN** | 1 | 0 | 1 | 2 | 100.0% | 50.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_menu_item_create.py` | **GREEN** | 1 | 0 | 2 | 3 | 100.0% | 66.7% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_menu_item_delete.py` | **GREEN** | 1 | 0 | 2 | 3 | 100.0% | 66.7% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_menu_update.py` | **GREEN** | 3 | 0 | 1 | 4 | 100.0% | 25.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/menu/tests/queries/test_menu_items.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/meta/tests/mutations/test_app.py` | **GREEN** | 13 | 0 | 0 | 13 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_attribute.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_base.py` | **GREEN** | 1 | 0 | 2 | 3 | 100.0% | 66.7% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_channel.py` | **GREEN** | 4 | 0 | 2 | 6 | 100.0% | 33.3% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/meta/tests/mutations/test_customer_type.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_discount.py` | **GREEN** | 7 | 0 | 4 | 11 | 100.0% | 36.4% | `parity_wave_z_meta_sweep` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_gift_card.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/meta/tests/mutations/test_invoice.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_z_meta_sweep` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_menu.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/meta/tests/mutations/test_order.py` | **GREEN** | 30 | 0 | 4 | 34 | 100.0% | 11.8% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_page.py` | **GREEN** | 7 | 0 | 0 | 7 | 100.0% | 0.0% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/meta/tests/mutations/test_payment.py` | **GREEN** | 9 | 0 | 0 | 9 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_product.py` | **GREEN** | 21 | 0 | 16 | 37 | 100.0% | 43.2% | `parity_wave_z_meta_v2` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_shipping.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/meta/tests/mutations/test_shop.py` | **GREEN** | 4 | 0 | 2 | 6 | 100.0% | 33.3% | `parity_wave_z_meta_v2` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_warehouse.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/meta/tests/queries/test_account.py` | **GREEN** | 11 | 0 | 0 | 11 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/meta/tests/queries/test_app.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_z_meta_sweep` | 2026-12-27 |
| `saleor/graphql/meta/tests/queries/test_attribute.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_z_meta_v2` | 2026-12-27 |
| `saleor/graphql/meta/tests/queries/test_gift_card.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/meta/tests/queries/test_page.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/meta/tests/queries/test_product.py` | **GREEN** | 45 | 0 | 0 | 45 | 100.0% | 0.0% | `parity_wave_z_final12` | 2026-12-27 |
| `saleor/graphql/meta/tests/queries/test_shop.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/meta/tests/queries/test_warehouse.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/order/tests/benchmark/test_fulfillment.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/dataloaders/test_order_shipping_methods.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_draft_order_bulk_delete.py` | **GREEN** | 10 | 0 | 0 | 10 | 100.0% | 0.0% | `parity_wave_z_green13` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_draft_order_delete.py` | **GREEN** | 20 | 0 | 1 | 21 | 100.0% | 4.8% | `parity_wave_z_green12` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_draft_order_promo_code_details.py` | **GREEN** | 16 | 0 | 0 | 16 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_fulfillment_approve.py` | **GREEN** | 4 | 0 | 9 | 13 | 100.0% | 69.2% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_fulfillment_cancel.py` | **GREEN** | 7 | 0 | 2 | 9 | 100.0% | 22.2% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_fulfillment_refund_products.py` | **GREEN** | 9 | 0 | 13 | 22 | 100.0% | 59.1% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_fulfillment_return_products.py` | **GREEN** | 9 | 0 | 11 | 20 | 100.0% | 55.0% | `parity_wave_z_green12` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_fulfillment_return_products_by_app.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_bulk_cancel.py` | **GREEN** | 1 | 0 | 4 | 5 | 100.0% | 80.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_cancel.py` | **GREEN** | 1 | 0 | 4 | 5 | 100.0% | 80.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_confirm.py` | **GREEN** | 4 | 0 | 6 | 10 | 100.0% | 60.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_grant_refund_create.py` | **GREEN** | 25 | 0 | 0 | 25 | 100.0% | 0.0% | `parity_wave_z_next` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_grant_refund_create_reason.py` | **GREEN** | 9 | 0 | 0 | 9 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_grant_refund_utils.py` | **GREEN** | 9 | 0 | 1 | 10 | 100.0% | 10.0% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/mutations/test_order_line_delete.py` | **GREEN** | 3 | 0 | 8 | 11 | 100.0% | 72.7% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_note_add.py` | **GREEN** | 2 | 0 | 6 | 8 | 100.0% | 75.0% | `parity_wave_t_unblock` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_note_update.py` | **GREEN** | 1 | 0 | 7 | 8 | 100.0% | 87.5% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_refund.py` | **GREEN** | 2 | 0 | 3 | 5 | 100.0% | 60.0% | `parity_wave_u_unblock` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_utils.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/queries/test_fulfillment.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/order/tests/test_draft_order_validate.py` | **GREEN** | 13 | 0 | 2 | 15 | 100.0% | 13.3% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/test_order_clean.py` | **GREEN** | 10 | 0 | 1 | 11 | 100.0% | 9.1% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/test_order_payment.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/order/tests/test_utils.py` | **GREEN** | 9 | 0 | 0 | 9 | 100.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_attribute_unassign.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_bulk_delete.py` | **GREEN** | 7 | 0 | 0 | 7 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/page/tests/mutations/test_page_bulk_publish.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_delete.py` | **GREEN** | 6 | 0 | 2 | 8 | 100.0% | 25.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/page/tests/mutations/test_page_type_create.py` | **GREEN** | 7 | 0 | 1 | 8 | 100.0% | 12.5% | `parity_wave_u_unblock` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_type_delete.py` | **GREEN** | 6 | 0 | 1 | 7 | 100.0% | 14.3% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/page/tests/queries/test_page_types_sorting_and_filtering.py` | **GREEN** | 11 | 0 | 0 | 11 | 100.0% | 0.0% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/product/tests/deprecated/test_collection_channel_listing_update.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/product/tests/deprecated/test_utils.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_assign_variant_media.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_category_create.py` | **GREEN** | 9 | 0 | 12 | 21 | 100.0% | 57.1% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_category_delete.py` | **GREEN** | 7 | 0 | 14 | 21 | 100.0% | 66.7% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_collection_add_products.py` | **GREEN** | 3 | 0 | 1 | 4 | 100.0% | 25.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_collection_channel_listing_update.py` | **GREEN** | 13 | 0 | 2 | 15 | 100.0% | 13.3% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_collection_create.py` | **GREEN** | 9 | 0 | 10 | 19 | 100.0% | 52.6% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_collection_delete.py` | **GREEN** | 4 | 0 | 14 | 18 | 100.0% | 77.8% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_collection_remove_products.py` | **GREEN** | 1 | 0 | 1 | 2 | 100.0% | 50.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_collection_update.py` | **GREEN** | 16 | 0 | 16 | 32 | 100.0% | 50.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_delete.py` | **GREEN** | 6 | 0 | 6 | 12 | 100.0% | 50.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_product_media_create.py` | **GREEN** | 4 | 0 | 17 | 21 | 100.0% | 81.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_product_type_create.py` | **GREEN** | 11 | 0 | 3 | 14 | 100.0% | 21.4% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_type_delete.py` | **GREEN** | 3 | 0 | 1 | 4 | 100.0% | 25.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_type_update.py` | **GREEN** | 12 | 0 | 4 | 16 | 100.0% | 25.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_variant_delete.py` | **GREEN** | 3 | 0 | 10 | 13 | 100.0% | 76.9% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_variant_preorder_deactivate.py` | **GREEN** | 5 | 0 | 2 | 7 | 100.0% | 28.6% | `parity_wave_t_unblock` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_variant_set_default.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_product_variant_stocks_create.py` | **GREEN** | 6 | 0 | 3 | 9 | 100.0% | 33.3% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_product_variant_stocks_delete.py` | **GREEN** | 4 | 0 | 3 | 7 | 100.0% | 42.9% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_product_variants_reorder.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_unassign_variant_media.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_variant_channel_listing_availability_update.py` | **GREEN** | 7 | 0 | 8 | 15 | 100.0% | 53.3% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/products_filtrations/test_over_unassigned_attribute.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/test_categories_query.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_freebuff_verify` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/test_product_variants_where_unassigned_attribute.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/test_variants_query.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/test_variant_channel_listing_update.py` | **GREEN** | 21 | 0 | 1 | 22 | 100.0% | 4.5% | `parity_wave_freebuff_verify` | 2026-12-27 |
| `saleor/graphql/shipping/tests/mutations/test_bulk_delete.py` | **GREEN** | 2 | 0 | 2 | 4 | 100.0% | 50.0% | `parity_wave_a_v2` | 2026-12-25 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_method_channel_listing_update.py` | **GREEN** | 14 | 0 | 2 | 16 | 100.0% | 12.5% | `parity_wave_batchA` | 2026-12-27 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_price_delete.py` | **GREEN** | 1 | 0 | 1 | 2 | 100.0% | 50.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_zone_create.py` | **GREEN** | 6 | 0 | 2 | 8 | 100.0% | 25.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_zone_delete.py` | **GREEN** | 1 | 0 | 1 | 2 | 100.0% | 50.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/shop/tests/benchmark/test_homepage.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_a_v2` | 2026-12-25 |
| `saleor/graphql/shop/tests/mutations/test_reason_reference_type_clear.py` | **GREEN** | 8 | 0 | 0 | 8 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/shop/tests/mutations/test_refund_settings_update.py` | **GREEN** | 11 | 0 | 0 | 11 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/shop/tests/mutations/test_return_reason_reference_type_clear.py` | **GREEN** | 7 | 0 | 0 | 7 | 100.0% | 0.0% | `parity_wave_z_green16` | 2026-12-27 |
| `saleor/graphql/shop/tests/mutations/test_return_settings_update.py` | **GREEN** | 11 | 0 | 0 | 11 | 100.0% | 0.0% | `parity_wave_freebuff_verify` | 2026-12-27 |
| `saleor/graphql/shop/tests/mutations/test_shop_domain_update.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/shop/tests/mutations/test_staff_notification_recipient_update.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_z_green13` | 2026-12-27 |
| `saleor/graphql/shop/tests/queries/test_gift_card_settings.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_t_unblock` | 2026-12-26 |
| `saleor/graphql/shop/tests/queries/test_order_settings.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/shop/tests/queries/test_shop_allow_storefront_traffic.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/shop/tests/test_shop_utils.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/tax/tests/mutations/test_tax_class_create.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/tax/tests/mutations/test_tax_class_delete.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/tax/tests/mutations/test_tax_class_update.py` | **GREEN** | 9 | 0 | 0 | 9 | 100.0% | 0.0% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/tax/tests/mutations/test_tax_country_configuration_delete.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/tax/tests/mutations/test_tax_country_configuration_update.py` | **GREEN** | 12 | 0 | 0 | 12 | 100.0% | 0.0% | `parity_wave_z_final12` | 2026-12-27 |
| `saleor/graphql/tax/tests/queries/test_tax_classes.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/tax/tests/queries/test_tax_configurations.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/tax/tests/queries/test_tax_country_configuration.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/tax/tests/queries/test_tax_country_configurations.py` | **GREEN** | 3 | 0 | 0 | 3 | 100.0% | 0.0% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/tests/test_context.py` | **GREEN** | 3 | 0 | 1 | 4 | 100.0% | 25.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/tests/test_decorators.py` | **GREEN** | 11 | 0 | 0 | 11 | 100.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/tests/test_error.py` | **GREEN** | 6 | 0 | 0 | 6 | 100.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/tests/test_storefront_traffic.py` | **GREEN** | 10 | 0 | 0 | 10 | 100.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/translations/tests/deprecated/test_translations.py` | **GREEN** | 12 | 0 | 0 | 12 | 100.0% | 0.0% | `parity_wave_freebuff_verify` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_attribute_bulk_translate.py` | **GREEN** | 6 | 0 | 4 | 10 | 100.0% | 40.0% | `parity_wave_z_green16` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_attribute_value_bulk_transalte.py` | **GREEN** | 6 | 0 | 6 | 12 | 100.0% | 50.0% | `parity_wave_z_green16` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_category_translate.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/translations/tests/mutations/test_collection_translate.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_u_unblock` | 2026-12-26 |
| `saleor/graphql/translations/tests/mutations/test_page_translate.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/translations/tests/mutations/test_product_bulk_translate.py` | **GREEN** | 6 | 0 | 4 | 10 | 100.0% | 40.0% | `parity_wave_z_green16` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_product_full_description.py` | **GREEN** | 12 | 0 | 0 | 12 | 100.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_product_media_translate.py` | **GREEN** | 4 | 0 | 7 | 11 | 100.0% | 63.6% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_product_translate.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/translations/tests/mutations/test_product_variant_bulk_translate.py` | **GREEN** | 6 | 0 | 4 | 10 | 100.0% | 40.0% | `parity_wave_z_green15` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_promotion_rule_translate.py` | **GREEN** | 4 | 0 | 1 | 5 | 100.0% | 20.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_promotion_translate.py` | **GREEN** | 1 | 0 | 4 | 5 | 100.0% | 80.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/translations/tests/mutations/test_sale_translate.py` | **GREEN** | 2 | 0 | 1 | 3 | 100.0% | 33.3% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/warehouse/tests/mutations/test_warehouse_delete.py` | **GREEN** | 2 | 0 | 8 | 10 | 100.0% | 80.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/warehouse/tests/mutations/test_warehouse_shipping_zone_assign.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/warehouse/tests/mutations/test_warehouse_shipping_zone_unassign.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/warehouse/tests/mutations/test_warehouse_update.py` | **GREEN** | 26 | 0 | 1 | 27 | 100.0% | 3.7% | `parity_wave_batchA_green` | 2026-12-27 |
| `saleor/graphql/warehouse/tests/queries/test_stocks.py` | **GREEN** | 2 | 0 | 0 | 2 | 100.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/warehouse/tests/queries/test_stocks_filtering.py` | **GREEN** | 4 | 0 | 0 | 4 | 100.0% | 0.0% | `parity_wave_z_targeted` | 2026-12-27 |
| `saleor/graphql/warehouse/tests/queries/test_warehouses.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_swarm_2` | 2026-12-27 |
| `saleor/graphql/webhook/tests/mutations/test_delivery_retry.py` | **GREEN** | 4 | 0 | 1 | 5 | 100.0% | 20.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/webhook/tests/pregenerated_subscription/test_utils.py` | **GREEN** | 5 | 0 | 0 | 5 | 100.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/tests/e2e/checkout/test_checkout_create_from_order.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_spotcheck` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_should_be_able_to_remove_shipping_method.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_b_v3` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_bulk_delete_draft_orders.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/vouchers/test_staff_can_delete_vouchers_in_bulk.py` | **GREEN** | 1 | 0 | 0 | 1 | 100.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |

## 4. In-Scope — FAIL Files (454 files)

| File | Status | Pass | Fail | Skip | Total | Pass % (excl. skip) | Skip % | Wave | Date |
|---|---|---:|---:|---:|---:|---:|---:|---|---|
| `saleor/graphql/order/tests/mutations/test_order_bulk_create.py` | FAIL | 12 | 73 | 1 | 86 | 14.1% | 1.2% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/mutations/test_draft_order_create.py` | FAIL | 0 | 63 | 6 | 69 | 0.0% | 8.7% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/mutations/test_draft_order_update.py` | FAIL | 6 | 63 | 7 | 76 | 8.7% | 9.2% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_validation.py` | FAIL | 0 | 53 | 0 | 53 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_complete_with_transactions.py` | FAIL | 10 | 50 | 34 | 94 | 16.7% | 36.2% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_grant_refund_update.py` | FAIL | 0 | 49 | 0 | 49 | 0.0% | 0.0% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_complete_with_payment.py` | FAIL | 1 | 46 | 48 | 95 | 2.1% | 50.5% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_discount.py` | FAIL | 0 | 40 | 10 | 50 | 0.0% | 20.0% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/channel/tests/mutations/test_channel_update.py` | FAIL | 22 | 38 | 19 | 79 | 36.7% | 24.1% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/shop/tests/mutations/test_shop_settings_update.py` | FAIL | 6 | 38 | 3 | 47 | 13.6% | 6.4% | `parity_wave_a_v2` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/queries/test_gift_card_filtering.py` | FAIL | 0 | 34 | 0 | 34 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/mutations/test_product_variant_bulk_create.py` | FAIL | 6 | 33 | 5 | 44 | 15.4% | 11.4% | `parity_wave_freebuff_verify` | 2026-12-27 |
| `saleor/graphql/shop/tests/queries/test_shop.py` | FAIL | 6 | 33 | 3 | 42 | 15.4% | 7.1% | `parity_wave_z_next` | 2026-12-27 |
| `saleor/graphql/page/tests/mutations/test_page_update.py` | FAIL | 1 | 29 | 2 | 32 | 3.3% | 6.2% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/mutations/test_product_variant_update.py` | FAIL | 19 | 26 | 29 | 74 | 42.2% | 39.2% | `parity_wave_freebuff_verify` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_date.py` | FAIL | 0 | 24 | 0 | 24 | 0.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/channel/tests/mutations/test_channel_create.py` | FAIL | 15 | 23 | 5 | 43 | 39.5% | 11.6% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_update_shipping.py` | FAIL | 3 | 22 | 4 | 29 | 12.0% | 13.8% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_datetime.py` | FAIL | 2 | 22 | 0 | 24 | 8.3% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_order_create_from_checkout.py` | FAIL | 14 | 21 | 24 | 59 | 40.0% | 40.7% | `parity_wave_z_final12` | 2026-12-27 |
| `saleor/graphql/discount/tests/queries/test_sales_sorting.py` | FAIL | 1 | 21 | 0 | 22 | 4.5% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_create.py` | FAIL | 0 | 21 | 6 | 27 | 0.0% | 22.2% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_multiple_arguments.py` | FAIL | 0 | 21 | 0 | 21 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/test_page.py` | FAIL | 5 | 21 | 0 | 26 | 19.2% | 0.0% | `parity_wave_z1_reverify` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_boolean.py` | FAIL | 0 | 20 | 0 | 20 | 0.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/order/tests/test_homepage.py` | FAIL | 2 | 18 | 0 | 20 | 10.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes.py` | FAIL | 0 | 18 | 0 | 18 | 0.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/checkout/tests/benchmark/test_checkout_mutations.py` | FAIL | 1 | 17 | 11 | 29 | 5.6% | 37.9% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_sales_filtering.py` | FAIL | 2 | 17 | 0 | 19 | 10.5% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/channel/tests/queries/test_channel.py` | FAIL | 9 | 16 | 0 | 25 | 36.0% | 0.0% | `parity_wave_a_v2` | 2026-12-25 |
| `saleor/graphql/discount/tests/mutations/test_voucher_create.py` | FAIL | 0 | 16 | 7 | 23 | 0.0% | 30.4% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/product/tests/test_product_sorting.py` | FAIL | 0 | 16 | 2 | 18 | 0.0% | 11.1% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/attribute/tests/mutations/test_attribute_bulk_create.py` | FAIL | 2 | 15 | 2 | 19 | 11.8% | 10.5% | `parity_wave_h_attr_menu_trans` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_voucher_channel_listing_update.py` | FAIL | 3 | 15 | 1 | 19 | 16.7% | 5.3% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_numeric.py` | FAIL | 0 | 15 | 0 | 15 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_attributes_numeric.py` | FAIL | 0 | 15 | 0 | 15 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/account/tests/mutations/account/test_account_update.py` | FAIL | 1 | 14 | 7 | 22 | 6.7% | 31.8% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_vouchers_filtering.py` | FAIL | 0 | 14 | 6 | 20 | 0.0% | 30.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_create.py` | FAIL | 0 | 14 | 1 | 15 | 0.0% | 6.7% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/meta/tests/queries/test_discount.py` | FAIL | 2 | 14 | 8 | 24 | 12.5% | 33.3% | `parity_wave_meta` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_mark_as_paid.py` | FAIL | 1 | 14 | 0 | 15 | 6.7% | 0.0% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/product/tests/deprecated/test_product_variant_bulk_create.py` | FAIL | 3 | 14 | 2 | 19 | 17.6% | 10.5% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_category_update.py` | FAIL | 2 | 14 | 19 | 35 | 12.5% | 54.3% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/tests/e2e/vouchers/test_export_voucher_codes.py` | FAIL | 0 | 14 | 0 | 14 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/graphql/account/tests/queries/test_address.py` | FAIL | 1 | 13 | 0 | 14 | 7.1% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/attribute/tests/mutations/test_attribute_value_delete.py` | FAIL | 7 | 13 | 1 | 21 | 35.0% | 4.8% | `parity_wave_z1_reverify` | 2026-12-27 |
| `saleor/graphql/discount/tests/mutations/test_promotion_create.py` | FAIL | 4 | 13 | 24 | 41 | 23.5% | 58.5% | `parity_wave_z_targeted` | 2026-12-27 |
| `saleor/graphql/discount/tests/mutations/test_promotion_rule_create.py` | FAIL | 0 | 13 | 20 | 33 | 0.0% | 60.6% | `parity_wave_z_targeted` | 2026-12-27 |
| `saleor/graphql/order/tests/queries/test_order_line.py` | FAIL | 2 | 13 | 3 | 18 | 13.3% | 16.7% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/page/tests/queries/test_page_type.py` | FAIL | 3 | 13 | 0 | 16 | 18.8% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/checkout/tests/test_checkout_filters.py` | FAIL | 34 | 12 | 11 | 57 | 73.9% | 19.3% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/core/tests/test_query_cost_validation.py` | FAIL | 0 | 12 | 0 | 12 | 0.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_update.py` | FAIL | 2 | 12 | 1 | 15 | 14.3% | 6.7% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_date.py` | FAIL | 0 | 12 | 0 | 12 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_datetime.py` | FAIL | 0 | 12 | 0 | 12 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/mutations/test_product_variant_create.py` | FAIL | 3 | 12 | 25 | 40 | 20.0% | 62.5% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_attributes_date.py` | FAIL | 0 | 12 | 0 | 12 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_attributes_datetime.py` | FAIL | 0 | 12 | 0 | 12 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/warehouse/tests/queries/test_warehouses_filtering.py` | FAIL | 3 | 12 | 0 | 15 | 20.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/account/tests/mutations/staff/test_customer_create.py` | FAIL | 4 | 11 | 4 | 19 | 26.7% | 21.1% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/queries/test_user_assigned_attributes.py` | FAIL | 0 | 11 | 0 | 11 | 0.0% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/attribute/tests/mutations/test_file_value_cleanup.py` | FAIL | 2 | 11 | 1 | 14 | 15.4% | 7.1% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_create.py` | FAIL | 4 | 11 | 5 | 20 | 26.7% | 25.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/queries/test_gift_card_search.py` | FAIL | 0 | 11 | 0 | 11 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/meta/tests/queries/test_checkout.py` | FAIL | 1 | 11 | 0 | 12 | 8.3% | 0.0% | `parity_wave_meta` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_line_update.py` | FAIL | 0 | 11 | 12 | 23 | 0.0% | 52.2% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/queries/test_draft_order.py` | FAIL | 6 | 11 | 6 | 23 | 35.3% | 26.1% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/test_product_type_query.py` | FAIL | 5 | 11 | 7 | 23 | 31.2% | 30.4% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/core/tests/test_core_reordering.py` | FAIL | 0 | 10 | 0 | 10 | 0.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_promotion_rule_update.py` | FAIL | 0 | 10 | 16 | 26 | 0.0% | 61.5% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_fulfillment_return_products_reason.py` | FAIL | 0 | 10 | 1 | 11 | 0.0% | 9.1% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/mutations/test_order_lines_create.py` | FAIL | 2 | 10 | 36 | 48 | 16.7% | 75.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_get_variants.py` | FAIL | 0 | 10 | 0 | 10 | 0.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes_boolean.py` | FAIL | 0 | 10 | 0 | 10 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/plugins/tests/test_mutation_plugin_update.py` | FAIL | 0 | 10 | 2 | 12 | 0.0% | 16.7% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/benchmark/test_product.py` | FAIL | 0 | 10 | 6 | 16 | 0.0% | 37.5% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/deprecated/test_product.py` | FAIL | 0 | 10 | 0 | 10 | 0.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_variant_bulk_update.py` | FAIL | 5 | 10 | 7 | 22 | 33.3% | 31.8% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/products_filtrations/test_over_references_categories.py` | FAIL | 2 | 10 | 0 | 12 | 16.7% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/products_filtrations/test_over_references_collections.py` | FAIL | 2 | 10 | 0 | 12 | 16.7% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_attributes_boolean.py` | FAIL | 0 | 10 | 0 | 10 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_app.py` | FAIL | 0 | 9 | 0 | 9 | 0.0% | 0.0% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/app/tests/queries/test_apps_installations.py` | FAIL | 4 | 9 | 0 | 13 | 30.8% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/core/federation/tests/test_schema.py` | FAIL | 0 | 9 | 0 | 9 | 0.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/queries/test_gift_card_sorting.py` | FAIL | 0 | 9 | 0 | 9 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/order/tests/mutations/test_order_fulfill.py` | FAIL | 2 | 9 | 30 | 41 | 18.2% | 73.2% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_update.py` | FAIL | 1 | 9 | 18 | 28 | 10.0% | 64.3% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/queries/test_order_granted_refunds.py` | FAIL | 2 | 9 | 0 | 11 | 18.2% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_attribute_assign.py` | FAIL | 2 | 9 | 0 | 11 | 18.2% | 0.0% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_attributes.py` | FAIL | 0 | 9 | 0 | 9 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/test_pages_search.py` | FAIL | 11 | 9 | 0 | 20 | 55.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/test_collections_query.py` | FAIL | 6 | 9 | 0 | 15 | 40.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_attributes.py` | FAIL | 0 | 9 | 0 | 9 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/test_bulk_delete.py` | FAIL | 5 | 9 | 26 | 40 | 35.7% | 65.0% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_zone_update.py` | FAIL | 10 | 9 | 2 | 21 | 52.6% | 9.5% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/warehouse/tests/queries/test_warehouse.py` | FAIL | 0 | 9 | 0 | 9 | 0.0% | 0.0% | `parity_wave_a_v2` | 2026-12-25 |
| `saleor/graphql/account/tests/bulk_mutations/test_staff_bulk_delete.py` | FAIL | 0 | 8 | 1 | 9 | 0.0% | 11.1% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/test_i18n.py` | FAIL | 0 | 8 | 5 | 13 | 0.0% | 38.5% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/attribute/tests/queries/test_attribute_pagination.py` | FAIL | 3 | 8 | 0 | 11 | 27.3% | 0.0% | `parity_wave_h_attr_menu_trans` | 2026-12-26 |
| `saleor/graphql/channel/tests/mutations/test_channel_delete.py` | FAIL | 2 | 8 | 1 | 11 | 20.0% | 9.1% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/discount/tests/mutations/test_voucher_update.py` | FAIL | 6 | 8 | 13 | 27 | 42.9% | 48.1% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_grant_refund_update_reason.py` | FAIL | 3 | 8 | 0 | 11 | 27.3% | 0.0% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_metadata.py` | FAIL | 0 | 8 | 0 | 8 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/test_pages.py` | FAIL | 3 | 8 | 12 | 23 | 27.3% | 52.2% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_price_create.py` | FAIL | 4 | 8 | 1 | 13 | 33.3% | 7.7% | `parity_wave_a` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/test_checkout_calculate_correct_discount_for_sale_and_voucher.py` | FAIL | 0 | 8 | 0 | 8 | 0.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/tests/e2e/checkout/discounts/test_checkout_with_promotion_and_voucher.py` | FAIL | 0 | 8 | 0 | 8 | 0.0% | 0.0% | `parity_wave_b_v3` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_promotions_query_with_different_parameters.py` | FAIL | 0 | 8 | 3 | 11 | 0.0% | 27.3% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/account/tests/mutations/staff/test_customer_delete.py` | FAIL | 0 | 7 | 3 | 10 | 0.0% | 30.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_fetch_manifest.py` | FAIL | 0 | 7 | 35 | 42 | 0.0% | 83.3% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/attribute/tests/mutations/test_attribute_reorder_values.py` | FAIL | 7 | 7 | 1 | 15 | 50.0% | 6.7% | `parity_wave_h_attr_menu_trans` | 2026-12-26 |
| `saleor/graphql/attribute/tests/queries/test_attribute_filtering_with_channels.py` | FAIL | 10 | 7 | 0 | 17 | 58.8% | 0.0% | `parity_wave_h_attr_menu_trans` | 2026-12-26 |
| `saleor/graphql/core/federation/tests/test_resolvers.py` | FAIL | 0 | 7 | 0 | 7 | 0.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_vouchers_pagination.py` | FAIL | 1 | 7 | 8 | 16 | 12.5% | 50.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_price_expiration.py` | FAIL | 0 | 7 | 0 | 7 | 0.0% | 0.0% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/queries/test_order_events.py` | FAIL | 2 | 7 | 0 | 9 | 22.2% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_total_balance.py` | FAIL | 0 | 7 | 0 | 7 | 0.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_references_pages.py` | FAIL | 0 | 7 | 0 | 7 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/test_product_channel_listings_queries.py` | FAIL | 0 | 7 | 1 | 8 | 0.0% | 12.5% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/test_variant_pricing.py` | FAIL | 6 | 7 | 2 | 15 | 46.2% | 13.3% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/shipping/tests/queries/test_shipping_zones_filtering.py` | FAIL | 0 | 7 | 0 | 7 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/tax/tests/mutations/test_tax_configuration_update.py` | FAIL | 13 | 7 | 0 | 20 | 65.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/webhook/tests/mutations/test_webhook_trigger.py` | FAIL | 0 | 7 | 5 | 12 | 0.0% | 41.7% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_create.py` | FAIL | 7 | 6 | 1 | 14 | 53.8% | 7.1% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/staff/test_staff_update.py` | FAIL | 9 | 6 | 2 | 17 | 60.0% | 11.8% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_create.py` | FAIL | 104 | 6 | 2 | 112 | 94.5% | 1.8% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_sale.py` | FAIL | 1 | 6 | 0 | 7 | 14.3% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_sales_pagination.py` | FAIL | 0 | 6 | 6 | 12 | 0.0% | 50.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_assign_user.py` | FAIL | 1 | 6 | 0 | 7 | 14.3% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/queries/test_gift_cards.py` | FAIL | 4 | 6 | 0 | 10 | 40.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_menu_item_move.py` | FAIL | 8 | 6 | 2 | 16 | 57.1% | 12.5% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_checkout.py` | FAIL | 10 | 6 | 4 | 20 | 62.5% | 20.0% | `parity_wave_z_meta_v2` | 2026-12-27 |
| `saleor/graphql/meta/tests/queries/test_meta_filters.py` | FAIL | 2 | 6 | 0 | 8 | 25.0% | 0.0% | `parity_wave_meta` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_can_finalize.py` | FAIL | 2 | 6 | 0 | 8 | 25.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_invoices.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_transaction_summaries.py` | FAIL | 8 | 6 | 0 | 14 | 57.1% | 0.0% | `parity_wave_z1_reverify` | 2026-12-27 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_categories.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_collections.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_pages.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_products.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_references_variants.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/benchmark/test_collection.py` | FAIL | 1 | 6 | 9 | 16 | 14.3% | 56.2% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/deprecated/test_collection_sorting.py` | FAIL | 4 | 6 | 0 | 10 | 40.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_references_categories.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_references_collections.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_references_products.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/variants_where/test_over_references_variants.py` | FAIL | 0 | 6 | 0 | 6 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/product/tests/test_variant_unavailable_for_purchase.py` | FAIL | 7 | 6 | 0 | 13 | 53.8% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_price_update.py` | FAIL | 5 | 6 | 1 | 12 | 45.5% | 8.3% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/warehouse/tests/mutations/test_warehouse_create.py` | FAIL | 4 | 6 | 1 | 11 | 40.0% | 9.1% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/benchmark/test_permission_group.py` | FAIL | 0 | 5 | 1 | 6 | 0.0% | 16.7% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/account/tests/queries/test_permission_group.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/app/tests/queries/test_app_extension.py` | FAIL | 16 | 5 | 0 | 21 | 76.2% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/attribute/tests/queries/test_attributes_sort.py` | FAIL | 1 | 5 | 0 | 6 | 16.7% | 0.0% | `parity_wave_h_attr_menu_trans` | 2026-12-26 |
| `saleor/graphql/channel/tests/mutations/test_channel_reorder_warehouses.py` | FAIL | 3 | 5 | 0 | 8 | 37.5% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/discount/tests/deprecated/test_voucher.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_q_errcodes` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_sales.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_vouchers.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_q_errcodes` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/benchmark/test_gift_card_queries.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/mutations/test_gift_card_balance_adjust.py` | FAIL | 1 | 5 | 0 | 6 | 16.7% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/queries/test_gift_card_tags_filtering.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/test_user_delete_deactivates_assigned_cards.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/menu/tests/queries/test_menus_filtering.py` | FAIL | 3 | 5 | 0 | 8 | 37.5% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/menu/tests/queries/test_menus_sorting.py` | FAIL | 1 | 5 | 0 | 6 | 16.7% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/meta/tests/queries/test_payment.py` | FAIL | 5 | 5 | 0 | 10 | 50.0% | 0.0% | `parity_wave_meta` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_grant_refund_create_line_reason.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_q_errcodes` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_entity.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_shipping_method.py` | FAIL | 4 | 5 | 0 | 9 | 44.4% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_types_bulk_delete.py` | FAIL | 2 | 5 | 1 | 8 | 28.6% | 12.5% | `parity_wave_r_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/test_product_pricing.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/test_variant_with_filtering.py` | FAIL | 9 | 5 | 7 | 21 | 64.3% | 33.3% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/shop/tests/mutations/test_gift_card_settings_update.py` | FAIL | 1 | 5 | 0 | 6 | 16.7% | 0.0% | `parity_wave_q_errcodes` | 2026-12-26 |
| `saleor/graphql/shop/tests/queries/test_shop_announcements.py` | FAIL | 2 | 5 | 0 | 7 | 28.6% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/tax/tests/queries/test_tax_class.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/warehouse/tests/bulk_mutations/test_stock_bulk_update.py` | FAIL | 4 | 5 | 2 | 11 | 44.4% | 18.2% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/warehouse/tests/queries/test_stock.py` | FAIL | 2 | 5 | 0 | 7 | 28.6% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/warehouse/tests/queries/test_warehouses_pagination.py` | FAIL | 0 | 5 | 0 | 5 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/account/tests/benchmark/test_account.py` | FAIL | 0 | 4 | 3 | 7 | 0.0% | 42.9% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/account/tests/mutations/staff/test_address_update.py` | FAIL | 0 | 4 | 2 | 6 | 0.0% | 33.3% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/queries/test_address_validation_rules.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_problem_dismiss.py` | FAIL | 1 | 4 | 0 | 5 | 20.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/channel/tests/queries/test_channels.py` | FAIL | 2 | 4 | 0 | 6 | 33.3% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_order_create_from_checkout_promo_code_details.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/discount/tests/deprecated/test_discount.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/deprecated/test_voucher_create.py` | FAIL | 1 | 4 | 1 | 6 | 20.0% | 16.7% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_voucher.py` | FAIL | 6 | 4 | 0 | 10 | 60.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/giftcard/tests/benchmark/test_gift_card_mutations.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_spotcheck` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_activate.py` | FAIL | 1 | 4 | 1 | 6 | 20.0% | 16.7% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/queries/test_gift_cards_currencies.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/menu/tests/queries/test_menus.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/meta/tests/queries/test_customer_type.py` | FAIL | 2 | 4 | 0 | 6 | 33.3% | 0.0% | `parity_wave_verify_v1` | 2026-12-26 |
| `saleor/graphql/order/tests/deprecated/test_discount_order.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/order/tests/queries/test_order_with_sort.py` | FAIL | 0 | 4 | 10 | 14 | 0.0% | 71.4% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/product/tests/benchmark/test_variant.py` | FAIL | 0 | 4 | 1 | 5 | 0.0% | 20.0% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/test_product_types_query.py` | FAIL | 16 | 4 | 0 | 20 | 80.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/test_product_discounted_price.py` | FAIL | 3 | 4 | 2 | 9 | 42.9% | 22.2% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_price_exclude_products.py` | FAIL | 0 | 4 | 2 | 6 | 0.0% | 33.3% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/shipping/tests/mutations/test_shipping_price_remove_product_from_exclude.py` | FAIL | 0 | 4 | 2 | 6 | 0.0% | 33.3% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/shop/tests/mutations/test_order_settings_update.py` | FAIL | 1 | 4 | 0 | 5 | 20.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/shop/tests/mutations/test_shop_address_update.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/shop/tests/mutations/test_staff_notification_recipient_create.py` | FAIL | 1 | 4 | 0 | 5 | 20.0% | 0.0% | `parity_wave_q_errcodes` | 2026-12-26 |
| `saleor/graphql/tax/tests/queries/test_tax_configuration.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/translations/tests/test_product_media_translation.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/webhook/tests/queries/test_event_delivery_sort.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/tests/e2e/gift_cards/test_gift_cards.py` | FAIL | 0 | 4 | 0 | 4 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_delete.py` | FAIL | 5 | 3 | 1 | 9 | 62.5% | 11.1% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/staff/test_address_delete.py` | FAIL | 0 | 3 | 1 | 4 | 0.0% | 25.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/queries/test_customer_types.py` | FAIL | 8 | 3 | 0 | 11 | 72.7% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_problem_create_validation.py` | FAIL | 7 | 3 | 0 | 10 | 70.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/app/tests/queries/test_apps.py` | FAIL | 12 | 3 | 5 | 20 | 80.0% | 25.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_create_from_order.py` | FAIL | 17 | 3 | 0 | 20 | 85.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/csv/tests/queries/test_export_file.py` | FAIL | 5 | 3 | 0 | 8 | 62.5% | 0.0% | `parity_wave_z_final12` | 2026-12-27 |
| `saleor/graphql/discount/tests/mutations/test_sale_catalogues_add.py` | FAIL | 0 | 3 | 5 | 8 | 0.0% | 62.5% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_promotions.py` | FAIL | 0 | 3 | 1 | 4 | 0.0% | 25.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/bulk_mutations/test_gift_card_bulk_delete.py` | FAIL | 0 | 3 | 1 | 4 | 0.0% | 25.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/giftcard/tests/queries/test_gift_card_tags.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/menu/tests/queries/test_menu_item.py` | FAIL | 5 | 3 | 0 | 8 | 62.5% | 0.0% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_update_metadata.py` | FAIL | 4 | 3 | 1 | 8 | 57.1% | 12.5% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_update_private_metadata.py` | FAIL | 4 | 3 | 0 | 7 | 57.1% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/notifications/tests/test_external_notification_query.py` | FAIL | 0 | 3 | 2 | 5 | 0.0% | 40.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/order/tests/deprecated/test_order.py` | FAIL | 0 | 3 | 9 | 12 | 0.0% | 75.0% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_grant_refund_update_line_reason.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_order_void.py` | FAIL | 0 | 3 | 1 | 4 | 0.0% | 25.0% | `parity_wave_r_reverify` | 2026-12-26 |
| `saleor/graphql/page/tests/mutations/test_page_reorder_attribute_values.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/page/tests/mutations/test_page_type_update.py` | FAIL | 8 | 3 | 2 | 13 | 72.7% | 15.4% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/product/tests/benchmark/test_variant_stocks.py` | FAIL | 0 | 3 | 5 | 8 | 0.0% | 62.5% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/deprecated/test_product_sorting.py` | FAIL | 0 | 3 | 2 | 5 | 0.0% | 40.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/queries/test_report_product_sales.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/shipping/tests/benchmark/test_shipping_methods.py` | FAIL | 2 | 3 | 0 | 5 | 40.0% | 0.0% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/shipping/tests/queries/test_shipping_zones.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/tax/tests/mutations/test_tax_exemption_manage.py` | FAIL | 0 | 3 | 2 | 5 | 0.0% | 40.0% | `parity_wave_a_v2` | 2026-12-25 |
| `saleor/graphql/webhook/tests/queries/test_event_delivery_query.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/tests/e2e/checkout/test_checkout_complete_with_transaction_and_gift_card.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_apply_better_promotion_to_product.py` | FAIL | 0 | 3 | 0 | 3 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/graphql/account/tests/benchmark/test_customer_type.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/mutations/account/test_account_address_create.py` | FAIL | 12 | 2 | 1 | 15 | 85.7% | 6.7% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/account/tests/mutations/staff/test_staff_create.py` | FAIL | 4 | 2 | 5 | 11 | 66.7% | 45.5% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_staff_with_ids.py` | FAIL | 2 | 2 | 0 | 4 | 50.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/attribute/tests/benchmark/test_attribute.py` | FAIL | 2 | 2 | 0 | 4 | 50.0% | 0.0% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/attribute/tests/mutations/test_attribute_delete.py` | FAIL | 11 | 2 | 2 | 15 | 84.6% | 13.3% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_lines_add.py` | FAIL | 0 | 2 | 2 | 4 | 0.0% | 50.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_lines_add.py` | FAIL | 48 | 2 | 8 | 58 | 96.0% | 13.8% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/core/tests/test_federation.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/discount/tests/benchmark/test_sales.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_p_reverify` | 2026-12-26 |
| `saleor/graphql/discount/tests/benchmark/test_vouchers.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/deprecated/test_voucher_update.py` | FAIL | 0 | 2 | 1 | 3 | 0.0% | 33.3% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_sale_catalogues_remove.py` | FAIL | 0 | 2 | 4 | 6 | 0.0% | 66.7% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/queries/test_promotions_sorting.py` | FAIL | 0 | 2 | 6 | 8 | 0.0% | 75.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/deprecated/test_gift_card_query.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/menu/tests/bulk_mutations/test_menu_item_bulk_delete.py` | FAIL | 0 | 2 | 1 | 3 | 0.0% | 33.3% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/menu/tests/mutations/test_menu_item_update.py` | FAIL | 0 | 2 | 1 | 3 | 0.0% | 33.3% | `parity_wave_i_reverify` | 2026-12-26 |
| `saleor/graphql/menu/tests/queries/test_menu.py` | FAIL | 5 | 2 | 2 | 9 | 71.4% | 22.2% | `parity_wave_z_mega_verify` | 2026-12-27 |
| `saleor/graphql/meta/tests/queries/test_channel.py` | FAIL | 6 | 2 | 0 | 8 | 75.0% | 0.0% | `parity_wave_z_meta_sweep` | 2026-12-27 |
| `saleor/graphql/meta/tests/queries/test_order.py` | FAIL | 42 | 2 | 0 | 44 | 95.5% | 0.0% | `parity_wave_z_green6` | 2026-12-27 |
| `saleor/graphql/order/tests/benchmark/test_order.py` | FAIL | 2 | 2 | 0 | 4 | 50.0% | 0.0% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_draft_order_complete.py` | FAIL | 30 | 2 | 15 | 47 | 93.8% | 31.9% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/order/tests/mutations/test_order_capture.py` | FAIL | 0 | 2 | 3 | 5 | 0.0% | 60.0% | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/queries/test_order_payment_event.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/page/tests/benchmark/test_page_type.py` | FAIL | 0 | 2 | 1 | 3 | 0.0% | 33.3% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/deprecated/test_page_create.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_z2_page_sweep` | 2026-12-27 |
| `saleor/graphql/page/tests/deprecated/test_page_update.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_z2_page_sweep` | 2026-12-27 |
| `saleor/graphql/page/tests/mutations/test_page_type_reorder_attributes.py` | FAIL | 4 | 2 | 0 | 6 | 66.7% | 0.0% | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_page_type.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_slug.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_unassigned_attribute.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/benchmark/test_category.py` | FAIL | 1 | 2 | 1 | 4 | 33.3% | 25.0% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/shipping/tests/mutations/test_delivery_options_calculate.py` | FAIL | 0 | 2 | 7 | 9 | 0.0% | 77.8% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/webhook/tests/queries/test_event_delivery_filter.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_applied_on_checkout_with_subtotal_within_specified_range.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_use_voucher_for_cheapest_product.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_q_errcodes` | 2026-12-26 |
| `saleor/tests/e2e/checkout/taxes/test_checkout_with_click_and_collect_calculate_simple_taxes_based_on_shipping_address.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_complete_with_gift_card_recalculcates_status_for_other_checkout.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_catalog_promotion_and_shipping_voucher.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_line_voucher_and_click_and_collect.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/tests/e2e/checkout/zero_total/test_0_total_checkout_with_order_promotion_and_free_shipping.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/tests/e2e/checkout/zero_total/test_pay_for_total_checkout_with_gift_card.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_x_post_swarm` | 2026-12-26 |
| `saleor/tests/e2e/orders/discounts/test_manual_total_discount_applied_on_draft_order.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_t_unblock` | 2026-12-26 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_able_to_decide_if_address_is_saved_in_user_address_book.py` | FAIL | 0 | 2 | 0 | 2 | 0.0% | 0.0% | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/graphql/account/tests/benchmark/test_customer_bulk_update.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/bulk_mutations/test_customer_bulk_delete.py` | FAIL | 0 | 1 | 3 | 4 | 0.0% | 75.0% | `parity_wave_o_account` | 2026-12-26 |
| `saleor/graphql/account/tests/mutations/staff/test_staff_delete.py` | FAIL | 9 | 1 | 2 | 12 | 90.0% | 16.7% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_install.py` | FAIL | 2 | 1 | 5 | 8 | 66.7% | 62.5% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/app/tests/mutations/test_app_problem_dismiss_by_staff_with_keys.py` | FAIL | 1 | 1 | 0 | 2 | 50.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/attribute/tests/deprecated/test_attributes.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_h_attr_menu_trans` | 2026-12-26 |
| `saleor/graphql/channel/tests/benchmark/test_channel.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/checkout/tests/benchmark/test_checkout.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/benchmark/test_checkouts.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/benchmark/test_homepage.py` | FAIL | 0 | 1 | 2 | 3 | 0.0% | 66.7% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/deprecated/test_checkout_create.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_lines_update.py` | FAIL | 36 | 1 | 14 | 51 | 97.3% | 27.5% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_shipping_method_update_nullable_shipping_method_id.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/discount/tests/benchmark/test_promotion_create.py` | FAIL | 0 | 1 | 1 | 2 | 0.0% | 50.0% | `parity_wave_z_targeted` | 2026-12-27 |
| `saleor/graphql/discount/tests/benchmark/test_promotions.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_promotion_rule_delete.py` | FAIL | 0 | 1 | 4 | 5 | 0.0% | 80.0% | `parity_wave_s_big_unblock` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_sale_create.py` | FAIL | 0 | 1 | 5 | 6 | 0.0% | 83.3% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_sale_delete.py` | FAIL | 0 | 1 | 2 | 3 | 0.0% | 66.7% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_sale_update.py` | FAIL | 0 | 1 | 15 | 16 | 0.0% | 93.8% | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/giftcard/tests/deprecated/test_gift_card_mutations.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/menu/tests/deprecated/test_menu.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_h_attr_menu_trans` | 2026-12-26 |
| `saleor/graphql/meta/tests/mutations/test_delete_metadata.py` | FAIL | 4 | 1 | 0 | 5 | 80.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/meta/tests/mutations/test_delete_private_metadata.py` | FAIL | 4 | 1 | 0 | 5 | 80.0% | 0.0% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/order/tests/benchmark/test_draft_order_update.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/benchmark/test_order_bulk_create.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/benchmark/test_order_lines_create.py` | FAIL | 0 | 1 | 1 | 2 | 0.0% | 50.0% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/page/tests/queries/pages_with_where/test_with_where_ids.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/benchmark/test_homepage.py` | FAIL | 1 | 1 | 0 | 2 | 50.0% | 0.0% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/product/tests/benchmark/test_product_bulk_create.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/benchmark/test_product_variant_channel_listing_update.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/deprecated/test_collection.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/deprecated/test_product_channel_listing_update.py` | FAIL | 0 | 1 | 8 | 9 | 0.0% | 88.9% | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_media_reorder.py` | FAIL | 1 | 1 | 1 | 3 | 50.0% | 33.3% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/product/tests/mutations/test_product_variant_stocks_update.py` | FAIL | 8 | 1 | 10 | 19 | 88.9% | 52.6% | `parity_wave_z_green10` | 2026-12-27 |
| `saleor/graphql/product/tests/test_product_prior_price.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_m_product_p2` | 2026-12-26 |
| `saleor/graphql/shipping/tests/benchmark/test_shipping_zones.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/shipping/tests/queries/test_shipping_zone.py` | FAIL | 4 | 1 | 2 | 7 | 80.0% | 28.6% | `parity_wave_swarm_1` | 2026-12-27 |
| `saleor/graphql/tests/test_metrics.py` | FAIL | 9 | 1 | 3 | 13 | 90.0% | 23.1% | `parity_wave_z_green14` | 2026-12-27 |
| `saleor/graphql/tests/test_middleware.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/warehouse/tests/benchmark/test_stocks.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/webhook/tests/benchmark/test_webhook_events.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_custom_price_and_fixed_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_custom_price_and_percentage_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_products_on_fixed_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_products_on_percentage_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_checkout_with_fixed_promotion_should_not_result_in_negative_price.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_applied_on_checkout_with_specific_subtotal.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/promotions/test_promotion_discount_applied_on_checkout_with_specific_total_and_subtotal.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_fixed_sale.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/sales/test_checkout_custom_price_and_percentage_sale.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_fixed_sale.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/sales/test_checkout_product_on_percentage_sale.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/sales/test_checkout_with_fixed_sale_should_not_result_in_negative_price.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_apply_voucher_to_the_specific_product_per_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_exceed_voucher_usage_limit.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_update_single_use_settings_after_usage.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_deleted_voucher.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_deleted_voucher_code.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_expired_voucher.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_unable_to_use_not_started_voucher.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_user_cannot_use_voucher_for_staff_only.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_voucher_is_still_active_when_checkout_fails.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_voucher_is_still_active_when_payment_fails.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_fixed_voucher_should_not_result_in_negative_variant_price.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_quantity_of_items.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_free_shipping_voucher_with_min_spent_amount.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_percentage_voucher.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_voucher_limit_per_customer.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_checkout_with_voucher_with_min_item_quantity.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_only_one_voucher_per_checkout.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_should_be_able_to_remove_voucher_code_from_checkout.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/discounts/vouchers/test_staff_user_can_use_voucher_for_staff_only.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/shipping/test_checkout_invalidate_price_based_shipping_on_voucher_add.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/shipping/test_use_external_shipping_methods_in_checkout.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_based_on_shipping_country.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_based_on_shipping_tax_class.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_for_products_without_shipping.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_product_tax_class.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/taxes/test_checkout_calculate_simple_taxes_product_type_tax_class.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/taxes/test_checkout_complete_return_tax_error.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/taxes/test_order_create_from_checkout_return_tax_error.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_buy_gift_card_in_the_checkout.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_add_gift_card_before_email.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_complete_not_save_cc_address_in_customer_address_book.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_complete_respect_saving_address_settings.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_complete_store_address_in_customer_addresses_after_updating_the_address.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_create_order_with_no_payment.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_create_partially_paid_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_switch_from_cc_to_standard_delivery_method.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_unable_to_make_purchase_with_no_payment.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_use_multiple_gift_cards.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_with_gift_promotion_updates.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_with_shipping_method_with_min_order_value.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_guest_checkout_should_be_assigned_to_user_after_creating_the_account.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_guest_checkout_should_be_associated_with_user_account.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_guest_user_can_complete_checkout_without_saving_addresses.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_logged_customer_is_unable_to_buy_more_products_than_the_limit_per_customer.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_logged_in_customer_should_be_able_to_order_physical_product.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_logged_in_customer_should_not_be_able_to_buy_unavailable_product.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_pay_for_part_of_checkout_with_gift_card.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_unlogged_customer_is_unable_to_buy_unpublished_product.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_unlogged_customer_should_be_able_to_buy_by_click_and_collect.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_unlogged_customer_should_be_able_to_order_physical_product.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_unlogged_customer_should_not_be_able_to_buy_product_without_shipping_option.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_unlogged_customer_should_not_be_able_to_order_product_quantity_greater_than_stock.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_gift_promotion_applied_on_draft_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_manual_order_discount_and_voucher.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_product_with_percentage_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_products_from_the_same_category_on_fixed_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_order_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_products_on_catalog_promotion_and_voucher_entire.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_promotion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_products_on_fixed_sale.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_products_on_percentage_sale.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_products_on_promotion_and_manual_order_discount.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_promotion_still_applied_to_the_order_when_promotion_is_removed.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_entire_order_cheapest_product.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_free_shipping.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_is_released_when_draft_order_is_deleted.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_and_manual_line_discount.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_specific_product_cheapest_product.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_usage_includes_draft_orders.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_voucher_usage_is_released_when_voucher_is_removed.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_with_shipping_voucher_and_manual_order_discount.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_subtotal.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_promotion_applied_on_draft_order_with_specific_total.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/taxes/test_draft_order_complete_return_tax_error.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_address.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_based_on_shipping_tax_class.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_tax_class.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/taxes/test_order_calculate_simple_taxes_product_type_tax_class.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_able_to_update_draft_order_after_bulk_order_creation_with_line_discount.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_app_can_create_order_from_checkout.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_cancel_fully_paid_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_cancel_partially_paid_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_cancel_unpaid_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_cannot_fullfill_order_with_invalid_shipping_method.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_changing_order_address_not_update_the_customer_one.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_complete_draft_order_for_existing_customer.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_delete_draft_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_draft_order_complete_with_transaction.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_draft_order_update_uses_denormalized_prices.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_manage_products_on_draft_order.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_cancel_fulfillment.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_create_invoice_with_metadata.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_created_by_staff_member.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_fulfill_and_add_tracking.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_in_channel_with_transaction_flow_as_mark_as_paid_strategy.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_keep_address_information.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_mark_as_paid.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_staff_can_create_order_with_the_same_variant_in_multiple_lines_and_overwrite_prices.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_staff_can_overwrite_prices.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_void_once_voided_payment.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_void_payment.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_unable_to_update_save_settings_after_order_completion.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_unable_to_void_order_marked_as_paid.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_unable_to_void_order_without_payment.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_update_draft_order_metadata.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/zero_total/test_0_total_order_for_lines_with_price_0.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/orders/zero_total/test_0_total_order_with_100_percent_manual_discount.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/pages/test_create_page_with_all_attributes_types.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/product/test_create_product_with_all_attributes_types.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/product/test_create_product_with_restricted_reference_attributes.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/product/test_create_simple_product.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/product/test_product_no_longer_on_promotion_when_promotion_is_removed.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/product/test_should_create_variants_in_bulk.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_sale_updated_by_promotion_can_not_be_handled_by_sales.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_staff_can_change_catalog_predicate.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_staff_can_change_channel_in_promotion_rule.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_staff_can_change_reward_value_type_in_promotion_rule.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_staff_can_create_promotion_for_collections.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_staff_can_translate_promotions.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_unable_to_have_promotion_rule_with_mixed_predicates.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |
| `saleor/tests/e2e/promotions/test_unable_to_query_nor_mutate_sale_updated_by_promotion_translations.py` | FAIL | 0 | 1 | 0 | 1 | 0.0% | 0.0% | `parity_wave_b_real` | 2026-12-25 |

## 5. In-Scope — ALL_SKIP Files (44 files, NOT counted as green)

| File | Skip | Wave | Date |
|---|---:|---|---|
| `saleor/graphql/app/tests/benchmarks/test_apps.py` | 2 | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_problem_create_eviction.py` | 2 | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_app_retry_install.py` | 7 | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/app/tests/mutations/test_reenable_sync_webhooks.py` | 3 | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/app/tests/test_app_by_token_loader_use_cache.py` | 9 | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/checkout/tests/mutations/test_checkout_remove_promo_code.py` | 28 | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/test_checkout_price_expiration.py` | 10 | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/checkout/tests/test_checkouts_query.py` | 4 | `parity_wave_checkout` | 2026-12-26 |
| `saleor/graphql/core/tests/test_deprecated_field_monitoring.py` | 10 | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/core/tests/test_file_upload.py` | 9 | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/core/tests/test_pagination.py` | 28 | `parity_wave_k_app_core` | 2026-12-26 |
| `saleor/graphql/csv/tests/mutations/test_export_gift_cards.py` | 8 | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/csv/tests/mutations/test_export_products.py` | 27 | `parity_wave_swarm_3` | 2026-12-27 |
| `saleor/graphql/discount/tests/benchmark/test_promotion_delete.py` | 2 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/benchmark/test_promotion_rule_create.py` | 2 | `parity_wave_z_targeted` | 2026-12-27 |
| `saleor/graphql/discount/tests/benchmark/test_promotion_rule_delete.py` | 1 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/benchmark/test_promotion_rule_update.py` | 1 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/benchmark/test_promotion_update.py` | 1 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/benchmark/test_voucher_code_bulk_delete.py` | 1 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_promotion_delete.py` | 15 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_promotion_update.py` | 23 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/discount/tests/mutations/test_sale_bulk_delete.py` | 4 | `parity_wave_j_discount` | 2026-12-26 |
| `saleor/graphql/notifications/tests/test_external_notification_dispatch.py` | 1 | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/graphql/order/tests/benchmark/test_fulfillment_refund_and_return_products.py` | 2 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/benchmark/test_order_fulfill.py` | 2 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/integration/test_bulk_order.py` | 5 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/integration/test_draft_order.py` | 3 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/integration/test_order.py` | 1 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/mutations/test_fulfillment_update_tracking.py` | 7 | `parity_wave_d_orders` | 2026-12-25 |
| `saleor/graphql/order/tests/queries/test_draft_order_with_sort.py` | 6 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_excluded_shipping_methods.py` | 11 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_order_tax.py` | 8 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/queries/test_orders.py` | 6 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/order/tests/test_filters.py` | 6 | `parity_wave_g_order_and_dep_ck` | 2026-12-26 |
| `saleor/graphql/page/tests/deprecated/test_page_sorting.py` | 10 | `parity_wave_c` | 2026-12-25 |
| `saleor/graphql/product/tests/mutations/test_product_media_delete.py` | 1 | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/product/tests/mutations/test_product_media_update.py` | 2 | `parity_wave_l_product_p1` | 2026-12-26 |
| `saleor/graphql/warehouse/tests/benchmark/test_stock_bulk_update.py` | 1 | `parity_wave_a` | 2026-12-25 |
| `saleor/graphql/webhook/tests/queries/test_sample_payload.py` | 30 | `parity_wave_n_tail_and_reverify` | 2026-12-26 |
| `saleor/tests/e2e/checkout/test_checkout_create_order_transactions_and_active_payment.py` | 1 | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/checkout/test_checkout_create_order_transactions_and_inactive_payment.py` | 1 | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/orders/discounts/test_order_promotion_not_applied_when_not_within_time_range.py` | 1 | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_expired_order_is_deleted_after_specified_time.py` | 1 | `parity_wave_b_v2` | 2026-12-25 |
| `saleor/tests/e2e/orders/test_order_is_expired_after_specific_time.py` | 1 | `parity_wave_b_v2` | 2026-12-25 |

## 6. In-Scope — Not Run Yet (100 files)

- `saleor/graphql/account/tests/bulk_mutations/test_customer_bulk_update.py`
- `saleor/graphql/account/tests/mutations/permission_group/test_permission_group_update.py`
- `saleor/graphql/account/tests/mutations/staff/test_customer_update.py`
- `saleor/graphql/account/tests/queries/test_customers.py`
- `saleor/graphql/account/tests/queries/test_customers_filtering.py`
- `saleor/graphql/account/tests/queries/test_customers_sorting.py`
- `saleor/graphql/account/tests/queries/test_customers_where_attributes.py`
- `saleor/graphql/account/tests/queries/test_customers_where_filtering.py`
- `saleor/graphql/account/tests/queries/test_user.py`
- `saleor/graphql/account/tests/test_account_utils.py`
- `saleor/graphql/app/tests/queries/test_app.py`
- `saleor/graphql/app/tests/queries/test_app_extensions.py`
- `saleor/graphql/attribute/tests/mutations/test_attribute_bulk_update.py`
- `saleor/graphql/attribute/tests/mutations/test_attribute_create.py`
- `saleor/graphql/attribute/tests/mutations/test_attribute_update.py`
- `saleor/graphql/attribute/tests/mutations/test_attribute_value_create.py`
- `saleor/graphql/attribute/tests/mutations/test_attribute_value_update.py`
- `saleor/graphql/attribute/tests/mutations/test_bulk_delete.py`
- `saleor/graphql/attribute/tests/queries/test_attribute_filter.py`
- `saleor/graphql/attribute/tests/queries/test_attribute_query.py`
- `saleor/graphql/attribute/tests/queries/test_attribute_where.py`
- `saleor/graphql/attribute/tests/queries/test_selected_attribute.py`
- `saleor/graphql/attribute/tests/test_utils.py`
- `saleor/graphql/attribute/tests/type_handlers/test_reference_handler.py`
- `saleor/graphql/checkout/tests/test_checkout.py`
- `saleor/graphql/core/tests/test_core.py`
- `saleor/graphql/core/tests/test_scalars.py`
- `saleor/graphql/core/tests/test_scalars_decimals.py`
- `saleor/graphql/core/tests/test_validators.py`
- `saleor/graphql/core/tests/test_view.py`
- `saleor/graphql/discount/tests/queries/test_promotions_filtering.py`
- `saleor/graphql/discount/tests/queries/test_vouchers_sorting.py`
- `saleor/graphql/meta/tests/mutations/test_account.py`
- `saleor/graphql/meta/tests/test_meta_queries.py`
- `saleor/graphql/order/tests/queries/test_draft_order_with_filter.py`
- `saleor/graphql/order/tests/queries/test_draft_order_with_where.py`
- `saleor/graphql/order/tests/queries/test_order.py`
- `saleor/graphql/order/tests/queries/test_order_amounts.py`
- `saleor/graphql/order/tests/queries/test_order_by_token.py`
- `saleor/graphql/order/tests/queries/test_order_with_filter.py`
- `saleor/graphql/order/tests/queries/test_order_with_where.py`
- `saleor/graphql/order/tests/queries/test_orders_search.py`
- `saleor/graphql/order/tests/queries/test_pagination.py`
- `saleor/graphql/plugins/tests/queries/test_plugin.py`
- `saleor/graphql/plugins/tests/queries/test_plugins.py`
- `saleor/graphql/product/tests/mutations/test_category_collection_full_description.py`
- `saleor/graphql/product/tests/mutations/test_product_bulk_create.py`
- `saleor/graphql/product/tests/mutations/test_product_channel_listing_update.py`
- `saleor/graphql/product/tests/mutations/test_product_create.py`
- `saleor/graphql/product/tests/mutations/test_product_update.py`
- `saleor/graphql/product/tests/queries/products_filtrations/test_over_attributes_numeric.py`
- `saleor/graphql/product/tests/queries/products_filtrations/test_over_multiple_arguments.py`
- `saleor/graphql/product/tests/queries/products_filtrations/test_over_references_pages.py`
- `saleor/graphql/product/tests/queries/products_filtrations/test_over_references_products.py`
- `saleor/graphql/product/tests/queries/products_filtrations/test_over_references_variants.py`
- `saleor/graphql/product/tests/queries/products_filtrations/test_over_validation.py`
- `saleor/graphql/product/tests/queries/test_categories_query_with_filter.py`
- `saleor/graphql/product/tests/queries/test_category_query.py`
- `saleor/graphql/product/tests/queries/test_collection_query.py`
- `saleor/graphql/product/tests/queries/test_collections_query_with_filter_and_sort.py`
- `saleor/graphql/product/tests/queries/test_product_query.py`
- `saleor/graphql/product/tests/queries/test_product_variant_query.py`
- `saleor/graphql/product/tests/queries/test_product_variants_query.py`
- `saleor/graphql/product/tests/queries/test_product_variants_query_with_where.py`
- `saleor/graphql/product/tests/queries/test_products_query.py`
- `saleor/graphql/product/tests/queries/test_products_query_channel_and_category_filters_sql.py`
- `saleor/graphql/product/tests/queries/test_products_query_with_filter.py`
- `saleor/graphql/product/tests/queries/test_products_query_with_where.py`
- `saleor/graphql/product/tests/queries/test_variant_query.py`
- `saleor/graphql/product/tests/queries/variants_where/test_over_multiple_arguments.py`
- `saleor/graphql/product/tests/queries/variants_where/test_over_validation.py`
- `saleor/graphql/product/tests/test_attributes.py`
- `saleor/graphql/product/tests/test_collection_filtering_and_sorting_with_channels.py`
- `saleor/graphql/product/tests/test_product_filtering_and_sorting_with_channels.py`
- `saleor/graphql/product/tests/test_product_pagination.py`
- `saleor/graphql/product/tests/test_product_sorting_attributes.py`
- `saleor/graphql/product/tests/test_variant_availability.py`
- `saleor/graphql/tests/test_tracing.py`
- `saleor/graphql/tests/test_utils.py`
- `saleor/graphql/translations/tests/test_translations.py`
- `saleor/graphql/webhook/tests/deprecated/test_webhook.py`
- `saleor/graphql/webhook/tests/mutations/test_webhook_create.py`
- `saleor/graphql/webhook/tests/mutations/test_webhook_delete.py`
- `saleor/graphql/webhook/tests/mutations/test_webhook_dry_run.py`
- `saleor/graphql/webhook/tests/mutations/test_webhook_update.py`
- `saleor/graphql/webhook/tests/queries/test_webhook.py`
- `saleor/graphql/webhook/tests/test_pagination.py`
- `saleor/graphql/webhook/tests/test_subscription_payload.py`
- `saleor/graphql/webhook/tests/test_subscription_query.py`
- `saleor/tests/e2e/account/account/test_login_throttling.py`
- `saleor/tests/e2e/account/account/test_should_create_account_without_email_confirmation.py`
- `saleor/tests/e2e/account/account/test_should_login_before_email_confirmation.py`
- `saleor/tests/e2e/account/account/test_should_not_be_able_to_create_account_with_existing_email.py`
- `saleor/tests/e2e/account/account/test_should_not_be_able_to_login_with_invalid_credentials.py`
- `saleor/tests/e2e/account/account/test_staff_login_customers_only_mode.py`
- `saleor/tests/e2e/account/account/test_staff_login_disabled_mode.py`
- `saleor/tests/e2e/account/staff/test_create_and_update_customer_with_metadata.py`
- `saleor/tests/e2e/account/staff/test_create_and_update_staff_with_metadata.py`
- `saleor/tests/e2e/account/staff/test_should_bulk_update_customers_metadata.py`
- `saleor/tests/e2e/test_utils.py`

## 7. Out-of-Scope Files (381 files)

- `saleor/account/tests/test_account.py`
- `saleor/account/tests/test_account_command.py`
- `saleor/account/tests/test_customer_type.py`
- `saleor/account/tests/test_notifications.py`
- `saleor/account/tests/test_search.py`
- `saleor/account/tests/test_throttling.py`
- `saleor/account/tests/test_utils.py`
- `saleor/app/tests/tasks/test_saleor3_23.py`
- `saleor/app/tests/test_app_actions.py`
- `saleor/app/tests/test_app_commands.py`
- `saleor/app/tests/test_app_tasks.py`
- `saleor/app/tests/test_installation_utils.py`
- `saleor/app/tests/test_manifest_validations.py`
- `saleor/app/tests/test_models.py`
- `saleor/app/tests/test_utils.py`
- `saleor/app/tests/test_validators.py`
- `saleor/asgi/tests/checks/test_check_uvicorn_starts.py`
- `saleor/asgi/tests/test_cors.py`
- `saleor/asgi/tests/test_gzip.py`
- `saleor/asgi/tests/test_healthcheck.py`
- `saleor/asgi/tests/test_telemetry.py`
- `saleor/asgi/tests/test_usage_telemetry.py`
- `saleor/attribute/tests/models/test_base.py`
- `saleor/attribute/tests/test_utils.py`
- `saleor/channel/tests/test_utils.py`
- `saleor/checkout/tests/test_actions.py`
- `saleor/checkout/tests/test_associate_checkout_with_account.py`
- `saleor/checkout/tests/test_base_calculations.py`
- `saleor/checkout/tests/test_calculations.py`
- `saleor/checkout/tests/test_cart.py`
- `saleor/checkout/tests/test_checkout.py`
- `saleor/checkout/tests/test_checkout_cleaner.py`
- `saleor/checkout/tests/test_checkout_complete.py`
- `saleor/checkout/tests/test_delivery_assignent_to_checkout.py`
- `saleor/checkout/tests/test_delivery_context.py`
- `saleor/checkout/tests/test_fetch.py`
- `saleor/checkout/tests/test_migrations_tasks.py`
- `saleor/checkout/tests/test_order_from_checkout.py`
- `saleor/checkout/tests/test_payment_utils.py`
- `saleor/checkout/tests/test_search_indexing.py`
- `saleor/checkout/tests/test_search_loaders.py`
- `saleor/checkout/tests/test_tasks.py`
- `saleor/checkout/tests/test_utils.py`
- `saleor/checkout/tests/webhooks/static_payloads/test_calculate_taxes.py`
- `saleor/checkout/tests/webhooks/static_payloads/test_exclude_shipping.py`
- `saleor/checkout/tests/webhooks/subscriptions/test_calculate_taxes.py`
- `saleor/checkout/tests/webhooks/subscriptions/test_exclude_shipping.py`
- `saleor/checkout/tests/webhooks/subscriptions/test_list_shipping_methods.py`
- `saleor/checkout/tests/webhooks/test_calculate_taxes.py`
- `saleor/checkout/tests/webhooks/test_exclude_shipping.py`
- `saleor/checkout/tests/webhooks/test_list_shipping_methods.py`
- `saleor/core/cleaners/tests/test_urls.py`
- `saleor/core/db/tests/test_connection.py`
- `saleor/core/db/tests/test_locks.py`
- `saleor/core/db/tests/test_postgres_json_concatenate.py`
- `saleor/core/development/tests/test_random_data.py`
- `saleor/core/editorjs/tests/test_editorjs.py`
- `saleor/core/editorjs/tests/test_lists.py`
- `saleor/core/telemetry/tests/test_init.py`
- `saleor/core/telemetry/tests/test_metric.py`
- `saleor/core/telemetry/tests/test_trace.py`
- `saleor/core/telemetry/tests/test_utils.py`
- `saleor/core/tests/commands/test_check_mptt_trees.py`
- `saleor/core/tests/commands/test_clean_editorjs_fields.py`
- `saleor/core/tests/commands/test_clearorders.py`
- `saleor/core/tests/test_anonymize.py`
- `saleor/core/tests/test_apps.py`
- `saleor/core/tests/test_auth_backend_default_header.py`
- `saleor/core/tests/test_auth_backend_saleor_header.py`
- `saleor/core/tests/test_core.py`
- `saleor/core/tests/test_dataloaders.py`
- `saleor/core/tests/test_event_payload.py`
- `saleor/core/tests/test_hashers.py`
- `saleor/core/tests/test_http_client.py`
- `saleor/core/tests/test_jwt.py`
- `saleor/core/tests/test_jwt_manager.py`
- `saleor/core/tests/test_metadata_manager.py`
- `saleor/core/tests/test_middleware.py`
- `saleor/core/tests/test_notification.py`
- `saleor/core/tests/test_postgresql_search.py`
- `saleor/core/tests/test_rlimit.py`
- `saleor/core/tests/test_schedules.py`
- `saleor/core/tests/test_search.py`
- `saleor/core/tests/test_search_tasks.py`
- `saleor/core/tests/test_sqs.py`
- `saleor/core/tests/test_tasks.py`
- `saleor/core/tests/test_taxes.py`
- `saleor/core/tests/test_text.py`
- `saleor/core/tests/test_view.py`
- `saleor/core/tests/test_weight.py`
- `saleor/core/utils/tests/test_cache.py`
- `saleor/core/utils/tests/test_events.py`
- `saleor/core/utils/tests/test_metadata_manager.py`
- `saleor/core/utils/tests/test_serializer.py`
- `saleor/core/utils/tests/test_text.py`
- `saleor/core/utils/tests/test_update_mutation_manager.py`
- `saleor/core/utils/tests/test_url.py`
- `saleor/core/utils/tests/test_validators.py`
- `saleor/csv/tests/export/products_data/test_get_products_data.py`
- `saleor/csv/tests/export/products_data/test_handle_relations_data.py`
- `saleor/csv/tests/export/products_data/test_prepare_headers.py`
- `saleor/csv/tests/export/test_export.py`
- `saleor/csv/tests/test_notifications.py`
- `saleor/csv/tests/test_tasks.py`
- `saleor/discount/tests/test_discounts.py`
- `saleor/discount/tests/test_rounding_issue.py`
- `saleor/discount/tests/test_tasks.py`
- `saleor/discount/tests/test_utils/test_calculate_discounted_price_for_promotions.py`
- `saleor/discount/tests/test_utils/test_copy_unit_discount_data_to_order_line.py`
- `saleor/discount/tests/test_utils/test_create_or_update_discount_objects_from_promotion_for_checkout.py`
- `saleor/discount/tests/test_utils/test_create_or_update_discount_objects_from_promotion_for_order.py`
- `saleor/discount/tests/test_utils/test_create_voucher_discount_object_for_order.py`
- `saleor/discount/tests/test_utils/test_fetch_promotion_rules_for_checkout.py`
- `saleor/discount/tests/test_utils/test_fetch_promotion_rules_for_order.py`
- `saleor/discount/tests/test_utils/test_get_customer_email_for_voucher_usage.py`
- `saleor/discount/tests/test_utils/test_get_variants_to_promotions_map.py`
- `saleor/discount/tests/test_utils/test_mark_active_promotion_rules_as_dirty.py`
- `saleor/discount/tests/test_utils/test_mark_promotion_rules_as_dirty.py`
- `saleor/discount/tests/test_utils/test_update_rule_variant_relation.py`
- `saleor/discount/tests/test_utils/test_update_voucher_discount_object_for_order.py`
- `saleor/giftcard/tests/test_events.py`
- `saleor/giftcard/tests/test_gateway.py`
- `saleor/giftcard/tests/test_lock_objects.py`
- `saleor/giftcard/tests/test_models.py`
- `saleor/giftcard/tests/test_notifications.py`
- `saleor/giftcard/tests/test_tasks.py`
- `saleor/giftcard/tests/test_utils.py`
- `saleor/graphql/account/tests/mutations/account/test_account_delete.py`
- `saleor/graphql/account/tests/mutations/account/test_account_register.py`
- `saleor/graphql/account/tests/mutations/account/test_account_request_deletion.py`
- `saleor/graphql/account/tests/mutations/account/test_confirm_account.py`
- `saleor/graphql/account/tests/mutations/account/test_confirm_email_change.py`
- `saleor/graphql/account/tests/mutations/account/test_request_email_change.py`
- `saleor/graphql/account/tests/mutations/account/test_send_confirmation_email.py`
- `saleor/graphql/account/tests/mutations/authentication/test_external_authentication.py`
- `saleor/graphql/account/tests/mutations/authentication/test_external_logout.py`
- `saleor/graphql/account/tests/mutations/authentication/test_external_obtain_access_tokens.py`
- `saleor/graphql/account/tests/mutations/authentication/test_external_refresh.py`
- `saleor/graphql/account/tests/mutations/authentication/test_external_verify.py`
- `saleor/graphql/account/tests/mutations/authentication/test_password_change.py`
- `saleor/graphql/account/tests/mutations/authentication/test_request_password_reset.py`
- `saleor/graphql/account/tests/mutations/authentication/test_set_password.py`
- `saleor/graphql/account/tests/mutations/authentication/test_token_create.py`
- `saleor/graphql/account/tests/mutations/authentication/test_token_refresh.py`
- `saleor/graphql/account/tests/mutations/authentication/test_token_verify.py`
- `saleor/graphql/account/tests/mutations/authentication/test_tokens_deactivate_all.py`
- `saleor/graphql/account/tests/queries/test_me.py`
- `saleor/graphql/payment/tests/benchmark/test_payment_transactions.py`
- `saleor/graphql/payment/tests/deprecated/test_checkout_payment_create.py`
- `saleor/graphql/payment/tests/mutations/test_check_payment_balance.py`
- `saleor/graphql/payment/tests/mutations/test_checkout_payment_create.py`
- `saleor/graphql/payment/tests/mutations/test_payment_capture.py`
- `saleor/graphql/payment/tests/mutations/test_payment_gateway_initialize.py`
- `saleor/graphql/payment/tests/mutations/test_payment_gateway_initialize_tokenization.py`
- `saleor/graphql/payment/tests/mutations/test_payment_initialize.py`
- `saleor/graphql/payment/tests/mutations/test_payment_method_initialize_tokenization.py`
- `saleor/graphql/payment/tests/mutations/test_payment_method_process_tokenization.py`
- `saleor/graphql/payment/tests/mutations/test_payment_refund.py`
- `saleor/graphql/payment/tests/mutations/test_payment_void.py`
- `saleor/graphql/payment/tests/mutations/test_stored_payment_method_request_delete.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_create.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_event_report.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_initialize.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_process.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_request_action.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_request_action_reason.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_request_refund_for_granted_refund.py`
- `saleor/graphql/payment/tests/mutations/test_transaction_update.py`
- `saleor/graphql/payment/tests/queries/test_payment_capture.py`
- `saleor/graphql/payment/tests/queries/test_payment_refund.py`
- `saleor/graphql/payment/tests/queries/test_payment_sources.py`
- `saleor/graphql/payment/tests/queries/test_payments_filter.py`
- `saleor/graphql/payment/tests/queries/test_payments_query.py`
- `saleor/graphql/payment/tests/queries/test_transaction.py`
- `saleor/graphql/payment/tests/queries/test_transactions.py`
- `saleor/graphql/payment/tests/queries/test_transactions_sorting.py`
- `saleor/graphql/payment/tests/queries/test_transactions_where.py`
- `saleor/graphql/payment/tests/test_legacy_api_deprecation.py`
- `saleor/graphql/payment/tests/test_utils.py`
- `saleor/invoice/tests/test_notifications.py`
- `saleor/order/tests/benchmark/test_fetch_order_prices.py`
- `saleor/order/tests/test_actions.py`
- `saleor/order/tests/test_base_order_line_total.py`
- `saleor/order/tests/test_base_order_total.py`
- `saleor/order/tests/test_calculate_prices.py`
- `saleor/order/tests/test_calculations.py`
- `saleor/order/tests/test_fetch.py`
- `saleor/order/tests/test_fetch_order_prices.py`
- `saleor/order/tests/test_fetch_order_prices_concurrent_update.py`
- `saleor/order/tests/test_fetch_order_prices_line_price_expiration.py`
- `saleor/order/tests/test_fetch_order_prices_tax_app.py`
- `saleor/order/tests/test_fulfillments_actions.py`
- `saleor/order/tests/test_notifications.py`
- `saleor/order/tests/test_order.py`
- `saleor/order/tests/test_order_actions.py`
- `saleor/order/tests/test_order_actions_create_fulfillments_for_returned_products.py`
- `saleor/order/tests/test_order_actions_refund_products.py`
- `saleor/order/tests/test_order_search.py`
- `saleor/order/tests/test_order_utils.py`
- `saleor/order/tests/test_refresh_all_order_base_prices_and_discounts.py`
- `saleor/order/tests/test_refresh_order_base_prices_and_discounts.py`
- `saleor/order/tests/test_shipping_context.py`
- `saleor/order/tests/test_tasks.py`
- `saleor/order/tests/webhooks/static_payloads/test_order_calculate_taxes.py`
- `saleor/order/tests/webhooks/subscriptions/test_exclude_shipping.py`
- `saleor/order/tests/webhooks/subscriptions/test_order_calculate_taxes.py`
- `saleor/order/tests/webhooks/test_exclude_shipping.py`
- `saleor/order/tests/webhooks/test_exclude_shipping_cache.py`
- `saleor/order/tests/webhooks/test_order_calculate_taxes.py`
- `saleor/page/tests/test_search.py`
- `saleor/page/tests/test_tasks.py`
- `saleor/page/tests/test_utils.py`
- `saleor/payment/gateways/authorize_net/tests/test_authorize_net.py`
- `saleor/payment/gateways/authorize_net/tests/test_plugin.py`
- `saleor/payment/gateways/braintree/tests/test_braintree.py`
- `saleor/payment/gateways/braintree/tests/test_errors.py`
- `saleor/payment/gateways/dummy/tests/test_dummy.py`
- `saleor/payment/gateways/dummy_credit_card/tests/test_dummy_credit_card.py`
- `saleor/payment/gateways/razorpay/tests/test_razorpay.py`
- `saleor/payment/gateways/stripe/tests/test_plugin.py`
- `saleor/payment/gateways/stripe/tests/test_plugin_deprecated.py`
- `saleor/payment/gateways/stripe/tests/test_stripe_api.py`
- `saleor/payment/gateways/stripe/tests/test_webhooks.py`
- `saleor/payment/tests/test_gateway.py`
- `saleor/payment/tests/test_gateways_utils.py`
- `saleor/payment/tests/test_payment.py`
- `saleor/payment/tests/test_tasks.py`
- `saleor/payment/tests/test_transaction_item_calculations.py`
- `saleor/payment/tests/test_utils/test_create_transaction_event_for_transaction_session.py`
- `saleor/payment/tests/test_utils/test_parse_transaction_action_data_for_action_webhook.py`
- `saleor/payment/tests/test_utils/test_parse_transaction_action_data_for_session_webhook.py`
- `saleor/payment/tests/test_utils/test_utils.py`
- `saleor/permission/tests/test_all_permissions_required.py`
- `saleor/permission/tests/test_one_of_permissions_or_auth_filter_required.py`
- `saleor/plugins/admin_email/tests/test_notify_events.py`
- `saleor/plugins/admin_email/tests/test_plugin.py`
- `saleor/plugins/admin_email/tests/test_tasks.py`
- `saleor/plugins/avatax/tests/test_avatax.py`
- `saleor/plugins/avatax/tests/test_avatax_caching.py`
- `saleor/plugins/avatax/tests/test_tasks.py`
- `saleor/plugins/openid_connect/tests/test_ip_filtering.py`
- `saleor/plugins/openid_connect/tests/test_plugin.py`
- `saleor/plugins/openid_connect/tests/test_utils.py`
- `saleor/plugins/sendgrid/tests/test_plugin.py`
- `saleor/plugins/sendgrid/tests/test_tasks.py`
- `saleor/plugins/tests/test_email_common.py`
- `saleor/plugins/tests/test_manager.py`
- `saleor/plugins/tests/test_plugin_config_checks.py`
- `saleor/plugins/tests/test_plugins.py`
- `saleor/plugins/tests/test_views.py`
- `saleor/plugins/user_email/tests/test_notify_events.py`
- `saleor/plugins/user_email/tests/test_plugin.py`
- `saleor/plugins/user_email/tests/test_tasks.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_checkout_created.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_checkout_fully_authorized.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_checkout_fully_paid.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_checkout_metadata_updated.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_checkout_updated.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_draft_order_created.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_draft_order_deleted.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_draft_order_updated.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_bulk_created.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_cancelled.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_confirmed.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_created.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_expired.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_fulfilled.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_fully_paid.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_fully_refunded.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_metadata_updated.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_paid.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_refunded.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_order_updated.py`
- `saleor/plugins/webhook/tests/subscription_webhooks/filterable_webhooks/test_product_variant_discounted_price_updated.py`
- `saleor/plugins/webhook/tests/test_app_lifecycle_webhooks.py`
- `saleor/plugins/webhook/tests/test_list_stored_payment_methods_webhook.py`
- `saleor/plugins/webhook/tests/test_payment_gateway_initialize_session_webhook.py`
- `saleor/plugins/webhook/tests/test_payment_gateway_initialize_tokenization.py`
- `saleor/plugins/webhook/tests/test_payment_method_initialize_tokenization.py`
- `saleor/plugins/webhook/tests/test_payment_method_process_tokenization.py`
- `saleor/plugins/webhook/tests/test_payment_webhook.py`
- `saleor/plugins/webhook/tests/test_stored_payment_method_request_delete.py`
- `saleor/plugins/webhook/tests/test_tax_webhook.py`
- `saleor/plugins/webhook/tests/test_transaction_initialize_session_webhook.py`
- `saleor/plugins/webhook/tests/test_transaction_process_session_webhook.py`
- `saleor/plugins/webhook/tests/test_webhook.py`
- `saleor/product/tests/test_category.py`
- `saleor/product/tests/test_collections_availability.py`
- `saleor/product/tests/test_fetch_variants_for_promotion_rules.py`
- `saleor/product/tests/test_generate_and_set_variant_name.py`
- `saleor/product/tests/test_get_variant_selection_attributes.py`
- `saleor/product/tests/test_managers.py`
- `saleor/product/tests/test_product.py`
- `saleor/product/tests/test_product_availability.py`
- `saleor/product/tests/test_product_minimal_variant_price.py`
- `saleor/product/tests/test_product_search.py`
- `saleor/product/tests/test_product_tags.py`
- `saleor/product/tests/test_product_without_variants.py`
- `saleor/product/tests/test_tasks.py`
- `saleor/product/tests/test_translation.py`
- `saleor/product/tests/test_utils_product.py`
- `saleor/shipping/tests/test_postal_codes.py`
- `saleor/shipping/tests/test_shipping.py`
- `saleor/shipping/tests/test_tasks.py`
- `saleor/shipping/tests/webhooks/test_shared.py`
- `saleor/site/tests/test_site_settings.py`
- `saleor/tax/tests/test_calculations.py`
- `saleor/tax/tests/test_checkout_calculations.py`
- `saleor/tax/tests/test_order_calculations.py`
- `saleor/tax/tests/test_utils.py`
- `saleor/tax/tests/webhooks/test_parser.py`
- `saleor/tax/tests/webhooks/test_shared.py`
- `saleor/tests/test_cache_key_warning.py`
- `saleor/tests/test_db_connections.py`
- `saleor/tests/test_image_pixel_limit.py`
- `saleor/thumbnail/tests/test_utils.py`
- `saleor/thumbnail/tests/test_validators.py`
- `saleor/thumbnail/tests/test_views.py`
- `saleor/warehouse/tests/test_channel_stock_availability.py`
- `saleor/warehouse/tests/test_preorder_availability.py`
- `saleor/warehouse/tests/test_preorder_complete.py`
- `saleor/warehouse/tests/test_preorder_reservations_management.py`
- `saleor/warehouse/tests/test_stock.py`
- `saleor/warehouse/tests/test_stock_availability.py`
- `saleor/warehouse/tests/test_stock_management.py`
- `saleor/warehouse/tests/test_stock_reservations_management.py`
- `saleor/warehouse/tests/test_tasks.py`
- `saleor/warehouse/tests/test_warehouse.py`
- `saleor/warehouse/tests/webhooks/subscriptions/test_channel_stock_events.py`
- `saleor/warehouse/tests/webhooks/test_channel_stock_events.py`
- `saleor/warehouse/tests/webhooks/test_payloads.py`
- `saleor/warehouse/tests/webhooks/test_stock_events.py`
- `saleor/webhook/observability/tests/test_buffer.py`
- `saleor/webhook/observability/tests/test_obfuscation.py`
- `saleor/webhook/observability/tests/test_observability.py`
- `saleor/webhook/observability/tests/test_payloads.py`
- `saleor/webhook/observability/tests/test_utils.py`
- `saleor/webhook/tests/circuit_breaker/test_breaker_board.py`
- `saleor/webhook/tests/circuit_breaker/test_breaker_board_decorator.py`
- `saleor/webhook/tests/circuit_breaker/test_redis_storage.py`
- `saleor/webhook/tests/response_schemas/test_helpers.py`
- `saleor/webhook/tests/response_schemas/test_payment.py`
- `saleor/webhook/tests/response_schemas/test_shipping.py`
- `saleor/webhook/tests/response_schemas/test_taxes.py`
- `saleor/webhook/tests/response_schemas/test_transaction.py`
- `saleor/webhook/tests/response_schemas/test_validators.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_list_payment_methods.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_payment_gateway_initialize_session.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_payment_gateway_initialize_tokenization_session.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_payment_method_initialize_tokenization.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_payment_method_process_tokenization.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_payment_method_request_delete.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_subscription.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_subscriptions_payments.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_transaction_cancelation_requested.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_transaction_charge_requested.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_transaction_initialize_session.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_transaction_process_session.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_transaction_refund_requested.py`
- `saleor/webhook/tests/subscription_webhooks/test_create_deliveries_for_translation_subscription.py`
- `saleor/webhook/tests/subscription_webhooks/test_transaction_requested_idempotency_key.py`
- `saleor/webhook/tests/subscription_webhooks/test_webhook.py`
- `saleor/webhook/tests/test_models.py`
- `saleor/webhook/tests/test_payment_webhook_utils.py`
- `saleor/webhook/tests/test_tasks.py`
- `saleor/webhook/tests/test_utils.py`
- `saleor/webhook/tests/test_webhook_ip_filtering.py`
- `saleor/webhook/tests/test_webhook_payload_serializers.py`
- `saleor/webhook/tests/test_webhook_payloads.py`
- `saleor/webhook/tests/test_webhook_protocols.py`
- `saleor/webhook/tests/test_webhook_sample_payloads.py`
- `saleor/webhook/tests/test_webhook_serializers.py`
- `saleor/webhook/tests/test_webhook_tasks.py`
- `saleor/webhook/tests/test_webhook_validators.py`
- `saleor/webhook/transport/asynchronous/tests/test_create_deliveries_for_subscriptions.py`
- `saleor/webhook/transport/asynchronous/tests/test_deferred_payload.py`
- `saleor/webhook/transport/asynchronous/tests/test_send_webhooks_async_for_app.py`
- `saleor/webhook/transport/asynchronous/tests/test_transport.py`
- `saleor/webhook/transport/synchronous/tests/test_transport.py`
- `saleor/webhook/transport/tests/test_list_stored_payment_methods.py`
- `saleor/webhook/transport/tests/test_utils.py`
