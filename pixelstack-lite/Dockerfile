# ============================================================
# PixelStack Lite — All-in-One Single Container DXP
# ============================================================

# ── STAGE 1a: Runtime Base (no build tools) ───────────────
FROM node:22-slim AS base-runtime

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends \
    curl ca-certificates gnupg lsb-release \
    redis-server supervisor bash libvips42 \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://github.com/traefik/traefik/releases/download/v3.4.1/traefik_v3.4.1_linux_amd64.tar.gz \
    | tar xz -C /usr/local/bin traefik

RUN curl -fsSL https://dl.min.io/server/minio/release/linux-amd64/minio \
    -o /usr/local/bin/minio && chmod +x /usr/local/bin/minio

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /app

# ── STAGE 1b: Build Base (adds compilers for native modules) ─
FROM base-runtime AS base

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ git \
    && rm -rf /var/lib/apt/lists/*

# ── STAGE 2: Dependencies (cached) ────────────────────────
FROM base AS deps

ARG NPM_REGISTRY=http://172.17.0.1:4873/repository/npm-proxy/

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/cms/package.json packages/cms/
COPY packages/admin/package.json packages/admin/
# ── Artemis packages (disabled — runs on separate server) ──
# COPY packages/artemis-api/package.json packages/artemis-api/
# COPY packages/artemis-frontend/package.json packages/artemis-frontend/
# COPY packages/artemis-canvas/package.json packages/artemis-canvas/
# COPY packages/artemis-codegen/package.json packages/artemis-codegen/
# COPY packages/artemis-core/package.json packages/artemis-core/
# COPY packages/artemis-editor/package.json packages/artemis-editor/
# COPY packages/artemis-effects/package.json packages/artemis-effects/
# COPY packages/artemis-sdk/package.json packages/artemis-sdk/
# COPY packages/artemis-shaders/package.json packages/artemis-shaders/

RUN printf 'registry=%s\nshamefully-hoist=true\nnode-linker=hoisted\nfetch-retries=5\nfetch-retry-mintimeout=60000\nfetch-retry-maxtimeout=120000\n' \
    "${NPM_REGISTRY}" > .npmrc

RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
    && pnpm install --no-frozen-lockfile

# ── STAGE 2b: Production-only node_modules ────────────────
FROM deps AS deps-prod

RUN rm -rf \
        node_modules/.cache \
        node_modules/@swc/core \
        node_modules/vite \
        node_modules/drizzle-kit \
        node_modules/@types \
        node_modules/tsc-alias \
        node_modules/rimraf \
        node_modules/@parcel/watcher \
        node_modules/tailwindcss \
        node_modules/autoprefixer \
        node_modules/@next/bundle-analyzer \
        packages/api/node_modules \
        packages/web/node_modules \
        packages/admin/node_modules \
        # packages/artemis-frontend/node_modules \
    && echo "Pruned node_modules:" && du -sh /app/node_modules

# ── STAGE 3: Build API ────────────────────────────────────
FROM deps AS build-api

COPY packages/api/ packages/api/
RUN cd packages/api && pnpm build

# ── STAGE 4: Build CMS ───────────────────────────────────
FROM deps AS build-cms

COPY packages/cms/ packages/cms/
ENV NODE_ENV=production
ENV STRAPI_ADMIN_BACKEND_URL=/
RUN cd packages/cms && pnpm build

# ── STAGE 5: Build Web Frontend ───────────────────────────
FROM deps AS build-web

ARG NEXT_PUBLIC_API_URL=http://localhost/api
ARG NEXT_PUBLIC_STRAPI_API_URL=http://localhost/cms
ARG NEXT_PUBLIC_MEDIA_URL=http://localhost/media

COPY packages/web/ packages/web/
RUN cd packages/web && pnpm build

# ── STAGE 6: Build Admin Panel ────────────────────────────
FROM deps AS build-admin

ARG VITE_API_URL=http://localhost/api/graphql/
ARG VITE_ADMIN_API_URL=http://localhost/api

COPY packages/admin/ packages/admin/
RUN cd packages/admin && pnpm build

# ── STAGE 7: Build Artemis Frontend (disabled — runs on separate server) ──
# FROM deps AS build-artemis-frontend
#
# ENV VITE_API_URL=https://artemis-api.pixelstack.cloud
# ENV VITE_CUSTOM_API_URL=https://api.pixelstack.cloud
# ENV VITE_ADMIN_URL=https://admin.pixelstack.cloud
#
# COPY packages/artemis-frontend/ packages/artemis-frontend/
# RUN cd packages/artemis-frontend && pnpm build

# ── STAGE 8: Production ──────────────────────────────────
FROM base-runtime AS production

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc \
       | gpg --dearmor -o /usr/share/keyrings/pgdg.gpg \
    && echo "deb [signed-by=/usr/share/keyrings/pgdg.gpg] \
       http://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" \
       > /etc/apt/sources.list.d/pgdg.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends postgresql-16 postgresql-client-16 cron \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /var/lib/postgresql/data /var/run/postgresql /var/log/postgresql \
    && chown -R postgres:postgres /var/lib/postgresql /var/run/postgresql /var/log/postgresql \
    && mkdir -p /app/data/minio /var/log /app/packages/cms/public/uploads \
    && mkdir -p /app/data/backups /app/data/wal_archive /var/lib/pixelstack-backups \
    && chmod 700 /app/data/backups /var/lib/pixelstack-backups \
    && npm install -g serve

# ── Production node_modules (no devDeps) ──────────────────
COPY --from=deps-prod /app/node_modules /app/node_modules
COPY --from=deps-prod /app/packages/cms/package.json /app/packages/cms/package.json

# ── Custom API (built only) ───────────────────────────────
COPY --from=build-api /app/packages/api/dist /app/packages/api/dist
COPY --from=build-api /app/packages/api/package.json /app/packages/api/package.json
COPY packages/api/src/db/schema.ts /app/packages/api/src/db/schema.ts
COPY packages/api/drizzle.config.ts /app/packages/api/drizzle.config.ts

# ── Strapi CMS (built + runtime source) ──────────────────
COPY --from=build-cms /app/packages/cms/.strapi /app/packages/cms/.strapi
COPY --from=build-cms /app/packages/cms/build /app/packages/cms/build
COPY --from=build-cms /app/packages/cms/config /app/packages/cms/config
COPY --from=build-cms /app/packages/cms/src/api /app/packages/cms/src/api
COPY --from=build-cms /app/packages/cms/src/components /app/packages/cms/src/components
COPY --from=build-cms /app/packages/cms/src/index.js /app/packages/cms/src/index.js
COPY --from=build-cms /app/packages/cms/favicon.png /app/packages/cms/favicon.png

# ── Patch Strapi admin panel JS for sort-undefined crash (Strapi 5.49.0 bug) ──
COPY scripts/patch-strapi-admin.sh /tmp/patch-strapi-admin.sh
RUN chmod +x /tmp/patch-strapi-admin.sh && /tmp/patch-strapi-admin.sh && rm /tmp/patch-strapi-admin.sh

RUN mkdir -p /app/node_modules/.bin \
    && ln -sf /app/node_modules/@strapi/strapi/bin/strapi.js /app/node_modules/.bin/strapi

# ── Web Frontend (standalone — for monorepo paths) ───────
COPY --from=build-web /app/packages/web/.next/standalone/packages/web/ /app/packages/web/
COPY --from=build-web /app/packages/web/.next/static /app/packages/web/.next/static
COPY --from=build-web /app/packages/web/public /app/packages/web/public

# ── Admin Panel (built only) ──────────────────────────────
COPY --from=build-admin /app/packages/admin/build /app/packages/admin/dist
COPY --from=build-admin /app/packages/admin/package.json /app/packages/admin/package.json

# ── Artemis Frontend (disabled — runs on separate server) ──
# COPY --from=build-artemis-frontend /app/packages/artemis-frontend/dist /app/packages/artemis-frontend/dist
# COPY --from=build-artemis-frontend /app/packages/artemis-frontend/package.json /app/packages/artemis-frontend/package.json

# ── Artemis API (disabled — runs on separate server) ──────
# COPY packages/artemis-api/src/ /app/packages/artemis-api/src/
# COPY packages/artemis-api/package.json /app/packages/artemis-api/package.json
# COPY packages/artemis-api/tsconfig.json /app/packages/artemis-api/tsconfig.json

# ── Artemis workspace packages (disabled — runs on separate server) ──
# COPY packages/artemis-canvas/src/ /app/packages/artemis-canvas/src/
# COPY packages/artemis-canvas/package.json /app/packages/artemis-canvas/package.json
# COPY packages/artemis-codegen/src/ /app/packages/artemis-codegen/src/
# COPY packages/artemis-codegen/package.json /app/packages/artemis-codegen/package.json
# COPY packages/artemis-core/src/ /app/packages/artemis-core/src/
# COPY packages/artemis-core/package.json /app/packages/artemis-core/package.json
# COPY packages/artemis-editor/src/ /app/packages/artemis-editor/src/
# COPY packages/artemis-editor/package.json /app/packages/artemis-editor/package.json
# COPY packages/artemis-effects/src/ /app/packages/artemis-effects/src/
# COPY packages/artemis-effects/package.json /app/packages/artemis-effects/package.json
# COPY packages/artemis-sdk/src/ /app/packages/artemis-sdk/src/
# COPY packages/artemis-sdk/package.json /app/packages/artemis-sdk/package.json
# COPY packages/artemis-shaders/src/ /app/packages/artemis-shaders/src/
# COPY packages/artemis-shaders/package.json /app/packages/artemis-shaders/package.json

# ── Config & scripts ──────────────────────────────────────
COPY config/ /app/config/
COPY scripts/ /app/scripts/
COPY supervisord.conf /etc/supervisord.conf
RUN mkdir -p /etc/traefik/certs && \
    cp /app/config/traefik/traefik.yml /etc/traefik/traefik.yml && \
    cp /app/config/traefik/dynamic.yml /etc/traefik/dynamic.yml && \
    cp /app/config/traefik/certs/pixelstack.crt /etc/traefik/certs/pixelstack.crt && \
    cp /app/config/traefik/certs/pixelstack.key /etc/traefik/certs/pixelstack.key && \
    chmod 600 /etc/traefik/certs/pixelstack.key
RUN chmod +x /app/scripts/*.sh

COPY .env.example /app/.env.example

WORKDIR /app

HEALTHCHECK --interval=30s --timeout=10s --start-period=120s --retries=5 \
    CMD curl -f http://localhost/health || exit 1

EXPOSE 80 443

VOLUME ["/var/lib/postgresql/data", "/app/data"]

ENTRYPOINT ["/app/scripts/entrypoint.sh"]
