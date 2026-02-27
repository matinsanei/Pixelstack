# ==================
# Multi-stage Dockerfile for Artemis API (Monorepo Aware)
# ==================

# Stage 1: Builder
FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm@9
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN pnpm config set store-dir /pnpm/store

# Copy workspace config
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./

# Copy packages
COPY packages ./packages

# Copy app
COPY apps/artemis-api ./apps/artemis-api

# Install dependencies with Cache Mount
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --filter @artemis/api...

# Build (if needed, though it seems to run with tsx)
WORKDIR /app/apps/artemis-api
# Running build just in case it generates anything
RUN pnpm build

# Stage 2: Production Runtime
FROM node:20-alpine AS runner

WORKDIR /app

# Install pnpm and essentials
RUN npm install -g pnpm@9 && \
    apk add --no-cache dumb-init curl ca-certificates && \
    rm -rf /var/cache/apk/*

# Create user
RUN addgroup -g 1001 -S artemis && \
    adduser -S artemis -u 1001 -G artemis

# Copy workspace config for runtime install
COPY --chown=artemis:artemis pnpm-lock.yaml pnpm-workspace.yaml package.json ./

# Copy packages (needed for runtime if they are referenced)
COPY --chown=artemis:artemis packages ./packages

# Copy app source (since we are using tsx/node, we need the source code or built files)
COPY --chown=artemis:artemis apps/artemis-api ./apps/artemis-api

# Install production dependencies
RUN pnpm install --prod --frozen-lockfile --filter @artemis/api... && \
    pnpm store prune

# Setup directory structure
WORKDIR /app/apps/artemis-api
RUN mkdir -p generated-components logs .registry plugins && \
    chown -R artemis:artemis /app

# Environment defaults
ENV NODE_ENV=production \
    PORT=3100 \
    COMPONENTS_DIR=/app/apps/artemis-api/generated-components \
    PLUGINS_DIR=/app/plugins

# Switch to user
USER artemis

# Expose port
EXPOSE 3100

# Health Check
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:3100/api/status/health || exit 1

# Entrypoint
ENTRYPOINT ["dumb-init", "--"]

CMD ["pnpm", "start"]
