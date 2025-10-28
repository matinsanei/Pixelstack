# 🔧 Configuration Management - راهنمای مدیریت کانفیگ‌ها

**تاریخ ایجاد:** 24 اکتبر 2025  
**بخش جدید در:** IgniteStack Ultra CLI v2.0  
**دسترسی:** منوی اصلی → گزینه 16

---

## 📋 خلاصه

این بخش جدید به شما امکان می‌دهد تمام کانفیگ‌های سیستم را از یک مکان مرکزی مدیریت کنید:

- ✅ ویرایش Nginx Configuration
- ✅ مدیریت Docker Compose
- ✅ بررسی Firewall و Network
- ✅ مشاهده و تغییر Port Mappings
- ✅ مدیریت Environment Variables
- ✅ Backup و Restore کانفیگ‌ها

---

## 🎯 دسترسی به بخش مدیریت کانفیگ

```bash
# اجرای CLI
bash ignite-cli.sh

# از منوی اصلی گزینه 16 را انتخاب کنید:
[16] 🔧 Configuration Management
```

---

## 📂 منوی اصلی مدیریت کانفیگ

```
╔═══════════════════════════════════════════════════╗
║        🔧 Configuration Management                ║
╚═══════════════════════════════════════════════════╝

 1) ⚙️  Nginx Configuration
 2) 🗄️  Docker Compose (Services & Ports)
 3) 🛡️  Firewall & Network Rules
 4) 📦 Container Port Mappings
 5) 🔧 Environment Variables (.env)
 6) 🌐 Service URLs & Endpoints
 7) 📊 View All Configurations
 8) 💾 Backup Configurations
 9) 🪄 Restore Configurations

 0) ➡️  Back to Main Menu
```

---

## 🔧 1. Nginx Configuration Manager

### امکانات:

```
✅ View Current nginx.conf          - مشاهده کانفیگ فعلی
✅ Edit nginx.conf (nano/vi)        - ویرایش با nano یا vi
✅ Test Nginx Configuration         - تست کانفیگ قبل از اعمال
✅ Reload Nginx                     - اعمال تغییرات بدون restart
✅ Restart Nginx Container          - Restart کامل
✅ View Error/Access Logs           - مشاهده لاگ‌ها
✅ Backup nginx.conf                - بکاپ گرفتن
✅ Show Active Routes               - لیست تمام route ها
```

### مثال استفاده:

```bash
# 1. ویرایش Nginx config
گزینه 1 → گزینه 2 (Edit with nano)

# 2. تست کانفیگ
گزینه 1 → گزینه 4 (Test Configuration)

# 3. اعمال تغییرات
گزینه 1 → گزینه 5 (Reload Nginx)
```

### جریان کار پیشنهادی:

```
1. Backup nginx.conf               (Option 9)
2. Edit nginx.conf                 (Option 2 or 3)
3. Test configuration              (Option 4)
4. Reload Nginx if test passes     (Option 5)
5. Check error logs if needed      (Option 7)
```

---

## 📦 2. Docker Compose Manager

### امکانات:

```
✅ View docker-compose.yml          - مشاهده کامل
✅ Edit docker-compose.yml          - ویرایش
✅ Validate Configuration           - بررسی syntax
✅ List All Services                - لیست تمام سرویس‌ها
✅ Show Service Ports               - نمایش port mapping ها
✅ Show Service Networks            - اطلاعات network
✅ Show Service Volumes             - اطلاعات volume ها
✅ Backup docker-compose.yml        - بکاپ
```

### مثال: تغییر پورت یک سرویس

```yaml
# قبل از تغییر:
services:
  nginx:
    ports:
      - "80:80"

# بعد از تغییر:
services:
  nginx:
    ports:
      - "8080:80"
```

```bash
# گام‌های اجرا:
1. گزینه 2 → گزینه 2 (Edit docker-compose.yml)
2. تغییر پورت
3. گزینه 2 → گزینه 4 (Validate)
4. خروج و restart سرویس از منوی اصلی
```

---

## 🛡️ 3. Firewall & Network Management

### امکانات:

