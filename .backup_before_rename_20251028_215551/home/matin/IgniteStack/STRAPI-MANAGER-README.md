# 📦 Strapi Manager - راهنمای کامل

## 🎯 هدف

ماژول **Strapi Manager** یک ابزار کامل برای مدیریت چرخه حیات Strapi است که شامل:
- ✅ دانلود Strapi از سورس اصلی 
- ✅ نصب و راه‌اندازی خودکار
- ✅ پیکربندی برای Docker
- ✅ مدیریت دیتابیس
- ✅ نصب plugin‌ها
- ✅ تولید کلیدهای امنیتی

## 🚀 نصب و راه‌اندازی

### پیش‌نیازها

```bash
# Node.js 18+ (ضروری)
node --version  # باید 18+ باشد

# npm یا pnpm
npm --version
# یا
pnpm --version

# Docker
docker --version

# openssl (برای تولید کلیدها)
openssl version
```

### نصب ماژول

```bash
# کپی ماژول به پوشه cli-modules
cp strapi-manager.sh ./cli-modules/

# اضافه کردن permission اجرایی
chmod +x ./cli-modules/strapi-manager.sh
```

### اضافه کردن به CLI اصلی

در فایل `ignite-cli.sh`:

```bash
# در ابتدای فایل (بعد از تعریف متغیرها)
if [ -f "./cli-modules/strapi-manager.sh" ]; then
    source ./cli-modules/strapi-manager.sh
fi

# در منوی اصلی
echo -e "${MAGENTA}17)${NC} 📦 Strapi Manager"

# در case statement
17) strapi_manager_menu ;;
```

## 📋 قابلیت‌ها

### 1️⃣ دانلود و نصب Strapi جدید

نصب Strapi از سورس رسمی با قابلیت‌های:

```bash
# انتخاب نسخه
- پیش‌فرض: 5.6.0
- سفارشی: هر نسخه‌ای که بخواهید

# انتخاب زبان
- TypeScript (پیشنهادی) ✅
- JavaScript

# انتخاب مسیر نصب
- پیش‌فرض: ./strapi-cms
- سفارشی: هر مسیری که بخواهید
```

**مثال استفاده:**
```
Select option: 1
Strapi version (default: 5.6.0): 5.6.0
Installation directory (default: ./strapi-cms): ./my-strapi
Use TypeScript? (yes/no, default: yes): yes
```

### 2️⃣ پیکربندی برای Docker

این گزینه تمام فایل‌های لازم را برای اجرای Strapi در Docker ایجاد می‌کند:

#### فایل‌های ایجاد شده:

**1. `config/database.ts`**
```typescript
export default ({ env }) => ({
  connection: {
    client: 'postgres',
    connection: {
      host: env('DATABASE_HOST', 'postgres'),
      port: env.int('DATABASE_PORT', 5432),
      database: env('DATABASE_NAME', 'strapi'),
      user: env('DATABASE_USERNAME', 'strapi'),
      password: env('DATABASE_PASSWORD', 'strapi'),
      ssl: env.bool('DATABASE_SSL', false),
    },
    pool: {
      min: 2,
      max: 10,
      acquireTimeoutMillis: 30000,
      // ... سایر تنظیمات
    },
  },
});
```

**2. `config/server.ts`**
```typescript
export default ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  url: env('PUBLIC_URL', 'http://localhost:1337'),
  proxy: env.bool('IS_PROXIED', true),
});
```

**3. `config/admin.ts`**
```typescript
export default ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET'),
  },
  url: env('ADMIN_URL', '/admin'),
  serveAdminPanel: env.bool('SERVE_ADMIN', true),
});
```

**4. `Dockerfile`**
- Multi-stage build برای کاهش حجم
- Layer caching بهینه
- Production-ready

**5. `.env`**
- تمام environment variables
- مقادیر پیش‌فرض ایمن
- قابل سفارشی‌سازی

### 3️⃣ نصب Plugin‌های رایج

Plugin‌های پیشنهادی:

```bash
@strapi/plugin-graphql         # GraphQL API
@strapi/plugin-documentation   # API Documentation
@strapi/plugin-seo             # SEO Tools
@strapi/plugin-i18n            # چندزبانه
```

**نحوه استفاده:**
```
Select option: 4
Strapi directory: ./my-strapi
```

### 4️⃣ تولید کلیدهای امنیتی

تولید تمام کلیدهای لازم با `openssl`:

```bash
APP_KEYS=abc123...,xyz789...
ADMIN_JWT_SECRET=...
API_TOKEN_SALT=...
TRANSFER_TOKEN_SALT=...
JWT_SECRET=...
```

