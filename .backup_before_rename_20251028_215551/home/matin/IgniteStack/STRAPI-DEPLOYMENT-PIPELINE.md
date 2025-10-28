# 🚀 Strapi Deployment Pipeline - جریان کار

## 📋 معماری جدید

```
IgniteStack/
├── strapi-fresh/              # ← نسخه اصلی (READ-ONLY)
│   ├── config/
│   ├── src/
│   ├── package.json
│   └── ...
│
├── strapi-deployments/        # ← نسخه‌های دیپلوی شده
│   ├── prod/                  # نسخه Production
│   │   ├── config/
│   │   ├── Dockerfile
│   │   ├── .env
│   │   └── ...
│   ├── dev/                   # نسخه Development
│   └── test/                  # نسخه Test
│
└── docker-compose.yml         # ← شامل تمام deploymentها
```

## 🎯 جریان کار (Workflow)

### ✅ مرحله 1: دانلود Strapi Fresh

```bash
./ignite-cli.sh
→ Option 17 (Strapi Manager)
→ Option 1 (Download Fresh Strapi)

# سوالات:
- نسخه: 5.6.0 (پیش‌فرض)
- TypeScript: yes

# نتیجه:
✅ strapi-fresh/ ایجاد شد
```

**توجه:** این نسخه فقط یکبار دانلود می‌شه و به عنوان **template** استفاده میشه.

### ✅ مرحله 2: ایجاد Deployment

```bash
./ignite-cli.sh
→ Option 17
→ Option 3 (Create New Deployment)

# سوالات:
- Deployment name: prod
- Configure for Docker: yes
- Add to docker-compose: yes
- Port: 1337

# عملیات:
1. کپی از strapi-fresh/ → strapi-deployments/prod/
2. ایجاد Dockerfile
3. ایجاد .env
4. کانفیگ database.ts, server.ts, admin.ts
5. اضافه کردن به docker-compose.yml
```

### ✅ مرحله 3: دیپلوی در Docker

```bash
./ignite-cli.sh
→ Option 17
→ Option 7 (Build & Start Deployment)

# سوالات:
- Deployment name: prod

# عملیات:
docker compose build strapi-prod
docker compose up -d strapi-prod

# دسترسی:
http://localhost:1337
```

## 📊 مثال کامل

### 1️⃣ ایجاد سه محیط مختلف

```bash
# Production (Port 1337)
Create Deployment → name: prod → port: 1337

# Development (Port 1338)  
Create Deployment → name: dev → port: 1338

# Test (Port 1339)
Create Deployment → name: test → port: 1339
```

### 2️⃣ ساختار نهایی

```
strapi-deployments/
├── prod/
│   ├── Dockerfile
│   ├── .env
│   └── config/
│       ├── database.ts
│       ├── server.ts
│       └── admin.ts
│
├── dev/
│   └── ... (همان ساختار)
│
└── test/
    └── ... (همان ساختار)
```

### 3️⃣ docker-compose.yml

```yaml
services:
  strapi-prod:
    build: ./strapi-deployments/prod
    ports:
      - "1337:1337"
    environment:
      - DATABASE_NAME=strapi_prod
  
  strapi-dev:
    build: ./strapi-deployments/dev
    ports:
      - "1338:1337"
    environment:
      - DATABASE_NAME=strapi_dev
  
  strapi-test:
    build: ./strapi-deployments/test
    ports:
      - "1339:1337"
    environment:
      - DATABASE_NAME=strapi_test
```

## 🔧 مدیریت Deployments

### نمایش لیست Deployments

```bash
Option 4 (List All Deployments)

# خروجی:
Deployments in ./strapi-deployments:
  prod
  dev
  test
```

### نصب Plugin در Deployment

```bash
Option 10 (Install Plugins)
→ Deployment name: prod

# نصب:
- @strapi/plugin-graphql
- @strapi/plugin-documentation
- @strapi/plugin-seo
- @strapi/plugin-i18n
```

### مشاهده Logs

```bash
Option 12 (View Logs)
→ Deployment name: prod

# خروجی:
docker logs -f ignitestack_strapi_prod
```

### Rebuild

```bash
Option 13 (Rebuild Deployment)
→ Deployment name: prod

# عملیات:
cd strapi-deployments/prod
npm run build
```

## 🔒 تولید کلیدهای امنیتی

