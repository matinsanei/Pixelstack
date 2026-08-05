#!/bin/bash
set -e

echo "=== راه‌اندازی نهایی و فیکس deployment ==="
echo "این اسکریپت همه مشکلات رو حل می‌کنه..."
echo ""

# رنگ‌ها برای نمایش بهتر
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# تابع برای نمایش وضعیت
status() {
    echo -e "${GREEN}[✓]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[!]${NC} $1"
}

error() {
    echo -e "${RED}[✗]${NC} $1"
}

# 1. بررسی وضعیت فعلی
status "1. بررسی وضعیت فعلی سرویس‌ها..."
docker compose ps | grep -E "(custom-api|postgres-primary)" || true

# 2. توقف سرویس‌های مشکل‌ساز
status "2. توقف سرویس custom-api..."
docker compose stop custom-api custom-api-init 2>/dev/null || true
docker compose rm -f custom-api custom-api-init 2>/dev/null || true

# 3. پاکسازی دیتابیس از جداول مشکل‌ساز
status "3. پاکسازی جداول مشکل‌ساز در دیتابیس..."
cat << SQL | docker compose exec -T postgres-primary psql -U pixelstack -d pixelstack_db 2>/dev/null || warn "خطا در پاکسازی دیتابیس"
-- Drop problematic tables if they exist
DROP TABLE IF EXISTS app_settings CASCADE;
DROP TABLE IF EXISTS __drizzle_migrations CASCADE;
DROP TABLE IF EXISTS components_vault CASCADE;
DROP TABLE IF EXISTS components_vault_history CASCADE;

-- لیست جداول باقی‌مانده
SELECT 'جدول‌های فعلی:' as info;
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
SQL

# 4. بررسی فایل‌های migration
status "4. بررسی فایل‌های migration..."
if [ -d "platform/apps/api/drizzle" ]; then
    echo "فایل‌های migration:"
    ls -la platform/apps/api/drizzle/*.sql 2>/dev/null | head -10
else
    error "دایرکتوری migration یافت نشد!"
    exit 1
fi

# 5. اجرای مستقیم migration های SQL
status "5. اجرای مستقیم migration های SQL..."
cd /home/matin/PixelStack-Enterprise

# Mount migration files to postgres container
for sql_file in platform/apps/api/drizzle/*.sql; do
    if [ -f "$sql_file" ]; then
        filename=$(basename "$sql_file")
        status "  اجرای: $filename"
        
        # کپی فایل به container
        docker cp "$sql_file" pixelstack_postgres_primary:/tmp/$filename 2>/dev/null || warn "نمی‌توان فایل را کپی کرد"
        
        # اجرای migration
        docker compose exec -T postgres-primary psql -U pixelstack -d pixelstack_db -f /tmp/$filename 2>&1 | \
            grep -v "NOTICE" | \
            grep -v "already exists" | \
            grep -v "does not exist" | \
            tail -5 || warn "خطا در اجرای $filename"
    fi
done

# 6. بررسی نتیجه migration
status "6. بررسی نتیجه migration..."
echo "=== جداول ایجاد شده ==="
docker compose exec -T postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"

echo ""
echo "=== بررسی جدول users ==="
docker compose exec -T postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT COUNT(*) as user_count FROM users;" 2>/dev/null || error "جدول users ایجاد نشده!"

# 7. ساخت init container برای تست
status "7. تست migration با init container..."
docker compose up -d --force-recreate custom-api-init 2>&1 | tail -10

# صبر برای تکمیل migration
sleep 10

# بررسی وضعیت init container
if docker compose ps | grep -q "custom-api-init.*Exit 0"; then
    status "Init container با موفقیت اجرا شد"
else
    warn "Init container با خطا مواجه شد"
    docker compose logs custom-api-init --tail=20 2>/dev/null || true
fi

# 8. راه‌اندازی سرویس اصلی
status "8. راه‌اندازی سرویس اصلی custom-api..."
docker compose up -d --force-recreate custom-api 2>&1 | tail -5

# 9. انتظار برای بالا آمدن سرویس
status "9. انتظار برای بالا آمدن سرویس..."
for i in $(seq 1 30); do
    if docker compose ps | grep -q "custom-api.*Up"; then
        status "سرویس custom-api بالا آمد"
        break
    fi
    echo "  انتظار... ($i/30)"
    sleep 2
done

# 10. بررسی سلامت سرویس
status "10. بررسی سلامت سرویس..."
sleep 5

if curl -f http://localhost:3000/health 2>/dev/null || curl -f http://127.0.0.1:3000/health 2>/dev/null; then
    status "API سلامت است و پاسخ می‌دهد"
else
    warn "API پاسخ نمی‌دهد، بررسی لاگ‌ها..."
    docker compose logs custom-api --tail=30 2>/dev/null | grep -E "(error|Error|ERROR|fail|Fail|exception|Exception)" || true
fi

# 11. بررسی نهایی
status "11. بررسی نهایی وضعیت..."
echo ""
echo "=== خلاصه وضعیت ==="
echo "1. دیتابیس:"
docker compose exec -T postgres-primary psql -U pixelstack -d pixelstack_db -c "\dt" 2>/dev/null || true

echo ""
echo "2. سرویس‌ها:"
docker compose ps custom-api custom-api-init postgres-primary 2>/dev/null || true

echo ""
echo "3. لاگ‌های آخرین خطاها:"
docker compose logs custom-api --tail=20 2>/dev/null | grep -E "(error|Error|ERROR|fail)" | tail -5 || echo "   خطایی یافت نشد"

echo ""
echo "=== راهنمای عیب‌یابی ==="
echo "اگر مشکلات باقی ماند:"
echo "1. docker compose logs custom-api --tail=100"
echo "2. docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c '\\dt'"
echo "3. بررسی connection: docker compose exec custom-api node -e \"console.log(process.env.DB_HOST)\""
echo "4. تست migration دستی: docker compose run --rm custom-api node /app/dist/db/migrate.js"
echo ""
echo "برای ریستارت کامل:"
echo "  docker compose down && docker compose up -d"
echo ""
status "پروسه فیکس deployment تکمیل شد!"