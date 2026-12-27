# 📊 saleor-rustify Benchmarks

Numbers or it didn't happen. All figures below are reproducible with the
`bench` example or the k6 suite (`bench/k6-grpc.js`) against a local Saleor
PostgreSQL (`populatedb` data, 52 orders).

## Setup

- **Binary:** release profile, **60.5MB** stripped with `strip + lto + codegen-units = 1`
  (Sep 2026; the old 20MB figure predates wasmtime/aws-lc/codegen deps;
  the 119MB figure predates LTO — rebuild takes a while).
- **DB:** PostgreSQL on `127.0.0.1:5434`, Saleor `populatedb` dataset
- **Machine:** dev laptop, 15GB RAM — server, k6 and Postgres share it
  (single-machine numbers; a split setup would read better)
- **Workload:** 70% `ListProducts`, 20% `SemanticSearch`, 10% `GetProduct`
- **Commands:** `k6 run bench/k6-grpc.js` · `K6_SCENARIO=spike k6 run bench/k6-grpc.js`

## Results (2026-09-18)

### Native bench (release, persistent conns)

```
idle:               RSS ~8MB
load  (20 conn):    ~5,400 rps · p50 3.8ms · p99 6.7ms · max 38ms · errors=0 · RSS →21MB
spike (1000 conn):  ~5,400 rps · p50 194ms · p99 275ms · errors=2/108k · RSS →101MB
cool  (20 conn):    ~5,000 rps · p50 4.1ms · instant recovery
```

### k6 suite (independent harness, persistent conns per VU)

```
load  (200 VU, 30s):  93,886 iters · 100% checks ·
                      grpc p50 ~48ms · p95 ~99ms · 3.1k iters/s
spike (1000 VU, 40s): 115,808 checks · 100% pass · 0 failed ·
                      grpc p50 ~239ms · server RSS 109MB
```

*(docker smoke was measured against an earlier binary before wasmtime/codegen deps —
image size now tracks the binary; see §Docker below)*

### Re-run 2026-09-22 (LTO release, 60.5MB binary, same laptop + DB)

```
load  (200 VU, 30s):  98,575 iters · 100% checks · 3.28k iters/s ·
                      grpc p50 ~41ms · p95 ~96ms · server RSS ~58MB
```

Notes: binary 119MB → **60.5MB** (`strip + lto + codegen-units = 1`); throughput
p50/p95 slightly better than 09-18 at half the RSS. The `p(99)<50ms` roadmap
threshold still trips on catalog joins (DB-bound, unchanged) — read replicas /
caching remain the lever, not codegen.

### Head-to-head vs Saleor Django 2026-09-22 (the speed claim, tested)

Same machine, same PostgreSQL, same query — `products(first: 20, channel:
"default-channel") { id name slug productType { id name } }`, k6 20 VU × 30s:

| Server | Throughput | p50 | p95 | Notes |
|---|---|---|---|---|
| Saleor (uvicorn, 2 workers, `DEBUG=False`) | ~133 rps | ~144ms | ~207ms | stock Django+graphene, same DB |
| saleor-rustify-server (release LTO) | **~2,592 rps** | **~7.4ms** | **~9.9ms** | RSS ~43MB under load |

≈**20× throughput, ≈19× latency** on this read workload. Honest caveats:
same-machine/shared resources; Django ran its Dockerfile-default 2 workers;
read-only catalog query (writes will differ); row ordering differs between
the two (payload sizes equivalent). Repro: `bench/h2h-graphql.js` with
`H2H_URL=http://127.0.0.1:8002/graphql/` (Django, from `saleor-core` with
`DEBUG=False ALLOWED_CLIENT_HOSTS=… RSA_PRIVATE_KEY=…`) vs
`H2H_URL=http://127.0.0.1:8001/graphql` (ours).

### Target scorecard (Phase 2 exit criteria)

| Metric | Target | Measured | Verdict |
|---|---|---|---|
| catalog p99 (20 conn) | < 50ms | 6.7ms | ✅ |
| sustained rps | 20k+ | ~5.4k (DB-bound) | ❌ — Postgres joins cap it; read replicas / caching next |
| RSS @ 1k conns | < 256MB | 101–109MB | ✅ |
| spike errors | 0 | 2/108k (0.002%) | ~ pool timeouts at 1000 conn |
| Docker image | < 100MB | 23.6MB | ✅ |
| k6 suite published | yes | `bench/k6-grpc.js` | ✅ |

