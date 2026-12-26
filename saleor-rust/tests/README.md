# Saleor Rust Parity Tests — Single Source Map

Everything related to Saleor parity testing lives under this folder (`saleor-rust/tests/`):

```text
saleor-rust/tests/
├── README.md           <- You are here (exact map & commands)
├── parity_harness/     <- Our runner & pytest plugin (TRACKED in git)
│   ├── plugin.py
│   └── run_parallel.py
├── parity_reports/     <- All wave results, XMLs, logs, SUMMARY.md & target lists
│   ├── README.md
│   ├── lists/
│   └── parity_wave_*/
└── upstream_saleor -> /home/matin/Desktop/dev/saleor-upstream-3.23-latest
```

## Exact Upstream Version Currently on Disk

- **Path**: `/home/matin/Desktop/dev/saleor-upstream-3.23-latest`
- **Git remote**: `https://github.com/saleor/saleor.git`
- **Actual checked-out commit/tag**: `ff976f2` (`tag: 3.23.49`, branch `3.23`, grafted)
  - Note: `AGENTS.md` targets `3.23.56` — fetch/checkout the exact target tag if you want to re-pin.
- **Python virtualenv**: `/home/matin/Desktop/dev/saleor-upstream-3.23-latest/.venv/bin/python`
- **Even if this local folder is deleted**, you can always restore it cleanly:
  ```bash
  git clone --depth 1 --branch 3.23.49 https://github.com/saleor/saleor.git \
    /home/matin/Desktop/dev/saleor-upstream-3.23-latest
  ```

## Where the Test Results Are

All previously `/tmp/parity_wave_*` outputs (~9 MB) are now copied inside:
[`saleor-rust/tests/parity_reports/`](./parity_reports/README.md)

## Quick Re-run Command

```bash
PARITY_OUT_DIR=saleor-rust/tests/parity_reports/parity_wave_next \
python3 saleor-rust/tests/parity_harness/run_parallel.py \
  --workers 20 --reuse-dbs --truncate-per-file \
  $(cat saleor-rust/tests/parity_reports/lists/wave_d_orders.txt)
```
