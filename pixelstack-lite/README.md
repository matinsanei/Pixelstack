# PixelStack Lite — توضیحات پروژه

## چرا PixelStack Lite؟

پروژه اصلی PixelStack Enterprise یک پلتفرم DXP (Digital Experience Platform) کامل و enterprise-grade هست که از چندین کانتینر Docker جداگانه تشکیل شده:

- **Custom API** — سرور اصلی بک‌اند (Express/TypeScript)
- **Web Frontend** — فرانت‌اند فروشگاه (Next.js 16)
- **Strapi CMS** — سیستم مدیریت محتوا
- **Artemis API** — پلتفرم توسعه کامپوننت‌های بصری
- **Admin Panel** — پنل مدیریت (React/Vite)
- **PostgreSQL + Redis + MinIO + NGINX + Traefik + ...** — زیرساخت

**مشکل:** این پلتفرم برای کسی که هیچ تجربه برنامه‌نویسی نداره خیلی پیچیده‌ست. هر سرویس یه کانتینر جدا داره، کانفیگ‌ها جداگانه‌ست، و راه‌اندازی اولیه نیاز به دانش فنی داره.

**راه‌حل:** PixelStack Lite — همه چیز توی **یک کانتینر واحد**.

---

## وضعیت فعلی

### ساختار پروژه
```
pixelstack-lite/
├── packages/
│   ├── api/          ✅ بیلد و ران میشه (SQLite + Redis)
│   ├── artemis/      ✅ بیلد میشه و تمیز شده
│   ├── web/          📋 کپی شده، نیاز به آداپت
│   ├── cms/          ✅ بیلد و ران میشه (SQLite)
│   └── admin/        📋 کپی شده، نیاز به آداپت
├── config/           ✅ nginx.conf, postgresql.conf, redis.conf
├── scripts/          ✅ entrypoint.sh
├── Dockerfile        ✅ multi-stage Alpine build
├── docker-compose.yml ✅ single service
├── supervisord.conf  ✅ 9 processes
├── start.sh          ✅ اسکریپت راه‌اندازی محلی
└── .env              ✅ محیط محلی
```

### آنچه انجام شده

#### 1. Custom API (بک‌اند)
- از `platform/apps/api` کپی شد
- **SQLite** جایگزین PostgreSQL شد (نیاز به کانتینر جدا نیست)
- `drizzle.ts` بازنویسی شد برای better-sqlite3
- `schema.ts` از pg-core به sqlite-core تبدیل شد (19 جدول)
- **حذف شده:** OpenTelemetry, prom-client, smsir-js, google-auth-library
- **Redis** از Sentinel mode به direct connection تغییر کرد
- SMS و OAuth سرویس‌ها stub شدند
- Payment service stub شد (کامرس نیاز نیست)
- **وضعیت: بیلد و ران میشه** ✅

#### 2. Artemis API
- از `cms-middleware/apps/artemis-api` کپی شد
- **سنگینی حذف شده:** Monaco editor, Canvas/Konva, WebGL, WebSocket, 3D libs
- **۷۰+ پکیج** از node_modules حذف شد
- فقط **delivery pipeline** باقی مونده (سرو کامپوننت‌ها از vault)
- فایل‌سیستم vault برای ذخیره کد کامپوننت‌ها
- **وضعیت: بیلد میشه** ✅

#### 3. Web Frontend (Next.js)
- از `platform/apps/web` کپی شد
- `next.config.ts` آداپت شد (localhost URLs)
- Bundle analyzer حذف شد
- **وضعیت: کپی شده، هنوز test نشده**

#### 4. Strapi CMS
- از `cms-enterprise` کپی شد
- **SQLite** جایگزین PostgreSQL شد (`better-sqlite3` اضافه شد)
- `database.js` بازنویسی شد برای SQLite
- `admin.js` ساده‌سازی شد (بدون cookie domain)
- `server.js` ساده‌سازی شد (HTTP local)
- Upload provider به `local` تغییر کرد (بدون MinIO)
- `.env` با کلیدهای dev ساخته شد
- **وضعیت: بیلد و ران میشه** ✅

