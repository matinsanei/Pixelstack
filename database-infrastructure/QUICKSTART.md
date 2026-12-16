```markdown
# 🚀 Quick Start Guide

## Step 1: Preparation (5 minutes)

```bash
cd /home/matin/PixelStack/database-infrastructure

# Copy environment configuration file
cp .env.example .env

# Edit passwords if needed (optional for testing)
nano .env
```

## Step 2: Automated Infrastructure Startup (10–15 minutes)

```bash
# Start all services
./start.sh
```

This script automatically:

- ✅ Pulls required Docker images
- ✅ Starts all infrastructure services
- ✅ Performs service health checks
- ✅ Displays access credentials and service endpoints

## Step 3: Verify System Health

```bash
# Check the health status of all services
./health-check.sh
```

## Step 4: Access Management Dashboards

| Panel | URL | Username | Password |
|------|------|------|------|
| **Grafana** | http://localhost:3000 | admin | (from `.env`) |
| **pgAdmin** | http://localhost:5050 | admin@pixelstack.cloud | (from `.env`) |
| **Redis Commander** | http://localhost:8081 | - | - |
| **MinIO Console** | http://localhost:9001 | minioadmin | (from `.env`) |
| **Prometheus** | http://localhost:9090 | - | - |

> **Upgrading an existing install:** the login shown above comes from
> `PGADMIN_DEFAULT_EMAIL` (configured via `PGADMIN_EMAIL` in `.env`). A `pgadmin_data`
> volume that was created before this email changed keeps the old login (for example
> `admin@pixelstack.com`). You can log in with the old address (or back up/export
> your configuration first), or update `PGADMIN_EMAIL` in `.env` and reset the
> volume — note that removing `pgadmin_data` permanently deletes pgAdmin's internal
> configuration database (user-created accounts and saved server registrations):
> ```bash
> docker compose -f docker-compose.db.yml down
> PROJECT=$(docker compose -f docker-compose.db.yml config | awk '/^name:/{print $2; exit}')
> VOL=$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT" --filter "label=com.docker.compose.volume=pgadmin_data" | head -n1)
> if [ -n "$VOL" ]; then docker volume rm "$VOL"; fi
> docker compose -f docker-compose.db.yml up -d
> ```

## Useful Commands

### View Logs

```bash
# All services
docker compose -f docker-compose.db.yml logs -f

# Specific service
docker compose -f docker-compose.db.yml logs -f postgres-primary
```

### Check Service Status

```bash
docker compose -f docker-compose.db.yml ps
```

### Stop Infrastructure

```bash
docker compose -f docker-compose.db.yml down
```

### Restart a Specific Service

```bash
docker compose -f docker-compose.db.yml restart postgres-primary
```

### Backup

```bash
./backup.sh
```

## Database Connections

### PostgreSQL (via PgBouncer)

```
Host: localhost
Port: 6432
Database: pixelstack_db
User: pixelstack
Password: (from .env)
```

### Redis

```
Host: localhost
Port: 6379
Password: (from .env)
```

### ClickHouse

```
Host: localhost
Port: 8123 (HTTP) / 9000 (Native)
User: pixelstack
Password: (from .env)
```

### MinIO (S3 API)

```
Endpoint: http://localhost:9000
Access Key: minioadmin
Secret Key: (from .env)
```

## Quick Troubleshooting

### PostgreSQL Not Responding?

```bash
docker logs pixelstack_postgres_primary
```

### Redis Returning Errors?

```bash
docker exec -it pixelstack_redis_master redis-cli -a "PASSWORD" INFO
```

### MinIO Not Working?

```bash
curl http://localhost:9000/minio/health/live
```

## Next Steps

1. ✅ **Infrastructure Deployment** (completed)
2. 🔄 **Data Migration from MongoDB/SQLite**
3. 🔗 **Connect the Application to the New Database Stack**
4. 📊 **Configure Grafana Dashboards**
5. 🔐 **Update Credentials for Production**
6. 📦 **Configure Automated Backup**

---

**🎯 The system is ready. You can start using the infrastructure now.**
```
