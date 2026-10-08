# محاسبه حداقل RAM — پیکربندی مینیمم

> فقط: فرانت‌اند + بک‌اند + دیتابیس + Strapi + Saleor (مینیمم)
> بدون: Varnish, HAProxy, ClickHouse, Monitoring, Replicas, PgBouncer, Authelia, Nexus

---

## فرضیات

- **۱۰ کاربر همزمان**
- **بدون HA / Failover**
- **بدون Observability** ( Jaeger, Prometheus, Grafana, exporters )
- **تک‌نمونه PostgreSQL** (بدون replica)
- **تک‌نمونه Redis** (بدون Sentinel)
- **Saleor Worker با حداقل concurrency**
- **Next.js با تک worker** (نه PM2 cluster)
- **Custom API با تک worker** (نه cluster)

---

## نتایج تست واقعی (۱۳ تیر ۱۴۰۵)

> تست تحت فشار واقعی روی سرور فعال انجام شد. ۱۰,۰۰۰ درخواست با ۲۰۰ اتصال همزمان.

### Web Frontend (Next.js 16 + PM2 Cluster)

| متریک | مقدار |
|-------|-------|
| **تعداد Worker** | ۱۲ (یکی به ازای هر هسته CPU) |
| **RAM هر Worker (RSS)** | ۲۹-۸۲ MB (میانگین ~۳۸ MB) |
| **RAM کل Workerها** | ۴۷۸ MB |
| **RAM سطح Docker** | ۴۳۸ MiB |
| **V8 Heap Used** | ۳ MB در هر Worker (۰.۱۴% از سقف) |
| **V8 Heap Limit** | ۲۰۴۸ MB (`--max-old-space-size`) |
| **Memory Leak** | **ندارد** (۴۳۸.۲ → ۴۳۸.۶ بعد از ۱۰K درخواست) |
| **Throughput** | ۱۹,۱۸۴ درخواست/ثانیه |
| **Docker Limit فعلی** | ۳ GB |
| **Docker Reserve فعلی** | ۱۵۳۶ MB |

**نتیجه:** memory leak وجود ندارد. RAM بعد از ۱۰,۰۰۰ درخواست فقط ۰.۴ MiB افزایش یافت (نادیدنی). Worker شماره ۱۱ کمی بیشتر مصرف می‌کند (۸۲ MB) که احتمالاً worker اصلی PM2 است.

### Admin Frontend (Nginx Static)

| متریک | مقدار |
|-------|-------|
| **تعداد Worker** | ۱۲ (Nginx) |
| **RAM** | ۹ MB |
| **RAM تحت فشار** | ۹ MB (بدون تغییر) |
| **Memory Leak** | **ندارد** (فایل‌های استاتیک) |
| **Throughput** | ۱۴,۰۰۰+ درخواست/ثانیه |
| **Docker Limit فعلی** | ۵۱۲ MB |

**نتیجه:** Nginx فایل‌های استاتیک (HTML/JS/CSS) سرو می‌کند. امکان memory leak وجود ندارد.

### Artemis Frontend (Nginx Static)

| متریک | مقدار |
|-------|-------|
| **تعداد Worker** | ۱۲ (Nginx) |
| **RAM** | ۹.۵ MB |
| **RAM تحت فشار** | ۹.۵ MB (بدون تغییر) |
| **Memory Leak** | **ندارد** (فایل‌های استاتیک) |
| **Throughput** | ۱۹,۰۰۰+ درخواست/ثانیه |
| **Docker Limit فعلی** | ۲۵۶ MB |

**نتیجه:** مانند Admin — Nginx استاتیک، بدون leak.

---

## تحلیل تأثیر کاهش تعداد Worker بر RAM

> آیا کاهش تعداد Workerهای فرانت‌اند اصلی باعث کاهش RAM می‌شود؟
> **بله، تأثیر قابل توجهی دارد.**

### جزئیات مصرف RAM هر Worker

