# PixelStack Kubernetes Quick Start

این فایل برای شروع سریع کار با CLI است.

## نصب یک‌خطی

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/k8s
chmod +x pixelstack-k8s.sh lib/*.sh
```

## دستورات ضروری

```bash
# 1. بررسی پیش‌نیازها
./pixelstack-k8s.sh check

# 2. ساخت فایل تنظیمات
./lib/config-manager.sh create development

# 3. دیپلوی
./pixelstack-k8s.sh deploy

# 4. بررسی وضعیت
./pixelstack-k8s.sh status
```

## دستورات مهم

| دستور | توضیح |
|-------|-------|
| `./pixelstack-k8s.sh deploy` | دیپلوی کامل |
| `./pixelstack-k8s.sh validate` | بررسی و ساخت ایمیج‌ها |
| `./pixelstack-k8s.sh health` | بررسی سلامت |
| `./pixelstack-k8s.sh rollback` | بازگشت به نسخه قبل |
| `./pixelstack-k8s.sh cleanup` | حذف کامل |
| `./pixelstack-k8s.sh logs <pod>` | مشاهده لاگ |
| `./pixelstack-k8s.sh shell <pod>` | اجرای shell |

## متغیرهای مهم

```bash
ENVIRONMENT=production    # محیط اجرا
NAMESPACE=pixelstack      # Namespace
DRY_RUN=true             # تست بدون تغییر
AUTO_BUILD_IMAGES=true   # ساخت خودکار ایمیج‌ها
VERBOSE=true             # لاگ‌های جزئی
```

## مستندات کامل

برای جزئیات بیشتر:
- [PIXELSTACK-CLI-GUIDE.md](./PIXELSTACK-CLI-GUIDE.md) - راهنمای جامع
- [README.md](./README.md) - معماری Kubernetes

## پشتیبانی

```bash
# راهنما
./pixelstack-k8s.sh help

# نسخه
./pixelstack-k8s.sh version
```
