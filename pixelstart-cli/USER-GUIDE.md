# PixelStack Lite CLI - راهنمای کاربری فارسی

## بررسی مشکلات و راه‌حل‌ها

### مشکل ۱: **پارامترهای CLI به برنامه داده نمی‌شوند**
**راه‌حل:** CLI کاملاً بازنویسی شد تا:
- تمام پارامترهای ورودی در `.env` ذخیره می‌شوند
- پارامترها در `docker-compose.yml` استفاده می‌شوند
- پارامترها در کانفیگ‌های Traefik اعمال می‌شوند
- کاربر می‌تواند بعداً پارامترها را تغییر دهد

### مشکل ۲: **کاربر اول ادمین ساخته نمی‌شود**
**راه‌حل:** در زمان نصب:
- کاربر می‌تواند اولین ادمین را بسازد
- ایمیل، نام کاربری و پسورد ذخیره می‌شود
- اسکریپت‌های initialization ایجاد می‌شوند
- اعتبارنامه‌ها در `.admin-credentials.json` ذخیره می‌شوند

### مشکل ۳: **دامنه hardcoded شده**
**راه‌حل:** کاربر می‌تواند:
- هر دامنه دلخواه وارد کند (مثلاً `myapp.test`)
- بین HTTP و HTTPS سوییچ کند
- SSL certificate خودامضا ایجاد کند
- دامنه به `/etc/hosts` اضافه شود

### مشکل ۴: **Xray proxy فقط bash است**
**راه‌حل:** کاملاً در Node.js بازنویسی شد:
- کاملاً cross-platform (ویندوز، لینوکس، مک)
- دانلود خودکار binary مربوط به پلتفرم
- مدیریت کامل proxy
- نمایش QR code برای اتصال آسان

### مشکل ۵: **Image پارامترها را پشتیبانی نمی‌کند**
**راه‌حل:** ساختار جدید:
- پشتیبانی از HTTP/HTTPS dynamic
- دامنه قابل تنظیم
- SSL certificates قابل تنظیم
- کانفیگ‌های Traefik قابل تنظیم

## دستورات جدید

### مدیریت SSL
```bash
# پیکربندی SSL
pixelstart ssl

# مشاهده وضعیت SSL
pixelstart ssl status
```

### مدیریت Proxy موبایل
```bash
# شروع proxy
pixelstart proxy start

# توقف proxy
pixelstart proxy stop

# وضعیت proxy
pixelstart proxy status

# دریافت لینک اتصال
pixelstart proxy link
```

### مدیریت سرویس‌ها
```bash
# ریستارت سرویس‌ها
pixelstart restart [service]

# ریست دیتابیس (⚠️ حذف همه داده‌ها)
pixelstart reset
```

## فلوی نصب جدید

1. **بررسی پیش‌نیازها** (Docker, Docker Compose)
2. **نمایش NDA** (موافقت‌نامه)
3. **دریافت کانفیگ پروژه** (نام، دایرکتوری، پورت، ...)
4. **تنظیم دامنه** (دامنه دلخواه، HTTP/HTTPS، SSL)
5. **ایجاد کاربر ادمین** (اختیاری)
6. **ایجاد فایل‌ها** (`.env`, `docker-compose.yml`, کانفیگ‌ها)
7. **اعتبارسنجی لایسنس**
8. **دانلود Docker image**
9. **شروع Xray proxy** (اگر فعال باشد)
10. **نمایش مراحل بعدی**

## پیکربندی SSL

### گزینه‌های SSL:
1. **HTTP فقط** - بدون رمزگذاری (محلی)
2. **HTTPS با certificate خودامضا** - برای توسعه
3. **HTTPS با certificate موجود** - برای production
4. **Let's Encrypt** - نیاز به دامنه عمومی

### سوییچ بین HTTP/HTTPS:
```bash
# غیرفعال کردن HTTPS
pixelstart ssl
# → "Enable HTTPS?" → No

# فعال کردن HTTPS با certificate خودامضا
pixelstart ssl
# → "Enable HTTPS?" → Yes
# → "SSL Certificate source" → Generate self-signed

# اعمال تغییرات
pixelstart restart
```

