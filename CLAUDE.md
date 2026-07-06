# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working in this repository.

---

## Platform Overview

PixelStack is a **dual-variant Digital Experience Platform (DXP)**:

| Variant | Target | Architecture | Location |
|---------|--------|--------------|----------|
| **Enterprise** | Technical teams | Multi-container microservices | `platform/`, `cms-enterprise/`, `cms-middleware/` |
| **Lite** | Non-technical users | Single all-in-one Docker container | `pixelstack-lite/` |

Both share the same codebase. Enterprise services live in `platform/`; Lite copies them into `pixelstack-lite/packages/` with adaptations for single-container deployment.

---

## Enterprise — Services

### Core services
- **Custom API** (`platform/apps/api`) — Node.js/TypeScript Express orchestrator. API gateway between frontend, Strapi CMS, and Saleor commerce. Runs as Node.js cluster (4 workers in prod). Drizzle ORM with dual PostgreSQL pools (`db` for writes via PgBouncer, `readDb` for reads via replica).
- **Web Frontend** (`platform/apps/web`) — Next.js 16 storefront. App Router with route groups `(main)` (public) and `(auth)` (login/register). Fetches enriched layouts from Custom API, renders CMS-driven pages.
- **Admin Panel** (`platform/apps/admin-vip`) — React/Vite operational dashboard. Dark-only theme. All text in English.
- **Strapi CMS** (`cms-enterprise/`) — Content and layout authoring. Blocks reference Saleor product IDs. Always production mode (`strapi build` + `strapi start`).
- **Artemis** (`cms-middleware/`) — Visual component development platform. Pre-transpiled React components served at runtime via `new Function()` in browser.

### Infrastructure services
PostgreSQL, Redis, MinIO (S3), NGINX, Traefik, HAProxy, Varnish, Jaeger (OTEL).

### Enterprise data flow

```
Browser → Traefik → HAProxy → Varnish → NGINX → web-frontend (Next.js :3001)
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

**Server-Driven UI:** Strapi defines page layouts as ordered arrays of typed blocks. Custom API fetches layout, enriches product references via Saleor GraphQL, injects Artemis component code. Next.js frontend renders blocks via `COMPONENT_MAP` registry (`src/modules/cms/registry/ComponentMap.tsx`).

**Artemis blocks** differ from static CMS blocks: `componentId` + props. Layout Enricher fetches pre-transpiled React code from Artemis API. Client-side `ArtemisComponentHost` executes via `new Function()`. Component code must be plain `React.createElement` — no JSX, no imports.

---

## PixelStack Lite — Single Container

### What it is
All Enterprise services (Custom API, Web Frontend, Strapi CMS, Artemis API, Admin Panel, Artemis Frontend) run inside **one Docker container**, orchestrated by **supervisord**. PostgreSQL 16, Redis, MinIO, Nginx, and Traefik run inside the container too.

**Target user:** Non-technical person who runs `docker compose up` and gets a working DXP.

### Lite services & ports (inside container)

| Service | Port | Runtime | Notes |
|---------|------|---------|-------|
| PostgreSQL 16 | 5432 | apt | Two DBs: `pixelstack_db` + `strapi_core_db` |
| Redis | 6379 | apt | Cache layer |
| MinIO S3 | 9000 | binary | File uploads |
| Nginx | 80 | apt | Reverse proxy, subdomain routing |
| Traefik | 443 | binary | TLS termination |
| Custom API | 3000 | Node.js (compiled) | `node packages/api/dist/server.js` |
| Strapi CMS | 1337 | Node.js | `strapi start` (always prod) |
| Web Frontend | 3001 | Node.js (standalone) | `node packages/web/server.js` |
| Artemis API | 3100 | tsx (source) | `node --import tsx packages/artemis-api/src/app.ts` |
| Admin Panel | 4028 | serve (static) | `npx serve -s dist -l 4028` |
| Artemis Frontend | 4029 | serve (static) | `npx serve -s dist -l 4029` |

### Lite subdomain routing (Nginx)

| Subdomain | Routes to |
|-----------|-----------|
| `pixelstack.cloud` (default) | Web Frontend (:3001) |
| `api.pixelstack.cloud` | Custom API (:3000) |
| `cms.pixelstack.cloud` | Strapi CMS (:1337) |
| `admin.pixelstack.cloud` | Admin Panel (:4028) |
| `artemis.pixelstack.cloud` | Artemis Frontend (:4029) + Artemis API (:3100 `/api/`) |
| `media.pixelstack.cloud` | MinIO S3 (:9000) |

### Lite vs Enterprise — what changed

| Aspect | Enterprise | Lite |
|--------|-----------|------|
| Database | PostgreSQL multi-container | PostgreSQL 16 embedded |
| Cache | Redis Sentinel | Redis direct (localhost) |
| File storage | MinIO multi-container | MinIO embedded |
| Process mgmt | Docker Compose (multi-service) | supervisord (multi-process) |
| Reverse proxy | Traefik → HAProxy → Varnish → NGINX | Nginx (subdomain routing) |
| Commerce | Saleor GraphQL | Removed (not a commerce platform) |
| Monitoring | OpenTelemetry + Jaeger | Removed (lightweight) |
| Schema push | `drizzle-kit push` | Manual SQL DDL (drizzle-kit times out in container) |
| Admin auth | Hardcoded superuser option | First-time setup flow with recovery token |
| DB credentials | `pixelstack:pixelstack_secure_password_2025` | `pixelstack:pixelstack` |

### Lite Dockerfile structure

Multi-stage build (8 stages):
1. `base-runtime` — Node 22 slim + Redis + supervisord + Traefik binary + MinIO binary
2. `base` — Adds python3, make, g++, git for native module compilation
3. `deps` — Full pnpm install with Nexus registry (`http://172.17.0.1:4873/repository/npm-proxy/`)
4. `deps-prod` — Targeted `rm -rf` of dev-only packages (NOT `pnpm prune --prod` — breaks workspace deps)
5. `build-api` / `build-cms` / `build-web` / `build-admin` / `build-artemis-frontend` — Per-service build stages
6. `production` — Final stage: PostgreSQL 16 installed, all built artifacts copied, supervisord config

