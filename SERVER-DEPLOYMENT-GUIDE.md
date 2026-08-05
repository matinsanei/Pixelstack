# راهنمای کامل فیکس Deployment در سرور

## 🔧 مشکلات فعلی

1. **Migration اجرا نشده**: جدول‌های اصلی مثل `users` ساخته نشده‌اند
2. **ارورهای init**: سرویس‌های cache قبل از آماده شدن دیتابیس اجرا می‌شوند
3. **Warning های امنیتی**: JWT secrets کوتاه، Redis password بدون نیاز

## 🚀 راه حل سریع

### مرحله ۱: اجرای اسکریپت فیکس کامل
```bash
cd /home/matin/PixelStack-Enterprise
./final-deployment-fix.sh
```

این اسکریپت:
- سرویس‌های مشکل‌ساز رو متوقف می‌کنه
- جداول مشکل‌ساز رو حذف می‌کنه
- migration ها رو مستقیم اجرا می‌کنه
- سرویس رو دوباره راه‌اندازی می‌کنه

### مرحله ۲: اگر اسکریپت کامل کار نکرد
```bash
# ۱. توقف کامل
docker compose down

# ۲. پاکسازی دیتابیس
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db << EOF
DROP TABLE IF EXISTS app_settings CASCADE;
DROP TABLE IF EXISTS __drizzle_migrations CASCADE;
DROP TABLE IF EXISTS components_vault CASCADE;
DROP TABLE IF EXISTS components_vault_history CASCADE;
EOF

# ۳. اجرای دستی migration ها
cd platform/apps/api/drizzle
for f in *.sql; do
    echo "Running $f..."
    docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -f /host_mount/platform/apps/api/drizzle/$f
done

# ۴. راه‌اندازی مجدد
docker compose up -d
```

## 🛠️ راه حل‌های پیاده‌سازی شده

### ۱. **docker-entrypoint.sh به‌روزرسانی شده**
فایل entrypoint حالا:
- منتظر آماده شدن PostgreSQL می‌مونه
- migration ها رو اجرا می‌کنه
- اگر migration شکست خورد، init رو امتحان می‌کنه
- لاگ مناسب ارائه می‌ده

### ۲. **init container جدید**
سرویس `custom-api-init` اضافه شده که:
- قبل از سرویس اصلی migration ها رو اجرا می‌کنه
- به دیتابیس primary مستقیم متصل می‌شه
- فقط یکبار اجرا می‌شه و متوقف می‌شه

### ۳. **اسکریپت‌های کمکی**
- `final-deployment-fix.sh` - فیکس کامل
- `fix-migrations-now.sh` - فیکس سریع
- `server-fix-commands.sh` - دستورات سرور
- `run-migrations.sh` - اجرای migration
- `cleanup-and-migrate.sh` - پاکسازی و migration

## 🔍 عیب‌یابی

### اگر migration ها اجرا نشدن:
```bash
# بررسی فایل‌های migration
ls -la platform/apps/api/drizzle/*.sql

# بررسی dist files
docker compose exec custom-api ls -la /app/dist/db/

# تست connection
docker compose exec custom-api node -e "
const { Pool } = require('pg');
const pool = new Pool({
    host: process.env.DB_HOST || 'postgres-primary',
    port: process.env.DB_PORT || 5432,
    user: process.env.POSTGRES_USER || 'pixelstack',
    password: process.env.POSTGRES_PASSWORD,
    database: process.env.POSTGRES_DB || 'pixelstack_db'
});
pool.query('SELECT 1 as test')
    .then(() => console.log('✅ DB Connected'))
    .catch(err => console.log('❌ DB Error:', err.message));
"
```

### اگر جدول users ساخته نشده:
```bash
# بررسی migration ها در دیتابیس
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT * FROM __drizzle_migrations;"

# اجرای دستی migration اول
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -f /host_mount/platform/apps/api/drizzle/0000_good_havok.sql
```

### اگر API سلامت نیست:
```bash
# بررسی لاگ‌ها
docker compose logs custom-api --tail=50

# تست سلامت
curl -f http://localhost:3000/health || echo "API not responding"

# بررسی processes
docker compose exec custom-api ps aux
```

## ⚠️ Warning های امنیتی

برای رفع warning ها:

### ۱. JWT Secrets
در `.env` این مقادیر رو چک کنین:
```
POSTGRES_PASSWORD=  # باید حداقل 32 کاراکتر باشه
JWT_ACCESS_SECRET=4d3bb061a6509dfd3c5a222f87e0b3e761f5db24dc2cff19fee29cbb23589028  # OK
JWT_REFRESH_SECRET=f3aa0544c3dadd7faf9a782c5c23996ea5701bc3c55635fcfa8258407a3522f2  # OK
```

### ۲. Redis Password
یا پسورد رو حذف کنین:
```bash
# در .env:
REDIS_PASSWORD=

# در docker-compose.yml خطوط --requirepass و --masterauth رو کامنت کنین
```

### ۳. Email Credentials
برای development از Mailpit استفاده کنین:
```
EMAIL_HOST=mailpit
EMAIL_PORT=1025
EMAIL_USER=
EMAIL_PASS=
```

## 📊 بررسی وضعیت نهایی

پس از فیکس، این موارد رو چک کنین:

1. ✅ جدول `users` و سایر جداول ساخته شده
2. ✅ جدول `__drizzle_migrations` حاوی رکوردها
3. ✅ API به آدرس `/health` پاسخ می‌ده
4. ✅ لاگ‌ها ارور `relation "users" does not exist` ندارن
5. ✅ سرویس‌های cache warmup بدون ارور اجرا می‌شن

## 🆘 اگر هنوز مشکل دارید

1. **لاگ کامل**: `docker compose logs --tail=200`
2. **دیتابیس**: `docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "\dt+"`
3. **مقادیر محیطی**: `docker compose exec custom-api env | grep -E "(DB|POSTGRES)"`
4. **فایل‌های migration**: بررسی کنین که فایل‌های `.sql` در `platform/apps/api/drizzle/` موجود باشند

## 🎯 نتیجه‌گیری

مشکل اصلی **ترتیب اجرا** بوده: سرویس custom-api قبل از آماده شدن کامل دیتابیس شروع به کار می‌کرده و migration ها اجرا نمی‌شدن.

با راه‌حل‌های پیاده‌سازی شده:
- init container تضمین می‌کنه migration ها اول اجرا بشن
- entrypoint به‌روزرسانی شده منتظر دیتابیس می‌مونه
- اسکریپت‌های کمکی برای فیکس دستی وجود دارن

حالا deployment باید به درستی کار کنه و ارورهای init دیگه تکرار نشن.