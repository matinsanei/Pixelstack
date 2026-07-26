# DESIGN.md

Architecture decisions, system design rationale, and technical trade-offs for PixelStack Enterprise.

---

## Why This Architecture

PixelStack solves three problems that monolithic e-commerce platforms can't:

1. **Marketing autonomy** — CMS-driven layouts let non-technical teams recompose pages without deploys
2. **Zero downtime** — Every layer has redundancy: PostgreSQL streaming replication, Redis Sentinel failover, MinIO erasure coding
3. **Performance at scale** — Multi-tier caching (Varnish 10GB → Redis → in-memory) serves 95% of requests without hitting the application

---

## Key Design Decisions

### 1. Dual Database Pools (Write/Read Splitting)

**Decision:** Two separate Drizzle pools — `db` writes through PgBouncer, `readDb` reads from a replica.

**Why:** PgBouncer in transaction mode can't guarantee session stickiness needed for read-after-write consistency. Separating pools lets us:
- Route writes through the connection pooler (connection efficiency)
- Route reads directly to replicas (lower latency, no pooler overhead)
- Prevent stale reads on checkout flows

**Trade-off:** Slightly more complex code (must remember which pool to use), but eliminates an entire class of consistency bugs.

### 2. Static Imports for CMS Blocks

**Decision:** All 15 CMS blocks use static ES module imports. No `next/dynamic()`.

**Why:** Dynamic imports break Vercel's static analysis and ISR caching. Static imports:
- Guarantee bundle inclusion at build time
- Enable proper tree-shaking
- Allow Varnish to cache the full rendered HTML
- Make the ComponentMap a simple lookup object

**Trade-off:** Larger initial bundle, but Varnish's 10GB cache absorbs this completely.

### 3. Server-Driven UI with Artemis

**Decision:** CMS stores only `componentId` + `props`. The API enriches with full component code before sending to the frontend.

**Why:** This decouples content from code:
- Marketing can update props without developer involvement
- Code updates don't require CMS content migration
- Artemis components are pre-transpiled plain JS (no JSX, no imports) — safe to execute via `new Function()`

**Trade-off:** Extra API call per page load, but the Layout Enricher batches requests and caches aggressively.

### 4. ZarinPal auto_verify=true

**Decision:** Always use `auto_verify=true` for ZarinPal. Never trust callback status alone.

**Why:** Iranian banks have unreliable callback delivery. With `auto_verify`:
- Bank verifies the transaction server-side regardless of callback
- Our Reconciliation cron syncs the status
- Zero transaction loss possible (99.9% — remaining 0.1% is simultaneous bank + our server failure)

**Trade-off:** Slightly higher latency on the payment page (bank does verify before redirect), but eliminates the entire "lost transaction" failure mode.

### 5. Production-only Strapi

**Decision:** Strapi always runs in production mode (`strapi build` + `strapi start`). No HMR, no Content-Type Builder in the running container.

**Why:** Strapi's dev mode leaks memory, exposes the Content-Type Builder (which can destroy schemas), and runs unoptimized queries. Production mode:
- Pre-builds the admin panel (faster loads)
- Disables schema modification at runtime
- Reduces memory footprint by ~40%

**Trade-off:** Schema changes require a rebuild + redeploy cycle, but this is the correct workflow for production CMS.

### 6. Multi-Tier Cache Hierarchy

**Decision:** Three cache layers — L1 (node-cache in-process), L2 (Redis), L3 (Varnish 10GB).

**Why:** Each layer serves a different access pattern:
- **L1 (node-cache):** Hot data within a single API worker (session, user preferences). Sub-millisecond.
- **L2 (Redis):** Shared across workers, persists across restarts. ~1ms.
- **L3 (Varnish):** Full HTTP response cache. Serves at network speed. Eliminates application processing entirely.

**Trade-off:** Cache invalidation complexity (solved by the 5-layer cascade in the Saleor webhook handler).

---

## Data Flow: Page Request

```
Client → Traefik (TLS) → HAProxy → Varnish
    │                                    │
    │                              Cache HIT? → Return cached HTML
    │                                    │
    │                              Cache MISS → NGINX → Next.js
    │                                                │
    │                                          Custom API
    │                                          ├── Layout (Strapi)
    │                                          ├── Products (Saleor GraphQL)
    │                                          ├── Enrichment (Artemis API)
    │                                          └── Cache layers (L1 → L2)
    │
    └── Response → Varnish caches → Client
```

