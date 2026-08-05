#!/bin/bash
set -e

echo "=== فیکس کردن مشکلات deployment در سرور ==="

# 1. ابتدا سرویس custom-api رو متوقف می‌کنیم
echo "1. متوقف کردن سرویس custom-api..."
docker compose stop custom-api || true

# 2. حذف جدول های مشکل‌ساز
echo "2. حذف جدول های مشکل‌ساز..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "DROP TABLE IF EXISTS app_settings CASCADE;" || true
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "DROP TABLE IF EXISTS __drizzle_migrations CASCADE;" || true

# 3. بررسی وضعیت فعلی جداول
echo "3. وضعیت فعلی جداول:"
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"

# 4. اجرای migration ها دستی
echo "4. اجرای migration ها..."
cd /home/matin/PixelStack-Enterprise

# بررسی وجود فایل های migration
if [ -f "platform/apps/api/dist/db/migrate.js" ]; then
    echo "   پیدا کردن فایل migrate.js، اجرا می‌کنیم..."
    # ابتدا سرویس رو بدون entrypoint جدید بالا می‌آوریم
    docker compose up -d custom-api
    
    # صبر می‌کنیم سرویس بالا بیاد
    echo "   صبر می‌کنیم سرویس بالا بیاید..."
    sleep 15
    
    # اجرای migration داخل کانتینر
    echo "   اجرای migration داخل کانتینر..."
    docker compose exec custom-api node /app/dist/db/migrate.js || {
        echo "   migrate.js با خطا مواجه شد، init.js رو امتحان می‌کنیم..."
        docker compose exec custom-api node /app/dist/db/init.js || {
            echo "   هشدار: هر دو روش migration شکست خوردند!"
        }
    }
else
    echo "   فایل migrate.js پیدا نشد، از npm scripts استفاده می‌کنیم..."
    
    # وارد دایرکتوری API می‌شیم
    cd platform/apps/api
    
    # بررسی وجود package.json
    if [ -f "package.json" ]; then
        echo "   اجرای npm run db:migrate..."
        npm run db:migrate 2>&1 | tail -50 || {
            echo "   db:migrate شکست خورد، db:init رو امتحان می‌کنیم..."
            npm run db:init 2>&1 | tail -50 || {
                echo "   هشدار: هر دو روش npm هم شکست خوردند!"
            }
        }
    else
        echo "   خطا: package.json پیدا نشد!"
    fi
fi

# 5. بررسی نتایج
echo "5. بررسی نتایج migration..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "\dt"

echo "6. بررسی جدول __drizzle_migrations..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT * FROM __drizzle_migrations;" 2>/dev/null || {
    echo "   جدول __drizzle_migrations هنوز وجود ندارد یا خطا داد"
}

echo "7. بررسی جدول users..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT COUNT(*) as user_count FROM users;" 2>/dev/null || {
    echo "   جدول users هنوز وجود ندارد"
}

echo "=== کارها انجام شد ==="
echo ""
echo "اگر migration ها موفقیت‌آمیز بودند:"
echo "1. جدول users و سایر جداول باید ایجاد شده باشند"
echo "2. جدول __drizzle_migrations باید حاوی لیست migration ها باشد"
echo "3. ارور 'relation users does not exist' نباید تکرار شود"
echo ""
echo "برای ریستارت کامل:"
echo "  docker compose down"
echo "  docker compose up -d"
echo ""
echo "برای تست:"
echo "  docker compose logs custom-api | tail -50"