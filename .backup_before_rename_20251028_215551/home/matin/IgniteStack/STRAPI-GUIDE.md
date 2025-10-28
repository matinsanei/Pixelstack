# 🎨 Strapi CMS Development Guide

## 📋 Overview

Strapi در IgniteStack دو حالت کاملاً جداگانه دارد:

### 🚀 Production Mode
- **Build شده** و بهینه سازی شده
- **Admin panel** به صورت static build شده
- مناسب برای **deployment**
- استفاده از **Dockerfile** (Multi-stage build)
- دسترسی از طریق **Nginx**: `http://localhost/strapi`

### 🛠️ Development Mode  
- **Hot-reload** فعال
- تغییرات کد بلافاصله اعمال می‌شود
- **Source code** به عنوان volume mount شده
- همه **dev dependencies** نصب شده
- استفاده از **Dockerfile.dev**
- دسترسی مستقیم: `http://localhost:1337`

---

## 🎯 استفاده از CLI

### دسترسی به منوی Strapi

```bash
cd /home/matin/IgniteStack
./ignite-cli.sh

# انتخاب گزینه 9: Strapi CMS (Dev/Prod Mode)
```

### منوی Strapi

```
╭─ ⚙️  Strapi CMS Management

 1) 🚀 Start Strapi (Production Mode)
 2) ⚙️  Start Strapi (Development Mode with Hot-Reload)
 3) 🛑 Stop Strapi
 4) 📊 Strapi Status
 5) 🔍 View Strapi Logs (Production)
 6) 🔍 View Strapi Logs (Development)
 7) 🔧 Rebuild Strapi (Production)
 8) 🔧 Rebuild Strapi (Development)
 9) 🌐 Open Strapi Admin

 0) ➡️  Back to Main Menu
```

---

## 📖 دستورات دستی (بدون CLI)

### Production Mode

```bash
# Start
sudo docker compose up -d strapi

# Stop
sudo docker compose stop strapi

# Rebuild
sudo docker compose build --no-cache strapi
sudo docker compose up -d strapi

# Logs
docker logs -f ignitestack_strapi

# Access
# Admin: http://localhost/strapi/admin
# API:   http://localhost/strapi/api
```

### Development Mode

```bash
# Start
docker compose -f docker-compose.strapi.dev.yml up -d

# Stop
docker compose -f docker-compose.strapi.dev.yml down

# Rebuild
docker compose -f docker-compose.strapi.dev.yml build --no-cache
docker compose -f docker-compose.strapi.dev.yml up -d

# Logs (Live)
docker logs -f ignitestack_strapi_dev

# Access
# Admin: http://localhost:1337/admin
# API:   http://localhost:1337/api
```

---

## 🔄 تفاوت‌های کلیدی

| ویژگی | Production | Development |
|-------|-----------|-------------|
| **Build** | ✅ Multi-stage | ❌ Single stage |
| **Hot-reload** | ❌ خیر | ✅ بله |
| **Source mount** | ❌ خیر | ✅ بله |
| **Dev dependencies** | ❌ حذف شده | ✅ نصب شده |
| **Port** | 1337 (داخلی) | 1337 (expose شده) |
| **Nginx** | ✅ `/strapi` | ❌ مستقیم |
| **Startup time** | 🐢 کند (build) | 🚀 سریع |
| **Size** | 📦 کوچک | 📦 بزرگ |

---

## 🛠️ Workflow توسعه

### 1️⃣ Development (روزانه)

```bash
# Start dev mode
./ignite-cli.sh
# گزینه 9 → گزینه 2

# ویرایش فایل‌ها در my-cms/
vim my-cms/src/api/...

# تغییرات بلافاصله اعمال می‌شود (hot-reload)
```

### 2️⃣ Testing Before Production

```bash
# Switch to production mode
./ignite-cli.sh
# گزینه 9 → گزینه 3 (Stop)
# گزینه 9 → گزینه 1 (Start Prod)

# تست کامل production build
```

### 3️⃣ Deployment

```bash
# استفاده از production mode
sudo docker compose up -d strapi
```

---

## 🐛 Troubleshooting

### مشکل: Dev mode start نمیشه

```bash
# بررسی لاگ‌ها
docker logs ignitestack_strapi_dev

# چک کردن پورت 1337
netstat -tlnp | grep 1337

# اگر production داره اجراست
sudo docker compose stop strapi
```

### مشکل: تغییرات اعمال نمیشه

```bash
# Restart dev container
docker compose -f docker-compose.strapi.dev.yml restart

# یا rebuild
docker compose -f docker-compose.strapi.dev.yml down
docker compose -f docker-compose.strapi.dev.yml up -d --build
```

### مشکل: Production build خطا میده

```bash
# پاک کردن cache
docker builder prune -f

# Rebuild بدون cache
sudo docker compose build --no-cache strapi
sudo docker compose up -d strapi
```

---

## 📁 ساختار فایل‌ها

```
my-cms/
├── Dockerfile           # Production build (Multi-stage)
├── Dockerfile.dev       # Development build (جدید)
├── package.json
├── src/
│   ├── api/
│   ├── admin/
│   └── ...
└── .tmp/               # SQLite database

docker-compose.yml              # Production config
docker-compose.strapi.dev.yml   # Development config (جدید)
```

---

## ⚡ نکات مهم

1. **همزمان نمی‌توانند اجرا شوند**: فقط یکی از prod یا dev
2. **Dev mode حجم بیشتری دارد**: برای production استفاده نشود
3. **Hot-reload فقط برای dev**: در production باید rebuild کنی
4. **Database جداست**: هر کدام SQLite جداگانه دارند
5. **Volumes**: Dev mode سورس کد رو mount می‌کنه

---

## 🎓 مثال‌های کاربردی

### Scenario 1: شروع یک روز کاری

```bash
./ignite-cli.sh
# 9 → 2 (Start Dev)
# 9 → 6 (Watch Logs)
```

### Scenario 2: تست قبل از commit

```bash
./ignite-cli.sh
# 9 → 3 (Stop)
# 9 → 1 (Start Prod)
# 9 → 9 (Open Admin)
# تست کامل
# 9 → 3 (Stop)
# 9 → 2 (Back to Dev)
```

### Scenario 3: مشکل در build

```bash
./ignite-cli.sh
# 9 → 8 (Rebuild Dev)
# یا
# 9 → 7 (Rebuild Prod)
```

---

## 📝 Scripts در package.json

```json
{
  "scripts": {
    "dev": "strapi develop",      // Development با hot-reload
    "develop": "strapi develop",  // Alias
    "start": "strapi start",      // Production start
    "build": "strapi build"       // Build admin panel
  }
}
```

---

## 🔗 دسترسی‌ها

### Production Mode
- Admin Panel: `http://localhost/strapi/admin`
- API: `http://localhost/strapi/api`
- از طریق Nginx (reverse proxy)

### Development Mode
- Admin Panel: `http://localhost:1337/admin`
- API: `http://localhost:1337/api`
- مستقیم (بدون Nginx)

---

## 💡 Best Practices

1. ✅ **Development روزانه**: از dev mode استفاده کن
2. ✅ **قبل از commit**: تست production build
3. ✅ **Deployment**: فقط production mode
4. ✅ **Debug**: logs رو به صورت live ببین
5. ✅ **Rebuild**: بعد از تغییرات بزرگ rebuild کن

---

**نوشته شده برای IgniteStack v2.1.0**  
*Last updated: October 23, 2025*
