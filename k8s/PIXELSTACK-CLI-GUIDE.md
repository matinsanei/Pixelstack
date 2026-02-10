# PixelStack Kubernetes CLI - راهنمای جامع

<div dir="rtl">

## 🎯 معرفی

**PixelStack Kubernetes CLI** یک سیستم پیشرفته و سازمانی برای استقرار پلتفرم PixelStack در Kubernetes است که با قابلیت‌های زیر طراحی شده:

✅ **ولیدیت خودکار تصاویر** - بررسی وجود ایمیج‌ها قبل از دیپلوی  
✅ **ساخت هوشمند ایمیج‌ها** - Build خودکار از docker-compose.yml  
✅ **مدیریت محیط‌های مختلف** - پشتیبانی از dev, staging, production  
✅ **امنیت پیشرفته** - مدیریت خودکار Secrets و تولید پسوردهای قوی  
✅ **Rollback هوشمند** - بازگشت سریع به نسخه قبل  
✅ **Health Monitoring** - بررسی مداوم سلامت سرویس‌ها  
✅ **ساخت موازی** - Build همزمان چندین ایمیج برای سرعت بالا  

## 📦 ساختار فایل‌ها

```
k8s/
├── pixelstack-k8s.sh          # CLI اصلی (نقطه ورود)
├── lib/
│   ├── image-manager.sh       # مدیریت تصاویر Docker
│   └── config-manager.sh      # مدیریت تنظیمات و محیط‌ها
├── config/
│   └── environments/          # فایل‌های .env برای هر محیط
│       ├── development.env
│       ├── staging.env
│       └── production.env
├── logs/
│   └── builds/                # لاگ‌های ساخت ایمیج‌ها
├── backups/                   # Backupهای خودکار
└── [yaml files...]            # فایل‌های Kubernetes
```

## 🚀 نصب سریع

### مرحله 1: دانلود و نصب

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/k8s

# اجازه اجرا به فایل‌ها
chmod +x pixelstack-k8s.sh
chmod +x lib/image-manager.sh
chmod +x lib/config-manager.sh

# (اختیاری) اضافه کردن به PATH
sudo ln -s "$(pwd)/pixelstack-k8s.sh" /usr/local/bin/pixelstack
```

### مرحله 2: بررسی پیش‌نیازها

```bash
# بررسی نصب ابزارهای لازم
./pixelstack-k8s.sh check

# خروجی مورد انتظار:
# ✓ kubectl نصب شده است
# ✓ docker نصب شده است
# ✓ docker-compose نصب شده است
# ✓ اتصال به Kubernetes cluster برقرار است
```

## 💡 استفاده سریع

### دیپلوی کامل با یک دستور

```bash
# دیپلوی کامل با ساخت خودکار ایمیج‌ها
./pixelstack-k8s.sh deploy

# این دستور به ترتیب:
# 1. بررسی پیش‌نیازها
# 2. ولیدیت و ساخت تصاویر (از docker-compose.yml)
# 3. انتقال تصاویر به Kubernetes
# 4. ساخت Secrets و ConfigMaps
# 5. دیپلوی تمام سرویس‌ها
# 6. نمایش خلاصه وضعیت
```

### اجرای تست بدون تغییر (Dry Run)

```bash
DRY_RUN=true ./pixelstack-k8s.sh deploy
```

## 📋 دستورات اصلی

### 1. مدیریت تصاویر

#### بررسی و ولیدیت ایمیج‌ها

```bash
# فقط چک کردن (بدون ساخت)
AUTO_BUILD_IMAGES=false ./pixelstack-k8s.sh validate

# چک و ساخت خودکار در صورت نبود
./pixelstack-k8s.sh validate
```

#### ساخت دستی ایمیج‌ها

```bash
# ساخت همه ایمیج‌ها
./lib/image-manager.sh build

# ساخت اجباری (force rebuild)
./lib/image-manager.sh force-build

# ساخت ایمیج‌های خاص
./lib/image-manager.sh build custom-api strapi-enterprise web-frontend
```

#### انتقال به Registry

```bash
# Push به registry خصوصی
REGISTRY="registry.example.com" ./lib/image-manager.sh push

# Load در کلاستر محلی (minikube/kind)
CLUSTER_TYPE=kind ./lib/image-manager.sh load
```

### 2. مدیریت تنظیمات و Secrets

#### ساخت فایل Environment

```bash
# ساخت .env برای development
./lib/config-manager.sh create development

# ساخت .env برای production
./lib/config-manager.sh create production