**Critical:** `pnpm prune --prod` is NOT used in Lite. It breaks artemis-api's `postgres` module at runtime. Instead, specific large dev packages are removed via `rm -rf`.

### Lite build commands

```bash
# From pixelstack-lite/ directory
docker compose up -d --build          # Build + start (ALWAYS use --build)
docker compose down                   # Stop + remove container
docker exec pixelstack-lite supervisorctl status    # Check process status
docker exec pixelstack-lite supervisorctl restart custom-api  # Restart one service
docker exec pixelstack-lite tail -f /var/log/custom-api.log   # Stream logs
```

### Lite local development (without Docker)

```bash
cd pixelstack-lite
pnpm install
pnpm dev:api       # Custom API → :3000
pnpm dev:web       # Web Frontend → :3001
pnpm dev:cms       # Strapi CMS → :1337
pnpm dev:artemis   # Artemis API → :3100
pnpm dev:admin     # Admin Panel → :4028
```

Prerequisites: Node.js >= 22, pnpm >= 9, Redis (localhost:6379).

### Lite .env

`.env` loads from project root via `packages/api/config/index.ts` (4 levels up from CWD). Docker-compose env vars override for container deployment.

### Lite DB setup

- **First run:** `entrypoint.sh` runs `initdb`, creates `pixelstack_db` + `strapi_core_db`, runs `drizzle-kit push` (may timeout — fallback to manual SQL)
- **Strauto:** Knex auto-creates 50+ tables in `strapi_core_db` on first Strapi start
- **Credentials:** user=`pixelstack`, password=`pixelstack`
- **Volume:** `pixelstack-pgdata` mounted at `/var/lib/postgresql/data`

### Lite first-time admin setup

1. First visit redirects to `/setup` page
2. `GET /api/auth/setup/status` → `{setupRequired: boolean}`
3. `POST /api/auth/setup` → creates admin, returns `recovery_token` (32-byte hex, shown once)
4. Password reset via `POST /api/auth/setup/reset-password` with email + recovery token
5. Setup endpoint blocks after first admin exists (403 if any admin user found)
6. Admin panel + Artemis share same JWT user

---

## Development Commands

### Enterprise

All commands run from within the relevant app directory using **pnpm**. The monorepo root disables top-level `dev`/`build`/`start` scripts.

#### Web Frontend (`platform/apps/web`)
```bash
pnpm dev          # Next.js dev server on port 3001 (Turbopack by default)
pnpm dev:webpack  # Dev with Webpack (fallback)
pnpm build        # Production build
pnpm lint         # ESLint via next lint
```

