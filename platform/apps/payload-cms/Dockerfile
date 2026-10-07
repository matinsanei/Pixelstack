# ==============================================================================
#  PixelStack - Payload CMS 3 + Next.js 15 Dockerfile (Multi-Stage Build)
# ==============================================================================

# syntax=docker/dockerfile:1

# ── Stage 1: Dependencies ──────────────────────────────────────────
FROM node:22-slim AS deps

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    libvips-dev \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/* \
    && corepack enable && corepack prepare pnpm@10.20.0 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml ./
COPY apps/payload-cms/package.json ./apps/payload-cms/package.json

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
    && pnpm config set fetch-retries 5 \
    && pnpm config set fetch-retry-mintimeout 300000 \
    && pnpm config set fetch-retry-maxtimeout 300000 \
    && pnpm config set strict-ssl false \
    && pnpm install --filter payload-cms... --no-frozen-lockfile

# ── Stage 2: Builder ──────────────────────────────────────────────
FROM node:22-slim AS builder

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    libvips-dev \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*  \
    && corepack enable && corepack prepare pnpm@10.20.0 --activate

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/payload-cms/node_modules ./apps/payload-cms/node_modules
COPY . .

# Build args for Next.js
ARG DATABASE_URI
ARG PAYLOAD_SECRET
ARG S3_ENDPOINT
ARG S3_BUCKET
ARG S3_ACCESS_KEY
ARG S3_SECRET_KEY

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_OPTIONS="--max-old-space-size=2048"

# Generate Payload types and build Next.js (from workspace root via filter —
# the app lives at apps/payload-cms, NOT at /app)
RUN pnpm --filter payload-cms generate:types || true
RUN pnpm --filter payload-cms build
# Show the standalone layout (outputFileTracingRoot nests it in monorepos)
RUN find /app/apps/payload-cms/.next/standalone -maxdepth 3 | head -30

# ── Stage 3: Production Runner ─────────────────────────────────────
FROM node:22-slim AS runner

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    curl \
    libvips-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

# Create non-root user
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# Copy the whole standalone tree intact (server.js IS nested at
# apps/payload-cms/server.js when outputFileTracingRoot is set). Next
# resolves .next/static + public RELATIVE TO server.js — NOT to WORKDIR —
# so they must exist beside the nested server too, or every
# /_next/static/* + /public asset 404s (admin loads HTML, no JS/CSS).
COPY --from=builder --chown=nextjs:nodejs /app/apps/payload-cms/.next/standalone /standalone
COPY --from=builder --chown=nextjs:nodejs /app/apps/payload-cms/.next/static /standalone/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/payload-cms/public /standalone/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/payload-cms/.next/static /standalone/apps/payload-cms/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/payload-cms/public /standalone/apps/payload-cms/public

# Create media upload directory
RUN mkdir -p /app/media && chown -R nextjs:nodejs /app/media

USER nextjs

EXPOSE 3000

WORKDIR /standalone
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

HEALTHCHECK --interval=30s --timeout=10s --start-period=90s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

# Locate server.js at runtime (nested in monorepo standalone layouts)
CMD ["/bin/sh", "-c", "SRV=$(find /standalone -maxdepth 3 -name server.js | head -1) && echo \"starting $SRV\" && exec node \"$SRV\""]
