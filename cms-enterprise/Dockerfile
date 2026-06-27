# ==============================================================================
#  PixelStack - Strapi Enterprise Dockerfile (Multi-Stage Build)
# ==============================================================================

# syntax=docker/dockerfile:1

# ── Stage 1: Dependencies ──────────────────────────────────────────
FROM node:22-slim AS deps

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    libvips-dev \
    git \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@9

WORKDIR /opt/app

COPY package.json ./
ENV SHARP_IGNORE_GLOBAL_LIBVIPS=1

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
    && pnpm config set registry ${NPM_CONFIG_REGISTRY} \
    && pnpm config set fetch-retries 5 \
    && pnpm config set fetch-retry-mintimeout 300000 \
    && pnpm config set fetch-retry-maxtimeout 300000 \
    && pnpm config set strict-ssl false \
    && pnpm install --no-frozen-lockfile

# ── Stage 2: Build ────────────────────────────────────────────────
FROM node:22-slim AS builder

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    libvips-dev \
    git \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@9

WORKDIR /opt/app

COPY --from=deps /opt/app/node_modules ./node_modules
COPY . .

ENV SHARP_IGNORE_GLOBAL_LIBVIPS=1
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=2048"

RUN pnpm run build

# ── Stage 3: Production ───────────────────────────────────────────
FROM node:22-slim AS runner

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@9

RUN addgroup --system --gid 1001 strapi && \
    adduser --system --uid 1001 --ingroup strapi strapi

WORKDIR /opt/app

ENV NODE_ENV=production
ENV PATH=/opt/app/node_modules/.bin:$PATH

COPY --from=builder --chown=strapi:strapi /opt/app .
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

RUN chown -R strapi:strapi /opt/app
USER strapi

EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:1337/ || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
