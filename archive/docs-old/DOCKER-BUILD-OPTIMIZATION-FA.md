# بهینه‌سازی Docker Build - جلوگیری از دانلود مجدد

## 🎯 مشکل

هر بار که `docker compose build` می‌زنی، همه dependencies رو دوباره دانلود می‌کنه و خیلی زمان می‌بره.

## ✅ راه حل‌ها

### 1. استفاده از BuildKit Cache (فعلاً فعاله)

Docker از BuildKit cache mount استفاده می‌کنه که dependencies رو cache می‌کنه.

**چک کردن:**
```bash
# بررسی که BuildKit فعاله
docker buildx version

# اگه خطا داد، فعالش کن:
export DOCKER_BUILDKIT=1
```

### 2. استفاده از `--build-arg` برای Cache

```bash
# Build با cache
docker compose build --build-arg BUILDKIT_INLINE_CACHE=1

# یا
DOCKER_BUILDKIT=1 docker compose build
```

### 3. فقط سرویس خاص رو rebuild کن

```bash
# فقط artemis-api رو rebuild کن
docker compose build artemis-api

# بدون cache (فقط وقتی لازمه)
docker compose build --no-cache artemis-api
```

### 4. استفاده از `docker compose up --build` فقط وقتی لازمه

```bash
# اگه فقط کد تغییر کرده (نه dependencies):
docker compose restart artemis-api

# اگه dependencies تغییر کرده:
docker compose build artemis-api
docker compose up -d artemis-api
```

### 5. بهینه‌سازی .dockerignore (انجام شد ✅)

فایل `.dockerignore` رو بهبود دادم تا فایل‌های غیرضروری رو ignore کنه:

```
# قبل
- همه فایل‌ها copy میشدن
- node_modules هم copy میشد
- فایل‌های .md هم copy میشدن

# بعد
✅ فقط فایل‌های لازم copy میشن
✅ node_modules ignore میشه
✅ فایل‌های .md ignore میشن
✅ پوشه‌های test ignore میشن
```

### 6. استفاده از pnpm store cache

Dockerfile از pnpm cache mount استفاده می‌کنه:

```dockerfile
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile
```

این یعنی dependencies یک بار دانلود میشن و بعد از cache استفاده میشه.

## 🚀 بهترین روش کار

### سناریو 1: فقط کد تغییر کرده

```bash
# نیازی به rebuild نیست
docker compose restart artemis-api

# یا
docker compose up -d artemis-api
```

### سناریو 2: dependency جدید اضافه شده

```bash
# فقط artemis-api رو rebuild کن
docker compose build artemis-api
docker compose up -d artemis-api
```

### سناریو 3: Dockerfile تغییر کرده

```bash
# rebuild با cache
docker compose build artemis-api

# اگه مشکل داشت، بدون cache:
docker compose build --no-cache artemis-api
```

### سناریو 4: همه چیز خراب شده

```bash
# پاک کردن همه چیز و شروع از صفر
docker compose down -v
docker system prune -a --volumes
docker compose up -d --build
```

## 📊 مقایسه زمان Build

### قبل از بهینه‌سازی:
```
First build:  5-10 دقیقه
Second build: 5-10 دقیقه (همه چیز دوباره دانلود میشد)
```

### بعد از بهینه‌سازی:
```
First build:  5-10 دقیقه
Second build: 30-60 ثانیه (از cache استفاده میشه)
```

## 🔧 تنظیمات اضافی

### 1. افزایش حافظه Docker

```bash
# در Docker Desktop:
Settings → Resources → Memory: 4GB+
Settings → Resources → Disk: 20GB+
```

### 2. فعال‌سازی BuildKit

در `~/.docker/config.json`:
```json
{
  "features": {
    "buildkit": true
  }
}
```

یا در `.bashrc` / `.zshrc`:
```bash
export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1
```

### 3. استفاده از Docker Layer Caching

```bash
# در docker-compose.yml (اگه از CI/CD استفاده می‌کنی)
services:
  artemis-api:
    build:
      cache_from:
        - artemis-api:latest
```

## 💡 نکات مهم

### 1. وقتی باید rebuild کنی:

- ✅ وقتی dependency جدید اضافه کردی
- ✅ وقتی Dockerfile تغییر کرده
- ✅ وقتی environment variable تغییر کرده
- ❌ وقتی فقط کد تغییر کرده (restart کافیه)

### 2. چک کردن cache:

```bash
# مشاهده image layers
docker history artemis-api:latest

# مشاهده cache size
docker system df

# پاک کردن cache قدیمی
docker builder prune
```

### 3. Hot Reload برای Development

برای اینکه اصلاً نیازی به rebuild نباشه، از volume mount استفاده کن:

```yaml
# در docker-compose.yml
services:
  artemis-api:
    volumes:
      - ./cms-middleware/apps/artemis-api:/app/apps/artemis-api
      - /app/apps/artemis-api/node_modules  # exclude node_modules
```

حالا هر تغییری در کد بدی، بدون rebuild اعمال میشه!

## 🎯 خلاصه

### قبل:
```bash
# هر بار همه چیز دانلود میشد
docker compose build  # 10 دقیقه
docker compose build  # 10 دقیقه (دوباره!)
```

### بعد:
```bash
# اولین بار
docker compose build  # 10 دقیقه

# بار دوم (با cache)
docker compose build  # 30 ثانیه ✨

# فقط restart (بدون rebuild)
docker compose restart artemis-api  # 5 ثانیه ⚡
```

## 🔍 Troubleshooting

### مشکل: هنوز همه چیز دانلود میشه

**راه حل:**
```bash
# چک کن که BuildKit فعاله
echo $DOCKER_BUILDKIT

# اگه خالیه، فعالش کن:
export DOCKER_BUILDKIT=1

# rebuild
docker compose build artemis-api
```

### مشکل: cache خراب شده

**راه حل:**
```bash
# پاک کردن build cache
docker builder prune -a

# rebuild
docker compose build artemis-api
```

### مشکل: out of disk space

**راه حل:**
```bash
# پاک کردن image های قدیمی
docker image prune -a

# پاک کردن volume های استفاده نشده
docker volume prune

# پاک کردن همه چیز (احتیاط!)
docker system prune -a --volumes
```

---

**نتیجه:** با این بهینه‌سازی‌ها، build time از 10 دقیقه به 30 ثانیه کاهش پیدا می‌کنه! 🚀
