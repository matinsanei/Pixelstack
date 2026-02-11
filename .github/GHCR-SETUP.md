# 🐳 GitHub Container Registry Setup Guide

این راهنما شما را گام به گام برای استفاده از GitHub Packages (ghcr.io) در پروژه IgniteStack راهنمایی می‌کند.

## 📋 پیش‌نیازها

- ✅ پروژه در GitHub موجود است
- ✅ دسترسی به repository (maintainer یا admin)
- ✅ Docker نصب شده
- ✅ kubectl برای Kubernetes

---

## 🔐 مرحله 1: ساخت Personal Access Token

### 1.1 ایجاد Token

1. به این لینک برو:  
   👉 https://github.com/settings/tokens/new

2. مشخصات token:
   - **Note**: `IgniteStack GHCR Access`
   - **Expiration**: `No expiration` (یا دلخواه)
   - **Scopes** (اختیارات مورد نیاز):
     - ✅ `write:packages` - برای push کردن images
     - ✅ `read:packages` - برای pull کردن images
     - ✅ `delete:packages` - برای حذف (اختیاری)
     - ✅ `repo` - اگر repository private است

3. روی **Generate token** کلیک کن

4. Token را کپی کن (فقط یک بار نمایش داده می‌شود!)

### 1.2 ذخیره Token

```bash
# در terminal خودت
export CR_PAT=YOUR_TOKEN_HERE

# برای ذخیره دائمی (در ~/.bashrc یا ~/.zshrc)
echo 'export CR_PAT=ghp_xxxxxxxxxxxxxxxxxxxx' >> ~/.bashrc
source ~/.bashrc
```

---

## 🔑 مرحله 2: احراز هویت Docker

### روش 1: با Token (پیشنهادی)

```bash
echo $CR_PAT | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

### روش 2: با GitHub CLI

```bash
# نصب gh CLI
# Ubuntu/Debian:
sudo apt install gh

# macOS:
brew install gh

# Login
gh auth login
gh auth token | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

تست موفقیت:
```bash
docker login ghcr.io
# باید "Login Succeeded" نمایش دهد
```

---

## 🏗️ مرحله 3: Build و Push Images

### 3.1 Build و Push با GitHub Actions (خودکار - پیشنهادی)

Workflow فعال است و با هر push به `main` یا `Reddy-Production` اجرا می‌شود:

```bash
# فقط کافی است push کنی
git add .
git commit -m "🚀 Enable GitHub Packages"
git push origin Reddy-Production
```

مشاهده Workflow:
👉 https://github.com/YOUR_USERNAME/YOUR_REPO/actions

### 3.2 Build Manual (Local)

اگر می‌خواهی خودت build کنی:

```bash
# مثال: Build admin-frontend
cd platform/apps/admin-vip

docker build -t ghcr.io/YOUR_USERNAME/pixelstack-admin-frontend:latest .
docker push ghcr.io/YOUR_USERNAME/pixelstack-admin-frontend:latest
```

### 3.3 Build همه Services

```bash
# استفاده از اسکریپت موجود
./scripts/build-all-services.sh --registry ghcr.io/YOUR_USERNAME
```

---

## 📦 مرحله 4: مشاهده Packages

بعد از build و push موفق:

1. به repository خودت برو
2. تب **Packages** را کلیک کن
3. یا مستقیماً:  
   👉 https://github.com/YOUR_USERNAME?tab=packages

باید package‌های زیر را ببینی:
- `pixelstack-admin-frontend`
- `pixelstack-web-frontend`
- `pixelstack-custom-api`
- `pixelstack-serverfrontend`
- `pixelstack-strapi-enterprise`
- `pixelstack-artemis-api`
- `pixelstack-artemis-frontend`

---

## ☸️ مرحله 5: به‌روزرسانی Kubernetes

### 5.1 ایجاد ImagePullSecret

```bash
kubectl create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=YOUR_GITHUB_USERNAME \
  --docker-password=$CR_PAT \
  --namespace=pixelstack

# تست
kubectl get secret ghcr-secret -n pixelstack
```

### 5.2 به‌روزرسانی Deployments (خودکار)

```bash
# اجرای اسکریپت
./scripts/update-k8s-ghcr.sh

# یا با owner مشخص
./scripts/update-k8s-ghcr.sh YOUR_GITHUB_USERNAME
```

### 5.3 به‌روزرسانی دستی

در هر deployment file (مثلاً `k8s/deployments/admin-frontend-deployment.yaml`):

```yaml
spec:
  template:
    spec:
      # اضافه کردن imagePullSecrets
      imagePullSecrets:
        - name: ghcr-secret
      
      containers:
        - name: admin-frontend
          # تغییر image
          image: ghcr.io/YOUR_USERNAME/pixelstack-admin-frontend:latest
          imagePullPolicy: Always
```

### 5.4 Apply Changes

```bash
# Apply همه deployments
kubectl apply -f k8s/deployments/

# یا تک تک
kubectl apply -f k8s/deployments/admin-frontend-deployment.yaml

# Rollout Restart
kubectl rollout restart deployment -n pixelstack
```

---

## 🔄 مرحله 6: Pull Images (Local Development)

### 6.1 با اسکریپت Helper

