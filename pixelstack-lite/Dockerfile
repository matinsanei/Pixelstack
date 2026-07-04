# ============================================================
# PixelStack Lite — All-in-One Single Container DXP
# ============================================================

# ── STAGE 1: Base ──────────────────────────────────────────
FROM node:22-slim AS base

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ git curl ca-certificates gnupg lsb-release \
    redis-server nginx supervisor bash libvips42 \
    && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://dl.min.io/server/minio/release/linux-amd64/minio -o /usr/local/bin/minio \
    && chmod +x /usr/local/bin/minio

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /app

# ── STAGE 2: Dependencies (cached) ────────────────────────
FROM base AS deps

ARG NPM_REGISTRY=http://172.17.0.1:4873/repository/npm-proxy/

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/cms/package.json packages/cms/
COPY packages/artemis-api/package.json packages/artemis-api/
COPY packages/artemis-frontend/package.json packages/artemis-frontend/
COPY packages/admin/package.json packages/admin/

RUN printf 'registry=%s\nshamefully-hoist=true\nnode-linker=hoisted\nfetch-retries=5\nfetch-retry-mintimeout=60000\nfetch-retry-maxtimeout=120000\n' \
    "${NPM_REGISTRY}" > .npmrc

RUN pnpm install --frozen-lockfile 2>/dev/null || pnpm install --no-frozen-lockfile

# ── STAGE 2b: Production-only node_modules ────────────────
FROM deps AS deps-prod

RUN pnpm prune --prod \
    && rm -rf \
        node_modules/.cache \
        node_modules/@swc/core \
        node_modules/typescript \
        node_modules/vite \
        node_modules/esbuild \
        node_modules/drizzle-kit \
        node_modules/tsx \
        node_modules/@types \
        node_modules/tsc-alias \
        node_modules/rimraf \
        node_modules/@parcel/watcher \
        node_modules/tailwindcss \
        node_modules/autoprefixer \
        node_modules/postcss \
        node_modules/@next/bundle-analyzer \
        packages/api/node_modules \
        packages/web/node_modules \
        packages/admin/node_modules \
        packages/artemis-frontend/node_modules \
        packages/artemis-api/node_modules \
    && echo "Pruned node_modules:" && du -sh /app/node_modules

# ── STAGE 3: Build API ────────────────────────────────────
FROM deps AS build-api

COPY packages/api/ packages/api/
RUN cd packages/api && pnpm build

# ── STAGE 4: Build CMS ───────────────────────────────────
FROM deps AS build-cms

COPY packages/cms/ packages/cms/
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

# ── STAGE 7: Build Artemis Frontend ───────────────────────
FROM deps AS build-artemis-frontend

COPY packages/artemis-frontend/ packages/artemis-frontend/
RUN cd packages/artemis-frontend && pnpm build

# ── STAGE 8: Production ──────────────────────────────────
FROM base AS production

RUN apt-get update && apt-get install -y --no-install-recommends \
    gnupg lsb-release \
    && curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc \
       | gpg --dearmor -o /usr/share/keyrings/pgdg.gpg \
    && echo "deb [signed-by=/usr/share/keyrings/pgdg.gpg] \
       http://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" \
       > /etc/apt/sources.list.d/pgdg.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends postgresql-16 postgresql-client-16 \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /var/lib/postgresql/data /var/run/postgresql /var/log/postgresql \
    && chown -R postgres:postgres /var/lib/postgresql /var/run/postgresql /var/log/postgresql \
    && mkdir -p /app/data/minio /var/log \
    && npm install -g serve

# ── Production node_modules (no devDeps) ──────────────────
COPY --from=deps-prod /app/node_modules /app/node_modules
COPY --from=deps-prod /app/packages/cms/package.json /app/packages/cms/package.json

# ── Custom API (built only) ───────────────────────────────
COPY --from=build-api /app/packages/api/dist /app/packages/api/dist
COPY --from=build-api /app/packages/api/package.json /app/packages/api/package.json
COPY packages/api/src/db/schema.ts /app/packages/api/src/db/schema.ts

# ── Strapi CMS (built + runtime source) ──────────────────
COPY --from=build-cms /app/packages/cms/.strapi /app/packages/cms/.strapi
COPY --from=build-cms /app/packages/cms/config /app/packages/cms/config
COPY --from=build-cms /app/packages/cms/src/api /app/packages/cms/src/api
COPY --from=build-cms /app/packages/cms/src/components /app/packages/cms/src/components

# ── Web Frontend (source + standalone — rebuildable) ──────
COPY --from=build-web /app/packages/web/.next/standalone /app/packages/web
COPY --from=build-web /app/packages/web/.next/static /app/packages/web/.next/static
COPY --from=build-web /app/packages/web/public /app/packages/web/public
COPY --from=build-web /app/packages/web/.next/BUILD_ID /app/packages/web/.next/BUILD_ID
# Source files for potential rebuild
COPY --from=build-web /app/packages/web/src /app/packages/web/src
COPY --from=build-web /app/packages/web/next.config.ts /app/packages/web/next.config.ts
COPY --from=build-web /app/packages/web/tsconfig.json /app/packages/web/tsconfig.json
COPY --from=build-web /app/packages/web/tailwind.config.js /app/packages/web/tailwind.config.js
COPY --from=build-web /app/packages/web/postcss.config.js /app/packages/web/postcss.config.js
COPY --from=build-web /app/packages/web/package.json /app/packages/web/package.json

# ── Admin Panel (built only) ──────────────────────────────
COPY --from=build-admin /app/packages/admin/build /app/packages/admin/dist
COPY --from=build-admin /app/packages/admin/package.json /app/packages/admin/package.json

# ── Artemis Frontend (built only) ─────────────────────────
COPY --from=build-artemis-frontend /app/packages/artemis-frontend/dist /app/packages/artemis-frontend/dist
COPY --from=build-artemis-frontend /app/packages/artemis-frontend/package.json /app/packages/artemis-frontend/package.json

# ── Artemis API (runtime TS via tsx — needs source) ───────
COPY packages/artemis-api/src/ /app/packages/artemis-api/src/
COPY packages/artemis-api/package.json /app/packages/artemis-api/package.json
COPY packages/artemis-api/tsconfig.json /app/packages/artemis-api/tsconfig.json

# ── Config & scripts ──────────────────────────────────────
COPY config/ /app/config/
COPY scripts/ /app/scripts/
COPY supervisord.conf /etc/supervisord.conf
RUN chmod +x /app/scripts/*.sh

COPY .env.example /app/.env.example

WORKDIR /app

HEALTHCHECK --interval=30s --timeout=10s --start-period=120s --retries=5 \
    CMD curl -f http://localhost/health || exit 1

EXPOSE 80

VOLUME ["/var/lib/postgresql/data", "/app/data"]

ENTRYPOINT ["/app/scripts/entrypoint.sh"]