| Worker | PID | RAM (PM2) | توضیح |
|--------|-----|-----------|-------|
| Worker 3 | 67 | ۲۹ MB | سبک‌ترین |
| Worker 4 | 138 | ۲۹ MB | |
| Worker 7 | 256 | ۲۹ MB | |
| Worker 10 | 373 | ۳۴ MB | |
| Worker 9 | 334 | ۳۴ MB | |
| Worker 8 | 327 | ۳۴ MB | |
| Worker 6 | 217 | ۳۵ MB | |
| Worker 2 | 60 | ۴۴ MB | |
| Worker 1 | 53 | ۴۶ MB | |
| Worker 5 | 178 | ۴۷ MB | |
| Worker 0 | 46 | ۴۸ MB | |
| Worker 11 | 412 | ۸۲ MB | سنگین‌ترین (احتمالاً master) |
| **میانگین** | | **۴۱ MB** | |

### فرمول محاسبه RAM

```
Docker_memory = shared_overhead + (workers × unique_per_worker)

shared_overhead (Node.js runtime + PM2 + shared libs): ~50 MB
unique_per_worker (میانگین): ~33 MB
```

| تعداد Worker | RAM تخمینی | RAM صرفه‌جویی | نسبت به فعلی |
|-------------|-----------|-------------|-------------|
| **۱۲ worker** (فعلی) | **~۴۴۰ MB** | — | ۱۰۰% |
| **۴ worker** | **~۱۸۲ MB** | **~۲۵۸ MB** | ۴۱% |
| **۲ worker** | **~۱۱۶ MB** | **~۳۲۴ MB** | ۲۶% |
| **۱ worker** | **~۸۳ MB** | **~۳۵۷ MB** | ۱۹% |

### تأثیر `--max-old-space-size`

| مقدار | V8 Heap Used واقعی | صرفه‌جویی RAM | توضیح |
|-------|-------------------|-------------|-------|
| ۲۰۴۸ MB (فعلی) | ۳ MB (۰.۱۴%) | — | فعلی |
| ۱۰۲۴ MB | ۳ MB | ~۰ MB | بدون تأثیر |
| ۵۱۲ MB | ۳ MB | ~۰ MB | بدون تأثیر |
| ۲۵۶ MB | ۳ MB | ~۰ MB | بدون تأثیر |

> **نکته:** کاهش `--max-old-space-size` از ۲۰۴۸ به ۵۱۲ **هیچ صرفه‌جویی RAM ندارد** چون V8 heap واقعی فقط ۳ MB است. اما حداکثر heap را محدود می‌کند که در صورت leak احتمالی جلوگیری می‌کند.

### چرا ۱۲ Worker؟

```
PM2 start -i max  →  تعداد Worker = تعداد هسته CPU
```

سرور فعلی **۱۲ هسته** CPU دارد، بنابراین PM2 **۱۲ Worker** ایجاد می‌کند.
این برای **۱۰ کاربر همزمان** بیش از حد است. هر Worker می‌تواند ۱۰۰+ درخواست همزمان را مدیریت کند.

### پیشنهاد: ۲ Worker برای ۱۰ کاربر

```
pm2-runtime start -i 2 --name nextjs apps/web/server.js
```

| متریک | ۱۲ Worker (فعلی) | ۲ Worker (پیشنهادی) | تفاوت |
|-------|-----------------|-------------------|-------|
| RAM | ~۴۴۰ MB | ~۱۱۶ MB | **-۳۲۴ MB** |
| Throughput | ~۱۹,۰۰۰ req/s | ~۴,۰۰۰ req/s | کافی برای ۱۰ کاربر |
| Concurrency | ~۱,۲۰۰ | ~۲۰۰ | کافی برای ۱۰ کاربر |
| CPU usage | ~۱۷% (۱۲ worker) | ~۳% (۲ worker) | صرفه‌جویی CPU |

> **نتیجه:** با کاهش از ۱۲ به ۲ Worker، **۳۲۴ MB RAM صرفه‌جویی** می‌شود (۷۴% کاهش).
> برای ۱۰ کاربر همزمان، ۲ Worker کاملاً کافی است.

### روند مصرف RAM در مراحل تست

