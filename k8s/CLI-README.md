# PixelStack Kubernetes CLI v3.0.0

یک CLI یکپارچه و ماژولار برای مدیریت کامل کلاستر Kubernetes

## 🚀 نصب سریع

```bash
cd k8s
chmod +x pixelstack.sh
./pixelstack.sh check        # بررسی پیش‌نیازها
./pixelstack.sh deploy       # Deploy کامل
```

## 📋 دستورات

### مدیریت کلاستر

```bash
./pixelstack.sh start        # شروع کلاستر Minikube
./pixelstack.sh stop         # توقف کلاستر
./pixelstack.sh delete       # حذف کامل کلاستر
./pixelstack.sh status       # نمایش وضعیت کلاستر
```

### دیپلوی و نصب

```bash
./pixelstack.sh deploy          # Deploy کامل تمام سرویس‌ها
./pixelstack.sh load-images     # Load کردن Docker images
./pixelstack.sh secrets         # ایجاد Secrets و ConfigMaps
```

### مدیریت و نگهداری

```bash
./pixelstack.sh health          # بررسی سلامت کلاستر
./pixelstack.sh cleanup         # حذف منابع (namespace باقی می‌ماند)
./pixelstack.sh cleanup-all     # حذف کامل شامل namespace
./pixelstack.sh backup          # Backup وضعیت کلاستر
```

### دیباگ و لاگ

```bash
./pixelstack.sh logs custom-api         # نمایش logs
./pixelstack.sh describe custom-api     # جزئیات pod
./pixelstack.sh exec custom-api         # اتصال shell به pod
./pixelstack.sh forward grafana         # Port forwarding
```

### ابزارها

```bash
./pixelstack.sh install-tools    # نصب kubectl و minikube
./pixelstack.sh check            # بررسی پیش‌نیازها
./pixelstack.sh help             # راهنما
```

## 🎯 مثال‌های کاربردی

### Deploy کامل از صفر

```bash
# 1. بررسی پیش‌نیازها
./pixelstack.sh check

# 2. شروع کلاستر
./pixelstack.sh start

# 3. Deploy همه چیز
./pixelstack.sh deploy

# 4. بررسی سلامت
./pixelstack.sh health
```

### دیباگ یک سرویس

```bash
# مشاهده logs
./pixelstack.sh logs saleor-api

# جزئیات pod
./pixelstack.sh describe saleor-api

# اتصال shell
./pixelstack.sh exec saleor-api
```

### دسترسی به سرویس‌ها

```bash
# Grafana
./pixelstack.sh forward grafana
# سپس بروید به: http://localhost:3001

# Custom API
./pixelstack.sh forward custom-api
# سپس بروید به: http://localhost:3000

# Saleor
./pixelstack.sh forward saleor
# سپس بروید به: http://localhost:8000
```

### Backup و پاکسازی

```bash
# Backup قبل از پاکسازی
./pixelstack.sh backup

# پاکسازی منابع
./pixelstack.sh cleanup

# یا پاکسازی کامل
./pixelstack.sh cleanup-all
```

## 📦 ساختار ماژولار

CLI به صورت ماژولار طراحی شده:

- **Cluster Management**: مدیریت Minikube
- **Image Management**: Load کردن images
- **Secrets Management**: مدیریت secrets و configmaps
- **Deployment**: Deploy اتوماتیک
- **Health Check**: بررسی سلامت
- **Cleanup**: پاکسازی منابع
- **Debug & Logs**: دیباگ و مشاهده logs
- **Port Forwarding**: دسترسی به سرویس‌ها
- **Backup**: پشتیبان‌گیری

## 🔧 متغیرهای محیطی

```bash
NAMESPACE=pixelstack      # Kubernetes namespace (default: pixelstack)
```

## 📝 نکات مهم

1. **همیشه قبل از deploy**: `./pixelstack.sh check` را اجرا کنید
2. **RSA Key**: فایل `private_key.pem` باید در root project باشد
3. **Environment**: فایل `.env` در root project الزامی است
4. **Resources**: حداقل 8GB RAM و 4 CPU برای Minikube
5. **Backup**: قبل از cleanup حتماً backup بگیرید

## 🗂️ فایل‌های قدیمی

فایل‌های CLI قدیمی در پوشه `archive/scripts/` نگهداری می‌شوند:

- `pixelstack-k8s.sh` (26KB) - CLI قبلی
- `deploy-all.sh` (13KB)
- `local-setup.sh` (7.2KB)
- `health-check.sh` (4.6KB)
- و سایر اسکریپت‌های قدیمی

## 🆘 عیب‌یابی

### Cluster شروع نمی‌شه
```bash
minikube delete
./pixelstack.sh start
```

### Images load نمی‌شن
```bash
# Build دوباره
docker-compose build
./pixelstack.sh load-images
```

### Pods crash می‌کنن
```bash
# بررسی logs
./pixelstack.sh logs <app-name>

# بررسی events
./pixelstack.sh describe <app-name>
```

### Memory کم
```bash
# توقف و شروع با RAM بیشتر
minikube delete
minikube start --memory=16384 --cpus=8
```

## 📊 مانیتورینگ

بعد از deploy، سرویس‌های زیر در دسترس هستند:

- **Grafana**: `./pixelstack.sh forward grafana` → http://localhost:3001
- **Prometheus**: `./pixelstack.sh forward prometheus` → http://localhost:9090
- **Health Check**: `./pixelstack.sh health`

## 🔄 آپدیت

```bash
cd k8s
git pull
chmod +x pixelstack.sh
./pixelstack.sh help
```

## 📞 پشتیبانی

در صورت بروز مشکل:

1. `./pixelstack.sh health` را اجرا کنید
2. Logs را با `./pixelstack.sh logs <app>` بررسی کنید
3. Issue باز کنید

---

**Version**: 3.0.0  
**License**: MIT  
**Team**: PixelStack Enterprise
