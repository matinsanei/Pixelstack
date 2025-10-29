# 🏗️ Strapi Architecture - IgniteStack

## سیستم Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                          IgniteStack Platform                        │
│                                                                      │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐   │
│  │   Admin    │  │    Web     │  │   Saleor   │  │   Strapi   │   │
│  │  Frontend  │  │  Frontend  │  │ Dashboard  │  │    CMS     │   │
│  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘  └─────┬──────┘   │
│        │               │               │               │            │
│        └───────────────┴───────────────┴───────────────┘            │
│                                │                                     │
│                          ┌─────▼──────┐                             │
│                          │   Nginx    │                             │
│                          │  (Proxy)   │                             │
│                          └─────┬──────┘                             │
│                                │                                     │
│        ┌───────────────────────┼───────────────────────┐            │
│        │                       │                       │            │
│   ┌────▼────┐            ┌────▼────┐            ┌────▼────┐        │
│   │ Strapi  │            │ Saleor  │            │ Custom  │        │
│   │   Dev   │            │   API   │            │   API   │        │
│   └────┬────┘            └────┬────┘            └────┬────┘        │
│        │                      │                      │              │
│   ┌────▼────┐            ┌────▼────┐            ┌────▼────┐        │
│   │ SQLite  │            │ Postgres│            │ MongoDB │        │
│   └─────────┘            └─────────┘            └─────────┘        │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Strapi Multi-Deployment Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    Template System                           │
│                                                              │
│                  ┌──────────────────┐                        │
│                  │  strapi-fresh/   │  ← Official Template   │
│                  │  (Read-Only)     │     Strapi 5.6.0       │
│                  └────────┬─────────┘     TypeScript         │
│                           │                                  │
│                    ┌──────┴──────┐                           │
│                    │   cp -r     │  Copy operation           │
│                    └──────┬──────┘                           │
│                           │                                  │
│        ┌──────────────────┼──────────────────┐               │
│        │                  │                  │               │
│   ┌────▼─────┐      ┌────▼─────┐      ┌────▼─────┐          │
│   │   dev/   │      │  prod/   │      │ staging/ │          │
│   │ :1337    │      │ :1338    │      │ :1339    │          │
│   └────┬─────┘      └────┬─────┘      └────┬─────┘          │
│        │                 │                 │                │
│   Independent       Independent       Independent           │
│   - .env            - .env            - .env                │
│   - Secrets         - Secrets         - Secrets             │
│   - Database        - Database        - Database            │
│   - Config          - Config          - Config              │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## Request Flow (Browser → Strapi)