```
Phase 0 (baseline):     ~380 MiB
Phase 1 (1K req):       ~400 MiB  (+20 MiB)  ← گرم شدن JIT
Phase 2 (5K req):       ~416 MiB  (+16 MiB)  ← تثبیت
Phase 4 Round 1:        ~421 MiB              ← پایدار
Phase 4 Round 2:        ~421 MiB              ← بدون رشد
Phase 4 Round 3:        ~423 MiB              ← بدون رشد
Phase 4 Round 4:        ~418 MiB              ← بدون رشد
Phase 4 Round 5:        ~420 MiB              ← بدون رشد
Phase 7 (10K burst):    ~438 MiB  (+0.4 MiB)  ← بدون leak
```

> **نتیجه نهایی:** بعد از گرم شدن اولیه JIT (~۴۰ MB)، RAM کاملاً پایدار است و هیچ نشانه‌ای از memory leak وجود ندارد.

---

## جدول محاسبه RAM (بر اساس تست واقعی)

### ۱. Web Frontend (Next.js 16)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `NODE_OPTIONS` | `--max-old-space-size=2048` | `--max-old-space-size=512` | V8 heap limit (صرفه‌جویی ~۰ MB) |
| `UV_THREADPOOL_SIZE` | 32 | 4 | libuv thread pool |
| PM2 workers | `start -i max` (۱۲ worker) | `start -i 2` | ۲ worker برای ۱۰ کاربر |
| Docker limit | 3 GB | **256 MB** | |
| Docker reserve | 1536 MB | **128 MB** | |
| **RAM واقعی idle** | **~۴۴۰ MB** (تست شده) | **~۱۱۶ MB** (۲ worker) | |
| **RAM واقعی load** | **~۴۴۰ MB** (تست شده) | **~۱۵۰ MB** (۲ worker, ۱۰ کاربر) | memory leak ندارد |
| **صرفه‌جویی** | — | **~۳۲۴ MB** (۷۴٪ کاهش) | |

### ۲. Custom API (Express/TypeScript)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `WORKERS` | 4 | **1** | تک process |
| `--max-old-space-size` | 512 | **256** | V8 heap limit |
| DB pool `max` | 10 | **5** | اتصالات همزمان |
| DB pool `min` | 2 | **1** | |
| Docker limit | 1 GB | **256 MB** | |
| Docker reserve | 256 MB | **64 MB** | |
| **RAM واقعی idle** | ~150 MB | **~80 MB** | |
| **RAM واقعی load** | ~400 MB | **~180 MB** | ۱۰ کاربر |

### ۳. Strapi CMS (Node.js + sharp)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `NODE_OPTIONS` | `--max-old-space-size=2048` | `--max-old-space-size=512` | V8 heap limit |
| Docker limit | 1 GB | **512 MB** | |
| Docker reserve | 256 MB | **128 MB** | |
| **RAM واقعی idle** | ~400 MB | **~200 MB** | |
| **RAM واقعی load** | ~800 MB | **~350 MB** | ۱۰ کاربر |

### ۴. PostgreSQL Primary (تک نمونه)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `max_connections` | 1000 | **30** | اتصالات همزمان |
| `shared_buffers` | 1 GB | **128 MB** | حافظه مشترک |
| `effective_cache_size` | 4 GB | **256 MB** | |
| `work_mem` | 16 MB | **4 MB** | حافظه مرتب‌سازی |
| `maintenance_work_mem` | 128 MB | **32 MB** | |
| `wal_buffers` | 16 MB | **4 MB** | |
| `max_wal_size` | 4 GB | **512 MB** | |
| Docker limit | 3 GB | **384 MB** | |
| Docker reserve | 1 GB | **128 MB** | |
| **RAM واقعی idle** | ~1.5 GB | **~200 MB** | |
| **RAM واقعی load** | ~2.5 GB | **~300 MB** | ۱۰ کاربر |

### ۵. Redis Master

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `maxmemory` | 4 GB | **64 MB** | حداکثر حافظه |
| `maxmemory-policy` | allkeys-lru | **allkeys-lru** | |
| `appendonly` | yes | **no** | غیرفعال کردن AOF |
| Docker limit | 1 GB | **128 MB** | |
| Docker reserve | — | **32 MB** | |
| **RAM واقعی idle** | ~5 MB | **~5 MB** | |
| **RAM واقعی load** | ~50 MB | **~30 MB** | ۱۰ کاربر |

