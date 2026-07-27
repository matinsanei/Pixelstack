# ===================================================================
# Dockerfile for React Admin Panel (apps/admin-vip) - نسخه نهایی و بهینه‌شده
# ===================================================================

# ===== STAGE 1: Builder Stage =====
FROM node:20-alpine AS builder

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

WORKDIR /app

# نصب pnpm
RUN npm install -g pnpm

COPY package.json ./package.json
COPY pnpm-lock.yaml ./pnpm-lock.yaml
COPY pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY .npmrc ./.npmrc
COPY apps/admin-vip ./apps/admin-vip

RUN echo "registry=$NPM_CONFIG_REGISTRY" >> .npmrc \
 && pnpm install --filter admin-vip... --no-frozen-lockfile

ARG VITE_API_URL=https://api-saleor.pixelstack.cloud/graphql/
ARG VITE_ADMIN_API_URL=https://api.pixelstack.cloud
ARG VITE_DOMAIN_NAME=pixelstack.cloud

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
