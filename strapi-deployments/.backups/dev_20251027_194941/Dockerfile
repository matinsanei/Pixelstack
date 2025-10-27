# ═══════════════════════════════════════════════════════════════════════════════
# Strapi Production Dockerfile - Optimized Build
# Supports both modes:
#   1. Normal Build: All deps installed in Docker (CI/Production ready)
#   2. Fast Build: Use pre-built node_modules from host (Dev/Testing)
# ═══════════════════════════════════════════════════════════════════════════════

ARG PREBUILD=false

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 1: Dependencies
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS deps

WORKDIR /app

# Install build dependencies (with retry logic for network issues)
RUN apk update --no-cache && \
    apk add --no-cache python3 make g++ || \
    (sleep 5 && apk update --no-cache && apk add --no-cache python3 make g++)

# Copy package files
COPY package.json package-lock.json* pnpm-lock.yaml* ./

# Install dependencies with BuildKit cache mount (speeds up rebuilds)
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=cache,target=/root/.local/share/pnpm/store \
    if [ -f pnpm-lock.yaml ]; then \
      corepack enable && pnpm install --frozen-lockfile; \
    elif [ -f package-lock.json ]; then \
      npm ci --prefer-offline --no-audit; \
    else \
      npm install --prefer-offline --no-audit; \
    fi

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 2: Builder (Build Strapi Admin)
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS builder

WORKDIR /app

ARG PREBUILD

# If PREBUILD=true, copy from host; else copy from deps stage
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NODE_ENV=production

# Build admin panel
RUN npm run build

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 3: Production Runner
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 strapi

# Copy built application
COPY --from=builder --chown=strapi:nodejs /app ./

USER strapi

EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:1337/_health || exit 1

CMD ["npm", "run", "start"]
