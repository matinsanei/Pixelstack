# ===================================================================
# Dockerfile for Backend API (apps/api) - نسخه نهایی و بهینه‌شده
# ===================================================================

# ===== STAGE 1: Builder Stage =====
FROM node:18-alpine AS builder

# نصب ابزارهای کامپایل برای پکیج‌های نیتیو
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    libc6-compat \
    curl

WORKDIR /app

# نصب pnpm
RUN npm install -g pnpm

# کپی فایل‌های workspace (بر اساس context جدید از ریشه)
COPY ghaem-plastic-project/package.json ./package.json
COPY ghaem-plastic-project/pnpm-lock.yaml ./pnpm-lock.yaml
COPY ghaem-plastic-project/pnpm-workspace.yaml ./pnpm-workspace.yaml

# کپی فایل‌های packages
COPY ghaem-plastic-project/packages ./packages

# کپی package.json فقط سرویس‌های مورد نیاز
COPY ghaem-plastic-project/apps/api/package.json ./apps/api/package.json

# تنظیمات شبکه pnpm و نصب وابستگی‌ها
# استفاده از --mount=type=cache برای کش کردن پکیج‌ها و جلوگیری از دانلود مجدد
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
 && pnpm config set registry https://registry.npmjs.org \
 && pnpm config set fetch-retries 5 \
 && pnpm config set fetch-retry-mintimeout 20000 \
 && pnpm config set fetch-retry-maxtimeout 120000 \
 && pnpm config set network-timeout 120000 \
 && pnpm install --filter api... --no-frozen-lockfile --shamefully-hoist

# کپی سورس کد API
COPY ghaem-plastic-project/apps/api ./apps/api

# کپی Drizzle config برای migrations
COPY ghaem-plastic-project/apps/api/drizzle.config.ts ./apps/api/drizzle.config.ts

# بیلد API (در صورت نیاز)
RUN pnpm --filter api build 2>/dev/null || echo "No build script found, continuing..."

# ===== STAGE 2: Production Stage =====
FROM node:18-alpine AS runner

# نصب curl برای healthcheck و docker-cli برای دسترسی به لاگ‌ها
RUN apk add --no-cache curl docker-cli

WORKDIR /app

# تنظیم environment
ENV NODE_ENV=production
ENV PORT=3000

# کپی فایل‌های ضروری از builder
# copy built artifacts + runtime deps
COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/src ./src
COPY --from=builder /app/apps/api/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api/package.json ./package.json
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml

# ایجاد کاربر غیر root برای امنیت
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# تغییر مالکیت فایل‌ها
RUN chown -R nodejs:nodejs /app
USER nodejs

# اطلاع‌رسانی پورت
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# اجرای سرویس از خروجی بیلد (dist)
CMD ["node", "dist/server.js"]