#### Custom API (`platform/apps/api`)
```bash
pnpm dev          # tsx watch (hot reload)
pnpm build        # tsc + tsc-alias → dist/
pnpm start        # node dist/server.js
pnpm type-check   # tsc --noEmit
pnpm test         # vitest run
pnpm test:watch   # vitest (watch mode)
pnpm db:generate  # drizzle-kit generate
pnpm db:push      # drizzle-kit push
pnpm db:migrate   # tsx src/db/migrate.ts
pnpm db:studio    # drizzle-kit studio
```

#### Artemis / CMS Middleware (`cms-middleware/`)
```bash
pnpm dev          # Artemis electron app
pnpm dev:api      # Artemis API only
pnpm dev:full     # Concurrently: API + Electron
pnpm test:run     # vitest run
pnpm test:e2e     # Playwright
```

### Infrastructure (run from repo root)
```bash
./pixelstack up              # Start full stack (loads .env + .env.resources)
./pixelstack up custom       # Start only custom-api
./pixelstack up --build web  # Rebuild and start web
./pixelstack status          # Container health overview
./pixelstack logs custom-api # Stream logs
./pixelstack doctor          # System health check
./pixelstack resources regen 85  # Regenerate CPU/RAM limits at 85% utilization
./pixelstack compose ...     # Docker Compose passthrough with PixelStack env loading
```

Use `./pixelstack` (not raw `docker compose`) for all infrastructure operations — it auto-loads `.env`, `.env.resources`, and applies resource limits.

---

## Architecture: Database Access (Custom API)

Enterprise uses **Drizzle ORM** with two separate pools:

```typescript
import { db, readDb } from '../config/drizzle.js';

// Writes → PgBouncer → postgres-primary
await db.insert(orders).values({...});

// Reads → postgres-replica-1 (direct, bypasses PgBouncer)
const list = await readDb.select().from(orders).where(...);
```

Never send writes to `readDb` or reads that require freshness to `readDb` for write-after-read scenarios.

Lite shares a single PostgreSQL instance — `pixelstack_db` (Custom API + Artemis) and `strapi_core_db` (Strapi). Both services use `pgTable` with `text` columns for timestamps (not `timestamp()`) — all writes must use `.toISOString()` for dates and `JSON.stringify()` for objects.

---

## Architecture: Next.js Frontend

- **App Router** with route groups: `(main)` for public storefront, `(auth)` for login/register flows.
- **CMS block registry** (`src/modules/cms/registry/ComponentMap.tsx`): maps Strapi block type strings to React components. All blocks except `HeroSection` are lazy-loaded via `next/dynamic`. Add new blocks here.
- **Image loader** (`src/lib/image-loader.ts`): returns `src` unchanged for external URLs so the browser fetches directly via Traefik (bypasses Next.js SSRF protection that blocks private Docker IPs).
- **Fonts**: Inter + Estedad Variable, referenced via CSS variables `--font-inter` / `--font-estedad` in Tailwind config.
- **Tailwind config** (`tailwind.config.js`): extends with `primary` color palette and `font-inter`/`font-estedad`/`font-body`/`font-heading` families.

---

## Shared Packages (`platform/packages/`)

| Package | Purpose |
|---|---|
| `@ghaem-plastic/identity-logic` | Auth/JWT business logic shared between API and admin panel |
| `@ghaem-plastic/e-commerce-logic` | Commerce utilities (products, reviews) |

Import via workspace protocol: `"@ghaem-plastic/identity-logic": "workspace:*"`.

---

## Key Configuration Files

| File | Purpose |
|---|---|
| `.env` | All secrets — never commit |
| `.env.resources` | Generated CPU/RAM limits — auto-created by `./pixelstack resources regen` |
| `docker-compose.override.yml` | Dev overrides (auto-loaded in dev, rename to disable for prod) |
| `component-populate-config.json` | Mapping of Strapi block types to their Saleor population strategies |
| `cms-enterprise/config/plugins.js` | Strapi MinIO S3 upload provider config |
| `cms-enterprise/config/middlewares.js` | Strapi CSP (must include MinIO domain in `img-src`) |

---

## OpenTelemetry Tracing (Enterprise Custom API)

Instrumentation is loaded via `--import ./dist/instrumentation.js` (Node 18.19+ ESM). This must stay as the first import to correctly monkey-patch HTTP/Express/pg/Redis. Environment variables:

```
OTEL_SERVICE_NAME=custom-api
OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318
OTEL_ENABLED=true
```

Do not remove `--import ./dist/instrumentation.js` from the Docker command — OTEL requires synchronous pre-load.

---

## Saleor Product ID Normalization (Enterprise)

