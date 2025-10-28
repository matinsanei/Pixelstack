# 🚀 راه‌اندازی سریع - Quick Start Guide

## مرحله 1: آماده‌سازی (5 دقیقه)

```bash
cd /home/matin/IgniteStack/database-infrastructure

# کپی فایل محیطی
cp .env.example .env

# ویرایش پسوردها (اختیاری برای تست)
nano .env
```

## مرحله 2: راه‌اندازی خودکار (10-15 دقیقه)

```bash
# راه‌اندازی تمام سرویس‌ها
./start.sh
```

این اسکریپت به طور خودکار:
- ✅ Docker images را pull می‌کند
- ✅ تمام سرویس‌ها را start می‌کند
- ✅ سلامت سرویس‌ها را چک می‌کند
- ✅ اطلاعات دسترسی را نمایش می‌دهد

## مرحله 3: تست سلامت

```bash
# بررسی وضعیت سرویس‌ها
./health-check.sh
```

## مرحله 4: دسترسی به پنل‌های مدیریتی

| پنل | آدرس | کاربر | پسورد |
|-----|------|-------|-------|
| **Grafana** | http://localhost:3000 | admin | (از .env) |
| **pgAdmin** | http://localhost:5050 | admin@ignitestack.com | (از .env) |
| **Redis Commander** | http://localhost:8081 | - | - |
| **MinIO Console** | http://localhost:9001 | minioadmin | (از .env) |
| **Prometheus** | http://localhost:9090 | - | - |

## دستورات مفید

### مشاهده لاگ‌ها
```bash
# تمام سرویس‌ها
docker compose -f docker-compose.db.yml logs -f

# یک سرویس خاص
docker compose -f docker-compose.db.yml logs -f postgres-primary
```

### بررسی وضعیت
```bash
docker compose -f docker-compose.db.yml ps
```

### متوقف کردن
```bash
docker compose -f docker-compose.db.yml down
```

### ری‌استارت یک سرویس
```bash
docker compose -f docker-compose.db.yml restart postgres-primary
```

### Backup
```bash
./backup.sh
```

## اتصال به دیتابیس‌ها

### PostgreSQL (via PgBouncer)
```
Host: localhost
Port: 6432
Database: ignitestack_db
User: ignitestack
Password: (از .env)
```

### Redis
```
Host: localhost
Port: 6379
Password: (از .env)
```

### ClickHouse
```
Host: localhost
Port: 8123 (HTTP) / 9000 (Native)
User: ignitestack
Password: (از .env)
```

### MinIO (S3 API)
```
Endpoint: http://localhost:9000
Access Key: minioadmin
Secret Key: (از .env)
```

## عیب‌یابی سریع

### PostgreSQL رو نمی‌بینی؟
```bash
docker logs ignitestack_postgres_primary
```

### Redis خطا می‌ده؟
```bash
docker exec -it ignitestack_redis_master redis-cli -a "PASSWORD" INFO
```

### MinIO کار نمی‌کنه؟
```bash
curl http://localhost:9000/minio/health/live
```

## مراحل بعدی

1. ✅ راه‌اندازی زیرساخت (✓ تکمیل شد)
2. 🔄 مهاجرت داده‌ها از MongoDB/SQLite
3. 🔗 اتصال Application به دیتابیس جدید
4. 📊 تنظیم Grafana Dashboards
5. 🔐 تغییر پسوردها برای Production
6. 📦 راه‌اندازی Backup خودکار

---

**🎯 سیستم آماده است! می‌تونی شروع کنی به استفاده.**
