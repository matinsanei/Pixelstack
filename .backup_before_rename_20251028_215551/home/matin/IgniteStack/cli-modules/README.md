# CLI Modules

این پوشه شامل ماژول‌های جداگانه برای قابلیت‌های مختلف CLI است.

## ساختار

```
cli-modules/
├── strapi-manager.sh      # مدیریت کامل Strapi
├── docker-manager.sh      # مدیریت Docker (آینده)
├── database-manager.sh    # مدیریت دیتابیس (آینده)
└── backup-manager.sh      # پشتیبان‌گیری (آینده)
```

## Strapi Manager Module

### قابلیت‌ها

✅ **دانلود و نصب**
- دانلود Strapi از سورس اصلی
- انتخاب نسخه دلخواه
- پشتیبانی از TypeScript/JavaScript
- نصب با npm یا pnpm

✅ **پیکربندی برای Docker**
- ایجاد Dockerfile بهینه شده
- تنظیمات database.ts
- تنظیمات server.ts
- تنظیمات admin.ts
- فایل .env کامل

✅ **مدیریت Database**
- پشتیبانی PostgreSQL
- MySQL (به زودی)
- SQLite (توسعه)
- MariaDB (به زودی)

✅ **مدیریت Plugin**
- نصب plugin‌های رایج
- GraphQL
- Documentation
- SEO
- i18n

✅ **امنیت**
- تولید کلیدهای امنیتی
- JWT secrets
- API tokens
- Transfer tokens

### استفاده مستقل

```bash
./cli-modules/strapi-manager.sh
```

### استفاده در CLI اصلی

```bash
# در ignite-cli.sh
source ./cli-modules/strapi-manager.sh

# فراخوانی منو
strapi_manager_menu
```

## استفاده در ignite-cli.sh

برای اضافه کردن به CLI اصلی:

```bash
# در ابتدای فایل
source ./cli-modules/strapi-manager.sh

# در منوی اصلی
case $choice in
    17)  # یا هر شماره دلخواه
        strapi_manager_menu
        ;;
esac
```

## تنظیمات پیش‌فرض

| تنظیم | مقدار پیش‌فرض |
|-------|---------------|
| نسخه Strapi | 5.6.0 |
| پوشه نصب | ./strapi-cms |
| Database | PostgreSQL |
| Port | 1337 |
| Host | 0.0.0.0 |

## مثال‌های استفاده

### 1. نصب Strapi جدید

```bash
# انتخاب گزینه 1 از منو
# ورژن: 5.6.0
# پوشه: ./my-strapi
# TypeScript: yes
```

### 2. کانفیگ Strapi موجود برای Docker

```bash
# انتخاب گزینه 2 از منو
# پوشه: ./my-cms
```

### 3. تولید کلیدهای امنیتی

```bash
# انتخاب گزینه 5 از منو
# کلیدها در خروجی نمایش داده می‌شوند
```

## نیازمندی‌ها

- Node.js 18+
- npm یا pnpm
- Docker
- openssl (برای تولید کلیدها)

## یادداشت‌ها

⚠️ **مهم**: این ماژول فقط برای نصب و کانفیگ Strapi جدید است. برای پروژه‌های موجود از گزینه "Configure Existing" استفاده کنید.

⚠️ **امنیت**: کلیدهای تولید شده باید در production تغییر کنند.

⚠️ **Database**: قبل از اجرای Strapi، مطمئن شوید database container در حال اجرا است.