The layout service normalizes Saleor product IDs before GraphQL calls. Valid formats include full dashboard URLs, relative paths, URL-encoded base64, and bare base64 (with or without padding). The normalization is in `platform/apps/api/src/services/layout.service.ts`. Saleor rejects an entire batch if one ID is malformed, so always pass IDs through the normalizer.

---

## Service URLs

### Enterprise (Dev, HTTP)

| Service | URL |
|---|---|
| Web Storefront | http://pixelstack.cloud |
| Custom API | http://api.pixelstack.cloud |
| Strapi CMS | http://cms.pixelstack.cloud/admin |
| Saleor GraphQL | http://api-saleor.pixelstack.cloud/graphql/ |
| Jaeger (local) | http://localhost:16686 |
| Traefik Dashboard | http://localhost:8089/dashboard/ |

### Lite (inside container)

| Service | URL |
|---|---|
| Web Storefront | http://pixelstack.cloud (default) |
| Custom API | http://api.pixelstack.cloud |
| Strapi CMS | http://cms.pixelstack.cloud |
| Admin Panel | http://admin.pixelstack.cloud |
| Artemis Frontend | http://artemis.pixelstack.cloud |
| Artemis API | http://artemis.pixelstack.cloud/api/ |
| Media (MinIO) | http://media.pixelstack.cloud |
| Health check | http://pixelstack.cloud/health |

Add all `*.pixelstack.cloud` domains to `/etc/hosts` pointing at the VM/host IP.

---

## Project Rules

- **Never commit or push without explicit user permission.** Always ask first.
- **NPM_CONFIG_REGISTRY for Nexus mirror**: `ENV NPM_CONFIG_REGISTRY=http://172.17.0.1:4873/repository/npm-proxy/` must be set in all frontend Dockerfiles. **For pnpm: must also `RUN pnpm config set registry $NPM_CONFIG_REGISTRY` explicitly.**
- **English-only code and UI text in CMS blocks.** No Persian/Farsi in blocks.
- **ComponentMap MUST use static imports.** No `next/dynamic()` for CMS block imports — causes double-render mobile bug.
- **Never touch cms-enterprise folder for schema changes.** Use admin panel Content-Type Builder.
- **Strapi always production mode.** `strapi build` + `strapi start`, never `strapi develop`.
- **Not a commerce platform (for now).** All product/cart/checkout pages removed from web frontend.
- **No emojis in UI text.** Use lucide React icon components instead.
- **Admin panel text must be English.** All UI text, labels, descriptions in English.
- **Never use `docker volume prune -f`.** Only `docker compose down` for cleanup.
- **Always use `docker compose up -d --build`** (not `docker build -t` then `docker compose up -d`). Compose builds its own image.
- **PixelStack Lite: never use `pnpm prune --prod`.** Breaks workspace deps. Use targeted `rm -rf` of specific dev packages instead.

---

## PixelStack Lite — Gotchas

1. **PostgreSQL text columns require string values.** Schema uses `text('col')` not `timestamp()`. All writes must use `.toISOString()` for dates, `JSON.stringify()` for objects. PostgreSQL driver rejects raw `Date` objects.
2. **`drizzle-kit push` times out inside container.** Created all 18 Custom API tables via raw SQL DDL. `entrypoint.sh` still has it for first-run (falls back gracefully on timeout).
3. **Artemis API runs via `tsx`** (transpiler, no type-checking). TS errors won't block runtime unless they're actual syntax errors.
4. **Artemis API uses mock chain proxy** when PostgreSQL is unavailable — returns empty results silently. No error in logs.
5. **Admin panel login path is `/login`** not `/admin-panel/login`. Strapi serves login at root `/login`.
6. **React error #130 in Vite prod builds** — minified traces are useless. In dev mode, get non-minified error with component name. Root cause often Vite code-splitting or tree-shaking.
7. **`docker build -t` vs `docker compose build`** create different images. Always use `docker compose up -d --build`.
8. **Lite container DB credentials:** user=`pixelstack`, password=`pixelstack`, DB=`pixelstack_db`. Same DB shared with custom API.
9. **Strapi auto-creates tables via Knex** after switching to postgres client. No manual schema push needed for Strapi.
10. **Artemis Frontend data contract:** dashboard expects `m.status` (`'operational'`/`'degraded'`), `m.uptime` (seconds), `m.memoryUsed`/`m.memoryTotal` (MB), `m.services` (object mapping service names to `'online'`/`'offline'`).
