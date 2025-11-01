# 🎯 Strapi Manager CLI - Complete Redesign

## ✨ فلسفه جدید: Isolated Deployments با Traefik

### مشکل قبلی
CLI قبلی سعی می‌کرد فایل `docker-compose.yml` اصلی پروژه را دستکاری کند. این کار:
- ❌ **پرریسک** بود (احتمال خراب شدن فایل اصلی)
- ❌ **شکننده** بود (مارکرها و پارس کردن پیچیده)
- ❌ **غیرقابل اعتماد** بود (با هر تغییر در ساختار فایل اصلی خراب می‌شد)

### راه‌حل جدید: قانون طلایی 🏆

```
"CLI فقط داخل پوشه دیپلویمنت خودش کار می‌کند.
هیچ‌وقت به فایل‌های خارج از آن دست نمی‌زند."
```

## 🚀 تغییرات اصلی

### ۱. حذف توابع خطرناک
```bash
# ❌ REMOVED - این توابع دیگر وجود ندارند
strapi_add_to_docker_compose()     # جراحی قلب روی فایل اصلی!
strapi_remove_from_compose()        # پرریسک و شکننده
```

### ۲. افزودن تابع هوشمند Isolated Compose
```bash
# ✅ NEW - هر دیپلویمنت docker-compose.yml مجزای خودش را دارد
strapi_create_isolated_compose_file()
```

این تابع:
- ✅ یک `docker-compose.yml` کامل داخل پوشه دیپلویمنت می‌سازد
- ✅ برچسب‌های Traefik را خودکار اضافه می‌کند
- ✅ HTTPS با Let's Encrypt را تنظیم می‌کند
- ✅ هیچ وابستگی به فایل اصلی ندارد

### ۳. تابع Smart Deploy - All-in-One
```bash
# ✅ NEW - یک تابع، تمام کارها
strapi_smart_deploy()
```

این تابع به صورت خودکار:
1. ✅ چک می‌کند که strapi-fresh موجود باشد
2. ✅ اطلاعات را از کاربر می‌گیرد (نام، دامنه، پورت، دیتابیس)
3. ✅ دیپلویمنت را کپی می‌کند
4. ✅ فایل‌های کانفیگ را می‌سازد (.env با کلیدهای امن)
5. ✅ docker-compose.yml مجزا با Traefik می‌سازد
6. ✅ بیلد و دیپلوی می‌کند
7. ✅ Health check اجرا می‌کند

### ۴. توابع مدیریت Lifecycle
```bash
# ✅ NEW - مدیریت کامل دیپلویمنت‌ها
strapi_deployment_start()      # شروع
strapi_deployment_stop()       # توقف
strapi_deployment_restart()    # ریستارت
strapi_deployment_rebuild()    # بیلد مجدد
strapi_deployment_remove()     # حذف کامل
strapi_deployment_logs()       # مشاهده لاگ
strapi_deployment_status()     # وضعیت کامل
```

همه این توابع از `docker compose -f` استفاده می‌کنند و **فقط** داخل پوشه دیپلویمنت کار می‌کنند.

### ۵. Dockerfile بهبود یافته
```dockerfile
# ✅ IMPROVED - Multi-stage با BuildKit caching
# - Stage 1: Dependencies (cached aggressively)
# - Stage 2: Builder (build admin panel)
# - Stage 3: Runner (minimal production image)
```

مزایا:
- ⚡ **سریع‌تر**: BuildKit cache mounts
- 🔒 **امن‌تر**: Non-root user
- 📦 **کوچک‌تر**: Production dependencies only
- ✅ **قابل اعتماد**: Health checks built-in

### ۶. منوی کاملاً بازطراحی شده

#### قبل (۱۸ گزینه پیچیده):
```
1) Download Fresh
2) Check Status
3) Create Deployment
4) List Deployments
5) Configure
6) Add to compose  ← خطرناک!
7) Build & Start
8) Stop
9) Remove
...
```

#### بعد (۱۵ گزینه ساده):
```
🚀 SMART DEPLOY
  1) Create & Deploy (All-in-One) ← همه چیز یکجا!

Manage Existing
  2) List All
  3) View Status
  4) Start
  5) Stop
  6) Restart
  7) View Logs
  8) Rebuild
  9) Remove

Backup & Recovery
 10) Backup
 11) List Backups
 12) Rollback

Advanced
 13) Download Fresh
 14) Health Check
 15) Generate Keys
```

## 📂 ساختار یک دیپلویمنت

```
strapi-deployments/
├── my-blog/                          # نام دیپلویمنت
│   ├── docker-compose.yml            # ✨ مجزا و مستقل
│   ├── Dockerfile                    # بهینه شده
│   ├── .dockerignore
│   ├── .env                          # کلیدهای امن یونیک
│   ├── package.json                  # UUID یونیک
│   ├── config/
│   │   ├── database.ts               # کانفیگ PostgreSQL
│   │   ├── server.ts                 # پروکسی + Traefik
│   │   ├── admin.ts
│   │   └── middlewares.ts            # CORS
│   └── public/uploads/               # حفظ می‌شود
│
└── .backups/                         # بکاپ‌های خودکار
    ├── my-blog_20251101_120000/
    └── my-blog_20251101_150000/
```

## 🌐 مثال docker-compose.yml مجزا