```
┌─────────────────────────────────────────────────────────────────┐
│ Step 1: Browser Request                                         │
└─────────────────────────────────────────────────────────────────┘
   User opens: http://192.168.183.128/strapi/admin
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Step 2: Nginx Receives Request                                  │
│                                                                 │
│   server {                                                      │
│     listen 80;                                                  │
│                                                                 │
│     location /strapi/ {                                         │
│       proxy_pass http://strapi/strapi/;  ← Adds /strapi        │
│     }                                                           │
│   }                                                             │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Step 3: Forward to Strapi Container                             │
│                                                                 │
│   Nginx sends to: http://strapi:1337/strapi/admin              │
│                                                                 │
│   Headers:                                                      │
│   - X-Forwarded-For: client_ip                                 │
│   - X-Forwarded-Proto: http                                    │
│   - X-Forwarded-Host: 192.168.183.128                          │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Step 4: Strapi Processes Request                                │
│                                                                 │
│   config/server.ts:                                             │
│   - url: 'http://192.168.183.128'                              │
│   - proxy: true                                                 │
│                                                                 │
│   config/admin.ts:                                              │
│   - url: '/strapi/admin'  ← From ADMIN_URL env var            │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Step 5: Generate HTML Response                                  │
│                                                                 │
│   <!DOCTYPE html>                                               │
│   <html>                                                        │
│     <head>                                                      │
│       <script type="module"                                     │
│         src="/strapi/admin/strapi-xxx.js">                     │
│       </script>                                                 │
│     </head>                                                     │
│   </html>                                                       │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Step 6: Browser Parses HTML                                     │
│                                                                 │
│   Sees: <script src="/strapi/admin/strapi-xxx.js">            │
│                                                                 │
│   Makes new request:                                            │
│   http://192.168.183.128/strapi/admin/strapi-xxx.js            │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Step 7: Asset Request (same flow as Step 2-4)                  │
│                                                                 │
│   Nginx → http://strapi:1337/strapi/admin/strapi-xxx.js       │
│                                                                 │
│   Strapi serves static file:                                    │
│   - Content-Type: application/javascript                       │
│   - 200 OK                                                      │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Step 8: Admin Panel Loaded ✅                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Docker Build Process

```
┌─────────────────────────────────────────────────────────────────┐
│                    Multi-Stage Dockerfile                        │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ Stage 1: deps (Dependencies Installation)                       │
│                                                                 │
│   FROM node:18-alpine                                           │
│                                                                 │
│   1. Install build tools (python3, make, g++)                  │
│   2. Copy package.json, package-lock.json                       │
│   3. npm install --prefer-offline                               │
│                                                                 │
│   Result: /app/node_modules/ (~400MB)                           │
│                                                                 │
│   ⏱️  Time: 60-90 seconds (with cache: 5 seconds)               │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Stage 2: builder (Build Admin Panel)                            │
│                                                                 │
│   FROM deps                                                     │
│                                                                 │
│   1. Copy all source code                                       │
│   2. Copy node_modules from deps stage                          │
│   3. npm run build                                              │
│      → Compiles TypeScript                                      │
│      → Builds admin panel                                       │
│      → Creates dist/ folder                                     │
│                                                                 │
│   Result: /app/dist/ + /app/build/ (~100MB)                     │
│                                                                 │
│   ⏱️  Time: 30-60 seconds                                        │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│ Stage 3: runner (Production Image)                              │
│                                                                 │
│   FROM node:18-alpine (fresh, clean base)                       │
│                                                                 │
│   1. Create strapi user (non-root)                              │
│   2. Copy from builder:                                         │
│      - dist/                                                    │
│      - build/                                                   │
│      - node_modules/ (production only)                          │
│      - config/                                                  │
│   3. Create .tmp/ directory                                     │
│   4. Set permissions (chown strapi:nodejs)                      │
│   5. Switch to strapi user                                      │
│                                                                 │
│   Final image size: ~500MB                                      │
│                                                                 │
│   CMD ["npm", "run", "start"]                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Environment Variable Flow

```
┌──────────────────────────────────────────────────────────────┐
│ .env File (Project Root)                                     │
│                                                              │
│   STRAPI_DEPLOYMENT_DIR=strapi-deployments/dev              │
└────────────────────────┬─────────────────────────────────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────────┐
│ docker-compose.yml                                           │
│                                                              │
│   services:                                                  │
│     strapi:                                                  │
│       build:                                                 │
│         context: ./${STRAPI_DEPLOYMENT_DIR}  ← از .env       │
│         args:                                                │
│           STRAPI_DIR: ${STRAPI_DEPLOYMENT_DIR}  ← Build time │
│       environment:                                           │
│         - ADMIN_URL=/strapi/admin  ← Runtime                 │
│         - URL=http://192.168.183.128                         │
└────────────────────────┬─────────────────────────────────────┘
                         │
           ┌─────────────┴─────────────┐
           │                           │
           ▼                           ▼
┌──────────────────────┐    ┌──────────────────────┐
│ Build Time (ARG)     │    │ Runtime (ENV)        │
│                      │    │                      │
│ Dockerfile:          │    │ Container:           │
│ ARG STRAPI_DIR       │    │ ENV ADMIN_URL        │
│                      │    │ ENV URL              │
│ Used for:            │    │                      │
│ - COPY ${STRAPI_DIR} │    │ Used by:             │
│                      │    │ - config/server.ts   │
│                      │    │ - config/admin.ts    │
└──────────────────────┘    └──────────────────────┘
```

---

## Configuration Hierarchy

