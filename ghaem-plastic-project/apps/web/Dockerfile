# ===================================================================
# Dockerfile for Next.js Frontend (apps/web) - Monorepo Optimized
# ===================================================================

# ===== STAGE 1: Dependencies =====
FROM node:18-alpine AS deps
WORKDIR /app

# Enable corepack which includes pnpm
RUN corepack enable

# ⚡ فقط package files برای استفاده از Docker cache
COPY ./ghaem-plastic-project/package.json ./ghaem-plastic-project/
COPY ./ghaem-plastic-project/pnpm-lock.yaml ./ghaem-plastic-project/
COPY ./ghaem-plastic-project/pnpm-workspace.yaml ./ghaem-plastic-project/

# کپی فقط package.json های packages و apps
COPY ./ghaem-plastic-project/packages/*/package.json ./ghaem-plastic-project/packages/
COPY ./ghaem-plastic-project/apps/*/package.json ./ghaem-plastic-project/apps/

# کپی باقی فایل‌ها (برای local packages)
COPY ./ghaem-plastic-project/packages ./ghaem-plastic-project/packages
COPY ./ghaem-plastic-project/apps ./ghaem-plastic-project/apps

# ⚡ نصب با BuildKit cache mount - خیلی سریعتر از install معمولی!
# Note: Using --no-frozen-lockfile until pnpm-lock.yaml is fixed
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    cd ghaem-plastic-project && pnpm install --filter web... --no-frozen-lockfile

# ===== STAGE 2: Builder =====
FROM node:18-alpine AS builder
WORKDIR /app
RUN corepack enable

# 👈 دریافت آرگومان‌ها از docker-compose.yml
ARG NEXT_PUBLIC_API_URL
ARG API_BASE_URL

# Set environment variables for build
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV API_BASE_URL=$API_BASE_URL

# 👈 کپی کردن همه چیز از استیج قبلی (شامل node_modules)
COPY --from=deps /app .

# 🔥 کپی کردن .env.local برای build-time
COPY ./ghaem-plastic-project/apps/web/.env.local ./ghaem-plastic-project/apps/web/.env.local

# Build the Next.js app
RUN cd ghaem-plastic-project && pnpm --filter web build

# ===== STAGE 3: Runner =====
FROM node:18-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV UV_THREADPOOL_SIZE=32

# نصب PM2 برای cluster mode
RUN npm install -g pm2

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

# ⚡ کپی کردن خروجی Standalone (شامل node_modules و server.js)
COPY --from=builder --chown=nextjs:nodejs /app/ghaem-plastic-project/apps/web/.next/standalone ./

# ⚡ کپی کردن static و public
COPY --from=builder --chown=nextjs:nodejs /app/ghaem-plastic-project/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/ghaem-plastic-project/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

# ⚡ اجرای با PM2 در حالت cluster (استفاده از تمام CPUها)
CMD ["pm2-runtime", "start", "apps/web/server.js", "-i", "max", "--name", "nextjs"]