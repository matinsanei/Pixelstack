# Saleor `3.23.56` Parity Test Reports

Copied from `/tmp/parity_wave_*` and `/tmp/wave_*.txt` (total ~9 MB; raw `*.log` files are ignored by `.gitignore`).

## Honest Coverage Totals (deduplicated across waves)

- **Upstream Saleor `3.23.56` total**: `1,252` files / `13,282` tests
  - Out of scope (Django internal ORM/tasks/plugins/migrations): `329` files / `4,207` tests
  - Out of scope (`graphql/payment`): `32` files / `563` tests
  - **In scope**: **`891` files / `8,512` tests**
- **Executed / triaged so far**:
  - Earlier `checkout` + `product` waves: `31` files | `22` green | `590p / 19f / 242s` (`851` tests)
  - Waves A / B / C / D + spotcheck (latest result per file): `350` files | `14` green | `299p / 1,778f / 417s` (`2,494` tests)
  - **Combined unique**: **`381 / 891` files (`42.8%`)** | **`3,345 / 8,512` tests (`39.3%`)** | **`889p / 1,797f / 659s`**

## Folders

- `parity_wave_a/` — baseline 73 files (`warehouse`, `shipping`, `channel`, `tax`, `shop`)
- `parity_wave_a_v2/` — 13 unblocked Wave A re-run (`18p/148f -> 42p/124f`)
- `parity_wave_b_real/` — 161 real HTTP `tests/e2e/` baseline (all `Unknown field` eliminated after v2)
- `parity_wave_b_v2/` — 161 real HTTP `tests/e2e/` after schema/address/sale fixes + `--truncate-per-file`
- `parity_wave_b_v3/` — 49 targeted E2E re-run (`category`/`collection` auto-slug, email-less draft order, `deliveryMethod.price`, `Order.status`)
- `parity_wave_c/` — 77 files (`giftcard` 27, `page` 39, `invoice` 6, `csv` 5)
- `parity_wave_d_orders/` — 39 non-payment `graphql/order/tests/mutations/` files
- `parity_spotcheck/` — spot-check after `productCreate` auto-slug, `GqlCheckoutProduct.id`, `GiftCard*Input.expiryDate`
- `lists/` — `wave_b_files.txt`, `wave_b_v3_targets.txt`, `wave_c_all.txt`, `wave_c_files.txt`, `wave_d_orders.txt`

> Upstream test suite clone remains at `/home/matin/Desktop/dev/saleor-upstream-3.23-latest/saleor/` (kept outside `Pixelstack` git history for license and repo-size hygiene).
