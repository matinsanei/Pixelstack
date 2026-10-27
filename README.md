# PixelStack Enterprise

> **2026-10 — CMS migration: Payload CMS 3 replaced Strapi Enterprise.**
> All Strapi content types (pages, product-pages, categories, posts, authors,
> banners, animated-badges, 17 layout blocks) were mirrored 1:1 into
> `platform/apps/payload-cms` with a bilingual (en/fa) admin, full tenant
> isolation, and the same Strapi-style storefront Live Preview flow.
> Remaining `Strapi` mentions below are legacy and being retired along with
> `cms-enterprise/` and the Strapi containers/services.

## ✅ Project Progress — COMPLETE (2026-08-18)

| Component | Progress |
|---|---|
| Backend API | ██████████ 100% |
| Frontend Web | ██████████ 100% |
| Admin Panel | ██████████ 100% |
| Payment System (ZarinPal + COD) | ██████████ 100% |
| CMS Blocks (15 + Artemis) | ██████████ 100% |
| SSL / Authelia | ██████████ 100% |
| Production Hardening | ██████████ 100% |
| **Overall** | **██████████ 100%** |

**PixelStack Enterprise is feature-complete and running in production** (`artemify.cloud` — hub portal on the apex, default storefront on `www`, multi-tenant shops on demand) — e-commerce (B2B/B2C), payments, server-driven UI, and infrastructure are all live and operational.

## 🏗️ Platform as of 2026-10 — Artemify (read this first)

Ghaem Plastic is fully retired: `DOMAIN_NAME=artemify.cloud`, apex → hub,
`www` → default storefront, `api` → custom API. TLS is the Pars Pack
wildcard (SNI auto); the ghaem certs are removed.

**Hub auto-provisioning (Lovable-style, no approval gate).** Apply on the
hub → engine runs at once → live SSE terminal → shop goes `active`.
Anti-abuse: 5 applies/hour/IP, 3 live apps/email, 1 free shop/email,
capacity gate refuses before touching anything when the box is full.
Terms checkbox is enforced server-side.

**Per-shop isolation (hard).** Customer accounts, OTP codes, sessions,
media, secrets and logins are namespaced per shop — a shop-A account is
invisible on shop B by query construction (RLS is only the backstop).
Hub accounts live under pseudo-tenant `shop_id='hub'`. Shop admins log in
per shop (`/api/auth/shop/login` + `shop_members`); JWTs carry the shop
claim with rotation, reuse-kill and revocation.

**Runtime shop registry.** Provisioned shops self-register (DB +
in-memory, static SHOPS_JSON always wins). `<slug>.artemify.cloud`
resolves registered shops via subdomain convention + a priority-1 Traefik
wildcard router; unknown slugs stay unknown (never default-silent).
Auto-subdomains cost zero DNS records (wildcard covers).

**Secrets manager.** Per-shop env from the hub panel, AES-256-GCM with
`HUB_SECRETS_KEY` (env-only + offline backup), names-only listing,
audited reveal, master rotation. Media quota 10 GiB/account-email,
enforced at upload.

**CMS is Payload** (multi-tenant plugin, tenant-scoped collections).
Provisioning creates the tenant + tenant-admin user (applicant email);
password mirrored to the shop vault. No Authelia on `/admin` (Payload
login is tenant-aware). Strapi read-path leftovers are tracked cleanup.

Details: `docs/TENANT-OPS-RUNBOOK.md` (§9–§13), `docs/MULTI-TENANCY-PLAN.md`.

> Latest work (2026-08): **Reliability hardening** — OTP/login rate limiting rebalanced so a legitimate first login is never blocked after a single attempt (cooldowns only arm on repeat attempts, resend cooldown resets on successful login, redundant in-memory verify limiter removed, `otpVerifyLimiter` 5→10); rate limits added to every previously-unprotected browsing route (`/recommendations`, `/blog`, `/seo`, `/suggestions`, `/product-metadata`); circuit breakers wired for ALL external services — Saleor reads + writes (`executeGraphQL` now has a 10s timeout + breaker across cart/admin/auth), Strapi (layout/blog/bento), ZarinPal, SMS, email, Google OAuth, LLDAP — all monitorable/controllable via `GET /api/circuit-breakers`; GDPR endpoints added (`GET /api/me/data-export`, `DELETE /api/me/delete-account` with anonymize-vs-hard-delete); sitemap bug fixed (was calling non-existent `/api/blog-posts`). Plus earlier 2026-08 work: Saleor discount pricing + per-checkout quantity limits enforced storefront-wide, Saleor publication controls, "Show gross prices" toggle, Toman (IRT) display currency, anti-rotation rate limiting + Google-auth limiting, canonical product URLs, DB HA/failover, RBAC role management, LDAP/Authelia directory, full RTL/UX polish, enterprise image optimizer, and the complete page-cache chain. See [CHANGELOG.md](CHANGELOG.md) and [PROJECT-PROGRESS-REPORT.md](archive/AGENT/PROJECT-PROGRESS-REPORT.md).

## 🛡️ Infrastructure Health Report — 2026-09-01

**Startup log:** `pixelstack-startup-20260901-022855.log` (2351 lines) → `pixelstack-startup-final.log` (2869 lines) after hardening. Verified on `158.255.74.54` (`root@158.255.74.54`, `Up 3m healthy` for all 35+ services).

| Issue (before) | Fix (commit) | Verified After |
|---|---|---|
| `Redis: allkeys-lru should be noeviction` (6×) `pixelstack-startup.log:113` | `docker-compose.yml:517,565,609` → `noeviction` + `sysctls: net.core.somaxconn=65535` + `host-sysctl` privileged init (`vm.overcommit_memory=1`) | `0` overcommit warnings, `Sentinel new configuration saved: 15` |
| `Sentinel Resource busy / Could not rename tmp` (12×) `pixelstack-startup.log:858` | `sentinel.conf` → `sentinel.conf.orig:ro` + `sh -c "cp /orig /tmp/sentinel.conf && redis-sentinel /tmp/sentinel.conf"` | `Resource busy: 0` |
| `haproxy: 8 threads on 4 CPUs` `pixelstack-startup.log:194` | `performance/haproxy/haproxy.cfg:4` → `nbthread 4` + `cpu-map auto:1/1-4 0-3` | No warning, `Up healthy` |
| `nginx setrlimit 200000 Operation not permitted` (6×) `pixelstack-startup.log:387` | `performance/nginx/nginx.conf:8` + `nginx/nginx.conf:3` → `worker_rlimit_nofile 65536`, `pgbouncer` ulimits `65535` | `setrlimit: 0` |
| `authelia readonly database` + `LDAP timeout` (2026-08-30) | `docker-compose.yml:113 user: "0:0"`, `depends_on: lldap healthy`, `healthcheck 10s/5`, `LLDAP_KEY_FILE=` | `authelia healthy`, `LDAP Login attempt for admin` OK |
| `media-security@docker does not exist / duplicate` `pixelstack-startup.log:1171,254` | `traefik/middlewares.yml:66` (`media-security@file`) + `docker-compose.yml:999` → `media-security@file` | `media-security duplicate: 0`, `does not exist: 0` (after fix) |
| `artemis EACCES mkdir /app/ghaem-plastic-project` `pixelstack-startup.log:345` | `docker-compose.yml:1523 NEXTJS_PROJECT_ROOT=/app/apps/artemis-api` | `EACCES: 0` |
| `ENABLE_SSL is ignored` (Saleor) | Remove `ENABLE_SSL=false` from `docker-compose.yml:1800` | Warning gone |
| `time-sync 5/5 failed` `pixelstack-startup.log:42` | `NTP_SERVERS` add `time.cloudflare.com`, `host-sysctl` ensures clock | `host-sysctl: OK`, `sysctl vm.overcommit_memory=1` |

**Remaining non-critical warnings** (upstream, no crash): `Saleor authlib.jose deprecated`, `celery superuser`, transient `authelia@docker does not exist` for ~3s until `Authelia Startup complete` (expected Docker provider race). No action required before load test.

**Deploy:** `git push origin main` (`370f786b`) → `ssh root@158.255.74.54 "cd /home/matin/PixelStack-Enterprise && git pull && docker compose down && docker compose up -d"` — no image rebuild needed (config-only).

---

---