**نحوه استفاده:**
```
Select option: 5
# کلیدها در خروجی نمایش داده می‌شوند
# کپی کنید و در .env قرار دهید
```

### 5️⃣ پیکربندی Database

پشتیبانی از:
- ✅ PostgreSQL (پیشنهادی)
- 🔜 MySQL (به زودی)
- 🔜 MariaDB (به زودی)  
- 🔜 SQLite (فقط توسعه)

**تنظیمات PostgreSQL:**
```
Host: postgres
Port: 5432
Database: strapi
Username: strapi
Password: strapi
```

### 6️⃣ مشاهده نسخه Strapi

نمایش نسخه نصب شده:

```bash
"@strapi/strapi": "5.6.0"
```

### 7️⃣ ریبیلد Strapi

ساخت مجدد admin panel:

```bash
cd ./strapi-cms
npm run build
```

### 8️⃣ Export/Import Schema

(به زودی...)

## 🔧 معماری ماژول

### ساختار فایل

```bash
cli-modules/
└── strapi-manager.sh
    ├── Helper Functions
    │   ├── strapi_print_header()
    │   ├── strapi_log_info()
    │   ├── strapi_log_success()
    │   ├── strapi_log_error()
    │   └── strapi_check_prerequisites()
    │
    ├── Configuration Management
    │   ├── strapi_configure_database()
    │   ├── strapi_configure_server()
    │   ├── strapi_configure_admin()
    │   ├── strapi_configure_middlewares()
    │   ├── strapi_create_env_file()
    │   ├── strapi_create_dockerfile()
    │   └── strapi_create_dockerignore()
    │
    ├── Installation Functions
    │   ├── strapi_download_and_install()
    │   └── strapi_configure_for_docker()
    │
    ├── Plugin Management
    │   ├── strapi_install_plugin()
    │   └── strapi_install_common_plugins()
    │
    └── Main Menu
        ├── strapi_manager_menu()
        └── strapi_database_config_menu()
```

### متغیرهای Global

```bash
STRAPI_COLOR='\033[1;35m'     # بنفش برای Strapi
STRAPI_DEFAULT_VERSION="5.6.0"
STRAPI_INSTALL_DIR="./strapi-cms"
STRAPI_DB_CLIENT="postgres"
```

## 📚 سناریوهای استفاده

### سناریو 1: نصب Strapi از صفر

```bash
./ignite-cli.sh
# انتخاب گزینه 17 (Strapi Manager)
# انتخاب گزینه 1 (Download & Install)
# وارد کردن نسخه: 5.6.0
# وارد کردن مسیر: ./my-new-strapi
# TypeScript: yes
# Configure for Docker: yes
```

**نتیجه:**
- Strapi نصب شده در `./my-new-strapi`
- تمام فایل‌های Docker آماده
- .env با مقادیر پیش‌فرض
- آماده برای build و run

### سناریو 2: کانفیگ Strapi موجود برای Docker

```bash
./ignite-cli.sh
# گزینه 17 → گزینه 2
# مسیر: ./my-cms
```

**نتیجه:**
- فایل‌های config جایگزین می‌شوند
- Dockerfile و .dockerignore ایجاد می‌شود
- .env ایجاد می‌شود (اگر وجود نداشته باشد)

### سناریو 3: آماده‌سازی برای Production

```bash
# 1. نصب Strapi
./ignite-cli.sh → 17 → 1

# 2. تولید کلیدهای امنیتی
./ignite-cli.sh → 17 → 5
# کپی کلیدها

# 3. ویرایش .env
nano ./strapi-cms/.env
# جایگذاری کلیدهای واقعی

# 4. نصب plugin‌ها
./ignite-cli.sh → 17 → 4

# 5. Build Docker
docker build -t my-strapi ./strapi-cms
```

## ⚙️ تنظیمات پیشرفته

### سفارشی‌سازی Database Pool

در `config/database.ts`:

```typescript
pool: {
  min: 2,              // حداقل connection
  max: 10,             // حداکثر connection
  acquireTimeoutMillis: 30000,
  createTimeoutMillis: 30000,
  idleTimeoutMillis: 30000,
}
```

### تنظیمات Proxy

در `config/server.ts`:

```typescript
proxy: env.bool('IS_PROXIED', true),  // برای Nginx
url: env('PUBLIC_URL'),                // URL عمومی
```

### تنظیمات Admin Panel

در `config/admin.ts`:

```typescript
url: env('ADMIN_URL', '/admin'),      // مسیر پنل ادمین
serveAdminPanel: env.bool('SERVE_ADMIN', true),  // فعال/غیرفعال
```

## 🐳 Docker Integration

### اضافه کردن به docker-compose.yml

