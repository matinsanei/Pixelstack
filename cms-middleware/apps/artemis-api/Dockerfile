# ==================
# Multi-stage Dockerfile for Artemis API
# Production-ready with PixelStack HA Cluster integration
# Optimized for 700k+ concurrent users with PgBouncer
# ==================

# Stage 1: Dependencies
FROM node:20-alpine AS deps

WORKDIR /app

# Install pnpm globally
RUN npm install -g pnpm@8.15.1

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install ALL dependencies (including dev for build)
RUN pnpm install --frozen-lockfile

# Stage 2: Builder
FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm@8.15.1

# Copy node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY . .

# Type-check and compile if build script exists
# RUN pnpm build 2>/dev/null || echo "No build script, using src directly"

# Stage 3: Production Runtime
FROM node:20-alpine AS runner

WORKDIR /app

# Install pnpm and runtime essentials
RUN npm install -g pnpm@8.15.1 && \
    apk add --no-cache \
      dumb-init \
      curl \
      ca-certificates && \
    rm -rf /var/cache/apk/*

# Create non-root user for security
RUN addgroup -g 1001 -S artemis && \
    adduser -S artemis -u 1001 -G artemis

# Copy package files
COPY --chown=artemis:artemis package.json pnpm-lock.yaml ./

# Install PRODUCTION dependencies only (smaller image)
RUN pnpm install --prod --frozen-lockfile && \
    pnpm store prune

# Copy application code
COPY --chown=artemis:artemis --from=builder /app/src ./src
COPY --chown=artemis:artemis --from=builder /app/drizzle.config.ts ./
COPY --chown=artemis:artemis --from=builder /app/scripts ./scripts

# Create directories for runtime
RUN mkdir -p /app/generated-components /app/logs /app/.registry && \
    chown -R artemis:artemis /app

# Environment variables (overridable at runtime)
ENV NODE_ENV=production \
    PORT=3100 \
    LOG_LEVEL=info \
    COMPONENTS_DIR=/app/generated-components \
    DATABASE_POOL_MIN=2 \
    DATABASE_POOL_MAX=10

# Switch to non-root user
USER artemis

# Expose API port
EXPOSE 3100

# Health check with retry logic
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:3100/api/status/health || exit 1

# Use dumb-init to handle PID 1 responsibilities
ENTRYPOINT ["dumb-init", "--"]

# Start with graceful shutdown support
CMD ["pnpm", "start"]