#### 5. Admin Panel
- از `platform/apps/admin-vip` کپی شد
- `.env` با localhost URLs ساخته شد
- **وضعیت: کپی شده، هنوز test نشده**

---

## معماری هدف

### حالت فعلی (Enterprise)
```
Browser → Traefik → HAProxy → Varnish → NGINX → Next.js
                                                    ↓
                                             Custom API (:3000)
                                             ↙         ↘
                                       Strapi CMS    Saleor GraphQL
```
**۱۰+ کانتینر** | **۸GB+ حجم** | **نیاز به دانش فنی**

### حالت Lite (هدف)
```
Browser → :80 → NGINX (reverse proxy)
                  ├─ / → Next.js (:3001)
                  ├─ /api → Custom API (:3000)
                  ├─ /cms → Strapi CMS (:1337)
                  ├─ /admin → Admin Panel (:4029)
                  ├─ /artemis → Artemis API (:3100)
                  └─ /media → MinIO S3 (:9000)

داخل کانتینر:
  - SQLite (فایل، نیاز به PG نیست)
  - Redis (کش)
  - MinIO (آپلود فایل)
  - supervisord (مدیریت پروسه‌ها)
```
**۱ کانتینر** | **~۱GB حجم** | **docker compose up** ✅

---

## چیا حذف شد و چرا

| چی حذف شد | چرا |
|-----------|------|
| Saleor Commerce | کامرس نیاز نیست |
| OpenTelemetry | مانیتورینگ enterprise سبک‌تر شد |
| Prometheus/Grafana | metricهای ساده کافیه |
| Redis Sentinel | یه Redis ساده کافیه |
| PgBouncer | SQLite نیاز به connection pool نداره |
| Monaco Editor | ویژوال ادیتور لازم نیست |
| WebGL/3D Canvas | رندرینگ ۳D لازم نیست |
| WebSocket HMR | Hot reload فقط برای dev |
| SMS/OAuth | در حالت lite غیرفعال |
| Payment Gateway | کامرس نیست |

---

## مراحل بعدی

1. ~~**Strapi CMS** — اتصال به SQLite~~ ✅ انجام شد
2. **Web Frontend** — آداپت برای SQLite (مثلاً صفحات product از Strapi بیای نه Saleor)
3. **Admin Panel** — تست و آداپت
4. **Docker Build** — بیلد کانتینر واحد
5. **تست end-to-end** — همه سرویس‌ها با هم
6. **UI Optimization** — بهینه‌سازی ظاهر

---

## راه‌اندازی محلی (بدون Docker)

### پیش‌نیازها
- Node.js >= 22
- pnpm >= 9
- Redis (localhost:6379)

### اجرا
```bash
# نصب dependencies
pnpm install

# اجرای همه سرویس‌ها
./start.sh

# یا جداگانه:
pnpm dev:api      # Custom API → http://localhost:3000
pnpm dev:cms      # Strapi CMS → http://localhost:1337
pnpm dev:artemis  # Artemis API → http://localhost:3100
```

### دستورات مدیریتی
```bash
./start.sh status    # وضعیت سرویس‌ها
./start.sh stop      # توقف همه
./start.sh restart   # ری‌استارت
./start.sh logs api  # لاگ API
```

### دیتابیس‌ها
- **Custom API**: `packages/api/data/pixelstack.db` (SQLite, 19 جدول)
- **Strapi CMS**: `packages/cms/data/../data/strapi.db` (SQLite, جداول Strapi)
- **Redis**: localhost:6379 (کش)

---

## فلسفه

> **"یه نفر که هیچی از برنامه‌نویسی بلده بتونه با یه دستور `docker compose up` پلتفرمش بالا بیاد."**

PixelStack Lite یه **لایت‌ورژن** از PixelStack Enterprise هست. هدفش اینه که همون قابلیت‌های اصلی (CMS, وب‌سایت, بک‌اند, کامپوننت‌های بصری) رو با **حداقل پیچیدگی** ارائه بده.

- **یک کانتینر** به جای ده‌ها کانتینر
- **SQLite** به جای PostgreSQL (بدون نیاز به دیتابیس جدا)
- **Supervisord** به جای Docker Compose چند-سریسی
- **Nginx** به جای Traefik + HAProxy + Varnish
