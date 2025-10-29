# 🚀 Strapi CMS - IgniteStack

<div align="center">

![Strapi](https://img.shields.io/badge/Strapi-5.6.0-blueviolet?style=for-the-badge&logo=strapi)
![Docker](https://img.shields.io/badge/Docker-Ready-blue?style=for-the-badge&logo=docker)
![TypeScript](https://img.shields.io/badge/TypeScript-Enabled-blue?style=for-the-badge&logo=typescript)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

**مدیریت آسان و حرفه‌ای چندین Deployment از Strapi CMS**

[Quick Start](#-quick-start) •
[Documentation](#-documentation) •
[Features](#-features) •
[Architecture](#-architecture) •
[Troubleshooting](#-troubleshooting)

</div>

---

## 📋 فهرست

- [معرفی](#-معرفی)
- [Features](#-features)
- [Quick Start](#-quick-start)
- [Documentation](#-documentation)
- [Architecture](#-architecture)
- [CLI Commands](#-cli-commands)
- [Configuration](#️-configuration)
- [Deployment](#-deployment)
- [Troubleshooting](#-troubleshooting)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🎯 معرفی

**IgniteStack Strapi Manager** یک سیستم مدیریت کامل برای Strapi CMS است که امکان ایجاد، مدیریت و deploy چندین نمونه مستقل از Strapi را در محیط Docker فراهم می‌کند.

### چرا این سیستم؟

- 🔄 **Multi-Deployment**: مدیریت dev, staging, production به صورت مستقل
- 📦 **Template-Based**: یک نسخه clean برای همه deployments
- 🐳 **Docker-Ready**: Dockerfile و docker-compose خودکار
- 🔒 **Secure**: Secrets و UUID یونیک برای هر deployment
- ⚡ **Fast**: گزینه prebuild برای سرعت بیشتر
- 🔧 **CLI-Driven**: مدیریت آسان با CLI تعاملی

---

## ✨ Features

### Core Features

- ✅ دانلود خودکار Strapi از منبع رسمی
- ✅ ساخت deployment با یک کلیک
- ✅ پیکربندی خودکار Docker
- ✅ تنظیمات Nginx برای reverse proxy
- ✅ Multi-deployment support (dev, prod, staging)
- ✅ Backup و restore خودکار
- ✅ Health checks و monitoring
- ✅ Security best practices

### Technical Features

- 🐳 Multi-stage Docker builds
- 🔄 Hot-reload در development mode
- 📦 Production-optimized builds
- 🗄️ SQLite یا PostgreSQL
- 🔐 Unique secrets per deployment
- 📊 Resource monitoring
- 🚀 Fast build option
- 🔧 Interactive CLI

---

## 🚀 Quick Start

### پیش‌نیازها

```bash
# چک کردن Docker
docker --version          # >= 20.10
docker compose version    # >= 2.0

# اختیاری (برای local development)
node --version           # >= 18
```

### نصب در 5 دقیقه

```bash
# 1. Clone repository
git clone https://github.com/yourusername/ignitestack.git
cd ignitestack

# 2. ورود به CLI
./ignite-cli.sh

# 3. انتخاب Strapi Manager (گزینه 17)

# 4. دانلود Fresh Strapi (گزینه 1)
# Version: [Enter for 5.6.0]
# TypeScript: yes

# 5. ساخت Deployment (گزینه 3)
# Name: dev
# Port: 1337
# Database: strapi_dev

# 6. Configure for Docker (گزینه 5)

# 7. Add to docker-compose (گزینه 6)

# 8. Build & Start (گزینه 7)

# 9. دسترسی:
# http://192.168.183.128/strapi/admin
```

### اولین Login

1. مرورگر باز کنید: `http://192.168.183.128/strapi/admin`
2. فرم ساخت administrator را پر کنید
3. وارد dashboard شوید
4. شروع به کار!

---

## 📚 Documentation

### مستندات کامل

| سند | توضیحات |
|-----|---------|
| [STRAPI-QUICK-START.md](./STRAPI-QUICK-START.md) | راهنمای سریع و دستورات پرکاربرد |
| [STRAPI-DEPLOYMENT-GUIDE.md](./STRAPI-DEPLOYMENT-GUIDE.md) | راهنمای کامل deployment |
| [STRAPI-ARCHITECTURE.md](./STRAPI-ARCHITECTURE.md) | معماری و نمودارها |
| [STRAPI-TROUBLESHOOTING.md](./STRAPI-TROUBLESHOOTING.md) | عیب‌یابی و حل مشکلات |

### مستندات Strapi رسمی

- [Strapi Documentation](https://docs.strapi.io)
- [Strapi GitHub](https://github.com/strapi/strapi)
- [Strapi Community](https://strapi.io/community)

---

## 🏗️ Architecture

### System Overview

```
Browser → Nginx → Strapi Container → Database
```

### Directory Structure

```
IgniteStack/
├── strapi-fresh/              # Template (READ-ONLY)
│   ├── package.json
│   ├── src/
│   └── config/
│
├── strapi-deployments/        # Your Deployments
│   ├── dev/                   # Development
│   │   ├── Dockerfile
│   │   ├── .env
│   │   ├── config/
│   │   └── .tmp/data.db
│   ├── prod/                  # Production
│   └── staging/               # Staging
│
├── nginx/
│   └── nginx.conf            # Reverse proxy config
│
├── docker-compose.yml        # Main compose file
├── .env                      # Environment variables
│
├── ignite-cli.sh            # Main CLI
├── strapi-cli.sh            # Strapi CLI
└── cli-modules/
    └── strapi-manager.sh    # Strapi Manager Module
```

### Docker Architecture

```
┌─────────────────────────────────────┐
│     Multi-Stage Dockerfile          │
│                                     │
│  Stage 1: deps                      │
│    └─ Install dependencies          │
│                                     │
│  Stage 2: builder                   │
│    └─ Build admin panel             │
│                                     │
│  Stage 3: runner                    │
│    └─ Production image              │
└─────────────────────────────────────┘
```

مستندات کامل: [STRAPI-ARCHITECTURE.md](./STRAPI-ARCHITECTURE.md)

---

## 💻 CLI Commands

### Main CLI

```bash
./ignite-cli.sh
```

**Options:**
- `17` - Strapi Manager (ورود به مدیریت Strapi)

### Strapi Manager Menu

```bash
# در ignite-cli.sh → 17
```

**Main Options:**
- `1` - Download Fresh Strapi
- `3` - Create New Deployment
- `4` - List All Deployments
- `5` - Configure Deployment for Docker
- `6` - Add to docker-compose.yml
- `7` - Build & Start Deployment
- `11` - Health Check
- `12` - View Logs
- `13` - Create Backup

### Strapi CLI

```bash
./strapi-cli.sh
```

**Options:**
- `1` - Start Development Mode (hot-reload)
- `2` - Start Production Mode (optimized)
- `4` - View Logs
- `5` - Stop All Instances
- `6` - Database Management

### Docker Commands

```bash
# مشاهده containers
docker ps | grep strapi

# Logs
docker logs -f ignitestack_strapi

# Restart
docker compose restart strapi

# Rebuild
docker compose build strapi
docker compose up -d strapi

# Shell access
docker exec -it ignitestack_strapi sh
```

---

## ⚙️ Configuration

### Environment Variables

```env
# در .env (project root)
STRAPI_DEPLOYMENT_DIR=strapi-deployments/dev
```

### docker-compose.yml

```yaml
services:
  strapi:
    build:
      context: ./${STRAPI_DEPLOYMENT_DIR}
    environment:
      - ADMIN_URL=/strapi/admin
      - URL=http://192.168.183.128
      - NODE_ENV=production
    ports:
      - "1337:1337"
```

### config/server.ts

```typescript
export default ({ env }) => ({
  url: env('URL', 'http://192.168.183.128'),
  proxy: env.bool('IS_PROXIED', true),
});
```

### config/admin.ts

```typescript
export default ({ env }) => ({
  url: '/strapi/admin',
  serveAdminPanel: env.bool('SERVE_ADMIN', true),
});
```

### nginx.conf

```nginx
location /strapi/ {
    proxy_pass http://strapi/strapi/;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

---

## 🚢 Deployment

### Development Deployment

```bash
# ساخت deployment
Strapi Manager → 3 (Create New Deployment)
Name: dev
Port: 1337
Database: strapi_dev

# Configure
Strapi Manager → 5 (Configure for Docker)

# Add to compose
Strapi Manager → 6 (Add to docker-compose.yml)

# Build & Start
Strapi Manager → 7 (Build & Start)
Mode: 1 (Normal Build)
```

**Access:**
```
http://192.168.183.128/strapi/admin
```

### Production Deployment

```bash
# ساخت deployment جدید
Name: prod
Port: 1338
Database: strapi_prod

# تنظیمات امنیتی
# Generate new secrets: Strapi Manager → 17

# تنظیمات production
# در strapi-deployments/prod/.env:
NODE_ENV=production
DATABASE_CLIENT=postgres  # توصیه می‌شود

# Build & Deploy
docker compose build strapi-prod
docker compose up -d strapi-prod
```

**Access:**
```
http://192.168.183.128/strapi-prod/admin
```

### Multi-Deployment Example

```yaml
# docker-compose.yml
services:
  strapi-dev:
    # ... dev config
    ports:
      - "1337:1337"
  
  strapi-staging:
    # ... staging config
    ports:
      - "1338:1337"
  
  strapi-prod:
    # ... prod config
    ports:
      - "1339:1337"
```

---

## 🔧 Troubleshooting

### مشکلات رایج

#### 1. صفحه سفید (White Page)

```bash
# تشخیص
curl -s http://192.168.183.128/strapi/admin | grep 'src='

# راه‌حل
# چک ADMIN_URL در docker-compose.yml
# باید: ADMIN_URL=/strapi/admin

# Rebuild
docker compose down strapi
docker compose up -d --build strapi
```

#### 2. 404 Not Found

```bash
# چک nginx config
docker exec ignitestack_nginx nginx -t

# راه‌حل
# ویرایش nginx/nginx.conf
# location /strapi/ { proxy_pass http://strapi/strapi/; }

# Restart
docker compose restart nginx
```

#### 3. Permission Denied

```bash
# راه‌حل
docker exec -u root ignitestack_strapi \
  chown -R strapi:nodejs /app/.tmp /app/public

docker compose restart strapi
```

#### 4. Build Failed

```bash
# Retry (معمولاً network issue موقتیه)
docker compose build strapi

# با cache
docker compose build strapi  # بدون --no-cache
```

### مستندات کامل عیب‌یابی

برای راه‌حل‌های تفصیلی: [STRAPI-TROUBLESHOOTING.md](./STRAPI-TROUBLESHOOTING.md)

---

## 📊 Monitoring & Health

### Health Check

```bash
# از CLI
Strapi Manager → 11 (Health Check)

# Manual
curl http://192.168.183.128/strapi/_health
```

### Logs

```bash
# Real-time logs
docker logs -f ignitestack_strapi

# از CLI
Strapi CLI → 4 (View Logs)
```

### Resource Usage

```bash
# Container stats
docker stats ignitestack_strapi --no-stream

# Disk usage
du -sh strapi-deployments/*/
```

---

## 🔐 Security

### Best Practices

1. **تغییر Secrets در Production:**
```bash
Strapi Manager → 17 (Generate Security Keys)
```

2. **استفاده از PostgreSQL در Production:**
```typescript
// config/database.ts
client: 'postgres'
```

3. **محدود کردن CORS:**
```typescript
// config/middlewares.ts
cors: {
  origin: ['http://yourdomain.com']
}
```

4. **Regular Backups:**
```bash
Strapi Manager → 13 (Create Backup)
```

5. **Update Dependencies:**
```bash
Strapi CLI → 8 (Upgrade Strapi)
```

---

## 🔄 Backup & Restore

### ساخت Backup

```bash
# از CLI
Strapi Manager → 13 (Create Backup)

# Manual
docker exec ignitestack_strapi tar -czf /tmp/backup.tar.gz \
  -C /app .tmp/data.db public/uploads

docker cp ignitestack_strapi:/tmp/backup.tar.gz \
  ./backup-$(date +%Y%m%d).tar.gz
```

### Restore

```bash
# از CLI
Strapi Manager → 15 (Rollback to Backup)

# Manual
docker cp backup-20251029.tar.gz ignitestack_strapi:/tmp/
docker exec ignitestack_strapi tar -xzf /tmp/backup.tar.gz -C /app
docker compose restart strapi
```

---

## 🔄 Upgrade

### Upgrade Strapi

```bash
# از CLI
Strapi CLI → 8 (Upgrade Strapi)
→ 1 (Check for updates)
→ 2 (Upgrade to latest)

# Manual
cd strapi-deployments/dev
npm run upgrade
```

### Upgrade این سیستم

```bash
git pull origin main
# بررسی CHANGELOG برای breaking changes
```

---

## 📈 Performance Tips

### 1. استفاده از Fast Build

```bash
# در Strapi Manager → 7
Build mode: 2 (Fast Build)
# 10-20 ثانیه به جای 90-120 ثانیه
```

### 2. افزایش Resources

```yaml
# در docker-compose.yml
deploy:
  resources:
    limits:
      memory: 2G
    reservations:
      memory: 1G
```

### 3. Database Optimization

```typescript
// PostgreSQL pool settings
pool: {
  min: 2,
  max: 10
}
```

### 4. Nginx Caching

```nginx
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=strapi_cache:10m;
```

---

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📝 Changelog

### v1.0.0 (2025-10-29)

**Features:**
- ✅ Multi-deployment support
- ✅ Auto Docker configuration
- ✅ Nginx integration
- ✅ Fast build option
- ✅ Backup & restore
- ✅ Health checks
- ✅ Interactive CLI

**Bug Fixes:**
- ✅ Fixed white page issue (ADMIN_URL)
- ✅ Fixed nginx URL rewriting
- ✅ Fixed permission issues
- ✅ Fixed asset loading

---

## 📄 License

MIT License - see [LICENSE.md](./LICENSE.md) for details

---

## 🙏 Credits

- [Strapi](https://strapi.io) - Headless CMS
- [Docker](https://docker.com) - Containerization
- [Nginx](https://nginx.org) - Web Server

---

## 📞 Support

مشکلی دارید؟

1. [Troubleshooting Guide](./STRAPI-TROUBLESHOOTING.md) را بخوانید
2. [Issues](https://github.com/yourusername/ignitestack/issues) را جستجو کنید
3. Issue جدید باز کنید با:
   - نسخه Strapi
   - نسخه Docker
   - Logs کامل
   - دستورات اجرا شده

---

## 🌟 Star History

اگه این پروژه بدردتون خورد، یک ⭐ بهش بدید!

---

<div align="center">

**ساخته شده با ❤️ برای IgniteStack**

[Homepage](https://github.com/yourusername/ignitestack) •
[Documentation](./STRAPI-DEPLOYMENT-GUIDE.md) •
[Report Bug](https://github.com/yourusername/ignitestack/issues) •
[Request Feature](https://github.com/yourusername/ignitestack/issues)

</div>
