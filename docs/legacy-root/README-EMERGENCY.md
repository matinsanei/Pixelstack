# README-EMERGENCY.md — PostgreSQL Failover Runbook

**Apply when:** `postgres-primary` is dead/broken and writes are failing
(`GET /health` → `503`, checkout/cart/login errors in `custom-api` logs).

**Scope:** single-node Docker stack — PgBouncer + `postgres-primary` +
`postgres-replica-N` (streaming). Manual failover (no repmgr/Patroni).

---

## 1. Confirm the outage (30 seconds)

```bash
./pixelstack database failover status
curl -s http://localhost:3000/health | head -c 400
docker logs pixelstack_custom_api --since 2m | grep -iE 'error|unhealthy|ECONN' | tail
```

Expected when primary is down:
- `postgres-primary` shows **stopped** or **not found**
- `/health` → `503` with a DB connection error
- reads may still work (replicas), writes fail

## 2. Promote a replica to primary (2 minutes)

```bash
# Quick way (uses the newest replica index you pass):
./pixelstack database failover promote 1

# Or, from anywhere in the repo:
bash scripts/failover-promote.sh 1
```

The script does **everything automatically**:
1. Preflight — checks the replica is running and caught up (warns if it has un-replayed WAL)
2. Stops the old primary
3. `pg_ctl promote` on the replica
4. **Repoints** the `postgres-primary` hostname → promoted replica
   (Docker network alias swap — no config file editing, no PgBouncer.ini change)
5. Restarts PgBouncer (+ optionally `custom-api`, `strapi-enterprise`, `artemis-api`, `saleor-api`)
6. Verifies writes with a temp-table probe

Verify afterwards:

```bash
./pixelstack database failover status   # the promoted node shows "Primary"
curl -s http://localhost:3000/health | python3 -m json.tool
```

## 3. Restore the old primary as a replica (only after promotion)

> **Do NOT just `docker compose up -d postgres-primary`** — it will start
> **two primaries** (split-brain) and break everything.

The old primary's data directory is now **ahead of** the new primary. You must
**rewind** it before it can rejoin as a replica:

```bash
# 1. Start the old primary container attached to the network but AS a standby.
#    On a fresh-ish data dir the replica-entrypoint handles this, but for a
#    real old-primary rewind use pg_rewind (manual, per docs):
docker compose up -d postgres-primary

# 2. It will come up standalone. To re-join as a replica, wipe and re-base:
docker compose stop postgres-primary
docker compose rm -f postgres-primary
docker volume rm pixelstack_postgres_primary_data   # ⚠️ destroys old primary data
./pixelstack up                                     # re-runs pg_basebackup from new primary
```

> **If you want to KEEP the old primary's data** (e.g. no data loss risk),
> do **not** delete the volume — instead: attach it to the network, run
> `pg_ctl promote` on it is WRONG (would split-brain). The correct path is
> `pg_rewind` against the new primary. This is a manual, careful operation —
> get help before doing it in production.

## 4. Optional: make a real replica afterwards

If you promoted `postgres-replica-1`, you now have **no read replica**.
Re-add one when convenient:

```bash
./pixelstack database replica add 2
```

## 5. Definitions & expectations

| Scenario | Outcome | Notes |
| :--- | :--- | :--- |
| Primary process crash | Writes fail; reads keep working | Promote via this runbook |
| Primary + server host dies | **Everything** down | Single-node limit; needs multi-node/K8s |
| Brief primary restart (< ~10s) | Self-heals | `drizzle.ts` retries (3×, backoff) |
| Replica death | Reads auto-skip it | `drizzle.ts` circuit breaker (F3) |

## 6. RTO/RPO expectations

- **RTO (recovery time):** ~2–3 minutes with this runbook (promote + repoint +
  pgbouncer restart + dependent-service restart).
- **RPO (data loss):** up to the un-replayed WAL of the promoted replica at the
  moment of failure (0 bytes = fully caught up). The script warns if the replica
  has un-replayed WAL before promoting.

## 7. Files

| File | Purpose |
| :--- | :--- |
| `scripts/failover-promote.sh` | Promote + repoint script (CLI + standalone) |
| `lib/commands/database.sh` | `failover status / simulate / promote`, `replica add` |
| `database-infrastructure/pgbouncer/pgbouncer.ini` | PgBouncer → `postgres-primary` (unchanged by failover) |
| `DATABASE-HA-AUDIT.md` | Full HA audit & gap status (F1–F9) |