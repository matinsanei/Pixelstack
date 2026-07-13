# PixelStack — حداقل سخت‌افزار مورد نیاز

> راهنمای انتخاب سرور برای ۱۰ کاربر همزمان (حداقل پیکربندی)

---

## فهرست

1. [خلاصه مقایسه‌ای](#۱-خلاصه-مقایسه‌ای)
2. [PixelStack Lite — حداقل پیکربندی](#۲-pixelstack-lite--حداقل-پیکربندی)
3. [Enterprise بدون کامرس — حداقل پیکربندی](#۳-enterprise-بدون-کامرس--حداقل-پیکربندی)
4. [Enterprise با کامرس (Saleor) — حداقل پیکربندی](#۴-enterprise-با-کامرس-saleor--حداقل-پیکربندی)
5. [نوع سرور: VPS / اختصاصی / اشتراکی](#۵-نوع-سرور)
6. [سیستم‌عامل](#۶-سیستم‌عامل)
7. [فضای دیسک](#۷-فضای-دیسک)
8. [تنظیم .env.resources برای هر سطح](#۸-تنظیم-envresources-برای-هر-سطح)
9. [دستورات راه‌اندازی سریع](#۹-دستورات-راه‌اندازی-سریع)
10. [یادداشت‌های مقیاس‌پذیری](#۱۰-یادداشت‌های-مقیاس‌پذیری)

---

## ۱. خلاصه مقایسه‌ای

| ویژگی | Lite | Enterprise (بدون کامرس) | Enterprise (با کامرس) |
|--------|------|------------------------|----------------------|
| **تعداد سرویس‌ها** | ۱ کانتینر | ۱۱ کانتینر | ۱۶ کانتینر |
| **حداقل RAM** | ۴ GB | ۸ GB | ۱۶ GB |
| **RAM پیشنهادی** | ۸ GB | ۱۶ GB | ۳۲ GB |
| **حداقل CPU** | ۲ هسته | ۴ هسته | ۶ هسته |
| **CPU پیشنهادی** | ۴ هسته | ۸ هسته | ۱۲ هسته |
| **حداقل دیسک** | ۲۰ GB SSD | ۵۰ GB SSD | ۸۰ GB SSD |
| **دیسک پیشنهادی** | ۵۰ GB SSD | ۱۰۰ GB SSD | ۲۰۰ GB SSD |
| **PostgreSQL** | ۱ نمونه (shared) | ۱ نمونه | ۲ نمونه (PixelStack + Saleor) |
| **Redis** | ۱ نمونه (shared) | ۱ نeginه | ۲ نمونه |
| **Varnish Cache** | ندارد | ندارد | ندارد (اختیاری) |
| **ClickHouse** | ندارد | ندارد | ندارد |
| **Monitoring** | ندارد | ندارد | ندارد |
| **Saleor Commerce** | ندارد | ندارد | دارد |
| **HA / Failover** | ندارد | ندارد | ندارد |
| **هزینه VPS تقریبی/ماه** | $10-20 | $20-40 | $40-80 |
| **پیچیدگی نگهداری** | خیلی کم | متوسط | متوسط-زیاد |

---

## ۲. PixelStack Lite — حداقل پیکربندی

**بهترین انتخاب برای:** ۱۰ کاربر، بدون نیاز به کامرس، ساده‌ترین راه‌اندازی

### معماری

```
Browser → :80 → Nginx (subdomain routing)
                 ├─ pixelstack.cloud → Web Frontend (:3001)
                 ├─ api.pixelstack.cloud → Custom API (:3000)
                 ├─ cms.pixelstack.cloud → Strapi CMS (:1337)
                 ├─ admin.pixelstack.cloud → Admin Panel (:4028)
                 ├─ artemis.pixelstack.cloud → Artemis (:3100/:4029)
                 └─ media.pixelstack.cloud → MinIO S3 (:9000)
```

**همه چیز در یک کانتینر واحد** — اجرا شده توسط `supervisord`

### حداقل سخت‌افزار

| منبع | حداقل | پیشنهادی |
|------|-------|----------|
| **RAM** | ۴ GB | ۸ GB |
| **CPU** | ۲ هسته | ۴ هسته |
| **دیسک** | ۲۰ GB SSD | ۵۰ GB SSD |
| **پهنای باند** | ۱۰۰ Mbps | ۱ Gbps |

### مصرف RAM هر سرویس داخل کانتینر

| سرویس | RAM مصرفی | توضیح |
|-------|-----------|-------|
| OS + Node.js | ~300 MB | سیستم‌عامل و runtime |
| PostgreSQL 16 | ~128 MB | shared_buffers=64MB |
| Redis | ~32 MB | maxmemory=32MB |
| MinIO S3 | ~64 MB | ذخیره فایل‌ها |
| Nginx | ~32 MB | reverse proxy |
| Traefik | ~32 MB | TLS termination |
| Custom API | ~256 MB | Node.js تک‌پروسه |
| Web Frontend (Next.js) | ~512 MB | standalone mode |
| Strapi CMS | ~512 MB | شامل sharp/image processing |
| Artemis API | ~128 MB | tsx runtime |
| Admin + Artemis Frontend | ~64 MB | static serve |
| **مجموع** | **~2.1 GB** | |
| **حاشیه امنیت** | **~1.9 GB** | برای burst traffic |
| **کل نیاز** | **~4 GB** | |

### پیکربندی Docker

```yaml
# pixelstack-lite/docker-compose.yml
deploy:
  resources:
    limits:
      memory: 4G
      cpus: "4"
    reservations:
      memory: 2G
      cpus: "2"
```

### نکات مهم

- **بدون Varnish** — کش HTTP ندارد، برای ۱۰ کاربر کافی است
- **بدون HAProxy** — ترافیک مستقیم از Nginx
- **بدون PG replicas** — یک PostgreSQL کافی است
- **بدون Redis Sentinel** — یک Redis کافی است
- **بدون Saleor** — کامرس حذف شده
- **بدون Monitoring** — Jaeger/Prometheus حذف شده
- **بدون ClickHouse** — analytics حذف شده

---

## ۳. Enterprise بدون کامرس — حداقل پیکربندی

**بهترین انتخاب برای:** ۱۰ کاربر، CMS + فروشگاه بدون سیستم کامرس جداگانه

### معماری

```
Browser → Traefik → Nginx → Web Frontend (Next.js :3001)
                                  ↓
                           Custom API (:3000)
                           ↙         ↘
                     Strapi CMS    Artemis API
                           ↘         ↙
                     Layout Enrichment
```

### حداقل سخت‌افزار

| منبع | حداقل | پیشنهادی |
|------|-------|----------|
| **RAM** | ۸ GB | ۱۶ GB |
| **CPU** | ۴ هسته | ۸ هسته |
| **دیسک** | ۵۰ GB SSD | ۱۰۰ GB SSD |
| **پهنای باند** | ۱۰۰ Mbps | ۱ Gbps |

### سرویس‌های فعال (۱۱ کانتینر)

| سرویس | RAM Limit | RAM Reserve | CPU Limit | CPU Reserve | پورت |
|-------|-----------|-------------|-----------|-------------|------|
| Traefik | 128 MB | 32 MB | 0.5 | 0.1 | 80, 443 |
| Nginx Static | 256 MB | 128 MB | 0.5 | 0.1 | internal |
| PostgreSQL Primary | 512 MB | 256 MB | 0.5 | 0.25 | 5432 |
| Redis Master | 128 MB | 32 MB | 0.25 | 0.1 | 6379 |
| Custom API | 384 MB | 96 MB | 1.0 | 0.5 | 3000 |
| Web Frontend (Next.js + PM2) | 1 GB | 512 MB | 2.0 | 1.0 | 3001 |
| Strapi CMS | 512 MB | 256 MB | 1.0 | 0.5 | 1337 |
| Artemis API | 128 MB | 64 MB | 0.5 | 0.25 | 3100 |
| Admin Panel (Nginx) | 64 MB | 32 MB | 0.1 | 0.05 | 4028 |
| Artemis Frontend | 64 MB | 32 MB | 0.1 | 0.05 | 4029 |
| MinIO (1 node) | 128 MB | 32 MB | 0.25 | 0.1 | 9000 |
| **مجموع** | **~3.3 GB** | **~1.4 GB** | **~6.3** | **~3.0** | |

### سرویس‌های حذف شده (از Enterprise کامل)

| سرویس | RAM صرفه‌جویی | CPU صرفه‌جویی | دلیل حذف |
|-------|--------------|--------------|----------|
| Varnish Cache | 2-12 GB | 3-8 | برای ۱۰ کاربر ضروری نیست |
| HAProxy | 864 MB | 1.7 | Traefik کافی است |
| Nginx (enterprise) | 736 MB | 1.7 | Nginx static جایگزین |
| Authelia | 128 MB | 0.2 | SSO برای ۱۰ کاربر لازم نیست |
| PG Replica 1 | 640 MB | 0.4 | تک‌نمونه کافی |
| PG Replica 2 | 640 MB | 0.4 | تک‌نمونه کافی |
| PgBouncer | 128 MB | 0.1 | اتصال مستقیم برای ۱۰ کاربر کافی |
| Redis Replica 1 | 256 MB | 0.2 | تک‌نمونه کافی |
| Redis Replica 2 | 256 MB | 0.2 | تک‌نمونه کافی |
| Redis Sentinel x3 | 96 MB | 0.2 | failover برای ۱۰ کاربر لازم نیست |
| ClickHouse x2 | 1 GB | 1.0 | analytics اختیاری |
| MinIO LB | 64 MB | 0.1 | تک‌نود کافی |
| Jaeger | 256 MB | 0.4 | OTEL اختیاری |
| Prometheus | 384 MB | 0.4 | monitoring اختیاری |
| Grafana | 128 MB | 0.2 | monitoring اختیاری |
| exporters x5 | 208 MB | 0.4 | monitoring اختیاری |
| Alertmanager | 64 MB | 0.1 | monitoring اختیاری |
| pgAdmin | 128 MB | 0.2 | admin اختیاری |
| Redis Commander | 32 MB | 0.1 | admin اختیاری |
| PG Backup | 128 MB | 0.2 | backup اختیاری |
| Nexus/Verdaccio | 256 MB | 0.4 | registry اختیاری |
| Ops Center | 128 MB | 0.2 | monitoring اختیاری |
| Mailpit | 32 MB | 0.1 | email dev اختیاری |
| **مجموع صرفه‌جویی** | **~9.5 GB** | **~16.3** | |

---

## ۴. Enterprise با کامرس (Saleor) — حداقل پیکربندی

**بهترین انتخاب برای:** ۱۰ کاربر، فروشگاه آنلاین کامل با سیستم پرداخت

### معماری

```
Browser → Traefik → Nginx → Web Frontend (Next.js :3001)
                                  ↓
                           Custom API (:3000)
                           ↙         ↘
                     Strapi CMS    Saleor GraphQL (:8000)
                           ↘         ↙
                     Layout Enrichment
                                  ↓
                           Artemis API
```

### حداقل سخت‌افزار

| منبع | حداقل | پیشنهادی |
|------|-------|----------|
| **RAM** | ۱۶ GB | ۳۲ GB |
| **CPU** | ۶ هسته | ۱۲ هسته |
| **دیسک** | ۸۰ GB SSD | ۲۰۰ GB SSD |
| **پهنای باند** | ۱۰۰ Mbps | ۱ Gbps |

### سرویس‌های اضافه شده (نسبت به Enterprise بدون کامرس)

| سرویس | RAM Limit | RAM Reserve | CPU Limit | CPU Reserve | پورت | توضیح |
|-------|-----------|-------------|-----------|-------------|------|-------|
| Saleor API | 736 MB | 192 MB | 1.5 | 0.5 | 8000 | uvicorn 4 workers |
| Saleor Worker | 384 MB | 96 MB | 1.0 | 0.25 | — | Celery worker |
| Saleor Dashboard | 128 MB | 32 MB | 0.25 | 0.05 | 9000 | static SPA |
| Saleor DB (PG 15) | 384 MB | 96 MB | 0.5 | 0.1 | 5432 | PostgreSQL جداگانه |
| Saleor Redis | 128 MB | 32 MB | 0.25 | 0.05 | 6379 | Redis جداگانه |
| **مجموع اضافه شده** | **~1.8 GB** | **~448 MB** | **~3.5** | **~1.0** | | |

### جمع کل (Enterprise با کامرس)

| منبع | Limit | Reserve | نیاز واقعی |
|------|-------|---------|-----------|
| **RAM** | 5.1 GB | 1.8 GB | ~3.5 GB idle, ~5 GB under load |
| **CPU** | 9.8 cores | 4.0 cores | ~3 cores idle, ~6 cores under load |
| **RAM پیشنهادی هاست** | **۸ GB minimum** | | **۱۶ GB recommended** |
| **CPU پیشنهادی هاست** | **۴ cores minimum** | | **۸ cores recommended** |

### پیکربندی PostgreSQL برای Saleor

```bash
# saleor-db
max_connections = 200
shared_buffers = 256MB
effective_cache_size = 512MB
work_mem = 8MB
maintenance_work_mem = 64MB
```

### پیکربندی Saleor Worker

```bash
# Celery worker
concurrency = 4
autoscale = 8,2  # max 8, min 2
max_tasks_per_child = 500
prefetch_multiplier = 2
```

---

## ۵. نوع سرور

### مقایسه انواع میزبانی

| معیار | VPS | سرور اختصاصی | هاست اشتراکی |
|-------|-----|-------------|-------------|
| **مناسب برای ۱۰ کاربر** | ✅ بله | ⚠️ زیاده‌روی | ❌ خیر |
| **نیاز به Docker** | ✅ پشتیبانی کامل | ✅ پشتیبانی کامل | ❌ معمولاً محدود |
| **دسترسی Root** | ✅ دارد | ✅ دارد | ❌ محدود/ندارد |
| **پورت‌های سفارشی** | ✅ باز | ✅ باز | ❌ محدود |
| **هزینه ماهانه** | $10-80 | $80-300 | $5-20 |
| **قابلیت ارتقاء** | ✅ آسان | ⚠️ نیاز به تعویض | ❌ محدود |
| **پشتیبانی فنی** | خودتان | خودتان | شرکت هاست |
| **آپتایم** | 99.9% | 99.99% | 99.5% |

### توصیه نهایی

> **VPS بهترین انتخاب برای ۱۰ کاربر است.**

دلایل:
1. **هزینه مناسب** — $20-40/ماه برای Enterprise بدون کامرس
2. **کنترل کامل** — دسترسی root, Docker, پورت‌های دلخواه
3. **قابلیت ارتقاء** — ارتقاء RAM/CPU بدون تعویض سرور
4. **عملکرد کافی** — SSD NVMe, پهنای باند اختصاصی
5. **سادگی نگهداری** — snapshot, backup, scaling آسان

### ارائه‌دهندگان پیشنهادی VPS

| ارائه‌دهنده | شروع قیمت/ماه | مناسب برای | ویژگی |
|------------|-------------|-----------|-------|
| **Hetzner Cloud** | €4.5 | Lite | ارزان‌ترین، اروپا |
| **DigitalOcean** | $12 | Lite/Enterprise | ساده، مستندات عالی |
| **Vultr** | $6 | Lite | ارزان، چندین لوکیشن |
| **OVHcloud** | €3.5 | Lite | ارزان، اروپا |
| **Linode/Akamai** | $5 | Lite | پایدار، مستندات خوب |
| **AWS Lightsail** | $10 | Enterprise | اکوسیستم AWS |
| **Google Cloud** | $7 | Enterprise | اکوسیستم GCP |

### چرا هاست اشتراکی مناسب نیست؟

- نیاز به **Docker** و **docker-compose** دارد
- نیاز به **دسترسی root** برای نصب PostgreSQL, Redis, MinIO
- نیاز به **پورت‌های سفارشی** (80, 443, 3000, 3001, 1337, etc.)
- نیاز به **SSH** برای مدیریت سرویس‌ها
- هاست‌های اشتراکی معمولاً فقط PHP/Python محدود پشتیبانی می‌کنند

### چرا سرور اختصاصی زیاده‌روی است؟

- برای ۱۰ کاربر همزمان، یک VPS 4-8 هسته‌ای کافی است
- سرور اختصاصی معمولاً ۱۶-۳۲ هسته و ۳۲-۶۴ GB RAM دارد
- هزینه نگهداری (bandwidth, power, cooling) بالاتر است
- فقط در صورت نیاز به ۵۰+ کاربر یا multi-project توصیه می‌شود

---

## ۶. سیستم‌عامل

### توصیه شده

| سیستم‌عامل | نسخه | وضعیت | توضیح |
|-----------|------|-------|-------|
| **Ubuntu** | 22.04 LTS | ✅ توصیه شده | بهترین پشتیبانی Docker |
| **Ubuntu** | 24.04 LTS | ✅ پشتیبانی شده | جدیدترین LTS |
| **Debian** | 12 (Bookworm) | ✅ پشتیبانی شده | پایدار، سبک |
| **Debian** | 11 (Bullseye) | ⚠️ قدیمی | هنوز پشتیبانی می‌شود |

### حداقل نسخه Docker

```
Docker: >= 24.0
Docker Compose: >= 2.20
```

### پکیج‌های مورد نیاز

```bash
# Ubuntu/Debian
apt update && apt install -y \
  curl \
  ca-certificates \
  gnupg \
  lsb-release \
  git \
  htop \
  iotop \
  net-tools
```

### تنظیمات Kernel (اختیاری برای عملکرد بهتر)

```bash
# /etc/sysctl.conf
vm.max_map_count=262144
net.core.somaxconn=65535
net.ipv4.ip_local_port_range=1024 65535
net.ipv4.tcp_tw_reuse=1
fs.file-max=2097152
```

---

## ۷. فضای دیسک

### جزئیات مصرف دیسک

| بخش | Lite | Enterprise (بدون کامرس) | Enterprise (با کامرس) |
|-----|------|------------------------|----------------------|
| سیستم‌عامل | 3 GB | 3 GB | 3 GB |
| Docker images | 5 GB | 15 GB | 25 GB |
| PostgreSQL data | 1 GB | 2 GB | 4 GB |
| Redis data | 100 MB | 100 MB | 200 MB |
| MinIO uploads | 5 GB | 10 GB | 20 GB |
| Log files | 500 MB | 1 GB | 2 GB |
| Cache (Nginx) | 200 MB | 500 MB | 1 GB |
| **مجموع** | **~10 GB** | **~22 GB** | **~55 GB** |
| **حاشیه امنیت (2x)** | **20 GB** | **50 GB** | **80 GB** |

### نوع دیسک

| نوع | مناسب | سرعت خواندن | سرعت نوشتن | قیمت/GB |
|-----|-------|------------|-----------|---------|
| **NVMe SSD** | ✅ توصیه شده | 3500 MB/s | 3000 MB/s | $0.10 |
| **SATA SSD** | ✅ قابل قبول | 550 MB/s | 520 MB/s | $0.06 |
| **HDD** | ❌ توصیه نمی‌شود | 150 MB/s | 150 MB/s | $0.02 |

> **توصیه:** همیشه از SSD استفاده کنید. PostgreSQL و MinIO به IOPS بالا نیاز دارند.

---

## ۸. تنظیم .env.resources برای هر سطح

### Lite — نیاز به .env.resources ندارد

Lite از `docker-compose.yml` ساده استفاده می‌کند و resource limits ثابت دارد.

### Enterprise بدون کامرس — فایل .env.resources

```bash
# ===================================================================
# .env.resources — Enterprise بدون کامرس (حداقل)
# برای سرور 8GB RAM, 4 CPU cores
# ===================================================================

HOST_TOTAL_RAM_MB=8192
HOST_TOTAL_CPUS=4

# ── Gateway Layer ─────────────────────────────────────────────────
TRAEFIK_MEM_LIMIT=128M
TRAEFIK_MEM_RESERVE=32M
TRAEFIK_CPU_LIMIT=0.5
TRAEFIK_CPU_RESERVE=0.1

# ── PostgreSQL ────────────────────────────────────────────────────
POSTGRES_PRIMARY_MEM_LIMIT=512M
POSTGRES_PRIMARY_MEM_RESERVE=256M
POSTGRES_PRIMARY_CPU_LIMIT=0.5
POSTGRES_PRIMARY_CPU_RESERVE=0.25

# ── Redis ─────────────────────────────────────────────────────────
REDIS_MASTER_MEM_LIMIT=128M
REDIS_MASTER_CPU_LIMIT=0.25

# ── Application Layer ─────────────────────────────────────────────
CUSTOM_API_MEM_LIMIT=384M
CUSTOM_API_MEM_RESERVE=96M
CUSTOM_API_CPU_LIMIT=1.0
CUSTOM_API_CPU_RESERVE=0.5

WEB_FRONTEND_MEM_LIMIT=1G
WEB_FRONTEND_MEM_RESERVE=512M
WEB_FRONTEND_CPU_LIMIT=2.0
WEB_FRONTEND_CPU_RESERVE=1.0

ADMIN_FRONTEND_MEM_LIMIT=64M
ADMIN_FRONTEND_MEM_RESERVE=32M
ADMIN_FRONTEND_CPU_LIMIT=0.1
ADMIN_FRONTEND_CPU_RESERVE=0.05

STRAPI_MEM_LIMIT=512M
STRAPI_MEM_RESERVE=256M
STRAPI_CPU_LIMIT=1.0
STRAPI_CPU_RESERVE=0.5

ARTEMIS_API_MEM_LIMIT=128M
ARTEMIS_API_MEM_RESERVE=64M
ARTEMIS_API_CPU_LIMIT=0.5
ARTEMIS_API_CPU_RESERVE=0.25

ARTEMIS_FRONTEND_MEM_LIMIT=64M
ARTEMIS_FRONTEND_MEM_RESERVE=32M
ARTEMIS_FRONTEND_CPU_LIMIT=0.1
ARTEMIS_FRONTEND_CPU_RESERVE=0.05

OPS_CENTER_MEM_LIMIT=0M
OPS_CENTER_MEM_RESERVE=0M
OPS_CENTER_CPU_LIMIT=0
OPS_CENTER_CPU_RESERVE=0

# ── Storage ───────────────────────────────────────────────────────
MINIO_NODE_MEM_LIMIT=128M
MINIO_NODE_MEM_RESERVE=32M
MINIO_NODE_CPU_LIMIT=0.25
MINIO_NODE_CPU_RESERVE=0.1

MINIO_LB_MEM_LIMIT=0M
MINIO_LB_MEM_RESERVE=0M
MINIO_LB_CPU_LIMIT=0
MINIO_LB_CPU_RESERVE=0

# ── Gateway/Proxy (disabled) ─────────────────────────────────────
AUTHELIA_MEM_LIMIT=0M
AUTHELIA_MEM_RESERVE=0M
AUTHELIA_CPU_LIMIT=0
AUTHELIA_CPU_RESERVE=0

HAPROXY_MEM_LIMIT=0M
HAPROXY_MEM_RESERVE=0M
HAPROXY_CPU_LIMIT=0
HAPROXY_CPU_RESERVE=0

VARNISH_MEM_LIMIT=0M
VARNISH_MEM_RESERVE=0M
VARNISH_CPU_LIMIT=0
VARNISH_CPU_RESERVE=0

NGINX_MEM_LIMIT=256M
NGINX_MEM_RESERVE=128M
NGINX_CPU_LIMIT=0.5
NGINX_CPU_RESERVE=0.1

# ── PostgreSQL Replicas (disabled) ────────────────────────────────
POSTGRES_REPLICA_MEM_LIMIT=0M
POSTGRES_REPLICA_MEM_RESERVE=0M
POSTGRES_REPLICA_CPU_LIMIT=0
POSTGRES_REPLICA_CPU_RESERVE=0

PGBOUNCER_MEM_LIMIT=0M
PGBOUNCER_MEM_RESERVE=0M
PGBOUNCER_CPU_LIMIT=0
PGBOUNCER_CPU_RESERVE=0

# ── Redis Replicas (disabled) ─────────────────────────────────────
REDIS_REPLICA_MEM_LIMIT=0M
REDIS_REPLICA_MEM_RESERVE=0M
REDIS_REPLICA_CPU_LIMIT=0
REDIS_REPLICA_CPU_RESERVE=0

REDIS_SENTINEL_MEM_LIMIT=0M
REDIS_SENTINEL_MEM_RESERVE=0M
REDIS_SENTINEL_CPU_LIMIT=0
REDIS_SENTINEL_CPU_RESERVE=0

# ── ClickHouse (disabled) ─────────────────────────────────────────
CLICKHOUSE_MEM_LIMIT=0M
CLICKHOUSE_MEM_RESERVE=0M
CLICKHOUSE_CPU_LIMIT=0
CLICKHOUSE_CPU_RESERVE=0

# ── Saleor (disabled) ─────────────────────────────────────────────
SALEOR_API_MEM_LIMIT=0M
SALEOR_API_MEM_RESERVE=0M
SALEOR_API_CPU_LIMIT=0
SALEOR_API_CPU_RESERVE=0

SALEOR_WORKER_MEM_LIMIT=0M
SALEOR_WORKER_MEM_RESERVE=0M
SALEOR_WORKER_CPU_LIMIT=0
SALEOR_WORKER_CPU_RESERVE=0

SALEOR_DASHBOARD_MEM_LIMIT=0M
SALEOR_DASHBOARD_MEM_RESERVE=0M
SALEOR_DASHBOARD_CPU_LIMIT=0
SALEOR_DASHBOARD_CPU_RESERVE=0

SALEOR_DB_MEM_LIMIT=0M
SALEOR_DB_MEM_RESERVE=0M
SALEOR_DB_CPU_LIMIT=0
SALEOR_DB_CPU_RESERVE=0

SALEOR_REDIS_MEM_LIMIT=0M
SALEOR_REDIS_MEM_RESERVE=0M
SALEOR_REDIS_CPU_LIMIT=0
SALEOR_REDIS_CPU_RESERVE=0

# ── Monitoring (disabled) ─────────────────────────────────────────
JAEGER_MEM_LIMIT=0M
JAEGER_MEM_RESERVE=0M
JAEGER_CPU_LIMIT=0
JAEGER_CPU_RESERVE=0

MAILPIT_MEM_LIMIT=0M
MAILPIT_CPU_LIMIT=0

PROMETHEUS_MEM_LIMIT=0M
PROMETHEUS_CPU_LIMIT=0

GRAFANA_MEM_LIMIT=0M
GRAFANA_CPU_LIMIT=0

POSTGRES_EXPORTER_MEM_LIMIT=0M
POSTGRES_EXPORTER_CPU_LIMIT=0

REDIS_EXPORTER_MEM_LIMIT=0M
REDIS_EXPORTER_CPU_LIMIT=0

NODE_EXPORTER_MEM_LIMIT=0M
NODE_EXPORTER_CPU_LIMIT=0

CADVISOR_MEM_LIMIT=0M
CADVISOR_CPU_LIMIT=0

BLACKBOX_MEM_LIMIT=0M
BLACKBOX_CPU_LIMIT=0

ALERTMANAGER_MEM_LIMIT=0M
ALERTMANAGER_CPU_LIMIT=0

PGADMIN_MEM_LIMIT=0M
PGADMIN_MEM_RESERVE=0M
PGADMIN_CPU_LIMIT=0
PGADMIN_CPU_RESERVE=0

REDIS_COMMANDER_MEM_LIMIT=0M
REDIS_COMMANDER_MEM_RESERVE=0M
REDIS_COMMANDER_CPU_LIMIT=0
REDIS_COMMANDER_CPU_RESERVE=0

POSTGRES_BACKUP_MEM_LIMIT=0M
POSTGRES_BACKUP_MEM_RESERVE=0M
POSTGRES_BACKUP_CPU_LIMIT=0
POSTGRES_BACKUP_CPU_RESERVE=0

VERDACCIO_MEM_LIMIT=0M
VERDACCIO_MEM_RESERVE=0M
VERDACCIO_CPU_LIMIT=0
VERDACCIO_CPU_RESERVE=0
```

### Enterprise با کامرس — فایل .env.resources

```bash
# ===================================================================
# .env.resources — Enterprise با کامرس (حداقل)
# برای سرور 16GB RAM, 6 CPU cores
# ===================================================================

HOST_TOTAL_RAM_MB=16384
HOST_TOTAL_CPUS=6

# ── Gateway Layer ─────────────────────────────────────────────────
TRAEFIK_MEM_LIMIT=128M
TRAEFIK_MEM_RESERVE=32M
TRAEFIK_CPU_LIMIT=0.5
TRAEFIK_CPU_RESERVE=0.1

# ── PostgreSQL (PixelStack) ───────────────────────────────────────
POSTGRES_PRIMARY_MEM_LIMIT=512M
POSTGRES_PRIMARY_MEM_RESERVE=256M
POSTGRES_PRIMARY_CPU_LIMIT=0.5
POSTGRES_PRIMARY_CPU_RESERVE=0.25

# ── Redis (PixelStack) ────────────────────────────────────────────
REDIS_MASTER_MEM_LIMIT=128M
REDIS_MASTER_CPU_LIMIT=0.25

# ── Application Layer ─────────────────────────────────────────────
CUSTOM_API_MEM_LIMIT=384M
CUSTOM_API_MEM_RESERVE=96M
CUSTOM_API_CPU_LIMIT=1.0
CUSTOM_API_CPU_RESERVE=0.5

WEB_FRONTEND_MEM_LIMIT=1G
WEB_FRONTEND_MEM_RESERVE=512M
WEB_FRONTEND_CPU_LIMIT=2.0
WEB_FRONTEND_CPU_RESERVE=1.0

ADMIN_FRONTEND_MEM_LIMIT=64M
ADMIN_FRONTEND_MEM_RESERVE=32M
ADMIN_FRONTEND_CPU_LIMIT=0.1
ADMIN_FRONTEND_CPU_RESERVE=0.05

STRAPI_MEM_LIMIT=512M
STRAPI_MEM_RESERVE=256M
STRAPI_CPU_LIMIT=1.0
STRAPI_CPU_RESERVE=0.5

ARTEMIS_API_MEM_LIMIT=128M
ARTEMIS_API_MEM_RESERVE=64M
ARTEMIS_API_CPU_LIMIT=0.5
ARTEMIS_API_CPU_RESERVE=0.25

ARTEMIS_FRONTEND_MEM_LIMIT=64M
ARTEMIS_FRONTEND_MEM_RESERVE=32M
ARTEMIS_FRONTEND_CPU_LIMIT=0.1
ARTEMIS_FRONTEND_CPU_RESERVE=0.05

# ── Storage ───────────────────────────────────────────────────────
MINIO_NODE_MEM_LIMIT=128M
MINIO_NODE_MEM_RESERVE=32M
MINIO_NODE_CPU_LIMIT=0.25
MINIO_NODE_CPU_RESERVE=0.1

MINIO_LB_MEM_LIMIT=64M
MINIO_LB_MEM_RESERVE=32M
MINIO_LB_CPU_LIMIT=0.1
MINIO_LB_CPU_RESERVE=0.05

# ── Gateway/Proxy (disabled) ─────────────────────────────────────
AUTHELIA_MEM_LIMIT=0M
AUTHELIA_CPU_LIMIT=0

HAPROXY_MEM_LIMIT=0M
HAPROXY_CPU_LIMIT=0

VARNISH_MEM_LIMIT=0M
VARNISH_CPU_LIMIT=0

NGINX_MEM_LIMIT=256M
NGINX_MEM_RESERVE=128M
NGINX_CPU_LIMIT=0.5
NGINX_CPU_RESERVE=0.1

# ── Replicas (disabled) ───────────────────────────────────────────
POSTGRES_REPLICA_MEM_LIMIT=0M
POSTGRES_REPLICA_CPU_LIMIT=0

PGBOUNCER_MEM_LIMIT=0M
PGBOUNCER_CPU_LIMIT=0

REDIS_REPLICA_MEM_LIMIT=0M
REDIS_REPLICA_CPU_LIMIT=0

REDIS_SENTINEL_MEM_LIMIT=0M
REDIS_SENTINEL_CPU_LIMIT=0

# ── ClickHouse (disabled) ─────────────────────────────────────────
CLICKHOUSE_MEM_LIMIT=0M
CLICKHOUSE_CPU_LIMIT=0

# ── Saleor Commerce ───────────────────────────────────────────────
SALEOR_API_MEM_LIMIT=736M
SALEOR_API_MEM_RESERVE=192M
SALEOR_API_CPU_LIMIT=1.5
SALEOR_API_CPU_RESERVE=0.5

SALEOR_WORKER_MEM_LIMIT=384M
SALEOR_WORKER_MEM_RESERVE=96M
SALEOR_WORKER_CPU_LIMIT=1.0
SALEOR_WORKER_CPU_RESERVE=0.25

SALEOR_DASHBOARD_MEM_LIMIT=128M
SALEOR_DASHBOARD_MEM_RESERVE=32M
SALEOR_DASHBOARD_CPU_LIMIT=0.25
SALEOR_DASHBOARD_CPU_RESERVE=0.05

SALEOR_DB_MEM_LIMIT=384M
SALEOR_DB_MEM_RESERVE=96M
SALEOR_DB_CPU_LIMIT=0.5
SALEOR_DB_CPU_RESERVE=0.1

SALEOR_REDIS_MEM_LIMIT=128M
SALEOR_REDIS_MEM_RESERVE=32M
SALEOR_REDIS_CPU_LIMIT=0.25
SALEOR_REDIS_CPU_RESERVE=0.05

# ── Monitoring (disabled) ─────────────────────────────────────────
JAEGER_MEM_LIMIT=0M
JAEGER_CPU_LIMIT=0

PROMETHEUS_MEM_LIMIT=0M
PROMETHEUS_CPU_LIMIT=0

GRAFANA_MEM_LIMIT=0M
GRAFANA_CPU_LIMIT=0

POSTGRES_EXPORTER_MEM_LIMIT=0M
POSTGRES_EXPORTER_CPU_LIMIT=0

REDIS_EXPORTER_MEM_LIMIT=0M
REDIS_EXPORTER_CPU_LIMIT=0

NODE_EXPORTER_MEM_LIMIT=0M
NODE_EXPORTER_CPU_LIMIT=0

CADVISOR_MEM_LIMIT=0M
CADVISOR_CPU_LIMIT=0

BLACKBOX_MEM_LIMIT=0M
BLACKBOX_CPU_LIMIT=0

ALERTMANAGER_MEM_LIMIT=0M
ALERTMANAGER_CPU_LIMIT=0

PGADMIN_MEM_LIMIT=0M
PGADMIN_CPU_LIMIT=0

REDIS_COMMANDER_MEM_LIMIT=0M
REDIS_COMMANDER_CPU_LIMIT=0

POSTGRES_BACKUP_MEM_LIMIT=0M
POSTGRES_BACKUP_CPU_LIMIT=0

MAILPIT_MEM_LIMIT=32M
MAILPIT_CPU_LIMIT=0.1

VERDACCIO_MEM_LIMIT=0M
VERDACCIO_CPU_LIMIT=0
```

---

## ۹. دستورات راه‌اندازی سریع

### Lite

```bash
# 1. کلون کردن پروژه
git clone <repo-url> PixelStack-Enterprise
cd PixelStack-Enterprise/pixelstack-lite

# 2. تنظیم .env
cp .env.example .env
nano .env  # تنظیم secrets

# 3. راه‌اندازی
docker compose up -d --build

# 4. بررسی وضعیت
docker exec pixelstack-lite supervisorctl status

# 5. لاگ‌ها
docker exec pixelstack-lite tail -f /var/log/custom-api.log
```

### Enterprise بدون کامرس

```bash
# 1. کلون کردن پروژه
git clone <repo-url> PixelStack-Enterprise
cd PixelStack-Enterprise

# 2. تنظیم .env
cp .env.example .env
nano .env

# 3. کپی .env.resources (از بخش ۸)
nano .env.resources

# 4. راه‌اندازی (فقط سرویس‌های مورد نیاز)
docker compose up -d \
  traefik \
  nginx-static \
  postgres-primary \
  redis-master \
  custom-api \
  web-frontend \
  strapi \
  artemis-api \
  artemis-frontend \
  admin-frontend \
  minio-node-1

# 5. بررسی وضعیت
docker compose ps

# 6. لاگ‌ها
docker compose logs -f custom-api
```

### Enterprise با کامرس

```bash
# 1. کلون کردن پروژه
git clone <repo-url> PixelStack-Enterprise
cd PixelStack-Enterprise

# 2. تنظیم .env
cp .env.example .env
nano .env

# 3. کپی .env.resources (از بخش ۸)
nano .env.resources

# 4. راه‌اندازی
docker compose up -d \
  traefik \
  nginx-static \
  postgres-primary \
  redis-master \
  custom-api \
  web-frontend \
  strapi \
  artemis-api \
  artemis-frontend \
  admin-frontend \
  minio-node-1 \
  minio-lb \
  saleor-api \
  saleor-worker \
  saleor-dashboard \
  saleor-db \
  saleor-redis

# 5. بررسی وضعیت
docker compose ps

# 6. لاگ‌ها
docker compose logs -f saleor-api
docker compose logs -f custom-api
```

---

## ۱۰. یادداشت‌های مقیاس‌پذیری

### وقتی کاربران از ۱۰ نفر بیشتر شدند

| تعداد کاربران | RAM توصیه شده | CPU توصیه شده | اقدام لازم |
|--------------|-------------|-------------|-----------|
| **۱-۱۰** | ۴-۸ GB | ۲-۴ | Lite یا Enterprise حداقل |
| **۱۰-۵۰** | ۱۶ GB | ۶-۸ | اضافه کردن PG replica, Redis replica |
| **۵۰-۱۰۰** | ۳۲ GB | ۱۲ | اضافه کردن HAProxy, PgBouncer |
| **۱۰۰-۵۰۰** | ۶۴ GB | ۱۶+ | اضافه کردن Varnish, ClickHouse |
| **۵۰۰+** | ۱۲۸ GB+ | ۳۲+ | Enterprise کامل + Kubernetes |

### ارتقاء پله‌ای

#### مرحله ۱: اضافه کردن caching
```bash
# Varnish با حافظه ۵۱۲MB
VARNISH_SIZE=512M
```

#### مرحله ۲: اضافه کردن replication
```bash
# PG replica + Redis replica
docker compose up -d postgres-replica-1 redis-replica-1
```

#### مرحله ۳: اضافه کردن monitoring
```bash
# Jaeger + Prometheus + Grafana
docker compose up -d jaeger prometheus grafana
```

#### مرحله ۴: اضافه کردن load balancing
```bash
# HAProxy + PgBouncer
docker compose up -d haproxy pgbouncer
```

### نکات مهم برای مقیاس‌پذیری

1. **PostgreSQL** — بزرگ‌ترین bottleneck. هر ۱۰۰ کاربر ~100 اتصال همزمان نیاز دارد.
2. **Redis** — memory-bound. هر ۱۰۰۰ session ~1MB RAM.
3. **Next.js** — SSR memory-intensive. هر worker ~200-500MB RAM.
4. **Strapi** — image processing (sharp) CPU-intensive.
5. **Saleor** — Django/Python. هر worker ~200-400MB RAM.

---

## میانبر سریع

### من ۱۰ کاربر دارم. کدام را انتخاب کنم؟

```
آیا کامرس (فروشگاه آنلاین با سبد خرید و پرداخت) نیاز دارید؟
├── بله → Enterprise با کامرس
│         حداقل: 16GB RAM, 6 CPU, $40-80/mo VPS
│         پیشنهاد: 32GB RAM, 12 CPU, $80-160/mo VPS
│
└── خیر → آیا به CMS + فروشگاه (بدون پرداخت آنلاین) نیاز دارید؟
           ├── بله → Enterprise بدون کامرس
           │         حداقل: 8GB RAM, 4 CPU, $20-40/mo VPS
           │         پیشنهاد: 16GB RAM, 8 CPU, $40-80/mo VPS
           │
           └── خیر → Lite
                     حداقل: 4GB RAM, 2 CPU, $10-20/mo VPS
                     پیشنهاد: 8GB RAM, 4 CPU, $20-40/mo VPS
```

---

## مرجع سریع

| منبع | Lite | Enterprise (بدون کامرس) | Enterprise (با کامرس) |
|------|------|------------------------|----------------------|
| **حداقل RAM** | 4 GB | 8 GB | 16 GB |
| **پیشنهاد RAM** | 8 GB | 16 GB | 32 GB |
| **حداقل CPU** | 2 cores | 4 cores | 6 cores |
| **پیشنهاد CPU** | 4 cores | 8 cores | 12 cores |
| **حداقل دیسک** | 20 GB SSD | 50 GB SSD | 80 GB SSD |
| **پیشنهاد دیسک** | 50 GB SSD | 100 GB SSD | 200 GB SSD |
| **OS** | Ubuntu 22.04 LTS | Ubuntu 22.04 LTS | Ubuntu 22.04 LTS |
| **Docker** | >= 24.0 | >= 24.0 | >= 24.0 |
| **Compose** | >= 2.20 | >= 2.20 | >= 2.20 |
| **نوع سرور** | VPS | VPS | VPS |
| **هزینه/ماه** | $10-20 | $20-40 | $40-80 |
| **پیچیدگی** | خیلی کم | متوسط | متوسط-زیاد |
| **زمان راه‌اندازی** | ۱۰ دقیقه | ۳۰ دقیقه | ۴۵ دقیقه |