# فایل‌ها در این مسیر ساخته می‌شوند:
# k8s/config/environments/[environment].env
```

#### اعتبارسنجی تنظیمات

```bash
# بررسی صحت تنظیمات
./lib/config-manager.sh validate production

# خروجی:
# ✓ همه متغیرهای ضروری موجود هستند
# ✓ پسوردها به اندازه کافی قوی هستند
# ✓ تنظیمات معتبر است
```

#### ساخت Kubernetes Secrets

```bash
# ساخت خودکار Secrets از .env
./lib/config-manager.sh secrets production pixelstack

# این دستور:
# - Secret ها را از فایل .env می‌خواند
# - Kubernetes Secret می‌سازد
# - ConfigMap برای متغیرهای عمومی می‌سازد
```

### 3. دیپلوی و مدیریت

#### دیپلوی کامل

```bash
# دیپلوی در محیط development
ENVIRONMENT=development ./pixelstack-k8s.sh deploy

# دیپلوی در محیط production
ENVIRONMENT=production ./pixelstack-k8s.sh deploy

# دیپلوی با namespace سفارشی
NAMESPACE=my-app ./pixelstack-k8s.sh deploy
```

#### بروزرسانی (Upgrade)

```bash
# بروزرسانی بدون rebuild ایمیج‌ها
AUTO_BUILD_IMAGES=false ./pixelstack-k8s.sh upgrade

# بروزرسانی با rebuild
./pixelstack-k8s.sh upgrade
```

#### Rollback

```bash
# Rollback همه Deployments
./pixelstack-k8s.sh rollback

# Rollback یک سرویس خاص
./pixelstack-k8s.sh rollback deployment web-frontend
```

### 4. مانیتورینگ و عیب‌یابی

#### بررسی سلامت

```bash
# Health check کامل
./pixelstack-k8s.sh health

# نمایش وضعیت و خلاصه
./pixelstack-k8s.sh status
```

#### مشاهده لاگ‌ها

```bash
# لیست Podها
kubectl get pods -n pixelstack

# مشاهده لاگ یک Pod
./pixelstack-k8s.sh logs web-frontend-6d4f5b8c9d-abcde

# مشاهده لاگ Live (follow)
./pixelstack-k8s.sh logs web-frontend-6d4f5b8c9d-abcde true
```

#### اجرای Shell در Pod

```bash
./pixelstack-k8s.sh shell web-frontend-6d4f5b8c9d-abcde
```

### 5. پاکسازی

```bash
# حذف کامل (با تأیید)
./pixelstack-k8s.sh cleanup
```

## ⚙️ تنظیمات پیشرفته

### متغیرهای محیطی

| متغیر | پیش‌فرض | توضیحات |
|-------|---------|---------|
| `NAMESPACE` | `pixelstack` | Namespace هدف در Kubernetes |
| `ENVIRONMENT` | `production` | محیط اجرا (dev/staging/production) |
| `DRY_RUN` | `false` | اجرای آزمایشی بدون تغییر واقعی |
| `AUTO_BUILD_IMAGES` | `true` | ساخت خودکار ایمیج‌ها در صورت نبود |
| `REGISTRY` | - | آدرس Docker Registry (اختیاری) |
| `CLUSTER_TYPE` | `auto` | نوع کلاستر (auto/kind/minikube/k3d) |
| `VERBOSE` | `false` | نمایش لاگ‌های جزئی |
| `SKIP_VALIDATION` | `false` | skip کردن ولیدیت ایمیج‌ها |
| `MAX_PARALLEL_BUILDS` | `3` | تعداد buildهای همزمان |
| `BUILD_TIMEOUT` | `900` | Timeout ساخت (ثانیه) |

### مثال‌های کاربردی

#### دیپلوی سریع در محیط توسعه

```bash
ENVIRONMENT=development \
CLUSTER_TYPE=kind \
AUTO_BUILD_IMAGES=true \
VERBOSE=true \
./pixelstack-k8s.sh deploy
```

#### دیپلوی Production با Registry

```bash
ENVIRONMENT=production \
REGISTRY="registry.pixelstack.com" \
NAMESPACE=pixelstack-prod \
./pixelstack-k8s.sh deploy
```

#### Test دیپلوی بدون تغییر

```bash
DRY_RUN=true \
VERBOSE=true \
./pixelstack-k8s.sh deploy
```

## 🏗️ معماری سیستم ساخت ایمیج

### فلوچارت ساخت

```
┌─────────────────────────────────────────┐
│    شروع: Validate & Build Images        │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│   استخراج سرویس‌ها از docker-compose     │
└────────────────┬────────────────────────┘
                 │
                 ▼
        ┌────────┴────────┐
        │  برای هر سرویس  │
        └────────┬────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│       دریافت اطلاعات ایمیج و build       │
