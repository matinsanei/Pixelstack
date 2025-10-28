# ⚡ Strapi Performance Guide - با کش و بدون کش

## 🎯 چهار حالت مختلف Strapi

### 📊 مقایسه سرعت

| Mode | Build | Startup Time | Use Case |
|------|-------|--------------|----------|
| **Prod Full Build** | ✅ Yes | 🐢 2-5 دقیقه | تغییرات کد، اولین بار |
| **Prod Cached** | ❌ No | 🚀 10-30 ثانیه | Restart روزانه |
| **Dev Full Build** | ✅ Yes | 🐢 1-3 دقیقه | تغییرات dependencies |
| **Dev Cached** | ❌ No | ⚡ 5-15 ثانیه | Restart سریع، کار روزمره |

---

## 🚀 Production Mode

### 1️⃣ Full Build (گزینه 1)
```bash
./ignite-cli.sh → 9 → 1
# یا
sudo docker compose up -d --build strapi
```

**چه موقع استفاده کنیم:**
- ✅ اولین بار setup
- ✅ بعد از تغییرات کد در `my-cms/`
- ✅ بعد از تغییر Dockerfile
- ✅ بعد از اضافه کردن package جدید
- ✅ وقتی مطمئن نیستی کش درسته

**زمان:** ~2-5 دقیقه  
**دستور:** `docker compose up -d --build strapi`

---

### 2️⃣ Cached Start (گزینه 2) ⚡
```bash
./ignite-cli.sh → 9 → 2
# یا
sudo docker compose up -d strapi
```

**چه موقع استفاده کنیم:**
- ✅ Restart بعد از stop
- ✅ کار روزمره بدون تغییرات
- ✅ بعد از restart سیستم
- ✅ وقتی فقط می‌خوای سرویس بالا بیاد

**زمان:** ~10-30 ثانیه  
**دستور:** `docker compose up -d strapi`

---

## 🛠️ Development Mode

### 3️⃣ Full Build (گزینه 3)
```bash
./ignite-cli.sh → 9 → 3
# یا
docker compose -f docker-compose.strapi.dev.yml up -d --build
```

**چه موقع استفاده کنیم:**
- ✅ اولین بار dev mode
- ✅ بعد از `npm install` جدید
- ✅ بعد از تغییر package.json
- ✅ بعد از تغییر Dockerfile.dev
- ✅ وقتی dependencies مشکل داره

**زمان:** ~1-3 دقیقه  
**دستور:** `docker compose -f docker-compose.strapi.dev.yml up -d --build`

**ویژگی‌ها:**
- 🔥 Hot-reload فعال
- 📁 Source code mount شده
- 🚀 تغییرات لحظه‌ای اعمال میشه

---

### 4️⃣ Cached Start (گزینه 4) ⚡⚡⚡
```bash
./ignite-cli.sh → 9 → 4
# یا
docker compose -f docker-compose.strapi.dev.yml up -d
```

**چه موقع استفاده کنیم:**
- ✅ کار روزمره توسعه (**بیشترین استفاده**)
- ✅ Restart سریع container
- ✅ بعد از stop کردن dev
- ✅ صبح که کار رو شروع می‌کنی
- ✅ هر بار که می‌خوای سریع تست کنی

**زمان:** ~5-15 ثانیه 🔥  
**دستور:** `docker compose -f docker-compose.strapi.dev.yml up -d`

**ویژگی‌ها:**
- ⚡ سریع‌ترین روش
- 🔥 Hot-reload فعال
- 📁 Source code mount شده
- 💨 بدون build مجدد

---

## 📋 Workflow های پیشنهادی

### 🌅 صبح (شروع کار)
```bash
./ignite-cli.sh → 9 → 4  # Dev Cached ⚡
# 5-15 ثانیه و آماده!
```

### 🔧 وسط کار (تغییرات کد)
```bash
# هیچ کاری لازم نیست!
# تغییرات خودکار اعمال میشه (Hot-reload)
# فقط save کن و refresh کن 🔥
```

### 📦 بعد از npm install
```bash
./ignite-cli.sh → 9 → 5  # Stop
./ignite-cli.sh → 9 → 3  # Dev Full Build
# 1-3 دقیقه
```

### 🧪 تست Production قبل از commit
```bash
./ignite-cli.sh → 9 → 5  # Stop Dev
./ignite-cli.sh → 9 → 2  # Prod Cached ⚡
# تست production build
./ignite-cli.sh → 9 → 5  # Stop
./ignite-cli.sh → 9 → 4  # Back to Dev Cached
```

### 🌙 عصر (خاتمه کار)
```bash
./ignite-cli.sh → 9 → 5  # Stop All
# ذخیره منابع سیستم
```