```
┌─────────────────────────────────────────────────────────────────┐
│                     Configuration Priority                      │
│                      (Lower number = Higher priority)           │
└─────────────────────────────────────────────────────────────────┘

1. Environment Variables (Runtime)
   ├── From docker-compose.yml
   └── From .env file in container
       ↓
2. config/*.ts files
   ├── config/server.ts
   ├── config/admin.ts
   ├── config/database.ts
   └── config/middlewares.ts
       ↓
3. Default values in env() function
   └── env('ADMIN_URL', '/admin')  ← fallback

Example:
┌─────────────────────────────────────────────────────────────────┐
│ config/admin.ts                                                 │
│                                                                 │
│   export default ({ env }) => ({                                │
│     url: env('ADMIN_URL', '/admin'),                           │
│   });                                                           │
│                                                                 │
│ If ADMIN_URL is set in docker-compose.yml:                     │
│   → Uses '/strapi/admin'                                        │
│                                                                 │
│ If ADMIN_URL is NOT set:                                        │
│   → Uses '/admin' (default)                                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## File System Layout

```
Container Path: /app/
├── dist/                        ← Compiled TypeScript
│   ├── config/
│   │   ├── server.js           ← From config/server.ts
│   │   ├── admin.js            ← From config/admin.ts
│   │   └── database.js         ← From config/database.ts
│   └── src/
│
├── build/                       ← Built admin panel
│   └── (static files)
│
├── node_modules/                ← Dependencies
│   ├── @strapi/
│   └── ...
│
├── .tmp/                        ← Runtime data
│   ├── data.db                 ← SQLite database
│   ├── data.db-shm             ← Shared memory
│   └── data.db-wal             ← Write-ahead log
│
├── public/                      ← Public files
│   └── uploads/                ← User uploads
│
├── config/                      ← Source configs (TypeScript)
│   ├── server.ts
│   ├── admin.ts
│   └── database.ts
│
└── package.json

Mounted Volumes (from host):
Host: strapi-deployments/dev/.tmp/
  ↓
Container: /app/.tmp/

Host: strapi-deployments/dev/public/
  ↓
Container: /app/public/
```

---

## Network Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Docker Network                                │
│                ignitestack_ignitestack-network                   │
│                                                                  │
│  ┌────────────┐   ┌────────────┐   ┌────────────┐              │
│  │   nginx    │   │   strapi   │   │  postgres  │              │
│  │  :80       │   │  :1337     │   │  :5432     │              │
│  └─────┬──────┘   └─────┬──────┘   └─────┬──────┘              │
│        │                │                │                      │
│        │  Internal DNS  │                │                      │
│        ├────────────────┤                │                      │
│        │ strapi:1337 ←──┘                │                      │
│        └─────────────────────────────────┘                      │
│                                                                  │
│  Port Mapping:                                                   │
│  - 80:80 (nginx)        ← Accessible from host                  │
│  - 1337:1337 (strapi)   ← Accessible from host (optional)       │
│  - 5432:5432 (postgres) ← Internal only                         │
└─────────────────────────────────────────────────────────────────┘

External Access:
  Host: 192.168.183.128:80
    ↓
  nginx container:80
    ↓
  strapi container:1337 (via internal DNS)

Internal Communication:
  strapi → postgres:5432
  strapi → redis:6379
  strapi → mongodb:27017
```

---

## CLI Module Architecture

```
┌──────────────────────────────────────────────────────────────┐
│ ignite-cli.sh (Main Entry Point)                             │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Main Menu                                           │    │
│  │  1. Docker Management                               │    │
│  │  2. Database Infrastructure                         │    │
│  │  ...                                                │    │
│  │  17. Strapi Manager  ← Sources strapi-manager.sh   │    │
│  │  ...                                                │    │
│  └─────────────────────────────────────────────────────┘    │
└──────────────────────┬───────────────────────────────────────┘
                       │
                       │ source cli-modules/strapi-manager.sh
                       │
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ cli-modules/strapi-manager.sh                                │
│                                                              │
│  Functions:                                                  │
│  ├── strapi_download_fresh()                                │
│  ├── strapi_create_deployment()                             │
│  ├── strapi_configure_for_docker()                          │
│  ├── strapi_add_to_docker_compose()                         │
│  ├── strapi_create_dockerfile()                             │
│  ├── strapi_configure_database()                            │
│  ├── strapi_configure_server()                              │
│  ├── strapi_configure_admin()                               │
│  ├── strapi_backup_deployment()                             │
│  └── strapi_manager_menu()                                  │
│                                                              │
│  Menu Options:                                               │
│  1. Download Fresh Strapi                                    │
│  3. Create New Deployment (SMART)                            │
│  5. Configure Deployment for Docker                          │
│  6. Add to docker-compose.yml                                │
│  7. Build & Start Deployment                                 │
│  ...                                                         │
└──────────────────────────────────────────────────────────────┘
                       │
                       │ Calls strapi-cli.sh
                       │
                       ▼
┌──────────────────────────────────────────────────────────────┐
│ strapi-cli.sh (Deployment Management)                        │
│                                                              │
│  Menu Options:                                               │
│  1. Start Development Mode (Hot-reload)                      │
│  2. Start Production Mode (Optimized)                        │
│  3. Rebuild Docker Images                                    │
│  4. View Logs                                                │
│  5. Stop All Instances                                       │
│  6. Database Management                                      │
│  7. Dependency Management                                    │
│  8. Upgrade Strapi                                           │
│  9. Back to Main CLI                                         │
└──────────────────────────────────────────────────────────────┘
```

