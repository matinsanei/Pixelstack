# PixelStack Enterprise

## 🚀 CI/CD Pipeline Status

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
    Client["🌐 **Global Clients**<br/>700k Concurrent / 50Gbps"] -->|HTTPS/443| Traefik["🚀 **Traefik Edge**<br/>SSL & Service Discovery"]
    
    %% --- The Nervous System (Worpen/Ops Center) ---
    OpsCenter(["🦀 **Worpen / Ops Center**<br/>*Rust Core & Agent Interface*"]) -.->|Monitor & Self-Heal| Infra
    OpsCenter -.->|Logic-as-Data| CustomAPI

    subgraph Infra ["**High-Performance Delivery Stack**"]
        direction TB
        Traefik --> HAProxy["⚖️ **HAProxy Layer 7**<br/>1M Conn / 8-Thread L.B."]
        HAProxy --> Varnish["🛡️ **Varnish Cache**<br/>10GB In-Memory Shield"]
        Varnish --> NginxStatic["⚡ **NGINX Static**<br/>Brotli / Image Optimizer"]
    end
    Infra:::delivery

    subgraph AppLayer ["**PixelStack Application Layer**"]
        direction TB
        Varnish & NginxStatic --> NextJS["⭐ **Next.js Cluster**<br/>(4x Instances / Standalone)"]
        Varnish --> AdminFE["🎨 **Admin Panel**<br/>(React/Vite 8-bit Style)"]
        Varnish --> CustomAPI["⚙️ **Custom API Gateway**<br/>(Node/TS & Artemis Orchestrator)"]
        CustomAPI <--> |"UI State & Design Tokens"| Strapi
    end
    AppLayer:::app

    subgraph CoreServices ["**Domain Logic Services**"]
        direction TB
        CustomAPI --> Strapi["📝 **Strapi v5 Enterprise**<br/>Content Management"]
        CustomAPI --> Saleor["🛒 **Saleor Core API**<br/>Localized E-commerce"]
        Saleor --- SaleorWorker["👷 **Saleor Worker**<br/>Celery / Background Tasks"]
    end
    CoreServices:::core

    subgraph DataPersistence ["**Persistence & HA Cluster Layer**"]
        direction TB
        Strapi & CustomAPI --> PgBouncer["🔗 **PgBouncer**"]
        PgBouncer --> PgMaster["💾 **PostgreSQL Master**"]
        PgMaster -->|Stream Replication| PgSlaves["💾 **Read Replicas (x2)**"]

        Saleor & CustomAPI --> RedisSentinel["🛡️ **Redis Sentinel Cluster**<br/>(Master + 2 Replicas)"]
        
        Saleor & CustomAPI --> ClickHouse["📊 **ClickHouse Cluster**<br/>Analytics Shards"]
        Strapi & CustomAPI --> MinIO["📦 **MinIO Distributed S3**<br/>4 Node Object Storage"]
    end
    DataPersistence:::data

    subgraph Monitoring ["**Full Observability & Alerting**"]
        direction LR
        Exporters["📡 Exporters<br/>*(cAdvisor, Node, Blackbox)*"] --> Prometheus
        Prometheus["📈 Prometheus"] --> AlertManager["🔔 AlertManager"]
        AlertManager -->|Trigger| OpsCenter
        Grafana["📊 Grafana 🛸"] -->|Query| Prometheus & ClickHouse
        Jaeger["🔍 Jaeger"] -->|Distributed Traces| CustomAPI & Saleor
    end
    Monitoring:::obs

    %% --- Styling Classes ---
    classDef platform fill:#000,stroke:#bc00ff,stroke-width:4px,color:#fff
    classDef cluster fill:#f5f5f5,stroke:#333,stroke-width:2px,stroke-dasharray: 5 5
    classDef app fill:#e8f5e8,stroke:#4caf50,stroke-width:2px,color:#1b5e20
    classDef delivery fill:#fff9c4,stroke:#fbc02d,stroke-width:3px,color:#453a1a
    classDef core fill:#e3f2fd,stroke:#2196f3,stroke-width:2px,color:#0d47a1
    classDef data fill:#fff3e0,stroke:#ff9800,stroke-width:2px,color:#e65100
    classDef rust fill:#ffedd5,stroke:#ea580c,stroke-width:3px,color:#9a3412
    classDef obs fill:#f3e5f5,stroke:#9c27b0,stroke-width:2px,color:#4a148c
    classDef entry fill:#bbdefb,stroke:#2196f3,stroke-dasharray:5,5

    class OpsCenter rust
    class Traefik,HAProxy,Varnish,NginxStatic delivery
    class NextJS,AdminFE,CustomAPI app
    class Strapi,Saleor core
    class DataPersistence,PgBouncer,PgMaster,PgSlaves,RedisSentinel,ClickHouse,MinIO data
    class Monitoring,Prometheus,Grafana,Jaeger,AlertManager,Exporters obs
    class Client entry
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
├── docker-compose.yml          # The Central Brain. Orchestrates all 35+ services.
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
├── ghaem-plastic-project/      # Business Logic Application Layer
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
PixelStack uses a unified build process. The initial build may take 5-10 minutes as it compiles Rust dependencies (for infrastructure tools) and builds the Node.js layers.