### ۶. Saleor API (Django/uvicorn)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `--workers` | 4 | **1** | تک worker |
| `--timeout-keep-alive` | 30 | **10** | |
| Docker limit | 2 GB | **512 MB** | |
| Docker reserve | 512 MB | **128 MB** | |
| **RAM واقعی idle** | ~400 MB | **~200 MB** | |
| **RAM واقعی load** | ~1.2 GB | **~350 MB** | ۱۰ کاربر |

### ۷. Saleor Worker (Celery)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `--concurrency` | 4 | **1** | تک worker |
| `--autoscale` | 8,2 | **2,1** | max=2, min=1 |
| `--max-tasks-per-child` | 500 | **100** | جلوگیری از leak |
| `--prefetch-multiplier` | 2 | **1** | |
| Docker limit | 1 GB | **256 MB** | |
| Docker reserve | 256 MB | **64 MB** | |
| **RAM واقعی idle** | ~150 MB | **~80 MB** | |
| **RAM واقعی load** | ~500 MB | **~150 MB** | ۱۰ کاربر |

### ۸. Saleor DB (PostgreSQL 15)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `max_connections` | 200 | **20** | |
| `shared_buffers` | 256 MB | **64 MB** | |
| `effective_cache_size` | 512 MB | **128 MB** | |
| `work_mem` | 8 MB | **2 MB** | |
| `maintenance_work_mem` | 64 MB | **16 MB** | |
| Docker limit | 1 GB | **256 MB** | |
| Docker reserve | 256 MB | **64 MB** | |
| **RAM واقعی idle** | ~200 MB | **~80 MB** | |
| **RAM واقعی load** | ~400 MB | **~150 MB** | ۱۰ کاربر |

### ۹. Saleor Redis

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| `maxmemory` | — | **32 MB** | |
| Docker limit | 512 MB | **64 MB** | |
| Docker reserve | 64 MB | **16 MB** | |
| **RAM واقعی idle** | ~3 MB | **~3 MB** | |
| **RAM واقعی load** | ~20 MB | **~10 MB** | ۱۰ کاربر |

### ۱۰. Traefik (Reverse Proxy)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| Docker limit | 256 MB | **64 MB** | |
| Docker reserve | 64 MB | **16 MB** | |
| **RAM واقعی idle** | ~30 MB | **~15 MB** | |
| **RAM واقعی load** | ~80 MB | **~30 MB** | ۱۰ کاربر |

### ۱۱. MinIO (S3 Object Storage)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| Docker limit | 512 MB | **128 MB** | |
| Docker reserve | — | **32 MB** | |
| **RAM واقعی idle** | ~50 MB | **~30 MB** | |
| **RAM واقعی load** | ~150 MB | **~80 MB** | ۱۰ کاربر |

### ۱۲. Admin Panel (Nginx static)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| Docker limit | 512 MB | **32 MB** | |
| **RAM واقعی** | ~10 MB | **~5 MB** | static SPA |

### ۱۳. Artemis API

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| Docker limit | 512 MB | **128 MB** | |
| Docker reserve | 128 MB | **32 MB** | |
| **RAM واقعی idle** | ~80 MB | **~40 MB** | |
| **RAM واقعی load** | ~200 MB | **~100 MB** | ۱۰ کاربر |

### ۱۴. Artemis Frontend (Nginx static)

| پارامتر | مقدار فعلی | مقدار مینیمم | توضیح |
|---------|-----------|-------------|-------|
| Docker limit | 256 MB | **32 MB** | |
| **RAM واقعی** | ~10 MB | **~5 MB** | static SPA |

---

## جمع‌بندی نهایی

### Docker Limits (سقف حافظه)

| سرویس | Limit مینیمم | Reserve مینیمم |
|-------|-------------|---------------|
| Web Frontend (Next.js) | 512 MB | 256 MB |
| Custom API | 256 MB | 64 MB |
| Strapi CMS | 512 MB | 128 MB |
| PostgreSQL Primary | 384 MB | 128 MB |
| Redis Master | 128 MB | 32 MB |
| Saleor API | 512 MB | 128 MB |
| Saleor Worker | 256 MB | 64 MB |
| Saleor DB | 256 MB | 64 MB |
| Saleor Redis | 64 MB | 16 MB |
| Traefik | 64 MB | 16 MB |
| MinIO | 128 MB | 32 MB |
| Admin Panel | 32 MB | — |
| Artemis API | 128 MB | 32 MB |
| Artemis Frontend | 32 MB | — |
| **مجموع Limits** | **3.2 GB** | |
| **مجموع Reserves** | **960 MB** | |

