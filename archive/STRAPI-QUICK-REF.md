# 🚀 Strapi Quick Reference

## CLI Access

```bash
./ignite-cli.sh
# Select: 9 → Strapi CMS (Dev/Prod Mode)
```

## ⚡ Quick Commands (با کش - سریع!)

### Start Development با کش (روزانه) ⚡⚡⚡
```bash
# Via CLI (5-15 ثانیه!)
./ignite-cli.sh → 9 → 4

# Manual
docker compose -f docker-compose.strapi.dev.yml up -d
```
**Access:** http://localhost:1337/admin  
**Speed:** ⚡⚡⚡ سریع‌ترین!

---

### Start Production با کش (restart) ⚡
```bash
# Via CLI (10-30 ثانیه)
./ignite-cli.sh → 9 → 2

# Manual
sudo docker compose up -d strapi
```
**Access:** http://localhost/strapi/admin  
**Speed:** ⚡ سریع

---

## 🔧 Full Build Commands (فقط وقتی لازمه)

### Development Full Build
```bash
# Via CLI (1-3 دقیقه)
./ignite-cli.sh → 9 → 3

# Manual
docker compose -f docker-compose.strapi.dev.yml up -d --build
```
**When:** بعد از npm install، تغییر dependencies

---

### Production Full Build
```bash
# Via CLI (2-5 دقیقه)
./ignite-cli.sh → 9 → 1

# Manual  
sudo docker compose up -d --build strapi
```
**When:** تغییرات کد، اولین بار، deploy

---

## 🎯 Which One to Use?

| Situation | Command | Time |
|-----------|---------|------|
| 🌅 صبح (شروع کار) | Option 4 (Dev Cached) | 5-15s ⚡⚡⚡ |
| 🔧 کدنویسی روزانه | Option 4 + Hot-reload | 0s 🔥 |
| 📦 بعد npm install | Option 3 (Dev Build) | 1-3m |
| 🧪 تست production | Option 2 (Prod Cached) | 10-30s ⚡ |
| 🚀 Deploy/اولین بار | Option 1 (Prod Build) | 2-5m |
| 🔄 Restart ساده | Option 2 or 4 (Cached) | 5-30s ⚡ |

---

## 🛑 Management

### Stop All Strapi
```bash
# Via CLI
./ignite-cli.sh → 9 → 5

# Manual
sudo docker compose stop strapi
docker compose -f docker-compose.strapi.dev.yml down
```

---

### View Logs
```bash
# Production
docker logs -f ignitestack_strapi

# Development  
docker logs -f ignitestack_strapi_dev
```

---

## 💡 Pro Tips

**90% مواقع:**
```bash
# صبح
./ignite-cli.sh → 9 → 4  # Dev Cached ⚡⚡⚡

# کدنویسی (بدون restart!)
# فقط save → refresh

# عصر
./ignite-cli.sh → 9 → 5  # Stop
```

**Full Build فقط وقتی:**
- npm install کردی
- Dockerfile تغییر کرد
- مشکلی پیش اومد

---

## When to Use What?

| Mode | Speed | Use Case |
|------|-------|----------|
| Dev Cached (4) | ⚡⚡⚡ 5-15s | کار روزمره |
| Prod Cached (2) | ⚡ 10-30s | Restart |
| Dev Build (3) | 🐢 1-3m | npm install |
| Prod Build (1) | 🐢 2-5m | Deploy |

---

## Troubleshooting

```bash
# Port 1337 busy
netstat -tlnp | grep 1337
sudo docker compose stop strapi

# Changes not reflecting
docker compose -f docker-compose.strapi.dev.yml restart

# Build errors
docker builder prune -f
docker compose -f docker-compose.strapi.dev.yml build --no-cache
```

---

## Files

```
my-cms/Dockerfile         → Production
my-cms/Dockerfile.dev     → Development
docker-compose.yml        → Main (includes prod)
docker-compose.strapi.dev.yml → Dev config
```