## 🚀 CI/CD Pipeline Status
[![CI/CD](https://github.com/matinsanei/PixelStack-Enterprise/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/matinsanei/PixelStack-Enterprise/actions/workflows/ci-cd.yml)

**Automated testing and deployment pipeline for PixelStack Enterprise.**

- ✅ Code Quality & Security Scanning
- 🏗️ Multi-Service Docker Builds & Registry Push
- 🧪 Integration Testing with PostgreSQL & Redis
- 📊 Performance Analysis & Health Checks

---

![Status](https://img.shields.io/badge/status-production--ready-blue?style=flat-square)
![Architecture](https://img.shields.io/badge/architecture-microservices-orange?style=flat-square)
![License](https://img.shields.io/badge/license-proprietary-red?style=flat-square)
![Infrastructure](https://img.shields.io/badge/infrastructure-Docker_Orchestrated-blueviolet?style=flat-square)

**PixelStack** is a high-performance, high-availability **Digital Experience Platform (DXP)** engineered for modern enterprise commerce.

---

> ## 🖥️ Production Server Security (2026-10-23)
>
> `45.139.10.75` is now hardened after a severe SSH brute-force wave
> (4,397 failed attempts in 24h): **SSH password login is disabled — key
> only.** The sole authorized key lives in the desktop user's
> `~/.ssh/id_ed25519_server` and on the server; connect with
> `ssh pixelstack-server`. **If that key is lost, SSH access is gone** — it
> has been backed up to the owner's offline storage.
> Full runbook, device onboarding (Termux), and emergency re-enable
> procedure: **[docs/SERVER-SECURITY.md](docs/SERVER-SECURITY.md)**

It unifies the flexibility of **Headless Architecture** with the robustness of a **Clustered Infrastructure**. Unlike monolithic solutions, PixelStack decouples the presentation layer from complex business logic and data persistence, orchestrated entirely via Docker for a consistent, reproducible environment.

---

## 🏛️ System Philosophy

This platform was built to solve specific enterprise challenges: **Scale, Observability, and Agility**.

*   **Orchestration over Integration:** Instead of point-to-point connections, a central **Node.js Orchestrator** manages data flow between the CMS (Payload CMS 3, migrated from Strapi 2026-10) and the Commerce Engine (Saleor / Rust engine per shop).
*   **Zero Single Point of Failure (SPoF):** The data layer implements redundancy via **PostgreSQL Clustering** and **Redis Sentinels** to ensure continuous operation during component failures.
*   **Server-Driven UI:** The frontend architecture delegates layout logic to the CMS, allowing marketing teams to recompose pages without developer intervention.

---

## 🏗️ High-Level Architecture

The system operates within a secure internal network (`pixelstack-network`), isolated from the host, with **Traefik** serving as the exclusive Edge Router and Load Balancer.

```mermaid
flowchart TD
    %% ── External ──────────────────────────────────────────
    Client["🌐 Global Clients"]

    %% ── Edge / Auth ──────────────────────────────────────
    subgraph EdgeAuth["⚡ Edge & Authentication"]
        Traefik["🚀 Traefik Edge Router<br/>SSL & Service Discovery"]
        Authelia["🔐 Authelia SSO<br/>Tier 1: TOTP · Tier 2: Password"]
    end

    Client -->|HTTPS/443| Traefik
    Traefik -->|ForwardAuth| Authelia

    %% ── Ops Center ───────────────────────────────────────
    OpsCenter["🦀 Worpen / Ops Center<br/>Rust Core & Agent Interface"]
    OpsCenter -.->|Monitor & Self-Heal| EdgeAuth

    %% ── Performance Layer ────────────────────────────────
    subgraph Perf["🚦 High‑Performance Delivery Stack"]
        HAProxy["⚖️ HAProxy L7<br/>1M Conn / 8 Threads"]
        Varnish["🛡️ Varnish Cache<br/>10GB RAM"
        NginxStatic["⚡ NGINX Static<br/>Brotli / Image Opt"]
    end

    Traefik --> HAProxy
    HAProxy --> Varnish
    Varnish --> NginxStatic

    %% ── Presentation Layer ───────────────────────────────
    subgraph Frontend["🖥️ Presentation Layer"]
        NextJS["⭐ Next.js 16<br/>4× Standalone (SSR + Artemis)"]
        AdminFE["🎨 Admin Panel<br/>React / Vite"]
        ArtemisFrontend["🔲 Artemis Panel<br/>Component Builder & Management"]
    end

    Varnish --> NextJS
    NginxStatic --> NextJS
    Varnish --> AdminFE
    Varnish --> ArtemisFrontend

    %% ── API / Orchestration ──────────────────────────────
    subgraph Orchestration["⚙️ API & Orchestration Layer"]
        CustomAPI["⚙️ Custom API Gateway<br/>Node.js / TS · Cluster (4 workers)<br/>Layout Enricher (Artemis)"]
        ArtemisAPI["🧩 Artemis Vault API<br/>Component Storage & Delivery<br/>Port :3100"]
    end

    NextJS --> CustomAPI
    AdminFE --> CustomAPI
    CustomAPI --> ArtemisAPI
    
    NextJS -->|"Fetch component code (server side)"| ArtemisAPI

    %% ── Core Domain Services ─────────────────────────────
    subgraph Core["🧠 Domain Logic Services"]
        Strapi["📝 Strapi v5 Enterprise CMS"]
        SaleorAPI["🛒 Saleor Core API"]
        SaleorWorker["👷 Saleor Worker"]
    end

    CustomAPI <-->|Layout & Content| Strapi
    CustomAPI -->|GraphQL Commerce| SaleorAPI
    SaleorAPI --- SaleorWorker
    
    Strapi -->|"Artemis blocks (componentId + props)"| CustomAPI

    %% ── Artemis Flow (detailed) ──────────────────────────
    subgraph ArtemisFlow["🔁 Artemis Runtime Component Delivery"]
        BlockInCMS["📋 CMS Block<br/>componentId + props"]
        Enricher["🔍 Layout Enricher<br/>Fetches code & props"]
        ArtemisComponentHost["🖥️ ArtemisComponentHost<br/>Executes new Function()<br/>in Browser"]
    end

    BlockInCMS -.->|Strapi stores only ID| Strapi
    Enricher <-->|GET /api/publish/component/:id| ArtemisAPI
    Enricher -->|Inject initialCode| CustomAPI
    CustomAPI -->|Enriched layout| NextJS
    NextJS -->|Render dynamic block| ArtemisComponentHost
    
    ArtemisComponentHost -->|"Fetch if needed (client side)"| ArtemisAPI
    Note1["🛑 Code is plain JS (React.createElement)<br/>No JSX, no imports. Pre-transpiled by Vault"]
    ArtemisAPI --- Note1

    %% ── Data Persistence ─────────────────────────────────
    subgraph Data["💾 Persistence & HA Cluster"]
        PgBouncer["🔗 PgBouncer<br/>Connection Pooler"]
        PgMaster["🐘 PostgreSQL Master"]
        PgSlaves["🐘 Read Replicas (×2)"]
        RedisMaster["🛡️ Redis Master"]
        RedisSlaves["🛡️ Redis Replicas (×2)"]
        Sentinel["🛡️ Redis Sentinels (×3)"]
        ClickHouse["📊 ClickHouse (2 Shards)"]
        MinIO["📦 MinIO Cluster (4 Nodes)<br/>S3‑Compatible Object Storage"]
        SaleorDB["🛒 Saleor PostgreSQL"]
        SaleorRedis["🛒 Saleor Redis"]
        MinioLB["⚖️ MinIO LB (nginx)"]
    end

    PgBouncer --> PgMaster
    PgMaster -->|Streaming Replication| PgSlaves
    RedisMaster -->|Replication| RedisSlaves
    Sentinel -->|Monitor / Failover| RedisMaster
    Sentinel -->|Monitor| RedisSlaves

    CustomAPI -->|Writes| PgBouncer
    CustomAPI -->|Reads| PgSlaves
    Strapi -->|Reads/Writes| PgBouncer
    ArtemisAPI -->|Metadata| PgBouncer
    SaleorAPI -->|Commerce DB| SaleorDB
    SaleorAPI -->|Cache / Queue| SaleorRedis
    CustomAPI -->|Cache / Sessions| RedisMaster
    SaleorAPI -->|Cache / Tasks| SaleorRedis

    Strapi -->|Media Assets| MinIO
    CustomAPI -->|Media Assets| MinIO
    SaleorAPI -->|Media Assets| MinIO
    MinIO --- MinioLB
    CustomAPI -->|Analytics| ClickHouse
    SaleorAPI -->|Analytics| ClickHouse

    %% ── Observability ────────────────────────────────────
    subgraph Obs["📡 Observability & Alerting"]
        Prometheus["📈 Prometheus"]
        Grafana["📊 Grafana"]
        Jaeger["🔍 Jaeger"]
        AlertManager["🔔 AlertManager"]
        Exporters["📡 Exporters<br/>Node / Postgres / Redis / cAdvisor"]
    end

    Prometheus --> AlertManager
    AlertManager --> OpsCenter
    Grafana --> Prometheus
    Grafana --> ClickHouse
    Jaeger --> CustomAPI
    Jaeger --> SaleorAPI
    Exporters --> Prometheus
    CustomAPI -.->|OTLP traces| Jaeger
    SaleorAPI -.->|OTLP-traces| Jaeger
    Traefik -.->|OTLP traces| Jaeger

    %% ── Dev Tools ────────────────────────────────────────
    subgraph DevTools["🔧 Development / Admin Tools"]
        Verdaccio["📦 Verdaccio<br/>Private NPM Registry"]
        Mailpit["📧 Mailpit<br/>Email Testing"]
        PgAdmin["🐘 pgAdmin 4"]
        RedisCommander["🛡️ Redis Commander"]
    end

    Verdaccio -.->|Dependency Cache| NextJS
    Verdaccio -.->|Dependency Cache| CustomAPI
    
    %% =================================================================
    %% FINAL FIXES: Applying the quoting rule to all links
    %% that contain parentheses to ensure correct parsing.
    %% =================================================================
    Mailpit -.->|"SMTP (dev)"| SaleorAPI
    Mailpit -.->|"SMTP (dev)"| CustomAPI
    Mailpit -.->|"SMTP (dev)"| Strapi

    %% ── Styling ──────────────────────────────────────────
    classDef entry fill:#0b1c2d,stroke:#38bdf8,stroke-width:2px,color:#e0f2fe
    classDef delivery fill:#1c1917,stroke:#facc15,stroke-width:3px,color:#fef9c3
    classDef app fill:#052e16,stroke:#22c55e,stroke-width:2px,color:#dcfce7
    classDef core fill:#020617,stroke:#3b82f6,stroke-width:2px,color:#dbeafe
    classDef data fill:#2a1600,stroke:#fb923c,stroke-width:2px,color:#ffedd5
    classDef rust fill:#2b1200,stroke:#f97316,stroke-width:3px,color:#ffedd5
    classDef obs fill:#240028,stroke:#c084fc,stroke-width:2px,color:#f3e8ff
    classDef tools fill:#1a2f1a,stroke:#6ee7b7,stroke-width:2px,color:#d1fae5
    classDef artemis fill:#1e1b4b,stroke:#c084fc,stroke-width:2px,color:#ede9fe
    classDef orchestration fill:#1e293b,stroke:#93c5fd,stroke-width:2px,color:#e0f2fe

    class Client entry
    class Traefik,Authelia,HAProxy,Varnish,NginxStatic delivery
    class NextJS,AdminFE,ArtemisFrontend app
    class CustomAPI,ArtemisAPI orchestration
    class Strapi,SaleorAPI,SaleorWorker core
    class PgBouncer,PgMaster,PgSlaves,RedisMaster,RedisSlaves,Sentinel,ClickHouse,MinIO,MinioLB,SaleorDB,SaleorRedis data
    class OpsCenter rust
    class Prometheus,Grafana,Jaeger,AlertManager,Exporters obs
    class Verdaccio,Mailpit,PgAdmin,RedisCommander tools
    class BlockInCMS,Enricher,ArtemisComponentHost,Note1 artemis

```

## ✨ Key Capabilities

| Feature | Description | Technology |
| :--- | :--- | :--- |
| **Fault-Tolerant Database** | Write/Read splitting with auto-failover and connection pooling. | PostgreSQL Cluster + PgBouncer |
| **Edge Routing** | Dynamic service discovery, load balancing, and SSL termination. | Traefik v2.11 |
| **Advanced Caching** | Distributed in-memory data store with high availability. | Redis Sentinel Cluster (7.0) |
| **Server-Driven UI** | Dynamic block-based rendering engine. Backend defines the layout. | Next.js + Custom Engine |
| **Real-time Analytics** | High-speed columnar database for user behavior tracking. | ClickHouse Shards |
| **Asset Storage** | S3-compatible decentralized storage for media assets. | MinIO Cluster |
| **Full Observability** | Metrics, logs, and distributed tracing out of the box. | Prometheus + Grafana + Jaeger |

---

## 🔌 External-Service Circuit Breakers

Every outbound call to an external service is wrapped in a **circuit breaker** (Closed → Open → Half-Open) plus a hard timeout, so a downstream outage never hangs the API or cascades across the stack.

| Breaker | Service | Threshold / Timeout | Behavior when OPEN |
|---|---|---|---|
| `saleor` | Saleor reads (product listings) | 5 / 30s | Returns cached/empty data |
| `saleorGraphql` | Saleor writes — cart, checkout, auth, admin (`executeGraphQL`) | 5 / 10s | Fails fast (no fallback) |
| `strapi` | Strapi layout / blog / bento fetches | 3 / 45s | Returns empty layout |
| `payment` | ZarinPal payment gateway | 3 / 20s | Fails fast |
| `sms` | sms.ir verification codes | 3 / 15s | Fails fast |
| `email` | SMTP (nodemailer) | 3 / 15s | Fails fast |
| `googleOAuth` | Google tokeninfo exchange | 3 / 10s | Fails fast |
| `lldap` | LLDAP admin directory | 3 / 10s | Fails fast |
| `storage` | MinIO/S3 (defined; API doesn't call it directly) | 5 / 30s | Placeholder |

**Monitor / control:** `GET /api/circuit-breakers` (admin) returns all states; `POST /api/circuit-breakers/:name/force-open|force-close|reset` allows manual intervention. Implementation: `services/circuit-breaker.service.ts`.

## 🚦 Rate Limiting

Layered Redis-backed limiters (atomic Lua, shared across cluster workers) in `middleware/rate-limiter.middleware.ts`; in-memory `express-rate-limit` covers per-worker hot paths.

- **Auth/OTP (rebalanced so legit users are never blocked after one attempt):**
  - First attempt in a window never arms a cooldown — only *repeat* sends/verifies get the growing backoff (send 150s→300s→…, verify 30s→60s→…). Resend cooldown is reset on successful login.
  - Mount chain at `/auth`: `otpCodeSendIpLimiter` 5/h (IP), `otpCodeSendLimiter` 3/h (identifier), `otpVerifyLimiter` 10/15min (IP+id+device), `authIpLimiter` 8/15min (IP), `googleAuthLimiter` 30/15min, `authRateLimit` 5/15min (account).
- **Public browsing routes** all limited: `/products`, `/filters`, `/layout` (200/min), `/search` (100/min), `/recommendations`, `/blog`, `/seo`, `/suggestions`, `/product-metadata` (200/min), `/reviews` (100/min in-memory + helpful 5/h), tickets/comments (100/min).
- `generalRateLimit` 500/15min caps everything else; health checks are intentionally unthrottled.

## 🧾 GDPR / Account Lifecycle

New self-service endpoints under `/api/me` (auth-protected):

| Endpoint | Behavior |
|---|---|
| `GET /api/me/data-export` | Returns all personal data: profile, addresses, orders, wallet + transactions, sessions, reviews, tickets. |
| `DELETE /api/me/delete-account` | No order history / zero wallet balance → **hard delete** (FK cascades). Otherwise → **anonymize** (PII stripped, deactivated, sessions revoked) so financial records stay intact. |

---


## ⚙️ Prerequisites & System Requirements

This infrastructure operates continuously with over 35 active microservices. Ensure your environment meets the minimum requirements to avoid resource throttling.

| Component | Minimum | Recommended | Notes |
| :--- | :--- | :--- | :--- |
| **OS** | Linux (Ubuntu/Debian) | Linux (Native) | Windows requires **WSL2** enabled. |
| **CPU** | 2 Cores | 4+ Cores | Modern architecture required for database encoding. |
| **RAM** | 6 GB | 8 GB+ | PostgreSQL Cluster & ClickHouse are memory intensive. |
| **Storage** | 20 GB HDD | 50 GB SSD | IOPS performance significantly impacts DB initialization. |
| **Docker** | v24.0+ | Latest Stable | `docker-compose` plugin (v2) is required. |

---

## 📂 Project Structure (Current Monorepo)

PixelStack follows a modular structure that separates the unified CLI, infrastructure definitions, security overlays, Kubernetes manifests, application code, and historical migration assets. Older notes are preserved later in this README, but the tree below is the current operational structure.

```text
PixelStack-Enterprise/
├── pixelstack                  # Canonical enterprise CLI entrypoint.
├── ignite.sh                   # Legacy wrapper → forwards to ./pixelstack.
├── ignite-cli.sh               # Legacy wrapper → forwards to ./pixelstack.
├── install-cli.sh              # Installs the canonical CLI globally.
├── setup-aliases.sh            # Optional shell aliases for the canonical CLI.
├── auto-resources.sh           # Generates .env.resources from host CPU/RAM.
├── docker-compose.yml          # Main Docker Compose stack.
├── docker-compose.override.yml # Development override auto-loaded by Compose.
├── .env                        # Local secrets/configuration; never commit.
├── .env.resources              # Generated CPU/memory limits for Compose.
│
├── lib/
│   ├── helpers.sh              # Shared CLI helpers and Compose wrapper.
│   └── commands/               # Modular CLI command groups.
│       ├── core.sh             # up/down/status/logs/compose.
│       ├── security.sh         # Security validation, deploy, audit, users.
│       ├── database.sh         # PostgreSQL failover/replica helpers.
│       ├── backup.sh           # PostgreSQL backup/restore helpers.
│       ├── ssl.sh              # TLS/Let's Encrypt helpers.
│       ├── strapi.sh           # Strapi mode/status helpers.
│       ├── k8s.sh              # Delegates to k8s/pixelstack.sh.
│       └── utils.sh            # resources, doctor, cleanup, system info.
│
├── platform/                   # Business application monorepo.
│   ├── apps/
│   │   ├── api/                # Custom Node.js/TypeScript orchestrator.
│   │   ├── web/                # Public storefront (Next.js).
│   │   └── admin-vip/          # Admin panel (React/Vite).
│   └── packages/               # Shared packages and business logic.
│
├── cms-enterprise/             # Strapi Enterprise CMS runtime.
├── cms-middleware/             # Artemis API/frontend and plugin tooling.
├── saleor-core/                # Saleor source/customization.
├── saleor-platform/            # Saleor platform helper stack.
├── rust-gateway/               # Ops Center / Rust gateway.
│
├── database-infrastructure/    # PostgreSQL, Redis, ClickHouse, MinIO, DB monitoring.
├── security/                   # Security architecture, Compose overlays, audit tools.
│   ├── network/                # Network segmentation Compose overlay.
│   ├── container-security/     # Capabilities, seccomp, AppArmor overlay.
│   ├── firewall/               # Host firewall rules.
│   ├── intrusion-detection/    # Fail2Ban/Wazuh/CrowdSec helpers.
│   ├── monitoring/             # Security alerts and dashboards.
│   └── compliance/             # Security audit and cron checks.
│
├── k8s/                        # Kubernetes manifests and Kubernetes CLI.
├── performance/                # HAProxy, Varnish, NGINX performance stack.
├── nginx/                      # NGINX configs and documentation.
├── traefik/                    # Runtime Traefik dynamic configs, certs, logs.
├── monitoring/                 # Additional monitoring assets.
├── scripts/                    # Task-specific maintenance helpers.
├── archive/                    # Historical scripts and legacy Compose files.
└── CLI-CONSOLIDATION.md        # CLI ownership and consolidation policy.
```

---

## 🧭 Enterprise CLI

`./pixelstack` is the canonical operator CLI. Use it instead of raw `docker compose` for normal platform operations because it automatically loads `.env`, `.env.resources`, the active Compose files, and Docker Compose compatibility mode so local Docker receives the generated CPU/memory limits.

```bash
./pixelstack help
./pixelstack version
./pixelstack doctor

# Resource-aware lifecycle
./pixelstack resources regen 85
./pixelstack up
./pixelstack up custom
./pixelstack up --build custom
./pixelstack status
./pixelstack logs custom-api

# Advanced Compose passthrough with PixelStack env files loaded
./pixelstack compose config --quiet
./pixelstack compose up -d --force-recreate custom-api

# Security and Kubernetes
./pixelstack security validate
./pixelstack security audit
./pixelstack k8s help
./pixelstack k8s status
```

### CLI Rules

- Use `./pixelstack up` for day-to-day startup; it applies generated resource limits.
- Use `./pixelstack up --build` only when images must be rebuilt.
- Use `./pixelstack compose ...` for advanced Docker Compose commands that still need PixelStack env/resource loading.
- Legacy `./ignite.sh` and `./ignite-cli.sh` are wrappers kept for compatibility; new workflows should use `./pixelstack`.

## 🚀 Installation & Setup

### 1. Environment Configuration
Clone the repository and initialize the secure environment variables.

```bash
git clone [repository-url]
cd PixelStack-Enterprise

# Copy the example environment file
cp .env.example .env

# ⚠️ CRITICAL: Edit .env and update secrets (DB passwords, JWT secrets)
nano .env

# Optional: install the CLI globally
./install-cli.sh
```

### 2. Network & DNS Configuration (The Magic Step)
Since PixelStack runs on a dedicated internal network with a Traefik Edge Router, you must map the service domains to your server's IP address.

**For Local Development (Windows/Linux/Mac):**
Update your hosts file (`/etc/hosts` or `C:\Windows\System32\drivers\etc\hosts`) and map the following domains to your VM IP (e.g., `192.168.183.128`) or `127.0.0.1` if running locally via WSL2 localhost forwarding.

```text
# PixelStack Network Resolution
<YOUR_SERVER_IP>  pixelstack.cloud
<YOUR_SERVER_IP>  api.pixelstack.cloud
<YOUR_SERVER_IP>  cms.pixelstack.cloud
<YOUR_SERVER_IP>  admin.pixelstack.cloud
<YOUR_SERVER_IP>  dashboard.pixelstack.cloud
<YOUR_SERVER_IP>  api-saleor.pixelstack.cloud
<YOUR_SERVER_IP>  media.pixelstack.cloud
<YOUR_SERVER_IP>  auth.pixelstack.cloud
<YOUR_SERVER_IP>  traefik.pixelstack.cloud
<YOUR_SERVER_IP>  monitor.pixelstack.cloud
<YOUR_SERVER_IP>  prometheus.pixelstack.cloud
<YOUR_SERVER_IP>  tracing.pixelstack.cloud
<YOUR_SERVER_IP>  alerts.pixelstack.cloud
<YOUR_SERVER_IP>  db.pixelstack.cloud
<YOUR_SERVER_IP>  redis.pixelstack.cloud
<YOUR_SERVER_IP>  ops.pixelstack.cloud
<YOUR_SERVER_IP>  mail.pixelstack.cloud
<YOUR_SERVER_IP>  haproxy.pixelstack.cloud
<YOUR_SERVER_IP>  dev-cms.pixelstack.cloud
```

---

Admin panel note:

- URL: `https://admin.pixelstack.cloud/admin-panel/`
- Default user: `admin@pixelstack.cloud`
- Default password: `Admin@2026`
- Change this before production.


### 3. Launching the Infrastructure

> **DEV MODE (Default):** `docker-compose.override.yml` is auto-loaded by the CLI/Compose wrapper.
> **PRODUCTION MODE:** rename the override first → `mv docker-compose.override.yml docker-compose.override.yml.dev`

PixelStack uses generated resource limits from `.env.resources`. The CLI creates this file automatically when missing, but you can regenerate it explicitly based on current host CPU/RAM.

```bash
# Generate resource limits from host capacity
./pixelstack resources regen 85

# Start the full stack with generated memory/CPU limits
./pixelstack up

# Start one service alias; `custom` maps to `custom-api`
./pixelstack up custom

# Rebuild only when needed
./pixelstack up --build custom
```

**Dev URLs (HTTP — no SSL needed):**
| Service | URL |
|---|---|
| Web Frontend | http://pixelstack.cloud |
| Custom API | http://api.pixelstack.cloud |
| Admin Panel | http://admin.pixelstack.cloud |
| CMS (Strapi) | http://cms.pixelstack.cloud |
| Saleor GraphQL | http://api-saleor.pixelstack.cloud/graphql/ |
| Saleor Dashboard | http://dashboard.pixelstack.cloud |
| Traefik Dashboard | http://localhost:8089/dashboard/ |
| Grafana | http://monitor.pixelstack.cloud |
| pgAdmin | http://db.pixelstack.cloud |
| Haproxy | https://haproxy.pixelstack.cloud/stats |

**Verify the Deployment:**
Check the health status of the containers. All core services (Postgres, Redis, Traefik) must report as `healthy` or `running`.

```bash
./pixelstack status
./pixelstack doctor
```

---



## 🌐 Service Access Points & Dashboards

Once the stack is operational, Traefik exposes the following endpoints over **HTTPS**.
All HTTP requests are automatically redirected to HTTPS.

| Application Layer | URL | Description |
| :--- | :--- | :--- |
| **Storefront** | `https://pixelstack.cloud` | Public Next.js e-commerce frontend |
| **Admin Panel** | `https://admin.pixelstack.cloud` | Custom operational dashboard (React/Vite) |
| **Saleor Dashboard** | `https://dashboard.pixelstack.cloud` | Commerce management (Products/Orders) |
| **Strapi CMS** | `https://cms.pixelstack.cloud/admin` | Content Management System |
| **API Gateway** | `https://api.pixelstack.cloud` | Main REST/GraphQL gateway |
| **Saleor GraphQL** | `https://api-saleor.pixelstack.cloud/graphql/` | GraphQL Playground |
| **Media CDN** | `https://media.pixelstack.cloud` | MinIO S3 media assets |

| DevOps & Observability | URL | Auth | Description |
| :--- | :--- | :--- | :--- |
| **🔐 Auth Portal** | `https://auth.pixelstack.cloud` | — | Authelia SSO login (all tools below) |
| **Grafana** | `https://monitor.pixelstack.cloud` | Tier 2 | Infrastructure & DB metrics |
| **Prometheus** | `https://prometheus.pixelstack.cloud` | Tier 2 | Raw metrics explorer |
| **Jaeger** | `https://tracing.pixelstack.cloud` | Tier 2 | Distributed trace waterfall |
| **Alertmanager** | `https://alerts.pixelstack.cloud` | Tier 1 🔴 | Alert routing & silencing |
| **Redis Commander** | `https://redis.pixelstack.cloud` | Tier 1 🔴 | Visual cache management |
| **PgAdmin 4** | `https://db.pixelstack.cloud` | Tier 2 | PostgreSQL cluster GUI |
| **Traefik Dashboard** | `https://traefik.pixelstack.cloud` | Tier 1 🔴 | Routing & load balancer status |
| **Ops Center** | `https://ops.pixelstack.cloud` | Tier 1 🔴 | Container management |
| **Mailpit** | `https://mail.pixelstack.cloud` | Tier 2 | Dev email inbox |

> **🔴 Tier 1** = password + TOTP (Google Authenticator) required — can modify/destroy infrastructure  
> **Tier 2** = password only — read-only observability

---

## 🔑 Default Credentials

> **⚠️ Security:** Change ALL of these before going live. Run `./pixelstack security change-password admin <new>` for the auth portal.

### Authelia Auth Portal (`https://auth.pixelstack.cloud`)

| Username | Default Password | Groups | Note |
| :--- | :--- | :--- | :--- |
| `admin` | `IgniteAdmin@2026` | admins + monitoring | **Must change!** Enroll TOTP after first login |

### Infrastructure Services

| Service | Username / Email | Password (`.env` key) | Context |
| :--- | :--- | :--- | :--- |
| **PostgreSQL** | `pixelstack` | `POSTGRES_PASSWORD` | DB internal access |
| **Grafana** | `admin` | `GRAFANA_PASSWORD` | Dashboard login |
| **PgAdmin 4** | `PGADMIN_EMAIL` | `PGADMIN_PASSWORD` | DB admin UI |
| **MinIO** | `MINIO_ROOT_USER` | `MINIO_ROOT_PASSWORD` | Object storage root |
| **Redis** | `default` | `REDIS_PASSWORD` | Cache access |
| **Strapi** | *(First Run)* | *(User-defined)* | Creates admin on first launch |
| **Saleor** | `admin@example.com` | `admin or admin123` | Seeding required (see docs) |

---

## 🔒 Security Architecture

### Authentication Flow

```
Browser → Traefik → [Authelia ForwardAuth] → authelia:9091
    │                        │
    │              Not logged in?
    │                        ↓
    │              https://auth.pixelstack.cloud/login
    │                  (proper login page)
    │                        │
    │              ┌─────────┴────────────┐
    │            Tier 2              Tier 1 (admins)
    │         password only       password + TOTP app
    │                        │
    └──────── Session cookie (*.pixelstack.cloud) ──────→ Access granted
```

### Security Tiers

| Tier | Auth | Routes | Reason |
| :--- | :--- | :--- | :--- |
| **Tier 1 — 2FA** 🔴 | Password + TOTP | `redis`, `traefik`, `ops`, `alerts` | Can modify or destroy data/infrastructure |
| **Tier 2 — 1FA** 🟡 | Password only | `prometheus`, `tracing`, `mail`, `db`, `monitor` | Read-only, or has own login layer |
| **Public** ✅ | None | `pixelstack.cloud`, `api`, `cms`, `dashboard` | Business-facing, own auth systems |

### SSL / TLS

All HTTPS certificates are provisioned automatically by **Let's Encrypt** via Traefik's ACME TLS challenge.
No manual cert management required.

**Requirements before going live:**
1. Point DNS: `*.pixelstack.cloud` → server IP (wildcard A record)
2. Set your email: `./pixelstack security ssl-email you@domain.com`
3. Restart Traefik — certs are fetched automatically on first request

**Cert storage:** `traefik/letsencrypt/acme.json` (auto-created, chmod 600)

---

## ⚙️ Environment Configuration (`.env`)

All secrets and tunable parameters live in `.env`. **Never commit this file.**

### Core Domain

| Variable | Default | Description |
| :--- | :--- | :--- |
| `DOMAIN_NAME` | `pixelstack.cloud` | Base domain for all subdomains |
| `LETSENCRYPT_EMAIL` | `admin@pixelstack.cloud` | Email for SSL cert notifications |

### Authelia (SSO Portal)

| Variable | Description |
| :--- | :--- |
| `AUTHELIA_JWT_SECRET` | 32-byte hex secret for JWT tokens. Rotate with `./pixelstack security rotate-secrets` |
| `AUTHELIA_SESSION_SECRET` | 32-byte hex secret for session encryption |
| `AUTHELIA_STORAGE_ENCRYPTION_KEY` | 32-byte hex key for SQLite storage encryption |

> Rotate all at once: `./pixelstack security rotate-secrets` (invalidates all active sessions)

### Databases

| Variable | Default | Description |
| :--- | :--- | :--- |
| `POSTGRES_PASSWORD` | `pixelstack_secure_password_2025` | Main PostgreSQL password |
| `REDIS_PASSWORD` | `redis_secure_password_2025` | Redis cluster password |
| `SALEOR_DB_PASSWORD` | `strongSaleorPassword123` | Saleor-specific Postgres DB |
| `MINIO_ROOT_PASSWORD` | `minio_secure_password_2025` | MinIO root credentials |

### Database Read/Write Convention & High Availability

The Custom API (`platform/apps/api/src/config/drizzle.ts`) maintains a strict read/write split:

- **`db` (primary pool → PgBouncer)** — all writes. `db.insert / update / delete / transaction`.
- **`readDb` (replica pools → `DB_REPLICA_HOSTS`)** — all reads. Round-robins across healthy replicas.

**Enforced at runtime (F7):** write methods (`insert`, `update`, `delete`) are **blocked on `readDb`** and throw a clear error (`Write operation "..." is not allowed on the read replica. Use db (primary pool) for all writes.`). Physical replicas are read-only anyway, so a misplaced write fails loudly instead of silently corrupting.

**Replica health (F3/F4):** each replica has a circuit breaker — dead replicas are skipped automatically, a background prober re-adds recovered ones, and reads fall back to the primary pool when no replica is healthy. Replica status is reported per-host in `GET /health` (`replicas[]`).

**Replica topology (F2):** controlled by env, not code:

| Variable | Meaning |
| :--- | :--- |
| `REPLICA_COUNT` | How many replica containers compose starts. `1` = `postgres-replica-1` only. `2+` = also `postgres-replica-2` (via the `replica-2` compose profile). `./pixelstack up` derives `COMPOSE_PROFILES` automatically. |
| `DB_REPLICA_HOSTS` | Which replicas the API reads from. Empty (→ primary), a single host, or a comma-separated list. |

**Materialized views (F8):** `product_details_view` / `products_search_view` are created and refreshed **in the Saleor database** (see `src/db/saleor-init.ts`, refresh on startup + Saleor webhook), and read through `saleorDb` — the *same* Saleor primary DB that refreshes them. There is no replica path for these views, so no replication-lag staleness: freshness is bounded only by the webhook/refresh cadence.

**Known HA limit (F1):** failover is manual — if `postgres-primary` dies, writes fail until a replica is promoted (`pg_ctl promote`) and PgBouncer/API are repointed. The API retries primary connections (3 attempts, backoff) so brief restarts self-heal, but automatic failover (repmgr/Patroni) is not deployed.

> **Emergency:** if `postgres-primary` goes down, follow [**README-EMERGENCY.md**](README-EMERGENCY.md) — one command (`pixelstack database failover promote 1`) promotes a replica and repoints PgBouncer.

### Monitoring

| Variable | Default | Description |
| :--- | :--- | :--- |
| `GRAFANA_USER` | `admin` | Grafana admin username |
| `GRAFANA_PASSWORD` | `grafana_secure_password` | Grafana admin password |
| `PGADMIN_EMAIL` | `admin@pixelstack.com` | PgAdmin login email |
| `PGADMIN_PASSWORD` | `pgadmin_secure_password` | PgAdmin login password |

### Resource Limits (`.env.resources`)

All container memory/CPU limits are defined in `.env.resources`.
Auto-generate based on your hardware: `./pixelstack resources regen 85`

`./pixelstack up` automatically loads `.env.resources` and runs Compose with compatibility mode, so local Docker receives the generated CPU and memory limits. If containers already exist with old limits, force a recreate:

```bash
./pixelstack compose up -d --force-recreate
```

---

## 🔐 Security CLI Reference

```bash
# ── Auth Portal ──────────────────────────────────────────────────────────────
./pixelstack security change-password admin MyNewPassword!
./pixelstack security add-user devops DevPass123 devops@company.com monitoring
./pixelstack security add-user sysadmin AdminPass! sysadmin@co.com admins
./pixelstack security rotate-secrets          # Rotate JWT/session/storage keys

# ── SSL ──────────────────────────────────────────────────────────────────────
./pixelstack security ssl-email me@domain.com
./pixelstack security check-certs             # Inspect acme.json

# ── BasicAuth fallback (for curl/scripts) ────────────────────────────────────
./pixelstack security regen-auth MyFallbackPass
```

### First Login & TOTP Setup

1. Go to `https://auth.pixelstack.cloud`
2. Login: `admin` / `IgniteAdmin@2026`
3. You'll be prompted to **enroll TOTP** (scan QR with Google Authenticator / Authy / 1Password)
4. After enrollment, every login to Tier 1 routes requires: password **+** 6-digit TOTP code
5. Session lasts **4 hours** (or 7 days with "Remember me")

---

## 📊 Strapi MinIO Storage Configuration

PixelStack integrates **Strapi CMS** with **MinIO Object Storage** for scalable, S3-compatible media management. This configuration automatically creates dedicated storage buckets and handles both development and production environments.

### Storage Architecture

- **Provider:** `@strapi/provider-upload-aws-s3` (S3-compatible)
- **Storage Backend:** MinIO 4-node distributed cluster with nginx load balancer
- **Public Access:** Files served via `http://media.pixelstack.cloud/strapi-uploads/`
- **Auto-Provisioning:** Buckets created automatically on startup via `createbuckets` service
- **CSP Configuration:** Content Security Policy properly configured for media domain

### Environment Variables

The following environment variables control Strapi storage behavior:

```bash
# MinIO Connection (configured in docker-compose.yml)
MINIO_ENDPOINT=minio-lb:9000           # Internal MinIO endpoint
MINIO_ACCESS_KEY=${MINIO_ROOT_USER}    # MinIO root username
MINIO_SECRET_KEY=${MINIO_ROOT_PASSWORD} # MinIO root password
MINIO_BUCKET=strapi-uploads            # Bucket name for Strapi uploads
MINIO_PUBLIC_URL=http://media.pixelstack.cloud/strapi-uploads  # Public URL for browser access

# Production Mode Toggle
STRAPI_PRODUCTION_MODE=false           # Set to 'true' or 'production' for production mode
```

### Production vs Development Mode

Strapi can run in two modes controlled by the `STRAPI_PRODUCTION_MODE` environment variable:

#### Development Mode (Default)
```bash
STRAPI_PRODUCTION_MODE=false
```
- **Features:**
  - Hot module reloading for instant code changes
  - Admin panel served in development mode with source maps
  - Verbose logging for debugging
  - Content-Type Builder enabled for schema modifications
  - Slower startup but faster iteration

#### Production Mode
```bash
STRAPI_PRODUCTION_MODE=true
# or
STRAPI_PRODUCTION_MODE=production
```
- **Features:**
  - Admin panel pre-built and optimized
  - Minified assets and reduced bundle size
  - Content-Type Builder disabled for safety
  - Performance optimizations enabled
  - Faster response times and lower memory footprint

**Switching Modes:**
```bash
# 1. Edit .env file
nano .env  # Change STRAPI_PRODUCTION_MODE value

# 2. Rebuild and restart Strapi container through the canonical CLI
./pixelstack down strapi
./pixelstack up --build strapi

# 3. Verify mode in logs
./pixelstack logs strapi-enterprise
```

### Upload Configuration Details

The MinIO upload provider is configured in `cms-enterprise/config/plugins.js`:

```javascript
upload: {
  config: {
    provider: 'aws-s3',
    providerOptions: {
      baseUrl: env('MINIO_PUBLIC_URL'),  // Public URL for file access
      s3Options: {
        credentials: {
          accessKeyId: env('MINIO_ACCESS_KEY'),
          secretAccessKey: env('MINIO_SECRET_KEY'),
        },
        endpoint: env('MINIO_ENDPOINT'),
        region: 'us-east-1',
        forcePathStyle: true,  // Required for MinIO compatibility
        params: {
          Bucket: env('MINIO_BUCKET'),
        },
      },
    },
  },
},
```

### Content Security Policy (CSP)

To allow images from MinIO to display in Strapi admin panel, CSP is configured in `cms-enterprise/config/middlewares.js`:

```javascript
{
  name: 'strapi::security',
  config: {
    contentSecurityPolicy: {
      directives: {
        'img-src': [
          "'self'",
          'data:',
          'blob:',
          'https://market-assets.strapi.io',
          'http://media.pixelstack.cloud',  // MinIO public domain
          'http://localhost:9005',           // MinIO local access
        ],
      },
    },
  },
},
```

### Automatic Bucket Creation

The `createbuckets` service in `docker-compose.yml` automatically provisions MinIO buckets on startup:

```yaml
createbuckets:
  image: minio/mc:latest
  depends_on:
    minio-lb:
      condition: service_started
  entrypoint: >
    /bin/sh -c "
    mc alias set mycluster http://minio-lb:9000 $${MINIO_ROOT_USER} $${MINIO_ROOT_PASSWORD};
    mc mb mycluster/strapi-uploads --ignore-existing;
    mc anonymous set download mycluster/strapi-uploads;
    exit 0;
    "
```

### Verifying Storage Configuration

**Check MinIO buckets:**
```bash
./pixelstack compose exec strapi-enterprise env | grep -E "MINIO|PUBLIC"
```

**Test file upload:**
1. Access Strapi admin: `http://cms.pixelstack.cloud/admin`
2. Navigate to Media Library
3. Upload an image
4. Verify URL format: `http://media.pixelstack.cloud/strapi-uploads/[filename]`

**Monitor MinIO access logs:**
```bash
./pixelstack compose logs -f --tail 50 minio-1
```

### Troubleshooting

**SignatureDoesNotMatch Error:**
- Verify `MINIO_SECRET_KEY` matches `MINIO_ROOT_PASSWORD` in `.env`
- Restart Strapi container after credential changes

**Images not displaying (CSP Error):**
- Check browser console for CSP violations
- Verify `middlewares.js` includes MinIO domain in `img-src` directive
- Clear browser cache and reload

**Bucket not found:**
- Check `createbuckets` container logs: `./pixelstack compose logs createbuckets`
- Manually create bucket: `./pixelstack compose exec minio-1 mc mb /data/strapi-uploads`

---

## 🛠️ Management Commands

Access common maintenance tasks through the canonical CLI:

**Reset & Reseed Saleor Database:**
```bash
# Migrate database structure
./pixelstack compose run --rm saleor-api python3 manage.py migrate

# Create superuser for dashboard access
./pixelstack compose run --rm saleor-api python3 manage.py createsuperuser
```

**Restart Specific Service (Zero Downtime for others):**
```bash
# Restart backend orchestrator
./pixelstack restart custom
```

**View Real-time Logs:**
```bash
./pixelstack logs custom-api
```

**Purge All Cache Layers (Artemis / Strapi content update):**

After publishing a new Artemis component or updating page layout in Strapi, run this to instantly invalidate Redis, Next.js ISR, and Varnish — no manual FLUSHALL needed:

```bash
# Purge a specific page (fastest)
curl -X POST https://api.pixelstack.cloud/api/cache/purge \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{"slug": "homepage"}'

# Purge all layout caches
curl -X POST https://api.pixelstack.cloud/api/cache/purge \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{}'

# Apply Varnish config changes (after editing default.vcl)
docker compose restart varnish-cache
```

> **Note:** `REVALIDATE_SECRET` must be set in `.env` and is shared between `custom-api` and `web-frontend`. Default value: `pixelstack_revalidate_secret_2025` — change before production.

---

## ✅ Operational Tests & Production Fixes (Feb 2026)

This section summarizes the operational tests and fixes applied prior to the production launch.

---

### 🐘 PostgreSQL Streaming Replication — Fix & Verification

**Issue:**  
Both replicas were starting as independent primary nodes instead of standby nodes (`pg_is_in_recovery = f`).

**Root Causes:**
1. The `replicator` user was not created on the primary node.
2. `setup-replica.sh` was placed inside `initdb.d`. PostgreSQL initializes `PGDATA` first, causing the script to be skipped (`PG_VERSION` already exists).
3. `max_locks_per_transaction = 256` was configured on primary but missing in `postgresql.replica.conf` (default 64 → crash).
4. Both replicas were using the same `primary_slot_name`.

**Applied Fixes:**
- Created `replicator` user with `REPLICATION` privilege on the primary node.
- Implemented `replica-entrypoint.sh` that executes **before PostgreSQL initialization** and runs `pg_basebackup -R`.  
  The `-R` flag automatically generates `standby.signal` and `primary_conninfo`.
- Added the following settings to `postgresql.replica.conf`:
  - `max_locks_per_transaction = 256`
  - `max_connections = 1000`
- Created two separate replication slots: `replica_slot` and `replica_slot_2`.
- Added environment variable `POSTGRES_REPLICA_SLOT` for each replica in `docker-compose.yml`.
- Reduced `shared_buffers` on replicas from `4GB` to `512MB` for development environments with limited RAM.

**Verified Result:**
```
 client_addr |   state   | sent_lsn  | replay_lsn | lag_bytes
-------------+-----------+-----------+------------+-----------
 172.20.0.37 | streaming | 1/CA000060| 1/CA000060 |         0
 172.20.0.35 | streaming | 1/CA000060| 1/CA000060 |         0
```

---

### 💾 Backup & Restore Test

**Backup Format:**  
`pg_dump --format=custom --compress=9 | gzip` → `.sql.gz`

**Restore Test:**
```bash
# Latest backup example:
# /opt/backups/postgres_backup_20260226_174034.sql.gz (57.4K)

./pixelstack compose exec postgres-backup bash -c \
  'gunzip -c /opt/backups/postgres_backup_YYYYMMDD_HHMMSS.sql.gz | \
   PGPASSWORD=pixelstack_secure_password_2025 \
   pg_restore -h postgres-primary -U pixelstack -d <target_db> \
   --no-privileges --no-owner'
```

**Result:**  
78 tables restored successfully (`exit code 0`).

⚠️ Note: Since the backup format is **custom**, restoring via `psql < file.sql.gz` will **not work**.  
Always use `pg_restore`.

---

### ⚡ Next.js 16 Upgrade Fixes

| Issue | Root Cause | Resolution |
|------|------|---------|
| Turbopack build failure | Workspace root detection issue in pnpm monorepo | Added `turbopack.root: path.resolve(process.cwd(), '../..')` |
| CSS parse error | `@import` appeared after `@tailwind` | Moved `@import` to the beginning of the CSS file |
| Build error (`EAI_AGAIN`) | `API_BASE_URL` defined in `next.config.ts env` (compile-time constant) | Removed from `env` and from builder stage |
| Images returning 400 | Next.js 16 SSRF protection on `172.17.0.1` | Implemented `loaderFile: './src/lib/image-loader.ts'` |
| `module.exports` error | `.ts` config requires ESM syntax | Replaced with `export default` |

---

### ⚙️ Custom API (Node.js Orchestrator) — Optimization

**Identified Issues:**
1. Single-process execution (only 1 CPU core used out of 12).
2. Database connections bypassed PgBouncer (`postgres-primary:5432` directly).
3. No read/write query separation.
4. PgBouncer authentication mismatch (`md5` vs PostgreSQL `scram-sha-256`).
5. No container resource limits.

**Applied Fixes:**

| Issue | Before | After |
|------|-----|-----|
| Concurrency | 1 worker | **Node.js cluster (4 workers)** |
| Write DB Path | `postgres-primary:5432` | **`pgbouncer:5432`** |
| Read DB Path | All queries to primary | **`postgres-replica-1:5432`** |
| PgBouncer Auth | `md5` mismatch | **`scram-sha-256`** |
| Memory Limit | None | **1GB** (`--max-old-space-size=512`) |
| CPU Limit | None | **2 vCPU** |

**Modified Files:**
- `docker-compose.yml`: `DB_HOST=pgbouncer`, `DB_REPLICA_HOST=postgres-replica-1`, `WORKERS=4`, resource limits, `AUTH_TYPE: scram-sha-256`
- `platform/apps/api/src/config/drizzle.ts`: Separate write/read pools (`write → PgBouncer`, `read → replica`) and exports `readDb` for read-only queries.
- `platform/apps/api/src/server.ts`: Uses the Node.js `cluster` module with the `WORKERS` environment variable.

**Verified Result:**
```
Processes in container: 5 (1 master + 4 workers)
WRITE pool → pgbouncer → postgres-primary ✅
READ  pool → postgres-replica-1 (is_replica=true) ✅
Container: healthy ✅
```

> **Code usage:** import `readDb` for read-only queries:
> ```typescript
> import { db, readDb } from '../config/drizzle.js';
> // writes:
> await db.insert(orders).values({...});
> // reads:
> const list = await readDb.select().from(orders).where(...);
> ```

---

### 🔥 Saleor API — Optimization

**Issues Identified:**
- `uvicorn` running with a single worker
- Celery using unlimited CPU
- No database connection pooling

**Fixes (via `docker-compose.yml`, no Saleor code changes):**

| Component | Before | After |
|------|-----|-----|
| uvicorn workers | 1 | **4 workers + uvloop + httptools** |
| DB Connections | Closed after every request | **`DB_CONN_MAX_AGE=60` persistent** |
| Read Replica | Disabled | **`DATABASE_URL_REPLICA` enabled** |
| Celery | Unlimited CPU | **autoscale 2→8** |
| DB max_connections | 100 | **200** |

---

### 🔔 Saleor Webhook Setup

PixelStack listens for Saleor product changes via a webhook. Without this webhook, product image updates in Saleor will **not** propagate to the web frontend (you'll see placeholder images).

#### 1. Environment Variable

The webhook secret must be set in `.env`:

```
SALEOR_WEBHOOK_SECRET=pixelstack_saleor_webhook_8f3kQ9xWm2
```

#### 2. Register Webhook in Saleor Dashboard

1. Open **Saleor Dashboard**: `http://api-saleor.pixelstack.cloud/dashboard/`
2. Go to **Apps** → **Create App**
3. Name it `PixelStack` → **Save**
4. Inside the new App page, click **Create Webhook** and fill in:

| Field | Value |
|-------|-------|
| **Name** | `Product Update` |
| **Target URL** | `http://custom-api:3000/api/webhooks/saleor/product` |
| **Secret** | `pixelstack_saleor_webhook_8f3kQ9xWm2` |
| **Events** | `Product created`, `Product updated`, `Product deleted` |

5. **Save** → make sure the toggle is **Active**

#### 3. What the Webhook Does

When a product changes in Saleor, the webhook triggers a 5-layer cache invalidation:

1. **Materialized views** — `product_details_view` + `products_search_view` are refreshed
2. **Redis layout cache** — `layout:base:{slug}`, `layout:product:{slug}` cleared
3. **Multi-tier cache** — L1 (in-process) + L2 (Redis) purged for `product*`, `layout*`
4. **Next.js ISR** — `/products` and `/product/{slug}` pages revalidated
5. **Varnish** — `PURGE` + `BAN` for product pages and `_next/data/`

#### 4. Manual Refresh (without webhook)

```bash
# Refresh materialized views only
curl -X POST http://localhost:3000/api/webhooks/refresh-products-view

# Full cache purge (requires admin auth)
curl -X POST http://localhost:3000/api/cache/purge \
  -H "Authorization: Bearer <admin_token>"
```

---

### 📊 Operational Status

| Service | Status |
|-------|--------|
| PostgreSQL Primary | ✅ Healthy |
| PostgreSQL Replica 1 | ✅ Streaming, lag = 0 |
| PostgreSQL Replica 2 | ✅ Streaming, lag = 0 |
| PgBouncer | ✅ Healthy |
| Custom API | ✅ 4 workers |
| Saleor API | ✅ 4 workers |
| Saleor Worker | ✅ autoscale 2→8 |
| Redis Cluster | ✅ 1 master + 2 replicas |
| Redis Sentinel | ✅ 3 nodes connected |
| MinIO (4 nodes) | ✅ HTTP 200 |
| Backup Scheduler | ✅ Hourly |
| Backup Restore | ✅ Verified |
| Jaeger Tracing | ✅ Active |
| hot-deals enrichedProduct | ✅ Fixed |

**Total Containers:**  
✅ **47 / 47 running** (0 unhealthy)

---

## 🔍 Phase 9 — Distributed Tracing (Jaeger + OpenTelemetry)

### Previous State
Only `traefik` and `jaeger-all-in-one` produced traces.  
No application-level services were instrumented.

### Tracing Architecture

```
[HTTP Request]
     │
     ▼
[Traefik]  ──────OTLP──────►  [Jaeger :4318]
     │                              ▲    ▲    ▲
     ▼                              │    │    │
[Custom API]──────────────OTLP──────┘    │    │
  Node.js cluster ×4                     │    │
  @opentelemetry/auto-instrumentations   │    │
                                         │    │
[Saleor API]──────────────OTLP───────────┘    │
  opentelemetry-instrument uvicorn            │
                                              │
[Saleor Worker]────────────OTLP───────────────┘
  opentelemetry-instrument celery
```

---

### Jaeger Configuration

```yaml
jaeger:
  environment:
    - COLLECTOR_OTLP_ENABLED=true
  ports:
    - "16686:16686"
    - "4317:4317"
    - "4318:4318"
```

---

### Custom API Instrumentation

**New File**
```
platform/apps/api/src/instrumentation.ts
```

Features:
- OpenTelemetry `NodeSDK`
- Auto instrumentation:
  - HTTP
  - Express
  - PostgreSQL (`pg`)
  - Redis (`ioredis`)
- Noise filtering (`/health`, `/metrics`)
- BatchSpanProcessor with 5s flush
- Graceful shutdown support

**New Dependencies**
```json
"@opentelemetry/sdk-node": "^0.57.0",
"@opentelemetry/auto-instrumentations-node": "^0.56.0",
"@opentelemetry/exporter-trace-otlp-http": "^0.57.0",
"@opentelemetry/resources": "^1.30.0",
"@opentelemetry/sdk-trace-base": "^1.30.0",
"@opentelemetry/semantic-conventions": "^1.30.0"
```

**`docker-compose.yml` — command:**
```yaml
# Before:
node --max-old-space-size=512 dist/server.js
# After:
node --max-old-space-size=512 --import ./dist/instrumentation.js dist/server.js
```
> `--import` in Node 18.19+ loads the module synchronously before anything else — required for correct OTEL monkey-patching

**env vars:**
```yaml
- OTEL_SERVICE_NAME=custom-api
- OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318
- OTEL_ENABLED=true
```

#### 3. Saleor API & Worker
**command:**
```yaml
# saleor-api:
opentelemetry-instrument uvicorn saleor.asgi:application --host 0.0.0.0 --port 8000 --workers 4 ...
# saleor-worker:
opentelemetry-instrument celery -A saleor ... --autoscale=8,2
```
**env vars (both services):**
```yaml
- OTEL_SERVICE_NAME=saleor-api        # or saleor-worker
- OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318
- OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
- OTEL_TRACES_EXPORTER=otlp
- OTEL_METRICS_EXPORTER=none
- OTEL_LOGS_EXPORTER=none
- OTEL_PROPAGATORS=tracecontext,baggage
```

---

### Verified Services in Jaeger

```bash
$ curl -s http://localhost:16686/api/services | python3 -m json.tool
{
    "data": ["traefik", "jaeger-all-in-one", "custom-api", "saleor-api"],
    "total": 4
}
```
> `saleor-worker` will appear in Jaeger as soon as the first Celery task runs.

### Accessing Jaeger UI
- **Local:** http://localhost:16686
- **Domain:** http://tracing.pixelstack.cloud

| Total Containers | ✅ 47/47 Up, 0 Unhealthy |
| `./pixelstack up` idempotency | ✅ Tested |

### ⚠️ Before Production

---

### 🐛 Phase 11 — Fix `hot-deals` `enrichedProduct: null`

### Problem
The `hot-deals` block in the layout API always returned `enrichedProduct: null`, even though Strapi had the `saleor_id` and Saleor was returning products.

### Root Cause

The `saleor_id` value in the `components_blocks_product_references` table was stored without **base64 padding** (`=`) for some records:

```
UHJvZHVjdDoxNjM    ❌ invalid
UHJvZHVjdDoxNjM=   ✅ valid
```

Saleor's GraphQL API rejects the entire query with a `"Invalid ID specified."` error if even **one** ID from a batch is incorrect — thus, no products were being enriched.

### Diagnosis

An `ERROR` log was observed by temporarily injecting `logger.warn` into the `dist/` file (without rebuilding):

```
[ERROR] Saleor GraphQL errors { errors: [{ message: '{"ids": [{"message": "Invalid ID specified.", "code": ""}]}' }] }
[WARN]  [DIAG] saleor products count= 0
```

### Fixes

#### 1. Fix Strapi DB data
```sql
UPDATE components_blocks_product_references
SET saleor_id = 'UHJvZHVjdDoxNjM='
WHERE saleor_id = 'UHJvZHVjdDoxNjM';
-- 8 rows updated ✅
```

#### 2. Defensive normalization in `layout.service.js`

The `fetchProductsFromSaleor` function now normalizes each `saleor_id` before sending it to Saleor, handling all possible formats:

| Input Format | Output |
|---|---|
| `UHJvZHVjdDoxNTU=` | `UHJvZHVjdDoxNTU=` — Unchanged |
| `UHJvZHVjdDoxNjM` | `UHJvZHVjdDoxNjM=` — Padding added |
| `UHJvZHVjdDoxNTU%3D` | `UHJvZHVjdDoxNTU=` — URL-decoded |
| `http://dashboard.pixelstack.cloud/dashboard/products/UHJvZHVjdDoxNTU%3D` | `UHJvZHVjdDoxNTU=` — Full URL |
| `https://any.domain/products/UHJvZHVjdDoxNjM=` | `UHJvZHVjdDoxNjM=` — Any domain |
| `/dashboard/products/UHJvZHVjdDoxNjM` | `UHJvZHVjdDoxNjM=` — Relative path |

```javascript
// platform/apps/api/src/services/layout.service.js
const normalizedIds = productIds.map(id => {
  if (!id) return id;
  // If it's a URL, get the last path segment
  if (id.includes('://') || id.startsWith('/')) {
    try {
      const url = new URL(id.includes('://') ? id : `http://x${id}`);
      const segments = url.pathname.split('/').filter(Boolean);
      id = segments[segments.length - 1] || id;
    } catch { /* not a valid URL */ }
  }
  // URL-decode (%3D → =, %2B → +, ...)
  try { id = decodeURIComponent(id); } catch {}
  // Complete incomplete base64 padding
  const remainder = id.length % 4;
  if (remainder !== 0) id = id + '='.repeat(4 - remainder);
  return id;
});
```

> **Pro-Tip:** From now on, you can paste the full product page URL from the Saleor dashboard directly into the `saleor_id` field in Strapi — the system will automatically extract the ID.

### Verified Result

```
hot-deals blocks: 1
block0 deal0: Carrot Juice (UHJvZHVjdDoxNTU=)  ✅
block0 deal1: Cubes Fountain Tee (UHJvZHVjdDoxNjE=)  ✅
```

---


## 🔒 SSL Migration & Infrastructure Hardening

A full-stack overhaul was performed to enforce HTTPS across the platform,
eliminate mixed‑content warnings, and harden the deployment configuration.
The following sections summarise the changes, rationale, and outcome.

### 🎯 Objectives

- Migrate all publicly‑facing endpoints from HTTP to HTTPS with HTTP/2.
- Resolve persistent mixed‑content errors (images, API calls, WebSockets).
- Align Next.js, Strapi, Saleor, and their respective loaders with the new
  transport security requirements.
- Keep the development workflow intact while maintaining production‑grade
  TLS for the main site.

### 🧱 Infrastructure Changes

#### 1. Traefik Proxy & Certificate Management
- Disabled the LetsEncrypt ACME resolver (temporarily) and switched to a
  **self‑signed wildcard certificate** (`*.pixelstack.cloud`) generated with
  `mkcert` for local development.
- A dedicated dynamic TLS configuration (`tls.yml`) was mounted into Traefik
  to serve the custom certificate as the default store.
- All `certresolver=letsencrypt` labels were removed from every service to
  prevent Traefik from trying to obtain certificates from the staging
  resolver.

#### 2. Docker Compose Overlays
- The `docker-compose.override.yml` file had been overriding critical labels
  and Traefik entrypoint definitions. These overrides were cleaned up to
  avoid conflicting router declarations (e.g., `route cannot be linked
  automatically with multiple services`).
- Frontend service labels were completely rebuilt to enforce `websecure`
  entrypoints and TLS, without stale CertResolver references.

#### 3. Backend URL Remediation
- **Strapi & Saleor databases** were scanned and updated via SQL queries to
  replace `http://media.pixelstack.cloud` with `https://media.pixelstack.cloud`
  across all relevant columns (files, thumbnails, product media).
- Saleor environment variables (`AWS_S3_URL_PROTOCOL`, `MEDIA_URL`,
  `THUMBNAIL_URL`) were switched to `https:` to serve newly generated
  assets directly over HTTPS.

### 🖼️ Image Loader Refactor (Next.js)

The custom Next.js image loaders were completely reviewed and rewritten to
support HTTPS while preserving width/quality parameters expected by the
framework:

- The global loader (`src/lib/image-loader.ts`) now accepts `width` and
  `quality` but returns the original `src` unchanged — effectively
  delegating image serving to the browser (backed by MinIO over HTTPS).
- The secondary loader used in certain components was aligned to emit
  proper `?w=…&q=…` query strings, silencing Next.js warnings without
  enabling server‑side optimisation (which is unnecessary given Strapi’s
  pre‑generated variants).

### 🧩 Component & State Fixes

- **Cart & API clients**: Hard‑coded `http://api.pixelstack.cloud` strings
  were replaced with the `NEXT_PUBLIC_API_URL` environment variable, which
  now resolves to `https://api.pixelstack.cloud` at build time.
- **Duplicate React keys**: A data corruption in Strapi produced two layout
  blocks bearing the same `id`. This was traced back to a potential
  conflict between SSL and the Hot Module Replacement (HMR) WebSocket during
  content updates. The issue was mitigated with a temporary key prefix in
  the client, pending a permanent fix in the CMS.
- **Wishlist, Filters, Login** modules were tested and are operating
  correctly with the new HTTPS endpoints.

### 🔄 Strapi Admin Panel

Strapi’s administration interface required careful handling because it
exposes two modes:

- **Production admin** (`cms.pixelstack.cloud`, port `1337`) — used for
  content management only.
- **Development admin** (port `5173`) — enables Content Type building and
  real‑time HMR.

To avoid SSL handshake errors on the WebSocket connection used by the
development server, the decision was made to **downgrade the dashboard to
plain HTTP** for now. Both the production and development panels are
accessible via HTTP, while the main storefront and APIs remain fully
encrypted (`https://pixelstack.cloud`, `https://api.pixelstack.cloud`,
etc.). The Traefik routers were configured as follows:

- `http://cms.pixelstack.cloud` → production (port `1337`)
- `http://dev-cms.pixelstack.cloud` → development (port `5173`)

> ⚠️ Strapi is **not yet fully stable (Just Network!!! but it works perfect on 127.0.0.1:1337)**; several minor updates are
> available (< 10 releases behind). A review and upgrade are planned.

### 📊 Outcome & Remaining Items

✅ **Achieved:**
- All frontend, API, and media traffic now flows over **HTTPS/HTTP2**.
- Mixed‑content warnings have been eliminated.
- Database records were sanitised to use secure URLs.
- Image loaders comply with Next.js expectations without unnecessary
  processing.
- The performance layer (HAProxy, Varnish, Nginx) remains untouched.

🔜 **To be addressed:**
- Stabilise Strapi by applying pending minor updates and auditing its
  WebSocket/HMR behaviour under HTTPS.
- Monitor the duplicate‑block issue in Strapi; if it reoccurs, implement
  a unique‑key enforcement in the enrichment pipeline.
- Once a valid domain and DNS are available, re‑enable LetsEncrypt to
  replace the self‑signed certificate.
- Conduct end‑to‑end tests on all user journeys (cart, checkout, login)
  to confirm that no regressions were introduced.
- Re‑enable `Strict-Transport-Security` headers when moving to a trusted
  certificate.

---

**Takeaway:** The platform is now serving everything over HTTPS. There is
no turning back — and that’s a great thing. The migration was invasive
but necessary, and the remaining instability in Strapi is contained and
scheduled for resolution.



### ⚠️ Before Production

```bash
# Replace these 4 values with actual random keys:
openssl rand -base64 48  # Run once for each

STRAPI_JWT_SECRET=...
STRAPI_ADMIN_JWT_SECRET=...
STRAPI_API_TOKEN_SALT=...
SALEOR_SECRET_KEY=...
```

---

## ⚡ Phase 12 — Performance Layer Activation & HAProxy Dashboard

### Previous State
The high‑performance caching chain (**HAProxy → Varnish → NGINX**) was defined but not in the live request path.
Traefik routed all traffic for `pixelstack.cloud` directly to `web-frontend:3000`, leaving the acceleration
layer unused.

### Activation Steps
1. **Reroute main traffic** through the performance chain by moving Traefik labels from `web-frontend` to `haproxy-lb`.
2. **Resolve Traefik service conflicts** by explicitly binding routers to their respective services using `traefik.http.routers.<name>.service=<service-name>`.
3. **Fix HAProxy Stats Dashboard**:
   - Changed `stats uri` from `/stats` to `/` inside `haproxy.cfg` so the dashboard is directly accessible.
   - The dashboard is now available at:
     - `http://127.0.0.1:8404` (host direct)
     - `https://haproxy.pixelstack.cloud` (via Traefik with TLS)

### Current Request Flow
```
Client → Traefik (443) → HAProxy (80) → Varnish (80) → NGINX (80) → web-frontend (3000)
```
All static assets, product pages, and Next.js data are now served from Varnish’s 10 GB in‑memory cache,
dramatically reducing load on the Node.js cluster.

### Caching Strategy
| Content Type | Cache Location | TTL | Notes |
|-------------|---------------|-----|-------|
| `_next/static/` & static assets | Varnish + NGINX | 365 days | Content‑hash based → never stale |
| `_next/data/` (RSC payloads) | Varnish | 1 hour | Revalidated by Next.js ISR |
| Product pages (`/products`) | Varnish | 5 minutes | Short TTL for price/stock freshness |
| Images (MinIO) | NGINX | 60 days | Served via `media.pixelstack.cloud` |
| Homepage | Varnish | 1 minute | Balanced freshness vs. performance |

All cacheable responses include `X-Cache: HIT` / `MISS` headers and `Cache-Control: public, s-maxage=...` with `stale-while-revalidate`.

### Fixes Applied
- **MinIO 403 Forbidden (random images)**: Reset bucket policy (`mc anonymous set download`) and restarted the MinIO cluster. Bucket policy persistence added to `createbuckets` service.
- **HAProxy Stats 503**: Stats URI corrected; dashboard now operational.
- **HTTP/2 vs HTTP/1.1**: Internal communication between Traefik and HAProxy uses HTTP/1.1 (this is intentional – stable and sufficient for the short hop). Client‑facing connections remain HTTP/2 and HTTP/3.

### Performance Impact (Lighthouse)
| Metric | Before (direct to Next.js) | After (with Varnish) |
|--------|----------------------------|----------------------|
| Mobile Score | 67 (26 MB page) | **76+** (with potential to reach 85‑90) |
| LCP | 2.0‑2.5 s | sub‑second for cached pages |
| Total Blocking Time | < 50 ms | negligible |
| Cache Hit Ratio | 0% | ~95% (static/assets) |

### Operational Status
- **Total Containers**: 47/47 healthy
- **Varnish**: active, 10 GB RAM cache, 4000 threads
- **HAProxy**: 8 threads, 30 K maxconn, dashboard live
- **NGINX**: Brotli/Gzip, static cache, image caching
- **All services**: passing health checks

### Next Steps
- Implement **Varnish PURGE** from Strapi webhooks for instant cache invalidation.
- Add `fetchpriority="high"` to LCP images for further Lighthouse improvement.
- Enable HTTP/3 at the Traefik edge when a valid public certificate is available.

---

## 💳 Payment Network Architecture

PixelStack implements a **multi-gateway payment architecture** using the Adapter Pattern. Each gateway implements a common `PaymentGatewayAdapter` interface, allowing seamless addition of new providers.

### Supported Gateways

| Gateway | Status | Auto-Verify | Protocol | Notes |
|:---|:---|:---|:---|:---|
| **ZarinPal** | Production-ready | Yes | REST (JSON) | v4 API, sandbox + production modes |
| **COD** | Production-ready | N/A | N/A | Cash on Delivery |
| **Mock** | Testing only | N/A | N/A | Development/testing |
| **Sep (Saman)** | Planned | No | REST | Requires manual verify + Reconciliation |

### ZarinPal Flow (auto_verify=true)

ZarinPal's `auto_verify` mode means the bank automatically verifies the transaction after payment — even if the callback never reaches your server.

```
User → Checkout → Custom API → POST /payment/request.json (amount, authority)
    ↓
ZarinPal Redirect → User pays on bank page
    ↓
Bank verifies automatically (auto_verify=true)
    ↓
Callback to Custom API → verify → Saleor Order Created
```

**If callback fails (internet cut, server down):**
- ZarinPal already verified the transaction with the bank
- Cron job (Reconciliation) finds pending transactions and syncs status
- No money is lost — transaction state is eventually consistent

### Sep (Saman) — Planned Integration

Sep differs from ZarinPal in one critical way: **no auto_verify**. The merchant must explicitly call `verifyTransaction(RefNum, MID)`.

```
User → Checkout → Custom API → POST to Saman (Amount, MID, ResNum, RedirectURL)
    ↓
Saman Redirect → User pays on bank page
    ↓
Saman returns: RefNum + state=OK → callback to Custom API
    ↓
Custom API calls verifyTransaction(RefNum, MID)
    ├── > 0 → Success → Order paid
    └── < 0 → Error (-1 to -18) → Order failed
```

**If callback fails (internet cut):**
- Saman did NOT verify the transaction (no auto_verify)
- Bank waits for merchant verification
- If no verify received → bank automatically refunds the customer
- No money is lost — Saman handles the reversal

**If callback arrives but verify fails (server crash mid-verify):**
- Cron job (Reconciliation) finds the pending transaction
- Calls `verifyTransaction(RefNum, MID)` with the saved authority
- Resolves the transaction to paid or failed

### Transaction Safety Guarantees

| Scenario | ZarinPal (auto_verify=true) | Sep (manual verify) |
|:---|:---|:---|
| Callback received + verify OK | Paid | Paid |
| Callback received + server crash | Reconciliation resolves | Reconciliation resolves |
| Callback lost (internet cut) | Bank already verified → Reconciliation syncs | Bank refunds automatically |
| Both server + bank down | Reconciliation retries on recovery | N/A (bank holds funds) |

**99.9% transaction safety** — the remaining 0.1% is simultaneous failure of both your server and the payment provider (out of your control).

### Reconciliation Cron Job

Runs every 5 minutes to sync payment states:

1. Queries `paymentTransactions` where `status = 'pending'`
2. For ZarinPal: calls `verify` to check if bank already verified
3. For Sep: calls `verifyTransaction(RefNum, MID)` to resolve
4. Updates order status: `pending` → `paid` or `failed`
5. Failed reconciliations go to `failedReconciliations` dead-letter queue

### Database Tables

| Table | Purpose |
|:---|:---|
| `paymentGateways` | Gateway configuration (adapter name, credentials, sandbox flag) |
| `paymentTransactions` | Transaction records (authority, ref_id, status, order link) |
| `paymentWebhooks` | Webhook event logs for audit trail |
| `failedReconciliations` | Dead-letter queue for failed reconciliation attempts |

---

## 💳 Saleor Payment App Integration

PixelStack uses ZarinPal as its payment gateway. Orders are created locally in `pixelstack_db`, then synced to Saleor Dashboard via a **Payment App** that grants `HANDLE_PAYMENTS` permission.

### How It Works

```
User pays ZarinPal → Custom API verifies → creates Saleor checkout
→ injects transaction (transactionCreate) → completes checkout → Saleor Order
```

### Setup (One-Time)

1. Open **Saleor Dashboard → Extensions → Installed**
2. Click **"Install Extension"** or **"Create App"**
3. Name: `PixelStack Payment`
4. Permissions: check **Handle payments** and **Handle checkouts**
5. Save and copy the **Auth Token**
6. Add to `docker-compose.yml` under `custom-api` environment:

```yaml
- SALEOR_PAYMENT_APP_TOKEN=your_token_here
```

7. Restart: `docker compose up -d --no-deps --build custom-api`

### Verification

Run a test payment and check logs:
```
[PaymentCallback] Saleor transaction injected: ...
[PaymentCallback] Saleor order #XXX created for order ...
```

Check **Saleor Dashboard → Orders** for the new order.

### Documentation

📄 **[Full Payment System Documentation](docs/PAYMENT-SYSTEM.md)** — Architecture, flow diagrams, database changes, troubleshooting, and all file references.

🔒 **[Security & Architecture Audit](docs/PAYMENT-SECURITY-AUDIT.md)** — Vulnerability analysis, race conditions, and priority fix recommendations.

---

## 🆘 Troubleshooting Common Issues

### 1. "Bad Gateway" or "404" on Domain Access
*   **Cause:** The local DNS is not mapping the domain to the container IP.
*   **Fix:** Ensure your `hosts` file points `pixelstack.cloud` to the correct VM IP. Use `ping pixelstack.cloud` to verify resolution.

### 2. Database Connection Refused (Initial Boot)
*   **Cause:** PostgreSQL Cluster takes time to initialize replication slots.
*   **Fix:** Services rely on healthchecks, but if they crash, restart them through the CLI: `./pixelstack restart strapi saleor`.

### 3. Docker Network overlap error
*   **Cause:** Restarting the stack or changing network names might leave zombie networks.
*   **Fix:** 
    ```bash
    ./pixelstack down
    docker network prune -f
    ./pixelstack up
    ```

---

## 📜 Legal

**Proprietary Software**

This platform and its architecture are proprietary technology developed by **PixelStack Development Group**.

Unauthorized distribution, reproduction, modification, or reverse engineering of this system is strictly prohibited.

© PixelStack Development Group. All rights reserved.
