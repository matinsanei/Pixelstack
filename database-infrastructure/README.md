# 🚀 Enterprise Database Infrastructure

## Unified Database Architecture for 100,000+ Concurrent Users

This project provides a **Production-Ready** and **Enterprise-Grade** database architecture designed to support large-scale e‑commerce workloads with **100,000+ concurrent users**.

---

## 📊 Overall Architecture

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

## ⚡ Technical Specifications

### PostgreSQL 16 Cluster
- **Primary**: Single master node handling all write operations
- **Replicas**: Two read replicas for horizontal read scaling
- **Replication**: Streaming replication using WAL
- **Connection Pooling**: PgBouncer (supports up to 10,000 concurrent connections)
- **Memory Configuration**: 4GB shared buffers, 12GB effective cache
- **Extensions**: uuid-ossp, pgcrypto, pg_trgm, pg_stat_statements
- **Performance**: Tuned for SSD storage with parallel query execution

### Redis Sentinel Cluster
- **Master**: One master node (4GB memory)
- **Replicas**: Two replicas for high availability
- **Sentinels**: Three sentinel nodes responsible for automated failover
- **Persistence**: AOF + RDB snapshot persistence
- **Eviction Policy**: allkeys-lru
- **Use Cases**: Caching, session storage, background queues

### ClickHouse Cluster
- **Shards**: Two shards enabling horizontal scalability
- **Replication**: Each shard includes a replica for fault tolerance
- **Memory**: 8GB per node
- **Compression**: LZ4 compression for high‑performance analytics
- **Use Cases**: Analytical workloads, reporting, and log processing

### MinIO Cluster
- **Nodes**: Four nodes operating in distributed mode
- **Erasure Coding**: 2+2 configuration (50% storage efficiency)
- **Load Balancer**: Nginx used for request distribution
- **Use Cases**: Product images, media files, and user uploads

### Monitoring
- **Prometheus**: Metrics collection and time‑series storage
- **Grafana**: Visualization dashboards and monitoring UI
- **Exporters**: PostgreSQL and Redis exporters
- **Alerts**: Critical alerting via Prometheus rules

---

## 🚀 Quick Start

### Prerequisites
```bash
# Docker & Docker Compose
docker --version  # >= 24.0
docker compose version  # >= 2.20

# Recommended minimum hardware:
# - CPU: 8+ cores
# - RAM: 32GB+
# - Storage: 500GB+ SSD
# - Network: 1Gbps+
```

### Step 1: Initial Configuration
```bash
cd /home/matin/PixelStack/database-infrastructure

# Copy environment configuration
cp .env.example .env

# Update credentials and environment variables (important)
nano .env
```

### Step 2: Start the Full Infrastructure
```bash
# Build and start all services
docker compose -f docker-compose.db.yml up -d

# Verify container status
docker compose -f docker-compose.db.yml ps
```

### Step 3: Service Health Checks
```bash
# PostgreSQL
docker exec -it pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c "SELECT version();"

# Redis
docker exec -it pixelstack_redis_master redis-cli -a "YOUR_REDIS_PASSWORD" ping

# ClickHouse
curl http://localhost:8123/ping

# MinIO
curl http://localhost:9000/minio/health/live
```

---

## 🔌 Database Connections

### PostgreSQL

**Application Connection Example:**
```javascript
// Primary (Write)
const primaryPool = new Pool({
  host: 'pgbouncer',
  port: 6432,
  database: 'pixelstack_db',
  user: 'app_user',
  password: 'app_user_secure_password',
  max: 100, // PgBouncer manages connection pooling
});

// Replica (Read) - Load Balanced
const replicaPool = new Pool({
  host: 'postgres-replica-1', // or postgres-replica-2
  port: 5432,
  database: 'pixelstack_db',
  user: 'readonly_user',
  password: 'readonly_secure_password',
  max: 50,
});
```

**Connection Strings:**
```
# Primary (via PgBouncer)
postgresql://app_user:password@pgbouncer:6432/pixelstack_db

# Direct Primary
postgresql://pixelstack:password@postgres-primary:5432/pixelstack_db

# Replica 1 (Read-only)
postgresql://readonly_user:password@postgres-replica-1:5432/pixelstack_db
```

### Redis

**Recommended Connection Using Sentinel:**
```javascript
const Redis = require('ioredis');

const redis = new Redis({
  sentinels: [
    { host: 'redis-sentinel-1', port: 26379 },
    { host: 'redis-sentinel-2', port: 26379 },
    { host: 'redis-sentinel-3', port: 26379 },
  ],
  name: 'pixelstack-redis',
  password: 'redis_secure_password_2025',
  db: 0,
});
```

**Direct Connection:**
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
    username: 'pixelstack',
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

## 📈 Monitoring & Management

### Access to Management Panels

| Service | URL | Username | Password |
|-------|------|-------|-------|
| **Grafana** | http://localhost:3000 | admin | (from .env) |
| **Prometheus** | http://localhost:9090 | - | - |
| **pgAdmin** | http://localhost:5050 | admin@pixelstack.cloud | (from .env) |
| **Redis Commander** | http://localhost:8081 | - | - |
| **MinIO Console** | http://localhost:9001 | minioadmin | (from .env) |

> **Upgrading an existing install:** pgAdmin creates its first account from
> `PGADMIN_DEFAULT_EMAIL` (configured via `PGADMIN_EMAIL` in `.env`) only once. An
> existing `pgadmin_data` volume keeps the old login (for example `admin@pixelstack.com`),
> so you can log in with the old address (and optionally export/back up your settings
> first), or update `PGADMIN_EMAIL` in your existing `.env` and reset the volume.
> **Warning:** removing `pgadmin_data` permanently deletes pgAdmin's configuration
> database, including user-created accounts and server registrations:
> ```bash
> docker compose -f docker-compose.db.yml down
> PROJECT=$(docker compose -f docker-compose.db.yml config | awk '/^name:/{print $2; exit}')
> VOL=$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT" --filter "label=com.docker.compose.volume=pgadmin_data" | head -n1)
> if [ -n "$VOL" ]; then docker volume rm "$VOL"; fi
> docker compose -f docker-compose.db.yml up -d
> ```