│  (image name, context, dockerfile)      │
└────────────────┬────────────────────────┘
                 │
                 ▼
         ┌───────┴────────┐
         │  ایمیج موجود؟  │
         └───────┬────────┘
          Yes ◄──┤  ► No
           │     │
           │     ▼
           │  ┌─────────────────────┐
           │  │   نیاز به build؟    │
           │  └──────┬──────────────┘
           │    No   │  Yes
           │    │    │
           │    │    ▼
           │    │  ┌──────────────────────┐
           │    │  │  اضافه به صف build   │
           │    │  └──────┬───────────────┘
           │    │         │
           └────┴─────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│   Build موازی (MAX_PARALLEL_BUILDS)    │
│   - BuildKit enabled                    │
│   - Layer caching                       │
│   - Progress tracking                   │
└────────────────┬────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────┐
│        خلاصه نتایج + لاگ‌ها             │
│   ✓ موفق    ✗ ناموفق                   │
└─────────────────────────────────────────┘
```

### ویژگی‌های ساخت

1. **Parallel Building**: ساخت همزمان چندین ایمیج برای کاهش زمان
2. **BuildKit**: استفاده از Docker BuildKit برای کش بهتر
3. **Smart Caching**: استفاده مجدد از لایه‌های قبلی
4. **Timeout Management**: مدیریت timeout برای جلوگیری از build‌های گیر کرده
5. **Detailed Logging**: لاگ جامع برای هر build در فایل جداگانه
6. **Error Recovery**: ادامه build در صورت خطا در یکی از ایمیج‌ها

## 🔐 امنیت

### تولید خودکار Secrets

سیستم به صورت خودکار پسوردهای قوی تولید می‌کند:

```bash
# تولید رمز عبور 32 کاراکتری
openssl rand -base64 48 | tr -dc 'a-zA-Z0-9!@#$%^&*()_+' | head -c32

# تولید Secret Key (64 کاراکتر hex)
openssl rand -hex 32
```

### بررسی امنیت

```bash
# بررسی قدرت پسوردها
./lib/config-manager.sh validate production

# خروجی:
# ✓ همه پسوردها حداقل 16 کاراکتر هستند
# ✓ هیچ مقدار پیش‌فرضی استفاده نشده
# ✗ توصیه: پسورد PostgreSQL را طولانی‌تر کنید
```

### Best Practices

1. **هرگز .env را commit نکنید**
   ```bash
   # اضافه به .gitignore
   echo "k8s/config/environments/*.env" >> .gitignore
   ```

2. **از Kubernetes Secrets استفاده کنید**
   ```bash
   # بجای hardcode کردن در YAML
   ./lib/config-manager.sh secrets production
   ```

3. **Rotate کردن Secrets به صورت دوره‌ای**
   ```bash
   # ساخت مجدد با پسوردهای جدید
   ./lib/config-manager.sh create production
   ./lib/config-manager.sh secrets production
   ```

## 📊 مانیتورینگ و لاگ‌ها

### لاگ‌های Build

```bash
# مسیر لاگ‌ها
ls k8s/logs/builds/

# نمونه فایل لاگ:
# custom-api-20260210-143052.log
# strapi-enterprise-20260210-143055.log
# web-frontend-20260210-143058.log

