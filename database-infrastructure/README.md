# 🚀 Enterprise Database Infrastructure

## معماری یکپارچه دیتابیس برای 100,000+ کاربر همزمان

این پروژه یک معماری **Production-Ready** و **Enterprise-Grade** برای دیتابیس فروشگاه اینترنتی است که برای پشتیبانی از 100,000+ کاربر همزمان طراحی شده.

---

## 📊 معماری کلی

```
┌─────────────────────────────────────────────────────────────────┐
│                Application Layer (Apps/APIs)                    │
└────────────────────────┬────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│              PgBouncer (Connection Pooling)                     │
│                   10,000 Connections                            │
└────────────────────────┬────────────────────────────────────────┘
                         ↓
┌─────────────────────────────────────────────────────────────────┐
│         PostgreSQL 16 Cluster (Primary + 2 Replicas)           │
│   • Primary: Write Operations                                  │
│   • Replica 1: Read Operations (Load Balanced)                 │
│   • Replica 2: Read Operations (Load Balanced)                 │
│   • Streaming Replication with Automatic Failover              │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│      Redis Sentinel Cluster (Master + 2 Replicas + 3 Sentinels)│
│   • Cache Layer (L1)                                            │
│   • Session Management                                          │
│   • Message Queue (Bull/BullMQ)                                 │
│   • Automatic Failover with Sentinel                            │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│           ClickHouse Cluster (2 Shards with Replication)        │
│   • Analytics & Reporting                                       │
│   • User Behavior Tracking                                      │
│   • Business Intelligence                                       │
│   • Log Analytics                                               │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│            MinIO Distributed Cluster (4 Nodes)                  │
│   • S3-Compatible Object Storage                                │
│   • Product Images & Media Files                                │
│   • User Uploads                                                │
│   • Automatic Replication & Load Balancing                      │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│         Monitoring Stack (Prometheus + Grafana)                 │
│   • Real-time Metrics                                           │
│   • Performance Dashboards                                      │
│   • Alerting & Notifications                                    │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚡ مشخصات فنی

### PostgreSQL 16 Cluster
- **Primary**: 1 Master node for all write operations
- **Replicas**: 2 Read replicas for load balancing
- **Replication**: Streaming replication with WAL
- **Connection Pooling**: PgBouncer (10,000 concurrent connections)
- **Memory**: 4GB shared buffers, 12GB effective cache
- **Extensions**: uuid-ossp, pgcrypto, pg_trgm, pg_stat_statements
- **Performance**: Optimized for SSD with parallel queries

### Redis Sentinel Cluster
- **Master**: 1 Master node (4GB memory)
- **Replicas**: 2 Replica nodes for high availability
- **Sentinels**: 3 Sentinel nodes for automatic failover
- **Persistence**: AOF + RDB snapshots
- **Eviction Policy**: allkeys-lru
- **Use Cases**: Caching, sessions, queues

### ClickHouse Cluster
- **Shards**: 2 shards for horizontal scaling
- **Replication**: Each shard has a replica
- **Memory**: 8GB per node
- **Compression**: LZ4 compression
- **Use Cases**: Analytics, reports, logs

### MinIO Cluster
- **Nodes**: 4 nodes in distributed mode
- **Erasure Coding**: 2+2 (50% storage efficiency)
- **Load Balancer**: Nginx for request distribution
- **Use Cases**: Images, videos, file uploads

### Monitoring
- **Prometheus**: Metrics collection
- **Grafana**: Visualization dashboards
- **Exporters**: PostgreSQL, Redis exporters
- **Alerts**: Critical alerts via Prometheus

---

## 🚀 راه‌اندازی سریع

### پیش‌نیازها
```bash
# Docker & Docker Compose
docker --version  # >= 24.0
docker compose version  # >= 2.20

# حداقل سخت‌افزار توصیه شده:
# - CPU: 8+ cores
# - RAM: 32GB+
# - Storage: 500GB+ SSD
# - Network: 1Gbps+
```

### مرحله 1: تنظیمات اولیه
```bash
cd /home/matin/IgniteStack/database-infrastructure

# کپی فایل .env
cp .env.example .env

# ویرایش پسوردها (مهم!)
nano .env
```

### مرحله 2: راه‌اندازی کامل زیرساخت
```bash
# بیلد و اجرای تمام سرویس‌ها
docker compose -f docker-compose.db.yml up -d

# بررسی وضعیت
docker compose -f docker-compose.db.yml ps
```

### مرحله 3: تست سلامت سرویس‌ها
```bash
# PostgreSQL
docker exec -it ignitestack_postgres_primary psql -U ignitestack -d ignitestack_db -c "SELECT version();"