### RAM واقعی مصرفی

| حالت | RAM مصرفی |
|------|-----------|
| **Idle (همه سرویس‌ها بالا)** | ~900 MB |
| **Load (۱۰ کاربر همزمان)** | ~2.0 GB |
| **Peak ( burst )** | ~2.5 GB |

### RAM مورد نیاز هاست

| سناریو | RAM هاست |
|--------|----------|
| **حداقل مطلق** | **4 GB** |
| **توصیه شده** | **8 GB** |
| **راحت** | **16 GB** |

> **توضیح:** با 4GB RAM، سیستم‌عامل ~500MB مصرف می‌کند. ~3.5GB باقی می‌ماند که برای 3.2GB limits کافی است اما حاشیه امنیت کمی دارد. با 8GB، ~7.5GB آزاد است و عملکرد پایدارتری دارد.

---

## پیکربندی .env.resources (حداقل)

```bash
# ===================================================================
# .env.resources — Enterprise حداقل (10 کاربر)
# هاست: 8GB RAM, 4 CPU cores
# ===================================================================

HOST_TOTAL_RAM_MB=8192
HOST_TOTAL_CPUS=4

# ── Gateway ────────────────────────────────────────────────────────
TRAEFIK_MEM_LIMIT=64M
TRAEFIK_MEM_RESERVE=16M
TRAEFIK_CPU_LIMIT=0.5
TRAEFIK_CPU_RESERVE=0.1

# ── PostgreSQL (تک نمونه) ─────────────────────────────────────────
POSTGRES_PRIMARY_MEM_LIMIT=384M
POSTGRES_PRIMARY_MEM_RESERVE=128M
POSTGRES_PRIMARY_CPU_LIMIT=0.5
POSTGRES_PRIMARY_CPU_RESERVE=0.25

# ── Redis (تک نمونه) ─────────────────────────────────────────────
REDIS_MASTER_MEM_LIMIT=128M
REDIS_MASTER_CPU_LIMIT=0.25

# ── Custom API (تک worker) ────────────────────────────────────────
CUSTOM_API_MEM_LIMIT=256M
CUSTOM_API_MEM_RESERVE=64M
CUSTOM_API_CPU_LIMIT=1.0
CUSTOM_API_CPU_RESERVE=0.5

# ── Web Frontend (۲ worker) ──────────────────────────────────────
WEB_FRONTEND_MEM_LIMIT=256M
WEB_FRONTEND_MEM_RESERVE=128M
WEB_FRONTEND_CPU_LIMIT=1.0
WEB_FRONTEND_CPU_RESERVE=0.5

# ── Strapi CMS ────────────────────────────────────────────────────
STRAPI_MEM_LIMIT=512M
STRAPI_MEM_RESERVE=128M
STRAPI_CPU_LIMIT=1.0
STRAPI_CPU_RESERVE=0.5

# ── Admin Panel (static) ──────────────────────────────────────────
ADMIN_FRONTEND_MEM_LIMIT=32M
ADMIN_FRONTEND_CPU_LIMIT=0.1

# ── Artemis ───────────────────────────────────────────────────────
ARTEMIS_API_MEM_LIMIT=128M
ARTEMIS_API_MEM_RESERVE=32M
ARTEMIS_API_CPU_LIMIT=0.5
ARTEMIS_API_CPU_RESERVE=0.25

ARTEMIS_FRONTEND_MEM_LIMIT=32M
ARTEMIS_FRONTEND_CPU_LIMIT=0.1

# ── MinIO ─────────────────────────────────────────────────────────
MINIO_NODE_MEM_LIMIT=128M
MINIO_NODE_MEM_RESERVE=32M
MINIO_NODE_CPU_LIMIT=0.25
MINIO_NODE_CPU_RESERVE=0.1

MINIO_LB_MEM_LIMIT=32M
MINIO_LB_CPU_LIMIT=0.1

# ── Saleor API (تک worker) ────────────────────────────────────────
SALEOR_API_MEM_LIMIT=512M
SALEOR_API_MEM_RESERVE=128M
SALEOR_API_CPU_LIMIT=1.0
SALEOR_API_CPU_RESERVE=0.5

# ── Saleor Worker (concurrency=1) ─────────────────────────────────
SALEOR_WORKER_MEM_LIMIT=256M
SALEOR_WORKER_MEM_RESERVE=64M
SALEOR_WORKER_CPU_LIMIT=0.5
SALEOR_WORKER_CPU_RESERVE=0.25

# ── Saleor Dashboard (static) ─────────────────────────────────────
SALEOR_DASHBOARD_MEM_LIMIT=32M
SALEOR_DASHBOARD_CPU_LIMIT=0.1

# ── Saleor DB ─────────────────────────────────────────────────────
SALEOR_DB_MEM_LIMIT=256M
SALEOR_DB_MEM_RESERVE=64M
SALEOR_DB_CPU_LIMIT=0.5
SALEOR_DB_CPU_RESERVE=0.1

# ── Saleor Redis ──────────────────────────────────────────────────
SALEOR_REDIS_MEM_LIMIT=64M
SALEOR_REDIS_MEM_RESERVE=16M
SALEOR_REDIS_CPU_LIMIT=0.25
SALEOR_REDIS_CPU_RESERVE=0.05

# ── همه چیزهای دیگر: غیرفعال ─────────────────────────────────────
AUTHELIA_MEM_LIMIT=0M; AUTHELIA_CPU_LIMIT=0
HAPROXY_MEM_LIMIT=0M; HAPROXY_CPU_LIMIT=0
VARNISH_MEM_LIMIT=0M; VARNISH_CPU_LIMIT=0
NGINX_MEM_LIMIT=0M; NGINX_CPU_LIMIT=0
POSTGRES_REPLICA_MEM_LIMIT=0M; POSTGRES_REPLICA_CPU_LIMIT=0
PGBOUNCER_MEM_LIMIT=0M; PGBOUNCER_CPU_LIMIT=0
REDIS_REPLICA_MEM_LIMIT=0M; REDIS_REPLICA_CPU_LIMIT=0
REDIS_SENTINEL_MEM_LIMIT=0M; REDIS_SENTINEL_CPU_LIMIT=0
CLICKHOUSE_MEM_LIMIT=0M; CLICKHOUSE_CPU_LIMIT=0
JAEGER_MEM_LIMIT=0M; JAEGER_CPU_LIMIT=0
PROMETHEUS_MEM_LIMIT=0M; PROMETHEUS_CPU_LIMIT=0
GRAFANA_MEM_LIMIT=0M; GRAFANA_CPU_LIMIT=0
POSTGRES_EXPORTER_MEM_LIMIT=0M; POSTGRES_EXPORTER_CPU_LIMIT=0
REDIS_EXPORTER_MEM_LIMIT=0M; REDIS_EXPORTER_CPU_LIMIT=0
NODE_EXPORTER_MEM_LIMIT=0M; NODE_EXPORTER_CPU_LIMIT=0
CADVISOR_MEM_LIMIT=0M; CADVISOR_CPU_LIMIT=0
BLACKBOX_MEM_LIMIT=0M; BLACKBOX_CPU_LIMIT=0
ALERTMANAGER_MEM_LIMIT=0M; ALERTMANAGER_CPU_LIMIT=0
PGADMIN_MEM_LIMIT=0M; PGADMIN_CPU_LIMIT=0
REDIS_COMMANDER_MEM_LIMIT=0M; REDIS_COMMANDER_CPU_LIMIT=0
POSTGRES_BACKUP_MEM_LIMIT=0M; POSTGRES_BACKUP_CPU_LIMIT=0
OPS_CENTER_MEM_LIMIT=0M; OPS_CENTER_CPU_LIMIT=0
VERDACCIO_MEM_LIMIT=0M; VERDACCIO_CPU_LIMIT=0
MAILPIT_MEM_LIMIT=0M; MAILPIT_CPU_LIMIT=0
```

