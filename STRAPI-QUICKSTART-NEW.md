# 🚀 IgniteStack Strapi Manager - Quick Start Guide

## ✅ پیش‌نیازها (همه آماده است!)

- ✅ شبکه Docker: `ignitestack-network` ساخته شد
- ✅ Traefik اجرا شده و آماده است
- ✅ Dashboard: http://localhost:8080

## 🎯 نحوه استفاده از CLI

### گام ۱: اجرای CLI

```bash
cd /home/matin/IgniteStack
./cli-modules/strapi-manager.sh
```

یا اگر از CLI اصلی استفاده می‌کنید:
```bash
./ignite-cli.sh
# سپس گزینه Strapi Manager را انتخاب کنید
```

### گام ۲: Smart Deploy (پیشنهادی! 🌟)

در منوی CLI:
1. گزینه **1) Create & Deploy New Strapi Instance** را انتخاب کنید
2. به سوالات ساده پاسخ دهید:

```
Deployment name: myblog
Domain: strapi.localhost  (برای تست محلی)
Port: 1337
Database name: strapi_myblog
Database user: strapi
Database password: strapi
Environment: Production
```

3. روی صندلی بنشینید و تماشا کنید! ☕

CLI به صورت خودکار:
- ✅ نسخه fresh را کپی می‌کند
- ✅ کانفیگ‌ها را می‌سازد
- ✅ کلیدهای امنیتی یونیک تولید می‌کند
- ✅ docker-compose.yml مجزا با Traefik می‌سازد
- ✅ بیلد و دیپلوی می‌کند
- ✅ Health check اجرا می‌کند

### گام ۳: دسترسی به Strapi

بعد از چند دقیقه:

- **مستقیم**: http://localhost:1337
- **از طریق Traefik**: http://strapi.localhost (یا دامنه‌ای که وارد کردید)
- **Admin Panel**: http://strapi.localhost/admin

## 📚 گزینه‌های دیگر منو

### مدیریت دیپلویمنت‌های موجود

```
2) List All Deployments          - لیست تمام دیپلویمنت‌ها
3) View Deployment Status        - مشاهده جزئیات کامل
4) Start Deployment              - شروع
5) Stop Deployment               - توقف
6) Restart Deployment            - ریستارت
7) View Logs                     - مشاهده لاگ (لایو)
8) Rebuild Deployment            - بیلد مجدد
9) Remove Deployment             - حذف کامل
```

### بکاپ و بازیابی

```
10) Create Backup                - بکاپ دستی
11) List Backups                 - لیست بکاپ‌ها
12) Rollback from Backup         - بازگشت به نسخه قبلی
```

### ابزارهای پیشرفته

```
13) Download Fresh Strapi        - دانلود نسخه جدید Strapi
14) Run Health Check             - چک سلامت سیستم
15) Generate Security Keys       - تولید کلیدهای جدید
```

## 🎉 وقت جشن است!

شما یک سیستم مدیریت Strapi قدرتمند و حرفه‌ای دارید که:

- ✅ **ایمن است**: هر دیپلویمنت ایزوله است
- ✅ **مقیاس‌پذیر است**: هر تعداد دیپلویمنت که بخواهید
- ✅ **سریع است**: BuildKit caching
- ✅ **هوشمند است**: Traefik + HTTPS خودکار
- ✅ **ساده است**: یک دکمه برای همه چیز!

**لذت ببرید! 🚀**