---

## 💡 نکات طلایی

### 1️⃣ کار روزمره = Dev Cached (گزینه 4)
**90% کارها با این گزینه حل میشه!**
```bash
# صبح
./ignite-cli.sh → 9 → 4

# کد بزن، save کن، refresh کن
# تمام! 🎉
```

### 2️⃣ فقط وقتی build کن که لازمه
```bash
# Build کن اگه:
- npm install کردی
- Dockerfile تغییر کرد
- مشکلی پیش اومد
```

### 3️⃣ Production = Cached (معمولاً)
```bash
# معمولاً برای production هم cached کافیه
./ignite-cli.sh → 9 → 2

# فقط وقتی کد تغییر کرد:
./ignite-cli.sh → 9 → 1
```

---

## 🎯 تصمیم‌گیری سریع

### من می‌خوام...

**سریع شروع کنم (صبح):**
→ گزینه 4 (Dev Cached) ⚡⚡⚡

**کد بزنم و تست کنم:**
→ گزینه 4 (Dev Cached) + Hot-reload 🔥

**package جدید نصب کردم:**
→ گزینه 3 (Dev Full Build)

**production رو تست کنم:**
→ گزینه 2 (Prod Cached) ⚡

**چیزی خرابه، rebuild کنم:**
→ گزینه 3 یا 1 (Full Build)

**فقط restart کنم:**
→ گزینه 2 یا 4 (Cached) ⚡

---

## ⏱️ زمان‌بندی واقعی

### Development Cached (گزینه 4) - روزانه
```
Container stopping:  2-3 ثانیه
Container starting:  3-8 ثانیه
Strapi loading:      2-5 ثانیه
────────────────────────────
Total: 5-15 ثانیه ⚡⚡⚡
```

### Development Full Build (گزینه 3) - گاهی
```
npm install:         30-60 ثانیه
Docker build:        30-90 ثانیه
Container starting:  5-10 ثانیه
────────────────────────────
Total: 1-3 دقیقه 🐢
```

### Production Cached (گزینه 2) - روزانه
```
Container starting:  5-10 ثانیه
Strapi loading:      5-15 ثانیه
────────────────────────────
Total: 10-30 ثانیه ⚡
```

### Production Full Build (گزینه 1) - نادر
```
npm install:         30-60 ثانیه
Build admin:         60-120 ثانیه
Docker build:        60-120 ثانیه
Container starting:  10-20 ثانیه
────────────────────────────
Total: 2-5 دقیقه 🐢
```

---

## 🎓 مثال‌های کاربردی

### Scenario 1: یک روز عادی کاری
```bash
# 09:00 - شروع کار
./ignite-cli.sh → 9 → 4  # 10 ثانیه ⚡

# 09:01 - 17:00 - کدنویسی
# فقط save و refresh
# هیچ restart لازم نیست!

# 17:00 - خاتمه کار
./ignite-cli.sh → 9 → 5  # Stop
```

**زمان صرف شده:** 10 ثانیه 🔥

---

### Scenario 2: نصب package جدید
```bash
# نصب package
cd my-cms
npm install some-package

# Rebuild
./ignite-cli.sh → 9 → 5  # Stop
./ignite-cli.sh → 9 → 3  # Full Build (2 دقیقه)

# ادامه کار
# تغییرات کد بلافاصله اعمال میشه
```

**زمان صرف شده:** 2-3 دقیقه (یکبار)

---

### Scenario 3: تست قبل از deploy
```bash
# توسعه
./ignite-cli.sh → 9 → 4  # Dev mode

# تست production
./ignite-cli.sh → 9 → 5  # Stop
./ignite-cli.sh → 9 → 1  # Prod Full (3 دقیقه)
# تست کامل...

# برگشت به dev
./ignite-cli.sh → 9 → 5  # Stop  
./ignite-cli.sh → 9 → 4  # Dev Cached (10 ثانیه)
```

**زمان صرف شده:** 3-4 دقیقه (فقط برای تست)

---

## 🏆 بهترین انتخاب‌ها

### 🥇 برای 90% مواقع:
**گزینه 4 - Dev Cached** ⚡⚡⚡
- سریع‌ترین
- Hot-reload
- کار روزمره

### 🥈 برای restart production:
**گزینه 2 - Prod Cached** ⚡
- سریع
- بدون build
- کافیه برای بیشتر موارد

### 🥉 فقط وقتی لازمه:
**گزینه 1 یا 3 - Full Build**
- تغییرات اساسی
- مشکلات
- اولین بار

---

**یادت باشه:** کش = سرعت ⚡  
**استفاده هوشمندانه از کش = توسعه‌دهنده خوشحال! 😊**