---

## تنظیمات PostgreSQL (حداقل)

### PostgreSQL Primary (PixelStack)

```bash
# پارامترهای اضافی برای docker-compose
command: >
  postgres
  -c max_connections=30
  -c shared_buffers=128MB
  -c effective_cache_size=256MB
  -c work_mem=4MB
  -c maintenance_work_mem=32MB
  -c wal_buffers=4MB
  -c max_wal_size=512MB
  -c min_wal_size=64MB
  -c checkpoint_completion_target=0.9
  -c random_page_cost=1.1
  -c effective_io_concurrency=200
```

### Saleor DB (PostgreSQL 15)

```bash
command: >
  postgres
  -c max_connections=20
  -c shared_buffers=64MB
  -c effective_cache_size=128MB
  -c work_mem=2MB
  -c maintenance_work_mem=16MB
  -c wal_level=minimal
  -c max_wal_senders=0
```

### Redis (تک نمونه)

```bash
maxmemory 64mb
maxmemory-policy allkeys-lru
save ""
appendonly no
```

---

## تنظیمات Docker Compose (تغییرات فرانت و بک‌اند)

### Web Frontend — تغییرات

```yaml
web-frontend:
  environment:
    - NODE_OPTIONS=--max-old-space-size=512
    - UV_THREADPOOL_SIZE=4
  command: ["node", "packages/web/server.js"]  # بدون PM2 cluster
  deploy:
    resources:
      limits:
        cpus: "1.0"
        memory: 256M
      reservations:
        cpus: "0.5"
        memory: 128M
```

