# ===================================================================
# Dockerfile for Backend API (apps/api)
# ===================================================================

# ===== STAGE 1: Builder =====
FROM node:18-alpine AS builder

# 🔥 حذف کامل ArvanCloud و تنظیم مستقیم Nexus registry
ENV NPM_CONFIG_REGISTRY=http://172.17.0.1:4873/repository/npm-proxy/

RUN apk add --no-cache python3 make g++ libc6-compat curl

WORKDIR /app

# ⚡ Enable corepack and prepare pnpm
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

COPY platform/package.json ./package.json
COPY platform/pnpm-lock.yaml ./pnpm-lock.yaml
COPY platform/pnpm-workspace.yaml ./pnpm-workspace.yaml

COPY platform/packages ./packages
COPY platform/apps/api/package.json ./apps/api/package.json

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
 && pnpm config set fetch-retries 5 \
 && pnpm config set fetch-retry-mintimeout 20000 \
 && pnpm config set fetch-retry-maxtimeout 120000 \
 && pnpm config set network-timeout 120000 \
 && pnpm install --filter api... --no-frozen-lockfile --shamefully-hoist

COPY platform/apps/api ./apps/api
COPY platform/apps/api/drizzle.config.ts ./apps/api/drizzle.config.ts

RUN pnpm --filter api build 2>/dev/null || echo "No build script found, continuing..."

# ===== STAGE 2: Runner =====
FROM node:18-alpine AS runner

# 🔥 حذف کامل ArvanCloud (استفاده از آینه پیش‌فرض alpine)
RUN apk add --no-cache curl docker-cli

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# 🔥 تنظیم مجدد Nexus registry برای مرحله runner (در صورت نیاز)
ENV NPM_CONFIG_REGISTRY=http://172.17.0.1:4873/repository/npm-proxy/

COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/src ./src
COPY --from=builder /app/apps/api/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api/package.json ./package.json
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY cms-enterprise/src/components ./strapi-components

RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
RUN chown -R nodejs:nodejs /app
USER nodejs

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

CMD ["node", "dist/server.js"]