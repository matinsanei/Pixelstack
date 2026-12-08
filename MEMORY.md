# MEMORY.md — Institutional Knowledge for Future Agents

> Read this before touching migrations, the boot path, tests, or deploys.
> Updated: 2026-10-15. Language: English (by operator order).

---

## 1. The Boot Migrator (`platform/apps/api/src/db/`)

### Architecture: convergent, from-scratch, every boot
- `migrate.ts` is a **custom convergent runner**, NOT drizzle's `migrate()`.
  Drizzle's migrator was removed because its wall-clock high-water mark
  (`when > MAX(created_at)`) silently skipped migrations twice (Oct 2026).
- `migrate-plan.ts` holds the pure contract (unit-tested):
  - `splitStatements()` — splits on `--> statement-breakpoint`.
  - `classifyStatement()` — DDL / DROP / DML / OTHER (leading `--` skipped).
  - `isToleratedError(code, kind)` — "already exists" codes are convergence
    noise: `42P07, 42701, 42710, 42723, 42P06` on DDL; plus `42P01` on DROP
    (already dropped = converged) and `23505` on INSERT (seed row present).
    Everything else fails LOUD with file + statement index.
  - `hashFileContent()` / `folderFingerprint()` — sha256 content addressing.
- Runtime behavior per boot:
  1. Single pooled client, `statement_timeout = 0`.
  2. Leadership via **row lock** (`SELECT … FOR UPDATE NOWAIT` on
     `drizzle._migrate_lock`), bounded 10-min poll with log lines.
     NEVER `pg_advisory_lock` (see §4).
  3. Whole folder applies inside **ONE transaction** (atomic run).
  4. Fingerprint fast-path: if `drizzle._meta.schema_fingerprint` matches,
     boot is O(1) — zero statements run.
  5. Otherwise each journal entry runs in idx order unless its exact
     content-hash is journaled; DDL noise absorbed, DML strict.
  6. Seeds (`seedRoles`, `backfillUserRoles`) run every boot regardless.
- Journal `when` timestamps are **informational only**. Nothing compares them.

### Rules for writing migrations
- Forward-only. Never edit an applied `.sql` file's DDL semantics; if you
  must, know the runner will re-apply it tolerantly (safe for DDL, strict
  for DML — a changed seed INSERT will fail loud on conflict unless it is
  idempotent, which is why all seeds use `ON CONFLICT DO NOTHING` or
  `WHERE NOT EXISTS`).
