# 🚀 راهنمای سریع راه‌اندازی | Artemis API Quick Start

## نصب و راه‌اندازی اولیه | Initial Setup

### 1. نصب وابستگی‌ها | Install Dependencies
```bash
cd cms-middleware/apps/artemis-api
pnpm install
```

### 2. تنظیم متغیرهای محیطی | Configure Environment
```bash
# کپی فایل نمونه
cp .env.example .env

# ویرایش فایل .env
nano .env
```

**حداقل تنظیمات مورد نیاز:**
```env
DATABASE_URL=postgresql://artemis_user:your_password@localhost:5432/artemis
REDIS_HOST=localhost
REDIS_PORT=6379
JWT_SECRET=your-secret-key-min-32-chars
```

### 3. راه‌اندازی PostgreSQL (اوبونتو بومی | Native Ubuntu)
```bash
# نصب PostgreSQL
sudo apt update
sudo apt install postgresql postgresql-contrib

# ایجاد کاربر و دیتابیس
sudo -u postgres psql
CREATE DATABASE artemis;
CREATE USER artemis_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE artemis TO artemis_user;
\q
```

### 4. راه‌اندازی Redis
```bash
# نصب Redis
sudo apt install redis-server

# شروع سرویس
sudo systemctl start redis-server
sudo systemctl enable redis-server

# تست
redis-cli ping  # باید PONG برگرداند
```

### 5. اجرای Migration‌های دیتابیس
```bash
# تولید فایل‌های migration
pnpm db:generate

# اعمال migration‌ها
pnpm db:migrate
```

### 6. اعتبارسنجی راه‌اندازی | Validate Setup
```bash
pnpm validate
```

### 7. شروع سرور
```bash
# حالت توسعه (با hot-reload)
pnpm dev

# حالت production
pnpm start
```

سرور روی پورت **3100** راه‌اندازی می‌شود:
- Server: http://localhost:3100
- Health Check: http://localhost:3100/health
- Detailed Health: http://localhost:3100/health/detailed

---

## ویژگی‌های جدید | New Features

### ✨ 1. پشتیبانی Next.js App Router

**Server Component (بدون use client):**
```json
{
  "name": "ServerCard",
  "elements": [
    {
      "type": "container",
      "className": "p-4",
      "children": [
        { "type": "text", "content": "Static Content" }
      ]
    }
  ]
}
```

**Client Component (با use client اتوماتیک):**
```json
{
  "name": "InteractiveButton",
  "elements": [
    {
      "type": "button",
      "attributes": {
        "onClick": "() => handleClick()"
      },
      "children": []
    }
  ]
}
```

کد تولید شده شامل `'use client'` خواهد بود.

### 🎨 2. رجیستری کامپوننت‌های PixelStack

**استفاده از کامپوننت‌های سفارشی:**
```json
{
  "name": "PixelDemo",
  "elements": [
    {
      "type": "PixelButton",
      "attributes": {
        "variant": "primary",
        "size": "md",
        "pixelated": true,
        "glowEffect": true
      }
    },
    {
      "type": "PixelCard",
      "attributes": {
        "variant": "elevated",
        "padding": "lg",
        "pixelCorners": true
      }
    },
    {
      "type": "PixelHero",
      "attributes": {
        "title": "Welcome",
        "autoplay": true,
        "pixelTransition": true
      }
    }
  ]
}
```

**کامپوننت‌های موجود:**
- `PixelButton` - دکمه‌های پیکسلی با افکت‌های ویژه
- `PixelCard` - کارت‌های پیکسلی با گوشه‌های سفارشی
- `PixelHero` - بخش Hero با اسلایدر پیکسلی

### 🎨 3. Design Tokens → CSS Variables

**ارسال Design Tokens:**
```json
{
  "name": "ThemedComponent",
  "designTokens": {
    "colors": {
      "primary": "#3B82F6",
      "secondary": "#8B5CF6",
      "accent": "#F59E0B"
    },
    "spacing": {
      "base": 4
    },
    "borderRadius": {
      "md": "8px",
      "lg": "12px"
    },
    "shadows": {
      "md": "0 4px 6px rgba(0,0,0,0.1)"
    }
  },
  "elements": [...]
}
```

**خروجی (CSS Variables در کد):**
```css
/**
 * Design Tokens (CSS Variables)
 * :root {
 *   --color-primary: #3B82F6;
 *   --color-secondary: #8B5CF6;
 *   --spacing-base: 4px;
 *   --radius-md: 8px;
 * }
 */
```

### 🔄 4. Preview Endpoint با Hydration

**دریافت Preview با داده‌های Hydrated:**
```bash
# پیش‌نمایش کامپوننت ذخیره شده
curl http://localhost:3100/api/canvas/preview/component-id-123 \
  -H "X-API-Key: your-api-key"

# با داده‌های Saleor و Strapi
curl "http://localhost:3100/api/canvas/preview/component-id-123?includeSaleor=true&includeStrapi=true" \
  -H "X-API-Key: your-api-key"
```

**پیش‌نمایش زنده بدون ذخیره:**
```bash
curl -X POST http://localhost:3100/api/canvas/preview/live \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-api-key" \
  -d '{
    "elements": [...],
    "designTokens": {...},
    "framework": "nextjs",
    "typescript": true
  }'
```

