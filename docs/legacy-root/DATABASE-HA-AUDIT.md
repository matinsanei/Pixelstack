# Database HA & Development Gaps — Audit

Status of the PostgreSQL layer on the production server (`158.255.74.54`, single-node Docker stack) as discovered during chaos testing and inspection on 2026-08-17.

## Current Architecture (as-is)

```
┌─ WRITE path ──────────────────────────────┐
│  Custom API  db pool → PgBouncer (6432)   │
│       → postgres-primary (5432)           │
│       (retry ×3 on transient connect)     │
└───────────────────────────────────────────┘
┌─ READ path ───────────────────────────────┐
│  Custom API  readDb pool (circuit breaker)│
│       → postgres-replica-1 (streaming)    │
│       → postgres-replica-2 (REPLICA_COUNT │
│          >= 2, profile-gated)             │
│  fallback → primary pool when none up     │
└───────────────────────────────────────────┘
Replication: vanilla streaming (postgres:16-alpine), no repmgr/Patroni/pgpool.
```

- `db` (writes) — `src/config/drizzle.ts:41` pool → `DB_HOST=pgbouncer` → primary
- `readDb` (reads) — `src/config/drizzle.ts:335+` circuit-breaker pools → `DB_REPLICA_HOSTS` (env-driven, empty/single/multi)
- Health — `checkDatabaseHealth()` `src/config/drizzle.ts:432+` probes primary + every replica (per-host status)

## Findings

### F1 — No automatic failover (CRITICAL)
- Vanilla streaming replication only; **no repmgr, no Patroni, no pgpool**.
- If `postgres-primary` dies, **writes fail** until a human promotes a replica manually and repoints PgBouncer/API.
- Impact: checkout, cart, auth (all write paths) go down during primary outage.
- Evidence: chaos test — stopping primary produced `{"status":"unhealthy", ... "error":"server login has been failing, cached error: server DNS lookup failed"}` on `/health`; writes confirmed broken.
- Note: even full HA tooling only helps for *process* failure. Single machine = machine death kills everything; true HA needs multi-node.
- **Status (2026-08-17): PARTIAL — mitigated in code.** `drizzle.ts` now retries primary connections (3 attempts, exponential backoff) so brief PgBouncer/primary restarts recover without manual action, and reads keep serving from replicas while the primary is down. True automatic failover (repmgr/Patroni) still not deployed.

### F2 — replica-2 is dead / stale (HIGH)
- `pixelstack_postgres_replica_2` is in recovery (`pg_is_in_recovery()=t`) but `pg_stat_wal_receiver` is **empty** — not receiving WAL, replication broken/stale.
- Running API container has `replicaCount: 1` — the container was started with `DB_REPLICA_HOSTS=postgres-replica-1` only.
- Server `.env` contains `DB_REPLICA_HOSTS=postgres-replica-1,postgres-replica-2` — **config drift** between `.env` and the running container.
- Impact: the "2 replicas" promise is really 1 working replica. No redundancy for the read path.
- **Status (2026-08-17): FIXED in code.** Replica count is now env-driven: `REPLICA_COUNT=1` (default) starts only `postgres-replica-1`; `REPLICA_COUNT=2` also starts `postgres-replica-2` via the `replica-2` compose profile. `docker-compose.yml` no longer hardcodes `DB_REPLICA_HOSTS` — it reads `DB_REPLICA_HOSTS` from `.env` (empty/single/multi). Server still needs: align `.env` (`REPLICA_COUNT=1`, `DB_REPLICA_HOSTS=postgres-replica-1`) and re-deploy.

### F3 — No replica health-based skipping in readDb (HIGH)
- `getNextReplicaPool()` (old `src/config/drizzle.ts:127`) was **pure round-robin** with no health check and no skip of dead pools.
- If a configured replica is down, every Nth read query (one per replica) fails with connection error.
- Impact: a single dead replica takes down ~50% (2-replica config) of read traffic instead of failing over.
- **Status (2026-08-17): FIXED in code.** Per-replica circuit breaker in `drizzle.ts`: replicas are marked UNHEALTHY on connect failure / pool error, a background prober (10s) re-checks them and re-adds recovered replicas, and `getNextReplicaPool()` round-robins only over healthy replicas — falling back to the primary pool when none are healthy. Configurable via `REPLICA_PROBE_INTERVAL_MS`, `REPLICA_CONNECT_ATTEMPTS`.

### F4 — Health check does not see replicas (MEDIUM)
- `checkDatabaseHealth()` only queries the primary `pool`. Replica lag and replica availability are invisible in `/health`.
- Impact: degraded/missing replica goes unnoticed; ops blind spot.
- **Status (2026-08-17): FIXED in code.** `checkDatabaseHealth()` now probes primary + every replica in parallel and returns `replicas[]` with per-host `healthy`, `error`, `latencyMs`, `circuitOpen`.

