# ===================================================================
# Dockerfile for React Admin Panel (apps/admin-vip)
# ===================================================================

# ===== STAGE 1: Builder Stage =====
FROM node:20-alpine AS builder

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

# Disable corepack strict mode so pnpm binary verification is skipped.
# The packageManager field in package.json pins pnpm@10.x which triggers
# ERR_PNPM_PNPM_ENGINE_IDENTITY_UNVERIFIABLE when installed via npm without
# the matching sha512 hash in pnpm-lock.yaml.
ENV COREPACK_ENABLE_STRICT=0

WORKDIR /app

# Install pnpm — pin to the exact major used in the workspace (10.x)
RUN npm install -g pnpm@10 --registry=https://registry.npmjs.org/

COPY package.json ./package.json
COPY pnpm-lock.yaml ./pnpm-lock.yaml
COPY pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY .npmrc ./.npmrc
COPY apps/admin-vip ./apps/admin-vip

RUN echo "registry=$NPM_CONFIG_REGISTRY" >> .npmrc \
 && pnpm install --filter admin-vip... --no-frozen-lockfile

ARG VITE_API_URL
ARG VITE_ADMIN_API_URL
ARG VITE_DOMAIN_NAME

ENV NODE_ENV=production
ENV GENERATE_SOURCEMAP=false
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_ADMIN_API_URL=${VITE_ADMIN_API_URL}
ENV VITE_DOMAIN_NAME=${VITE_DOMAIN_NAME}

RUN pnpm --filter admin-vip build

# ===== STAGE 2: Production Stage =====
FROM nginx:1.25-alpine AS runner

# کپی فایل‌های build شده
COPY --from=builder /app/apps/admin-vip/build /usr/share/nginx/html

# کپی کانفیگ nginx سفارشی برای SPA routing
COPY apps/admin-vip/nginx.conf /etc/nginx/nginx.conf

# اطلاع‌رسانی پورت
EXPOSE 80

# اجرای nginx
CMD ["nginx", "-g", "daemon off;"]