```
✅ Show Open Ports                  - پورت‌های باز سیستم
✅ Show UFW Status                  - وضعیت فایروال
✅ List UFW Rules                   - قوانین فایروال
✅ Show Active Connections          - اتصالات فعال
✅ Show Docker Network Rules        - شبکه Docker
```

### مثال خروجی:

```bash
# Open Ports:
Port 80   → Nginx (HTTP)
Port 443  → Nginx (HTTPS)
Port 1337 → Strapi CMS
Port 5050 → PgAdmin
Port 8000 → Saleor API
```

---

## 🌐 4. Container Port Mappings

نمایش جدولی از تمام port mapping های فعال:

```
Container                    Ports
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ignitestack_nginx            0.0.0.0:80->80/tcp
ignitestack_strapi           0.0.0.0:1337->1337/tcp
ignitestack_pgadmin          0.0.0.0:5050->80/tcp
ignitestack_saleor_api       8000/tcp
...
```

این اطلاعات به شما کمک می‌کند:
- ببینید کدام سرویس روی چه پورتی در دسترس است
- تشخیص تضاد پورت‌ها
- برنامه‌ریزی برای باز کردن پورت‌های جدید

---

## 🔧 5. Environment Variables (.env)

### امکانات:

```
✅ View .env file                   - مشاهده متغیرها
✅ Edit .env (nano/vi)              - ویرایش
✅ Create from .env.example         - ساخت از نمونه
✅ Backup .env                      - بکاپ
```

### ⚠️ نکته امنیتی:

```bash
# هرگز .env را commit نکنید!
# فقط .env.example را track کنید

# بعد از تغییر .env:
docker compose down
docker compose up -d
```

---

## 🌐 6. Service URLs & Endpoints

لیست تمام URL های دسترسی به سرویس‌ها:

```
🟢 Strapi CMS:        http://192.168.183.128/strapi/admin/
🔵 Admin Panel:       http://192.168.183.128/admin-panel/
🟣 Server Control:    http://192.168.183.128/server/
🟡 Saleor Dashboard:  http://192.168.183.128/dashboard/
🔵 Saleor API:        http://192.168.183.128/saleor/graphql/
🟠 Mailpit:           http://192.168.183.128/mailpit/
🔴 Jaeger:            http://192.168.183.128/jaeger/
⚪ PgAdmin:           http://192.168.183.128:5050/
```

---

## 💾 7. Backup System

### Automatic Backup Structure:

```
IgniteStack/
├── nginx_backups/
│   ├── nginx_20251024_120000.conf
│   └── nginx_20251024_130000.conf
├── compose_backups/
│   ├── docker-compose_20251024_120000.yml
│   └── docker-compose_20251024_130000.yml
├── env_backups/
│   ├── env_20251024_120000
│   └── env_20251024_130000
└── config_backups_20251024_140000/
    ├── docker-compose.yml
    ├── .env
    ├── nginx/
    └── strapi-config/
```

### چه موقع Backup بگیریم؟

```
✅ قبل از هر تغییر مهم در configuration
✅ قبل از upgrade ها
✅ بعد از یک configuration موفق
✅ به صورت دوره‌ای (روزانه/هفتگی)
```

---

## 🎯 سناریوهای متداول

### سناریو 1: تغییر مسیر Nginx

```bash
# 1. Backup فعلی
گزینه 16 → گزینه 1 → گزینه 9 (Backup nginx.conf)

# 2. ویرایش
گزینه 16 → گزینه 1 → گزینه 2 (Edit with nano)

# مثلاً اضافه کردن route جدید:
location /new-service/ {
    proxy_pass http://new-service:3000/;
}

# 3. Test
گزینه 16 → گزینه 1 → گزینه 4 (Test Config)

# 4. Apply
گزینه 16 → گزینه 1 → گزینه 5 (Reload Nginx)

# 5. Verify
curl http://192.168.183.128/new-service/
```

---

### سناریو 2: تغییر پورت یک Container

```bash
# 1. Backup
گزینه 16 → گزینه 2 → گزینه 9 (Backup compose)

# 2. Edit docker-compose.yml
گزینه 16 → گزینه 2 → گزینه 2 (Edit)

# تغییر:
# ports:
#   - "8080:80"    # پورت جدید

# 3. Validate
گزینه 16 → گزینه 2 → گزینه 4 (Validate)

# 4. Restart سرویس
منوی اصلی → گزینه 7 → Restart specific service
```

