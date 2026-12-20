# CLAUDE.md

This file provides architectural context and operational rules for AI agents and developers working in this repository.

---

## Git Workflow & Code Review Rules (MANDATORY)

1. **NEVER push directly to `main`**: Direct pushes to `main` are strictly prohibited for all developers and AI agents.
2. **Pull Request Required**: Always create a dedicated feature/fix branch (e.g., `feat/...`, `fix/...`, `security/...`), push that branch, and open a Pull Request against `main`.
3. **CodeRabbit Review Gate (`@coderabbitai review`)**: Every Pull Request MUST post a comment containing `@coderabbitai review` on its own line to trigger **CodeRabbit** (`https://app.coderabbit.ai/`), wait for CodeRabbit's review to complete, and pass all GitHub Actions CI & Security Scan checks before merging into `main`.
4. **Resolve Findings Before Merge**: All critical/high issues and CodeRabbit review comments must be addressed or explicitly resolved before merging the PR.

---

## Project Overview

PixelStack Enterprise powers the **Artemify Platform** (`artemify.cloud`) — an enterprise-grade multi-tenant e-commerce, content, and real-time streaming ecosystem. It provides instant merchant shop provisioning, cryptographic tenant isolation, dynamic subdomain routing (`<shop>.artemify.cloud`), compiled Rust commerce and CMS microservices, and server-driven UI via Artemis WebAssembly sandboxing.

Architecture: Multi-container Docker Compose stack with zero-env bootstrap capability on dedicated server infrastructure (~8GB+ RAM, 4+ vCPU).

---

## Core Services

| Service | Location | Runtime | Port | Purpose |
|---------|----------|---------|------|---------|
| **Custom API (BFF)** | `platform/apps/api` | Node.js Express cluster (2 workers) | `:3000` | Platform orchestrator. Drizzle ORM, dual PostgreSQL pools (`db` -> PgBouncer w, `readDb` -> replica r). |
| **Web Storefront** | `platform/apps/web` | Next.js 16 App Router / React 19 / Turbopack | `:3001` | Storefront. Route groups `(main)` and `(auth)`. |
| **Admin Panel** | `platform/apps/admin-vip` | React / Vite SPA | `:4028` | Multi-tenant administrative dashboard, moderation, analytics. |
| **Artemify Hub** | `hub/` | Next.js / TypeScript | `:4030` | Multi-tenant automated merchant provisioning portal with live SSE terminal. |
| **Social-Rust Core** | `social-rust/` | Rust (Tokio / Tonic gRPC) | Internal | High-performance native CMS, feed engine, SDUI layout delivery, and moderation (replaced Strapi & Payload CMS). |
| **Saleor-Rust** | `saleor-rust/` | Rust (Tokio / Async GraphQL) | `:8000` | High-performance commerce engine. GraphQL API, dedicated `saleor-db` and `saleor-redis`. |
| **Artemis Engine** | `cms-middleware/` | Node / Rust / WASM (`plugin-guard`) | `:3100` | Server-driven UI (SDUI). Pre-compiled components and WebAssembly plugin sandbox (browser `new Function()` dynamic eval is deprecated). |
| **Realtime Service** | `platform/apps/api` | WebSocket (ws / uWS) | `:3002` | Real-time events, presence, and CinemaSync synchronized video streaming. |

### Infrastructure
PostgreSQL 16 (primary + replica via PgBouncer), Redis 7 (master + replicas + sentinels), MinIO S3 (distributed object storage), Traefik (edge routing and wildcard TLS termination), HAProxy, Varnish, NGINX.

### Data Flow

```
Browser -> Traefik :443 -> HAProxy -> Varnish -> NGINX -> web-frontend (:3001)
                                                               ↓
                                                      Custom API (:3000)
                                                      /        |        \
                                            Social-Rust   Saleor-Rust   Artemis API
                                            (Native CMS)   (Commerce)    (WASM Sandbox)
```

**Server-Driven UI:** Layout trees stored in `social-rust` -> Custom API enriches with `saleor-rust` commerce data -> Next.js renders via static `COMPONENT_MAP` (`src/modules/cms/registry/ComponentMap.tsx`) or executes verified plugins through `plugin-guard` WebAssembly sandbox.

---

## E-Commerce & Payments

Full end-to-end commerce pipeline:

| Feature | Implementation |
|---------|---------------|
| Cart | PostgreSQL JSONB in `carts` table with `FOR UPDATE` transaction locks. |
| Checkout | Multi-step checkout: address -> OTP phone verification -> delivery selection -> payment. |
| Payment Gateways | ZarinPal gateway + Cash on Delivery (COD). Atomic transaction locking on callbacks. |
| Reconciliation | Automated cron running every 5 minutes (`reconciliation.service.ts`). Dead-letter queue table `failed_reconciliations`. |
| Saleor Integration | GraphQL via BFF. Ephemeral token handshake (`scripts/generate-saleor-token.mjs`), circuit breaker, 10s timeout, exponential backoff retries. |

