# خلاصه مشکلات و راه حل‌های Deployment

## مشکلات شناسایی شده:

### 1. **Migration اجرا نشده**
- جدول `__drizzle_migrations` وجود ندارد
- فقط 3 جدول در دیتابیس: `app_settings`, `components_vault`, `components_vault_history`
- جدول اصلی `users` و سایر جداول ایجاد نشده‌اند

### 2. **ارورهای امنیتی**
- JWT secrets کوتاه (کمتر از 32 کاراکتر)
- Redis password بدون نیاز ارسال شده
- Email credentials خالی

### 3. **مشکلات init services**
- سرویس‌های cache warmup قبل از آماده شدن دیتابیس اجرا می‌شوند
- SecretStore با ارور duplicate key مواجه می‌شود

## ریشه‌یابی مشکلات:

1. **Dockerfile و entrypoint**: فایل `docker-entrypoint.sh` فقط سرور را اجرا می‌کند و migration ها را اجرا نمی‌کند
2. **ترتیب اجرا**: سرویس‌ها قبل از آماده شدن دیتابیس شروع می‌شوند
3. **مقادیر محیطی**: برخی متغیرهای محیطی مناسب production تنظیم نشده‌اند

## راه حل‌های پیاده‌سازی شده:

### 1. **اصلاح docker-entrypoint.sh** ✅
فایل entrypoint به‌روزرسانی شده تا:
- ابتدا migration ها را اجرا کند
- اگر migration شکست خورد، init را امتحان کند
- در نهایت سرور را راه‌اندازی کند

### 2. **اسکریپت‌های کمکی** ✅
چند اسکریپت ایجاد شده:

1. `run-migrations.sh` - اجرای migration‌ها
2. `cleanup-and-migrate.sh` - پاکسازی و اجرای migration
3. `server-fix-commands.sh` - دستورات فوری برای سرور
4. `fix-security-warnings.md` - راهنمای رفع warning های امنیتی

## دستورات فوری برای سرور:

```bash
# در سرور اجرا کنید:
cd /home/matin/PixelStack-Enterprise

# 1. ابتدا اسکریپت فیکس را اجرا کنید:
./server-fix-commands.sh

# 2. اگر موفق نشد، دستی اقدام کنید:
docker compose stop custom-api
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "DROP TABLE IF EXISTS app_settings CASCADE;"
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "DROP TABLE IF EXISTS __drizzle_migrations CASCADE;"
docker compose up -d custom-api

# 3. سپس migration ها را اجرا کنید:
docker compose exec custom-api node /app/dist/db/migrate.js
# یا اگر فایل نبود:
cd platform/apps/api
npm run db:migrate

# 4. وضعیت را بررسی کنید:
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "\dt"
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT * FROM __drizzle_migrations;"
```

## راه حل‌های بلندمدت:

### 1. **به‌روزرسانی docker-compose.yml**
اضافه کردن dependency برای custom-api به postgres-primary:

```yaml
custom-api:
  depends_on:
    postgres-primary:
      condition: service_healthy
    pgbouncer:
      condition: service_healthy
```

### 2. **اصلاح healthcheck ها**
اضافه کردن healthcheck که دیتابیس readiness را چک کند.

### 3. **ایجاد init container**
استفاده از init container برای اجرای migration قبل از start سرویس اصلی.

### 4. **به‌روزرسانی متغیرهای محیطی**
- افزایش طول JWT secrets
- تنظیم منطقی Redis password
- تنظیم email credentials مناسب

## نکات مهم:

1. **جدول app_settings مشکل دارد**: باید حذف و دوباره ایجاد شود
2. **ترتیب اجرا مهم است**: دیتابیس باید قبل از سرویس‌ها آماده باشد
3. **لاگ‌ها را چک کنید**: `docker compose logs custom-api --tail=100`
4. **healthcheck ها**: از healthcheck های تعریف شده استفاده کنید

## وضعیت فعلی پس از فیکس:

- ✅ docker-entrypoint.sh به‌روزرسانی شده
- ✅ اسکریپت‌های کمکی ایجاد شده
- ⚠️ نیاز به اجرای دستی migration در سرور
- ⚠️ نیاز به به‌روزرسانی docker-compose برای dependencies
- ⚠️ نیاز به تنظیم متغیرهای محیطی امن‌تر

## قدم بعدی:

1. اسکریپت `server-fix-commands.sh` را در سرور اجرا کنید
2. وضعیت migration ها را بررسی کنید
3. اگر مشکل حل شد، docker-compose.yml را برای جلوگیری از تکرار مشکل به‌روزرسانی کنید
4. warning های امنیتی را برطرف کنید