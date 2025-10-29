# 🔧 Strapi Troubleshooting Guide

## فهرست مشکلات

1. [صفحه سفید (White Page)](#1-صفحه-سفید-white-page)
2. [404 Not Found](#2-404-not-found)
3. [Permission Denied](#3-permission-denied)
4. [Build Failed](#4-build-failed)
5. [Database Errors](#5-database-errors)
6. [Port Conflicts](#6-port-conflicts)
7. [Container Won't Start](#7-container-wont-start)
8. [Slow Performance](#8-slow-performance)
9. [Upload Errors](#9-upload-errors)
10. [CORS Errors](#10-cors-errors)

---

## 1. صفحه سفید (White Page)

### علائم
```
✗ Browser shows blank white page
✗ Console error: "Failed to load module script"
✗ Error: "Expected JavaScript but got text/html"
```

### تشخیص
```bash
# چک کردن asset paths در HTML
curl -s http://192.168.183.128/strapi/admin | grep -o 'src="[^"]*"'

# خروجی درست:
src="/strapi/admin/strapi-xxx.js"

# خروجی اشتباه:
src="/admin/strapi-xxx.js"
```

### دلایل احتمالی

#### دلیل 1: ADMIN_URL اشتباه
```yaml
# ❌ اشتباه
environment:
  - ADMIN_URL=/admin

# ✅ درست
environment:
  - ADMIN_URL=/strapi/admin
```

**راه‌حل:**
```bash
# 1. چک کردن docker-compose.yml
grep ADMIN_URL docker-compose.yml

# 2. ویرایش docker-compose.yml
# تغییر ADMIN_URL=/admin به ADMIN_URL=/strapi/admin

# 3. Rebuild (مهم!)
docker compose down strapi
docker compose up -d --build strapi

# 4. منتظر build بمانید (90-120 ثانیه)
docker logs -f ignitestack_strapi

# 5. تست
curl -s http://192.168.183.128/strapi/admin | grep 'src='
```

#### دلیل 2: URL تکراری در config
```typescript
// ❌ اشتباه در config/server.ts
url: 'http://192.168.183.128/strapi'

// ✅ درست
url: 'http://192.168.183.128'
```

**راه‌حل:**
```bash
# 1. چک کردن config
docker exec ignitestack_strapi cat dist/config/server.js | grep url

# 2. ویرایش strapi-deployments/dev/config/server.ts
# تغییر url به بدون /strapi

# 3. Rebuild
docker compose build strapi
docker compose restart strapi
```

#### دلیل 3: Cache issue
**راه‌حل:**
```bash
# Clear browser cache
# یا:
curl -s http://192.168.183.128/strapi/admin?nocache=$(date +%s)
```

### چک لیست کامل
```bash
# ✅ 1. ADMIN_URL در docker-compose.yml
grep "ADMIN_URL" docker-compose.yml
# Expected: ADMIN_URL=/strapi/admin

# ✅ 2. URL در config
docker exec ignitestack_strapi cat dist/config/server.js | grep "url:"
# Expected: url: env('URL', 'http://192.168.183.128')

# ✅ 3. Admin config
docker exec ignitestack_strapi cat dist/config/admin.js | grep "url:"
# Expected: url: '/strapi/admin'

# ✅ 4. Asset path در HTML
curl -s http://192.168.183.128/strapi/admin | grep 'src=' | head -1
# Expected: src="/strapi/admin/strapi-xxx.js"

# ✅ 5. Asset HTTP response
curl -I http://192.168.183.128/strapi/admin/strapi-xxx.js
# Expected: HTTP/1.1 200 OK
# Expected: Content-Type: application/javascript
```

---

## 2. 404 Not Found

### علائم
```
✗ HTTP/1.1 404 Not Found
✗ "Cannot GET /strapi/admin"
```

### تشخیص
```bash
# مرحله به مرحله
# 1. Container running?
docker ps | grep strapi
# باید یک container ببینی

# 2. Strapi listening?
docker exec ignitestack_strapi netstat -tulpn | grep 1337
# باید port 1337 LISTEN باشه

# 3. Direct access works?
docker exec ignitestack_strapi wget -qO- http://0.0.0.0:1337/strapi/admin
# باید HTML برگردونه

# 4. Nginx can reach?
docker exec ignitestack_nginx ping strapi -c 3
# باید successful باشه

# 5. Nginx config correct?
docker exec ignitestack_nginx cat /etc/nginx/nginx.conf | grep -A 5 "location /strapi"
```

### دلایل احتمالی

#### دلیل 1: Container not running
```bash
# چک
docker ps -a | grep strapi

# اگه Exited یا Not running
docker logs ignitestack_strapi --tail 50

# Start
docker compose up -d strapi
```

#### دلیل 2: Nginx config اشتباه
```nginx
# ❌ اشتباه
location /strapi {
    rewrite ^/strapi/(.*) /$1 break;
    proxy_pass http://strapi;
}

# ✅ درست
location /strapi/ {
    proxy_pass http://strapi/strapi/;
}
```

**راه‌حل:**
```bash
# 1. چک config
docker exec ignitestack_nginx cat /etc/nginx/nginx.conf | grep -A 10 "location /strapi"

# 2. ویرایش nginx/nginx.conf
# تصحیح location block

# 3. Test config
docker exec ignitestack_nginx nginx -t

# 4. Reload
docker compose restart nginx
```

#### دلیل 3: Network issue
```bash
# چک network
docker network inspect ignitestack_ignitestack-network

# باید هم nginx هم strapi توی یک network باشن

# اگه نیستن:
docker compose down
docker compose up -d
```

#### دلیل 4: Route not defined
```bash
# چک Strapi routes
docker exec ignitestack_strapi cat dist/config/admin.js

# باید url: '/strapi/admin' باشه
```

### تست کامل
```bash
#!/bin/bash
echo "=== 404 Troubleshooting ==="

echo "1. Container Status:"
docker ps --filter name=strapi --format "{{.Status}}"

echo "2. Container Health:"
docker inspect ignitestack_strapi --format='{{.State.Health.Status}}'

echo "3. Listening Ports:"
docker exec ignitestack_strapi netstat -tulpn 2>/dev/null || echo "netstat not available"

echo "4. Direct Access Test:"
docker exec ignitestack_strapi wget -qO- http://0.0.0.0:1337/strapi/admin >/dev/null 2>&1 && echo "✓ OK" || echo "✗ Failed"

echo "5. Network Test:"
docker exec ignitestack_nginx ping strapi -c 1 >/dev/null 2>&1 && echo "✓ OK" || echo "✗ Failed"

echo "6. Nginx Config:"
docker exec ignitestack_nginx nginx -t 2>&1 | tail -1

echo "7. External Access:"
curl -sI http://192.168.183.128/strapi/admin | head -1
```

---

## 3. Permission Denied

### علائم
```
✗ Error: EACCES: permission denied
✗ Cannot write to /app/.tmp/data.db
✗ mkdir: can't create directory '.tmp': Permission denied
```

### تشخیص
```bash
# چک permissions
docker exec ignitestack_strapi ls -la /app/.tmp/
docker exec ignitestack_strapi whoami
```

### دلایل احتمالی

#### دلیل 1: .tmp directory missing
```dockerfile
# ❌ Missing in Dockerfile
# No .tmp creation

# ✅ Correct in Dockerfile
RUN mkdir -p .tmp && chown -R strapi:nodejs .tmp
```

**راه‌حل:**
```bash
# 1. چک Dockerfile
grep -A 2 "mkdir.*\.tmp" strapi-deployments/dev/Dockerfile

# 2. اگه نیست، اضافه کن:
# در Dockerfile بعد از COPY:
RUN mkdir -p .tmp public/uploads && \
    chown -R strapi:nodejs .tmp public/uploads

# 3. Rebuild
docker compose build --no-cache strapi
docker compose up -d strapi
```

#### دلیل 2: Volume permissions
```bash
# چک host permissions
ls -la strapi-deployments/dev/.tmp/

# Fix permissions
sudo chown -R $USER:$USER strapi-deployments/dev/.tmp/
chmod -R 755 strapi-deployments/dev/.tmp/
```

#### دلیل 3: Running as root
```bash
# چک user
docker exec ignitestack_strapi whoami
# باید 'strapi' باشه نه 'root'

# Fix در Dockerfile:
USER strapi
```

### راه‌حل سریع
```bash
# 1. Fix container permissions
docker exec -u root ignitestack_strapi chown -R strapi:nodejs /app/.tmp /app/public

# 2. Restart
docker compose restart strapi

# 3. اگه باز هم مشکل داره، rebuild:
docker compose build --no-cache strapi
docker compose up -d strapi
```

---

## 4. Build Failed

### علائم
```
✗ npm error code ECONNRESET
✗ npm error network aborted
✗ failed to solve: process did not complete successfully
```

### دلایل احتمالی

#### دلیل 1: Network timeout
**راه‌حل:**
```bash
# Retry (معمولاً موفق میشه)
docker compose build strapi

# اگه باز فیل شد، با cache:
docker compose build strapi  # بدون --no-cache
```

#### دلیل 2: npm registry issue
```dockerfile
# اضافه کردن به Dockerfile قبل از npm install:
RUN npm config set registry https://registry.npmjs.org/
RUN npm config set fetch-timeout 600000
```

#### دلیل 3: Memory limit
```yaml
# در docker-compose.yml
services:
  strapi:
    build:
      context: ./strapi-deployments/dev
      shm_size: '2gb'
    environment:
      - NODE_OPTIONS=--max-old-space-size=4096
```

#### دلیل 4: Disk space
```bash
# چک فضای دیسک
df -h

# اگه کمه، cleanup:
docker system prune -a -f
```

### Build logs analysis
```bash
# مشاهده logs کامل
docker compose build strapi 2>&1 | tee build.log

# جستجو برای errors
grep -i error build.log
grep -i "npm error" build.log
```

---

## 5. Database Errors

### Error: "database is locked"

**علائم:**
```
Error: SQLITE_BUSY: database is locked
```

**راه‌حل:**
```bash
# 1. Stop container
docker compose stop strapi

# 2. Remove lock files
rm strapi-deployments/dev/.tmp/*.db-shm
rm strapi-deployments/dev/.tmp/*.db-wal

# 3. Start
docker compose up -d strapi
```

### Error: "database disk image is malformed"

**راه‌حل:**
```bash
# 1. Backup قبل از fix
cp strapi-deployments/dev/.tmp/data.db data.db.backup

# 2. Try repair
sqlite3 strapi-deployments/dev/.tmp/data.db "PRAGMA integrity_check;"

# 3. اگه corrupt بود، restore from backup:
cd strapi-deployments/dev/.tmp/
rm data.db
# restore from latest backup
```

### Error: "no such table"

**راه‌حل:**
```bash
# 1. Database initialization
docker exec ignitestack_strapi npm run strapi build

# 2. Restart
docker compose restart strapi

# 3. اگه باز مشکل داره، reset database:
# (⚠️ همه داده‌ها حذف میشه)
docker compose stop strapi
rm strapi-deployments/dev/.tmp/data.db
docker compose up -d strapi
```

---

## 6. Port Conflicts

### Error: "address already in use"

**تشخیص:**
```bash
# پیدا کردن process
sudo lsof -i :1337
# یا
sudo netstat -tulpn | grep 1337
```

**راه‌حل:**

#### Option 1: Kill process
```bash
# پیدا کردن PID
sudo lsof -i :1337
# Kill
sudo kill -9 <PID>
```

#### Option 2: تغییر port
```yaml
# در docker-compose.yml
services:
  strapi:
    ports:
      - "1338:1337"  # external:internal
```

```env
# در .env deployment
PORT=1337  # internal (don't change)
```

---

## 7. Container Won't Start

### علائم
```bash
docker ps -a | grep strapi
# Status: Exited (1)
```

### تشخیص
```bash
# مشاهده logs
docker logs ignitestack_strapi --tail 50

# چک last error
docker logs ignitestack_strapi 2>&1 | grep -i error | tail -5
```

### دلایل رایج

#### دلیل 1: Missing dependencies
```bash
# Rebuild
docker compose build --no-cache strapi
docker compose up -d strapi
```

#### دلیل 2: Config error
```bash
# چک syntax
docker exec ignitestack_strapi node -c dist/config/server.js

# اگه syntax error داره، fix config و rebuild
```

#### دلیل 3: Database connection
```bash
# اگه PostgreSQL:
docker ps | grep postgres
# باید running باشه

# تست connection
docker exec ignitestack_strapi pg_isready -h postgres -U strapi
```

#### دلیل 4: Environment variables
```bash
# چک env vars
docker exec ignitestack_strapi printenv | grep -E "(URL|ADMIN|DATABASE)"

# باید مقادیر صحیح داشته باشه
```

### راه‌حل کلی
```bash
# 1. مشاهده logs
docker logs ignitestack_strapi --tail 100

# 2. اگه error مشخص نبود:
docker compose down strapi
docker compose up strapi
# (بدون -d برای دیدن logs)

# 3. Ctrl+C و fix issue
# 4. Up again
docker compose up -d strapi
```

---

## 8. Slow Performance

### علائم
```
✗ Admin panel loads slowly (>10 seconds)
✗ API responses slow
✗ High CPU/Memory usage
```

### تشخیص
```bash
# چک resource usage
docker stats ignitestack_strapi --no-stream

# چک logs برای warnings
docker logs ignitestack_strapi | grep -i "warn\|slow"
```

### راه‌حل‌ها

#### 1. افزایش resources
```yaml
# در docker-compose.yml
services:
  strapi:
    deploy:
      resources:
        limits:
          cpus: '2.0'
          memory: 2G
        reservations:
          cpus: '1.0'
          memory: 1G
```

#### 2. Enable production mode
```yaml
environment:
  - NODE_ENV=production
```

#### 3. Database optimization
```typescript
// config/database.ts (PostgreSQL)
{
  pool: {
    min: 2,
    max: 10,
    acquireTimeoutMillis: 30000,
    idleTimeoutMillis: 30000
  }
}
```

#### 4. Caching
```bash
# Enable nginx caching
# در nginx.conf:
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=strapi_cache:10m;

location /strapi/api {
    proxy_cache strapi_cache;
    proxy_cache_valid 200 5m;
}
```

---

## 9. Upload Errors

### Error: "File too large"

**راه‌حل:**
```nginx
# در nginx.conf
server {
    client_max_body_size 100M;  # افزایش limit
}
```

```bash
# Restart nginx
docker compose restart nginx
```

### Error: "Permission denied" on upload

**راه‌حل:**
```bash
# Fix permissions
docker exec -u root ignitestack_strapi chown -R strapi:nodejs /app/public/uploads
docker exec ignitestack_strapi chmod -R 755 /app/public/uploads
```

### Uploads not persisting

**بررسی:**
```yaml
# در docker-compose.yml باید volume mount باشه:
volumes:
  - ./strapi-deployments/dev/public:/app/public
```

---

## 10. CORS Errors

### Error: "blocked by CORS policy"

**راه‌حل:**
```typescript
// strapi-deployments/dev/config/middlewares.ts
export default [
  // ... other middlewares
  {
    name: 'strapi::cors',
    config: {
      origin: [
        'http://192.168.183.128',
        'http://localhost:3000',
        'http://localhost:3001'
      ],
      credentials: true,
    },
  },
];
```

```bash
# Rebuild
docker compose restart strapi
```

---

## Emergency Commands

### سیستم کاملاً خراب شده

```bash
# 1. Backup database
cp -r strapi-deployments/dev/.tmp backup-tmp-$(date +%Y%m%d)

# 2. Stop everything
docker compose down

# 3. Clean Docker
docker system prune -a -f

# 4. Rebuild from scratch
docker compose build --no-cache strapi
docker compose up -d strapi

# 5. Monitor startup
docker logs -f ignitestack_strapi
```

### Reset کامل deployment

```bash
# ⚠️ WARNING: همه داده‌ها حذف میشه!

# 1. Backup
tar -czf backup-dev-$(date +%Y%m%d).tar.gz strapi-deployments/dev

# 2. Remove deployment
rm -rf strapi-deployments/dev

# 3. Recreate از fresh
cp -r strapi-fresh strapi-deployments/dev

# 4. Configure again
# از CLI: گزینه 5 (Configure for Docker)

# 5. Build
docker compose build strapi
docker compose up -d strapi
```

---

## Debug Mode

### Enable verbose logging

```yaml
# در docker-compose.yml
environment:
  - DEBUG=strapi:*
  - NODE_ENV=development
```

```bash
# Restart
docker compose restart strapi

# مشاهده logs
docker logs -f ignitestack_strapi
```

### Interactive debugging

```bash
# دسترسی به shell
docker exec -it ignitestack_strapi sh

# چک files
ls -la /app/
cat /app/dist/config/server.js

# تست manual
cd /app
npm run start
```

---

## Health Check Script

```bash
#!/bin/bash
# save as: check-strapi-health.sh

echo "=== Strapi Health Check ==="
echo ""

echo "1. Container Status:"
docker ps --filter name=strapi --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
echo ""

echo "2. Container Health:"
docker inspect ignitestack_strapi --format='{{json .State.Health}}' 2>/dev/null | jq . || echo "No health check"
echo ""

echo "3. HTTP Status:"
curl -sI http://192.168.183.128/strapi/admin | head -1
echo ""

echo "4. Asset Loading:"
curl -s http://192.168.183.128/strapi/admin | grep -o 'src="[^"]*"' | head -1
echo ""

echo "5. Health Endpoint:"
curl -s http://192.168.183.128/strapi/_health && echo "✓ Healthy" || echo "✗ Unhealthy"
echo ""

echo "6. Recent Errors:"
docker logs ignitestack_strapi --tail 20 | grep -i error || echo "No errors"
echo ""

echo "7. Resource Usage:"
docker stats ignitestack_strapi --no-stream --format "CPU: {{.CPUPerc}}\tMemory: {{.MemUsage}}"
```

```bash
# استفاده:
chmod +x check-strapi-health.sh
./check-strapi-health.sh
```

---

**تمام مشکلات رایج covered شد! 🔧**
