# PixelStack Single-Container Architecture

## 1. Directory Structure

```
pixelstack-lite/
├── pnpm-workspace.yaml
├── package.json                      # Root monorepo (pnpm workspaces)
├── .env                              # Single unified .env file
├── .env.example
├── Dockerfile                        # Multi-stage Alpine build
├── docker-compose.yml                # Single-service compose (for volume mount convenience)
├── supervisord.conf                  # Process manager config
├── entrypoint.sh                     # Container entrypoint (init + start)
│
├── packages/
│   ├── api/                          # Custom API (copy from platform/apps/api)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── drizzle.config.ts
│   │   └── src/
│   │       ├── server.ts             # Adapted: WORKERS=1, no cluster
│   │       ├── app.ts
│   │       ├── config/
│   │       │   ├── drizzle.ts        # Adapted: localhost:5432, no replicas
│   │       │   ├── index.ts
│   │       │   └── ...
│   │       ├── db/
│   │       │   ├── schema.ts         # All 19 tables
│   │       │   ├── migrations/       # All migrations
│   │       │   ├── init.ts           # DB init script
│   │       │   └── init-scripts/
│   │       ├── routes/
│   │       ├── services/
│   │       ├── controllers/
│   │       ├── middleware/
│   │       ├── validators/
│   │       ├── utils/
│   │       ├── types/
│   │       └── dto/
│   │
│   ├── web/                          # Next.js Frontend (copy from platform/apps/web)
│   │   ├── package.json
│   │   ├── next.config.ts            # Adapted: localhost URLs
│   │   ├── tailwind.config.js
│   │   ├── postcss.config.js
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── app/
│   │       ├── modules/
│   │       ├── lib/
│   │       ├── i18n/
│   │       ├── messages/
│   │       ├── services/
│   │       ├── shared/
│   │       └── styles/
│   │
│   ├── cms/                          # Strapi CMS (copy from cms-enterprise)
│   │   ├── package.json
│   │   ├── config/
│   │   │   ├── admin.js
│   │   │   ├── database.js           # Adapted: localhost:5432
│   │   │   ├── middlewares.js
│   │   │   ├── plugins.js            # MinIO S3 upload
│   │   │   └── server.js
│   │   ├── src/
│   │   │   ├── admin/                # Strapi admin (built by strapi build)
│   │   │   ├── api/                  # Content types
│   │   │   └── components/           # Strapi components (26)
│   │   ├── .env
│   │   └── database/
│   │       └── migrations/
│   │
│   ├── artemis/                      # Artemis API - SLIMMED DOWN
│   │   ├── package.json              # Removed: @react-three/fiber, three, konva, socket.io, @monaco-editor, gsap, etc.
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── app.ts                # Stripped: no WebSocket, no HMR, no editor routes
│   │       ├── routes/
│   │       │   ├── health.routes.ts
│   │       │   ├── codegen.routes.ts
│   │       │   ├── delivery.routes.ts # Core: serve pre-compiled components
│   │       │   ├── publisher.routes.ts
│   │       │   └── status.routes.ts
│   │       ├── services/
│   │       │   ├── cache.service.ts
│   │       │   ├── publisher.service.ts
│   │       │   └── plugin-registry.service.ts
│   │       ├── db/
│   │       ├── codegen/
│   │       ├── config/
│   │       ├── middleware/
│   │       ├── features/delivery/    # Core delivery feature
│   │       └── types/
│   │
│   └── admin/                        # Admin Panel (copy from platform/apps/admin-vip)
│       ├── package.json
│       ├── vite.config.ts
│       ├── index.html
│       ├── tsconfig.json
│       ├── tailwind.config.js
│       └── src/
│
├── config/
│   ├── nginx.conf                    # Reverse proxy: routes /:3001, /api:3000, /cms:1337, /admin:4029, /artemis:3100
│   ├── postgresql.conf               # Single-node PG tuning (conservative)
│   ├── init-db.sql                   # Create databases: pixelstack_db, strapi_core_db
│   └── redis.conf                    # Minimal Redis config
│
└── scripts/
    ├── entrypoint.sh                 # Main entrypoint
    ├── init-postgres.sh              # Start PG, create DBs, run migrations
    ├── init-services.sh              # Strapi build, Artemis init
    └── health-check.sh               # Check all services
```

---

## 2. Files to Copy/Adapt from Each Service

### Custom API (`platform/apps/api`)
**Copy entirely:**
- `src/routes/` — all route definitions
- `src/services/` — all business logic
- `src/controllers/` — all controllers
- `src/middleware/` & `src/middlewares/` — auth, validation, etc.
- `src/validators/`
- `src/dto/`
- `src/types/`
- `src/utils/` (strip logger emoji formatting for size)
- `src/db/schema.ts` — all 19 table schemas
- `src/db/migrations/` — all migration files
- `src/db/init.ts` — database initialization
- `src/db/init-scripts/` — seed data
- `src/config/` — all config files