---

## Database Schema (SQLite)

```
┌─────────────────────────────────────────────────────────────────┐
│ .tmp/data.db                                                    │
│                                                                 │
│  Tables:                                                        │
│  ├── strapi_migrations           ← Migration history           │
│  ├── strapi_database_schema      ← Schema version              │
│  ├── admin_users                 ← Admin accounts              │
│  ├── admin_roles                 ← Admin permissions           │
│  ├── admin_permissions           ← Fine-grained access         │
│  ├── strapi_api_tokens          ← API authentication          │
│  ├── strapi_transfer_tokens     ← Transfer tokens              │
│  ├── files                       ← Upload metadata             │
│  ├── upload_folders              ← Folder structure            │
│  │                                                              │
│  └── [Your Content Types]        ← Dynamic tables              │
│      ├── articles                                              │
│      ├── products                                              │
│      └── ...                                                   │
│                                                                 │
│  Size: Starts at ~100KB, grows with content                    │
│  Location (Container): /app/.tmp/data.db                        │
│  Location (Host): strapi-deployments/dev/.tmp/data.db          │
└─────────────────────────────────────────────────────────────────┘
```

---

## Security Model

```
┌─────────────────────────────────────────────────────────────────┐
│                        Security Layers                          │
└─────────────────────────────────────────────────────────────────┘

Layer 1: Network Isolation
  ├── Docker network (internal communication only)
  └── Nginx as single entry point

Layer 2: Nginx Security Headers
  ├── X-Frame-Options: DENY
  ├── X-Content-Type-Options: nosniff
  ├── Strict-Transport-Security
  └── Content-Security-Policy

Layer 3: Strapi Authentication
  ├── Admin JWT (ADMIN_JWT_SECRET)
  ├── API Tokens (API_TOKEN_SALT)
  └── Transfer Tokens (TRANSFER_TOKEN_SALT)

Layer 4: Docker Container
  ├── Non-root user (strapi:nodejs)
  ├── Read-only filesystem (where possible)
  └── Limited capabilities

Layer 5: Application Keys
  ├── APP_KEYS (4 unique keys)
  ├── JWT_SECRET
  └── Rotation policy

Secrets Generation:
  └── Each deployment gets unique secrets
      ├── Generated at creation time
      ├── Stored in .env
      └── Never committed to git
```

---

## Monitoring & Health Checks

```
┌─────────────────────────────────────────────────────────────────┐
│                     Health Check System                         │
└─────────────────────────────────────────────────────────────────┘

Docker Health Check:
  ├── Interval: 30s
  ├── Timeout: 10s
  ├── Start period: 40s
  ├── Retries: 3
  └── Command: wget http://127.0.0.1:1337/_health

Application Health:
  ├── Endpoint: GET /_health
  ├── Response: 204 No Content
  └── Checks:
      ├── Database connectivity
      ├── Admin panel status
      └── Server readiness

Container Status:
  └── docker ps
      ├── Up: Running normally
      ├── Up (health: starting): Initializing
      ├── Up (healthy): All checks pass
      └── Up (unhealthy): Failed health checks

Logs:
  ├── stdout/stderr → Docker logs
  ├── Application logs → Console
  └── Access via: docker logs -f ignitestack_strapi
```

---

**Architecture documented! 🎯**