Debug-build reference (same machine, pre-fix): ~400 rps @ p50 ~150ms.

## What moved the needle (6x throughput, 8x latency)

1. **Batched catalog reads** — `ListProducts` went from N+1 queries
   (1 + products × (variants + listing + stock)) to exactly **3 round-trips**
   (variants + listings + stocks), assembled in memory. Same pattern as
   Django's dataloaders, but explicit and auditable.
2. **Chat grounding without full scans** — `products_by_ids` instead of
   `list_products(10_000)`.
3. **DB pool 16 → 64** (+22% throughput before the batching fix).
4. **Release profile** (~5x vs debug).

## Full 4-Step ACID Purchase & Flash Sale Benchmarks (2026-12)

Measured on the same dev host (`12th Gen Intel(R) Core(TM) i5-12450H`, 12 logical cores, Linux `7.0.0-48-generic`) with kernel-level telemetry (`bench/monitor.py`: `/proc/<pid>/stat` + `/proc/<pid>/status` + Docker Postgres cgroup v2 CPU/RAM). **No Redis, no Celery, no PgBouncer** in front of the Rust binary.

Every purchase executes the full uncacheable 4-step ACID checkout flow:
`checkoutCreate` → `shippingAddressUpdate` → `deliveryMethodUpdate` → `checkoutComplete` (with atomic stock deduction + order row creation).

### Turbo run (`after_*`, 8-core Postgres, `L1 hot_cache` + single-txn `checkoutCreate` + `add_lines_rich_in`)

Raw files: `bench/results/after_{gql200,grpc200,flash,gql3k,gql10k}_{k6,telemetry}.json`.

| Scenario | Wall | Orders Completed | Throughput | HTTP Errors | Rust CPU | PG CPU (avg cores) | Rust Peak RSS | Swap | Normalized App Cost |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **GraphQL 200 VU** (`after_gql200`) | 48.71s | 6,448 | **141.27 orders/s** (`565.1 req/s`) | **0 / 25,792 (0%)** | 107.99s | 202.61s (4.16c) | **109.5 MB** | 0.0 MB | **16.7 CPU-ms / order** |
| **gRPC 200 VU** (`after_grpc200`) | 48.20s | 13,525 | **296.92 orders/s** | **0** | 101.76s | 197.38s (4.09c) | **91.5 MB** | 0.0 MB | **7.5 CPU-ms / order** |
| **Flash Sale 200 VU / 100 stock** (`after_flash`) | 5.56s | **100** (+100 rejected) | 40.37 orders/s | **0 / 800 (0%)** | 2.84s | 9.57s (1.72c) | **104.5 MB** | 0.0 MB | **0 oversell** |
| **GraphQL 3,000 VU** (`after_gql3k`) | 98.62s | 12,737 | **133.05 orders/s** | **0 / 53,127 (0%)** | 243.76s | 417.87s (4.24c) | **370.6 MB** | 0.0 MB | **19.1 CPU-ms / order** |
| **GraphQL 10,000 VU** (`after_gql10k`) | 113.79s | 10,112 | **92.05 orders/s** | **0 / 59,376 (0%)** | 280.53s | 450.39s (3.96c) | **984.0 MB** | 0.0 MB | **27.7 CPU-ms / order** |

### Latency (k6, `after_*`)

| Scenario | Req p50 | Req p90 | Req p95 | Full Purchase p50 | Full Purchase p95 |
|---|---:|---:|---:|---:|---:|
| `after_gql200` | 295.3ms | 622.8ms | 682.9ms | 1,319ms | 1,867ms |
| `after_grpc200` | 153.8ms | 447.3ms | 476.9ms | 642ms | 821ms |
| `after_flash` | 366.1ms | 1,606.9ms | 1,617.1ms | 1,601ms (complete) | 1,624ms (complete) |
| `after_gql10k` | 8,224.9ms | 25,592.5ms | 26,089.4ms | 32,686ms | 65,626ms |

### Earlier 1.5-core Postgres baseline (`bench_*`, pre-turbo)

Raw files: `bench/results/bench_{200,10k}_{k6,telemetry}.json`.