**Adapt:**
- `src/server.ts` — Remove cluster mode: always `WORKERS=1`, single process
- `src/config/drizzle.ts` — Change defaults: `DB_HOST=localhost`, `DB_PORT=5432`, remove replica pool fallback logic
- `src/config/index.ts` — Update URLs to `localhost`
- `package.json` — Remove `@opentelemetry/*`, `prom-client`, `smsir-js`, keep core deps
- `tsconfig.json` — Copy as-is

### Web Frontend (`platform/apps/web`)
**Copy entirely:**
- `src/app/` — all Next.js App Router pages
- `src/modules/` — CMS block registry, components
- `src/lib/` — utilities, image-loader
- `src/i18n/` — internationalization config
- `src/messages/` — translation files
- `src/services/` — API service layer
- `src/shared/` — shared components
- `src/styles/` — global CSS
- `src/config/` — frontend config
- `src/data/` — static data
- `src/features/` — feature modules
- `tailwind.config.js`, `postcss.config.js`

**Adapt:**
- `next.config.ts` — Change all `*.pixelstack.cloud` to `localhost`, remove security headers complexity, remove `@next/bundle-analyzer`
- `.env.local` — Set `NEXT_PUBLIC_API_URL=http://localhost:3000`, `NEXT_PUBLIC_STRAPI_API_URL=http://localhost:1337`, `NEXT_PUBLIC_MEDIA_URL=http://localhost:9000`
- `package.json` — Copy as-is (deps are already lean)

### Strapi CMS (`cms-enterprise`)
**Copy entirely:**
- `config/admin.js`
- `config/database.js`
- `config/middlewares.js`
- `config/plugins.js`
- `config/server.js`
- `src/api/` — all 7 content types
- `src/components/` — all 26 components
- `src/admin/` — Strapi admin (built by `strapi build`)

**Adapt:**
- `config/database.js` — Change host to `localhost`
- `package.json` — Remove `@strapi/plugin-cloud`, `better-sqlite3` (use Postgres only)
- `config/plugins.js` — Update MinIO endpoint to `http://localhost:9000`
- `.env` — All env vars pointing to localhost services

### Artemis API (`cms-middleware/apps/artemis-api`)
**Copy selectively (SLIM):**
- `src/app.ts` — Stripped entry point
- `src/routes/health.routes.ts` — Health check
- `src/routes/codegen.routes.ts` — Code generation (core feature)
- `src/routes/publisher.routes.ts` — Component publishing
- `src/routes/status.routes.ts` — Status check
- `src/features/delivery/` — Component delivery (core)
- `src/features/installation/` — Module installation
- `src/services/cache.service.ts` — Caching
- `src/services/publisher.service.ts` — Publishing
- `src/services/plugin-registry.service.ts` — Plugin system
- `src/services/plugin-loader.service.ts` — Plugin loading
- `src/codegen/` — Code generation engine
- `src/db/` — Database layer
- `src/config/` — Config
- `src/middleware/` — Error handler, rate limiter
- `src/types/`
- `src/lib/`
- `src/utils/`
- `src/schemas/`
- `src/errors/`

**Remove (size reduction):**
- `src/routes/editor.js` — Visual editor (Monaco)
- `src/routes/canvas.js` — Canvas rendering (Konva)
- `src/routes/canvas-render.js` — Server-side canvas
- `src/routes/shaders.js` — WebGL shaders
- `src/routes/effects.js` — GSAP effects
- `src/routes/dev.routes.ts` — Dev-only routes
- `src/routes/e2e.routes.ts` — E2E test routes
- `src/routes/diff.routes.ts` — Diff visualization
- `src/routes/draft.routes.ts` — Draft management
- `src/routes/preview.routes.ts` — Preview routes (editor-dependent)
- `src/routes/constraints.routes.ts` — Constraint system
- `src/routes/artemis-css.routes.ts` — CSS processing (size cost)
- `src/routes/modules.routes.ts` — Module management
- `src/routes/ab-testing.routes.ts` — A/B testing
- `src/routes/ai-sessions.routes.ts` — AI sessions
- `src/routes/proxy.routes.ts` — Proxy routes
- `src/routes/dashboard.routes.ts` — Dashboard
- `src/routes/plugins/` — Plugin management UI
- `src/geometry/` — 3D geometry
- `src/infrastructure/` — Heavy infra
- `src/generators/` — Generator scripts
- `src/features/backend-sidecar/` — Sidecar management
- `src/services/websocket.service.ts` — WebSocket HMR
- `src/services/hot-watcher/` — File watcher
- `src/services/system-metrics.service.ts` — System metrics
- `src/middleware/dev-mode.js` — Dev mode indicator

