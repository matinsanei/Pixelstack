# Parallel Parity Run Summary

- **Workers**: 2
- **Files run**: 2 (1 green / 1 with failures)
- **Tests**: **1 passed**, **4 failed**, **0 skipped**
- **Wall time**: 112.7s (1.9m)

## Top Root Causes

- `  3` × `E   KeyError: 'extensions'`
- `  1` × `E   AssertionError: [{'message': 'To access this path, you need one of the following permissions: MA`

## Per-File Results

| Status | File | Pass | Fail | Skip | Time |
|---|---|---:|---:|---:|---:|
| ❌ | `saleor/graphql/giftcard/tests/benchmark/test_gift_card_mutations.py` | 0 | 4 | 0 | 81s |
| ✅ | `saleor/tests/e2e/checkout/test_checkout_create_from_order.py` | 1 | 0 | 0 | 82s |