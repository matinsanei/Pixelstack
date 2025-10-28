# ===================================================================
# Dockerfile for React Admin Panel (apps/admin-vip) - نسخه نهایی و بهینه‌شده
# ===================================================================

# ===== STAGE 1: Builder Stage =====
FROM node:20-alpine AS builder

WORKDIR /app

# نصب pnpm
RUN npm install -g pnpm

# کپی فایل‌های workspace (بر اساس context جدید از ریشه)
COPY ghaem-plastic-project/package.json ./package.json
COPY ghaem-plastic-project/pnpm-lock.yaml ./pnpm-lock.yaml
COPY ghaem-plastic-project/pnpm-workspace.yaml ./pnpm-workspace.yaml

# کپی فایل‌های packages
COPY ghaem-plastic-project/packages ./packages

# کپی package.json فقط admin-vip
COPY ghaem-plastic-project/apps/admin-vip/package.json ./apps/admin-vip/package.json

# نصب وابستگی‌ها
RUN pnpm install --filter admin-vip... --no-frozen-lockfile

# کپی سورس کد admin-vip
COPY ghaem-plastic-project/apps/admin-vip ./apps/admin-vip

# تنظیم متغیرهای محیطی برای بیلد
ENV NODE_ENV=production
ENV GENERATE_SOURCEMAP=false

# بیلد React application
RUN pnpm --filter admin-vip build

# ===== STAGE 2: Production Stage =====
FROM nginx:1.25-alpine AS runner

# کپی فایل‌های build شده
COPY --from=builder /app/apps/admin-vip/build /usr/share/nginx/html

# کپی کانفیگ nginx سفارشی برای SPA routing
COPY ghaem-plastic-project/apps/admin-vip/nginx.conf /etc/nginx/nginx.conf

# اطلاع‌رسانی پورت
EXPOSE 80

# اجرای nginx
CMD ["nginx", "-g", "daemon off;"]