**Remove workspace packages (not needed for backend-only):**
- `@artemis/editor` — Monaco editor
- `@artemis/effects` — GSAP effects
- `@artemis/shaders` — WebGL shaders
- `@artemis/canvas` — Canvas/Konva
- `artemis-core` — May contain editor logic
- `three`, `@react-three/fiber` — 3D rendering
- `konva`, `react-konva` — Canvas
- `socket.io` — WebSocket (not needed for backend delivery)
- `@monaco-editor/react` — Code editor
- `gsap` — Animation
- `immer` — Immutable state (frontend only)
- `zustand` — State management (frontend only)
- `ts-morph` — AST manipulation (heavy)
- `vitest` — Testing (not needed in prod)

### Admin Panel (`platform/apps/admin-vip`)
**Copy entirely (build at Docker build time):**
- All source files
- `vite.config.ts`
- `tailwind.config.js`
- `tsconfig.json`
- `package.json`

**Adapt:**
- `.env` — `VITE_API_URL=http://localhost:8000/graphql/`, `VITE_ADMIN_API_URL=http://localhost:3000`
- `vite.config.ts` — Update proxy settings for localhost

---

## 3. Size Reduction Summary

| Service | What to Strip | Est. Savings |
|---------|---------------|-------------|
| **Custom API** | OpenTelemetry (5 packages), prom-client, smsir-js, Google Auth Library (keep if used), cluster mode | ~30MB node_modules |
| **Web Frontend** | Bundle analyzer, some heavy icon packages if unused | ~10MB |
| **Strapi CMS** | `@strapi/plugin-cloud`, `better-sqlite3` | ~5MB |
| **Artemis API** | 3D libs (three.js, @react-three/fiber: ~15MB), Monaco editor (~20MB), Konva (~5MB), GSAP (~3MB), socket.io (~2MB), ts-morph (~8MB), vitest (~5MB), postcss/unocss (~2MB), devDependencies | ~70MB node_modules |
| **Admin Panel** | Full build stays, but strip devDependencies at build time | Minimal (build artifacts only) |
| **Infra removal** | No separate PG/Redis/MinIO containers, no Traefik/HAProxy/Varnish/NGINX/Jaeger/Prometheus/Grafana/ClickHouse | ~2GB Docker images not needed |

**Estimated final container size: ~800MB-1.2GB** (vs ~8GB+ for full stack)

---

## 4. Dockerfile Design (Multi-Stage, Alpine)

