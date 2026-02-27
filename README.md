# PixelStack Enterprise

## � Project Progress (2026-02-27)

| Component | Progress |
|---|---|
| Backend API | ████████░░ 72% |
| Frontend Web | ███████░░░ 65% |
| Admin Panel | █████████░ 88% |
| SSL / Authelia (code ready) | █████████░ 95% |
| Production Hardening | ██████░░░░ 60% |
| **Overall** | **████████░░ 76%** |

> See [PROJECT-PROGRESS-REPORT.md](PROJECT-PROGRESS-REPORT.md) for full breakdown.

---

## �🚀 CI/CD Pipeline Status

[![CI/CD](https://github.com/matinsanei/PixelStack-Enterprise/actions/workflows/pixelstack-ci-cd.yml/badge.svg?branch=contrib/matinsanei-verify)](https://github.com/matinsanei/PixelStack-Enterprise/actions/workflows/pixelstack-ci-cd.yml)

**Automated testing and deployment pipeline for PixelStack Enterprise.**

- ✅ Code Quality & Security Scanning
- 🏗️ Multi-Service Docker Builds & Registry Push
- 🧪 Integration Testing with PostgreSQL & Redis
- 🚀 Production Deployment (Reddy-Production branch only)
- 📊 Performance Analysis & Health Checks

---

![Status](https://img.shields.io/badge/status-production--ready-blue?style=flat-square)
![Architecture](https://img.shields.io/badge/architecture-microservices-orange?style=flat-square)
![License](https://img.shields.io/badge/license-proprietary-red?style=flat-square)
![Infrastructure](https://img.shields.io/badge/infrastructure-Docker_Orchestrated-blueviolet?style=flat-square)

**PixelStack** is a high-performance, high-availability **Digital Experience Platform (DXP)** engineered for modern enterprise commerce.

It unifies the flexibility of **Headless Architecture** with the robustness of a **Clustered Infrastructure**. Unlike monolithic solutions, PixelStack decouples the presentation layer from complex business logic and data persistence, orchestrated entirely via Docker for a consistent, reproducible environment.

---

## 🏛️ System Philosophy

This platform was built to solve specific enterprise challenges: **Scale, Observability, and Agility**.

*   **Orchestration over Integration:** Instead of point-to-point connections, a central **Node.js Orchestrator** manages data flow between the CMS (Strapi) and the Commerce Engine (Saleor).
*   **Zero Single Point of Failure (SPoF):** The data layer implements redundancy via **PostgreSQL Clustering** and **Redis Sentinels** to ensure continuous operation during component failures.
*   **Server-Driven UI:** The frontend architecture delegates layout logic to the CMS, allowing marketing teams to recompose pages without developer intervention.

---

## 🏗️ High-Level Architecture

The system operates within a secure internal network (`pixelstack-network`), isolated from the host, with **Traefik** serving as the exclusive Edge Router and Load Balancer.

```mermaid
flowchart TD
    %% --- External Tier ---
    Client["🌐 <b>Global Clients</b><br/>700k Concurrent / 50Gbps"] -->|HTTPS/443| Traefik["🚀 <b>Traefik Edge</b><br/>SSL & Service Discovery"]
    
    %% --- The Nervous System ---
    OpsCenter(["🦀 <b>Worpen / Ops Center</b><br/><i>Rust Core & Agent Interface</i>"]) -.->|Monitor & Self-Heal| Infra
    OpsCenter -.->|Logic-as-Data| CustomAPI

    subgraph Infra ["🚦 High-Performance Delivery Stack"]
        direction TB
        Traefik --> HAProxy["⚖️ <b>HAProxy L7</b><br/>1M Conn / 8 Threads"]
        HAProxy --> Varnish["🛡️ <b>Varnish Cache</b><br/>10GB RAM"]
        Varnish --> NginxStatic["⚡ <b>NGINX Static</b><br/>Brotli / Image Opt"]
    end

    subgraph AppLayer ["🧩 PixelStack Application Layer"]
        direction TB
        Varnish & NginxStatic --> NextJS["⭐ <b>Next.js Cluster</b><br/>4x Standalone"]
        Varnish --> AdminFE["🎨 <b>Admin Panel</b><br/>React / Vite"]
        Varnish --> CustomAPI["⚙️ <b>Custom API Gateway</b><br/>Node/TS + Artemis"]
        CustomAPI <--> |UI State & Tokens| Strapi
    end

    subgraph CoreServices ["🧠 Domain Logic Services"]
        direction TB
        CustomAPI --> Strapi["📝 <b>Strapi v5</b><br/>Enterprise CMS"]
        CustomAPI --> Saleor["🛒 <b>Saleor Core API</b><br/>Localized Commerce"]
        Saleor --- SaleorWorker["👷 <b>Saleor Worker</b><br/>Background Jobs"]
    end

    subgraph DataPersistence ["💾 Persistence & HA Cluster"]
        direction TB
        Strapi & CustomAPI --> PgBouncer["🔗 PgBouncer"]
        PgBouncer --> PgMaster["🐘 PostgreSQL Master"]
        PgMaster -->|Replication| PgSlaves["🐘 Read Replicas x2"]

        Saleor & CustomAPI --> RedisSentinel["🛡️ Redis Sentinel<br/>M + 2R"]
        Saleor & CustomAPI --> ClickHouse["📊 ClickHouse Analytics"]
        Strapi & CustomAPI --> MinIO["📦 MinIO S3<br/>4 Nodes"]
    end

    subgraph Monitoring ["📡 Observability & Alerting"]
        direction LR
        Exporters["📡 Exporters<br/>Node / cAdvisor"] --> Prometheus["📈 Prometheus"]
        Prometheus --> AlertManager["🔔 AlertManager"]
        AlertManager --> OpsCenter
        Grafana["📊 Grafana"] --> Prometheus
        Grafana --> ClickHouse
        Jaeger["🔍 Jaeger Tracing"] --> CustomAPI & Saleor
    end

    %% =======================
    %% 🎨 Dark-Mode Color System
    %% =======================

    classDef entry fill:#0b1c2d,stroke:#38bdf8,stroke-width:2px,color:#e0f2fe
    classDef delivery fill:#1c1917,stroke:#facc15,stroke-width:3px,color:#fef9c3
    classDef app fill:#052e16,stroke:#22c55e,stroke-width:2px,color:#dcfce7
    classDef core fill:#020617,stroke:#3b82f6,stroke-width:2px,color:#dbeafe
    classDef data fill:#2a1600,stroke:#fb923c,stroke-width:2px,color:#ffedd5
    classDef rust fill:#2b1200,stroke:#f97316,stroke-width:3px,color:#ffedd5
    classDef obs fill:#240028,stroke:#c084fc,stroke-width:2px,color:#f3e8ff
    classDef cluster fill:#020617,stroke:#64748b,stroke-dasharray:6 4,color:#e5e7eb

    class Client entry
    class Traefik,HAProxy,Varnish,NginxStatic delivery
    class NextJS,AdminFE,CustomAPI app
    class Strapi,Saleor,SaleorWorker core
    class PgBouncer,PgMaster,PgSlaves,RedisSentinel,ClickHouse,MinIO data
    class OpsCenter rust
    class Prometheus,Grafana,Jaeger,AlertManager,Exporters obs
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

## 📂 Project Structure (Monorepo)

PixelStack follows a strict modular structure to separate infrastructure definition from application logic.

```text
PixelStack/
├── docker-compose.yml          # The Central Brain. Orchestrates all 45+ services.
├── .env.example                # Template for environment variables and secrets.
├── .gitignore                  # Standard git exclusions.
│
├── database-infrastructure/    # The Heavy Lifting Layer
│   ├── clickhouse/             # Analytics DB configs & users.xml
│   ├── minio/                  # Object Storage configuration & nginx load balancer.
│   ├── monitoring/             # Prometheus rules, Grafana dashboards & datasources.
│   ├── postgres/               # HA Cluster configs (Primary, Replica) & Init scripts.
│   └── redis/                  # Sentinel & Master/Slave replication settings.
│
├── serverfrontend/             # Internal Control Panel (React/Vite).
│
├── platform/                   # Business Logic Application Layer
│   ├── apps/
│   │   ├── api/                # Custom Node.js Orchestrator & Logic.
│   │   ├── admin-vip/          # The Advanced Admin Dashboard (Vite).
│   │   └── web/                # The Public Storefront (Next.js 14+).
│   └── packages/               # Shared libraries (UI Kit, ESLint configs).
│
└── cms-enterprise/             # Headless CMS Layer
    ├── src/                    # Content Types & APIs.
    ├── config/                 # Environment specific configs.
    ├── Dockerfile              # Optimized multi-stage build definition.
    └── package.json            # Strapi v5 Dependencies.
```

---

## 🚀 Installation & Setup

### 1. Environment Configuration
Clone the repository and initialize the secure environment variables.

```bash
git clone [repository-url]
cd PixelStack

# Copy the example environment file
cp .env.example .env

# ⚠️ CRITICAL: Edit .env and update secrets (DB passwords, JWT secrets)
nano .env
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
<YOUR_SERVER_IP>  traefik.pixelstack.cloud
<YOUR_SERVER_IP>  monitor.pixelstack.cloud
<YOUR_SERVER_IP>  db.pixelstack.cloud
```

### 3. Launching the Infrastructure

> **DEV MODE (Default):** `docker-compose.override.yml` is auto-loaded — HTTP only, no SSL, no Authelia.
> **PRODUCTION MODE:** rename override first → `mv docker-compose.override.yml docker-compose.override.yml.dev`

PixelStack uses a unified build process. The initial build may take 5-10 minutes as it compiles Rust dependencies (for infrastructure tools) and builds the Node.js layers.

```bash
# Build and Start (Dev — HTTP, no SSL, Authelia disabled)
docker compose up -d --build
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

**Verify the Deployment:**
Check the health status of the containers. All core services (Postgres, Redis, Traefik) must report as `healthy` or `running`.

```bash
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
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

> **⚠️ Security:** Change ALL of these before going live. Run `./ignite.sh security change-password admin <new>` for the auth portal.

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
| **Saleor** | `admin@example.com` | `admin` | Seeding required (see docs) |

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
2. Set your email: `./ignite.sh security ssl-email you@domain.com`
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
| `AUTHELIA_JWT_SECRET` | 32-byte hex secret for JWT tokens. Rotate with `./ignite.sh security rotate-secrets` |
| `AUTHELIA_SESSION_SECRET` | 32-byte hex secret for session encryption |
| `AUTHELIA_STORAGE_ENCRYPTION_KEY` | 32-byte hex key for SQLite storage encryption |

> Rotate all at once: `./ignite.sh security rotate-secrets` (invalidates all active sessions)

### Databases

| Variable | Default | Description |
| :--- | :--- | :--- |
| `POSTGRES_PASSWORD` | `pixelstack_secure_password_2025` | Main PostgreSQL password |
| `REDIS_PASSWORD` | `redis_secure_password_2025` | Redis cluster password |
| `SALEOR_DB_PASSWORD` | `strongSaleorPassword123` | Saleor-specific Postgres DB |
| `MINIO_ROOT_PASSWORD` | `minio_secure_password_2025` | MinIO root credentials |

### Monitoring

| Variable | Default | Description |
| :--- | :--- | :--- |
| `GRAFANA_USER` | `admin` | Grafana admin username |
| `GRAFANA_PASSWORD` | `grafana_secure_password` | Grafana admin password |
| `PGADMIN_EMAIL` | `admin@pixelstack.com` | PgAdmin login email |
| `PGADMIN_PASSWORD` | `pgadmin_secure_password` | PgAdmin login password |

### Resource Limits (`.env.resources`)

All container memory/CPU limits are defined in `.env.resources`.
Auto-generate based on your hardware: `./ignite.sh resources regen`

---

## 🔐 Security CLI Reference

```bash
# ── Auth Portal ──────────────────────────────────────────────────────────────
./ignite.sh security change-password admin MyNewPassword!
./ignite.sh security add-user devops DevPass123 devops@company.com monitoring
./ignite.sh security add-user sysadmin AdminPass! sysadmin@co.com admins
./ignite.sh security rotate-secrets          # Rotate JWT/session/storage keys

# ── SSL ──────────────────────────────────────────────────────────────────────
./ignite.sh security ssl-email me@domain.com
./ignite.sh security check-certs             # Inspect acme.json

# ── BasicAuth fallback (for curl/scripts) ────────────────────────────────────
./ignite.sh security regen-auth MyFallbackPass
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

# 2. Rebuild and restart Strapi container
docker-compose down strapi-enterprise
docker-compose up -d --build strapi-enterprise

# 3. Verify mode in logs
docker logs pixelstack_cms 2>&1 | grep -E "Starting Strapi|Environment"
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
docker exec pixelstack_cms env | grep -E "MINIO|PUBLIC"
```

**Test file upload:**
1. Access Strapi admin: `http://cms.pixelstack.cloud/admin`
2. Navigate to Media Library
3. Upload an image
4. Verify URL format: `http://media.pixelstack.cloud/strapi-uploads/[filename]`

**Monitor MinIO access logs:**
```bash
docker logs minio-1 --tail 50 -f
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
- Check `createbuckets` container logs: `docker logs pixelstack_createbuckets`
- Manually create bucket: `docker exec minio-1 mc mb /data/strapi-uploads`

---

## �🛠️ Management Commands

Access common maintenance tasks via Docker:

**Reset & Reseed Saleor Database:**
```bash
# Migrate database structure
docker compose run --rm saleor-api python3 manage.py migrate

# Create superuser for dashboard access
docker compose run --rm saleor-api python3 manage.py createsuperuser
```

**Restart Specific Service (Zero Downtime for others):**
```bash
# Restart backend orchestrator
docker compose restart custom-api
```

**View Real-time Logs:**
```bash
docker logs -f --tail 100 pixelstack_custom_api
```

---

## ✅ Operational Tests & Production Fixes (Feb 2026)

این بخش نتیجه تست‌های عملیاتی و فیکس‌های اعمال شده قبل از launch را خلاصه می‌کند.

### 🐘 PostgreSQL Streaming Replication — Fix & Verification

**مشکل:** هر دو replica به جای standby mode، به عنوان primary مستقل بالا می‌آمدند (`pg_is_in_recovery = f`).

**علل ریشه‌ای:**
1. `replicator` user روی primary ساخته نشده بود
2. `setup-replica.sh` در `initdb.d` قرار داشت — PostgreSQL ابتدا PGDATA را init می‌کند، بنابراین اسکریپت skip می‌شد (`PG_VERSION` وجود داشت)
3. `max_locks_per_transaction = 256` روی primary بود، ولی در `postgresql.replica.conf` تعریف نشده بود (پیش‌فرض ۶۴ → crash)
4. هر دو replica از یک `primary_slot_name` استفاده می‌کردند

**فیکس‌های اعمال شده:**
- ساخت `replicator` user با `REPLICATION` privilege روی primary
- ساخت `replica-entrypoint.sh` که **قبل از postgres init**، `pg_basebackup -R` اجرا می‌کند (`-R` به صورت خودکار `standby.signal` و `primary_conninfo` را می‌سازد)
- اضافه‌کردن `max_locks_per_transaction = 256` و `max_connections = 1000` به `postgresql.replica.conf`
- ساخت دو slot جداگانه: `replica_slot` و `replica_slot_2`
- اضافه‌کردن env var `POSTGRES_REPLICA_SLOT` به هر replica در `docker-compose.yml`
- کاهش `shared_buffers` در replica از `4GB` به `512MB` (برای محیط dev با RAM محدود)

**نتیجه تأییدشده:**
```
 client_addr |   state   | sent_lsn  | replay_lsn | lag_bytes
-------------+-----------+-----------+------------+-----------
 172.20.0.37 | streaming | 1/CA000060| 1/CA000060 |         0
 172.20.0.35 | streaming | 1/CA000060| 1/CA000060 |         0
```

---

### 💾 Backup & Restore Test

**فرمت backup:** `pg_dump --format=custom --compress=9 | gzip` (فایل `.sql.gz`)

**تست restore:**
```bash
# آخرین backup:
# /opt/backups/postgres_backup_20260226_174034.sql.gz (57.4K)

docker exec pixelstack_postgres_backup bash -c \
  'gunzip -c /opt/backups/postgres_backup_YYYYMMDD_HHMMSS.sql.gz | \
   PGPASSWORD=pixelstack_secure_password_2025 \
   pg_restore -h postgres-primary -U pixelstack -d <target_db> \
   --no-privileges --no-owner'
```

**نتیجه:** ۷۸ جدول با موفقیت restore شدند (exit code 0). ⚠️ توجه: فرمت custom است، `psql <` کار **نمی‌کند** — باید از `pg_restore` استفاده شود.

---

### ⚡ Next.js 16 Upgrade Fixes

| مشکل | علت | راه‌حل |
|------|------|---------|
| Turbopack build fail | workspace root detection در pnpm monorepo | اضافه‌کردن `turbopack.root: path.resolve(process.cwd(), '../..')` |
| CSS parse error | `@import` بعد از `@tailwind` | انتقال `@import` به اول فایل |
| Build error (EAI_AGAIN) | `API_BASE_URL` در `next.config.ts env` (compile-time constant) | حذف از `env` و builder stage |
| تصاویر 400 Bad Request | Next.js 16 SSRF protection روی `172.17.0.1` | `loaderFile: './src/lib/image-loader.ts'` (browser-side fetch) |
| `module.exports` error | فایل `.ts` config نیاز به ESM دارد | تغییر به `export default` |

---

---

### ⚙️ Custom API (Node.js Orchestrator) — Optimization

**مشکلات شناسایی‌شده:**
1. Single-process: یک Node.js worker از ۱۲ هسته CPU فقط ۱ استفاده می‌کرد
2. DB routing اشتباه: مستقیم به `postgres-primary:5432` وصل بود — PgBouncer کلاً دور زده می‌شد
3. بدون read/write splitting: تمام query‌ها (SELECT و INSERT) به primary می‌رفتند
4. Auth type mismatch: PgBouncer با `md5` کانفیگ بود اما PostgreSQL از `scram-sha-256` استفاده می‌کرد
5. بدون resource limit در Docker

**فیکس‌های اعمال شده:**

| مشکل | قبل | بعد |
|------|-----|-----|
| Concurrency | ۱ worker | **Node.js cluster، ۴ worker** |
| DB Write path | `postgres-primary:5432` | **`pgbouncer:5432`** (transaction pool) |
| DB Read path | همه به primary | **`postgres-replica-1:5432`** (read-only) |
| PgBouncer auth | `md5` (mismatch) | **`scram-sha-256`** |
| Memory limit | بدون محدودیت | **1GB** (`--max-old-space-size=512`) |
| CPU limit | بدون محدودیت | **2 vCPU** |

**تغییرات فایل‌ها:**
- `docker-compose.yml`: `DB_HOST=pgbouncer`, `DB_REPLICA_HOST=postgres-replica-1`, `WORKERS=4`, resource limits، `AUTH_TYPE: scram-sha-256`
- `platform/apps/api/src/config/drizzle.ts`: دو pool جداگانه (write → PgBouncer، read → replica)، export `readDb` برای queries فقط‌خواندنی
- `platform/apps/api/src/server.ts`: Node.js `cluster` module با `WORKERS` env var

**نتیجه تأییدشده:**
```
Processes in container: 5 (1 master + 4 workers)
WRITE pool → pgbouncer → postgres-primary ✅
READ  pool → postgres-replica-1 (is_replica=true) ✅
Container: healthy ✅
```

> **نحوه استفاده در کد:** برای query‌های read-only از `readDb` import کنید:
> ```typescript
> import { db, readDb } from '../config/drizzle.js';
> // writes:
> await db.insert(orders).values({...});
> // reads:
> const list = await readDb.select().from(orders).where(...);
> ```

---

### 🔥 Saleor API — Optimization

**مشکلات شناسایی‌شده:** uvicorn با ۱ worker (single-threaded)، Celery با ۱۲ هسته بدون محدودیت، DB connection بدون pooling

**فیکس‌ها (همه از طریق `docker-compose.yml` — بدون تغییر کد Saleor):**

| مورد | قبل | بعد |
|------|-----|-----|
| uvicorn workers | ۱ | **۴** + uvloop + httptools |
| DB connections | بسته بعد از هر request | **`DB_CONN_MAX_AGE=60`** (persistent) |
| Read replica | غیرفعال | **`DATABASE_URL_REPLICA`** (PrimaryReplicaRouter فعال) |
| Celery | unlimited 12-core | **autoscale 2→8**, max-tasks-per-child=500 |
| saleor-db max_connections | ۱۰۰ | **۲۰۰** |

---

### 📊 نتایج تست عملیاتی (وضعیت فعلی)

| سرویس | وضعیت |
|-------|--------|
| PostgreSQL Primary | ✅ Healthy |
| PostgreSQL Replica 1 | ✅ Healthy، streaming، lag = 0 |
| PostgreSQL Replica 2 | ✅ Healthy، streaming، lag = 0 |
| PgBouncer | ✅ Healthy، scram-sha-256 |
| Custom API (Node.js) | ✅ Healthy، 4 workers، PgBouncer routing |
| Saleor API | ✅ Healthy، 4 uvicorn workers، replica routing |
| Saleor Worker (Celery) | ✅ Healthy، autoscale 2→8 |
| Redis Master + 2 Replicas | ✅ connected_slaves: 2 |
| Redis Sentinel (×3) | ✅ همه به یکدیگر متصل |
| MinIO 4-node | ✅ HTTP 200 |
| Backup هر ساعت | ✅ فعال |
| Backup Restore | ✅ تست شد، موفق |
| Jaeger Tracing | ✅ custom-api، saleor-api، saleor-worker، traefik |
| hot-deals `enrichedProduct` | ✅ Fix شد — ID normalization اعمال شد |

---

## 🔍 فاز ۹: Distributed Tracing با Jaeger + OpenTelemetry

### وضعیت قبل
جیگر فقط traces از خودش (`jaeger-all-in-one`) و Traefik داشت. هیچ سرویس application-level ای به آن متصل نبود.

### معماری Tracing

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

### تغییرات اعمال‌شده

#### 1. Jaeger (`docker-compose.yml`)
```yaml
jaeger:
  environment:
    - COLLECTOR_OTLP_ENABLED=true      # ✅ اضافه شد
  ports:
    - "16686:16686"    # Jaeger UI
    - "4317:4317"      # ✅ OTLP gRPC (اضافه شد)
    - "4318:4318"      # ✅ OTLP HTTP (اضافه شد)
```

#### 2. Custom API (Node.js) — `platform/apps/api/`
**فایل جدید: `src/instrumentation.ts`**
- `NodeSDK` از `@opentelemetry/sdk-node`
- Auto-instrumentation: HTTP، Express، `pg` (با `enhancedDatabaseReporting`)، ioredis
- Spans مربوط به `/health` و `/metrics` فیلتر می‌شوند (noise کمتر)
- `BatchSpanProcessor` با flush هر ۵ ثانیه
- Graceful shutdown روی `SIGTERM`/`SIGINT`

**`package.json` — packages جدید:**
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
# قبل:
node --max-old-space-size=512 dist/server.js
# بعد:
node --max-old-space-size=512 --import ./dist/instrumentation.js dist/server.js
```
> `--import` در Node 18.19+ ماژول را قبل از هر چیز دیگری synchronously بارگذاری می‌کند — الزامی برای monkey-patching صحیح OTEL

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
**env vars (هر دو سرویس):**
```yaml
- OTEL_SERVICE_NAME=saleor-api        # یا saleor-worker
- OTEL_EXPORTER_OTLP_ENDPOINT=http://jaeger:4318
- OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
- OTEL_TRACES_EXPORTER=otlp
- OTEL_METRICS_EXPORTER=none
- OTEL_LOGS_EXPORTER=none
- OTEL_PROPAGATORS=tracecontext,baggage
```

### نتیجه تأیید‌شده
```bash
$ curl -s http://localhost:16686/api/services | python3 -m json.tool
{
    "data": ["traefik", "jaeger-all-in-one", "custom-api", "saleor-api"],
    "total": 4
}
```
> `saleor-worker` به محض اولین Celery task در Jaeger ظاهر می‌شود.

### دسترسی به Jaeger UI
- **Local:** http://localhost:16686
- **Domain:** http://tracing.pixelstack.cloud

| Total Containers | ✅ 47/47 Up، 0 Unhealthy |
| `docker compose up -d` idempotency | ✅ تست شد |

### ⚠️ پیش از Production

---

## 🐛 فاز ۱۱: Fix `blocks.hot-deals` — `enrichedProduct: null`

### مشکل
بلاک `hot-deals` در layout API همیشه `enrichedProduct: null` برمی‌گرداند، حتی با وجود اینکه Strapi مقدار `saleor_id` را داشت و Saleor محصولات را برمی‌گرداند.

### ریشه مشکل (Root Cause)

مقدار `saleor_id` در جدول `components_blocks_product_references` برای برخی رکوردها بدون **base64 padding** (`=`) ذخیره شده بود:

```
UHJvZHVjdDoxNjM    ← ❌ ناقص (Saleor رد می‌کند)
UHJvZHVjdDoxNjM=   ← ✅ صحیح
```

Saleor GraphQL API حتی اگر **یک** ID از مجموع batch نادرست باشد، کل query را با خطای `"Invalid ID specified."` رد می‌کند — پس هیچ محصولی enrich نمی‌شد.

### تشخیص

با inject کردن موقت `logger.warn` به فایل `dist/` (بدون rebuild) لاگ زیر مشاهده شد:

```
[ERROR] Saleor GraphQL errors { errors: [{ message: '{"ids": [{"message": "Invalid ID specified.", "code": ""}]}' }] }
[WARN]  [DIAG] saleor products count= 0
```

### اقدامات اصلاحی

#### ۱. Fix داده‌های Strapi DB
```sql
UPDATE components_blocks_product_references
SET saleor_id = 'UHJvZHVjdDoxNjM='
WHERE saleor_id = 'UHJvZHVjdDoxNjM';
-- 8 rows updated ✅
```

#### ۲. Defensive normalization در `layout.service.js`

تابع `fetchProductsFromSaleor` حالا هر `saleor_id` را قبل از ارسال به Saleor normalize می‌کند و همه فرمت‌های ممکن را handle می‌کند:

| فرمت ورودی | خروجی |
|------------|-------|
| `UHJvZHVjdDoxNTU=` | `UHJvZHVjdDoxNTU=` — دست نخورده |
| `UHJvZHVjdDoxNjM` | `UHJvZHVjdDoxNjM=` — padding اضافه شد |
| `UHJvZHVjdDoxNTU%3D` | `UHJvZHVjdDoxNTU=` — URL-decode |
| `http://dashboard.pixelstack.cloud/dashboard/products/UHJvZHVjdDoxNTU%3D` | `UHJvZHVjdDoxNTU=` — URL کامل |
| `https://any.domain/products/UHJvZHVjdDoxNjM=` | `UHJvZHVjdDoxNjM=` — هر domain |
| `/dashboard/products/UHJvZHVjdDoxNjM` | `UHJvZHVjdDoxNjM=` — path نسبی |

```javascript
// platform/apps/api/src/services/layout.service.js
const normalizedIds = productIds.map(id => {
  if (!id) return id;
  // اگر URL باشد، آخرین segment path را بگیر
  if (id.includes('://') || id.startsWith('/')) {
    try {
      const url = new URL(id.includes('://') ? id : `http://x${id}`);
      const segments = url.pathname.split('/').filter(Boolean);
      id = segments[segments.length - 1] || id;
    } catch { /* not a valid URL */ }
  }
  // URL-decode کن (%3D → =, %2B → +, ...)
  try { id = decodeURIComponent(id); } catch {}
  // base64 padding ناقص را تکمیل کن
  const remainder = id.length % 4;
  if (remainder !== 0) id = id + '='.repeat(4 - remainder);
  return id;
});
```

> **نکته کاربردی:** از این پس می‌توان URL کامل صفحه محصول از Saleor dashboard را مستقیماً در فیلد `saleor_id` در Strapi paste کرد — سیستم خودکار ID را extract می‌کند.

### نتیجه تأیید‌شده

```
hot-deals blocks: 1
block0 deal0: Carrot Juice (UHJvZHVjdDoxNTU=)  ✅
block0 deal1: Cubes Fountain Tee (UHJvZHVjdDoxNjE=)  ✅
```

---

### ⚠️ پیش از Production

```bash
# این ۴ مقدار را با کلیدهای تصادفی واقعی جایگزین کن:
openssl rand -base64 48  # برای هر کدام یک بار اجرا کن

STRAPI_JWT_SECRET=...
STRAPI_ADMIN_JWT_SECRET=...
STRAPI_API_TOKEN_SALT=...
SALEOR_SECRET_KEY=...
```

---

## 🆘 Troubleshooting Common Issues

### 1. "Bad Gateway" or "404" on Domain Access
*   **Cause:** The local DNS is not mapping the domain to the container IP.
*   **Fix:** Ensure your `hosts` file points `pixelstack.cloud` to the correct VM IP. Use `ping pixelstack.cloud` to verify resolution.

### 2. Database Connection Refused (Initial Boot)
*   **Cause:** PostgreSQL Cluster takes time to initialize replication slots.
*   **Fix:** Services rely on healthchecks, but if they crash, simply restart them: `docker compose restart strapi-enterprise saleor-api`.

### 3. Docker Network overlap error
*   **Cause:** Restarting the stack or changing network names might leave zombie networks.
*   **Fix:** 
    ```bash
    docker compose down
    docker network prune -f
    docker compose up -d
    ```

---

## 📜 Legal

**Proprietary Software.**
This codebase and its architecture are the intellectual property of **PixelStack Development Group**. Unauthorized distribution, reproduction, or reverse engineering is strictly prohibited.

Built with ❤️ and Engineering Precision.
