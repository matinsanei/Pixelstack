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

COPY package.json pnpm-lock.yaml .npmrc ./
ENV SHARP_IGNORE_GLOBAL_LIBVIPS=1

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
    && echo "registry=${NPM_CONFIG_REGISTRY}" >> .npmrc \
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
ENV NODE_OPTIONS="--max-old-space-size=2048"

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
# Install without NODE_ENV=production so pnpm resolves all dependencies correctly,
# then build with NODE_ENV=production for optimized output.
RUN echo "registry=${NPM_CONFIG_REGISTRY}" >> .npmrc \
 && pnpm install --no-frozen-lockfile
ENV NODE_ENV=production
RUN pnpm run build

# ── Stage 3: Production Runner ────────────────────────────────────
FROM node:22-slim AS runner

RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm@9

# node:22-slim already ships with user/group node (uid/gid 1000).
# We reuse it — no need to create a new user.

WORKDIR /opt/app

ENV NODE_ENV=production
ENV HOME=/home/node
ENV PATH=/opt/app/node_modules/.bin:$PATH

# Copy built application with correct ownership.
# `strapi build` compiles the admin panel into /build/ via Vite.
# Runtime code lives in src/ and config/.
COPY --from=builder --chown=node:node /opt/app/node_modules ./node_modules
COPY --from=builder --chown=node:node /opt/app/build        ./build
COPY --from=builder --chown=node:node /opt/app/src          ./src
COPY --from=builder --chown=node:node /opt/app/config       ./config
COPY --from=builder --chown=node:node /opt/app/package.json ./package.json
COPY --from=builder --chown=node:node /opt/app/favicon.ico  ./favicon.ico

# Pre-create runtime directories with correct ownership so named volumes
# inherit the right uid/gid on first mount (Docker copies ownership from
# the image layer when initialising an empty named volume).
RUN mkdir -p /opt/app/.strapi/client \
             /opt/app/public/uploads \
             /opt/app/database/migrations \
    && chown -R node:node /opt/app

COPY --chown=root:root docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

USER node

EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:1337/ || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