```bash
Option 11 (Generate Security Keys)

# خروجی:
APP_KEYS=abc123...,xyz789...
ADMIN_JWT_SECRET=...
API_TOKEN_SALT=...
TRANSFER_TOKEN_SALT=...
JWT_SECRET=...

# کپی به:
strapi-deployments/prod/.env
```

## 🗑️ حذف Deployment

```bash
Option 9 (Remove Deployment)
→ Deployment name: test
→ Continue: yes
→ Delete files: yes

# عملیات:
1. docker compose down strapi-test
2. rm -rf strapi-deployments/test/
```

## 📦 مزایای این معماری

### ✅ جدایی نگرانی‌ها (Separation of Concerns)

- **strapi-fresh/**: نسخه اصلی بدون تغییر
- **strapi-deployments/**: نسخه‌های سفارشی شده

### ✅ چند محیط همزمان

- Production
- Development  
- Testing
- Staging

### ✅ ایزوله بودن

هر deployment:
- Database جداگانه
- Port جداگانه
- تنظیمات جداگانه
- Pluginهای جداگانه

### ✅ به‌روزرسانی آسان

```bash
# به‌روزرسانی strapi-fresh
Option 1 → Re-download: yes

# ایجاد deployment جدید با نسخه جدید
Option 3 → Create New Deployment
```

## 🔄 Update Workflow

### سناریو: به‌روزرسانی Strapi به نسخه جدید

```bash
# 1. دانلود نسخه جدید
Download Fresh Strapi → Version: 5.7.0

# 2. Backup deployment قدیمی
cp -r strapi-deployments/prod strapi-deployments/prod-backup

# 3. ایجاد deployment جدید
Create Deployment → name: prod-new

# 4. کپی تنظیمات
cp strapi-deployments/prod/.env strapi-deployments/prod-new/.env

# 5. تست
Build & Start → prod-new

# 6. اگر OK بود، جایگزینی
rm -rf strapi-deployments/prod
mv strapi-deployments/prod-new strapi-deployments/prod
```

## 📊 دستورات CLI

| عملیات | دستور |
|--------|--------|
| دانلود Fresh | Option 1 |
| چک وضعیت Fresh | Option 2 |
| ایجاد Deployment | Option 3 |
| لیست Deployments | Option 4 |
| کانفیگ Docker | Option 5 |
| اضافه به Compose | Option 6 |
| Build & Start | Option 7 |
| Stop | Option 8 |
| Remove | Option 9 |
| نصب Plugin | Option 10 |
| تولید Keys | Option 11 |
| مشاهده Logs | Option 12 |
| Rebuild | Option 13 |

## 🎓 Best Practices

### 1. همیشه از strapi-fresh کپی بگیر

```bash
# ✅ درست
Create Deployment → از strapi-fresh کپی میشه

# ❌ غلط  
مستقیم توی strapi-fresh تغییر ندهید!
```

### 2. نام‌گذاری معنادار

```bash
# ✅ خوب
prod, dev, test, staging

# ❌ بد
strapi1, strapi2, new, old
```

### 3. Backup قبل از Update

```bash
cp -r strapi-deployments/prod strapi-deployments/prod-$(date +%Y%m%d)
```

### 4. استفاده از .gitignore

```bash
# در .gitignore
strapi-deployments/*/node_modules/
strapi-deployments/*/.cache/
strapi-deployments/*/.tmp/
strapi-deployments/*/build/
strapi-deployments/*/.env.local
```

### 5. مدیریت Database

هر deployment باید database جداگانه داشته باشد:

```bash
# Production
DATABASE_NAME=strapi_prod

# Development
DATABASE_NAME=strapi_dev

# Test
DATABASE_NAME=strapi_test
```

## 🐛 عیب‌یابی

### مشکل: "Fresh Strapi not found"

```bash
# راه‌حل:
Option 1 → Download Fresh Strapi
```

### مشکل: "Deployment already exists"

```bash
# راه‌حل:
Option 9 → Remove old deployment
Option 3 → Create new deployment
```

### مشکل: "Port already in use"

```bash
# پیدا کردن process
lsof -i :1337

# تغییر port
Option 6 → Port: 1340
```

## 📈 آمار و ارقام

| متریک | مقدار |
|-------|-------|
| حجم strapi-fresh | ~150MB |
| حجم هر deployment | ~150MB |
| زمان کپی | ~10-30s |
| زمان build | ~2-5 دقیقه |
| حافظه runtime | ~200-500MB |

---

**ساخته شده برای IgniteStack 🔥**