> **توضیح:** با کاهش از ۱۲ به ۲ Worker، RAM فرانت‌اند از ~۴۴۰ MB به ~۱۱۶ MB کاهش می‌یابد.
> اگر PM2 حذف شود و فقط ۱ Node.js process اجرا شود، RAM به ~۸۳ MB می‌رسد.
> `--max-old-space-size=512` صرفه‌جویی RAM ندارد (V8 heap فقط ۳ MB استفاده می‌کند) اما ایمنی در برابر leak ایجاد می‌کند.

### Custom API — تغییرات

```yaml
custom-api:
  environment:
    - WORKERS=1
  command:
    [
      "sh",
      "-c",
      'if [ "$NODE_ENV" = "development" ]; then pnpm --filter api dev; else node --max-old-space-size=256 dist/server.js; fi',
    ]
  deploy:
    resources:
      limits:
        cpus: "1.0"
        memory: 256M
      reservations:
        cpus: "0.5"
        memory: 64M
```

### Saleor Worker — تغییرات

```yaml
saleor-worker:
  command: celery -A saleor --app=saleor.celeryconf:app worker --loglevel=info -B --concurrency=1 --autoscale=2,1 --max-tasks-per-child=100 --prefetch-multiplier=1
  deploy:
    resources:
      limits:
        cpus: "0.5"
        memory: 256M
      reservations:
        cpus: "0.25"
        memory: 64M
```

---

## مقایسه نهایی

| پیکربندی | RAM Limit | RAM واقعی (idle) | RAM واقعی (load) | هاست توصیه شده |
|----------|-----------|-----------------|-----------------|---------------|
| **مینیمم مطلق** (۱۲ worker) | 3.2 GB | ~900 MB | ~2.0 GB | **4 GB** |
| **مینیمم با ۲ worker** | **~2.9 GB** | **~700 MB** | **~1.7 GB** | **4 GB** |
| **مینیمم راحت** | 3.2 GB | ~900 MB | ~2.0 GB | **8 GB** |
| **پیشنهادی** | 5 GB | ~1.5 GB | ~3.0 GB | **16 GB** |

> **نتیجه نهایی:** با کاهش Workerهای فرانت‌اند از ۱۲ به ۲، حدود **۳۲۴ MB RAM** صرفه‌جویی می‌شود.
> در حالت idle، RAM از ~۹۰۰ MB به ~۷۰۰ MB کاهش می‌یابد.
> **۴ GB RAM** همچنان کافی است اما **۸ GB RAM** برای پایداری بهتر توصیه می‌شود.
