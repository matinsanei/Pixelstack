# ===================================================================
# Dockerfile for React Admin Panel (standalone repo)
# Build context: repository root. Image: pixelstack-platform/admin-vip
# ===================================================================

# ===== STAGE 1: Builder Stage =====
FROM node:20-alpine AS builder

ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

# Disable corepack strict mode so pnpm binary verification is skipped.
ENV COREPACK_ENABLE_STRICT=0

WORKDIR /app

# Install pnpm — pin to the exact major used previously (10.x)
RUN npm install -g pnpm@10 --registry=https://registry.npmjs.org/

# Standalone repo: package.json at root (lockfile is generated on first
# install and committed afterwards; until then resolve fresh).
COPY package.json ./

RUN echo "registry=$NPM_CONFIG_REGISTRY" >> .npmrc \
 && pnpm install --no-frozen-lockfile

COPY . .

ARG VITE_API_URL
ARG VITE_ADMIN_API_URL
ARG VITE_OPERATIONS_API_URL
ARG VITE_DOMAIN_NAME

ENV NODE_ENV=production
ENV GENERATE_SOURCEMAP=false
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_ADMIN_API_URL=${VITE_ADMIN_API_URL}
ENV VITE_OPERATIONS_API_URL=${VITE_OPERATIONS_API_URL}
ENV VITE_DOMAIN_NAME=${VITE_DOMAIN_NAME}

RUN pnpm build

# ===== STAGE 2: Production Stage =====
FROM nginx:1.25-alpine AS runner

# کپی فایل‌های build شده
COPY --from=builder /app/build /usr/share/nginx/html

# کپی کانفیگ nginx سفارشی برای SPA routing
COPY nginx.conf /etc/nginx/nginx.conf

# اطلاع‌رسانی پورت
EXPOSE 80

# اجرای nginx
CMD ["nginx", "-g", "daemon off;"]
