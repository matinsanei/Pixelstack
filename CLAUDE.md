# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working in this repository.

---

## Platform Overview

PixelStack Enterprise is a headless Digital Experience Platform (DXP) built as a Docker-orchestrated microservices monorepo. The `platform/` directory contains the business application code; everything else is infrastructure, tooling, or legacy.

**Core services:**
- **Custom API** (`platform/apps/api`) — Node.js/TypeScript Express orchestrator. Acts as the API gateway between the frontend, Strapi CMS, and Saleor commerce engine. Runs as a Node.js cluster (4 workers in prod).
- **Web Frontend** (`platform/apps/web`) — Next.js 16 storefront. Fetches enriched layouts from the Custom API and renders CMS-driven pages.
- **Admin Panel** (`platform/apps/admin-vip`) — React/Vite operational dashboard.
- **Strapi CMS** (`cms-enterprise/`) — Content and layout authoring. Blocks reference Saleor product IDs.
- **Artemis** (`cms-middleware/`) — Visual component development platform. Stores pre-transpiled React components; serves them at runtime to be executed via `new Function()` in the browser.

---

## Development Commands

All commands run from within the relevant app directory using **pnpm**. The monorepo root disables top-level `dev`/`build`/`start` scripts.

### Web Frontend (`platform/apps/web`)
```bash
pnpm dev          # Next.js dev server on port 3001 (Turbopack by default)
pnpm dev:webpack  # Dev with Webpack (fallback)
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
pnpm test:watch   # vitest (watch mode)
pnpm db:generate  # drizzle-kit generate
pnpm db:push      # drizzle-kit push
pnpm db:migrate   # tsx src/db/migrate.ts
pnpm db:studio    # drizzle-kit studio
```

### Artemis / CMS Middleware (`cms-middleware/`)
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

## Architecture: Data Flow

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

**Server-Driven UI (key concept):** Strapi defines page layouts as ordered arrays of typed blocks (e.g. `blocks.hero-carousel`, `blocks.featured-products`). The Custom API fetches this layout, enriches product references by calling Saleor's GraphQL API, and optionally injects Artemis component code. The Next.js frontend renders these blocks using the `COMPONENT_MAP` registry (`src/modules/cms/registry/ComponentMap.tsx`).

**Artemis blocks** are different from static CMS blocks: they contain a `componentId` + props. The Layout Enricher in the Custom API fetches the pre-transpiled React component code from Artemis API and injects it into the layout response. On the client, `ArtemisComponentHost` executes this code via `new Function()`. Component code must be plain `React.createElement` calls — no JSX, no imports.

---

## Architecture: Database Access (Custom API)

The Custom API uses **Drizzle ORM** with two separate pools:

```typescript
import { db, readDb } from '../config/drizzle.js';

// Writes → PgBouncer → postgres-primary
await db.insert(orders).values({...});

// Reads → postgres-replica-1 (direct, bypasses PgBouncer)
const list = await readDb.select().from(orders).where(...);
```

Never send writes to `readDb` or reads that require freshness to `readDb` for write-after-read scenarios.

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

## OpenTelemetry Tracing (Custom API)

Instrumentation is loaded via `--import ./dist/instrumentation.js` (Node 18.19+ ESM). This must stay as the first import to correctly monkey-patch HTTP/Express/pg/Redis. Environment variables:

```
OTEL_SERVICE_NAME=custom-api
OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318
OTEL_ENABLED=true
```

Do not remove `--import ./dist/instrumentation.js` from the Docker command — OTEL requires synchronous pre-load.

---

## Saleor Product ID Normalization

The layout service normalizes Saleor product IDs before GraphQL calls. Valid formats include full dashboard URLs, relative paths, URL-encoded base64, and bare base64 (with or without padding). The normalization is in `platform/apps/api/src/services/layout.service.ts`. Saleor rejects an entire batch if one ID is malformed, so always pass IDs through the normalizer.

---

## Service URLs (Dev, HTTP)

| Service | URL |
|---|---|
| Web Storefront | http://pixelstack.cloud |
| Custom API | http://api.pixelstack.cloud |
| Strapi CMS | http://cms.pixelstack.cloud/admin |
| Saleor GraphQL | http://api-saleor.pixelstack.cloud/graphql/ |
| Jaeger (local) | http://localhost:16686 |
| Traefik Dashboard | http://localhost:8089/dashboard/ |

Add all `*.pixelstack.cloud` domains to `/etc/hosts` pointing at the VM/host IP.