---

### سناریو 3: بررسی مشکلات Network

```bash
# 1. بررسی پورت‌های باز
گزینه 16 → گزینه 3 → گزینه 1 (Open Ports)

# 2. بررسی اتصالات فعال
گزینه 16 → گزینه 3 → گزینه 4 (Active Connections)

# 3. بررسی شبکه Docker
گزینه 16 → گزینه 3 → گزینه 5 (Docker Networks)

# 4. بررسی Port Mappings
گزینه 16 → گزینه 4 (Container Port Mappings)
```

---

### سناریو 4: Setup محیط جدید

```bash
# 1. ساخت .env از example
گزینه 16 → گزینه 5 → گزینه 4 (Create from example)

# 2. ویرایش secrets
گزینه 16 → گزینه 5 → گزینه 2 (Edit .env)

# 3. Validate Docker Compose
گزینه 16 → گزینه 2 → گزینه 4 (Validate)

# 4. Start services
منوی اصلی → گزینه 1 (Start All)
```

---

## 🔍 Troubleshooting

### مشکل: Nginx reload نمی‌شود

```bash
# 1. تست کانفیگ
گزینه 16 → گزینه 1 → گزینه 4

# 2. اگر خطا داد، چک کنید:
- Syntax errors در nginx.conf
- Missing upstream servers
- Invalid proxy_pass addresses

# 3. مشاهده error log
گزینه 16 → گزینه 1 → گزینه 7
```

---

### مشکل: Docker Compose validation failed

```bash
# 1. بررسی syntax errors:
گزینه 16 → گزینه 2 → گزینه 4

# معمولاً مشکلات:
- Indentation اشتباه (باید 2 space باشد)
- Missing colons (:)
- Duplicate service names
- Invalid port format

# 2. مقایسه با backup:
ls -l compose_backups/
diff docker-compose.yml compose_backups/latest.yml
```

---

### مشکل: Port already in use

```bash
# 1. پیدا کردن process روی پورت:
sudo netstat -tulpn | grep :80

# 2. بررسی همه port mappings:
گزینه 16 → گزینه 4

# 3. تغییر پورت در docker-compose.yml:
گزینه 16 → گزینه 2 → گزینه 2

# یا kill کردن process:
sudo kill -9 <PID>
```

---

## 📊 Best Practices

### 1. همیشه قبل از تغییر Backup بگیرید

```bash
# قبل از هر تغییر:
گزینه 16 → گزینه 8 (Backup All Configs)
```

### 2. Test قبل از Apply

```bash
# Nginx:
Test Config → اگر OK بود → Reload

# Docker Compose:
Validate → اگر OK بود → Restart
```

### 3. تغییرات را Incremental انجام دهید

```bash
# ❌ بد:
- تغییر 10 چیز همزمان
- اگر خطا داد نمی‌دانید کدام مشکل دارد

# ✅ خوب:
- یک تغییر کوچک
- Test
- Apply
- Verify
- تغییر بعدی
```

### 4. Git Commit بعد از تغییرات موفق

```bash
# بعد از تغییر موفق:
git add nginx/nginx.conf
git commit -m "🔧 Update Nginx: Add new route for X"
git push
```

---

## 🚀 Features آینده (v2.1)

```
⏳ Auto-detect configuration conflicts
⏳ Configuration templates (quick setups)
⏳ One-click restore from backup
⏳ Configuration diff viewer
⏳ Automated testing after changes
⏳ Integration with CI/CD
⏳ Remote configuration management
⏳ Configuration versioning
⏳ Rollback support
```

---

## 📚 منابع مرتبط

- [ignite-cli.sh](./ignite-cli.sh) - CLI اصلی
- [nginx/nginx.conf](./nginx/nginx.conf) - کانفیگ Nginx
- [docker-compose.yml](./docker-compose.yml) - کانفیگ Docker
- [STRAPI-FORK-ROADMAP.md](./STRAPI-FORK-ROADMAP.md) - Roadmap Strapi

---

**آخرین بروزرسانی:** 24 اکتبر 2025  
**وضعیت:** فعال و آماده استفاده  
**نسخه:** v2.0.0