### F5 — PgBouncer caches backend failures (MEDIUM)
- After the primary went down, error surfaced as `server login has been failing, cached error: server DNS lookup failed (server_login_retry)`.
- PgBouncer retains cached failure state for a period even after the backend recovers.
- Impact: recovery may lag behind actual primary availability; needs awareness/retry tuning.
- **Status (2026-08-17): FIXED in code.** `withConnectRetry` retries exactly these transient errors (`server DNS lookup failed`, `server login has been failing`, `cached error`, ECONNREFUSED, etc.) on the primary pool (3 attempts) and replica pools (2 attempts). Reads during the failure window continue from replicas.

### F6 — Web frontend binding instability (HIGH — separate from DB)
- Next.js (PM2 cluster, `-i 4`) bound to `172.18.0.11:3000` instead of `0.0.0.0`; internal probes to `localhost:3000` failed with `fetch failed`.
- Public site went down (HTTP 000) while `docker ps` showed the container "healthy".
- Recovered only by full `docker compose down && up -d`.
- Log shows `✓ Ready in 0ms` for all workers — Next.js reported ready before actually serving.
- Impact: silent site outage; container healthcheck does not reflect HTTP readiness. Needs an HTTP-based readiness check + binding `0.0.0.0`.

### F7 — Read/write split is convention, not enforcement (MEDIUM)
- Correctness depends on every developer using `db` for writes and `readDb` for reads.
- A misplaced `readDb` write (or a write-after-read freshness expectation on replica) silently breaks, because the replica is async and may lag.
- Impact: subtle consistency bugs; no lint/guard prevents it.
- **Status (2026-08-17): FIXED in code.** `readDb` now throws a clear error on `insert`/`update`/`delete` (`src/config/drizzle.ts`). Documented in `README.md`.

### F8 — Materialized views live only on custom side (MEDIUM)
- `product_details_view`, `products_search_view` are custom, refreshed by Custom API on Saleor webhook.
- On the replica the data can be arbitrarily stale until refresh; no staleness guard on reads.
- Impact: catalog reads may be out of date under write bursts.
- **Status (2026-08-17): NO CODE CHANGE NEEDED.** Investigation shows both views are created *and* refreshed in the **Saleor database** (`saleor-init.ts` → `SALEOR_DB_URL_WRITE`) and read through `saleorDb` — the same Saleor primary DB that refreshes them. There is no pixelstack-replica read path for these views, so staleness is bounded only by the webhook/refresh cadence, not replication lag. Documented in `README.md`.

### F9 — Backup exists but restore untested (MEDIUM)
- `pixelstack_postgres_backup` container present; user took a manual full backup before chaos testing.
- No verified restore drill; no RPO/RTO documented.
- Impact: backups may not be restorable when actually needed.

## What Works Well

- Clean read/write pool split (`db` vs `readDb`) in `drizzle.ts`.
- PgBouncer in transaction mode — `FOR UPDATE` correctness inside transactions.
- Primary pool exhaustion monitoring (`src/config/drizzle.ts:211`).
- Per-replica circuit breaker + background prober + primary-connect retry (2026-08-17).
- Replica-1 streaming is caught up (lag ≈ 0 during idle; 6-minute reading earlier was time-since-last-xact, not backlog).
- Graceful shutdown of pools (`shutdownPools`).
- Backup container exists.

## Recommended Roadmap (priority)

Implemented 2026-08-17 (in code, not yet deployed): items 2, 3, 5 partial (primary retry), the config-drift side of item 1 (env-driven replica count), plus F7 (readDb write guard).

| # | Action | Severity | Effort | Status |
|---|--------|----------|--------|--------|
| 1 | Fix replica-2: restart + reconnect streaming to primary; align `.env` with container (`REPLICA_COUNT=1`, `DB_REPLICA_HOSTS=postgres-replica-1`) + re-deploy | HIGH | ~30 min | **Deploy pending** (code done) |
| 2 | Health-based skip of dead replica pools in `readDb` | HIGH | small | ✅ done |
| 3 | Add replica lag/availability to `/health` | MEDIUM | small | ✅ done |
| 4 | Write a manual failover runbook + promote/repoint script (`pg_ctl promote` → update PgBouncer/API → verify) | HIGH | ~1 h | ✅ done — `README-EMERGENCY.md` + `scripts/failover-promote.sh` + `pixelstack database failover promote` |
| 5 | HTTP readiness probe for web-frontend + bind `0.0.0.0` | HIGH | small | pending |
| 6 | Restore drill from the backup container; document RPO/RTO | MEDIUM | ~1 h | pending |
| 7 | Optional: repmgr for automatic failover (needs testing, ~1-2 days) | LOW (early-stage) | large | pending |
| 8 | Optional: multi-node deployment for true HA (Patroni + etcd) | LOW (early-stage) | very large | pending |

## Key Files

- `platform/apps/api/src/config/drizzle.ts` — pools, readDb round-robin, health
- `platform/apps/api/src/db/` — schema, migrations, self-heal
- `docker-compose.yml` — postgres-primary / replica-1 / replica-2 / pgbouncer definitions
- `.env` (server) — `DB_REPLICA_HOSTS` drift vs running container
- `database-infrastructure/postgres/config/*.conf`, `scripts/replica-entrypoint.sh` — replication setup