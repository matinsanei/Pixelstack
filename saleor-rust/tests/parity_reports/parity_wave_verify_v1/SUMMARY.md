# Parallel Parity Run Summary

- **Workers**: 18
- **Files run**: 18 (7 green / 11 with failures)
- **Tests**: **75 passed**, **47 failed**, **33 skipped**
- **Wall time**: 274.0s (4.6m)

## Top Root Causes

- ` 11` × `E   AssertionError: Expected PermissionDenied extensions, got: {'data': None, 'errors': [{'message':`
- `  7` × `E   AssertionError: [{'message': 'You do not have permission to perform this action', 'locations': [`
- `  6` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`
- `  4` × `E   IndexError: list index out of range`
- `  3` × `E   AssertionError: assert not [{'code': 'INSUFFICIENT_STOCK', 'field': 'quantity', 'message': 'data`
- `  2` × `E   AssertionError: {'data': {'giftCard': {'metadata': [{'key': 'key', 'value': 'value'}]}}}`
- `  2` × `E     ? ++`
- `  1` × `E   AssertionError: {'data': {'shop': {'metadata': [{'key': 'key', 'value': 'value'}], 'metafield': `
- `  1` × `E    +  where False = item_contains_proper_private_metadata({'id': 'T3JkZXI6ZGQ3MjY0MDUtZTUyMy00YWQ2`
- `  1` × `E    +  where False = item_contains_proper_public_metadata({'id': 'T3JkZXI6ZjA4NjVkM2YtOGEyZC00YzNiL`
- `  1` × `E   AssertionError: [{'message': 'metadata mutations require a global ID (Type:pk), got a bare id', `
- `  1` × `E    +        and   UUID('dae07a51-255f-4818-902f-0bde688851b6') = <Checkout: Checkout object (dae07`
- `  1` × `E   TypeError: 'NoneType' object is not subscriptable`
- `  1` × `E   AssertionError: {'data': {'me': {'privateMetadata': []}}}`
- `  1` × `E   AssertionError: {'data': {'me': {'privateMetadata': [{'key': 'private_key', 'value': 'private_va`
- `  1` × `E   AssertionError: {'data': {'orderFulfill': {'fulfillments': [], 'errors': [{'field': 'quantity', `
- `  1` × `E     + database error: Custom Error: insufficient stock in warehouse`
- `  1` × `E     + quantity`
- `  1` × `E   AssertionError: assert None == 'orderLineId'`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/order/tests/mutations/test_order_fulfill.py` | 2 | 9 | 30 | 262s |
| ❌ | `saleor/graphql/meta/tests/mutations/test_update_metadata.py` | 0 | 7 | 1 | 181s |
| ❌ | `saleor/graphql/meta/tests/mutations/test_update_private_metadata.py` | 1 | 6 | 0 | 181s |
| ❌ | `saleor/graphql/meta/tests/mutations/test_delete_metadata.py` | 0 | 5 | 0 | 141s |
| ❌ | `saleor/graphql/meta/tests/mutations/test_delete_private_metadata.py` | 0 | 5 | 0 | 141s |
| ❌ | `saleor/graphql/meta/tests/queries/test_customer_type.py` | 2 | 4 | 0 | 163s |
| ❌ | `saleor/graphql/meta/tests/queries/test_warehouse.py` | 4 | 4 | 0 | 208s |
| ❌ | `saleor/graphql/meta/tests/queries/test_account.py` | 9 | 2 | 0 | 259s |
| ❌ | `saleor/graphql/meta/tests/queries/test_channel.py` | 6 | 2 | 0 | 207s |
| ❌ | `saleor/graphql/meta/tests/queries/test_gift_card.py` | 6 | 2 | 0 | 207s |
| ❌ | `saleor/graphql/meta/tests/queries/test_shop.py` | 2 | 1 | 0 | 99s |
| ✅ | `saleor/graphql/meta/tests/mutations/test_channel.py` | 4 | 0 | 2 | 123s |
| ✅ | `saleor/graphql/meta/tests/mutations/test_gift_card.py` | 4 | 0 | 0 | 123s |
| ✅ | `saleor/graphql/meta/tests/mutations/test_menu.py` | 8 | 0 | 0 | 207s |
| ✅ | `saleor/graphql/meta/tests/mutations/test_page.py` | 7 | 0 | 0 | 182s |
| ✅ | `saleor/graphql/meta/tests/mutations/test_shipping.py` | 8 | 0 | 0 | 208s |
| ✅ | `saleor/graphql/meta/tests/mutations/test_warehouse.py` | 4 | 0 | 0 | 123s |
| ✅ | `saleor/graphql/meta/tests/queries/test_page.py` | 8 | 0 | 0 | 208s |