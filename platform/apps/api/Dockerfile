# ===================================================================
# Dockerfile for PixelStack Custom API (standalone repo)
# Build context: repository root. Image: pixelstack-platform/custom-api
# ===================================================================

# ===== STAGE 1: Builder =====
FROM node:20-alpine AS builder
ARG APK_MIRROR=https://dl-cdn.alpinelinux.org

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

RUN sed -i "s|https://dl-cdn.alpinelinux.org|${APK_MIRROR}|g" /etc/apk/repositories && apk add --no-cache python3 make g++ libc6-compat curl

WORKDIR /app

# ⚡ Enable corepack and prepare pnpm
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

# Standalone repo: package.json at root (lockfile is generated on first
# install and committed afterwards; until then resolve fresh).
COPY package.json ./package.json

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
 && echo "registry=$NPM_CONFIG_REGISTRY" >> .npmrc \
 && pnpm config set fetch-retries 5 \
 && pnpm config set fetch-retry-mintimeout 20000 \
 && pnpm config set fetch-retry-maxtimeout 120000 \
 && pnpm config set network-timeout 120000 \
 && pnpm install --no-frozen-lockfile --shamefully-hoist

COPY . .

RUN pnpm build

# ===== STAGE 2: Runner =====
FROM node:20-alpine AS runner
ARG APK_MIRROR=https://dl-cdn.alpinelinux.org

# postgresql-client → pg_dump/pg_restore/psql (backup/restore over TCP, no docker socket needed)
# mc → MinIO Client (bucket mirror backup/restore over TCP)
# su-exec → drop from root entrypoint to nodejs (uid 1001) after self-healing permissions
RUN sed -i "s|https://dl-cdn.alpinelinux.org|${APK_MIRROR}|g" /etc/apk/repositories && apk add --no-cache curl docker-cli bash postgresql-client su-exec \
 && TAG=$(curl -sI https://github.com/minio/mc/releases/latest | awk -v IGNORECASE=1 '/^location:/ {print $2}' | grep -o 'RELEASE\.[^[:space:]]*' | tr -d '\r') \
 && MC_URL="https://github.com/minio/mc/releases/download/${TAG}/mc.linux-amd64.${TAG}" \
 && echo "Downloading MinIO client from: $MC_URL" \
 && curl -sfL "$MC_URL" -o /usr/local/bin/mc \
 && chmod +x /usr/local/bin/mc

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# ⚡ Enable corepack so pnpm is available at runtime
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
# gRPC contract for the BFF → social-rust client (loaded at runtime by
# @grpc/proto-loader; must ship in the final image).
COPY social-rust/crates/proto/proto/social.proto ./social-rust/crates/proto/proto/social.proto

# Strapi component schemas retired with cms-enterprise (see pixelstack-cms).
# The schema resolver falls back to an empty populate config when the dir
# is empty; keep the mount point stable for STRAPI_SCHEMAS_DIR.
RUN mkdir -p ./strapi-components
ENV STRAPI_SCHEMAS_DIR=/app/strapi-components

RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
# Backup dir — owned by nodejs so the named volume inherits correct permissions (uid 1001 / gid 1001)
RUN mkdir -p /opt/pixelstack/backups && chown -R 1001:1001 /opt/pixelstack/backups
RUN chown -R 1001:1001 /app
# Entrypoint runs as root to self-heal bind-mount ownership, then drops to nodejs
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