```dockerfile
# ============================================================
# STAGE 1: Base image with all runtime dependencies
# ============================================================
FROM node:22-alpine AS base

# Install system deps needed by all stages
RUN apk add --no-cache \
    python3 make g++ \
    git curl \
    postgresql16-client \
    redis \
    nginx \
    supervisor \
    s6-overlay \
    curl \
    bash \
    && rm -rf /var/cache/apk/*

# Install MinIO binary
RUN curl -fsSL https://dl.min.io/server/minio/release/linux-amd64/minio -o /usr/local/bin/minio \
    && chmod +x /usr/local/bin/minio

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# ============================================================
# STAGE 2: Install dependencies (cached layer)
# ============================================================
FROM base AS deps

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/cms/package.json packages/cms/
COPY packages/artemis/package.json packages/artemis/
COPY packages/admin/package.json packages/admin/

RUN pnpm install --frozen-lockfile 2>/dev/null || pnpm install --no-frozen-lockfile

# ============================================================
# STAGE 3: Build Custom API
# ============================================================
FROM deps AS build-api

COPY packages/api/ packages/api/
RUN cd packages/api && pnpm build

# ============================================================
# STAGE 4: Build Strapi CMS
# ============================================================
FROM deps AS build-cms

COPY packages/cms/ packages/cms/
RUN cd packages/cms && pnpm build

# ============================================================
# STAGE 5: Build Web Frontend
# ============================================================
FROM deps AS build-web

ARG NEXT_PUBLIC_API_URL=http://localhost:3000
ARG NEXT_PUBLIC_STRAPI_API_URL=http://localhost:1337
ARG NEXT_PUBLIC_MEDIA_URL=http://localhost:9000

COPY packages/web/ packages/web/
RUN cd packages/web && pnpm build

# ============================================================
# STAGE 6: Build Admin Panel
# ============================================================
FROM deps AS build-admin

ARG VITE_API_URL=http://localhost:8000/graphql/
ARG VITE_ADMIN_API_URL=http://localhost:3000

COPY packages/admin/ packages/admin/
RUN cd packages/admin && pnpm build

# ============================================================
# STAGE 7: Build Artemis API
# ============================================================
FROM deps AS build-artemis

COPY packages/artemis/ packages/artemis/
RUN cd packages/artemis && pnpm build

# ============================================================
# STAGE 8: Production image
# ============================================================
FROM base AS production

# ── Install PostgreSQL (not client — full server) ──
RUN apk add --no-cache \
    postgresql16 \
    postgresql16-contrib \
    && rm -rf /var/cache/apk/*

# ── Create postgres user and data directory ──
RUN addgroup -g 70 postgres && adduser -u 70 -G postgres -s /bin/sh -D postgres \
    && mkdir -p /var/lib/postgresql/data /var/run/postgresql /var/log/postgresql \
    && chown -R postgres:postgres /var/lib/postgresql /var/run/postgresql /var/log/postgresql

# ── Copy built artifacts from build stages ──

# Custom API
COPY --from=build-api /app/packages/api/dist /app/packages/api/dist
COPY --from=build-api /app/packages/api/node_modules /app/packages/api/node_modules
COPY --from=build-api /app/packages/api/package.json /app/packages/api/package.json

# Strapi CMS (includes admin build)
COPY --from=build-cms /app/packages/cms/dist /app/packages/cms/dist
COPY --from=build-cms /app/packages/cms/node_modules /app/packages/cms/node_modules
COPY --from=build-cms /app/packages/cms/package.json /app/packages/cms/package.json
COPY --from=build-cms /app/packages/cms/config /app/packages/cms/config
COPY --from=build-cms /app/packages/cms/src/admin /app/packages/cms/src/admin

# Web Frontend (standalone output)
COPY --from=build-web /app/packages/web/.next/standalone /app/packages/web
COPY --from=build-web /app/packages/web/.next/static /app/packages/web/.next/static
COPY --from=build-web /app/packages/web/public /app/packages/web/public

# Admin Panel (Vite build)
COPY --from=build-admin /app/packages/admin/dist /app/packages/admin/dist

# Artemis API
COPY --from=build-artemis /app/packages/artemis/dist /app/packages/artemis/dist
COPY --from=build-artemis /app/packages/artemis/node_modules /app/packages/artemis/node_modules
COPY --from=build-artemis /app/packages/artemis/package.json /app/packages/artemis/package.json

# ── Copy shared source files (for runtime needs) ──
COPY packages/api/src/db/schema.ts /app/packages/api/src/db/schema.ts
COPY packages/api/src/db/migrations /app/packages/api/src/db/migrations
COPY packages/api/src/db/init-scripts /app/packages/api/src/db/init-scripts
COPY packages/cms/src/api /app/packages/cms/src/api
COPY packages/cms/src/components /app/packages/cms/src/components
COPY packages/artemis/src/features/delivery /app/packages/artemis/src/features/delivery
COPY packages/artemis/src/codegen /app/packages/artemis/src/codegen

# ── Copy config files ──
COPY config/ /app/config/
COPY scripts/ /app/scripts/
COPY supervisord.conf /etc/supervisord.conf
COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh /app/scripts/*.sh

# ── Copy .env.example ──
COPY .env.example /app/.env.example

# ── Set working directory ──
WORKDIR /app

# ── Health check ──
HEALTHCHECK --interval=30s --timeout=10s --start-period=120s --retries=5 \
    CMD curl -f http://localhost/health || exit 1

# ── Expose only nginx port ──
EXPOSE 80

# ── Volumes for persistence ──
VOLUME ["/var/lib/postgresql/data", "/app/data"]

# ── Entrypoint ──
ENTRYPOINT ["/app/entrypoint.sh"]
```

---

## 5. Process Management: supervisord

