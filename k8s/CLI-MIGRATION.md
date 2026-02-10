# یکپارچه‌سازی CLI - خلاصه تغییرات

## ✅ کارهای انجام شده

### 1. ایجاد CLI یکپارچه: `pixelstack.sh`

یک CLI واحد و ماژولار که **تمام** قابلیت‌های CLI های قدیمی رو داره:

**ماژول‌های اصلی:**
- ✅ Cluster Management (start, stop, delete, status)
- ✅ Deployment (deploy, load-images, secrets)
- ✅ Health Check (health monitoring)
- ✅ Cleanup (cleanup, cleanup-all)
- ✅ Debug & Logs (logs, describe, exec)
- ✅ Port Forwarding (forward)
- ✅ Backup (backup)
- ✅ Tool Installation (install-tools)

**قابلیت‌های کلیدی:**
- Logging یکپارچه با رنگ‌بندی
- Error handling حرفه‌ای
- Help system کامل (فارسی)
- Namespace support
- Dry-run mode ready

### 2. آرشیو فایل‌های قدیمی

**13 فایل قدیمی** به `k8s/archive/scripts/` منتقل شدند:

```
archive/scripts/
├── pixelstack-k8s.sh (26K)      # CLI قبلی
├── deploy-all.sh (13K)          # Deploy script
├── local-setup.sh (7.2K)        # Local setup
├── health-check.sh (4.6K)       # Health check
├── deploy.sh (5.4K)             # Old deploy
├── demo.sh (3.8K)               # Demo script
├── check-requirements.sh (3.3K) # Prerequisites
├── cleanup-all.sh (2.9K)        # Cleanup all
├── cleanup.sh (3.0K)            # Cleanup
├── generate-secrets.sh (2.9K)   # Secret generation
├── load-images.sh (1.6K)        # Image loading
├── quick-deploy.sh (2.1K)       # Quick deploy
└── quick-install.sh (1.2K)      # Quick install
```

**جمع حجم**: ~87.9 KB → یکپارچه شد به 25KB!

### 3. فایل‌های فعال

```
k8s/
├── pixelstack.sh (25K)    # ⭐ CLI یکپارچه جدید
├── fix-probes.sh (1.6K)   # Utility script
└── CLI-README.md          # 📚 مستندات کامل
```

## 📊 مقایسه قبل و بعد

### قبل:
```
✗ 13 فایل مختلف
✗ تکرار کد زیاد
✗ سبک متفاوت
✗ دستورات پراکنده
✗ مستندات ناقص
```

### بعد:
```
✓ 1 CLI یکپارچه
✓ کد DRY و تمیز
✓ سبک یکسان
✓ دستورات ساده
✓ مستندات کامل
```

## 🎯 مثال استفاده

### قبل (13 اسکریپت مختلف):
```bash
./check-requirements.sh
./local-setup.sh
./load-images.sh
./generate-secrets.sh
./deploy-all.sh
./health-check.sh
```

### بعد (1 CLI):
```bash
./pixelstack.sh check
./pixelstack.sh start
./pixelstack.sh deploy
./pixelstack.sh health
```

## 📚 دستورات اصلی

```bash
# مدیریت کلاستر
./pixelstack.sh start
./pixelstack.sh stop
./pixelstack.sh status

# Deploy
./pixelstack.sh deploy

# مدیریت
./pixelstack.sh health
./pixelstack.sh cleanup

# Debug
./pixelstack.sh logs <app>
./pixelstack.sh exec <app>

# راهنما
./pixelstack.sh help
```

## 🔄 Migration Guide

اگر از CLI های قدیمی استفاده می‌کردید:

| قدیم                      | جدید                          |
|---------------------------|-------------------------------|
| `deploy-all.sh`           | `./pixelstack.sh deploy`      |
| `cleanup-all.sh`          | `./pixelstack.sh cleanup-all` |
| `health-check.sh`         | `./pixelstack.sh health`      |
| `load-images.sh`          | `./pixelstack.sh load-images` |
| `generate-secrets.sh`     | `./pixelstack.sh secrets`     |
| `check-requirements.sh`   | `./pixelstack.sh check`       |
| `local-setup.sh`          | `./pixelstack.sh start`       |

## 📝 فایل‌های مهم

1. **`pixelstack.sh`**: CLI اصلی - همه دستورات از اینجا
2. **`CLI-README.md`**: مستندات کامل فارسی
3. **`fix-probes.sh`**: Utility برای بهینه‌سازی probes (جدا نگه داشته شد)

## ✨ بهبودها

1. **کد تمیزتر**: از 87KB به 25KB
2. **ماژولار**: هر قابلیت در function جدا
3. **Error Handling**: بهتر و واضح‌تر
4. **Logging**: یکپارچه با رنگ‌بندی
5. **Help**: راهنمای کامل فارسی
6. **Examples**: مثال‌های کاربردی
7. **Maintainability**: نگهداری راحت‌تر

## 🚀 Quick Start

```bash
cd k8s
./pixelstack.sh help
./pixelstack.sh check
./pixelstack.sh deploy
```

## 📦 برای توسعه‌دهندگان

ساختار ماژولار اجازه می‌ده راحت قابلیت اضافه کنید:

```bash
# اضافه کردن module جدید
my_new_feature() {
    log_step "Doing something..."
    # Implementation
    log_success "Done!"
}

# اضافه کردن به main()
case "${command}" in
    my-feature) my_new_feature ;;
    # ...
esac
```

## 🔍 یافتن فایل‌های قدیمی

اگر نیاز به مراجعه به CLI های قدیمی دارید:

```bash
cd k8s/archive/scripts/
ls -lh
```

---

**تاریخ یکپارچه‌سازی**: 2026-02-11  
**Version جدید**: 3.0.0  
**وضعیت**: ✅ کامل و آماده استفاده
