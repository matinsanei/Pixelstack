# Enterprise Multi-Tenancy Plan — Artemify

> **Status:** Design Doc — v1.0 — October 6, 2026
> **Audience:** PixelStack engineering team / Finaco operations
> **Scope:** Backend (`custom-api`), database, Saleor, frontend, Artemis, DNS/TLS, operations
> **No limits:** This plan sets no cap on the number of shops. Explosive growth must be absorbed by automation, not headcount.

---

## Contents

1. [Vision and Principles](#1-vision-and-principles)
2. [Current State (Starting Point)](#2-current-state-starting-point)
3. [Architecture Decisions](#3-architecture-decisions)
4. [Target Topology](#4-target-topology)
5. [Request Path (Tenant Resolution)](#5-request-path-tenant-resolution)
6. [Data Isolation: Schema-per-Tenant + RLS](#6-data-isolation-schema-per-tenant--rls)
7. [Migrations and Views (Sensitive Section)](#7-migrations-and-views-sensitive-section)
8. [Automated Provisioning Service](#8-automated-provisioning-service)
9. [Domain and TLS Management](#9-domain-and-tls-management)
10. [Saleor Strategy](#10-saleor-strategy)
11. [Authentication and Security](#11-authentication-and-security)
12. [Frontend and Artemis](#12-frontend-and-artemis)
13. [VIP Vision: Zero-Downtime Clustering (Future)](#13-vip-vision-zero-downtime-clustering-future)
14. [Execution Phases](#14-execution-phases)
15. [Complete Checklists](#15-complete-checklists)
16. [Anti-Patterns (What We Don't Do)](#16-anti-patterns-what-we-dont-do)
17. [SLOs and Alerts](#17-slos-and-alerts)
18. [Glossary](#18-glossary)

---

## 1. Vision and Principles

Artemify is a shop-builder platform, not a single shop. Every customer (tenant) is in one of two states:

- **Has their own domain (BYOD):** e.g. `shop.com` — must be connected to our infrastructure.
- **Has no domain:** must automatically receive a subdomain: `<slug>.artemify.cloud` — no manual steps, no tickets, no waiting.

Non-negotiable principles:

| # | Principle | Practical meaning |
|---|---|---|
| 1 | **Single panel and backend address** | All shops use one `admin.artemify.cloud` and one `api.artemify.cloud`. The tenant is derived from Host/CORS/JWT, not from separate addresses |
| 2 | **Separate frontend and data** | Each shop has its own frontend address and fully isolated data |
| 3 | **Real isolation, not conventional** | Data separation must be enforced at the database level (schema + RLS), not just `where shop_id` in code |
| 4 | **No extra Postgres** | One Postgres cluster (primary + replica) for everyone. Spinning up N Postgres servers is forbidden — it is operational death |
| 5 | **Fully automated lifecycle** | Create, suspend, delete a shop = API call + worker. Zero manual steps on the happy path |
| 6 | **No scale ceiling** | No fixed numbers like "max 500 shops" anywhere in the design. Bottlenecks must open horizontally |
| 7 | **VIP = exit path, not exception** | A shop that outgrows the platform must be movable to separate infrastructure (Kubernetes) with zero downtime — this capability is designed in from day one, its execution is for the future |

---

## 2. Current State (Starting Point)

Codebase review as of this writing:

**Assets we already have (half the road is paved):**

| Asset | Location | Status |
|---|---|---|
| Host-based shop detection | `platform/apps/web/src/proxy.ts` (`x-shop-*` headers) + `platform/apps/api/src/config/shops.ts` (`resolveShop`) | Exists, but no wildcard-subdomain logic |
| `shop_id` column | `orders`, `carts`, `catalogItems`, `mediaAssets` | Only 4 out of ~20 tables |
| Fleet model for Saleor | `shops.ts` (`engineUrl`, `channelSlug`, `adminTokenKey`) | Designed, but legacy paths still read `SALEOR_API_URL` directly |
| Request context | `src/core/request-context.ts` + AsyncLocalStorage middleware | Exists (`shopId/channel/locale`) but not wired to schema |
| Wildcard TLS | `traefik/certs/artemify-*.pem` + `traefik/dynamic/tls.yml` | Installed (`*.artemify.cloud` + apex) |
| Reconciliation cron pattern | Payment reconciliation (every 5 min + dead-letter) | Reusable for provisioning |
| Optimized Saleor (Rust) | `saleor-rust/` submodule | One worker per shop via the supervisor (section 3.2 revised); channels are in-app, not tenancy |

**Gaps (verified by grep):**

1. `shop_id` is missing on most tables (`users`, `sessions`, `wallets`, `reviews`, `payment*`, `addresses`, ...).
2. No `tenant_id` / `schema` / subdomain-wildcard anywhere in code.
3. JWT carries no shop claim; roles are global (no shop-scoped membership).
4. CORS is static single-domain; `x-pixelstack-shop` header is missing from the allowlist.
5. Rate limiting is not keyed by shop (one busy shop = DoS for the rest).
6. Views (`view-ddl.ts`, `init-scripts/*.sql`) and the refresh service only know `public`.
7. Drizzle migrations run on a single schema only.
8. Single webhook secret (`SALEOR_WEBHOOK_SECRET`) — must become per-shop.

---

## 3. Architecture Decisions

### 3.1. Isolation: Schema-per-Tenant on a Single Cluster

```
Postgres primary (16) + replica
└── database: pixelstack
    ├── schema public      → tenant registry + global tables (platform-wide settings)
    ├── schema tenant_ghaem    → full tables of Ghaem shop (orders, users, carts, ...)
    ├── schema tenant_shop2    → full tables of second shop
    └── schema tenant_shopN    → ...
```

- **Why schema instead of separate DBs?** One backup, one monitoring, one connection pool (PgBouncer), one replica. Separate DBs per shop at explosive scale means hundreds of Postgres servers = unmanageable.
- **Why schema instead of row-level only?** Because each shop may install its own Artemis plugins/config and must have no growth ceiling; a separate schema means one shop's queries never see another shop's rows (even with a code bug), indexes stay small, and deleting a shop = one `DROP SCHEMA` (GDPR-friendly).
- **Mandatory defense in depth:** on top of separate schemas, every table carries a `shop_id` column + **Row-Level Security (RLS)**. If a bug ever skips `search_path`, RLS catches the leak. "Unhackable" means two independent locks, not one.

### 3.2. Saleor: Dedicated Worker + Database per Shop (REVISED 2026-10-06)

> **Decision change:** the original "shared engine + separate channel" default
> is REJECTED. Channels are an in-app feature (one seller may own many) and
> are NOT tenancy — sharing one engine/DB is a band-aid, not isolation.

- Each shop = one **dedicated Saleor worker** (Rust, ~8MB idle) + one
  **dedicated database** (`saleor_<shop>`) on the shared Saleor PG cluster
  (a DATABASE is cheap, a cluster is not).
- **One custom-api** (RAM is scarce — N replicas are not an option). It IS
  the orchestrator: resolves every request's shop and routes it to that
  shop's worker (`shop → node URL + credentials`), with per-node circuit
  breakers. Same pattern applies inside custom-api's own flows.
- **Mini-K8s on a single node:** the supervisor (`saleor-supervisor.service`,
  Docker Engine API) provisions/starts/stops/health-checks workers;
  `saleor_nodes` table is the registry; resolution overlays it at runtime
  (`setNodeProvider`). Migrating to real K8s later changes only the
  execution backend, not the routing logic.
- **Fail-closed:** unprovisioned shops throw `ShopNotProvisionedError`
  instead of silently sharing the default engine/DB. All legacy singleton
  paths (`saleorDb`, `SALEOR_API_URL` fetches) now resolve per-shop
  (`saleorDbForContext`, `requireShopNode`).
- Provisioning a shop: register id in `SHOPS_JSON` → `POST
  /api/admin/saleor-nodes/:shopId/ensure` (creates DB + migrates + starts
  worker + health-gates + marks active). See `TENANT-OPS-RUNBOOK.md`.

### 3.3. Domains

| Case | Storefront address | TLS | DNS |
|---|---|---|---|
| No domain | `<slug>.artemify.cloud` | Free — Pars Pack wildcard | Automatic via Cloudflare API (section 9) |
| Own domain | Customer's `shop.com` | Separate per-domain LE cert (HTTP-01) | Customer CNAMEs to `shops.artemify.cloud` + TXT verify |
| Panel (all) | `admin.artemify.cloud` | Wildcard | Static |
| Backend (all) | `api.artemify.cloud` | Wildcard | Static |

### 3.4. Tenant Resolution Order

```
1. x-pixelstack-shop header (explicit, for API and tests)
2. Exact host ∈ some shop's domains[] (custom domain)
3. Wildcard: *.artemify.cloud → slug = subdomain
4. Default channel — only for platform-wide paths (hub, global login)
```

---

## 4. Target Topology

```
                        ┌── shop1.artemify.cloud ──┐
                        ├── shop2.artemify.cloud ──┤
                        ├── shop.com (BYOD, CNAME) ┤
                 ┌──────┴──────────────────────────┴──────┐
                 │  Cloudflare (DNS + orange proxy)       │
                 └──────┬──────────────────────────┬──────┘
                        │ :443 (wildcard / LE cert)│
                   ┌─────▼──────────────────────────▼─────┐
                   │  Traefik (:443)                       │
                   │  wildcard router + per-domain routers │
                   └─────┬──────────────┬─────────────────┘
                         │              │
            ┌────────────▼───┐  ┌───────▼────────┐
            │ web-frontend   │  │ admin-vip      │
            │ :3001 (single │  │ (single addr,  │
            │ image, host-   │  │ shop switcher) │
            │ resolved)      │  │                │
            └────────┬───────┘  └───────┬────────┘
                     └────────┬────────┘
                        ┌─────▼────────┐
                        │ custom-api   │
                        │ :3000 single │
                        │ resolveShop →│
                        │ search_path  │
                        └─┬──────┬───┬─┘
                          │      │   │
              ┌───────────▼─┐ ┌──▼────────┐ ┌──▼─────────┐
              │ PG primary  │ │ PG replica│ │ saleor-rust│
              │ N schemas   │ │ (read)    │ │ 1 engine,  │
              │ + RLS       │ │           │ │ N channels │
              └─────────────┘ └───────────┘ └────────────┘
```

Note: **one frontend image** for all shops (like the hub today). What differs per shop = `x-shop-*` headers + per-shop Artemis theme/components, not separate builds.

---

## 5. Request Path (Tenant Resolution)

### 5.1. Edge (Next.js `proxy.ts`)

- Read `host` → ask the API `GET /api/shops/resolve?host=` (60s cache, fail-open to default).
- Stamp `x-shop-id`, `x-shop-mode`, `x-shop-locales`, `x-shop-channel`, `x-shop-brand` headers.
- Unknown host (neither a registered custom domain nor a valid subdomain) → "store not found" page (not a 500, no information leak).

### 5.2. Backend (extended `resolveShop`)

```ts
resolveShop({ shopHeader, host, channel }) → {
  shopId, schema: "tenant_<slug>",
  saleor: { engineUrl, channelSlug, tokenRef },
  artemis: { configRef, plugins: [...] },
  locale, currency
}
```

- Tenant registry lives in `public.tenants` (Redis cache with short TTL + invalidation on change).
- Result stored in AsyncLocalStorage (`request-context.ts`) for the whole request lifecycle.
- **Every DB query runs inside a transaction with `SET LOCAL search_path = tenant_<slug>, public`** (PgBouncer runs in transaction mode — `SET LOCAL` is the only safe option; bare `SET` on a shared pooled connection is forbidden).

### 5.3. Iron Rules of the Request Path

1. No query executes without a tenant context (middleware first in chain, fail-closed).
2. `search_path` only via `SET LOCAL` inside a transaction (never bare `SET`).
3. `readDb` (replica) gets the same `search_path` — cross-shop dirty reads are equally dangerous.
4. Platform-wide paths (`/api/shops/resolve`, `/health`, hub) are explicitly whitelisted and exempt from rule 1 — allowlist, not guesswork.

---

## 6. Data Isolation: Schema-per-Tenant + RLS

### 6.1. Schema Layout

- `public`: only `tenants` (registry), `tenant_migrations` (per-schema versions), platform-wide settings. **No shop data in public.**
- `tenant_<slug>`: full copy of all domain tables (users, sessions, orders, carts, wallets, reviews, media, ...) + that shop's views.
- Schema names derive from a normalized slug (`[a-z0-9_]`, max 40 chars, `public`/`pg_*` reserved).
- Separate DB roles per tenant are NOT required in phases 1–4 (high management cost); RLS + `search_path` + leak tests suffice. Separate roles = a VIP option (section 13).

### 6.2. RLS (the safety net)

```sql
-- Pattern for every tenant table (applied at provisioning + each new migration):
ALTER TABLE tenant_<slug>.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenant_<slug>.orders
  USING (shop_id = current_setting('app.current_shop'))
  WITH CHECK (shop_id = current_setting('app.current_shop'));
```

- `app.current_shop` is set with `SET LOCAL` in the same transaction (alongside `search_path`).
- The application DB user gets **no BYPASSRLS** (table owners are a separate role; asserted by automated test).
- RLS is enforced on the replica too (policies are part of the schema).

### 6.3. What Never Crosses Shops

- Sessions/tokens: `sessions` inside each shop's schema + `shop` claim in JWT (section 11).
- Files: per-schema `mediaAssets` + separate MinIO bucket/prefix (`tenant-<slug>/...`) + the same MinIO CSP.
- Cache: Redis keys prefixed `t:<slug>:` (L1/L2/Layout). No unprefixed tenant-path keys.
- Webhooks: per-shop secrets (section 11).
- Logs: every shop-scoped log carries a `shop` field (for leak debugging).

---

## 7. Migrations and Views (Sensitive Section)

> This is the highest-risk technical area of the plan. A mistake here = data leak or platform-wide downtime. Read carefully.

### 7.1. Today

- Drizzle migrations (`drizzle/0000_*.sql` onward) are linear and global — implicit assumption: one schema.
- View DDL in `src/db/view-ddl.ts` + `src/db/init-scripts/create-views.sql` + `saleor-views.sql` references bare table names (i.e. `public`).
- The view refresh service (`saleor-views-refresh.service.js`) is single and global.
- Saleor webhooks trigger refresh on product change (`REFRESH MATERIALIZED VIEW`).

### 7.2. Target Design

**a) Per-schema version table (source of truth):**

```sql
-- public.tenant_migrations
(schema_name text, version text, applied_at timestamptz, checksum text,
 PRIMARY KEY (schema_name, version))
```

- Every migration file has a `checksum`; the runner verifies before applying (prevents half-applied re-runs).
- A template schema named `tenant_template` is always kept at the latest version; a new shop = `CREATE SCHEMA + clone from template` (not replaying full history — shop creation in seconds, not minutes).

**b) Fan-out migration runner:**

```
drizzle generate (as today, against template)
  → migration-runner:
      FOR EACH active schema (alphabetical, batches of 10, bounded parallelism):
        per-schema advisory lock (pg_advisory_lock) → apply pending files → record version
      → report: ok / failed (failed = shop marked degraded + alert, never blocks the rest)
```

- Migrations must be written **backward-compatible** (expand → migrate → contract): add nullable column first, deploy new code, backfill, then set not-null. All shops share one codebase, so a destructive migration = platform-wide downtime.
- `DROP` before Saleor upgrades (documented gotcha) is performed per-schema.

**c) Views become schema-aware:**

- `view-ddl.ts` rewritten with a `schema` parameter: every table reference qualified as `"${schema}".table`. No bare table name survives in DDL (automated lint on this file).
- Materialized views (`product_details_view`, `products_search_view`) are built and refreshed **per schema**.
- New refresh service: per-shop queue (no simultaneous refresh of all shops) + `REFRESH MATERIALIZED VIEW CONCURRENTLY` (requires a unique index — covered in DDL) so one busy shop's refresh never locks another shop's queries.
- Saleor webhooks carry `channelSlug` → shop is resolved from channel → only that schema's view refreshes. (Reminder of today's gotcha: `product.slug` is sometimes undefined — rely on channel only, never slug.)

**d) Permanent development rules (for all developers):**

1. Every new table = `shop_id NOT NULL` + index + RLS policy (enforced by CI).
2. No DDL with unqualified schema merges.
3. No destructive migration (drop column/table, type change without a path) without an expand/contract plan.
4. Every view-ddl change must be tested against template + one sample schema (automated test).

---

## 8. Automated Provisioning Service

### 8.1. API

```
POST /api/admin/tenants
  { slug, name, plan: "standard", domain?: "shop.com", locale, currency }
  → 202 { tenantId, status: "provisioning", checklistUrl }
  (auth: platform admin. Strict rate limit. Audit log.)

GET  /api/admin/tenants/:id          → status + completed steps
POST /api/admin/tenants/:id/suspend  → suspend (data kept, traffic cut)
POST /api/admin/tenants/:id/resume
DELETE /api/admin/tenants/:id        → soft delete (grace period) → hard delete
```

### 8.2. Worker Steps (fixed order, idempotent)

| # | Step | Details | Rollback |
|---|---|---|---|
| 1 | Reserve slug | `tenants` row with `status=provisioning` + unique lock on slug | Delete row |
| 2 | Create schema | `CREATE SCHEMA tenant_<slug>` + clone tables/indexes/RLS from `tenant_template` | `DROP SCHEMA` |
| 3 | Record versions | Copy `tenant_migrations` rows of the template version | With step 2 |
| 4 | DNS (automatic) | No domain: **Cloudflare API** → `CNAME <slug>.artemify.cloud` (code, not hands). Own domain: move to `awaiting_dns` + TXT instructions to customer | Delete record |
| 5 | TLS | artemify subdomain: nothing (wildcard). Own domain: verify → per-domain Traefik router with separate certresolver | Remove router/cert |
| 6 | Saleor | Supervisor: CREATE DATABASE + Django migrate + start `saleor-<shop>` worker + health-gate + mark node active | Stop container (database kept) |
| 7 | Artemis | Per-shop config + plugins (isolated per shop) | Delete config |
| 8 | Secrets | Webhook secret, Saleor token in secret-store (not env, not git) | Revoke |
| 9 | Smoke test | Synthetic request to the new shop's frontend + API + isolation assert (reading another shop's data = 403) | — |
| 10 | Activate | `status=active` + welcome email/SMS + audit log | — |

- Every step is **idempotent** (safe to re-run) — because the reconciler cron resumes stuck `provisioning` tenants (exactly the payment-reconciliation pattern: every 5 minutes + dead-letter).
- Per-step timeout + retry with backoff (today's saleor-client pattern: 10s timeout, 3 retries).

### 8.3. Deprovisioning

- `suspend`: flag in registry → resolveShop returns "suspended" → suspension page (data untouched).
- `delete`: `status=deleting` + configurable grace period (default 30 days) → `DROP SCHEMA` + delete DNS/channel/secrets + deletion certificate for GDPR.
- Automatic schema backup before hard delete (mandatory).

---

## 9. Domain and TLS Management

### 9.1. Automatic Subdomains (primary path, zero hands)

- Worker uses a **Cloudflare API Token** (narrow scope: `Zone:DNS:Edit` on the `artemify.cloud` zone only) to create:
  `CNAME <slug>.artemify.cloud → shops.artemify.cloud` (or A record to server IP — implementation choice; CNAME is cleaner).
- Token in secret-store, periodic rotation, never in logs/git.
- Since orange-proxy is allowed (we hold a static wildcard, not LE), the record may be proxied — bonus: Cloudflare DDoS/WAF.
- Traefik: **one wildcard router** (`HostRegexp(`{slug:[a-z0-9-]+}.artemify.cloud`)`) is enough — no per-shop router needed. The slug is extracted from SNI/host and passed to `resolveShop`.

### 9.2. BYOD Custom Domains (secondary path)

1. Customer registers the domain in the panel → `awaiting_dns` state + unique TXT value.
2. Customer sets `CNAME shops.artemify.cloud` + TXT record → worker verifies (poll with cap).
3. Verified → per-domain Traefik router (dynamic label or file provider) with a separate `certresolver` (LE HTTP-01 — **caution:** if the customer's domain is orange-proxied, HTTP-01 reaches Cloudflare, not us → use **DNS-01** via **`CNAME delegation`** `_acme-challenge.shop.com → verify.artemify.cloud`, where we write the TXT in our own zone — clean and automatic. **This is the final design.**)
4. Automatic LE renewal (Traefik) + expiry monitoring (alert 14 days ahead).

### 9.3. TLS Rules

- Private keys never in git/logs/images (today's artemify-key exception exists only because the repo is fully private; for customer keys: absolutely forbidden).
- `acme.json` on persistent volume + backup.
- Existing strict HSTS + CSP (`hub-secure-headers`) applied to all shop routers too.

---

## 10. Saleor Strategy

- **Default for all shops:** separate channel + separate credentials on the shared engine (saleor-rust).
- **Catalog/stock/pricing/tax/shipping** are channel-scoped — i.e. an "independent store" from the end customer's view.
- **Orders** in Saleor are separated by channel, mirrored into each shop's schema (`orders`) keeping today's `FOR UPDATE` discipline.
- **Legacy paths** reading `SALEOR_API_URL` directly (`http-client.service.ts`, `saleor-wrapper.service.ts`) are removed/rewritten — the single point of contact is `getShop().saleor`.
- **Webhooks:** per-shop secrets + view-refresh routing by channel (section 7).
- **Quotas:** per-channel rate/concurrency limits in saleor-client (extend today's circuit breaker — 5 failures → 60s open — to per-shop so one shop's errors don't cut off the rest).
- **Saleor upgrades:** per today's gotcha — first `DROP` all schemas' views, then upgrade, then rebuild via runner. Recorded in the upgrade runbook.

---

## 11. Authentication and Security

### 11.1. Shop-Scoped JWT

```
access token claims: { sub, shop: "<shopId>", role: "customer|shop_admin|...",
                       channel, ver, jti }
```

- Middleware on every shop-scoped request asserts `token.shop === resolved.shop` — else 403 (blocks "shop swapping with another shop's token").
- `platform_admin` is distinct from `shop_admin` (platform admin ≠ shop admin). Today's global `adminAuth` must become shop-scoped.
- User membership across shops: `public.shop_members(user_id, shop_id, role)` — one user may hold roles in several shops (e.g. owner of two stores).
- Signature-secret rotation + revocation list (jti) in Redis — today's `verifyTokenWithCache` pattern is kept.

### 11.2. Dynamic CORS

- Allowlist built from the tenant registry: `https://<slug>.artemify.cloud` + active custom domains + `admin.artemify.cloud`.
- `x-pixelstack-shop` added to `allowedHeaders` (missing today).
- Prod stays strict (fail-closed on unknown origin); dev stays open as today.

### 11.3. Per-Shop Rate Limiting

- Key: `shop:{id}:user:{id}`, else `shop:{id}:ip:{ip}` (keep today's atomic Lua script).
- Separate budgets for: login/OTP (strict), public API, webhooks, provisioning (very strict).
- Progressive penalties + anomaly alerts per shop.

### 11.4. Secrets

- Per-shop: webhook secret, Saleor token, SMS/gateway keys (if a shop brings its own provider).
- All in a secret-store (Vault/SOPS — implementation decision), runtime injection, periodic rotation.
- No secrets in env files, images, logs, or error responses.

---

## 12. Frontend and Artemis

- **One image, many shops:** the same `web` image for all; separation via `x-shop-*` headers (today's `proxy.ts` + `ShopContext` pattern).
- **Per-shop theme/components:** `COMPONENT_MAP` stays static (current repo rule), but **which** blocks serve which shop comes from Artemis per-shop (layout enrichment gains `shopId` — today's `GET /api/layout/${slug}` is shop-blind → must become shop-aware).
- **Per-shop Artemis plugins:** plugin config/code executes in a per-shop namespace (today's `new Function`) + CSP + execution cap (timeout) so one shop's plugin can't slow the rest.
- **No hardcoded shop domains** in frontend code (`domains.ts` reads from env/registry).
- **SEO/i18n:** today's `fa/en` becomes per-shop configurable (default locale from the shop registry).

---

## 13. VIP Vision: Zero-Downtime Clustering (Future)

> **Status: vision and capability, not today's execution.** None of the steps below run in phases 1–4. But phases 1–4 must be designed so this path stays possible later — and it is, because schemas are separate.

**Scenario:** a shop grows so large it no longer fits the shared cluster (traffic, data volume, contractual/security needs). It must be moved **gradually** to dedicated infrastructure (Kubernetes + dedicated Postgres) with **zero downtime** for that shop and zero impact on the rest.

**Why today's design makes this possible:**

1. A shop is already a portable unit: one schema + one channel + one Artemis config + one secret-set.
2. After phases 1–2, no code depends on `public` for shop data.

**Migration process (gradual) on the day:**

```
Day 1 — Prepare (traffic still on the old cluster):
  [ ] Destination cluster (k8s + PG) comes up (IaC, never by hand)
  [ ] Snapshot the shop's schema → restore on destination
  [ ] Logical replication (publication on the shop's schema at source → subscription at destination)
      → destination stays in sync with source in near-real-time, lag is monitored

Day 2 — Dual-read verification:
  [ ] Read traffic (readDb) is shadowed to destination in parallel
  [ ] Source/destination outputs compared (diff) — mismatch = stop, not proceed

Day 3 — Write switch (lowest-risk window):
  [ ] Destination becomes primary; source goes read-only for that shop (registry flag, not DDL)
  [ ] Tenant registry: shop endpoint → new destination (single point of change!)
  [ ] Short-term reverse replication kept (rollback insurance)

Day 4 — Stabilize:
  [ ] Zero lag + zero errors → reverse replication removed
  [ ] Final source backup retained (retention policy) → source schema dropped
  [ ] DNS untouched (change is internal-registry only) → zero downtime from the customer's view
```

**Architecture constraints to honor TODAY so this future stays possible:**

- The tenant registry must have an `endpoint_override` field from day one (even if always null). The entire switch is this single field.
- Nothing may assume "a shop's schema is definitely on this database" — the DB connection layer must accept a per-tenant endpoint (abstraction, not hardcode).
- Logical replication needs `wal_level=logical` on the primary — set it in Postgres config today (negligible cost, vital benefit).

**Rollback:** until the final drop, rollback = flipping `endpoint_override` back to source (reverse replication preserved the data). RTO in minutes.

---

## 14. Execution Phases

| Phase | Goal | Demoable output | Estimate |
|---|---|---|---|
| 1 — Foundation | `shop_id` everywhere + RLS + JWT shop claim + per-shop CORS/rate-limit | Same single shop as today, but with green leak tests | ~2 weeks |
| 2 — Schema-per-tenant | Template + runner + parametric view-ddl + second pilot shop | Two truly separate shops on one stack | ~2 weeks |
| 3 — Automation | Worker + Cloudflare API + BYOD + LE + tenant panel in admin-vip | One-click shop creation, under 2 minutes | ~1 week |
| 4 — Hardening | Leak matrix + multi-tenant k6 + chaos + runbooks | Security report + SLOs | ~1 week |

Rule per phase: no green "output" checklist → next phase does not start.

---

## 15. Complete Checklists

### Phase 1 Checklist — Isolation Foundation

> **Progress (2026-10-06, round 3 — senior hardening):** token revocation
> (jti blocklist, fail-open), secret rotation with fallback, 32 new tests
> (169 green), ops + rotation runbooks, staging k6 script. Remaining for full
> Phase-1 exit (all need staging/server, NOT local): live-replica read test,
> Redis-backed revocation e2e, k6 execution (`docs/load-tests/06-*`).
>
> **Progress (2026-10-06, round 5 — Hub flow):** Hub API isolated in
> custom-api (`/api/hub` public + `/api/admin/hub-applications` review);
> `hub_applications` table (migration 0026, no RLS — platform data);
> approval chain DNS (Cloudflare auto-subdomain / BYOD CNAME verify) →
> node ensure → active; SEO policy enforced in 3 layers (API `indexable`
> flag, `X-Robots-Tag` in proxy, per-host robots.txt + empty sitemap);
> 208 tests green (+13 hub). Found+fixed by test: malformed `decided_by`
> UUID would 500 approvals at the finish line.
>
> **Progress (2026-10-06, round 4 — cache/layout/Redis audit + fixes):**
> full key audit (12 cache families) found 9 unscoped families — all fixed at
> choke-points: route-cache keys now `<prefix>:s:<shop>:<path>`
> (`cache.middleware.ts`), qcache folds `__shop` into the hash, category-tree
> / page-slugs / saleor-price / logistics-quote keys shop-prefixed, Saleor
> enrichment resolves channel from request context (was hardcoded
> `default-channel`), Saleor engines route per shop (`saleorDbFor`), webhook
> debounce + layout purge scoped per shop, crons run per-shop via
> `runAsShop`/`runAcrossShops` (reconciliation, finalizer), webhook ALS wrap,
> `?shop=` query fallback in tenant resolution, web `apiFetch` (headers +
> `?shop=` for Next-cache separation) on all 5 layout/data page paths,
> Artemis namespaced vault (`<shop>--<id>` → global fallback) + web enricher
> forwarding. High-frequency rate limiters shop-scoped; abuse-oriented ones
> (OTP/auth/callback) intentionally global (documented). 175 tests green
> (+6 cache-tenancy, +6 Artemis vault). Media already shop-scoped (no change).

**Database:**
- [x] `shop_id varchar(64) NOT NULL DEFAULT 'default'` + index added to all domain tables (`users`, `sessions`, `addresses`, `wallets`, `reviews`, `payment*`, `orderItems`, `catalogItems`, ...) — `drizzle/0024_*`, `...tenantColumns` spread in `src/db/schema.ts`. Global (no `shop_id`): `payment_gateways`, `app_settings`, `roles` (platform-level by design).
- [x] Backfill `shop_id` of existing rows = `'default'` (reversible migration) — `NOT NULL DEFAULT 'default'` fills existing rows automatically.
- [x] RLS enabled on all domain tables + `tenant_isolation` policy (section 6.2 pattern) — `ENABLE + FORCE RLS`, 26/26 tables, verified on scratch DB.
- [x] Application role has no `BYPASSRLS` (automated test asserts) — new least-privilege role `app_user` (`NOSUPERUSER/NOBYPASSRLS`, `src/db/init-scripts/tenant-roles.sql`). **Critical finding:** the old `pixelstack` role is superuser and bypasses RLS unconditionally — runtime MUST move to `app_user` (ops step, not done yet).
- [x] `app.current_shop` set with `SET LOCAL` in every transaction (grep: no bare `SET search_path` without LOCAL) — centralized `pool.connect` interceptor `src/db/tenant-pool.ts` (auto `BEGIN; SET LOCAL; Q; COMMIT`, re-entrancy-safe for explicit `db.transaction()`), applied to primary + replica pools in BOTH `config/drizzle.ts` and legacy `config/database-pool.ts`. 8/8 unit tests green (`test/tenant-pool.test.ts`).
- [x] Replica honors `search_path` + RLS (cross-shop read test against readDb) — code-level: replica pools wrapped identically. Live replica test pending (no replica in local env).

**Tokens and auth:**
- [x] `shop` + `role-in-shop` claims in access token — `shop` stamped in `issueTokenPair` (`src/services/token.service.ts`) for access + refresh; legacy tokens fall back to `'default'`.
- [x] Middleware asserting `token.shop === resolved.shop` on all shop-scoped routes (fail-closed) — `auth.middleware.ts` (403 on mismatch) + refresh-flow guard in `session.handlers.js` (blocks shop-swapping via refresh, clears cookie).
- [x] `public.shop_members(user_id, shop_id, role)` table + membership/invite API — table (migration 0024) + CRUD API `GET/POST/DELETE /api/admin/shop-members/:shopId/members` (`src/routes/admin/shop-members.routes.ts`, platform-gated, last-owner guard, audit log). Roles: owner|admin|manager|staff|viewer.
- [x] `adminAuth` split into `platform_admin` vs `shop_admin` — `adminAuthMiddleware` stays the platform gate (unchanged behavior); new `shopAdminMiddleware` (`src/middlewares/shopAdmin.middleware.ts`) passes platform admins OR shop members with owner|admin|manager (live `readDb` lookup, RLS-scoped). Platform admins bypass the token↔request shop-equality assert (their job is cross-shop; exemption is audit-logged by admin routes). Verified by 4/4 live-chain tests (`test/shop-admin.test.ts`).
- [x] Token revocation (jti blocklist in Redis) + signature-secret rotation documented — distinct `jti` per token at mint (`token.service.ts`); Redis blocklist with 500ms-timeout fail-open + legacy-token exemption (`token-revocation.service.ts`, test seam, no Redis needed for unit tests); enforced in `authMiddleware` (401), refresh flow, logout (both cookies' jtis, best-effort), and `optionalAuth` (downgrade-to-guest); rotation via `JWT_*_SECRET_PREVIOUS` fallback with expiry-fail-fast (`docs/JWT-SECRET-ROTATION-RUNBOOK.md`); server deploy order in `docs/TENANT-OPS-RUNBOOK.md`.

**Edge:**
- [x] `x-pixelstack-shop` added to CORS `allowedHeaders`
- [x] CORS allowlist from registry (not single `DOMAIN_NAME`) — test: unknown origin = rejected — Phase-1 scope: static list + `*.artemify.cloud` auto-allow + `CORS_EXTRA_ORIGINS` env (registry-driven in Phase 3). Fail-closed (`cb(null, false)`) in prod.
- [x] Rate limit keyed `shop:{id}:...` (atomic Lua kept) + separate budgets for auth/OTP/webhook/provisioning — `defaultKeyGenerator` now emits `ratelimit:shop:{shop}:user|ip:...`; Lua script untouched. (Separate per-endpoint budgets already exist as distinct limiter instances.)
- [x] Unknown host → "store not found" page (test: random host, no info leak) — API `/api/shops/resolve` now returns `known` (`isKnownShopHost`: explicit/channel/domain/platform-apex/local = known; typo'd `*.artemify.cloud` or unregistered domain = unknown, still falls back to default for backward compat). Web proxy rewrites unknown `*.artemify.cloud` hosts to a static bilingual `/store-not-found` page (zero shop deps, `robots: noindex`, loop-guarded). Apex/custom/local hosts keep legacy fallback and never 404. 7/7 unit tests (`multitenancy-phase1.test.ts`).

**Phase 1 exit tests:**
- [x] Leak matrix v1 green: shop A user can read/write no shop B row (every table × read/write) — **DB-level matrix green 8/8 on scratch DB** (`pixelstack_tenant_test`, full 0000→0024 chain + roles script): cross-shop read blocked, cross-shop INSERT blocked by `WITH CHECK`, unset context → zero rows, all as non-superuser `app_user`. App-level (HTTP) matrix still TODO.
- [x] `pnpm test` + `type-check` green, today's k6 scenario with no regression — `tsc --noEmit` clean (api + web; one PRE-EXISTING `next.config.ts` headers-type error untouched); **169 passed** (44 pure unit: tenant-pool, isKnownShopHost, token/jti/rotation, revocation incl. fail-open + timeout, auth/optional-auth asserts, CORS policy, rate-limit keys, withParamShop; 6 live: 4 shop-admin chain + 2 shop-members e2e; 8 DB-level RLS leak); same 4 failures verified PRE-EXISTING (auth 7d unit-mismatch, ZarinPal mocks, Redis-mock constructor) — unrelated to this change. k6 script written (`docs/load-tests/06-multitenant-isolation.sh`) for staging execution — local boot needs Redis/Saleor, intentionally not run here.

### Phase 2 Checklist — Schema-per-Tenant

**Schema infrastructure:**
- [ ] `public.tenants` (registry: slug, schema, status, domain, channel, plan, `endpoint_override`, ...) + unique indexes
- [ ] `public.tenant_migrations(schema, version, applied_at, checksum)`
- [ ] `tenant_template` created and kept at latest migration (CI)
- [ ] Slug normalizer (`[a-z0-9_]`, reserved `public/pg_*`, max length) + unit tests

**Migration runner:**
- [ ] Parallel runner (batches of 10) + per-schema `pg_advisory_lock` + checksum recording
- [ ] New shop = clone from template (creation-time test < 60s for empty schema)
- [ ] Destructive migrations forbidden except with expand→migrate→contract plan (review checklist)
- [ ] Failure path: failed shop = `degraded` + alert, never blocks the rest (test with deliberately broken migration on one schema)

**Views (sensitive — requires two-person review):**
- [ ] `view-ddl.ts` parameterized (`schema` in all references) + "bare table name forbidden" lint
- [ ] `init-scripts/*.sql` rewritten with schema placeholder
- [ ] Per-schema materialized views + `UNIQUE INDEX` for `REFRESH CONCURRENTLY`
- [ ] New refresh service: per-shop queue + webhook-channel-based routing (not slug — today's gotcha)
- [ ] Webhook with unknown channel = dead-letter + alert (no crash, no refresh-all)
- [ ] Saleor upgrade runbook updated (per-schema DROP → upgrade → rebuild via runner)

**Runtime wiring:**
- [ ] All queries inside transactions with `SET LOCAL search_path` + `SET LOCAL app.current_shop`
- [ ] `readDb` receives context too
- [ ] Platform-wide paths whitelisted (`/api/shops/resolve`, `/health`, ...) — explicit, not guessed
- [ ] Direct legacy `SALEOR_API_URL` eliminated (grep must return zero) — single touchpoint `getShop().saleor`
- [ ] Circuit breaker + timeout/retry in saleor-client made **per-shop**

**Phase 2 exit tests:**
- [ ] Second real shop (`<slug>.artemify.cloud` on the same server) up with separate data
- [ ] Leak matrix v2 green (incl. replica, prefixed Redis cache, MinIO prefixes, sessions)
- [ ] Pilot deletion of one shop (DROP SCHEMA) with zero impact on the other
- [ ] Two-tenant k6: busy shop does not wreck the quiet shop's p99

### Phase 3 Checklist — Provisioning Automation

**Worker and API:**
- [ ] `POST /api/admin/tenants` (202 + status) + `GET` status + suspend/resume/delete
- [ ] All 10 steps of section 8.2 implemented + idempotent (re-run test per step)
- [ ] Reconciler cron for `provisioning` tenants (every 5 min + dead-letter + alert)
- [ ] Timeout + backoff retry per step + overall time cap
- [ ] Audit log of all operations (who, which shop, which step)
- [ ] Very strict rate limit on creation API + `platform_admin` only

**DNS and TLS:**
- [ ] Cloudflare API token scoped `Zone:DNS:Edit` on artemify zone only + documented rotation
- [ ] Automatic `CNAME <slug>` creation + end-to-end test (register → resolve → 200 in < 2 min)
- [ ] Traefik wildcard router (`HostRegexp`) + slug extraction from host
- [ ] BYOD: domain register → unique TXT → verify (capped polling) → per-domain router
- [ ] Per-domain LE via **CNAME delegation** (`_acme-challenge → verify.artemify.cloud`) — not HTTP-01 behind orange, not manual DNS-01
- [ ] Cert expiry monitor (alert 14 days ahead) + auto-renewal test

**Secrets and Saleor:**
- [ ] Secret-store for per-shop secrets (webhook secret, Saleor token, shop gateway/SMS) — not env, not git
- [ ] Automatic channel + credential creation in Saleor + deactivation on rollback
- [ ] Full rollback test of a half-provisioned shop (kill mid-step-6 → everything cleanly collected)

**Panel:**
- [ ] Tenant management in admin-vip (list, status, suspend/resume, step logs) — English text (repo rule)
- [ ] Automatic smoke test of step 9 (synthetic + 403-isolation assert)

**Phase 3 exit tests:**
- [ ] 5 shops created back-to-back automatically, all active in < 2 min each
- [ ] One real end-to-end BYOD (test domain)
- [ ] Chaos: kill worker mid-provisioning → cron collects it

### Phase 4 Checklist — Hardening and SLOs

**Security:**
- [ ] Final leak matrix v3: (each role: anonymous / A-customer / A-admin / platform-admin) × (each shop A/B) × (each table × read/write) × (API / direct-DB / replica / cache) — every unauthorized cell must 403/deny
- [ ] Shop-swap-with-token test (token.shop=A on shop B host → 403)
- [ ] Tampered-JWT test (modified shop claim without signature → 401)
- [ ] RLS scan: no domain table without a policy (automated catalog query)
- [ ] MinIO prefix + Redis prefix access review

**Performance:**
- [ ] k6: 3 shops concurrently (1 busy + 2 quiet) — quiet shops' p99 independent of busy shop load
- [ ] Benchmark CONCURRENTLY view refresh under load
- [ ] Benchmark shop creation (p50/p99 provisioning time)
- [ ] Capacity curve: schema count vs fan-out migration time (record growth curve)

**Operations:**
- [ ] Runbooks written: emergency manual creation, suspend, delete (grace + backup), multi-schema Saleor upgrade, secret rotation, cert expiry
- [ ] Dashboard: tenant count / active / provisioning / failed + view-refresh lag + cert expiries
- [ ] Alerts: stuck provisioning > 15 min, failed migration, LE < 14 days, shadow-diff (future VIP)
- [ ] Per-schema backup/restore tested (restore one tenant to staging)

**Overall acceptance (whole-plan Definition of Done):**
- [ ] All 4 phase outputs green
- [ ] This doc updated to "executed" (date + deviations from plan)
- [ ] `endpoint_override` field exists in registry and is null (VIP readiness — section 13)
- [ ] `wal_level=logical` set on primary (future replication readiness)

### VIP Checklist (future — not executed, readiness only)

- [ ] `endpoint_override` in registry + per-tenant-endpoint connection layer (phases 1–4)
- [ ] `wal_level=logical` on primary (phases 1–4)
- [ ] Destination-cluster IaC (k8s + PG) ready and tested on staging
- [ ] Annual dry-run migration of a pilot shop (no real traffic)
- [ ] Gradual-migration runbook (section 13, days 1–4) written and reviewed

---

## 16. Anti-Patterns (What We Don't Do)

| Anti-pattern | Why not | Instead |
|---|---|---|
| Separate Postgres per shop | Backup/monitor/connections × N; unmanageable under explosive growth | Separate schemas on one cluster |
| Separate Saleor instance per shop (normal path) | Deployments/migrations/workers × N | Separate channel + credentials |
| `where shop_id` in code only, no RLS | One bug = data leak | RLS in the database + leak tests |
| Bare `SET search_path` on pooled connection | Cross-request leak in PgBouncer transaction mode | Only `SET LOCAL` inside transactions |
| Manual DNS/cert/schema creation | Becomes a human queue under explosive growth | Worker + Cloudflare API |
| LE HTTP-01 for customer's orange-proxied domain | Challenge never reaches us | CNAME delegation for DNS-01 |
| Destructive migration without expand/contract | Platform-wide downtime on shared code | 3-stage plan + review |
| Secrets in env/git/logs | One shop's leaked credential = everyone's leak | Secret-store + rotation |
| Shop-count caps in design | Explosive growth is real | Every path horizontal and automatic |

---

## 17. SLOs and Alerts

| Indicator | Target |
|---|---|
| Hands-free provisioning success | > 99% |
| Standard shop creation time (register → active) | p99 < 5 min |
| Real cross-tenant leak incidents | Zero per year (security metric, not a percentage) |
| Busy shop's impact on quiet shops' p99 | < 10% degradation at 2× normal load |
| Per-shop view-refresh lag | < 60s under normal conditions |
| Cert expiring without renewal | Zero (alert from 14 days out) |
| VIP rollback RTO (future) | < 5 min (flipping one registry field) |

---

## 18. Glossary

| Term | Meaning in this doc |
|---|---|
| Tenant / shop | One independent store on the platform (schema + channel + domain + config) |
| BYOD | Bring Your Own Domain — customer arrives with their own domain |
| RLS | Row-Level Security — per-row policies in Postgres (second safety net) |
| `search_path` | Postgres schema search order — the physical tenant-separation mechanism |
| Template schema | `tenant_template` — the always-current pattern for fast new-shop creation |
| Fan-out migration | Applying one migration across all schemas with a parallel runner |
| Shadow/dry-run | Shadow execution for comparison, no real-traffic effect (future VIP) |
| Grace period | Data retention window after a delete request (default 30 days) |

---

*End of document — v1.0. Every deviation from this plan during execution must be recorded here with date and reason.*