```ini
; /etc/supervisord.conf
[supervisord]
nodaemon=true
logfile=/var/log/supervisord.log
pidfile=/var/run/supervisord.pid
childlogdir=/var/log
user=root

[unix_http_server]
file=/var/run/supervisor.sock

[supervisorctl]
serverurl=unix:///var/run/supervisor.sock

[rpcinterface:supervisor]
supervisor.rpcinterface_factory = supervisor.rpcinterface:make_main_rpcinterface

; ═══════════════════════════════════════════════════
; 1. PostgreSQL (must start first)
; ═══════════════════════════════════════════════════
[program:postgresql]
command=/usr/lib/postgresql/16/bin/postgres -D /var/lib/postgresql/data -c config_file=/app/config/postgresql.conf
user=postgres
autostart=true
autorestart=true
priority=10
stdout_logfile=/var/log/postgresql.log
stderr_logfile=/var/log/postgresql-err.log
startsecs=10

; ═══════════════════════════════════════════════════
; 2. Redis (no persistence needed, can be ephemeral)
; ═══════════════════════════════════════════════════
[program:redis]
command=/usr/bin/redis-server /app/config/redis.conf
autostart=true
autorestart=true
priority=20
stdout_logfile=/var/log/redis.log
stderr_logfile=/var/log/redis-err.log
startsecs=5

; ═══════════════════════════════════════════════════
; 3. MinIO (S3 object storage)
; ═══════════════════════════════════════════════════
[program:minio]
command=/usr/local/bin/minio server /app/data/minio --address ":9000" --console-address ":9001"
environment=MINIO_ROOT_USER="%(ENV_MINIO_ROOT_USER)s",MINIO_ROOT_PASSWORD="%(ENV_MINIO_ROOT_PASSWORD)s"
autostart=true
autorestart=true
priority=30
stdout_logfile=/var/log/minio.log
stderr_logfile=/var/log/minio-err.log
startsecs=10

; ═══════════════════════════════════════════════════
; 4. Custom API (Express/TypeScript)
; ═══════════════════════════════════════════════════
[program:custom-api]
command=node --max-old-space-size=512 packages/api/dist/server.js
directory=/app
environment=NODE_ENV="production",PORT="3000",DB_HOST="localhost",DB_PORT="5432",REDIS_HOST="localhost",REDIS_PORT="6379"
autostart=true
autorestart=true
priority=40
stdout_logfile=/var/log/custom-api.log
stderr_logfile=/var/log/custom-api-err.log
startsecs=15

; ═══════════════════════════════════════════════════
; 5. Strapi CMS (Node.js)
; ═══════════════════════════════════════════════════
[program:strapi]
command=node packages/cms/dist/server.js
directory=/app/packages/cms
environment=NODE_ENV="production",HOST="0.0.0.0",PORT="1337",DATABASE_HOST="localhost",DATABASE_PORT="5432"
autostart=true
autorestart=true
priority=50
stdout_logfile=/var/log/strapi.log
stderr_logfile=/var/log/strapi-err.log
startsecs=20

; ═══════════════════════════════════════════════════
; 6. Artemis API (Node.js)
; ═══════════════════════════════════════════════════
[program:artemis-api]
command=node --import tsx packages/artemis/dist/app.js
directory=/app
environment=NODE_ENV="production",PORT="3100",DATABASE_URL="postgres://pixelstack:pixelstack@localhost:5432/pixelstack_db"
autostart=true
autorestart=true
priority=60
stdout_logfile=/var/log/artemis-api.log
stderr_logfile=/var/log/artemis-api-err.log
startsecs=15

; ═══════════════════════════════════════════════════
; 7. Web Frontend (Next.js standalone)
; ═══════════════════════════════════════════════════
[program:web-frontend]
command=node packages/web/server.js
directory=/app
environment=NODE_ENV="production",PORT="3001",HOSTNAME="0.0.0.0"
autostart=true
autorestart=true
priority=70
stdout_logfile=/var/log/web-frontend.log
stderr_logfile=/var/log/web-frontend-err.log
startsecs=15

; ═══════════════════════════════════════════════════
; 8. Nginx (reverse proxy — only exposed port)
; ═══════════════════════════════════════════════════
[program:nginx]
command=/usr/sbin/nginx -g "daemon off;"
autostart=true
autorestart=true
priority=100
stdout_logfile=/var/log/nginx.log
stderr_logfile=/var/log/nginx-err.log
startsecs=5

; ═══════════════════════════════════════════════════
; 9. MinIO Client setup (run once after MinIO starts)
; ═══════════════════════════════════════════════════
[program:minio-setup]
command=/app/scripts/setup-minio.sh
autostart=true
autorestart=false
priority=35
startsecs=15
exitcodes=0
```

---

## 6. Nginx Configuration (Single Entry Point)

