# ===================================================================
# Dockerfile for Next.js Frontend (apps/web) - Simplified Version
# ===================================================================

# ===== STAGE 1: Dependencies =====
FROM node:18-alpine AS deps
WORKDIR /app

# Enable corepack which includes pnpm
RUN corepack enable

# Copy package files
COPY ghaem-plastic-project/package.json ghaem-plastic-project/pnpm-lock.yaml ghaem-plastic-project/pnpm-workspace.yaml ./ghaem-plastic-project/
COPY ghaem-plastic-project/packages ./ghaem-plastic-project/packages
COPY ghaem-plastic-project/apps/web/package.json ./ghaem-plastic-project/apps/web/package.json

# Install dependencies
RUN pnpm install --filter web...

# ===== STAGE 2: Builder =====
FROM node:18-alpine AS builder
WORKDIR /app

# Enable corepack which includes pnpm
RUN corepack enable

# Define build-time arguments for Next.js
ARG NEXT_PUBLIC_API_URL=http://custom-api:3000/api
ARG API_BASE_URL=http://custom-api:3000

# Set environment variables for build
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV API_BASE_URL=$API_BASE_URL

# کپی وابستگی‌های نصب شده از استیج قبلی
COPY --from=deps /app/ghaem-plastic-project ./ghaem-plastic-project
COPY --from=deps /app/node_modules ./node_modules

# کپی سورس کد اپلیکیشن web
COPY ghaem-plastic-project/apps/web ./ghaem-plastic-project/apps/web

# بیلد کردن پروژه با environment variables
RUN pnpm --filter web build

# ===== STAGE 3: Runner =====
# این استیج نهایی و اجرایی است که حجم بسیار کمی دارد
FROM node:18-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001

# ایجاد کاربر غیر root برای امنیت
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

# کپی کردن خروجی standalone از استیج builder
# این پوشه شامل server.js و node_modules مورد نیاز خودش است
COPY --from=builder --chown=nextjs:nodejs /app/ghaem-plastic-project/apps/web/.next/standalone ./

# کپی کردن فایل‌های public و static
COPY --from=builder --chown=nextjs:nodejs /app/ghaem-plastic-project/apps/web/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/ghaem-plastic-project/apps/web/.next/static ./.next/static

USER nextjs

EXPOSE 3001

# اجرای سرور
CMD ["node", "server.js"]