```bash
# Build and Start in Detached Mode
docker compose up -d --build
```

**Verify the Deployment:**
Check the health status of the containers. All core services (Postgres, Redis, Traefik) must report as `healthy` or `running`.

```bash
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

---



## 🌐 Service Access Points & Dashboards

Once the stack is operational, the internal Traefik Edge Router exposes the following endpoints. 
**Note:** Access these URLs via your browser on the host machine.

| Application Layer | Domain URL | Description |
| :--- | :--- | :--- |
| **Storefront** | `http://pixelstack.cloud` | Public-facing Next.js e-commerce frontend. |
| **Admin Panel** | `http://admin.pixelstack.cloud` | Custom-built operational dashboard (React/Vite). |
| **Control Center** | `http://control.pixelstack.cloud` | Server management interface. |

| Backend & API | Domain URL | Description |
| :--- | :--- | :--- |
| **Orchestrator API** | `http://api.pixelstack.cloud` | Main REST/GraphQL gateway. |
| **Strapi CMS** | `http://cms.pixelstack.cloud/admin` | Content Management System login. |
| **Saleor Dashboard** | `http://dashboard.pixelstack.cloud` | Commerce management (Products/Orders). |
| **Saleor GraphQL** | `http://api-saleor.pixelstack.cloud/graphql/` | GraphQL Playground. |

| DevOps & Observability | Domain URL | Description |
| :--- | :--- | :--- |
| **Grafana** | `http://monitor.pixelstack.cloud` | Infrastructure & DB Metrics (User: `admin`). |
| **Traefik Dashboard** | `http://traefik.pixelstack.cloud` | Routing health & load balancing status. |
| **PgAdmin 4** | `http://db.pixelstack.cloud` | GUI for PostgreSQL Cluster management. |
| **Redis Commander** | `http://localhost:8081` | Visual Redis cache management & monitoring. |
| **Jaeger UI** | `http://tracing.pixelstack.cloud` | Distributed tracing waterfall views. |
| **Mailpit** | `http://mail.pixelstack.cloud` | Local email testing tool. |

---

## 🔑 Default Credentials

> **Security Notice:** Change these credentials immediately in the `.env` file before deploying to a public server.

| Service | Username / Email | Password | Context |
| :--- | :--- | :--- | :--- |
| **PostgreSQL (System)** | `pixelstack` | `pixelstack_secure_password_2025` | DB Internal Access |
| **Grafana** | `admin` | `grafana_secure_password` | Monitoring Access |
| **PgAdmin 4** | `admin@pixelstack.com` | `pgadmin_secure_password` | DB Admin UI |
| **MinIO** | `minioadmin` | `minio_secure_password_2025` | Object Storage Root |
| **Redis** | `default` | `redis_secure_password_2025` | Cache Access |
| **Strapi** | *(First Run)* | *(User defined)* | Creates first admin on launch. |
| **Saleor** | `admin@example.com` | `admin` | Seeding required (see docs). |

---

## 🛠️ Management Commands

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