```nginx
# /app/config/nginx.conf
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    sendfile on;
    keepalive_timeout 65;
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml;

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=30r/s;
    limit_req_zone $binary_remote_addr zone=cms:10m rate=10r/s;

    upstream custom_api {
        server 127.0.0.1:3000;
    }

    upstream strapi_cms {
        server 127.0.0.1:1337;
    }

    upstream web_frontend {
        server 127.0.0.1:3001;
    }

    upstream admin_panel {
        server 127.0.0.1:4029;
    }

    upstream artemis_api {
        server 127.0.0.1:3100;
    }

    upstream minio_s3 {
        server 127.0.0.1:9000;
    }

    server {
        listen 80;
        server_name _;

        # ── Health check endpoint ──
        location /health {
            access_log off;
            return 200 '{"status":"ok","service":"pixelstack-lite"}';
            add_header Content-Type application/json;
        }

        # ── Custom API ──
        location /api/ {
            limit_req zone=api burst=20 nodelay;
            proxy_pass http://custom_api/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # ── Strapi CMS (admin + API) ──
        location /cms/ {
            limit_req zone=cms burst=10 nodelay;
            proxy_pass http://strapi_cms/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # ── Admin Panel ──
        location /admin/ {
            proxy_pass http://admin_panel/;
            proxy_set_header Host $host;
        }

        # ── Artemis API ──
        location /artemis/ {
            proxy_pass http://artemis_api/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }

        # ── MinIO S3 Media ──
        location /media/ {
            proxy_pass http://minio_s3/;
            proxy_set_header Host $host;
            proxy_cache_valid 200 30d;
        }

        # ── Web Frontend (default) ──
        location / {
            proxy_pass http://web_frontend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
        }
    }
}
```

---

## 7. Configuration Strategy (Single .env)

```bash
# ═══════════════════════════════════════════════════════
# PixelStack Lite — Unified Environment Configuration
# ═══════════════════════════════════════════════════════

# ── General ──
NODE_ENV=production
LOG_LEVEL=info

# ── PostgreSQL ──
POSTGRES_USER=pixelstack
POSTGRES_PASSWORD=change_me_in_production
POSTGRES_DB=pixelstack_db
STRAPI_DB_NAME=strapi_core_db

# ── Redis ──
REDIS_HOST=localhost
REDIS_PORT=6379

# ── MinIO (S3) ──
MINIO_ROOT_USER=minioadmin
MINIO_ROOT_PASSWORD=change_me_in_production
MINIO_BUCKET=strapi-uploads
MINIO_ENDPOINT=http://localhost:9000
MINIO_PUBLIC_URL=http://localhost/media

# ── Custom API ──
API_PORT=3000
JWT_ACCESS_SECRET=change_me_jwt_access_secret_32_chars
JWT_REFRESH_SECRET=change_me_jwt_refresh_secret_32_chars
JWT_EMAIL_VERIFICATION_SECRET=change_me_email_verify_32_chars
JWT_MAGIC_LINK_SECRET=change_me_magic_link_32_chars

# ── Strapi CMS ──
STRAPI_PORT=1337
STRAPI_API_TOKEN=
APP_KEYS=key1,key2,key3,key4
API_TOKEN_SALT=change_me_api_token_salt
ADMIN_JWT_SECRET=change_me_admin_jwt_secret
TRANSFER_TOKEN_SALT=change_me_transfer_token_salt
JWT_SECRET=change_me_strapi_jwt_secret

# ── Artemis API ──
ARTEMIS_PORT=3100

# ── Web Frontend ──
WEB_PORT=3001
NEXT_PUBLIC_API_URL=http://localhost/api
NEXT_PUBLIC_STRAPI_API_URL=http://localhost/cms
NEXT_PUBLIC_MEDIA_URL=http://localhost/media
REVALIDATE_SECRET=change_me_revalidate_secret

# ── Admin Panel ──
ADMIN_PORT=4029
VITE_API_URL=http://localhost/api/graphql/
VITE_ADMIN_API_URL=http://localhost/api

# ── Saleor (Optional — if you add Saleor later) ──
# SALEOR_API_URL=http://localhost:8000/graphql/
# SALEOR_ADMIN_AUTH_TOKEN=

# ── Email (optional) ──
EMAIL_HOST=localhost
EMAIL_PORT=1025
EMAIL_USER=
EMAIL_PASS=
EMAIL_FROM=noreply@localhost
```

---

## 8. Entrypoint Script