## تست Proxy موبایل

### مراحل:
1. **v2rayNG** از Play Store نصب کنید
2. **Proxy را شروع کنید**:
   ```bash
   pixelstart proxy start
   ```
3. **QR code را اسکن کنید**
4. **تنظیمات v2rayNG**:
   - Routing rules → Global
   - Enable DNS routing → ON

## ساختار فایل‌ها پس از نصب

```
پروژه-شما/
├── .env                    # متغیرهای محیطی
├── docker-compose.yml      # کانفیگ Docker
├── config/
│   ├── traefik/
│   │   ├── traefik.yml     # کانفیگ Traefik
│   │   └── dynamic.yml     # routing dynamic
│   ├── api/
│   │   └── config.json     # کانفیگ API
│   ├── web/
│   │   └── config.json     # کانفیگ frontend
│   └── strapi/
│       └── config.json     # کانفیگ Strapi
├── certs/                  # SSL certificates (اگر HTTPS)
├── scripts/                # اسکریپت‌های initialization
└── .xray/                  # فایل‌های Xray proxy
```

## نکات مهم

### ۱. **پسوردها**
- پسورد دیتابیس در `.env` ذخیره می‌شود
- پسورد ادمین **فقط یک بار** نمایش داده می‌شود
- SSL private key با permission `600` ذخیره می‌شود

### ۲. **دامنه‌ها**
- دامنه به `/etc/hosts` اضافه می‌شود (با sudo)
- اگر sudo در دسترس نباشد، فایل کاربری ایجاد می‌شود
- همه سرویس‌ها از دامنه یکسان استفاده می‌کنند

### ۳. **تست**
- HTTP: `http://myapp.test`
- HTTPS: `https://myapp.test` (با warning برای certificate خودامضا)
- API: `http://myapp.test/api`
- Admin: `http://myapp.test/admin`
- Dashboard: `http://myapp.test/dashboard`

### ۴. **عیب‌یابی**
```bash
# مشاهده لاگ‌ها
pixelstart logs

# مشاهده وضعیت سرویس‌ها
pixelstart status

# تست سلامت
curl http://myapp.test/health
```

## تغییرات پس از نصب

### تغییر دامنه:
1. `.env` را ویرایش کنید: `DOMAIN=new-domain.test`
2. SSL certificate جدید ایجاد کنید (اگر HTTPS)
3. سرویس‌ها را restart کنید: `pixelstart restart`

### تغییر SSL:
1. `pixelstart ssl` را اجرا کنید
2. تنظیمات جدید را انتخاب کنید
3. سرویس‌ها را restart کنید: `pixelstart restart`

### اضافه کردن کاربر ادمین:
1. به دیتابیس وصل شوید
2. از اسکریپت‌های `scripts/` استفاده کنید
3. یا از API استفاده کنید: `POST /auth/register`

## پشتیبانی از پلتفرم‌ها

### ویندوز:
- Docker Desktop نیاز است
- Xray proxy کاملاً پشتیبانی می‌شود
- `/etc/hosts` با fallback به فایل کاربری

### لینوکس/macOS:
- Docker و Docker Compose نیاز است
- تمام ویژگی‌ها پشتیبانی می‌شوند
- نیاز به sudo برای `/etc/hosts`

## نکات امنیتی

1. **هرگز `.env` را commit نکنید**
2. **پسوردهای پیش‌فرض را تغییر دهید**
3. **SSL certificates خودامضا فقط برای توسعه**
4. **فایل‌های private key را محافظت کنید**
5. **فایل‌های `.admin-credentials.json` را backup کنید**

## کمک و پشتیبانی

```bash
# مشاهده همه دستورات
pixelstart --help

# مشاهده نسخه
pixelstart --version

# مشاهده وضعیت
pixelstart status

# مشاهده وضعیت SSL
pixelstart ssl status
```

---

**نکته نهایی:** این CLI ��رای **نسخه لایت** طراحی شده و پارامترها به درستی به image منتقل می‌شوند. کاربر می‌تواند به راحتی بین HTTP/HTTPS سوییچ کند و SSL را مدیریت کند. 🚀