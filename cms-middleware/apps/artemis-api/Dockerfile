# ==================
# Multi-stage Dockerfile for Artemis API (Monorepo Aware)
# Enterprise Optimized - بدون نصب مجدد و سرعت بالا
# ==================

# Stage 1: Builder
FROM node:20-alpine AS builder
ARG APK_MIRROR=https://dl-cdn.alpinelinux.org

WORKDIR /app

# تنظیم Nexus registry برای npm (برای پروژه)
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

# Install git
RUN sed -i "s|https://dl-cdn.alpinelinux.org|${APK_MIRROR}|g" /etc/apk/repositories && apk add --no-cache git

# نصب pnpm از رجیستری اصلی npm (سریع و بدون خطا)
RUN npm install -g pnpm@9 --registry=https://registry.npmjs.org

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN pnpm config set store-dir /pnpm/store
RUN echo "registry=$NPM_CONFIG_REGISTRY" >> .npmrc

# Copy workspace config
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./

# Copy packages
COPY packages ./packages

# Copy app
COPY apps/artemis-api ./apps/artemis-api

# Install dependencies (فقط یک بار)
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --no-frozen-lockfile --filter @artemis/api...

# Build
WORKDIR /app/apps/artemis-api
RUN pnpm build

# Stage 2: Production Runtime
FROM node:20-alpine AS runner
ARG APK_MIRROR=https://dl-cdn.alpinelinux.org

WORKDIR /app

# نصب ابزارهای حداقل
RUN sed -i "s|https://dl-cdn.alpinelinux.org|${APK_MIRROR}|g" /etc/apk/repositories && apk add --no-cache dumb-init curl ca-certificates

# نصب pnpm (برای اجرای start)
RUN npm install -g pnpm@9 --registry=https://registry.npmjs.org

# تنظیم Nexus registry (در صورت نیاز)
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}
RUN pnpm config set registry $NPM_CONFIG_REGISTRY

# ایجاد کاربر غیر روت
RUN addgroup -g 1001 -S artemis && \
    adduser -S artemis -u 1001 -G artemis

# کپی فایل‌های workspace (بدون node_modules)
COPY --chown=artemis:artemis pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./
COPY --chown=artemis:artemis packages ./packages
COPY --chown=artemis:artemis apps/artemis-api ./apps/artemis-api

# کپی node_modules از مرحله builder (به جای نصب مجدد)
COPY --from=builder --chown=artemis:artemis /app/node_modules ./node_modules
COPY --from=builder --chown=artemis:artemis /app/apps/artemis-api/node_modules ./apps/artemis-api/node_modules

# کپی خروجی کامپایل tsc از مرحله builder (start با node dist/app.js اجرا می‌شود)
COPY --from=builder --chown=artemis:artemis /app/apps/artemis-api/dist ./apps/artemis-api/dist

# ایجاد دایرکتوری‌های مورد نیاز (فقط روی زیرمسیر کار کنید)
WORKDIR /app/apps/artemis-api
RUN mkdir -p generated-components logs .registry plugins && \
    chown -R artemis:artemis generated-components logs .registry plugins

# Environment defaults
ENV NODE_ENV=production \
    PORT=3100 \
    COMPONENTS_DIR=/app/apps/artemis-api/generated-components \
    PLUGINS_DIR=/app/plugins

# Switch to user
RUN mkdir -p /run/artemis/rotation && chown -R artemis:artemis /run/artemis

USER artemis

EXPOSE 3100

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD curl -f http://localhost:3100/health/live || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["pnpm", "start"]