**پاسخ Hydrated:**
```json
{
  "status": "success",
  "data": {
    "component": {
      "id": "123",
      "name": "MyComponent",
      "version": 1,
      "framework": "nextjs"
    },
    "canvas": {
      "elements": [...],
      "designTokens": {...}
    },
    "code": {
      "source": "'use client';\nimport { PixelButton } from '@/components/ui/pixel-button';\n...",
      "hasClientDirective": true,
      "cssVariables": {
        "--color-primary": "#3B82F6"
      }
    },
    "context": {
      "saleor": { "products": [...] },
      "strapi": { "content": [...] }
    },
    "preview": {
      "generatedAt": "2026-02-02T...",
      "cacheHit": false,
      "renderUrl": "/preview/render/123"
    }
  }
}
```

---

## 📡 API Endpoints

### Code Generation
```bash
# تولید کد
POST /api/codegen/generate
{
  "elements": [...],
  "framework": "nextjs",
  "typescript": true,
  "designTokens": {...}
}

# ذخیره کامپوننت
POST /api/codegen/components
{
  "name": "MyComponent",
  "canvasState": {...}
}

# ایجاد نسخه جدید
POST /api/codegen/components/:id/versions

# بازگشت به نسخه قبلی
POST /api/codegen/components/:id/rollback/:version
```

### Preview & Hydration
```bash
# پیش‌نمایش کامپوننت
GET /api/canvas/preview/:componentId
  ?includeSaleor=true
  &includeStrapi=true
  &designTokens={...}

# پیش‌نمایش زنده
POST /api/canvas/preview/live
```

### Health Check
```bash
# بررسی سلامت پایه
GET /health

# بررسی کامل (DB + Redis)
GET /health/detailed
```

---

## 🧪 تست و اعتبارسنجی | Testing

### اجرای تست‌های یکپارچه‌سازی
```bash
pnpm test:integration
```

### اعتبارسنجی راه‌اندازی
```bash
pnpm validate
```

خروجی:
```
🚀 ARTEMIS API - SETUP VALIDATION
============================================================
✅ Environment: DATABASE_URL is set
✅ Database: PostgreSQL connection successful
✅ Redis: Redis connection successful
✅ Registry: PixelButton registered
✅ Registry: PixelCard registered
✅ Registry: PixelHero registered
✅ Generator: Client directive detection works
✅ Generator: Component generation works
============================================================
✅ Passed: 25
❌ Failed: 0
⚠️  Warnings: 2
============================================================
```

---

## 🔧 دستورات مفید | Useful Commands

```bash
# توسعه
pnpm dev              # شروع با hot-reload
pnpm validate         # اعتبارسنجی راه‌اندازی
pnpm test            # اجرای تست‌ها

# دیتابیس
pnpm db:generate     # تولید migration
pnpm db:migrate      # اعمال migration
pnpm db:push         # push مستقیم schema (dev only)
pnpm db:studio       # باز کردن Drizzle Studio
pnpm db:drop         # حذف تمام جداول (خطرناک!)

# کیفیت کد
pnpm lint            # بررسی فرمت
pnpm format          # فرمت کردن کد
pnpm test:coverage   # گزارش coverage
```

---

## 📊 مانیتورینگ | Monitoring

### بررسی لاگ‌ها
```bash
# لاگ‌های مستقیم
tail -f logs/artemis-api.log

# لاگ‌های خطا
tail -f logs/artemis-api-error.log
```

### Health Check
```bash
# بررسی سریع
curl http://localhost:3100/health

# بررسی کامل با جزئیات
curl http://localhost:3100/health/detailed | jq
```

---

## 🐛 عیب‌یابی | Troubleshooting

### خطای اتصال به PostgreSQL
```bash
# بررسی وضعیت
sudo systemctl status postgresql

# شروع مجدد
sudo systemctl restart postgresql

# تست اتصال
psql -h localhost -U artemis_user -d artemis -c "SELECT 1"
```

### خطای اتصال به Redis
```bash
# بررسی وضعیت
sudo systemctl status redis-server

# تست
redis-cli ping

# شروع مجدد
sudo systemctl restart redis-server
```

### پورت مشغول است
```bash
# پیدا کردن process روی پورت 3100
lsof -i :3100

# کشتن process
kill -9 <PID>
```

---

## 📈 Performance Tips

1. **Connection Pooling**: Pool size = 20 برای PostgreSQL
2. **Redis Caching**: TTL پیش‌فرض = 1 ساعت
3. **Rate Limiting**: 
   - Global: 100 req/15min
   - Codegen: 20 req/min
4. **Code Generation**: Cache hit = ~10ms, Cache miss = ~200ms

---

## 🎯 Production Checklist

- [ ] `NODE_ENV=production` تنظیم شود
- [ ] `JWT_SECRET` قوی (حداقل 32 کاراکتر)
- [ ] PostgreSQL با SSL
- [ ] Redis با password
- [ ] Backup دیتابیس فعال باشد
- [ ] Reverse proxy (nginx/Traefik)
- [ ] HTTPS با گواهی معتبر
- [ ] Monitoring (Prometheus/Grafana)
- [ ] Log aggregation (ELK/Loki)
- [ ] Rate limits تست شوند

---

**🚀 موفق باشید! | Good Luck!**

برای سوالات بیشتر:
- Documentation: [README.md](./README.md)
- Integration Guide: [INTEGRATION-GUIDE.md](./INTEGRATION-GUIDE.md)
- API Reference: [API-REFERENCE.md](./API-REFERENCE.md)
