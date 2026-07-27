# راهنمای SSL/TLS و اتصال دامنه

**پلتفرم:** PixelStack Enterprise  
**وضعیت:** آماده پیکربندی برای محیط Production  
**آخرین به‌روزرسانی:** ۲۰۲۶

---

## فهرست مطالب

1. [بازبینی کلی معماری](#۱-بازبینی-کلی-معماری)
2. [پیش‌نیازها](#۲-پیش‌نیازها)
3. [تنظیم Cloudflare DNS](#۳-تنظیم-cloudflare-dns)
4. [روش اول: Let's Encrypt (TLS Challenge)](#۴-روش-اول-lets-encrypt)
5. [روش دوم: Cloudflare Origin Certificate](#۵-روش-دوم-cloudflare-origin-certificate)
6. [مقایسه دو روش](#۶-مقایسه-دو-روش)
7. [پیکربندی Traefik](#۷-پیکربندی-traefik)
8. [تست و بررسی نهایی](#۸-تست-و-بررسی-نهایی)
9. [مشکلات رایج](#۹-مشکلات-رایج)

---

## ۱. بازبینی کلی معماری

### داده‌ها چجوری جریان پیدا میکنن؟

```
کاربر
  │
  ▼
Cloudflare DNS
  │
  ▼
سرور شما (پورت ۴۴۳ / HTTP)
  │
  ▼
Traefik (TLS Terminmation + Routing)
  │
  ├──→ *.pixelstack.cloud         → NGINX → Web Frontend (:3001)
  ├──→ api.pixelstack.cloud       → NGINX → Web Frontend (:3001) → Custom API (:3000)
  ├──→ cms.pixelstack.cloud       → NGINX → Strapi CMS (:1337)
  ├──→ admin.pixelstack.cloud     → NGINX → Admin Panel (:4028)
  ├──→ artemis.pixelstack.cloud   → NGINX → Artemis Frontend (:4029) / API (:3100)
  └──→ media.pixelstack.cloud     → NGINX → MinIO S3 (:9000)
```

**نکته مهم:** تمام ساب‌دامین‌ها از طریق `Host` header شناسایی میشن. Traefik بر اساس اون مسیر درست رو انتخاب میکنه.

---

## ۲. پیش‌نیازها

- [ ] یک دامنه خریداری شده (مثلاً `pixelstack.cloud`)
- [ ] حساب Cloudflare فعال
- [ ] IP آدرس عمومی سرور (مثلاً `95.217.x.x`)
- [ ] `DOMAIN_NAME=pixelstack.cloud` در فایل `.env` ست شده باشه

**بررسی وضعیت فعلی:**

```bash
# مشاهده تنظیمات فعلی
cat .env | grep DOMAIN_NAME
# خروجی مورد انتظار: DOMAIN_NAME=pixelstack.cloud
```

---

## ۳. تنظیم Cloudflare DNS

### ۳.۱ اضافه کردن دامنه به Cloudflare

1. به [dash.cloudflare.com](https://dash.cloudflare.com) وارد شو
2. روی **Add a Site** کلیک کن
3. دامنه خودت رو وارد کن (مثلاً `pixelstack.cloud`)
4. پلن **Free** رو انتخاب کن
5. Nameserverهای Cloudflare رو در پنل دامنه‌ات (جایی که دامنه رو خریدی) تنظیم کن
6. منتظر بمان تا Nameserverها فعال بشن (معمولاً ۱ تا ۲۴ ساعت)

### ۳.۲ ساخت رکوردهای DNS

به بخش **DNS → Records** برو و این رکوردها رو بساز:

| Type | Name | Content | Proxy Status |
|:----:|:----:|:-------:|:------------:|
| A | `@` | `IP_SERVER` | DNS Only (Gray Cloud) |
| A | `*` | `IP_SERVER` | DNS Only (Gray Cloud) |
| A | `api` | `IP_SERVER` | DNS Only (Gray Cloud) |
| A | `cms` | `IP_SERVER` | DNS Only (Gray Cloud) |
| A | `admin` | `IP_SERVER` | DNS Only (Gray Cloud) |
| A | `artemis` | `IP_SERVER` | DNS Only (Gray Cloud) |
| A | `media` | `IP_SERVER` | DNS Only (Gray Cloud) |

**مهم:** اگه از **Let's Encrypt** استفاده میکنی، باید رکوردها **DNS Only** (Gray Cloud) باشن تا اتصال مستقیم به سرور ممکن باشه.

**توضیح رکوردها:**

- `@` — دامنه اصلی (`pixelstack.cloud`) → به صفحه وب اصلی
- `*` — Wildcard برای همه ساب‌دامین‌ها
- `api` — API سفارشی
- `cms` — پنل مدیریت محتوا (Strapi)
- `admin` — پنل ادمین
- `artemis` — پلتفرم توسعه کامپوننت
- `media` — فایل‌ها و تصاویر

### ۳.۳ بررسی صحت DNS

```bash
# بررسی اینکه رکوردها درست ست شدن
dig +short pixelstack.cloud
dig +short api.pixelstack.cloud
dig +short cms.pixelstack.cloud

# یا با nslookup
nslookup pixelstack.cloud
nslookup api.pixelstack.cloud
```

**خروجی مورد انتظار:** هر کدوم باید IP آدرس سرورت رو نشون بده.

---

## ۴. روش اول: Let's Encrypt

### چیست؟
Let's Encrypt یک سرویس رایگان و خودکار صدور گواهی SSL/TLS هست که توسط ISRG ارائه میشه.

### مزایا
- **رایگان** — هیچ هزینه‌ای نداره
- **خودکار** — تمدید خودکار گواهی
- **استاندارد** — توسط همه مرورگرها پشتیبانی میشه

### محدودیت
- **IP مستقیم نیاز داره** — Cloudflare نباید ترافیک رو پروکسی کنه (باید Gray Cloud باشه)

### نحوه کار (TLS Challenge)

```
Let's Encrypt
    │
    ▼
اتصال به پورت ۴۴۳ سرور شما
    │
    ▼
Traefik Challenge Token رو تولید میکنه
    │
    ▼
Let's Encrypt گواهی رو صادر میکنه
    │
    ▼
گواهی در acme.json ذخیره میشه
```

### مراحل اجرا

#### مرحله ۱: تنظیم ایمیل

```bash
# در فایل .env
LETSENCRYPT_EMAIL=your-email@your-domain.com
```

#### مرحله ۲: اجرای اسکریپت

```bash
# فعال‌سازی Let's Encrypt
./pixelstack ssl letsencrypt enable
```

**خروجی مورد انتظار:**

```
✅ ACME configuration lines uncommented successfully
✅ Certresolver entry added
✅ Email set to: your-email@your-domain.com
✅ acme.json permissions set

Would you like to restart Traefik now to apply changes? (y/n): y
Restarting Traefik...
```

#### مرحله ۳: بررسی وضعیت

```bash
# بررسی لاگ‌های Traefik
docker logs pixelstack-traefik 2>&1 | grep -i acme

# بررسی فایل گواهی
docker exec pixelstack-traefik cat /letsencrypt/acme.json | jq '.letsencrypt.Certificates[0].domain'
```

### نکات مهم

1. **پورت ۴۴۳ باید باز باشه** — فایروال سرور نباید این پورت رو بلاک کنه
2. **IP مستقیم نیازه** — Cloudflare نباید ترافیک رو پروکسی کنه
3. **صبر کنید** — صدور گواهی ممکنه چند دقیقه طول بکشه
4. **آنتی‌ربات:** Traefik باید به Let's Encrypt دسترسی داشته باشه

---

## ۵. روش دوم: Cloudflare Origin Certificate

### چیست؟
Cloudflare Origin Certificate یک گواهی رایگان از Cloudflare هست که برای ارتباط بین Cloudflare و سرور اصلی استفاده میشه.

### مزایا
- **IP مخفی میمونه** — Cloudflare ترافیک رو پروکسی میکنه
- **امنیت بیشتر** — ترافیک بین Cloudflare و سرور رمزنگاری شده
- **بدون نیاز به باز کردن پورت ۴۴۳** — فقط Cloudflare متصل میشه

### محدودیت
- **نیاز به تنظیم دستی** — باید گواهی رو دانلود و در Traefik قرار بدید
- **تمدید دستی** — هر ۱۵ سال نیاز به تمدید داره (ولی رایگانه)

### مراحل اجرا

#### مرحله ۱: ساخت Origin Certificate در Cloudflare

1. به [dash.cloudflare.com](https://dash.cloudflare.com) وارد شو
2. روی دامنت کلیک کن
3. به بخش **SSL/TLS → Origin Server** برو
4. روی **Create Certificate** کلیک کن
5. تنظیمات رو اینجوری پیکربندی کن:
   - **Generate private key and CSR with Cloudflare:** Yes
   - **Hostnames:** `pixelstack.cloud`, `*.pixelstack.cloud`
   - **Certificate validity:** 15 years
   - **Key type:** RSA 2048
6. روی **Create** کلیک کن
7. **محتوای Certificate** رو کپی کن ( PEM format)
8. **محتوای Private Key** رو کپی کن

#### مرحله ۲: ذخیره گواهی در سرور

```bash
# ایجاد دایرکتوری (اگه وجود نداره)
mkdir -p traefik/cloudflare

# ذخیره گواهی
cat > traefik/cloudflare/cert.pem << 'EOF'
-----BEGIN CERTIFICATE-----
(محتوای Certificate رو اینجا paste کنید)
-----END CERTIFICATE-----
EOF

# ذخیره کلید خصوصی
cat > traefik/cloudflare/key.pem << 'EOF'
-----BEGIN PRIVATE KEY-----
(محتوای Private Key رو اینجا paste کنید)
-----END PRIVATE KEY-----
EOF

# تنظیم مجوزها
chmod 600 traefik/cloudflare/cert.pem traefik/cloudflare/key.pem
```

#### مرحله ۳: پیکربندی Traefik

فایل `traefik/dynamic/tls.yml` رو ویرایش کن:

```yaml
tls:
  certificates:
    - certFile: /cloudflare/cert.pem
      keyFile: /cloudflare/key.pem
      stores:
        - default
```

#### مرحله ۴: اضافه کردن Volume به Docker Compose

در فایل `docker-compose.yml`، volume مربوط به Traefik:

```yaml
services:
  traefik:
    volumes:
      - "./traefik/cloudflare:/cloudflare:ro"
      # ... سایر volumeها
```

#### مرحله ۵: تنظیم Cloudflare Proxy

1. در Cloudflare DNS، تمام رکوردها رو به **Orange Cloud (Proxied)** تغییر بده
2. **SSL/TLS encryption mode** رو روی **Full (Strict)** تنظیم کن

#### مرحله ۶: ریستارت Traefik

```bash
./pixelstack up traefik
```

### نکات مهم

1. **Cloudflare Proxy فعال باشه** — تمام رکوردها باید Orange Cloud باشن
2. **SSL Mode = Full (Strict)** — در Cloudflare تنظیم کنید
3. **پورت ۸۰ و ۴۴۳ باز باشه** — Cloudflare نیاز به اتصال داره

---

## ۶. مقایسه دو روش

| ویژگی | Let's Encrypt | Cloudflare Origin |
|:------|:-------------|:-----------------|
| **هزینه** | رایگان | رایگان |
| **خودکار** | ✅ تمدید خودکار | ❌ نیاز به تمدید دستی (هر ۱۵ سال) |
| **IP مخفی** | ❌ IP سرور لو میره | ✅ IP مخفی میمونه |
| **نیاز به Cloudflare Proxy** | ❌ DNS Only کافیه | ✅ نیاز به Orange Cloud |
| **پیچیدگی نصب** | ساده (اسکریپت خودکار) | متوسط (نیاز به تنظیم دستی) |
| **امنیت** | خوب | بهتر (رمزنگاری دوطرفه) |
| **مناسب برای** | تست و توسعه | Production واقعی |

### پیشنهاد من

- **برای تست و توسعه:** Let's Encrypt (ساده و سریع)
- **برای Production واقعی:** Cloudflare Origin (امنیت بالاتر و IP مخفی)

---

## ۷. پیکربندی Traefik

### بررسی فایل Docker Compose

```bash
# مشاهده تنظیمات فعلی Traefik
grep -A 20 "traefik:" docker-compose.yml | head -30
```

### تنظیمات مورد نیاز

#### ۷.۱ فعال‌سازی ACME (برای Let's Encrypt)

```bash
# اجرای اسکریپت خودکار
./pixelstack ssl letsencrypt enable
```

**یا به صورت دستی:**

```bash
# ویرایش docker-compose.yml
sed -i 's/^#.*--certificatesresolvers.letsencrypt.acme.tlschallenge=true/--certificatesresolvers.letsencrypt.acme.tlschallenge=true/' docker-compose.yml
sed -i 's/^#.*--certificatesresolvers.letsencrypt.acme.email=.*$/--certificatesresolvers.letsencrypt.acme.email=${LETSENCRYPT_EMAIL}/' docker-compose.yml
sed -i 's/^#.*--certificatesresolvers.letsencrypt.acme.storage=.*$/--certificatesresolvers.letsencrypt.acme.storage=\/letsencrypt\/acme.json/' docker-compose.yml
```

#### ۷.۲ اضافه کردن Certresolver

```bash
# اضافه کردن certresolver بعد از entrypoints.websecure
sed -i '/--entrypoints.websecure.address=:443/a\      - "--entrypoints.websecure.http.tls.certresolver=letsencrypt"' docker-compose.yml
```

#### ۷.۳ فعال‌سازی Volume

```bash
# فعال‌سازی volume برای Let's Encrypt
sed -i 's/^# - "\.\/traefik\/letsencrypt:\/letsencrypt"/- ".\/traefik\/letsencrypt:\/letsencrypt"/' docker-compose.yml
```

### بررسی نهایی

```bash
# مشاهده خطوط فعال شده
grep -n "letsencrypt" docker-compose.yml
```

**خروجی مورد انتظار:**

```
46:       - "--certificatesresolvers.letsencrypt.acme.tlschallenge=true"
47:       - "--certificatesresolvers.letsencrypt.acme.email=${LETSENCRYPT_EMAIL}"
48:       - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
73:       - "./traefik/letsencrypt:/letsencrypt"
```

---

## ۸. تست و بررسی نهایی

### ۸.۱ ریستارت سرویس‌ها

```bash
# ریستارت کامل
./pixelstack up

# یا فقط Traefik
./pixelstack up traefik
```

### ۸.۲ بررسی وضعیت

```bash
# بررسی کانتینرها
docker ps | grep -E "(traefik|web|api|cms)"

# بررسی لاگ‌های Traefik
docker logs pixelstack-traefik --tail=50

# بررسی اتصال SSL
curl -vI https://pixelstack.cloud 2>&1 | grep -E "(SSL|certificate|issuer)"
```

### ۸.۳ تست HTTPS

```bash
# تست دسترسی به ساب‌دامین‌ها
curl -I https://pixelstack.cloud
curl -I https://api.pixelstack.cloud
curl -I https://cms.pixelstack.cloud
curl -I https://admin.pixelstack.cloud
curl -I https://artemis.pixelstack.cloud
curl -I https://media.pixelstack.cloud
```

**خروجی مورد انتظار:**

```
HTTP/2 200
content-type: text/html; charset=utf-8
...
```

### ۸.۴ بررسی گواهی SSL

```bash
# مشاهده جزئیات گواهی
openssl s_client -connect pixelstack.cloud:443 -servername pixelstack.cloud </dev/null 2>/dev/null | openssl x509 -noout -text | grep -E "(Issuer|Subject|Not Before|Not After)"
```

### ۸.۵ تست TLS Challenge (فقط Let's Encrypt)

```bash
# بررسی لاگ ACME
docker logs pixelstack-traefik 2>&1 | grep -i "acme|certificate"

# بررسی فایل گواهی
docker exec pixelstack-traefik cat /letsencrypt/acme.json | jq '.letsencrypt.Certificates[0].domain'
```

---

## ۹. مشکلات رایج

### مشکل ۱: Challenge Failed

**علت:** پورت ۴۴۳ بسته است یا Cloudflare ترافیک رو پروکسی میکنه

**راه حل:**

```bash
# چک کردن پورت ۴۴۳
netstat -tlnp | grep 443
# یا
ss -tlnp | grep 443

# اگه Cloudflare فعاله، اون رو DNS Only کنید
# یا از Cloudflare Origin Certificate استفاده کنید
```

### مشکل ۲: Connection Refused

**علت:** سرویس Traefik اجرا نشده

**راه حل:**

```bash
# بررسی وضعیت Traefik
docker ps | grep traefik

# ریستارت Traefik
docker restart pixelstack-traefik

# بررسی لاگ‌ها
docker logs pixelstack-traefik
```

### مشکل ۳: DNS Resolution Failed

**علت:** رکوردهای DNS درست ست نشدن

**راه حل:**

```bash
# بررسی DNS
dig +short pixelstack.cloud
nslookup api.pixelstack.cloud

# اگه IP اشتباه نشون میده، در Cloudflare رکورد رو ویرایش کنید
```

### مشکل ۴: Certificate Not Trusted

**علت:** گواهی Let's Encrypt هنوز صادر نشده یا منقضی شده

**راه حل:**

```bash
# بررسی وضعیت گواهی
docker exec pixelstack-traefik cat /letsencrypt/acme.json | jq '.letsencrypt.Certificates'

# اگه خالیه، منتظر صدور گواهی باشید (چند دقیقه)
# یا گواهی رو دستی پاک کنید و مجدداً تلاش کنید
docker exec pixelstack-traefik rm /letsencrypt/acme.json
./pixelstack ssl letsencrypt enable
```

### مشکل ۵: SSL Version Mismatch

**علت:** تنظیمات SSL/TLS در Cloudflare اشتباهه

**راه حل:**

1. در Cloudflare به **SSL/TLS → Overview** برو
2. **SSL encryption mode** رو روی **Full (Strict)** تنظیم کن
3. **Always Use HTTPS** رو فعال کن
4. **Automatic HTTPS Rewrites** رو فعال کن

---

## منابع

- [Cloudflare SSL/TLS Documentation](https://developers.cloudflare.com/ssl/)
- [Let's Encrypt Documentation](https://letsencrypt.org/docs/)
- [Traefik Let's Encrypt](https://doc.traefik.io/traefik/https/acme/)
- [Cloudflare Origin Certificates](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/)
- [Traefik TLS Configuration](https://doc.traefik.io/traefik/https/tls/)

---

**پشتیبانی:**  
اگه سوالی داری یا به کمک نیاز داری، با تیم پشتیبانی تماس بگیر.

---

**نسخه:** 1.0  
**وضعیت:** آماده استفاده  
**نیاز به بررسی دوره‌ای:** هر ۳۰ روز
