# ===================================================================
# Dockerfile for Backend API (apps/api)
# ===================================================================

# ===== STAGE 1: Builder =====
FROM node:20-alpine AS builder
ARG APK_MIRROR=https://dl-cdn.alpinelinux.org

# 🔥 حذف کامل ArvanCloud و تنظیم مستقیم Nexus registry
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

RUN sed -i "s|https://dl-cdn.alpinelinux.org|${APK_MIRROR}|g" /etc/apk/repositories && apk add --no-cache python3 make g++ libc6-compat curl

WORKDIR /app

# ⚡ Enable corepack and prepare pnpm
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

COPY platform/package.json ./package.json
COPY platform/pnpm-lock.yaml ./pnpm-lock.yaml
COPY platform/pnpm-workspace.yaml ./pnpm-workspace.yaml

COPY platform/apps/api/package.json ./apps/api/package.json

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
 && echo "registry=$NPM_CONFIG_REGISTRY" >> .npmrc \
 && pnpm config set fetch-retries 5 \
 && pnpm config set fetch-retry-mintimeout 20000 \
 && pnpm config set fetch-retry-maxtimeout 120000 \
 && pnpm config set network-timeout 120000 \
 && pnpm install --filter api... --no-frozen-lockfile --shamefully-hoist

COPY platform/apps/api ./apps/api
COPY platform/apps/api/drizzle.config.ts ./apps/api/drizzle.config.ts

RUN pnpm --filter api build 2>/dev/null || echo "No build script found, continuing..."

# ===== STAGE 2: Runner =====
FROM node:20-alpine AS runner
ARG APK_MIRROR=https://dl-cdn.alpinelinux.org

# 🔥 حذف کامل ArvanCloud (استفاده از آینه پیش‌فرض alpine)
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

# 🔥 تنظیم مجدد Nexus registry برای مرحله runner (در صورت نیاز)
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/src ./src
COPY --from=builder /app/apps/api/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/apps/api/drizzle ./drizzle
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/package.json ./package.json
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY cms-enterprise/src/components ./strapi-components

RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
# Backup dir — owned by nodejs so the named volume inherits correct permissions (uid 1001 / gid 1001)
RUN mkdir -p /opt/pixelstack/backups && chown -R 1001:1001 /opt/pixelstack/backups
RUN chown -R 1001:1001 /app
# Entrypoint runs as root to self-heal bind-mount ownership, then drops to nodejs
COPY platform/apps/api/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]