# CLAUDE.md

This file provides guidance to Claude Code when working in this repository.

---

## Project Overview

PixelStack **Enterprise** — digital platform for **قائم پلاست (Ghaem Plastic)** / عملیات فیناکو. Real B2B/B2C e-commerce with full checkout, payment gateway (ZarinPal), SMS, and server-driven UI via Artemis.

Architecture: Multi-container Docker Compose stack on a single server (~8GB RAM, 4 vCPU).

---

## Core Services

| Service | Location | Runtime | Port | Purpose |
|---------|----------|---------|------|---------|
| **Custom API** | `platform/apps/api` | Node.js/Express cluster (2 workers) | `:3000` | BFF orchestrator. Drizzle ORM, dual PostgreSQL pools (`db` → PgBouncer w, `readDb` → replica r) |
| **Web Frontend** | `platform/apps/web` | Next.js 16 App Router | `:3001` | Storefront. Route groups `(main)` + `(auth)` |
| **Admin Panel** | `platform/apps/admin-vip` | React/Vite | `:4028` | Dark-only, English text |
| **Strapi CMS** | `cms-enterprise/` | Strapi (production: `strapi build` + `strapi start`) | `:1337` | Content & layout authoring. Never `strapi develop` |
| **Artemis** | `cms-middleware/` | Node + tsx | `:3100` | Server-driven UI. Pre-transpiled React components executed via `new Function()` in browser |
| **Saleor** | `saleor-core/` | Python/Django + Celery | `:8000` | Commerce engine. GraphQL API, own PostgreSQL `saleor-db` + `saleor-redis` |

### Infrastructure
PostgreSQL 16 (primary + replica), Redis 7, MinIO S3, Traefik, HAProxy, Varnish, NGINX.

### Data Flow

```
Browser → Traefik :443 → HAProxy → Varnish → NGINX → web-frontend (:3001)
                                                           ↓
                                                  Custom API (:3000)
                                                  ↙         ↘
                                            Strapi CMS    Saleor GraphQL
                                                  ↘         ↙
                                             Layout enrichment
                                                  ↓
                                            Artemis API (:3100)
                                       (fetches pre-transpiled component code)
```

**Server-Driven UI:** Strapi defines layouts → Custom API enriches with Saleor product data + Artemis component code → Next.js renders via `COMPONENT_MAP` (`src/modules/cms/registry/ComponentMap.tsx`).

**Artemis blocks:** `componentId` + props. Layout Enricher fetches transpiled React code from Artemis API. Client-side `ArtemisComponentHost` executes via `new Function()`. Code must be plain `React.createElement` — no JSX, no imports.

---

## E-Commerce (B2B/B2C — Active)

Full commerce flow (NOT removed). All product/cart/checkout/payment pages are live:

| Feature | Implementation |
|---------|---------------|
| Cart | PostgreSQL JSONB with `FOR UPDATE` locks |
| Checkout | 4-step: address → phone OTP → delivery → payment |
| Payment | ZarinPal gateway. `SELECT ... FOR UPDATE` on all critical paths |
| Reconciliation | Cron job every 5min. Dead-letter table. Admin dashboard |
| Saleor integration | GraphQL via BFF. Circuit breaker (5 failures → 60s open), 10s timeout, 3 retries with exponential backoff |
| Race conditions | All covered: cart merge, double checkout, callback TOCTOU, refund race. See `pixelstack-launch-checklist.md` |

### Saleor Notes
- **Admin token**: Created via `mutation { tokenCreate }` after `populatedb --createsuperuser`
- **Webhook**: `POST /api/webhooks/saleor/product` for cache invalidation (internal network, no HMAC verify)
- **Webhook secret**: `SALEOR_WEBHOOK_SECRET`
- **Known issue**: `req.body.product.slug` may be undefined in some payloads
- **Materialized views** (`product_details_view`, `products_search_view`): Custom, maintained by Custom API. `REFRESH MATERIALIZED VIEW` on webhook. Must DROP before Saleor upgrade.

---

## Load Testing & Performance

| Scenario | Concurrent Users | Target | Status |
|----------|----------------|--------|--------|
| Homepage | 500 | < 2s response | Planned (k6) |
| Product search | 300 | < 1s response | Planned |
| Checkout | 200 | > 99% success | Planned |
| Concurrent API | 1000 | No crash | Planned |

### Cache Chain (6 layers)
1. L1 NodeCache (60s) → L2 Redis (600s) → Layout Redis (600s) → Next.js ISR (`s-maxage=300, stale-while-revalidate=3600`) → Varnish (5min) → browser