```bash
# Pull همه services
./scripts/ghcr-pull.sh all

# Pull یک service خاص
./scripts/ghcr-pull.sh admin-frontend

# با tag مشخص
TAG=v1.0.0 ./scripts/ghcr-pull.sh all
```

### 6.2 دستی

```bash
docker pull ghcr.io/YOUR_USERNAME/pixelstack-admin-frontend:latest

# Re-tag برای استفاده راحت‌تر
docker tag ghcr.io/YOUR_USERNAME/pixelstack-admin-frontend:latest \
  pixelstack/admin-frontend:latest
```

---

## 🔒 مرحله 7: تنظیمات Visibility

### 7.1 Public کردن Package (برای دسترسی آزاد)

1. به package برو
2. **Package settings** → **Change visibility**
3. انتخاب **Public**
4. Confirm

⚠️ **توجه**: اگر public کنی، دیگر نیازی به authentication برای pull ندارید!

### 7.2 Private نگه داشتن

اگر private بماند:
- هر کسی که می‌خواهد pull کند باید authenticate شود
- Repository collaborators خودکار دسترسی دارند
- برای دیگران باید دسترسی بدهید

---

## 📊 مرحله 8: مانیتورینگ و مدیریت

### 8.1 مشاهده Usage

```bash
# لیست local images
docker images | grep ghcr.io

# Storage usage
du -sh ~/.docker
```

### 8.2 پاک‌سازی

```bash
# حذف images قدیمی
docker image prune -a

# حذف بر اساس tag
docker rmi ghcr.io/YOUR_USERNAME/pixelstack-admin-frontend:old-tag
```

### 8.3 مدیریت در GitHub

در Package Settings:
- مشاهده تاریخچه versions
- حذف tags/versions خاص
- مدیریت دسترسی‌ها
- مشاهده آمار downloads

---

## 🚀 Workflow کامل (خلاصه)

```bash
# 1. Setup یک‌بار
export CR_PAT=your_token
echo $CR_PAT | docker login ghcr.io -u YOUR_USERNAME --password-stdin

# 2. Development
git add .
git commit -m "✨ New feature"
git push origin Reddy-Production

# 3. GitHub Actions خودکار build می‌کند
# منتظر بمان تا workflow کامل شود

# 4. Pull و Deploy
./scripts/ghcr-pull.sh all
kubectl rollout restart deployment -n pixelstack

# 5. Verify
kubectl get pods -n pixelstack
```

---

## 💡 Tips & Best Practices

### 🏷️ Tagging Strategy

```bash
# همیشه از semantic versioning استفاده کن
v1.0.0, v1.0.1, v1.1.0

# همراه با:
- latest (آخرین stable)
- main (آخرین از branch main)
- develop (آخرین از branch develop)
- pr-123 (برای PRها)
```

### 🔄 CI/CD Integration

Workflow خودکار شامل:
- ✅ Build فقط services تغییر یافته
- ✅ Multi-arch support (amd64, arm64)
- ✅ Layer caching برای سرعت بیشتر
- ✅ Automatic tagging based on branch/PR
- ✅ Security scanning (optional)

### 🛡️ Security

```bash
# فقط maintainers باید write access داشته باشند
# برای CI/CD از GITHUB_TOKEN استفاده می‌شود (خودکار)
# Tokens را NEVER در کد commit نکن
# از secrets manager استفاده کن
```

---

## 🐛 Troubleshooting

### مشکل: Authentication failed

```bash
# تست token
echo $CR_PAT

# اگر خالی بود
export CR_PAT=your_token_here

# Login دوباره
docker logout ghcr.io
echo $CR_PAT | docker login ghcr.io -u YOUR_USERNAME --password-stdin
```

### مشکل: Image not found

```bash
# بررسی package در GitHub
# مطمئن شو username درست است
# چک کن که package public است یا دسترسی داری
```

### مشکل: Kubernetes ImagePullBackOff

```bash
# بررسی secret
kubectl get secret ghcr-secret -n pixelstack

# دوباره ساختن secret
kubectl delete secret ghcr-secret -n pixelstack
kubectl create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username=YOUR_USERNAME \
  --docker-password=$CR_PAT \
  --namespace=pixelstack

# چک کردن deployment
kubectl describe pod POD_NAME -n pixelstack
```

### مشکل: Rate Limiting

GitHub Packages rate limits:
- **Authenticated**: بدون محدودیت برای private
- **Unauthenticated**: محدود (برای public packages)

راه‌حل: همیشه authenticated باش

---

## 📚 منابع بیشتر

- [GitHub Packages Documentation](https://docs.github.com/en/packages)
- [Container Registry Guide](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [Kubernetes ImagePullSecrets](https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/)

---

## ✅ Checklist

- [ ] Personal Access Token ساخته شد
- [ ] Docker login موفق بود
- [ ] GitHub Actions workflow اجرا شد
- [ ] Packages در GitHub قابل مشاهده است
- [ ] ImagePullSecret در Kubernetes ساخته شد
- [ ] Deployments به‌روز شدند
- [ ] Pods با موفقیت بالا آمدند
- [ ] Pull script تست شد

---

<div align="center">

**🎉 تبریک! پروژه شما آماده GitHub Packages است!**

[![GitHub](https://img.shields.io/badge/GitHub-Packages-blue?logo=github)](https://github.com/features/packages)

</div>