### Saleor-Rust Commerce Notes
- **Pinned Saleor Version & Dashboard Compatibility (MANDATORY)**: `saleor-rust` targets **Saleor `3.23.56`** with **Saleor Dashboard `fa-3.23.33`** (`ghcr.io/matinsanei/saleor-dashboard:fa-3.23.33`). All Dashboard operations used by operators MUST work cleanly against `saleor-rust` with zero schema/type drift. Never bump Dashboard or upstream parity tests independently.
- **Parity Test Scope**:
  - **Must-Pass (Zero Compromises)**: `graphql/order` and `graphql/checkout` (strict atomicity & concurrency at every step), `graphql/product`, `graphql/warehouse`, `graphql/discount`, `graphql/shipping`, `graphql/channel`, `graphql/tax`, `graphql/page`, `graphql/giftcard`, `graphql/app`, `graphql/invoice`, `graphql/csv`, `graphql/thumbnail`, `graphql/shop`, permissions checks, and HTTP black-box `tests/e2e/`.
  - **Explicitly Out-of-Scope**: Saleor's built-in payment gateway tests (replaced by PixelStack's custom payment system & orchestrator) and Saleor's built-in user creation / auth flow tests (custom PixelStack auth lifecycle).
- **Dynamic Token Handshake**: `scripts/generate-saleor-token.mjs` negotiates App tokens dynamically with `HANDLE_PAYMENTS` and `HANDLE_CHECKOUTS` permissions via database discovery, eliminating hardcoded static secrets.
- **Product Webhook**: `POST /api/webhooks/saleor/product` triggers concurrent materialized view refresh and Varnish / Next.js ISR cache purges.
- **Materialized Views**: `product_details_view` and `products_search_view` in `saleor-db` provide sub-millisecond catalog reads and autocomplete.

---

## Zero-Env Bootstrapping

The platform supports zero-env container bootstrapping:
- Fallback secrets and hardcoded static passwords have been purged from `docker-compose.yml`.
- Docker Compose parameter expansion defaults allow the stack to initialize gracefully without requiring manual `.env` file intervention. `scripts/stoat-init.sh` generates the required shared `STOAT_RABBIT_PASS` into `.env` (mode 0600) when missing; run it once before the first `docker compose up -d`.
- Ephemeral tokens and internal service discovery negotiate communication credentials at runtime.

---

## Performance & Concurrency Rules

1. **PgBouncer in Transaction Mode**: All row-level locks (`SELECT ... FOR UPDATE`) must execute strictly inside `db.transaction(async (tx) => ...)` on the same client connection.
2. **Rate Limiting**: Sliding-window rate limiters use atomic Redis Lua scripts (`eval`) in `middleware/rate-limiter.middleware.ts`.
3. **Outbound Timeouts**: Outbound service calls (Saleor-Rust, payment gateways, SMS relays) must enforce `AbortController` timeouts (10s) and route through circuit breakers.
4. **Log Hygiene**: Sensitive tokens, passwords, and payment card details must be scrubbed from stdout logs. Default logging level is `LOG_LEVEL=info`.
5. **No Client Code Evaluation**: Never execute dynamic JavaScript strings via `new Function()`, `eval()`, or unverified DOM injection.

---

## Operational Documentation

Consult the [`docs/`](docs/README.md) directory for comprehensive technical references:
- [System Architecture](docs/architecture/overview.md)
- [Multi-Tenancy Guide](docs/architecture/multi-tenancy.md)
- [Zero-Env Compose](docs/architecture/zero-env-compose.md)
- [Saleor-Rust Commerce](docs/architecture/saleor-rust-commerce.md)
- [Social-Rust CMS](docs/architecture/social-rust-cms.md)
- [Artemis SDUI & WASM](docs/architecture/artemis-sdui.md)
- [Realtime Protocol & CinemaSync](docs/architecture/realtime-protocol.md)
- [Payment System & Reconciliation](docs/ecommerce/payment-system.md)
- [Cart System](docs/ecommerce/cart-system.md)
- [Server Security](docs/security/server-security.md)
- [JWT Secret Rotation Runbook](docs/security/jwt-secret-rotation-runbook.md)
- [Backup & Disaster Recovery](docs/operations/backup-and-restore.md)
- [SSL & Domain Setup Guide](docs/operations/ssl-setup-guide.md)
- [Tenant Operations Runbook](docs/operations/tenant-ops-runbook.md)
- [Platform Upgrade Guide](docs/operations/upgrade-guide.md)