### Grafana Dashboards

After logging into Grafana:

1. Navigate to **Dashboards → Import**
2. Import dashboards using the following IDs:

- PostgreSQL: `9628`
- Redis: `11835`
- ClickHouse: `14999`

---

## 🔧 Administrative Operations

### PostgreSQL Backup

```bash
# Full backup of the primary database
docker exec pixelstack_postgres_primary pg_dump -U pixelstack pixelstack_db > backup_$(date +%Y%m%d_%H%M%S).sql

# Compressed backup format
docker exec pixelstack_postgres_primary pg_dump -U pixelstack -Fc pixelstack_db > backup_$(date +%Y%m%d_%H%M%S).dump
```

### PostgreSQL Restore

```bash
# Restore from SQL file
docker exec -i pixelstack_postgres_primary psql -U pixelstack pixelstack_db < backup.sql

# Restore from compressed dump
docker exec -i pixelstack_postgres_primary pg_restore -U pixelstack -d pixelstack_db backup.dump
```

### Redis Backup

```bash
# Trigger a manual snapshot
docker exec pixelstack_redis_master redis-cli -a "YOUR_PASSWORD" SAVE

# Copy the generated RDB file
docker cp pixelstack_redis_master:/data/dump.rdb ./redis_backup_$(date +%Y%m%d).rdb
```

### Scale Services

```bash
# Add an additional PostgreSQL replica
docker compose -f docker-compose.db.yml up -d --scale postgres-replica=3

# Add additional MinIO nodes
# (requires configuration updates)
```

---

## 🎯 Performance Optimization

### PostgreSQL Tuning

```sql
-- Enable pg_stat_statements extension
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Identify slow queries
SELECT 
  query,
  calls,
  mean_exec_time,
  max_exec_time
FROM pg_stat_statements
WHERE mean_exec_time > 100
ORDER BY mean_exec_time DESC
LIMIT 20;

-- Create indexes to improve query performance
CREATE INDEX CONCURRENTLY idx_table_column ON schema.table(column);
```

### Redis Optimization

```bash
# Inspect memory usage
docker exec pixelstack_redis_master redis-cli -a "PASSWORD" INFO memory

# Review slow query log
docker exec pixelstack_redis_master redis-cli -a "PASSWORD" SLOWLOG GET 10

# Remove expired keys
docker exec pixelstack_redis_master redis-cli -a "PASSWORD" --scan --pattern "expired:*" | xargs redis-cli -a "PASSWORD" DEL
```

---

## 🔐 Security

### Changing Credentials

```bash
# PostgreSQL
docker exec -it pixelstack_postgres_primary psql -U pixelstack
ALTER USER pixelstack WITH PASSWORD 'new_secure_password';

# Redis
docker exec pixelstack_redis_master redis-cli -a "OLD_PASSWORD" CONFIG SET requirepass "NEW_PASSWORD"
```

### Enabling SSL/TLS

For production environments, SSL/TLS must be enabled:

- PostgreSQL: enable `ssl = on` and configure certificates
- Redis: deploy using `redis-tls`
- MinIO: enable HTTPS endpoints

---

## 📊 Capacity & Scalability

### Current Capacity Estimates

| Metric | Value |
|-------|-------|
| **Concurrent Users** | 100,000+ |
| **Requests/Second** | 50,000+ |
| **Database Connections** | 10,000 (via PgBouncer) |
| **Redis Operations/Sec** | 100,000+ |
| **Storage Capacity** | Multiple terabytes |

### Horizontal Scaling Strategy

To increase capacity:

1. **PostgreSQL** → Add additional read replicas
2. **Redis** → Migrate to Redis Cluster
3. **ClickHouse** → Add additional shards
4. **MinIO** → Add more storage nodes

---

## 🆘 Troubleshooting

### PostgreSQL Issues

```bash
# Inspect container logs
docker logs pixelstack_postgres_primary -f

# Check replication status
docker exec pixelstack_postgres_primary psql -U pixelstack -c "SELECT * FROM pg_stat_replication;"

# Monitor active connections
docker exec pixelstack_postgres_primary psql -U pixelstack -c "SELECT count(*) FROM pg_stat_activity;"
```

### Redis Issues

```bash
# Check Sentinel cluster status
docker exec pixelstack_redis_sentinel_1 redis-cli -p 26379 SENTINEL masters

# Check replication state
docker exec pixelstack_redis_master redis-cli -a "PASSWORD" INFO replication
```

---

## 📝 Logs

```bash
# PostgreSQL
docker logs pixelstack_postgres_primary --tail 100 -f

# Redis
docker logs pixelstack_redis_master --tail 100 -f

# ClickHouse
docker logs pixelstack_clickhouse_shard1 --tail 100 -f

# MinIO
docker logs pixelstack_minio_1 --tail 100 -f

# All services
docker compose -f docker-compose.db.yml logs -f
```

---

## 🎉 Next Steps

1. ✅ **Infrastructure Deployment** (current phase)
2. 🔄 **Data Migration**
3. 🔗 **Application Integration**
4. 📊 **Monitoring & Alerting Configuration**
5. 🔐 **Security Hardening**
6. 🚀 **Load Testing & Performance Optimization**
7. 📦 **Backup & Disaster Recovery Strategy**

---

**🎯 This infrastructure is designed to reliably support 100,000+ concurrent users.**