---

## Data Flow: Payment

```
Checkout → Custom API → ZarinPal Request
    │                       │
    │                       └── Save transaction (status: pending)
    │
    ├── Redirect to bank → User pays
    │                       │
    │                  Bank auto_verifies
    │                       │
    │                  Callback → Custom API
    │                       │
    │                  Verify → Update transaction (paid)
    │                       │
    │                  Create Saleor Order
    │
    └── Reconciliation Cron (every 5 min)
         └── Finds pending transactions → Verify with bank → Sync status
```

---

## Infrastructure Topology

```
                    ┌─────────────────────────────────┐
                    │         Traefik (Edge)           │
                    │    TLS termination + routing     │
                    └──────────────┬──────────────────┘
                                   │
                    ┌──────────────┴──────────────────┐
                    │       HAProxy (L7 Load Balancer) │
                    │    8 threads · 30K maxconn       │
                    └──────────────┬──────────────────┘
                                   │
                    ┌──────────────┴──────────────────┐
                    │       Varnish (10GB RAM Cache)   │
                    │    4000 threads · 95% hit ratio  │
                    └──────────────┬──────────────────┘
                                   │
                    ┌──────────────┴──────────────────┐
                    │       NGINX (Brotli/Gzip)        │
                    │    Static assets + image cache   │
                    └──────────────┬──────────────────┘
                                   │
              ┌────────────────────┼────────────────────┐
              │                    │                    │
     ┌────────┴────────┐ ┌────────┴────────┐ ┌────────┴────────┐
     │   Next.js (×4)  │ │  Admin Panel    │ │  Artemis FE     │
     │   SSR + ISR     │ │  React/Vite     │ │  Component UI   │
     └────────┬────────┘ └────────┬────────┘ └────────┬────────┘
              │                    │                    │
              └────────────────────┼────────────────────┘
                                   │
                    ┌──────────────┴──────────────────┐
                    │       Custom API (4 workers)     │
                    │    Node.js/Express/Drizzle       │
                    └──────────────┬──────────────────┘
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         │                         │                         │
┌────────┴────────┐      ┌────────┴────────┐      ┌────────┴────────┐
│ PostgreSQL (HA) │      │  Redis (HA)     │      │  MinIO (4-node) │
│ Primary + 2 Repl│      │  Sentinel (×3)  │      │  S3-compatible  │
│ PgBouncer pool  │      │  Master + 2 Repl│      │  Nginx LB       │
└─────────────────┘      └─────────────────┘      └─────────────────┘
```

---

## Security Model

| Layer | Mechanism |
|:---|:---|
| Edge | Traefik TLS + Let's Encrypt |
| Authentication | Authelia SSO (TOTP + Password) |
| API | Session cookies (httpOnly, SameSite) |
| Rate Limiting | Per-IP, per-route express-rate-limit |
| Webhooks | HMAC-SHA256 signature verification |
| Database | PgBouncer transaction pooling, scram-sha-256 |
| Secrets | `.env` files (never committed) |

---

## Scaling Strategy

| Component | Current | Scale Path |
|:---|:---|:---|
| Custom API | 4 workers (cluster) | Add containers behind HAProxy |
| Next.js | 4 standalone instances | Add instances, Varnish absorbs |
| PostgreSQL | 1 primary + 2 replicas | Add read replicas |
| Redis | 1 master + 2 replicas | Add replicas, shard if needed |
| MinIO | 4 nodes | Add nodes (erasure coding) |
| Varnish | 10GB single node | Add second node, DNS round-robin |

---

## Known Limitations

1. **Strapi schema changes** require container rebuild (no hot-migration)
2. **Artemis components** must be pre-transpiled (no live JSX compilation)
3. **Varnish single node** — no HA for the cache layer (acceptable for v1)
4. **ClickHouse** is defined but currently disabled (resource constraints)
5. **Monitoring stack** (Prometheus/Grafana) is disabled in current deployment

---

## Tech Debt & Future Work

- [ ] Enable ClickHouse for analytics (user behavior tracking)
- [ ] Re-enable full monitoring stack (Prometheus + Grafana + AlertManager)
- [ ] Sep (Saman) payment gateway integration
- [ ] HTTP/3 at Traefik edge
- [ ] Strapi minor version upgrade
- [ ] Kubernetes manifests for cloud deployment