```yaml
services:
  strapi:
    build:
      context: ./strapi-cms
      dockerfile: Dockerfile
    container_name: my_strapi
    ports:
      - "1337:1337"
    environment:
      - DATABASE_HOST=postgres
      - DATABASE_PORT=5432
      - DATABASE_NAME=strapi
      - DATABASE_USERNAME=strapi
      - DATABASE_PASSWORD=strapi
      - NODE_ENV=production
    depends_on:
      - postgres
    networks:
      - mynetwork
    volumes:
      - ./strapi-cms/public/uploads:/app/public/uploads
    restart: unless-stopped
```

### اجرای Strapi در Docker

```bash
# Build
docker compose build strapi

# Start
docker compose up -d strapi

# Logs
docker logs -f my_strapi

# Health check
docker ps | grep strapi
```

## 🔒 امنیت

### کلیدهای امنیتی

⚠️ **هرگز کلیدهای پیش‌فرض را در production استفاده نکنید!**

```bash
# تولید کلیدهای جدید
./ignite-cli.sh → 17 → 5

# یا با openssl مستقیم
openssl rand -base64 32
```

### محافظت از .env

```bash
# اضافه کردن به .gitignore
echo ".env" >> .gitignore
echo ".env.local" >> .gitignore
echo ".env.production" >> .gitignore
```

### SSL Configuration

برای production، SSL را فعال کنید:

```bash
DATABASE_SSL=true
DATABASE_SSL_SELF=false  # اگر certificate معتبر دارید
```

## 🐛 عیب‌یابی

### مشکل: "Node.js version 18+ required"

```bash
# نصب Node.js 18
nvm install 18
nvm use 18
```

### مشکل: "pnpm not found"

```bash
# نصب pnpm
npm install -g pnpm
```

### مشکل: "Docker not running"

```bash
# استارت Docker
systemctl start docker
# یا
service docker start
```

### مشکل: "Port 1337 already in use"

```bash
# پیدا کردن process
lsof -i :1337

# Kill کردن
kill -9 <PID>

# یا تغییر port در .env
PORT=1338
```

## 📊 نکات Performance

### 1. Database Connection Pool

```typescript
pool: {
  min: 2,     // برای توسعه
  max: 10,    // برای production: 20-50
}
```

### 2. Docker Build Optimization

```dockerfile
# استفاده از cache
RUN pnpm install --frozen-lockfile

# Multi-stage برای کاهش حجم
FROM node:18-alpine AS builder
FROM node:18-alpine AS runner
```

### 3. Production vs Development

```bash
# Development
NODE_ENV=development

# Production
NODE_ENV=production
npm run build  # build admin panel
```

## 🎓 مثال‌های پیشرفته

### مثال 1: Custom Database Config

```bash
# در strapi_configure_database()
# تغییر دادن pool settings
pool: {
  min: env.int('DB_POOL_MIN', 5),
  max: env.int('DB_POOL_MAX', 20),
}
```

### مثال 2: افزودن Plugin سفارشی

```bash
strapi_install_plugin "./my-strapi" "my-custom-plugin"
```

### مثال 3: Multiple Environments

```bash
# .env.development
DATABASE_HOST=localhost

# .env.production
DATABASE_HOST=postgres-prod
```

## 📝 Changelog

### v1.0.0 (2025-10-26)
- ✅ دانلود و نصب خودکار Strapi
- ✅ پیکربندی کامل برای Docker
- ✅ پشتیبانی از PostgreSQL
- ✅ نصب plugin‌های رایج
- ✅ تولید کلیدهای امنیتی
- ✅ Dockerfile بهینه شده
- ✅ منوی تعاملی

## 🚧 برنامه‌های آینده

- [ ] پشتیبانی MySQL/MariaDB
- [ ] Export/Import Schema
- [ ] Backup خودکار
- [ ] Plugin Manager پیشرفته
- [ ] Health Check
- [ ] Auto-update
- [ ] CLI Arguments
- [ ] Webhook Configuration

## 📖 منابع

- [Strapi Documentation](https://docs.strapi.io/)
- [Docker Best Practices](https://docs.docker.com/develop/dev-best-practices/)
- [PostgreSQL Performance](https://www.postgresql.org/docs/current/performance-tips.html)

## 🤝 مشارکت

برای اضافه کردن قابلیت جدید:

1. Fork کردن repository
2. ایجاد branch جدید
3. افزودن function جدید
4. Test کردن
5. ارسال Pull Request

## 📞 پشتیبانی

مشکلی دارید؟
- Issue باز کنید در GitHub
- مستندات را مطالعه کنید
- لاگ‌ها را بررسی کنید

---

**ساخته شده با ❤️ برای IgniteStack**