```bash
#!/bin/bash
set -e

echo "╔══════════════════════════════════════════╗"
echo "║     PixelStack Lite — Starting Up        ║"
echo "╚══════════════════════════════════════════╝"

# ── Load .env if present ──
if [ -f /app/.env ]; then
    set -a
    source /app/.env
    set +a
    echo "✅ Loaded .env"
fi

# ── Initialize PostgreSQL (first run) ──
PG_DATA="/var/lib/postgresql/data"
if [ ! -f "$PG_DATA/PG_VERSION" ]; then
    echo "📦 Initializing PostgreSQL..."
    chown -R postgres:postgres "$PG_DATA"
    su - postgres -c "/usr/lib/postgresql/16/bin/initdb -D $PG_DATA --encoding=UTF8 --locale=en_US.UTF-8"

    # Start PG temporarily for DB creation
    su - postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $PG_DATA start -w -t 30"

    # Create databases
    su - postgres -c "psql -c \"CREATE USER ${POSTGRES_USER:-pixelstack} WITH PASSWORD '${POSTGRES_PASSWORD:-pixelstack}' SUPERUSER;\""
    su - postgres -c "psql -c \"CREATE DATABASE ${POSTGRES_DB:-pixelstack_db} OWNER ${POSTGRES_USER:-pixelstack};\""
    su - postgres -c "psql -c \"CREATE DATABASE ${STRAPI_DB_NAME:-strapi_core_db} OWNER ${POSTGRES_USER:-pixelstack};\""

    # Run API migrations
    cd /app/packages/api
    su - postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $PG_DATA stop -w -t 30"
fi

# Ensure correct ownership
chown -R postgres:postgres "$PG_DATA"
chown -R postgres:postgres /var/run/postgresql

# ── Create MinIO data directory ──
mkdir -p /app/data/minio
chown -R root:root /app/data/minio

# ── Create log files ──
touch /var/log/supervisord.log /var/log/postgresql.log /var/log/redis.log \
      /var/log/minio.log /var/log/custom-api.log /var/log/strapi.log \
      /var/log/artemis-api.log /var/log/web-frontend.log /var/log/nginx.log

# ── Start all services via supervisord ──
echo "🚀 Starting all services..."
exec /usr/bin/supervisord -c /etc/supervisord.conf
```

---

## 9. docker-compose.yml (Simplified)

```yaml
name: pixelstack-lite

services:
  pixelstack:
    build:
      context: .
      dockerfile: Dockerfile
      args:
        - NEXT_PUBLIC_API_URL=http://localhost/api
        - NEXT_PUBLIC_STRAPI_API_URL=http://localhost/cms
        - NEXT_PUBLIC_MEDIA_URL=http://localhost/media
        - VITE_API_URL=http://localhost/api/graphql/
        - VITE_ADMIN_API_URL=http://localhost/api
    container_name: pixelstack-lite
    ports:
      - "80:80"
    volumes:
      - pixelstack-data:/var/lib/postgresql/data
      - pixelstack-uploads:/app/data
    environment:
      - NODE_ENV=production
    restart: unless-stopped
    deploy:
      resources:
        limits:
          memory: 4G
          cpus: "4"
        reservations:
          memory: 2G
          cpus: "2"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost/health"]
      interval: 30s
      timeout: 10s
      retries: 5
      start_period: 120s

volumes:
  pixelstack-data:
  pixelstack-uploads:
```

---

## 10. Port Allocation

| Service | Internal Port | Exposed to Host | Via Nginx Path |
|---------|--------------|-----------------|----------------|
| Nginx (reverse proxy) | 80 | **80** | `/` (default) |
| PostgreSQL | 5432 | No | N/A |
| Redis | 6379 | No | N/A |
| MinIO S3 | 9000 | No | `/media/` |
| MinIO Console | 9001 | No | N/A |
| Custom API | 3000 | No | `/api/` |
| Strapi CMS | 1337 | No | `/cms/` |
| Artemis API | 3100 | No | `/artemis/` |
| Web Frontend | 3001 | No | `/` (default) |
| Admin Panel | 4029 | No | `/admin/` |

---

## 11. Step-by-Step Implementation Plan

### Phase 1: Scaffolding (Day 1)
1. Create `pixelstack-lite/` directory at same level as `PixelStack-Enterprise`
2. Set up pnpm workspace (`pnpm-workspace.yaml`, root `package.json`)
3. Create all config directories (`config/`, `scripts/`)
4. Create `.env.example` with all required variables

### Phase 2: Copy & Adapt Services (Days 1-2)
5. **Custom API**: Copy `platform/apps/api/src/` → `packages/api/src/`. Adapt `server.ts` (remove cluster), `drizzle.ts` (localhost), `config/index.ts` (localhost URLs). Strip OTel deps from `package.json`
6. **Strapi CMS**: Copy `cms-enterprise/` → `packages/cms/`. Adapt `database.js` (localhost), `plugins.js` (localhost MinIO). Remove `@strapi/plugin-cloud` and `better-sqlite3`
7. **Web Frontend**: Copy `platform/apps/web/src/` → `packages/web/src/`. Adapt `next.config.ts` (localhost URLs, remove bundle analyzer). Set `.env.local` for localhost
8. **Admin Panel**: Copy `platform/apps/admin-vip/src/` → `packages/admin/src/`. Adapt Vite config for localhost
9. **Artemis API**: Copy only core files from `cms-middleware/apps/artemis-api/src/`. Remove editor, canvas, shaders, effects, WebSocket, dev routes. Create stripped `package.json`