```yaml
version: '3.8'

services:
  strapi:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: strapi_my-blog
    restart: unless-stopped
    
    env_file:
      - .env
    
    ports:
      - "3001:1337"
    
    networks:
      - ignitestack-network
    
    labels:
      # Traefik Configuration
      - "traefik.enable=true"
      
      # HTTPS Router با Let's Encrypt
      - "traefik.http.routers.strapi-my-blog-secure.rule=Host(`blog.example.com`)"
      - "traefik.http.routers.strapi-my-blog-secure.entrypoints=websecure"
      - "traefik.http.routers.strapi-my-blog-secure.tls=true"
      - "traefik.http.routers.strapi-my-blog-secure.tls.certresolver=letsencrypt"
      
      # Service Config
      - "traefik.http.services.strapi-my-blog.loadbalancer.server.port=1337"

networks:
  ignitestack-network:
    external: true
```

## 🎯 نحوه استفاده

### سناریو ۱: دیپلوی سریع (Recommended)
```bash
./strapi-cli.sh
# انتخاب گزینه 1: Smart Deploy
# جواب دادن به چند سوال ساده
# تمام! ✅
```

### سناریو ۲: مدیریت دیپلویمنت موجود
```bash
# لیست
./strapi-cli.sh → گزینه 2

# استارت
./strapi-cli.sh → گزینه 4 → انتخاب دیپلویمنت

# مشاهده لاگ
./strapi-cli.sh → گزینه 7 → انتخاب دیپلویمنت

# ریستارت
./strapi-cli.sh → گزینه 6 → انتخاب دیپلویمنت
```

### سناریو ۳: مدیریت دستی (Advanced)
```bash
# رفتن به پوشه دیپلویمنت
cd strapi-deployments/my-blog

# استفاده مستقیم از docker compose
docker compose up -d
docker compose logs -f
docker compose restart
docker compose down
```

## 🔐 امنیت

### کلیدهای یونیک برای هر دیپلویمنت
هر دیپلویمنت کلیدهای امنیتی منحصر به فرد دارد که خودکار تولید می‌شوند:

```bash
# در .env هر دیپلویمنت:
APP_KEYS=<32-char-random>,<32-char-random>,<32-char-random>,<32-char-random>
ADMIN_JWT_SECRET=<32-char-random>
API_TOKEN_SALT=<32-char-random>
TRANSFER_TOKEN_SALT=<32-char-random>
JWT_SECRET=<32-char-random>
DEPLOYMENT_ID=<uuid-v4>
```

## 🚦 مزایای رویکرد جدید

### ✅ ایزوله و ایمن
- هر دیپلویمنت کاملاً مستقل است
- خرابی یک دیپلویمنت به بقیه آسیب نمی‌زند
- فایل docker-compose.yml اصلی دست نخورده باقی می‌ماند

### ✅ مقیاس‌پذیر
```bash
# چند دیپلویمنت به راحتی:
strapi-deployments/
├── blog/          # blog.example.com
├── shop/          # shop.example.com
├── api/           # api.example.com
└── dev/           # dev.example.com
```

### ✅ قابل پورت
```bash
# انتقال دیپلویمنت به سرور دیگر:
tar -czf my-blog.tar.gz strapi-deployments/my-blog
scp my-blog.tar.gz user@newserver:/path/
# باز کردن و اجرا → همین!
```

### ✅ Traefik-Ready
- HTTPS خودکار با Let's Encrypt
- مسیریابی بر اساس دامنه
- بدون نیاز به nginx اضافی

### ✅ Development-Friendly
```bash
# در .env دیپلویمنت:
NODE_ENV=development

# این باعث میشه:
# - Hot-reload فعال شود
# - Volume mounting برای کد تغییر کند
# - Debug logs فعال شود
```

## 🔄 مهاجرت از نسخه قدیم

اگر دیپلویمنت‌های قدیمی دارید که در docker-compose.yml اصلی هستند:

1. از CLI برای ساخت دیپلویمنت جدید استفاده کنید
2. داده‌های قدیمی را کپی کنید:
   ```bash
   cp -r old-strapi/public/uploads new-deployment/public/uploads
   cp old-strapi/.env new-deployment/.env  # ویرایش کنید
   ```
3. دیپلویمنت جدید را تست کنید
4. دیپلویمنت قدیمی را حذف کنید

## 📝 نکات مهم

### ⚠️ Network خارجی
همه دیپلویمنت‌ها به `ignitestack-network` متصل می‌شوند که باید از قبل ساخته شده باشد:

```bash
docker network create ignitestack-network
```

### ⚠️ PostgreSQL مشترک
همه دیپلویمنت‌ها از یک PostgreSQL مشترک استفاده می‌کنند، اما **دیتابیس‌های جداگانه**:
- `my-blog` → دیتابیس: `strapi_my-blog`
- `shop` → دیتابیس: `strapi_shop`

### ⚠️ Traefik باید اجرا باشد
قبل از دیپلوی، مطمئن شوید Traefik در حال اجراست:

```bash
docker ps | grep traefik
```

## 🎉 نتیجه

این CLI حالا:
- ✅ **ساده‌تر**: یک دکمه برای همه چیز
- ✅ **امن‌تر**: بدون دستکاری فایل اصلی
- ✅ **قدرتمندتر**: Traefik + HTTPS + مقیاس‌پذیری
- ✅ **سریع‌تر**: BuildKit caching
- ✅ **حرفه‌ای‌تر**: Production-ready

**تمرکز بر تجربه کاربری عالی! 🚀**
