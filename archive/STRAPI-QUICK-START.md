# 🚀 Strapi Quick Start - IgniteStack

## شروع سریع در 5 دقیقه

### 1️⃣ ورود به سیستم
```bash
cd /home/matin/IgniteStack
./ignite-cli.sh
```
انتخاب: `17` (Strapi Manager)

---

### 2️⃣ دانلود Strapi (اولین بار)
```
انتخاب: 1 (Download Fresh Strapi)
Version: [Enter] (5.6.0)
TypeScript: [Enter] (yes)
```
⏱️ زمان: 2-3 دقیقه

---

### 3️⃣ ساخت Deployment
```
انتخاب: 3 (Create New Deployment)
Name: dev
Port: 1337
Database: strapi_dev
User: strapi
Password: strapi
```
⏱️ زمان: 1 دقیقه

---

### 4️⃣ پیکربندی Docker
```
انتخاب: 5 (Configure for Docker)
Deployment: dev
```
⏱️ زمان: 10 ثانیه

---

### 5️⃣ اضافه به docker-compose
```
انتخاب: 6 (Add to docker-compose.yml)
Deployment: dev
Confirm: yes
```
⏱️ زمان: 5 ثانیه

---

### 6️⃣ Build & Start
```
انتخاب: 7 (Build & Start)
Deployment: dev
Build mode: 1 (Normal Build)
```
⏱️ زمان: 90-120 ثانیه

---

### 7️⃣ دسترسی
```
http://192.168.183.128/strapi/admin
```

---

## دستورات سریع

### مشاهده وضعیت
```bash
docker ps | grep strapi
docker logs ignitestack_strapi --tail 50
```

### Restart
```bash
docker compose restart strapi
```

### Stop
```bash
docker compose stop strapi
```

### مشاهده logs زنده
```bash
docker logs -f ignitestack_strapi
```

### دسترسی به Shell
```bash
docker exec -it ignitestack_strapi sh
```

---

## تنظیمات مهم

### Environment Variables (.env)
```env
STRAPI_DEPLOYMENT_DIR=strapi-deployments/dev
```

### docker-compose.yml
```yaml
environment:
  - ADMIN_URL=/strapi/admin      # ← مهم!
  - URL=http://192.168.183.128   # ← بدون /strapi
```

### config/server.ts
```typescript
url: 'http://192.168.183.128'    // ← بدون /strapi
```

### config/admin.ts
```typescript
url: '/strapi/admin'             // ← با /strapi
```

### nginx.conf
```nginx
location /strapi/ {
    proxy_pass http://strapi/strapi/;  # ← trailing slash!
}
```

---

## عیب‌یابی سریع

### صفحه سفید؟
```bash
# چک asset paths
curl -s http://192.168.183.128/strapi/admin | grep 'src='

# باید باشه: src="/strapi/admin/strapi-xxx.js"
# اگه src="/admin/..." بود، rebuild کن:
docker compose down strapi
docker compose up -d --build strapi
```

### 404 Error؟
```bash
# چک nginx config
docker exec ignitestack_nginx nginx -t

# Restart nginx
docker compose restart nginx
```

### Build Failed؟
```bash
# Retry (معمولاً network issue موقتیه)
docker compose build strapi
```

### Permission Denied؟
```bash
# چک Dockerfile داره این خط رو؟
# RUN mkdir -p .tmp && chown -R strapi:nodejs .tmp

# Rebuild
docker compose build --no-cache strapi
```

---

## ساختار فایل‌ها

```
IgniteStack/
├── strapi-fresh/              ← Template (READ-ONLY)
├── strapi-deployments/
│   ├── dev/                   ← Deployment شما
│   │   ├── Dockerfile         ← Auto-generated
│   │   ├── .env               ← Secrets
│   │   ├── config/
│   │   │   ├── database.ts
│   │   │   ├── server.ts
│   │   │   └── admin.ts
│   │   └── .tmp/
│   │       └── data.db        ← SQLite database
│   └── prod/                  ← Production (optional)
├── docker-compose.yml
├── nginx/nginx.conf
└── .env                       ← STRAPI_DEPLOYMENT_DIR
```

---

## URL Flow

```
Browser → Nginx → Strapi

http://192.168.183.128/strapi/admin
         ↓
http://strapi:1337/strapi/admin
         ↓
     Strapi serves HTML with:
     <script src="/strapi/admin/strapi-xxx.js">
         ↓
Browser requests:
http://192.168.183.128/strapi/admin/strapi-xxx.js
         ↓
http://strapi:1337/strapi/admin/strapi-xxx.js
         ↓
     ✅ JavaScript loaded!
```

---

## CLI Navigator

```
ignite-cli.sh
  └─ 17: Strapi Manager
      ├─ 1: Download Fresh Strapi     (اولین بار)
      ├─ 3: Create Deployment          (dev, prod, staging)
      ├─ 5: Configure for Docker       (Dockerfile, configs)
      ├─ 6: Add to docker-compose      (service definition)
      ├─ 7: Build & Start              (docker build + up)
      ├─ 4: List Deployments           (مشاهده لیست)
      ├─ 11: Health Check              (وضعیت)
      ├─ 12: View Logs                 (logs)
      ├─ 13: Backup                    (backup)
      └─ 9: Back to Main Menu

strapi-cli.sh
  ├─ 1: Start Dev Mode (Docker)       (hot-reload)
  ├─ 2: Start Prod Mode (Docker)      (optimized)
  ├─ 4: View Logs                     (docker logs)
  ├─ 5: Stop All                      (docker stop)
  └─ 6: Database Management           (backup, reset)
```

---

## نکات کلیدی ⚡

1. **ADMIN_URL** همیشه `/strapi/admin` باشه (در docker-compose.yml)
2. **URL** همیشه بدون `/strapi` باشه (در config/server.ts)
3. **Nginx** trailing slash داشته باشه: `location /strapi/`
4. **Rebuild** بعد از تغییر environment variables
5. **Backup** قبل از تغییرات مهم

---

## Multi-Deployment Setup

### Development
```bash
Deployment: dev
Port: 1337
URL: /strapi/admin
Database: strapi_dev
```

### Production
```bash
Deployment: prod
Port: 1338
URL: /strapi-prod/admin
Database: strapi_prod
```

### Staging
```bash
Deployment: staging
Port: 1339
URL: /strapi-staging/admin
Database: strapi_staging
```

---

## Health Checks

```bash
# Container health
docker inspect ignitestack_strapi | grep -A 10 Health

# Endpoint health
curl http://192.168.183.128/strapi/_health

# Logs check
docker logs ignitestack_strapi --tail 20 | grep -i error
```

---

## Backup & Restore

### Backup (از CLI)
```
Strapi Manager → 13 (Create Backup) → انتخاب dev
```

### Restore (از CLI)
```
Strapi Manager → 15 (Rollback) → انتخاب dev → شماره backup
```

### Manual Backup
```bash
docker exec ignitestack_strapi \
  tar -czf /tmp/backup.tar.gz -C /app .tmp/data.db public/uploads

docker cp ignitestack_strapi:/tmp/backup.tar.gz \
  ./backup-$(date +%Y%m%d-%H%M%S).tar.gz
```

---

## مستندات کامل

برای اطلاعات بیشتر:
📖 [STRAPI-DEPLOYMENT-GUIDE.md](./STRAPI-DEPLOYMENT-GUIDE.md)

---

**آماده کار! 🎉**