### Key Performance Rules
- All Saleor fetch calls must have 10s `AbortController` timeout
- Circuit breaker: 5 consecutive failures → 60s open state
- Rate limiter uses atomic Lua script (not TOCTOU two-step)
- PgBouncer in `transaction` mode — `FOR UPDATE` must be inside `db.transaction()` (same connection)
- `UV_THREADPOOL_SIZE=128`, `NODE_OPTIONS=--max-old-space-size=4096`

---

## Observability

**Not configured.** No Jaeger, no OpenTelemetry, no Prometheus/Grafana. Monitoring is:

- **Health checks**: `GET /health` on each service
- **Reconciliation dashboard**: `GET /api/reconciliation`
- **Connection pool logging**: Pool wait events logged
- **Rate limiter alerts**: Lua script failures logged

---

## Development Commands

All commands run from within the relevant app directory using **pnpm**.

### Web Frontend (`platform/apps/web`)
```bash
pnpm dev          # Next.js dev server :3001 (Turbopack)
pnpm build        # Production build
pnpm lint         # ESLint via next lint
```

### Custom API (`platform/apps/api`)
```bash
pnpm dev          # tsx watch (hot reload)
pnpm build        # tsc + tsc-alias → dist/
pnpm start        # node dist/server.js
pnpm type-check   # tsc --noEmit
pnpm test         # vitest run
pnpm db:generate  # drizzle-kit generate
pnpm db:push      # drizzle-kit push
pnpm db:migrate   # tsx src/db/migrate.ts
```

### Artemis (`cms-middleware/`)
```bash
pnpm dev:api      # Artemis API only
pnpm test:run     # vitest run
pnpm test:e2e     # Playwright
```

### Infrastructure (repo root)
```bash
./pixelstack up              # Start full stack (loads .env + .env.resources)
./pixelstack up --build web  # Rebuild and start web
./pixelstack status          # Container health overview
./pixelstack logs custom-api # Stream logs
./pixelstack doctor          # System health check
./pixelstack resources regen 85  # Regenerate CPU/RAM at 85% utilization
```

### Mobile toolchain (native Android, artemify-android)

Persistent toolchain lives at `~/.artemify-toolchain` (~750 MB) — survives `/tmp` wipes. If the symlink is gone (fresh session), restore it first:

```bash
mkdir -p /tmp/opencode && ln -sfn ~/.artemify-toolchain /tmp/opencode/toolchain
```

Build + sign + install flow:

```bash
export JAVA_HOME=/tmp/opencode/toolchain/jdk
/tmp/opencode/toolchain/gradle/bin/gradle -p native-android assembleRelease   # build online (no --offline)
/tmp/opencode/toolchain/android-sdk/build-tools/34.0.0/zipalign -f 4 app/build/outputs/apk/release/app-release-unsigned.apk /tmp/opencode/app-release-aligned.apk
/tmp/opencode/toolchain/android-sdk/build-tools/34.0.0/apksigner sign \
  --ks ~/.android/debug.keystore --ks-pass pass:android --ks-key-alias androiddebugkey --ks-key-pass pass:android \
  /tmp/opencode/app-release-aligned.apk   # outputs /tmp/opencode/app-release-aligned.apk
adb -s d027725e install -r /tmp/opencode/app-release-aligned.apk
```

- `local.properties` points `sdk.dir` at `~/.artemify-toolchain/android-sdk`; licenses are pre-accepted (`licenses/`).
- `.java` build assets (aapt2/R8) resolve from Gradle caches in `~/.gradle`; no re-download needed.
- Toolchain pieces were fetched from `dl.google.com` (Google repository downloads) — if blocked again, web.archive.org mirrors `build-tools_r34-linux.zip` and `platform-34-ext7_r02.zip` work.

---

## Architecture: Database Access

**Drizzle ORM** with dual pools:
```typescript
import { db, readDb } from '../config/drizzle.js';

// Writes → PgBouncer :6432 → postgres-primary
await db.insert(orders).values({...});

// Reads → postgres-replica (bypasses PgBouncer)
const list = await readDb.select().from(orders).where(...);
```

Never send writes to `readDb`. Never use readDb for write-after-read freshness.

All tables use `text` columns for timestamps — write with `.toISOString()`, objects with `JSON.stringify()`.

---

## Architecture: Next.js Frontend

- **App Router**: `(main)` for storefront, `(auth)` for login/register
- **CMS block registry**: `src/modules/cms/registry/ComponentMap.tsx` — static imports only (no `next/dynamic`, causes double-render mobile bug)
- **Image loader** (`src/lib/image-loader.ts`): returns `src` unchanged (bypasses Next.js SSRF protection)
- **Fonts**: Inter + Estedad Variable, referenced via Tailwind CSS variables

