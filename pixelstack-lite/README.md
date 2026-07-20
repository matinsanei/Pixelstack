# PixelStack Lite

**All-in-one Digital Experience Platform — Single Docker Container**

PixelStack Lite یک پلتفرم تجربه دیجیتال کامل است که تمام سرویس‌ها را در **یک کانتینر Docker** اجرا می‌کند. هدف: یک نفر `docker compose up` بزنه و یک فروشگاه اینترنتی کامل داشته باشه.

---

## معماری

```
Browser → Traefik (TLS) → Nginx → Web Frontend (:3001)
                                       ↓
                               Custom API (:3000)
                               ↙         ↘
                         Strapi CMS    (Local DB)
                         (:1337)       PostgreSQL
                               ↘         ↙
                          Layout Enrichment
                               ↓
                        Artemis API (غیرفعال — سرور جدا)
```

### سرویس‌ها (9 سرویس فعال)

| سرویس | پورت | Runtime | توضیح |
|-------|------|---------|-------|
| PostgreSQL 16 | 5432 | apt | دو دیتابیس: `pixelstack_db` + `strapi_core_db` |
| Redis | 6379 | apt | کش |
| MinIO S3 | 9000 | binary | آپلود فایل |
| Nginx | 80 | apt | Reverse proxy، مسیریابی ساب‌دامین |
| Traefik | 443 | binary | TLS termination |
| Custom API | 3000 | Node.js | API Gateway + Business Logic |
| Strapi CMS | 1337 | Node.js | مدیریت محتوا و محصولات |
| Web Frontend | 3001 | Next.js | فروشگاه اینترنتی |
| Admin Panel | 4028 | Vite | پنل مدیریتی |

### سرویس‌های غیرفعال (غیرفعال شده — سرور جدا)

| سرویس | وضعیت | دلیل |
|-------|--------|------|
| Artemis API | 🔴 غیرفعال | روی سرور جداگانه اجرا می‌شه (امنیت بیشتر) |
| Artemis Frontend | 🔴 غیرفعال | روی سرور جداگانه اجرا می‌شه |

> Artemis کاملاً از Docker حذف نشده — فقط کامنت شده. اگر بخوای برگردونی، کافیه `#` ها رو برداری.

---

## ساب‌دامین‌ها

| ساب‌دامین | سرویس |
|-----------|-------|
| `pixelstack.cloud` | Web Frontend |
| `api.pixelstack.cloud` | Custom API |
| `cms.pixelstack.cloud` | Strapi CMS |
| `admin.pixelstack.cloud` | Admin Panel |
| `media.pixelstack.cloud` | MinIO S3 |

---

## بک‌اند — Saleor-free

پس از حذف کامل Saleor، تمام داده‌های کامرس از این منابع تأمین می‌شن:

| منبع | داده |
|------|------|
| **Strapi CMS** | محصولات، دسته‌بندی‌ها، صفحات CMS، بلاک‌ها |
| **PostgreSQL محلی** | کاربران، سفارشات، سبد خرید، نظرات، کیف پول |
| **Redis** | کش ( layouts، products، sessions ) |

### سرویس‌های بک‌اند

| سرویس | قبل (Enterprise) | بعد (Lite) |
|-------|-------------------|------------|
| `productsSearch` | Saleor materialized views | Strapi REST API |
| `productDetails` | Saleor materialized views | Strapi REST API |
| `search` | Saleor full-text search | Strapi REST API |
| `filters` | Saleor materialized views | Strapi REST API |
| `recommendations` | Saleor GraphQL | Strapi REST API |
| `seo` | Saleor GraphQL | Strapi REST API |
| `compareProducts` | Saleor DB direct | Strapi REST API |
| `cart service` | Saleor GraphQL checkout | PostgreSQL محلی |
| `admin services` | Saleor GraphQL analytics | Mock data |
| `auth-confirm` | Saleor GraphQL | PostgreSQL محلی |
| `productMetadata` | Saleor GraphQL sync | Strapi sync |
| `layout` | Strapi + Saleor enrichment | Strapi فقط |

---

## استرپی CMS

### Content Type ها

| Content Type | فیلدهای کلیدی |
|-------------|---------------|
| **Product** | name, slug, price, originalPrice, stock, category, variants, attributes, media, thumbnail |
| **Category** | name, slug, order, image |
| **Page** | title, slug, layout (dynamic zone) |

### Component ها (22 تا)

| Component | نوع |
|-----------|-----|
| HeroCarousel, HeroGrid | اسلایدر هیرو |
| FeaturedProducts, NewProducts | لیست محصولات |
| HotDeals, DailyDeal | تخفیف‌ها |
| BrandSlider | اسلایدر برند |
| CardShowcase, CategoryShowcase | نمایش کارتی |
| PromotionalBanner | بنر تبلیغاتی |
| Marquee | متن متحرک |
| IconGrid, IconItem | گرید آیکون |
| BlogSection | بلاگ |
| ArtemisBlock | بلاک آرتمیس (غیرفعال) |
| ProductReference | رفرنس محصول |
| Variant, Attribute | واریانت و ویژگی محصول |