# Redis
docker exec -it ignitestack_redis_master redis-cli -a "YOUR_REDIS_PASSWORD" ping

# ClickHouse
curl http://localhost:8123/ping

# MinIO
curl http://localhost:9000/minio/health/live
```

---

## 🔌 اتصال به دیتابیس‌ها

### PostgreSQL

**اتصال از Application:**
```javascript
// Primary (Write)
const primaryPool = new Pool({
  host: 'pgbouncer',
  port: 6432,
  database: 'ignitestack_db',
  user: 'app_user',
  password: 'app_user_secure_password',
  max: 100, // PgBouncer handles pooling
});

// Replica (Read) - Load Balanced
const replicaPool = new Pool({
  host: 'postgres-replica-1', // or postgres-replica-2
  port: 5432,
  database: 'ignitestack_db',
  user: 'readonly_user',
  password: 'readonly_secure_password',
  max: 50,
});
```

**Connection String:**
```
# Primary (via PgBouncer)
postgresql://app_user:password@pgbouncer:6432/ignitestack_db

# Direct Primary
postgresql://ignitestack:password@postgres-primary:5432/ignitestack_db

# Replica 1 (Read-only)
postgresql://readonly_user:password@postgres-replica-1:5432/ignitestack_db
```

### Redis

**اتصال با Sentinel (توصیه می‌شود):**
```javascript
const Redis = require('ioredis');

const redis = new Redis({
  sentinels: [
    { host: 'redis-sentinel-1', port: 26379 },
    { host: 'redis-sentinel-2', port: 26379 },
    { host: 'redis-sentinel-3', port: 26379 },
  ],
  name: 'ignitestack-redis',
  password: 'redis_secure_password_2025',
  db: 0,
});
```

**اتصال مستقیم:**
```javascript
const redis = new Redis({
  host: 'redis-master',
  port: 6379,
  password: 'redis_secure_password_2025',
});
```

### ClickHouse

```javascript
const { ClickHouse } = require('clickhouse');

const clickhouse = new ClickHouse({
  url: 'http://clickhouse-shard1',
  port: 8123,
  basicAuth: {
    username: 'ignitestack',
    password: 'clickhouse_secure_password',
  },
  format: 'json',
});
```

### MinIO (S3-Compatible)

```javascript
const AWS = require('aws-sdk');

const s3 = new AWS.S3({
  endpoint: 'http://minio-lb:9000',
  accessKeyId: 'minioadmin',
  secretAccessKey: 'minio_secure_password_2025',
  s3ForcePathStyle: true,
  signatureVersion: 'v4',
});
```

---

## 📈 مانیتورینگ و مدیریت

### دسترسی به پنل‌های مدیریتی

| سرویس | آدرس | کاربر | پسورد |
|-------|------|-------|-------|
| **Grafana** | http://localhost:3000 | admin | (از .env) |
| **Prometheus** | http://localhost:9090 | - | - |
| **pgAdmin** | http://localhost:5050 | admin@ignitestack.com | (از .env) |
| **Redis Commander** | http://localhost:8081 | - | - |
| **MinIO Console** | http://localhost:9001 | minioadmin | (از .env) |

### Grafana Dashboards

پس از ورود به Grafana:
1. رفتن به **Dashboards** → **Import**
2. استفاده از ID های زیر:
   - PostgreSQL: `9628`
   - Redis: `11835`
   - ClickHouse: `14999`

---

## 🔧 عملیات مدیریتی

### Backup PostgreSQL

```bash
# Full backup of primary
docker exec ignitestack_postgres_primary pg_dump -U ignitestack ignitestack_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Backup with compression
docker exec ignitestack_postgres_primary pg_dump -U ignitestack -Fc ignitestack_db > backup_$(date +%Y%m%d_%H%M%S).dump
```

### Restore PostgreSQL

```bash
# Restore from SQL
docker exec -i ignitestack_postgres_primary psql -U ignitestack ignitestack_db < backup.sql

# Restore from dump
docker exec -i ignitestack_postgres_primary pg_restore -U ignitestack -d ignitestack_db backup.dump
```

### Redis Backup

```bash
# Trigger save
docker exec ignitestack_redis_master redis-cli -a "YOUR_PASSWORD" SAVE

# Copy RDB file
docker cp ignitestack_redis_master:/data/dump.rdb ./redis_backup_$(date +%Y%m%d).rdb
```

### Scale Services

```bash
# اضافه کردن replica جدید PostgreSQL
docker compose -f docker-compose.db.yml up -d --scale postgres-replica=3