---

## Key Configuration Files

| File | Purpose |
|------|---------|
| `.env` | All secrets — never commit |
| `.env.resources` | Auto-generated CPU/RAM limits |
| `docker-compose.override.yml` | Dev overrides (rename for prod) |
| `component-populate-config.json` | Strapi block → Saleor population strategies |
| `cms-enterprise/config/plugins.js` | Strapi MinIO S3 upload provider |
| `cms-enterprise/config/middlewares.js` | Strapi CSP (must include MinIO domain in `img-src`) |

---

## Service URLs

| Service | URL |
|---------|-----|
| Web Storefront | https://pixelstack.cloud |
| Custom API | https://api.pixelstack.cloud |
| Strapi CMS | https://cms.pixelstack.cloud/admin |
| Saleor GraphQL | https://api-saleor.pixelstack.cloud/graphql/ |
| Admin Panel | https://admin.pixelstack.cloud |
| Artemis | https://artemis.pixelstack.cloud |
| Media (MinIO) | https://media.pixelstack.cloud |
| Traefik Dashboard | http://localhost:8089/dashboard/ |

---

## Project Rules

- **Never touch the Lite version.** `pixelstack-lite/` is a separate, standalone project. Do not modify, sync, deploy, or migrate anything to/from it under any circumstances.
- **Never sync or overwrite the root `CLAUDE.md`.** This file is the canonical, hand-maintained guidance for this repo. Do not regenerate, sync, copy, or overwrite it for any reason.
- **Never commit or push without explicit user permission.** Always ask first.
- **English-only code and UI text in CMS blocks.** No Persian/Farsi in blocks.
- **No emojis in UI text.** Use lucide React icon components instead.
- **Admin panel text must be English.** All UI text, labels, descriptions in English.
- **ComponentMap MUST use static imports.** No `next/dynamic()` for CMS block imports.
- **Never touch cms-enterprise folder for schema changes.** Use admin panel Content-Type Builder.
- **Strapi always production mode.** `strapi build` + `strapi start`, never `strapi develop`.
- **Never use `docker volume prune -f`.** Only `docker compose down` for cleanup.
- **Always use `docker compose up -d --build`** (not `docker build -t` then `docker compose up -d`).
- **NPM_CONFIG_REGISTRY**: Set in all Dockerfiles for Nexus proxy. Also `RUN pnpm config set registry` for pnpm.

---

## Deployment Checklist

Before deploying, review:
- `pixelstack-launch-checklist.md` (56 items, 43 verified fixed, 13 manual test/ops)
- `docs/PRE-DEPLOYMENT-CHECKLIST.md` (concurrency, race conditions, FOR UPDATE patterns)
- `docs/ROADMAP-FINACO.md` (8-week timeline)

### Bootstrapping Order
1. `docker compose up -d` (infra + services start)
2. Strapi `/admin` → register first admin → Settings → API Tokens → `STRAPI_API_TOKEN`
3. Saleor auto-creates superadmin via `populatedb` → get GraphQL token via `mutation { tokenCreate }` → `SALEOR_ADMIN_AUTH_TOKEN`
4. `docker compose up -d` (Custom API restarts with tokens)

---

## Known Gotchas

1. **PgBouncer transaction mode** — `FOR UPDATE` only works inside `db.transaction()`. Never do lock-then-write across separate pool connections.
2. **Saleor webhook payload** — `product.slug` may be undefined. Don't rely on it.
3. **Saleor IP filter** — Set `HTTP_IP_FILTER_ENABLED=false` in docker-compose for saleor-api/saleor-worker (blocks internal Docker IPs by default).
4. **Materialized views** — Custom, not managed by Saleor. Must `DROP` before Saleor upgrades.
5. **Saleor upgrade** — Migrations run automatically on container start. Version pinned to `3.23.20`.
6. **Artemis API runs via `tsx`** — no type-checking at runtime. TS errors won't block unless syntax error.
7. **Admin panel login** — Path is `/login`.
8. **All Saleor fetch calls** must have timeout, circuit breaker, and retry logic. See `saleor-client.ts`.
9. **Auth/Navigation Loops** — Never cache `null` or invalid server sessions in `getServerSession`. Be extremely careful with `useEffect` auto-redirects combined with `searchParams.get('reason')`; always use a `useRef` (e.g. `hasCheckedBounce`) to ensure server-bounce clearance only runs ONCE on mount, preventing destructive infinite refresh loops upon successful client-side login.
