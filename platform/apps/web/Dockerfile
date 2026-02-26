# ===================================================================
# Dockerfile for Next.js Frontend (apps/web) - Monorepo Optimized
# ===================================================================

# ===== STAGE 1: Dependencies =====
FROM node:20-alpine AS deps
WORKDIR /app

# Enable corepack which includes pnpm
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

# ⚡ فقط package files برای استفاده از Docker cache
COPY ./platform/package.json ./platform/
COPY ./platform/pnpm-lock.yaml ./platform/
COPY ./platform/pnpm-workspace.yaml ./platform/

# کپی فقط package.json های packages و apps
COPY ./platform/packages/*/package.json ./platform/packages/
COPY ./platform/apps/*/package.json ./platform/apps/

# کپی باقی فایل‌ها (برای local packages)
COPY ./platform/packages ./platform/packages
COPY ./platform/apps ./platform/apps

# ⚡ نصب با BuildKit cache mount - خیلی سریعتر از install معمولی!
# Note: Using --no-frozen-lockfile until pnpm-lock.yaml is fixed
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    cd platform && pnpm install --filter web... --frozen-lockfile

# ===== STAGE 2: Builder =====
FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

# 👈 دریافت آرگومان‌ها از docker-compose.yml
ARG NEXT_PUBLIC_API_URL
# NOTE: API_BASE_URL is intentionally NOT set here as ENV.
# Setting it in the builder stage causes generateStaticParams/sitemap to try
# connecting to custom-api (which doesn't exist during build time).
# It's only needed at runtime - see docker-compose environment section.

# Set environment variables for build
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# 👈 کپی کردن همه چیز از استیج قبلی (شامل node_modules)
COPY --from=deps /app .

# 🔥 کپی کردن public directory برای standalone mode
COPY ./platform/apps/web/public ./platform/apps/web/public

# Build the Next.js app
RUN cd platform && pnpm --filter web build

# ===== STAGE 3: Runner =====
FROM node:20-alpine AS runner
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
COPY --from=builder --chown=nextjs:nodejs /app/platform/apps/web/.next/standalone ./

# ⚡ کپی کردن static و public
COPY --from=builder --chown=nextjs:nodejs /app/platform/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/platform/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

# ⚡ اجرای با PM2 در حالت cluster (استفاده از تمام CPUها)
CMD ["pm2-runtime", "start", "apps/web/server.js", "-i", "max", "--name", "nextjs"]