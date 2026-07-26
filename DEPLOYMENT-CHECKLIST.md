# PixelStack Enterprise — Deployment Checklist

> **وضعیت:** بک‌اند و فرانت‌اند آماده‌اند. فقط Saleor config و Webhook setup باقی مانده.
>
> **تاریخ آخرین بررسی:** 2026-07-25

---

## فهرست مطالب

1. [پیش‌نیازها](#1-پیش‌نیازها)
2. [تنظیمات .env](#2-تنظیمات-env)
3. [زیرساخت Docker](#3-زیرساخت-docker)
4. [دیتابیس PostgreSQL](#4-دیتابیس-postgresql)
5. [MinIO (Bucket Initialization)](#5-minio-bucket-initialization)
6. [Redis Cluster](#6-redis-cluster)
7. [Strapi CMS](#7-strapi-cms)
8. [Saleor Commerce](#8-saleor-commerce)
9. [Webhook Setup](#9-webhook-setup)
10. [Custom API (Node.js)](#10-custom-api-nodejs)
11. [Web Frontend (Next.js)](#11-web-frontend-nextjs)
12. [Performance Layer (HAProxy/Varnish/NGINX)](#12-performance-layer)
13. [SSL/TLS & Traefik](#13-ssltls--traefik)
14. [Authelia SSO](#14-authelia-sso)
15. [Cache Purge System](#15-cache-purge-system)
16. [Monitoring & Observability](#16-monitoring--observability)
17. [Post-Deployment Verification](#17-post-deployment-verification)
18. [Production Hardening](#18-production-hardening)

---

## 1. پیش‌نیازها

| # | بررسی | وضعیت |
|---|-------|-------|
| 1.1 | Docker v24.0+ نصب است | ☐ |
| 1.2 | Docker Compose plugin (v2) نصب است | ☐ |
| 1.3 | حداقل 4 CPU core و 8GB RAM در دسترس | ☐ |
| 1.4 | فایل `.env` از `.env.example` کپی و پر شده | ☐ |
| 1.5 | فایل `.env.resources` تولید شده (`./pixelstack resources regen 85`) | ☐ |
| 1.6 | DNS records: `*.pixelstack.cloud` → IP سرور | ☐ |
| 1.7 | پورت‌های 80، 443، 8089 باز هستند | ☐ |
| 1.8 | `NPM_CONFIG_REGISTRY` تنظیم شده (Nexus یا npmjs) | ☐ |

---

## 2. تنظیمات .env

### 2.1 متغیرهای بحرانی (حتماً عوض شوند)

| # | متغیر | مقدار فعلی | مقدار جدید | وضعیت |
|---|--------|-----------|-----------|-------|
| 2.1.1 | `STRAPI_JWT_SECRET` | `your-jwt-secret-key-here` | `openssl rand -hex 32` | ☐ |
| 2.1.2 | `STRAPI_ADMIN_JWT_SECRET` | `your-admin-jwt-secret-key-here` | `openssl rand -hex 32` | ☐ |
| 2.1.3 | `STRAPI_API_TOKEN_SALT` | `your-api-token-salt-here` | `openssl rand -hex 32` | ☐ |
| 2.1.4 | `SALEOR_SECRET_KEY` | `your-very-long-secret-key-here` | `openssl rand -hex 32` | ☐ |
| 2.1.5 | `JWT_ACCESS_SECRET` | `psk_jwt_access_secret_2025_32chars!!` | `openssl rand -hex 32` | ☐ |
| 2.1.6 | `JWT_REFRESH_SECRET` | `psk_jwt_refresh_secret_2025_32chars` | `openssl rand -hex 32` | ☐ |
| 2.1.7 | `REVALIDATE_SECRET` | `pixelstack_revalidate_secret_2025` | `openssl rand -hex 32` | ☐ |
| 2.1.8 | `SALEOR_WEBHOOK_SECRET` | `pixelstack_saleor_webhook_8f3kQ9xWm2` | رمز قوی جدید | ☐ |
| 2.1.9 | `SALEOR_ADMIN_AUTH_TOKEN` | `xpWtvIkeI7eEO8NHqAYSMEj9PDFTpr` | توکن جدید از Saleor Dashboard | ☐ |
| 2.1.10 | `SALEOR_PAYMENT_APP_TOKEN` | `9mLuIfVPStUl4QkpM7S3U3Se1djneq` | توکن جدید از Saleor Dashboard | ☐ |
| 2.1.11 | `AUTHELIA_JWT_SECRET` | مقدار فعلی | `openssl rand -hex 32` | ☐ |
| 2.1.12 | `AUTHELIA_SESSION_SECRET` | مقدار فعلی | `openssl rand -hex 32` | ☐ |
| 2.1.13 | `AUTHELIA_STORAGE_ENCRYPTION_KEY` | مقدار فعلی | `openssl rand -hex 32` | ☐ |

### 2.2 متغیرهای محیطی

| # | متغیر | مقدار پروداکشن | وضعیت |
|---|--------|---------------|-------|
| 2.2.1 | `NODE_ENV` | `production` | ☐ |
| 2.2.2 | `OTP_DEBUG_MODE` | `false` (حتماً `false` باشد!) | ☐ |
| 2.2.3 | `LOG_LEVEL` | `warn` یا `error` (نه `debug`) | ☐ |
| 2.2.4 | `STRAPI_PRODUCTION_MODE` | `true` | ☐ |
| 2.2.5 | `NODE_OPTIONS` | `--max-old-space-size=4096` | ☐ |

### 2.3 دامنه و URLها

| # | متغیر | مقدار | وضعیت |
|---|--------|-------|-------|
| 2.3.1 | `DOMAIN_NAME` | `pixelstack.cloud` | ☐ |
| 2.3.2 | `API_BASE_URL` (internal) | `http://custom-api:3000` | ☐ |
| 2.3.3 | `NEXT_PUBLIC_API_URL` (public) | `https://api.pixelstack.cloud` | ☐ |
| 2.3.4 | `NEXT_PUBLIC_STRAPI_API_URL` | `https://cms.pixelstack.cloud` | ☐ |
| 2.3.5 | `NEXT_PUBLIC_SALEOR_URL` | `https://api-saleor.pixelstack.cloud/graphql/` | ☐ |
| 2.3.6 | `NEXTJS_INTERNAL_URL` | `http://web-frontend:3001` | ☐ |
| 2.3.7 | `VARNISH_INTERNAL_URL` | `http://varnish-cache:80` | ☐ |

---

## 3. زیرساخت Docker

### 3.1 بررسی docker-compose.yml

| # | بررسی | فایل | وضعیت |
|---|-------|------|-------|
| 3.1.1 | `COMPOSE_PARALLEL_LIMIT=2` تنظیم شده | `.env` | ☐ |
| 3.1.2 | Resource limits در `.env.resources` تعریف شده | `.env.resources` | ☐ |
| 3.1.3 | `docker-compose.override.yml` فقط در dev فعال است | ریشه پروژه | ☐ |
| 3.1.4 | `restart: unless-stopped` روی تمام سرویس‌ها | `docker-compose.yml` | ☐ |

### 3.2 شبکه

| # | بررسی | وضعیت |
|---|-------|-------|
| 3.2.1 | `pixelstack-network` وجود دارد | ☐ |
| 3.2.2 | تمام سرویس‌ها به شبکه متصل هستند | ☐ |

---

## 4. دیتابیس PostgreSQL

### 4.1 Cluster اولیه

| # | بررسی | وضعیت |
|---|-------|-------|
| 4.1.1 | `postgres-primary` سالم اجرا می‌شود | ☐ |
| 4.1.2 | `postgres-replica-1` در حالت streaming replication است | ☐ |
| 4.1.3 | `postgres-replica-2` در حالت streaming replication است | ☐ |
| 4.1.4 | `pgbouncer` فعال است (auth_type = scram-sha-256) | ☐ |
| 4.1.5 | `max_locks_per_transaction = 256` روی replicaها تنظیم شده | ☐ |
| 4.1.6 | User `replicator` با `REPLICATION` privilege وجود دارد | ☐ |

### 4.2 دیتابیس‌ها

| # | دیتابیس | بررسی | وضعیت |
|---|---------|-------|-------|
| 4.2.1 | `pixelstack_db` | Custom API tables وجود دارند | ☐ |
| 4.2.2 | `strapi_core_db` | Strapi tables توسط Knex ساخته شده | ☐ |
| 4.2.3 | `saleor` | Saleor tables وجود دارند | ☐ |

### 4.3 Verify

```bash
# بررسی replication lag
docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c \
  "SELECT client_addr, state, sent_lsn, replay_lsn, lag_bytes FROM pg_stat_replication;"

# بررسی اتصال PgBouncer
docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c "SELECT NOW();"
```

---

## 5. MinIO (Bucket Initialization)

### 5.1 سرویس‌ها

| # | بررسی | وضعیت |
|---|-------|-------|
| 5.1.1 | `minio-1` تا `minio-4` اجرا شده‌اند | ☐ |
| 5.1.2 | `minio-lb` (nginx load balancer) فعال است | ☐ |
| 5.1.3 | `createbuckets` اجرا شده و موفق بوده | ☐ |

### 5.2 Buckets

| # | Bucket | بررسی | وضعیت |
|---|--------|-------|-------|
| 5.2.1 | `strapi-uploads` | `mc anonymous set download` اعمال شده | ☐ |
| 5.2.2 | `saleor-media` | `mc anonymous set download` اعمال شده | ☐ |

### 5.3 Verify

```bash
# بررسی buckets
docker exec pixelstack_minio_setup mc alias set mycluster http://minio-lb:9000 $MINIO_ROOT_USER $MINIO_ROOT_PASSWORD
docker exec pixelstack_minio_setup mc ls mycluster/

# بررسی health
curl -sf http://minio-lb:9000/minio/health/live
```

---

## 6. Redis Cluster

| # | بررسی | وضعیت |
|---|-------|-------|
| 6.1 | `redis-master` اجرا شده | ☐ |
| 6.2 | `redis-replica-1` و `redis-replica-2` متصل هستند | ☐ |
| 6.3 | 3 Redis Sentinel فعال هستند | ☐ |
| 6.4 | `redis-cli -h redis-master -a $REDIS_PASSWORD ping` → PONG | ☐ |

---

## 7. Strapi CMS

### 7.1 Build و اجرا

| # | بررسی | وضعیت |
|---|-------|-------|
| 7.1.1 | `STRAPI_PRODUCTION_MODE=true` | ☐ |
| 7.1.2 | `strapi build` موفق بوده | ☐ |
| 7.1.3 | `strapi start` اجرا شده | ☐ |
| 7.1.4 | `curl -sf http://strapi-enterprise:1337/_health` → 200 | ☐ |

### 7.2 MinIO Upload Provider

| # | بررسی | وضعیت |
|---|-------|-------|
| 7.2.1 | `MINIO_ENDPOINT=minio-lb:9000` | ☐ |
| 7.2.2 | `MINIO_BUCKET=strapi-uploads` | ☐ |
| 7.2.3 | `MINIO_PUBLIC_URL=https://media.pixelstack.cloud/strapi-uploads` | ☐ |
| 7.2.4 | CSP در `cms-enterprise/config/middlewares.js` شامل `media.pixelstack.cloud` است | ☐ |

### 7.3 Content Types

| # | بررسی | وضعیت |
|---|-------|-------|
| 7.3.1 | صفحات (Pages) با block layout وجود دارند | ☐ |
| 7.3.2 | `components_blocks_product_references` شامل `saleor_id` معتبر است | ☐ |
| 7.3.3 | `saleor_id` ها با padding صحیح base64 هستند (مثلاً `UHJvZHVjdDoxNjM=`) | ☐ |

### 7.4 API Token

| # | بررسی | وضعیت |
|---|-------|-------|
| 7.4.1 | `STRAPI_API_TOKEN` در `.env` معتبر است | ☐ |
| 7.4.2 | Token دسترسی `read-only` به content types دارد | ☐ |

---

## 8. Saleor Commerce

### 8.1 سرویس‌ها

| # | بررسی | وضعیت |
|---|-------|-------|
| 8.1.1 | `saleor-db` اجرا شده | ☐ |
| 8.1.2 | `saleor-api` با 4 workers اجرا شده | ☐ |
| 8.1.3 | `saleor-worker` با autoscale 2→8 اجرا شده | ☐ |
| 8.1.4 | `saleor-dashboard` قابل دسترسی است | ☐ |

### 8.2 تنظیمات اولیه

| # | بررسی | وضعیت |
|---|-------|-------|
| 8.2.1 | Superuser ایجاد شده (`python manage.py createsuperuser`) | ☐ |
| 8.2.2 | `SALEOR_SECRET_KEY` رمز قوی دارد | ☐ |
| 8.2.3 | `SALEOR_DB_PASSWORD` با `.env` مچ است | ☐ |
| 8.2.4 | `DATABASE_URL` و `DATABASE_URL_REPLICA` تنظیم شده | ☐ |
| 8.2.5 | Channel `default-channel` وجود دارد | ☐ |

### 8.3 Payment App

| # | بررسی | وضعیت |
|---|-------|-------|
| 8.3.1 | App "PixelStack Payment" در Dashboard ساخته شده | ☐ |
| 8.3.2 | دسترسی `HANDLE_PAYMENTS` و `HANDLE_CHECKOUTS` داده شده | ☐ |
| 8.3.3 | `SALEOR_PAYMENT_APP_TOKEN` در `docker-compose.yml` تنظیم شده | ☐ |
| 8.3.4 | `PAYMENT_CALLBACK_URL=https://api.pixelstack.cloud` | ☐ |

---

## 9. Webhook Setup

### 9.1 ایجاد Webhook در Saleor Dashboard

| # | مرحله | وضعیت |
|---|-------|-------|
| 9.1.1 | به Saleor Dashboard برو → `http://dashboard.pixelstack.cloud` | ☐ |
| 9.1.2 | **Apps** → **Create App** → نام: `PixelStack` → Save | ☐ |
| 9.1.3 | داخل App → **Create Webhook** | ☐ |
| 9.1.4 | **Name:** `Product Update` | ☐ |
| 9.1.5 | **Target URL:** `http://custom-api:3000/api/webhooks/saleor/product` | ☐ |
| 9.1.6 | **Secret:** مقدار `SALEOR_WEBHOOK_SECRET` از `.env` | ☐ |
| 9.1.7 | **Events:** `Product created`, `Product updated`, `Product deleted` | ☐ |
| 9.1.8 | **Save** → Toggle **Active** | ☐ |

### 9.2 تست Webhook

```bash
# تست دستی cache purge
curl -X POST http://api.pixelstack.cloud/api/cache/purge \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{"slug": "homepage"}'

# بررسی لاگ‌ها
./pixelstack logs custom-api | grep "Saleor Webhook"
```

### 9.3 فلوی Webhook

وقتی محصول در Saleor تغییر می‌کند:
1. `product_details_view` + `products_search_view` رفرش می‌شوند
2. Redis layout cache پاک می‌شود
3. Multi-tier cache (L1 + L2) پاک می‌شود
4. Next.js ISR صفحات `/products` و `/product/{slug}` ریوالیدیت می‌شود
5. Varnish cache (`PURGE` + `BAN`) پاک می‌شود

---

## 10. Custom API (Node.js)

### 10.1 اجرا

| # | بررسی | وضعیت |
|---|-------|-------|
| 10.1.1 | 4 worker فعال هستند (1 master + 4 workers) | ☐ |
| 10.1.2 | `curl -sf http://custom-api:3000/health` → `{"status":"healthy"}` | ☐ |
| 10.1.3 | `curl -sf http://custom-api:3000/health/detailed` → اطلاعات کامل | ☐ |

### 10.2 اتصالات

| # | بررسی | وضعیت |
|---|-------|-------|
| 10.2.1 | Write pool → PgBouncer → postgres-primary | ☐ |
| 10.2.2 | Read pool → postgres-replica-1 | ☐ |
| 10.2.3 | Redis → redis-master | ☐ |
| 10.2.4 | Strapi → strapi-enterprise:1337 | ☐ |
| 10.2.5 | Saleor → saleor-api:8000/graphql/ | ☐ |
| 10.2.6 | Artemis → artemis-api:3100 | ☐ |

### 10.3 Rate Limiting

| # | Endpoint | Limit | وضعیت |
|---|----------|-------|-------|
| 10.3.1 | `/api/auth/login` | 5 req / 15 min | ☐ |
| 10.3.2 | `/api/auth/register` | 5 req / 15 min | ☐ |
| 10.3.3 | `/api/auth/refresh` | 20 req / 15 min | ☐ |
| 10.3.4 | Browsing | 200 req / min | ☐ |

---

## 11. Web Frontend (Next.js)

### 11.1 اجرا

| # | بررسی | وضعیت |
|---|-------|-------|
| 11.1.1 | `web-frontend` روی port 3001 اجرا شده | ☐ |
| 11.1.2 | `curl -sf http://web-frontend:3001/health` → 200 | ☐ |
| 11.1.3 | `STANDALONE` output فعال است | ☐ |

### 11.2 تنظیمات

| # | بررسی | وضعیت |
|---|-------|-------|
| 11.2.1 | `NEXT_PUBLIC_API_URL` به `https://api.pixelstack.cloud` اشاره می‌کند | ☐ |
| 11.2.2 | `NEXT_PUBLIC_STRAPI_API_URL` به `https://cms.pixelstack.cloud` اشاره می‌کند | ☐ |
| 11.2.3 | `NEXT_PUBLIC_SALEOR_URL` به `https://api-saleor.pixelstack.cloud/graphql/` اشاره می‌کند | ☐ |
| 11.2.4 | Image loader (`src/lib/image-loader.ts`) فعال است | ☐ |
| 11.2.5 | Font: Inter + Arad Variable لود می‌شوند | ☐ |
| 11.2.6 | i18n: `en` و `fa` فعال هستند | ☐ |

---

## 12. Performance Layer

### 12.1 HAProxy

| # | بررسی | وضعیت |
|---|-------|-------|
| 12.1.1 | `haproxy.cfg` پیکربندی شده (8 threads, 30K maxconn) | ☐ |
| 12.1.2 | Dashboard در `https://haproxy.pixelstack.cloud` قابل دسترسی | ☐ |
| 12.1.3 | `stats uri /` تنظیم شده | ☐ |

### 12.2 Varnish

| # | بررسی | وضعیت |
|---|-------|-------|
| 12.2.1 | `default.vcl` پیکربندی شده (10GB RAM, 4000 threads) | ☐ |
| 12.2.2 | Cache hit ratio بررسی شده | ☐ |
| 12.2.3 | `PURGE` و `BAN` فالبک‌ها فعال هستند | ☐ |

### 12.3 NGINX

| # | بررسی | وضعیت |
|---|-------|-------|
| 12.3.1 | `nginx.conf` پیکربندی شده (Brotli/Gzip) | ☐ |
| 12.3.2 | Static cache فعال است | ☐ |
| 12.3.3 | Image caching فعال است | ☐ |

### 12.4 فلوی درخواست

```
Client → Traefik (443) → HAProxy (80) → Varnish (80) → NGINX (80) → web-frontend (3001)
```

---

## 13. SSL/TLS & Traefik

### 13.1 گواهی SSL

| # | بررسی | وضعیت |
|---|-------|-------|
| 13.1.1 | Wildcard certificate (`*.pixelstack.cloud`) وجود دارد | ☐ |
| 13.1.2 | `traefik/dynamic/tls.yml` پیکربندی شده | ☐ |
| 13.1.3 | Let's Encrypt ACME فعال است (یا self-signed برای dev) | ☐ |

### 13.2 Traefik

| # | بررسی | وضعیت |
|---|-------|-------|
| 13.2.1 | `--api.insecure=false` | ☐ |
| 13.2.2 | HTTP → HTTPS redirect فعال است | ☐ |
| 13.2.3 | Healthcheck: `traefik healthcheck --ping` | ☐ |
| 13.2.4 | Dashboard پشت Authelia middleware است | ☐ |

### 13.3 DNS Records

| # | Record | IP | وضعیت |
|---|--------|-----|-------|
| 13.3.1 | `*.pixelstack.cloud` (wildcard A) | سرور IP | ☐ |
| 13.3.2 | `pixelstack.cloud` → سرور IP | ☐ |
| 13.3.3 | `api.pixelstack.cloud` → سرور IP | ☐ |
| 13.3.4 | `cms.pixelstack.cloud` → سرور IP | ☐ |
| 13.3.5 | `admin.pixelstack.cloud` → سرور IP | ☐ |
| 13.3.6 | `dashboard.pixelstack.cloud` → سرور IP | ☐ |
| 13.3.7 | `media.pixelstack.cloud` → سرور IP | ☐ |
| 13.3.8 | `auth.pixelstack.cloud` → سرور IP | ☐ |

---

## 14. Authelia SSO

### 14.1 پیکربندی

| # | بررسی | وضعیت |
|---|-------|-------|
| 14.1.1 | `authelia/configuration.yml` پیکربندی شده | ☐ |
| 14.1.2 | `authelia/users_database.yml` کاربر admin دارد | ☐ |
| 14.1.3 | `AUTHELIA_JWT_SECRET` رمز قوی دارد | ☐ |
| 14.1.4 | `AUTHELIA_SESSION_SECRET` رمز قوی دارد | ☐ |

### 14.2 TOTP

| # | بررسی | وضعیت |
|---|-------|-------|
| 14.2.1 | کاربر admin TOTP ثبت کرده | ☐ |
| 14.2.2 | Tier 1 routes (redis, traefik, ops, alerts) نیاز به TOTP دارند | ☐ |
| 14.2.3 | Tier 2 routes (prometheus, tracing, mail, db) فقط password نیاز دارند | ☐ |

### 14.3 تست

```bash
# تست Authelia
curl -I http://auth.pixelstack.cloud
# باید redirect به صفحه login شود
```

---

## 15. Cache Purge System

### 15.1 تست دستی

```bash
# Cache purge برای یک صفحه خاص
curl -X POST https://api.pixelstack.cloud/api/cache/purge \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{"slug": "homepage"}'

# Cache purge برای همه صفحات
curl -X POST https://api.pixelstack.cloud/api/cache/purge \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### 15.2 لایه‌های Cache

| # | لایه | نحوه پاک کردن | وضعیت |
|---|------|---------------|-------|
| 15.2.1 | L1 (in-process LRU) | `multiTierInvalidate()` | ☐ |
| 15.2.2 | L2 (Redis layout keys) | `clearLayoutCache()` | ☐ |
| 15.2.3 | Next.js ISR | `POST /api/revalidate` | ☐ |
| 15.2.4 | Varnish | `PURGE` + `BAN` | ☐ |

---

## 16. Monitoring & Observability

| # | بررسی | وضعیت |
|---|-------|-------|
| 16.1 | Prometheus فعال است | ☐ |
| 16.2 | Grafana در `https://monitor.pixelstack.cloud` قابل دسترسی | ☐ |
| 16.3 | Jaeger tracing فعال است (OTEL) | ☐ |
| 16.4 | AlertManager پیکربندی شده | ☐ |
| 16.5 | Node Exporter فعال است | ☐ |
| 16.6 | cAdvisor فعال است | ☐ |

---

## 17. Post-Deployment Verification

### 17.1 Health Checks

```bash
# بررسی وضعیت تمام containers
./pixelstack status

# بررسی سلامت سیستم
./pixelstack doctor

# تست health endpoints
curl -sf http://pixelstack.cloud/health
curl -sf http://api.pixelstack.cloud/health
curl -sf http://cms.pixelstack.cloud/_health
curl -sf http://api-saleor.pixelstack.cloud/graphql/
```

### 17.2 تست فلوی کاربر

| # | تست | وضعیت |
|---|-----|-------|
| 17.2.1 | صفحه اصلی لود می‌شود | ☐ |
| 17.2.2 | لیست محصولات نمایش داده می‌شود | ☐ |
| 17.2.3 | جستجو کار می‌کند | ☐ |
| 17.2.4 | لاگین با email کار می‌کند | ☐ |
| 17.2.5 | لاگین با phone (OTP) کار می‌کند | ☐ |
| 17.2.6 | سبد خرید کار می‌کند | ☐ |
| 17.2.7 | Checkout و پرداخت (ZarinPal sandbox) کار می‌کند | ☐ |
| 17.2.8 | داشبورد کاربر لود می‌شود | ☐ |
| 17.2.9 | RTL برای زبان فارسی صحیح است | ☐ |
| 17.2.10 | تصاویر از MinIO لود می‌شوند | ☐ |

### 17.3 تست عملکرد

| # | تست | وضعیت |
|---|-----|-------|
| 17.3.1 | Lighthouse Mobile Score ≥ 70 | ☐ |
| 17.3.2 | Cache Hit Ratio ≥ 80% (static assets) | ☐ |
| 17.3.3 | پاسخ health check < 100ms | ☐ |

---

## 18. Production Hardening

### 18.1 امنیت

| # | بررسی | وضعیت |
|---|-------|-------|
| 18.1.1 | تمام پسوردهای پیش‌فرض عوض شده‌اند | ☐ |
| 18.1.2 | `OTP_DEBUG_MODE=false` | ☐ |
| 18.1.3 | `LOG_LEVEL=warn` یا `error` | ☐ |
| 18.1.4 | Docker socket فقط خواندنی است (`:ro`) | ☐ |
| 18.1.5 | پورت‌های داخلی (5432, 6379) از اینترنت اکسپوز نیستند | ☐ |
| 18.1.6 | Authelia روی تمام DevOps tools فعال است | ☐ |

### 18.2 عملکرد

| # | بررسی | وضعیت |
|---|-------|-------|
| 18.2.1 | Resource limits در `.env.resources` تنظیم شده | ☐ |
| 18.2.2 | Node.js `--max-old-space-size` تنظیم شده | ☐ |
| 18.2.3 | PgBouncer `auth_type = scram-sha-256` | ☐ |
| 18.2.4 | PostgreSQL `max_connections = 1000` | ☐ |

### 18.3 Backup

| # | بررسی | وضعیت |
|---|-------|-------|
| 18.3.1 | `postgres-backup` سرویس فعال است | ☐ |
| 18.3.2 | Backup hourly اجرا می‌شود | ☐ |
| 18.3.3 | Restore test انجام شده | ☐ |

### 18.4 حذف debug موقت

| # | بررسی | وضعیت |
|---|-------|-------|
| 18.4.1 | `OTP_DEBUG_MODE=false` | ☐ |
| 18.4.2 | `LOG_LEVEL=warn` (نه `debug`) | ☐ |
| 18.4.3 | Hardcoded IPs در CORS حذف شده‌اند | ☐ |
| 18.4.4 | Mock data در admin endpoints جایگزین شده | ☐ |

---

## فرمان‌های مفید

```bash
# شروع کامل
./pixelstack up

# شروع فقط سرویس‌های خاص
./pixelstack up custom web strapi

# rebuild و شروع
./pixelstack up --build custom

# لاگ‌ها
./pixelstack logs custom-api
./pixelstack logs web-frontend
./pixelstack logs strapi-enterprise

# بررسی وضعیت
./pixelstack status
./pixelstack doctor

# ریستارت یک سرویس
./pixelstack restart custom-api

# تست اتصال دیتابیس
docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c "SELECT NOW();"

# تست اتصال Redis
docker exec pixelstack_redis_master redis-cli -a $REDIS_PASSWORD ping
```

---

## نکات مهم

1. **هرگز** `docker volume prune -f` اجرا نکنید
2. **همیشه** از `./pixelstack` به جای `docker compose` مستقیم استفاده کنید
3. **قبل از هر change** ابتدا `./pixelstack status` اجرا کنید
4. **OTP_DEBUG_MODE** را قبل از پروداکشن حتماً `false` کنید
5. **Webhook** را بعد از بالا آمدن کامل سرویس‌ها تنظیم کنید
6. **SSL** را فقط با دامنه واقعی فعال کنید (نه self-signed در پروداکشن)
