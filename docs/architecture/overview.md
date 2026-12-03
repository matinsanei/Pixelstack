# PixelStack Enterprise & Artemify Platform Architecture

> Platform: PixelStack Enterprise / Artemify Platform (`artemify.cloud`)  
> Architecture: High-Performance Multi-Tenant Commerce, Content, and Realtime Engine  
> Status: Fully Operational

---

## 1. System Topology and Ingress

The platform operates as a unified, high-density container stack orchestrated via Docker Compose:

```
[ Client / Browser ]
        │
        ▼ (HTTPS / WSS)
[ Cloudflare DNS & Edge ]
        │
        ▼
[ Host Port 443: Traefik Edge Router (TLS Termination & SNI Host Routing) ]
        │
   ┌────┴──────────────────────────┬─────────────────────────────┐
   │                               │                             │
   ▼                               ▼                             ▼
[ Artemify Hub ]         [ Traffic Acceleration ]      [ Custom API BFF ]
 (Provisioning)            HAProxy -> Varnish -> Nginx  (Node.js Cluster :3000)
                                   │                             │
                                   ▼                             │
                         [ Next.js Storefront ]                  │
                          (:3001 SSR & Turbopack)                │
                                                                 │
   ┌─────────────────────────────────────────────────────────────┤
   │ Inter-Service Communication                                 │
   ▼                                                             ▼
[ Social-Rust Core ]                                   [ Saleor-Rust Commerce ]
 - Native Rust CMS Engine                               - High-Performance Commerce
 - Feed & Recommendations                               - GraphQL Engine
 - gRPC Authenticated Service                           - Ephemeral Token Handshake
 - Content Moderation                                   - Dedicated DB & Redis
   │                                                             │
   └─────────────────────────────┬───────────────────────────────┘
                                 │
                                 ▼
                     [ Storage & Infrastructure ]
                      - PostgreSQL Primary & Read Replicas (PgBouncer)
                      - Redis Master & Sentinels
                      - MinIO S3 Distributed Object Storage
                      - Realtime WebSocket & CinemaSync
                      - Artemis WASM Plugin Guard
```

---

## 2. Core Service Directory

| Service | Source Location | Runtime / Tech | Port | Core Responsibilities |
|---------|-----------------|----------------|------|------------------------|
| **Traefik** | `traefik/` | Go / Binary | `:80`, `:443` | Edge routing, wildcard TLS termination, dynamic SNI routing |
| **Custom API (BFF)** | `platform/apps/api` | Node.js / Express Cluster / Drizzle ORM | `:3000` | Platform orchestrator, auth, cart, order management, payment routing |
| **Web Storefront** | `platform/apps/web` | Next.js 16 App Router / React 19 | `:3001` | High-speed storefront, localized UI, server components |
| **Admin VIP** | `platform/apps/admin-vip` | React / Vite SPA | `:4028` | Multi-tenant administrative dashboard, moderation, analytics |
| **Hub Portal** | `hub/` | Next.js / TypeScript | `:4030` | Artemify merchant provisioning, terminal SSE updates, tenant lifecycle |
| **Social-Rust** | `social-rust/` | Rust (Tokio / Tonic gRPC) | Internal | Native CMS, feeds, SDUI layout engine, moderation |
| **Saleor-Rust** | `saleor-rust/` | Rust (Tokio / Async GraphQL) | `:8000` | Compiled commerce core, orders, variants, stock, catalog |
| **Realtime** | `platform/apps/api` | WebSocket (ws / uWS) | `:3002` | Real-time events, CinemaSync synchronized video streaming |
| **Plugin Guard** | `cms-middleware/` | WebAssembly / Rust | Internal | Artemis WASM sandbox validation (replaces browser dynamic eval) |
| **PostgreSQL & PgBouncer** | `database-infrastructure/` | PostgreSQL 16 + PgBouncer | `:5432`, `:6432` | Dual connection pool (read/write), high-availability cluster |
| **Redis** | `redis/` | Redis 7 + Sentinels | `:6379`, `:26379` | Session storage, rate limiter sliding windows, distributed locks |
| **MinIO S3** | `minio/` | Distributed MinIO | `:9000`, `:9001` | S3-compatible media and asset storage |

---

## 3. Domain Ownership

The stack is organized into three Compose profiles. The full service →
profile → source mapping lives in
[`coexistence-and-profiles.md`](coexistence-and-profiles.md); the summary is:

| Profile | Owner | Runs |
|---------|-------|------|
| `core` | Shared platform | PostgreSQL/PgBouncer, Redis + Sentinels, MinIO, Traefik, LLDAP, time-sync, Nexus, mailpit, backups |
| `commerce` | PixelStack | `custom-api`, `web-frontend` (Next.js storefront), `admin-frontend`, Saleor-Rust/Saleor API, HAProxy/Varnish/NGINX edge |
| `artemify` | Artemify | `hub`, `social-rust`, `realtime`, `plugin-guard`, `artemis-*`, `stoat-*`, TURN |

There is no Astro storefront in this tree: `platform/apps/web` (Next.js) is the
active storefront behind `web-frontend`.

---

## 4. Data Flow Patterns

### 3.1 Catalog Discovery (Sub-Millisecond Read Path)
1. Browser requests product list or details page.
2. Ingress passes through Varnish and Nginx cache layers.
3. If uncached, Next.js queries Custom API BFF.
4. Custom API reads directly from PostgreSQL materialized views (`product_details_view`, `products_search_view`).
5. Response renders in Next.js Server Components with JSON-LD SEO metadata.

### 3.2 Dynamic Server-Driven UI (SDUI)
1. Content layout trees are stored natively in `social-rust`.
2. BFF requests compiled component layouts via gRPC.
3. Artemis engine matches layout blocks with pre-compiled WebAssembly or React components.
4. Client executes verified component logic without running dynamic browser string evaluation (`new Function()` is deprecated).

### 3.3 Multi-Tenant Isolation
1. Dynamic subdomain convention: `<merchant>.artemify.cloud`.
2. Traefik resolves tenant subdomain and injects tenant context headers.
3. Custom API namespaces database queries, sessions, media storage, and OTP credentials cryptographically per `shop_id`.
4. Tenant secrets are encrypted using AES-256-GCM and never leaked across shard boundaries.

### 3.4 Resilient E-Commerce Flow
1. Cart stored in local PostgreSQL with `FOR UPDATE` transaction locks.
2. Gateway payment executed via ZarinPal with `auto_verify: true`.
3. Post-payment callback executes under an atomic transaction with TOCTOU replay guards.
4. Orders are finalized in Saleor-Rust via `transactionCreate` and `checkoutComplete` using the ephemeral handshake token.
5. Automated 5-minute reconciliation cron resolves any dropped or stranded transactions.