| Scenario | Wall | Orders Completed | Throughput | HTTP Errors | Rust CPU | PG CPU (avg cores) | Rust Peak RSS | Notes |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| `bench_200` (1.5c PG) | 60.23s | 400 | 7.00 orders/s | 0 / 1,600 (0%) | 37.06s | 86.56s (1.44c) | 110.3 MB | PG throttled at 100% of 1.5c cap |
| `bench_10k` (1.5c PG) | 115.06s | 0 | — | 10,811 / 10,835 timeouts | 112.35s | 166.50s (1.45c) | 966.2 MB | PG 1.5c saturated on initial burst |

**What this proves (honestly):**
- On **4-step ACID writes**, PostgreSQL accounts for ~65–70% of total CPU time (`202.61s` PG vs `107.99s` Rust on `after_gql200`).
- With the `after_*` optimizations (`L1 hot_cache`, single-txn `checkoutCreate`, `add_lines_rich_in`), **10,000 concurrent GraphQL VUs completed 10,112 full orders with `0 / 59,376` HTTP errors and `0.0 MB` swap**.
- On **Flash Sale contention** (200 buyers racing for 100 stock), **exactly 100 orders minted, 100 cleanly rejected with insufficient stock, 0 HTTP errors, 0 oversell**.
- No head-to-head Django Saleor write-path run is recorded here yet — only the Sept 2026 read-path head-to-head (`~20×` throughput / `~19×` latency) is a direct measured comparison.

Repro scripts: `bench/run_after.sh`, `bench/run_10k.sh`, `bench/k6-purchase-3k.js`, `bench/k6-purchase-10k.js`, `bench/k6-flash-sale.js`, `bench/k6-grpc-purchase.js`, `bench/monitor.py`.

---

## Honest limits

- Write-path benchmarks above run **without** a Django Saleor container side-by-side in the same JSON run; only the Sept 2026 catalog read (`bench/h2h-graphql.js`) is a direct head-to-head comparison.
- Single-machine measurements (k6, Rust server, and Postgres share one laptop CPU/RAM).
- The 2 spike errors (0.002%) in the Sept 2026 gRPC read spike were pool timeouts at 1000 concurrent connections.
- On writes, throughput is primarily **PostgreSQL-bound** (65–70% of CPU time), which is where you want the bottleneck.

## Targets (Phase 2)

| Metric | Now | Target |
|---|---|---|
| catalog p99 (20 conn) | 6.7ms | < 5ms |
| sustained rps | ~5.4k | 20k+ (batching + read replicas) |
| RSS @ 1k conns | 101MB | < 256MB |
| spike errors | 0.002% (pool timeouts @1000 conn) | pool autosizing |
| Django head-to-head | — | published, win or lose |

## Observability (Phase 2)

- Every RPC emits a trace span (`TraceLayer::new_for_grpc`) and Prometheus
  metrics: `grpc_requests_total{service,method}`,
  `grpc_request_duration_seconds{service,method}` (with quantiles).
- Scrape: `RUSTIFY_METRICS_ADDR` (default `127.0.0.1:9000`).
- Honest limit: tonic puts the RPC status in trailers, so the tower layer
  labels transport-level signals only — business errors stay explicit in
  each response's `errors` field.

## Docker (Phase 2)

- `docker build -t saleor-rustify .` → **busybox:glibc + stripped binary**
  (was 23.6MB before wasmtime/aws-lc/codegen deps; current image tracks the
  60.5MB LTO binary — rebuild with `docker build` to get the current figure).
- `docker compose up --build` → Postgres + server (:50051 gRPC, :9000 metrics)
- The DB starts empty; restore Saleor data with `./scripts/db.sh restore <dump>`
  or run `migrate` + `populatedb` from saleor-core.

## Backup / restore

- `./scripts/db.sh backup [name]` → `backups/*.dump` (custom format, verified 780K roundtrip)
- `./scripts/db.sh restore <dump>` → drop + recreate + `pg_restore` (validated on a scratch DB: 52 orders back)
- The live DB is reached over TCP (`PGHOST`/`PGPORT`, default `127.0.0.1:5434`).

## Reproduce

```bash
cargo build --release -p saleor-rustify-server --bin saleor-rustify-server --example bench
./target/release/saleor-rustify-server &          # needs RUSTIFY_DATABASE_URL
./target/release/examples/bench load 200 20
./target/release/examples/bench spike 1000 20
k6 run bench/k6-grpc.js                     # 200 VU load, p99<50ms threshold
K6_SCENARIO=spike k6 run bench/k6-grpc.js   # 1000 VU spike
```