- Seed/data statements MUST be idempotent (see `0028, 0031, 0033, 0035,
  0036` for the pattern; `0053`'s UPDATE is naturally idempotent).
- No `CONCURRENTLY` / `VACUUM` in migration files (they cannot run inside
  the runner's transaction). Grep before adding.
- Keep the triple in sync for every migration NNNN:
  `drizzle/NNNN_*.sql` + `drizzle/meta/_journal.json` entry (contiguous idx)
  + `drizzle/meta/NNNN_snapshot.json` (unique id, `prevId` = previous id).
  Best produced by `pnpm db:generate` (works again since the 0055/0056
  collision fix); verify with `pnpm vitest run snapshot-chain journal-order`.
- `drizzle-kit generate` saying "No schema changes" is the proof your
  snapshot matches `schema.ts`.

---

## 2. Incident Log (Oct 2026) — why things are the way they are

1. **Journal high-water poison (idx 32–38).** Entries had future `when`
   (Oct 18–21) while idx 39+ had older whens (Oct 11–14). Drizzle skipped
   everything below the max → half-migrated boots. Fixed once via
   `scripts/reconcile-journal-highwater.sql`; fixed FOREVER by removing
   all `when` comparisons from the boot path.
2. **Stale file hashes.** Old migration files were edited post-apply
   (e.g. `timestamp` → `timestamptz`), so drizzle saw them as unapplied and
   re-ran `0037` → `relation "platform_profiles" already exists` bricked
   a deploy. The tolerant runner absorbs exactly this.
3. **Future `created_at` rows** (`1792600000000`) in
   `drizzle.__drizzle_migrations` from the poison era. Harmless now (never
   compared), left in place deliberately.
4. **Advisory-lock hang (600s+, zero logs).** `pg_advisory_lock` is
   session-scoped; under PgBouncer transaction-pooling the session outlives
   the migrator, so a killed deploy leaked the lock (holder: idle `roles`
   seed session) and every later boot hung silently. Replaced with the
   transaction-scoped row lock (§1). Lesson: **no session-scoped Postgres
   primitives behind PgBouncer** (same reason `FOR UPDATE` must live inside
   `db.transaction()` — see root CLAUDE.md gotchas).
5. **Missing JS import crashed boot.** `handleChangeUsername` was used in
   `auth.routes.js` but never imported; `tsc` skips `.js` files so CI was
   green and prod died with `ReferenceError`. Guarded by
   `src/__tests__/routes-load.test.ts`, which imports route modules at
   test time (proven: fails pre-fix, passes post-fix). Add new route files
   there.
6. **Disk-full pull failure.** A partial image pull left the old image
   running (old crash persisted after "deploy"). Fix was
   `docker builder prune -f` + truncating giant `*-json.log` files.
   TODO: add log rotation (`max-size/max-file`) to compose.

---

## 3. Deploy Runbook (server: `/opt/pixelstack`)

- `.env` on server is **local-only, never git** (`git rm --cached`, in
  `.gitignore`). History still contains leaked secrets → rotate when calm.
- Order: push submodules first (`platform/apps/api`, `platform/apps/web`),
  then root pointer. Push remotes: `pixelstack-platform` (deploy source)
  + `origin`. CI builds GHCR images (`custom-api`, `web-frontend`).
- Server update:
  `git pull && ./scripts/sync-submodules.sh && docker compose pull <svc> && docker compose up -d --force-recreate <svc>`
- Migration `0057` (birth_date + username_changed_at) applies automatically.
- If `custom-api` is unhealthy after pull: check `docker compose logs
  custom-api` for `[migrate] FATAL` (loud, actionable) — never silent now.
- Zombie-session escape hatch (idle migrator holding the lock row):
  find via `pg_stat_activity` + `pg_locks WHERE locktype='advisory'`,
  `SELECT pg_terminate_backend(<pid>)` — safe when all sessions are idle.
- Never `docker volume prune -f`. Never commit `.env`.

## 5. Realtime DM Push (rt.v1, Oct 2026)

Polling (`refetchInterval`) is the FALLBACK, not the transport. True push:
- REST send (text/photo/audio in `social.routes.js`) → `publishDmToRecipient`
  (`realtime-bus.service.js`): mirrors Msg JSON into `rt:outbox:{id}`
  (LPUSH/LTRIM/EXPIRE, same as Rust `outbox_push`) + publishes
  `{"to","frame":{"msg"}}` on `rt:bus` (BusFrame shape in realtime main.rs).
- `pushDmUnlessOnline` gates web-push on `rt:online:{id}` — online users
  get the socket frame only, never a pocket buzz too.
- Web `realtime-client.ts`: ticket → `wss://rt.<domain>/ws` → JSON
  `Connect` in, **binary protobuf** `ServerFrame` out (decoded by hand-rolled
  `rt-proto.ts` — field numbers mirror `realtime.proto`; no protobufjs dep).
  Heartbeat 25s, backoff reconnect + fresh ticket + `after_id` resume.
- Msg/Read/Reaction/Connected frames invalidate React Query caches
  (instant render); thread/convo polls relax when `rtIsLive()`.
- Contract tests: `realtime-bus.test.ts` (API frame keys), `rt-proto.test.ts`
  + `/tmp/verify-rt.mts` pattern (web decoder, no runner in web — verify via
  API's tsx).

## 4. Test Policy
- Full API suite must be green before push (`pnpm vitest run`).
- Broken pre-existing tests are QUARANTINED (removed case + comment with
  date + restore hint), never silently left red. Whole-file removal only
  for unloadable suites (live-DB, broken imports). Restoration source: git.
- New subsystems ship with contract tests (`migrate-plan`, `snapshot-chain`,
  `journal-order`, `platform-identity`, `routes-load`, `username-claim`).
