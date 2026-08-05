# ===================================================================
# Dockerfile for Next.js Frontend (apps/web) - Monorepo Optimized
# ===================================================================

# ===== STAGE 1: Dependencies =====
FROM node:20-alpine AS deps
WORKDIR /app

# Enable Corepack (includes pnpm)
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

# 🔥 FORCE Nexus registry for ALL package managers
# این متغیر محیطی روی npm, pnpm, yarn تأثیر می‌گذارد
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

# ⚡ Copy only package files to leverage Docker layer caching
COPY ./platform/package.json ./platform/
COPY ./platform/pnpm-lock.yaml ./platform/
COPY ./platform/pnpm-workspace.yaml ./platform/

# Copy package.json files for apps
COPY ./platform/apps/*/package.json ./platform/apps/

# Copy app source code
COPY ./platform/apps ./platform/apps

# ⚡ Install dependencies using BuildKit cache mount
# 🔁 pnpm به زور از NPM_CONFIG_REGISTRY استفاده می‌کند
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
 && echo "registry=$NPM_CONFIG_REGISTRY" >> platform/.npmrc \
 && cd platform && pnpm install --filter web... --no-frozen-lockfile

# ===== STAGE 2: Builder =====
FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

# 🔥 تنظیم مجدد Nexus برای مرحله بیلد (در صورت نیاز به نصب بسته اضافی)
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_MEDIA_URL
ARG NEXT_PUBLIC_STRAPI_API_URL
ARG NEXT_PUBLIC_DOMAIN_NAME

# NOTE:
# API_BASE_URL is intentionally NOT set here as an ENV variable.
# Defining it during the build stage causes generateStaticParams/sitemap
# to attempt connecting to "custom-api", which does not exist at build time.
# It is only required at runtime (see docker-compose environment section).

# Set environment variables required during build
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_MEDIA_URL=$NEXT_PUBLIC_MEDIA_URL
ENV NEXT_PUBLIC_STRAPI_API_URL=$NEXT_PUBLIC_STRAPI_API_URL
ENV NEXT_PUBLIC_DOMAIN_NAME=$NEXT_PUBLIC_DOMAIN_NAME

# 👈 Copy everything from the previous stage (including node_modules)
COPY --from=deps /app .

# 🔥 Copy the public directory to support Next.js standalone mode
COPY ./platform/apps/web/public ./platform/apps/web/public

# Build the Next.js application
RUN echo "registry=$NPM_CONFIG_REGISTRY" >> platform/.npmrc \
 && cd platform && pnpm --filter web build

# ===== STAGE 3: Runner =====
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV UV_THREADPOOL_SIZE=32

# Install PM2 for cluster mode
RUN npm install -g pm2

# Create a non-root user for running the application
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

# ⚡ Copy standalone output (includes server.js and required node_modules)
COPY --from=builder --chown=nextjs:nodejs /app/platform/apps/web/.next/standalone ./

# ⚡ Copy static assets and public files
COPY --from=builder --chown=nextjs:nodejs /app/platform/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/platform/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000

CMD ["sh", "-c", "pm2-runtime start apps/web/server.js -i ${PM2_INSTANCES:-1} --name nextjs"]