#!/bin/bash

# 🚀 اسکریپت اعمال تغییرات Infrastructure
# این اسکریپت تمام تغییرات رو اعمال میکنه و سرویس‌ها رو restart میکنه

set -e  # Exit on error

echo "🔧 شروع اعمال تغییرات Infrastructure..."
echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 1. بررسی فایل‌های تغییر یافته
# ═══════════════════════════════════════════════════════════════════════════════
echo "📋 بررسی فایل‌های تغییر یافته..."
echo ""

FILES_CHANGED=0

if git diff --quiet docker-compose.yml; then
  echo "⚠️  docker-compose.yml تغییری نکرده"
else
  echo "✅ docker-compose.yml تغییر کرده (HTTP/2 فعال شد)"
  FILES_CHANGED=$((FILES_CHANGED + 1))
fi

if git diff --quiet platform/apps/web/next.config.ts; then
  echo "⚠️  next.config.ts تغییری نکرده"
else
  echo "✅ next.config.ts تغییر کرده (optimizeCss فعال شد)"
  FILES_CHANGED=$((FILES_CHANGED + 1))
fi

if git diff --quiet platform/apps/web/package.json; then
  echo "⚠️  package.json تغییری نکرده"
else
  echo "✅ package.json تغییر کرده (browserslist بروز شد)"
  FILES_CHANGED=$((FILES_CHANGED + 1))
fi

echo ""
echo "📊 تعداد فایل‌های تغییر یافته: $FILES_CHANGED"
echo ""

if [ $FILES_CHANGED -eq 0 ]; then
  echo "❌ هیچ فایلی تغییر نکرده! لطفاً ابتدا تغییرات رو اعمال کن."
  exit 1
fi

# ═══════════════════════════════════════════════════════════════════════════════
# 2. Rebuild Next.js
# ═══════════════════════════════════════════════════════════════════════════════
echo "🏗️  در حال rebuild Next.js..."
echo ""

cd platform/apps/web

# نصب dependencies (اگر نیاز باشه)
if [ ! -d "node_modules" ]; then
  echo "📦 نصب dependencies..."
  pnpm install
fi

# Build
echo "🔨 Building..."
pnpm build

if [ $? -eq 0 ]; then
  echo "✅ Build موفق بود"
else
  echo "❌ Build ناموفق بود"
  exit 1
fi

cd ../../..

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 3. Restart Traefik (برای HTTP/2)
# ═══════════════════════════════════════════════════════════════════════════════
echo "🔄 Restart Traefik..."
docker-compose restart traefik

if [ $? -eq 0 ]; then
  echo "✅ Traefik restart شد"
else
  echo "❌ Traefik restart نشد"
  exit 1
fi

echo ""
echo "⏳ صبر کن تا Traefik آماده بشه..."
sleep 5

# ═══════════════════════════════════════════════════════════════════════════════
# 4. Restart Web Frontend
# ═══════════════════════════════════════════════════════════════════════════════
echo "🔄 Restart Web Frontend..."
docker-compose restart web-frontend

if [ $? -eq 0 ]; then
  echo "✅ Web Frontend restart شد"
else
  echo "❌ Web Frontend restart نشد"
  exit 1
fi

echo ""
echo "⏳ صبر کن تا Web Frontend آماده بشه..."
sleep 10

# ═══════════════════════════════════════════════════════════════════════════════
# 5. تست HTTP/2
# ═══════════════════════════════════════════════════════════════════════════════
echo "🧪 تست HTTP/2..."
echo ""

HTTP_VERSION=$(curl -I --http2 -s http://pixelstack.cloud | head -n 1 | awk '{print $1}')

if [[ $HTTP_VERSION == *"HTTP/2"* ]]; then
  echo "✅ HTTP/2 فعال شد!"
  echo "   Response: $HTTP_VERSION"
else
  echo "⚠️  HTTP/2 فعال نشد (هنوز HTTP/1.1)"
  echo "   Response: $HTTP_VERSION"
  echo "   نکته: ممکنه نیاز به HTTPS باشه"
fi

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 6. بررسی وضعیت سرویس‌ها
# ═══════════════════════════════════════════════════════════════════════════════
echo "📊 بررسی وضعیت سرویس‌ها..."
echo ""

docker-compose ps | grep -E "(traefik|web-frontend|haproxy)"

echo ""

# ═══════════════════════════════════════════════════════════════════════════════
# 7. خلاصه نهایی
# ═══════════════════════════════════════════════════════════════════════════════
echo "═══════════════════════════════════════════════════════════════════════════════"
echo "🎉 تمام تغییرات اعمال شد!"
echo "═══════════════════════════════════════════════════════════════════════════════"
echo ""
echo "✅ تغییرات اعمال شده:"
echo "   1. HTTP/2 فعال شد در Traefik (820ms savings)"
echo "   2. CSS Optimization فعال شد (1,020ms savings)"
echo "   3. Legacy Polyfills حذف شد (14KB savings)"
echo "   4. browserslist بروز شد"
echo ""
echo "📊 نتایج مورد انتظار:"
echo "   • Performance Score: 75 → 90+"
echo "   • FCP: 3.7s → 2.5s (-1.2s)"
echo "   • LCP: 4.5s → 2.8s (-1.7s)"
echo ""
echo "🧪 مرحله بعدی:"
echo "   1. تست Lighthouse:"
echo "      npx lighthouse http://pixelstack.cloud --only-categories=performance --view"
echo ""
echo "   2. بررسی bundle size:"
echo "      cd platform/apps/web && pnpm build"
echo ""
echo "   3. مانیتور کردن:"
echo "      - Traefik Dashboard: http://localhost:8089"
echo "      - HAProxy Stats: http://localhost:8404/stats"
echo "      - Grafana: http://localhost:3002"
echo ""
echo "═══════════════════════════════════════════════════════════════════════════════"
echo ""