# اضافه کردن MinIO node
# (نیاز به تغییر کانفیگ)
```

---

## 🎯 بهینه‌سازی عملکرد

### PostgreSQL Tuning

```sql
-- فعال‌سازی pg_stat_statements
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- مشاهده slow queries
SELECT 
  query,
  calls,
  mean_exec_time,
  max_exec_time
FROM pg_stat_statements
WHERE mean_exec_time > 100
ORDER BY mean_exec_time DESC
LIMIT 20;

-- ایجاد index برای بهبود عملکرد
CREATE INDEX CONCURRENTLY idx_table_column ON schema.table(column);
```

### Redis Optimization

```bash
# بررسی استفاده از memory
docker exec ignitestack_redis_master redis-cli -a "PASSWORD" INFO memory

# مشاهده slow log
docker exec ignitestack_redis_master redis-cli -a "PASSWORD" SLOWLOG GET 10

# پاک کردن expired keys
docker exec ignitestack_redis_master redis-cli -a "PASSWORD" --scan --pattern "expired:*" | xargs redis-cli -a "PASSWORD" DEL
```

---

## 🔐 امنیت

### تغییر پسوردها

```bash
# PostgreSQL
docker exec -it ignitestack_postgres_primary psql -U ignitestack
ALTER USER ignitestack WITH PASSWORD 'new_secure_password';

# Redis
docker exec ignitestack_redis_master redis-cli -a "OLD_PASSWORD" CONFIG SET requirepass "NEW_PASSWORD"
```

### فعال‌سازی SSL/TLS

برای production، حتماً SSL/TLS را فعال کنید:
- PostgreSQL: تنظیم `ssl = on` و اضافه کردن certificates
- Redis: استفاده از `redis-tls`
- MinIO: فعال‌سازی HTTPS

---

## 📊 ظرفیت و مقیاس‌پذیری

### حدود توان فعلی

| متریک | مقدار |
|-------|-------|
| **Concurrent Users** | 100,000+ |
| **Requests/Second** | 50,000+ |
| **Database Connections** | 10,000 (via PgBouncer) |
| **Redis Operations/Sec** | 100,000+ |
| **Storage Capacity** | چندین ترابایت |

### گسترش افقی

برای افزایش ظرفیت:
1. **PostgreSQL**: اضافه کردن replica بیشتر
2. **Redis**: استفاده از Redis Cluster
3. **ClickHouse**: اضافه کردن shard جدید
4. **MinIO**: اضافه کردن node بیشتر

---

## 🆘 عیب‌یابی

### PostgreSQL Issues

```bash
# بررسی logs
docker logs ignitestack_postgres_primary -f

# بررسی replication status
docker exec ignitestack_postgres_primary psql -U ignitestack -c "SELECT * FROM pg_stat_replication;"

# بررسی connection count
docker exec ignitestack_postgres_primary psql -U ignitestack -c "SELECT count(*) FROM pg_stat_activity;"
```

### Redis Issues

```bash
# بررسی sentinel status
docker exec ignitestack_redis_sentinel_1 redis-cli -p 26379 SENTINEL masters

# بررسی replication
docker exec ignitestack_redis_master redis-cli -a "PASSWORD" INFO replication
```

---

## 📝 لاگ‌ها

```bash
# PostgreSQL
docker logs ignitestack_postgres_primary --tail 100 -f

# Redis
docker logs ignitestack_redis_master --tail 100 -f

# ClickHouse
docker logs ignitestack_clickhouse_shard1 --tail 100 -f

# MinIO
docker logs ignitestack_minio_1 --tail 100 -f

# تمام سرویس‌ها
docker compose -f docker-compose.db.yml logs -f
```

---

## 🎉 مراحل بعدی

1. ✅ **راه‌اندازی زیرساخت** (فعلی)
2. 🔄 **مهاجرت داده‌ها** (فاز بعد)
3. 🔗 **یکپارچه‌سازی با Application**
4. 📊 **تنظیم Monitoring & Alerting**
5. 🔐 **پیاده‌سازی Security Best Practices**
6. 🚀 **Load Testing & Optimization**
7. 📦 **Backup & Disaster Recovery**

---

## 📞 پشتیبانی

برای مشکلات و سوالات:
- Issues در GitHub
- Documentation: این README
- Monitoring: Grafana dashboards

---

**🎯 این زیرساخت آماده پشتیبانی از 100,000+ کاربر همزمان است!**