# مشاهده آخرین لاگ
tail -f k8s/logs/builds/*.log
```

### State Management

سیستم وضعیت دیپلوی را ذخیره می‌کند:

```bash
# مشاهده state فعلی
cat k8s/.deployment-state.json

# نمونه خروجی:
{
  "state": "completed",
  "timestamp": "2026-02-10T14:35:22Z",
  "namespace": "pixelstack",
  "environment": "production",
  "details": ""
}
```

## 🚨 عیب‌یابی

### مشکلات رایج و راه‌حل

#### 1. ایمیج ساخته نمی‌شود

```bash
# فعال کردن لاگ‌های جزئی
DEBUG=true VERBOSE=true ./lib/image-manager.sh build

# بررسی لاگ build
tail -100 k8s/logs/builds/[service-name]-*.log
```

#### 2. خطا در اتصال به کلاستر

```bash
# بررسی context
kubectl config current-context

# تغییر context
kubectl config use-context [context-name]

# بررسی دسترسی
kubectl cluster-info
kubectl get nodes
```

#### 3. Secret ساخته نمی‌شود

```bash
# بررسی فایل .env
cat k8s/config/environments/production.env

# اعتبارسنجی
./lib/config-manager.sh validate production

# ساخت دستی
kubectl create secret generic pixelstack-secrets \
  --from-env-file=k8s/config/environments/production.env \
  -n pixelstack
```

#### 4. Pod در حالت CrashLoopBackOff

```bash
# مشاهده وضعیت
kubectl get pods -n pixelstack

# مشاهده logs
kubectl logs [pod-name] -n pixelstack --previous

# مشاهده events
kubectl describe pod [pod-name] -n pixelstack
```

## 📚 منابع و مستندات

### فایل‌های مرتبط

- [KUBERNETES-READY.md](../KUBERNETES-READY.md) - اطلاعات معماری
- [PROJECT-EXECUTION-PLAN.md](../PROJECT-EXECUTION-PLAN.md) - برنامه اجرا
- [README.md](../README.md) - مستندات اصلی پروژه

### لینک‌های مفید

- [Kubernetes Documentation](https://kubernetes.io/docs/)
- [Docker BuildKit](https://docs.docker.com/build/buildkit/)
- [Docker Compose Specification](https://docs.docker.com/compose/compose-file/)

## 🎓 آموزش گام‌به‌گام

### سناریو 1: اولین دیپلوی

```bash
# 1. بررسی پیش‌نیازها
./pixelstack-k8s.sh check

# 2. ساخت فایل تنظیمات
./lib/config-manager.sh create development

# 3. دیپلوی
ENVIRONMENT=development ./pixelstack-k8s.sh deploy

# 4. بررسی وضعیت
./pixelstack-k8s.sh status

# 5. دسترسی به سرویس‌ها
kubectl port-forward -n pixelstack svc/web-frontend 3000:3000
```

### سناریو 2: انتقال به Production

```bash
# 1. ساخت تنظیمات production
./lib/config-manager.sh create production

# 2. ویرایش .env (جایگزین کردن مقادیر واقعی)
nano k8s/config/environments/production.env

# 3. اعتبارسنجی
./lib/config-manager.sh validate production

# 4. ساخت ایمیج‌ها
AUTO_BUILD_IMAGES=true ./pixelstack-k8s.sh validate

# 5. Push به Registry
REGISTRY="registry.production.com" ./lib/image-manager.sh push

# 6. دیپلوی
ENVIRONMENT=production \
NAMESPACE=pixelstack-prod \
REGISTRY="registry.production.com" \
./pixelstack-k8s.sh deploy

# 7. مانیتور کردن
watch -n 2 kubectl get pods -n pixelstack-prod
```

### سناریو 3: بروزرسانی یک سرویس

```bash
# 1. تغییر کد

# 2. Rebuild فقط یک سرویس
./lib/image-manager.sh force-build web-frontend

# 3. بروزرسانی در Kubernetes
kubectl rollout restart deployment/web-frontend -n pixelstack

# 4. بررسی rollout
kubectl rollout status deployment/web-frontend -n pixelstack

# 5. در صورت مشکل: Rollback
./pixelstack-k8s.sh rollback deployment web-frontend
```

## 🌟 ویژگی‌های پیشرفته

### 1. Build Cache Management

```bash
# پاک کردن کش Docker
docker builder prune -a

# مشاهده فضای استفاده شده
docker system df
```

### 2. Multi-Architecture Builds

```bash
# فعال کردن buildx
docker buildx create --use

# Build برای چند معماری
docker buildx build --platform linux/amd64,linux/arm64 -t myimage:latest .
```

### 3. CI/CD Integration

```yaml
# نمونه GitHub Actions
name: Deploy to Kubernetes

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Deploy
        env:
          KUBECONFIG: ${{ secrets.KUBECONFIG }}
          ENVIRONMENT: production
        run: |
          ./k8s/pixelstack-k8s.sh deploy
```

## 💬 پشتیبانی

در صورت بروز مشکل:

1. لاگ‌های مربوطه را جمع‌آوری کنید
2. Issue ایجاد کنید در GitHub
3. اطلاعات محیط را ارائه دهید:
   - نسخه Kubernetes
   - نسخه Docker
   - سیستم‌عامل
   - خطای دقیق

---

**نسخه:** 2.0.0  
**تاریخ بروزرسانی:** 2026-02-10  
**سازنده:** PixelStack Team

</div>
