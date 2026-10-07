# Fixing Security Warnings

## Warning های فعلی:

1. **JWT secrets short (< 32 chars)**: `SALEOR_API_URL`, `POSTGRES_PASSWORD`
2. **Redis password warning**: Redis نیازی به پسورد نداره اما پسورد ارسال شده
3. **Missing email credentials**: `EMAIL_USER`, `EMAIL_PASS` خالی هستند

## راه حل ها:

### 1. اصلاح JWT Secrets
متغیرهای زیر باید حداقل 32 کاراکتر طول داشته باشند:

```bash
# Generate new secure passwords:
openssl rand -base64 32  # برای POSTGRES_PASSWORD
openssl rand -base64 48  # برای SALEOR_API_URL (در واقع باید یک JWT_SECRET جداگانه باشه)

# در فایل .env این مقادیر رو به روز کنین:
POSTGRES_PASSWORD=NEW_32_CHAR_MINIMUM_PASSWORD_HERE
SALEOR_API_URL=http://saleor-api:8000/graphql/  # این URL هست نه secret!

# در واقع برای JWT باید این متغیرها رو چک کنین:
JWT_ACCESS_SECRET=4d3bb061a6509dfd3c5a222f87e0b3e761f5db24dc2cff19fee29cbb23589028  # OK - 64 chars
JWT_REFRESH_SECRET=f3aa0544c3dadd7faf9a782c5c23996ea5701bc3c55635fcfa8258407a3522f2  # OK - 64 chars
```

### 2. اصلاح Redis Configuration
دو انتخاب دارین:

**الف: غیرفعال کردن پسورد برای Redis** (اگر نیازی به امنیت اضافی ندارید):
```bash
# در docker-compose.yml برای redis-master:
command: >
  redis-server
  # --requirepass ${REDIS_PASSWORD:-redis_secure_password_2025}  # این خط رو کامنت کنین
  # --masterauth ${REDIS_PASSWORD:-redis_secure_password_2025}   # این خط رو کامنت کنین
  --maxmemory ${REDIS_MAXMEMORY:-2gb}
```

**ب: تنظیم پسورد واقعی و منطقی**:
```bash
# در .env:
REDIS_PASSWORD=  # خالی بذارین یا کاملاً حذف کنین

# در application ها، اتصال بدون پسورد:
REDIS_URL=redis://redis-master:6379  # بدون پسورد
```

### 3. تنظیم Email Credentials
برای توسعه، می‌تونین از Mailpit استفاده کنین (که قبلاً تنظیم شده):

```bash
# در .env:
EMAIL_HOST=mailpit  # یا localhost
EMAIL_PORT=1025
EMAIL_USER=  # خالی برای Mailpit
EMAIL_PASS=  # خالی برای Mailpit
EMAIL_FROM=noreply@artemify.cloud
```

برای production، باید SMTP واقعی تنظیم کنین:
```bash
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-specific-password
EMAIL_FROM=noreply@artemify.cloud
```

## دستورات سریع برای فیکس:

```bash
# 1. Regenerate PostgreSQL password
export NEW_PG_PASSWORD=$(openssl rand -base64 32)
sed -i "s/POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$NEW_PG_PASSWORD/" .env

# 2. Disable Redis password (option A)
sed -i "s/--requirepass \${REDIS_PASSWORD:-redis_secure_password_2025}/# --requirepass \${REDIS_PASSWORD:-redis_secure_password_2025}/" docker-compose.yml
sed -i "s/--masterauth \${REDIS_PASSWORD:-redis_secure_password_2025}/# --masterauth \${REDIS_PASSWORD:-redis_secure_password_2025}/" docker-compose.yml

# 3. Set empty Redis password in .env
sed -i "s/REDIS_PASSWORD=.*/REDIS_PASSWORD=/" .env

# 4. Restart services
docker compose down
docker compose up -d
```

**توجه**: تغییر پسورد PostgreSQL نیاز به ریستارت دیتابیس و آپدیت همه connection strings داره.