### Phase 3: Infrastructure Config (Day 2)
10. Write `config/postgresql.conf` — Conservative single-node tuning (shared_buffers=256MB, max_connections=50)
11. Write `config/redis.conf` — Minimal config (maxmemory 256mb, maxmemory-policy allkeys-lru)
12. Write `config/nginx.conf` — Reverse proxy routing all services
13. Write `supervisord.conf` — Process management for all 8 services

### Phase 4: Docker Build (Day 3)
14. Write multi-stage `Dockerfile`
15. Write `entrypoint.sh` — PostgreSQL init, database creation, service startup
16. Write `scripts/setup-minio.sh` — Create S3 buckets after MinIO starts
17. Test Docker build: `docker build -t pixelstack-lite .`

### Phase 5: Integration & Testing (Days 3-4)
18. Test PostgreSQL initialization (database creation, migrations)
19. Test Custom API connects to local PG + Redis
20. Test Strapi CMS connects to local PG + MinIO
21. Test Web Frontend renders pages from local API + Strapi
22. Test Admin Panel connects to local API
23. Test Artemis API serves components
24. Test Nginx routes correctly to all backends

### Phase 6: Polish (Day 4)
25. Add health check endpoints to all services
26. Write `docker-compose.yml` for easy deployment
27. Test `docker run` with volume mount for data persistence
28. Document startup sequence and troubleshooting

### Key Adaptations Per Service

**Custom API:**
- `server.ts`: Remove `cluster.isPrimary` block, always run single worker
- `drizzle.ts`: `DB_HOST=localhost`, `DB_PORT=5432`, no replica pool
- `config/index.ts`: `STRAPI_API_URL=http://localhost:1337`, `SALEOR_API_URL=http://localhost:8000/graphql/` (or empty if Saleor not included)
- `package.json`: Remove `@opentelemetry/*` (5 pkgs), `prom-client`, `smsir-js`

**Strapi CMS:**
- `database.js`: `host: 'localhost'`
- `plugins.js`: `endpoint: 'http://localhost:9000'`
- `package.json`: Remove `@strapi/plugin-cloud`, `better-sqlite3`
- Build at Docker build time: `strapi build` produces `dist/` with admin panel included

**Web Frontend:**
- `next.config.ts`: All `*.pixelstack.cloud` → `localhost`, remove `@next/bundle-analyzer`
- `.env.local`: `NEXT_PUBLIC_API_URL=http://localhost/api`, etc.
- Uses `output: 'standalone'` for minimal production image

**Artemis API:**
- `app.ts`: Remove all editor/canvas/shader/effect/WebSocket imports and routes
- `package.json`: Remove 3D/editor/animation packages
- Keep only: health, codegen, delivery, publisher, status routes

**Admin Panel:**
- Vite build at Docker build time → static files served by nginx
- `.env`: `VITE_API_URL=http://localhost/api/graphql/`

---

## 12. Data Persistence

| Mount Point | Contents | Volume Name |
|-------------|----------|-------------|
| `/var/lib/postgresql/data` | PostgreSQL data files | `pixelstack-data` |
| `/app/data/minio` | MinIO object storage | `pixelstack-uploads` |
| `/app/data/artemis` | Artemis generated components | `pixelstack-uploads` (subdir) |

**Backup strategy:** `docker exec pixelstack-lite pg_dumpall -U pixelstack > backup.sql`

---

## 13. Key Trade-offs

| Decision | Trade-off | Mitigation |
|----------|-----------|------------|
| Single PG instance (no replicas) | No read scaling | Sufficient for single-container use case; `readDb` falls back to primary |
| No PgBouncer | Fewer concurrent connections | Set `max_connections=50` in PG; each service uses small pool (max 10) |
| No Redis Sentinel | No HA for cache | Redis is ephemeral; loss = cold cache, not data loss |
| No Saleor (initial) | No e-commerce engine | Can be added later as optional; Custom API already handles product enrichment from Strapi |
| Supervisord over pm2 | More config, but more reliable signal handling | Single config file, well-understood, production-grade |
| Nginx over Traefik | Simpler, smaller | Single reverse proxy, no dynamic routing needed |
| Embedded PG vs. external | Container restart = potential data loss if not persisted | Named Docker volumes handle this |
| All services on Alpine | Smaller image | May need `gcompat` for some npm native modules |

---

## 14. Future Enhancements (Not in v1)

1. **Add Saleor** as optional container (can be added to supervisord or separate compose)
2. **Add SSL** via Let's Encrypt (certbot in container)
3. **Add cron jobs** for backups (crond in supervisord)
4. **Add mailpit** for email testing (small binary, can embed)
5. **Admin Panel** could be served from Strapi admin instead of separate Vite build
6. **Resource monitoring** could add lightweight `node-exporter` for Prometheus scraping
