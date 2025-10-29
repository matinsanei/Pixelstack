# 🚀 Strapi Deployment Guide - IgniteStack

## 📋 فهرست مطالب
- [معرفی](#معرفی)
- [معماری سیستم](#معماری-سیستم)
- [پیش‌نیازها](#پیشنیازها)
- [راهنمای سریع](#راهنمای-سریع)
- [راهنمای گام‌به‌گام](#راهنمای-گامبهگام)
- [مدیریت Deployments](#مدیریت-deployments)
- [تنظیمات Docker](#تنظیمات-docker)
- [تنظیمات Nginx](#تنظیمات-nginx)
- [عیب‌یابی](#عیبیابی)

---

## معرفی

IgniteStack یک سیستم مدیریت deployment چندگانه برای Strapi CMS است که امکان ایجاد و مدیریت چندین deployment مستقل را فراهم می‌کند.

### ویژگی‌های کلیدی
- ✅ **Multi-deployment**: چندین deployment مستقل (dev, prod, staging)
- ✅ **Template-based**: یک نسخه fresh برای همه deployments
- ✅ **Docker-ready**: Dockerfile و docker-compose خودکار
- ✅ **Nginx integration**: reverse proxy با URL rewriting
- ✅ **Security**: secrets و UUID یونیک برای هر deployment
- ✅ **Fast builds**: گزینه prebuild local برای سرعت بالا

---

## معماری سیستم

```
IgniteStack/
├── strapi-fresh/              # Template اصلی (READ-ONLY)
│   ├── package.json
│   ├── src/
│   └── ...
│
├── strapi-deployments/        # Deployments شما
│   ├── dev/                   # Development
│   │   ├── Dockerfile
│   │   ├── .env
│   │   ├── config/
│   │   └── ...
│   ├── prod/                  # Production
│   └── staging/               # Staging
│
├── docker-compose.yml         # Main compose file
├── nginx/
│   └── nginx.conf            # Reverse proxy config
│
├── ignite-cli.sh             # Main CLI
├── strapi-cli.sh             # Strapi CLI
└── cli-modules/
    └── strapi-manager.sh     # Strapi Manager Module
```

### جریان داده

```
Browser
  ↓
http://192.168.183.128/strapi/admin
  ↓
Nginx (reverse proxy)
  ↓
http://strapi:1337/strapi/admin
  ↓
Strapi Container
  ↓
SQLite Database (.tmp/data.db)
```

---

## پیش‌نیازها

### نرم‌افزارهای مورد نیاز
- Docker 20.10+
- Docker Compose 2.0+
- Node.js 18+ (اختیاری - برای local development)
- Bash 4.0+

### چک کردن نصب
```bash
docker --version
docker compose version
node --version  # اختیاری
```

---

## راهنمای سریع

### شروع سریع (5 دقیقه)

```bash
# 1. ورود به CLI اصلی
./ignite-cli.sh

# 2. انتخاب گزینه 17 (Strapi Manager)

# 3. دانلود Fresh Strapi (گزینه 1)
# نسخه پیشفرض: 5.6.0
# TypeScript: yes

# 4. ساخت Deployment جدید (گزینه 3)
# نام: dev
# Port: 1337
# Database: strapi_dev

# 5. اضافه کردن به docker-compose (گزینه 6)
# تأیید: yes

# 6. Build & Start (گزینه 7)
# حالت: Normal Build

# 7. دسترسی از مرورگر
http://192.168.183.128/strapi/admin
```

---

## راهنمای گام‌به‌گام

### مرحله 1️⃣: دانلود Fresh Strapi

```bash
./ignite-cli.sh
# انتخاب: 17 (Strapi Manager)
# انتخاب: 1 (Download Fresh Strapi)
```

**پارامترها:**
- `version`: 5.6.0 (پیشفرض)
- `TypeScript`: yes (توصیه می‌شود)

**خروجی:**
```
./strapi-fresh/
  ├── package.json          # Strapi 5.6.0
  ├── src/
  ├── config/
  ├── database/
  └── public/
```

**زمان:** ~2-3 دقیقه (بسته به سرعت اینترنت)

---

### مرحله 2️⃣: ساخت Deployment

```bash
# در منوی Strapi Manager
# انتخاب: 3 (Create New Deployment)
```

**پارامترها:**
```
Deployment name: dev
Port number: 1337
Database name: strapi_dev
Database user: strapi
Database password: strapi
```

**عملیات انجام شده:**
1. ✅ کپی کامل `strapi-fresh` → `strapi-deployments/dev`
2. ✅ Update `package.json`:
   - نام: `dev`
   - UUID یونیک
3. ✅ ساخت `.env` با secrets یونیک:
   ```env
   APP_KEYS=random1,random2,random3,random4
   ADMIN_JWT_SECRET=random_secret
   API_TOKEN_SALT=random_salt
   TRANSFER_TOKEN_SALT=random_salt
   JWT_SECRET=random_jwt
   ```
4. ✅ Build admin panel (اگه node_modules موجود باشه)
5. ✅ ساخت backup اولیه

**زمان:** ~1 دقیقه

---

### مرحله 3️⃣: پیکربندی Docker

```bash
# انتخاب: 5 (Configure Deployment for Docker)
# انتخاب deployment: dev
```

**فایل‌های ساخته شده:**

#### `config/database.ts`
```typescript
export default ({ env }) => ({
  connection: {
    client: 'sqlite',
    connection: {
      filename: env('DATABASE_FILENAME', '.tmp/data.db'),
    },
    useNullAsDefault: true,
  },
});
```

#### `config/server.ts`
```typescript
export default ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  url: env('URL', 'http://192.168.183.128'),
  proxy: env.bool('IS_PROXIED', true),
});
```

#### `config/admin.ts`
```typescript
export default ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET'),
  },
  url: '/strapi/admin',
  serveAdminPanel: env.bool('SERVE_ADMIN', true),
});
```

#### `Dockerfile`
```dockerfile
# Multi-stage build برای بهینه‌سازی
FROM node:18-alpine as deps
# ... install dependencies

FROM deps as builder
# ... build admin panel

FROM node:18-alpine as runner
# ... production image
```

#### `.dockerignore`
```
node_modules
.tmp
*.log
.env.local
```

**زمان:** کمتر از 10 ثانیه

---

### مرحله 4️⃣: اضافه کردن به docker-compose.yml

```bash
# انتخاب: 6 (Add to docker-compose.yml)
# انتخاب deployment: dev
# تأیید: yes
```

**Service اضافه شده:**
```yaml
services:
  strapi:
    build:
      context: ./${STRAPI_DEPLOYMENT_DIR:-strapi-deployments/dev}
      args:
        STRAPI_DIR: ${STRAPI_DEPLOYMENT_DIR:-strapi-deployments/dev}
    environment:
      - NODE_ENV=production
      - ADMIN_URL=/strapi/admin
      - URL=http://192.168.183.128
      - IS_PROXIED=true
    ports:
      - "1337:1337"
    volumes:
      - ./${STRAPI_DEPLOYMENT_DIR:-strapi-deployments/dev}/.tmp:/app/.tmp
      - ./${STRAPI_DEPLOYMENT_DIR:-strapi-deployments/dev}/public:/app/public
    networks:
      - ignitestack-network
    restart: unless-stopped
```

**فایل `.env` به‌روز شده:**
```env
STRAPI_DEPLOYMENT_DIR=strapi-deployments/dev
```

---

### مرحله 5️⃣: Build و Start

```bash
# انتخاب: 7 (Build & Start Deployment)
# انتخاب deployment: dev
```

#### گزینه A: Normal Build (Production-ready)
```bash
# همه چیز در Docker
docker compose build strapi
docker compose up -d strapi
```
- ✅ CI/CD ready
- ✅ Reproducible builds
- ⏱️ زمان: 90-120 ثانیه
- 📦 حجم image: ~500MB

#### گزینه B: Fast Build (Development)
```bash
# Prebuild local سپس copy به Docker
cd strapi-deployments/dev
npm install
npm run build

# Dockerfile ساده
docker compose build strapi  # فقط copy
docker compose up -d strapi
```
- ✅ خیلی سریعتر
- ✅ مناسب testing
- ⏱️ زمان: 10-20 ثانیه
- ⚠️ نیاز به Node.js local

---

### مرحله 6️⃣: دسترسی به Admin Panel

**URL:**
```
http://192.168.183.128/strapi/admin
```

**اولین بار:**
1. ساخت حساب administrator
2. ایمیل و رمز عبور
3. ورود به dashboard

**استفاده از CLI:**
```bash
./strapi-cli.sh
# انتخاب: 4 (View Logs)
```

---

## مدیریت Deployments

### ساخت Deployment جدید (Production)

```bash
# در Strapi Manager
# گزینه 3: Create New Deployment

Deployment name: prod
Port number: 1338
Database name: strapi_prod
Database user: strapi_prod
Database password: strong_password_here
```

**نتیجه:**
```
strapi-deployments/
  ├── dev/     # Port 1337
  └── prod/    # Port 1338
```

### لیست Deployments

```bash
# گزینه 4: List All Deployments
```

**خروجی:**
```
Deployments in ./strapi-deployments:

  ▸ dev
    Port: 1337 | DB: strapi_dev
    Created: 2025-10-29 12:00:00

  ▸ prod
    Port: 1338 | DB: strapi_prod
    Created: 2025-10-29 13:00:00
```

### Backup و Restore

#### ساخت Backup
```bash
# گزینه 13: Create Backup
# انتخاب deployment: dev
```

**خروجی:**
```
backups/
  └── strapi-deployments/
      └── dev/
          ├── backup-20251029-120000.tar.gz
          ├── backup-20251029-130000.tar.gz
          └── backup-20251029-140000.tar.gz
```

**محتویات backup:**
- `.tmp/data.db` (database)
- `public/uploads/` (uploaded files)
- `config/` (configurations)
- `.env` (environment variables)

#### Restore از Backup
```bash
# گزینه 15: Rollback to Backup
# انتخاب deployment: dev
# انتخاب backup number: 1
```

**⚠️ هشدار:** این عملیات data فعلی را جایگزین می‌کند!

### حذف Deployment

```bash
# گزینه 9: Remove Deployment
# انتخاب deployment: dev
# تأیید: yes
```

**عملیات انجام شده:**
1. ✅ Stop container
2. ✅ Remove container
3. ✅ حذف از docker-compose.yml
4. ✅ حذف directory

---

## تنظیمات Docker

### ساختار Dockerfile

```dockerfile
# ═══════════════════════════════════════════════════════
# Stage 1: Dependencies
# ═══════════════════════════════════════════════════════
FROM node:18-alpine as deps

WORKDIR /app

# Install build dependencies
RUN apk update && apk add --no-cache python3 make g++

# Copy package files
ARG STRAPI_DIR=.
COPY ${STRAPI_DIR}/package*.json ./

# Install dependencies with cache
RUN --mount=type=cache,target=/root/.npm \
    npm install --prefer-offline --no-audit

# ═══════════════════════════════════════════════════════
# Stage 2: Builder
# ═══════════════════════════════════════════════════════
FROM deps as builder

COPY ${STRAPI_DIR}/. .

# Build admin panel
RUN npm run build

# ═══════════════════════════════════════════════════════
# Stage 3: Runner (Production)
# ═══════════════════════════════════════════════════════
FROM node:18-alpine as runner

WORKDIR /app

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 strapi

# Copy from builder
COPY --from=builder --chown=strapi:nodejs /app ./

# Create directories with proper permissions
RUN mkdir -p .tmp && chown -R strapi:nodejs .tmp

USER strapi

EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s \
  CMD wget --no-verbose --tries=1 --spider \
      http://127.0.0.1:1337/_health || exit 1

CMD ["npm", "run", "start"]
```

### Environment Variables

```env
# Server
NODE_ENV=production
HOST=0.0.0.0
PORT=1337

# URLs (مهم!)
URL=http://192.168.183.128
ADMIN_URL=/strapi/admin
IS_PROXIED=true

# Database (SQLite)
DATABASE_CLIENT=sqlite
DATABASE_FILENAME=.tmp/data.db

# Database (PostgreSQL alternative)
# DATABASE_CLIENT=postgres
# DATABASE_HOST=postgres
# DATABASE_PORT=5432
# DATABASE_NAME=strapi_dev
# DATABASE_USERNAME=strapi
# DATABASE_PASSWORD=strapi

# Secrets (auto-generated)
APP_KEYS=key1,key2,key3,key4
ADMIN_JWT_SECRET=secret
API_TOKEN_SALT=salt
TRANSFER_TOKEN_SALT=salt
JWT_SECRET=jwt_secret

# Admin Panel
SERVE_ADMIN=true

# Development
# NODE_ENV=development
# npm run develop
```

### بهینه‌سازی Build

#### استفاده از BuildKit
```bash
DOCKER_BUILDKIT=1 docker compose build strapi
```

**مزایا:**
- 🚀 Build سریعتر
- 💾 Cache بهتر
- 📦 Layer caching

#### Multi-stage Build
- **Stage 1 (deps):** فقط dependencies
- **Stage 2 (builder):** build admin panel
- **Stage 3 (runner):** production image کوچک

**حجم نهایی:**
- با dependencies: ~800MB
- بدون dev dependencies: ~500MB
- با alpine: ~400MB

---

## تنظیمات Nginx

### ساختار پایه

```nginx
upstream strapi {
    server strapi:1337;
}

server {
    listen 80;
    server_name _;
    
    client_max_body_size 50M;
    
    # Strapi Admin Panel
    location /strapi/ {
        proxy_pass http://strapi/strapi/;
        proxy_http_version 1.1;
        
        # Headers
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
        
        # WebSocket support
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "Upgrade";
        
        # Timeouts
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        
        # Buffering
        proxy_buffering off;
        proxy_cache off;
    }
}
```

### فلوی URL Rewriting

```
Browser Request:
  http://192.168.183.128/strapi/admin
    ↓
Nginx location /strapi/:
  proxy_pass http://strapi/strapi/;
    ↓
Backend receives:
  http://strapi:1337/strapi/admin
    ↓
Strapi config (admin.ts):
  url: '/strapi/admin'
    ↓
HTML generated:
  <script src="/strapi/admin/strapi-xxx.js">
    ↓
Browser requests:
  http://192.168.183.128/strapi/admin/strapi-xxx.js
    ↓
Nginx forwards:
  http://strapi:1337/strapi/admin/strapi-xxx.js
    ↓
✅ Asset loaded successfully!
```

### اشتباهات رایج ❌

#### اشتباه 1: Rewrite نادرست
```nginx
# ❌ WRONG
location /strapi {
    rewrite ^/strapi/(.*) /$1 break;
    proxy_pass http://strapi;
}
# نتیجه: /strapi/admin → /admin (404)
```

#### اشتباه 2: URL تکراری
```typescript
// ❌ WRONG in config/server.ts
url: 'http://192.168.183.128/strapi'

// و در docker-compose.yml:
ADMIN_URL=/strapi/admin

// نتیجه: /strapi/strapi/admin
```

#### اشتباه 3: Missing trailing slash
```nginx
# ❌ WRONG
location /strapi {
    proxy_pass http://strapi/strapi;
}
# نتیجه: /strapi/admin → /strapiadmin
```

### تنظیمات درست ✅

```nginx
# ✅ CORRECT
location /strapi/ {
    proxy_pass http://strapi/strapi/;
}
```

```typescript
// ✅ CORRECT in config/server.ts
url: env('URL', 'http://192.168.183.128')
```

```yaml
# ✅ CORRECT in docker-compose.yml
environment:
  - ADMIN_URL=/strapi/admin
  - URL=http://192.168.183.128
```

### تست Nginx

```bash
# چک syntax
docker exec ignitestack_nginx nginx -t

# Reload config
docker exec ignitestack_nginx nginx -s reload

# مشاهده logs
docker logs ignitestack_nginx --tail 50 -f

# تست URL
curl -I http://192.168.183.128/strapi/admin
```

---

## عیب‌یابی

### مشکل 1: صفحه سفید (White Page)

**علائم:**
```
Browser console:
Failed to load module script: Expected a JavaScript module 
but the server responded with MIME type "text/html"
```

**دلیل:**
- Asset paths نادرست
- JavaScript files به جای `application/javascript` با `text/html` serve میشن

**راه‌حل:**
```bash
# 1. چک کردن HTML output
curl -s http://192.168.183.128/strapi/admin | grep -o 'src="[^"]*"'

# باید نتیجه بده:
src="/strapi/admin/strapi-xxx.js"

# اگه نتیجه این بود، مشکل داری:
src="/admin/strapi-xxx.js"

# 2. چک environment variable
docker exec ignitestack_strapi printenv ADMIN_URL
# باید باشه: /strapi/admin

# 3. Rebuild با env صحیح
docker compose down strapi
docker compose up -d --build strapi
```

---

### مشکل 2: 404 Not Found

**علائم:**
```bash
curl -I http://192.168.183.128/strapi/admin
# HTTP/1.1 404 Not Found
```

**راه‌حل:**

#### چک 1: Container running?
```bash
docker ps | grep strapi
# باید یک container ببینی
```

#### چک 2: Strapi listening?
```bash
docker exec ignitestack_strapi wget -qO- http://0.0.0.0:1337/strapi/admin
# باید HTML برگردونه
```

#### چک 3: Nginx config
```bash
docker exec ignitestack_nginx cat /etc/nginx/nginx.conf | grep -A 10 "location /strapi"

# باید باشه:
location /strapi/ {
    proxy_pass http://strapi/strapi/;
```

#### چک 4: Network connectivity
```bash
docker exec ignitestack_nginx ping strapi -c 3
# باید جواب بده
```

---

### مشکل 3: Permission Denied (.tmp/)

**علائم:**
```
Error: EACCES: permission denied, open '/app/.tmp/data.db'
```

**راه‌حل:**
```dockerfile
# در Dockerfile اضافه کن:
RUN mkdir -p .tmp && chown -R strapi:nodejs .tmp
```

```bash
# Rebuild
docker compose build --no-cache strapi
docker compose up -d strapi
```

---

### مشکل 4: Build Failed - Network Issues

**علائم:**
```
npm error code ECONNRESET
npm error network aborted
```

**راه‌حل:**

#### گزینه 1: Retry
```bash
docker compose build strapi
# معمولاً دفعه دوم موفق میشه
```

#### گزینه 2: استفاده از cache
```bash
# بدون --no-cache
docker compose build strapi
```

#### گزینه 3: npm registry تغییر
```bash
# در Dockerfile قبل از npm install:
RUN npm config set registry https://registry.npmjs.org/
```

---

### مشکل 5: Port Already in Use

**علائم:**
```
Error: bind: address already in use
```

**راه‌حل:**
```bash
# پیدا کردن process
sudo lsof -i :1337

# Kill کردن
sudo kill -9 <PID>

# یا تغییر port در docker-compose.yml
ports:
  - "1338:1337"  # external:internal
```

---

### مشکل 6: Database Locked

**علائم:**
```
Error: SQLITE_BUSY: database is locked
```

**راه‌حل:**
```bash
# 1. Stop container
docker compose stop strapi

# 2. Remove lock file
rm strapi-deployments/dev/.tmp/*.db-shm
rm strapi-deployments/dev/.tmp/*.db-wal

# 3. Restart
docker compose up -d strapi
```

---

### مشکل 7: Admin Panel Build Failed

**علائم:**
```
Build failed checking for compilation errors...
```

**راه‌حل:**

#### Option 1: افزایش memory
```yaml
# در docker-compose.yml
services:
  strapi:
    environment:
      - NODE_OPTIONS=--max-old-space-size=4096
```

#### Option 2: Local prebuild
```bash
cd strapi-deployments/dev
npm install
npm run build

# سپس Fast Build از CLI
```

---

## دستورات مفید

### Docker Commands

```bash
# لیست containers
docker ps | grep strapi

# Logs
docker logs ignitestack_strapi -f --tail 50

# Shell access
docker exec -it ignitestack_strapi sh

# Restart
docker compose restart strapi

# Rebuild
docker compose build strapi
docker compose up -d strapi

# Remove and rebuild
docker compose down strapi
docker compose up -d --build strapi

# Clean build (no cache)
docker compose build --no-cache strapi
```

### Database Commands

```bash
# Backup database
docker exec ignitestack_strapi \
  tar -czf /tmp/backup.tar.gz -C /app .tmp/data.db public/uploads

docker cp ignitestack_strapi:/tmp/backup.tar.gz ./backup-$(date +%Y%m%d).tar.gz

# Restore database
docker cp backup-20251029.tar.gz ignitestack_strapi:/tmp/backup.tar.gz
docker exec ignitestack_strapi \
  tar -xzf /tmp/backup.tar.gz -C /app
  
docker compose restart strapi

# SQLite console
docker exec -it ignitestack_strapi sh
cd .tmp
sqlite3 data.db
.tables
.quit
```

### Health Checks

```bash
# Health endpoint
curl http://192.168.183.128/strapi/_health

# Container health
docker inspect ignitestack_strapi | grep -A 10 Health

# Resource usage
docker stats ignitestack_strapi --no-stream
```

---

## Best Practices

### Security

1. **تغییر secrets در production:**
```bash
# استفاده از گزینه 17 در CLI
# Generate Security Keys
```

2. **استفاده از .env.example:**
```bash
cp strapi-deployments/dev/.env strapi-deployments/dev/.env.example
# حذف مقادیر واقعی از .env.example
```

3. **محدود کردن CORS:**
```typescript
// config/middlewares.ts
{
  name: 'strapi::cors',
  config: {
    origin: ['http://192.168.183.128'],
  },
}
```

### Performance

1. **استفاده از cache:**
```yaml
# در docker-compose.yml
services:
  strapi:
    deploy:
      resources:
        limits:
          memory: 1G
        reservations:
          memory: 512M
```

2. **Database optimization:**
```typescript
// config/database.ts (PostgreSQL)
pool: {
  min: 2,
  max: 10
}
```

3. **Static file caching:**
```nginx
# در nginx.conf
location ~* \.(js|css|png|jpg|jpeg|gif|ico)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

### Backup Strategy

1. **Automated backups:**
```bash
# Cron job
0 2 * * * cd /home/matin/IgniteStack && ./backup-strapi.sh
```

2. **Retention policy:**
```bash
# Keep last 7 days
find backups/strapi-deployments/dev/ -name "backup-*.tar.gz" \
  -mtime +7 -delete
```

---

## FAQ

### چرا multi-deployment؟
- ✅ جدا کردن dev از prod
- ✅ Testing قبل از production
- ✅ Rollback سریع
- ✅ A/B testing

### چرا strapi-fresh جدا است؟
- ✅ Template یکسان برای همه
- ✅ Update آسان
- ✅ Consistency

### چرا SQLite به جای PostgreSQL؟
- ✅ Setup ساده‌تر
- ✅ بدون database server
- ✅ مناسب small-medium projects
- ⚠️ برای production بزرگ PostgreSQL توصیه می‌شود

### چگونه به PostgreSQL تغییر دهم؟
```typescript
// config/database.ts
connection: {
  client: 'postgres',
  connection: {
    host: env('DATABASE_HOST', 'postgres'),
    port: env.int('DATABASE_PORT', 5432),
    database: env('DATABASE_NAME', 'strapi'),
    user: env('DATABASE_USERNAME', 'strapi'),
    password: env('DATABASE_PASSWORD', 'strapi'),
  },
}
```

### چگونه Strapi را upgrade کنم؟
```bash
# در Strapi CLI
# گزینه 8: Upgrade Strapi
# گزینه 1: Check for updates
# گزینه 2: Upgrade to latest
```

---

## منابع

- [Strapi Documentation](https://docs.strapi.io)
- [Docker Documentation](https://docs.docker.com)
- [Nginx Documentation](https://nginx.org/en/docs/)
- [IgniteStack GitHub](https://github.com/yourusername/ignitestack)

---

## نسخه و تغییرات

### v1.0.0 (2025-10-29)
- ✅ Multi-deployment support
- ✅ Auto Docker configuration
- ✅ Nginx integration
- ✅ Fast build option
- ✅ Backup & restore
- ✅ Health checks

---

## پشتیبانی

مشکلی پیش آمد؟
1. ابتدا [عیب‌یابی](#عیبیابی) را مطالعه کنید
2. Logs را بررسی کنید
3. Issue باز کنید با:
   - نسخه Strapi
   - نسخه Docker
   - Logs کامل
   - دستورات اجرا شده

---

**ساخته شده با ❤️ برای IgniteStack**
