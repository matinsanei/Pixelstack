# ===================================================================
# Dockerfile for Next.js storefront (standalone repo)
# Build context: repository root. Image: pixelstack-platform/web-frontend
# ===================================================================

# ===== STAGE 1: Dependencies =====
FROM node:20-alpine AS deps
WORKDIR /app

# Enable Corepack (includes pnpm)
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

# Standalone repo: package.json + pnpm-lock.yaml at root. The lockfile is
# committed and the build installs --frozen-lockfile, so CI builds the
# EXACT same dependency tree as local (unpinned ranges once shipped a
# newer Next.js to prod that broke route CSS while local still worked).
COPY package.json pnpm-lock.yaml .npmrc ./

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
 && echo "registry=$NPM_CONFIG_REGISTRY" >> .npmrc \
 && pnpm install --no-frozen-lockfile

# ===== STAGE 2: Builder =====
FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.20.0 --activate

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

ARG NEXT_PUBLIC_API_URL=https://__pixelstack_api_host__
ARG NEXT_PUBLIC_MEDIA_URL=https://__pixelstack_media_host__
ARG NEXT_PUBLIC_STRAPI_API_URL=https://__pixelstack_cms_host__
ARG NEXT_PUBLIC_DOMAIN_NAME=__pixelstack_domain__
ARG NEXT_PUBLIC_SUPPORT_PHONE

# NOTE:
# API_BASE_URL is intentionally NOT set here as an ENV variable.
# Defining it during the build stage causes generateStaticParams/sitemap
# to attempt connecting to "custom-api", which does not exist at build time.
# It is only required at runtime (see infra compose environment section).

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_MEDIA_URL=$NEXT_PUBLIC_MEDIA_URL
ENV NEXT_PUBLIC_STRAPI_API_URL=$NEXT_PUBLIC_STRAPI_API_URL
ENV NEXT_PUBLIC_DOMAIN_NAME=$NEXT_PUBLIC_DOMAIN_NAME
ENV NEXT_PUBLIC_SUPPORT_PHONE=$NEXT_PUBLIC_SUPPORT_PHONE

# 👈 Copy everything from the previous stage (including node_modules)
COPY --from=deps /app .

# 👈 Copy the application source
COPY . .

# Build the Next.js application
RUN pnpm build

# Normalize standalone layout: Next may nest server.js one level deep
# (e.g. .next/standalone/app/server.js). Static assets and public files
# must sit NEXT TO server.js or every /_next/static/* 404s.
RUN SRVDIR=$(dirname $(find /app/.next/standalone -maxdepth 4 -name server.js | head -1)) \
 && echo "standalone server dir: $SRVDIR" \
 && mkdir -p "$SRVDIR/.next" \
 && cp -r /app/.next/static "$SRVDIR/.next/static" \
 && cp -r /app/public "$SRVDIR/public" \
 && cp /app/.next/BUILD_ID "$SRVDIR/.next/BUILD_ID"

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
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone /standalone
COPY --chown=nextjs:nodejs runtime-env-patch.mjs /app/runtime-env-patch.mjs

USER nextjs
EXPOSE 3000

# Patch runtime NEXT_PUBLIC_* placeholders from container env, then start server.js
CMD ["sh", "-c", "node /app/runtime-env-patch.mjs && SRV=$(find /standalone -maxdepth 4 -name server.js | head -1) && echo \"starting $SRV\" && cd $(dirname $SRV) && exec pm2-runtime start server.js -i ${PM2_INSTANCES:-1} --name nextjs"]