---

## صفحات فرانت‌اند

| صفحه | URL | وضعیت |
|------|-----|-------|
| صفحه اصلی | `/` | ✅ CMS-driven layout |
| محصولات | `/en/products` | ✅ لیست + فیلتر + سورت |
| جزئیات محصول | `/en/product/{slug}` | ✅ گالری + واریانت + ریویو |
| سبد خرید | `/en/cart` | ✅ CRUD کامل |
| چکاوت | `/en/checkout/payment` | ✅ پرداخت |
| دسته‌بندی‌ها | `/en/categories` | ✅ بنتو گرید |
| مقایسه | `/en/compare` | ✅ مقایسه محصولات |
| بلاگ | `/en/blog` | ✅ CMS-driven |
| داشبورد | `/en/dashboard` | ✅ پروفایل کاربر |

---

## امنیت دیتابیس

| ویژگی | جزئیات |
|-------|--------|
| **Auth** | scram-sha-256 (نه trust) |
| **WAL Archiving** | فعال — point-in-time recovery |
| **Backups** | خودکار هر روز ساعت 2:00 AM |
| **تاریخچه بک‌اپ** | ۳۰ روز نگهداری |
| **SHA-256** | هر بک‌اپ checksum داره |
| **Host Volume** | `/var/lib/pixelstack-backups` — خارج از کانتینر |
| **Slow Query Log** | کوئری‌های بیش از ۱ ثانیه لاگ می‌شه |

### دستورات بک‌اپ

```bash
# بک‌اپ کامل
docker exec pixelstack-lite /app/scripts/backup.sh full 30

# لیست بک‌اپ‌ها
docker exec pixelstack-lite /app/scripts/restore.sh list

# بررسی سلامت بک‌اپ
docker exec pixelstack-lite /app/scripts/restore.sh verify /app/data/backups/full_XXX.sql.gz

# ریستور
docker exec pixelstack-lite /app/scripts/restore.sh /app/data/backups/full_XXX.sql.gz

# خروجی CSV
docker exec pixelstack-lite /app/scripts/export-data.sh csv /app/data/exports
```

---

## اجرای محلی (بدون Docker)

```bash
cd pixelstack-lite
pnpm install
pnpm dev:api       # Custom API → :3000
pnpm dev:web       # Web Frontend → :3001
pnpm dev:cms       # Strapi CMS → :1337
```

پیش‌نیازها: Node.js >= 22, pnpm >= 9, PostgreSQL (localhost:5432), Redis (localhost:6379).

---

## تاریخچه کامیت‌ها

| کامیت | توضیح |
|-------|-------|
| `2dc52c2` | ناوبار Enterprise، صفحات کامرس، API روت‌ها، اسکیمای Strapi |
| `e77194a` | حذف کامل Saleor، جایگزینی با Strapi REST + PostgreSQL محلی |
| `65ddc6f` | اسکیمای CMS، امنیت دیتابیس، سیستم بک‌اپ، صفحات کامرس فرانت‌اند |
| `cbecf81` | Strapi preview + پنل تنظیمات + فیکس کارت + CSP |
| `f1ab10d` | پنل مدیریتی + CLI بک‌اپ + راه‌اندازی اولیه |

---

## تفاوت با Enterprise

| جنبه | Enterprise | Lite |
|------|-----------|------|
| **دیتابیس** | PostgreSQL multi-container | PostgreSQL 16 embedded |
| **کش** | Redis Sentinel | Redis مستقیم |
| **فایل‌ها** | MinIO multi-container | MinIO embedded |
| **Process Mgmt** | Docker Compose (multi-service) | supervisord (multi-process) |
| **Proxy** | Traefik → HAProxy → Varnish → NGINX | Nginx (ساب‌دامین) |
| **Commerce** | Saleor GraphQL | Strapi CMS + PostgreSQL محلی |
| **نظارت** | OpenTelemetry + Jaeger | حذف شده |
| **CMS** | Strapi 5.49 | Strapi 5.50.2 |
| **آرتمیس** | فعال | غیرفعال (سرور جدا) |

---

## محیط اجرا

### Docker

```bash
docker compose up -d --build          # بیلد + استارت
docker compose down                   # توقف
docker exec pixelstack-lite supervisorctl status    # وضعیت سرویس‌ها
docker exec pixelstack-lite supervisorctl restart custom-api  # ری‌استارت یک سرویس
docker exec pixelstack-lite tail -f /var/log/custom-api.log   # استریم لاگ‌ها
```

### لاگ‌ها

```bash
docker exec pixelstack-lite tail -f /var/log/custom-api.log
docker exec pixelstack-lite tail -f /var/log/custom-api-err.log
docker exec pixelstack-lite tail -f /var/log/strapi.log
docker exec pixelstack-lite tail -f /var/log/strapi-err.log
```

### پاک کردن کش

```bash
docker exec pixelstack-lite redis-cli FLUSHALL
docker exec pixelstack-lite supervisorctl restart custom-api
```
