# PixelStack API (BFF)

The custom Backend-for-Frontend (BFF) and orchestration layer of PixelStack Enterprise & Artemify.
One Express service that fronts the Saleor-Rust commerce engine, the Artemis / Social-Rust content
engine, and its own PostgreSQL-backed data platform, with a hardened
caching, rate-limiting, and payments path in between.

Node.js 20, TypeScript + Drizzle ORM, PostgreSQL 16 (primary + replica via PgBouncer),
Redis 7. Runs as a multi-worker Node.js cluster.

## Architecture

```
web   :3001 ──┐
hub   :3002 ──┼─> api :3000 ──┬─> postgres-primary  (writes,  PgBouncer :6432)
admin :5174 ──┘               ├─> postgres-replica  (reads,   direct)
                              ├─> redis             (L2 cache, pubsub, rate limit)
                              ├─> saleor-rust :8000 (Rust commerce core, circuit-broken)
                              └─> artemis :3100     (server-driven component schemas)
```

## Surface map

| Layer | Path | Purpose |
|---|---|---|
| Identity | api/auth | Register, login, phone OTP, magic link, session/JWT pair |
| Cache | api/cache-monitoring | Prometheus export, health, dashboard |
| Catalog | seo / suggestions / reviews / product details | Facets-driven catalog surfaces |
| Payment | api/payment/gateways | ZarinPal gateway + reconciliation cron with dead-letter |
| Logistics | services/logistics | Amadast city mapper, Postex provider |
| Social | (social runtime) | Feed, messages, reactions, realtime wake-ups |

## Data access rules

Drizzle ORM with dual pools - never leak a pool across its intent:

```ts
import { db, readDb } from '../config/drizzle';
// Writes  -> PgBouncer transaction pool  -> primary
await db.insert(orders).values(payload);
// Reads   -> replica pool, skip PgBouncer
const rows = await readDb.select().from(orders).where(eq(orders.status, 'paid'));
```

- All tables store timestamps as `text`; record `.toISOString()`, serialize
  objects explicitly.
- `FOR UPDATE` rows only inside `db.transaction()` - PgBouncer in
  transaction mode pins a connection per transaction, never per query.
- Materialized views (`product_details_view`, `products_search_view`) are
  maintained by this service; drop them before any Saleor upgrade.

## Resilience

Every Saleor call must carry the full guard set (see `saleor.client.js`):
10s `AbortController` timeout, circuit breaker (5 consecutive failures
opens 60s), and bounded retries with backoff. Rate limiting runs an atomic
Lua script; the OAuth path validates tokens with a 5-minute tokeninfo cache
and certificate-fetch error detection before falling back.

## Getting started

```bash
pnpm install
cp .env.example .env      # never commit .env - it stays on the machine
pnpm db:migrate           # apply Drizzle migrations
pnpm dev                  # tsx watch, hot reload on :3000
```

| Command | Purpose |
|---|---|
| `pnpm build` | `tsc` + `tsc-alias` into `dist/` |
| `pnpm start` | production server from `dist/` |
| `pnpm type-check` | strict TS pass |
| `pnpm test` | vitest suite |
| `pnpm db:generate` | generate Drizzle migrations |

Configuration reference lives in `.env.example`; runtime secrets are
injected by the orchestrating compose stack and are never tracked in git.

## Conventions

- English-only code comments, logs, and admin UI strings.
- Comments explain why, not what; no decorative banners.
- Any new external call gets timeout + breaker + retry, no exceptions.

## License

Proprietary - all rights reserved. Access requires PixelStack Labs
membership; see the org-level license agreement.
