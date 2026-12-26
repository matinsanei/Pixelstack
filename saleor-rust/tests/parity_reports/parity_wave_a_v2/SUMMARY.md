# Parallel Parity Run Summary

- **Workers**: 8
- **Files run**: 13 (2 green / 11 with failures)
- **Tests**: **42 passed**, **124 failed**, **13 skipped**
- **Wall time**: 823.7s (13.7m)

## Top Root Causes

- ` 25` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- ` 19` × `E     Use -v to get more diff`
- ` 10` × `E   KeyError: 'extensions'`
- `  6` × `E    +  and   251 = len(<django_countries.Countries object at 0x7aec939f95e0>)`
- `  6` × `E    +  where 0 = len([])`
- `  4` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  4` × `Unknown field "maximumDeliveryDays" on type `
- `  4` × `E   IndexError: list index out of range`
- `  2` × `E   AssertionError: {'data': {'shippingZone': None}}`
- `  2` × `E   KeyError: 'PRIORITIZE-HIGH-STOCK'`
- `  2` × `E   AssertionError: {'data': {'shop': {'version': '3.23.56'}}}`
- `  2` × `E     + 3.23.56`
- `  2` × `E   AssertionError: {'data': {'shop': {'defaultMailSenderName': None, 'defaultMailSenderAddress': No`
- `  2` × `E     + merge_disabled`
- `  2` × `E     + require_password`
- `  1` × `E   AssertionError: {'data': {'shippingZone': {'channels': [{'slug': 'main'}]}}}`
- `  1` × `E   AssertionError: assert None == 'test-ext-ref'`
- `  1` × `E     + To access this path, you need one of the following permissions: MANAGE_CHANNELS, MANAGE_ORDE`
- `  1` × `E    +  where False = <Channel: main>.use_legacy_error_flow_for_checkout`
- `  1` × `E     + authorization`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/shop/tests/mutations/test_shop_settings_update.py` | 6 | 38 | 3 | 710s |
| ❌ | `saleor/graphql/shop/tests/queries/test_shop.py` | 5 | 34 | 3 | 680s |
| ❌ | `saleor/graphql/channel/tests/queries/test_channel.py` | 9 | 16 | 0 | 478s |
| ❌ | `saleor/graphql/warehouse/tests/queries/test_warehouse.py` | 0 | 9 | 0 | 196s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_return_settings_update.py` | 4 | 7 | 0 | 227s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_refund_settings_update.py` | 5 | 6 | 0 | 221s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_reason_reference_type_clear.py` | 4 | 4 | 0 | 182s |
| ❌ | `saleor/graphql/shipping/tests/queries/test_shipping_zone.py` | 2 | 3 | 2 | 114s |
| ❌ | `saleor/graphql/shop/tests/mutations/test_return_reason_reference_type_clear.py` | 4 | 3 | 0 | 162s |
| ❌ | `saleor/graphql/tax/tests/mutations/test_tax_exemption_manage.py` | 0 | 3 | 2 | 72s |
| ❌ | `saleor/graphql/shipping/tests/mutations/test_shipping_zone_delete.py` | 0 | 1 | 1 | 32s |
| ✅ | `saleor/graphql/shipping/tests/mutations/test_bulk_delete.py` | 2 | 0 | 2 | 56s |
| ✅ | `saleor/graphql/shop/tests/benchmark/test_homepage.py` | 1 | 0 | 0 | 10s |