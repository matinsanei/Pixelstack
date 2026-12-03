# تست End-to-End کامل PixelStack Lite CLI

## 🎯 **هدف تست**
بررسی کامل فلوی نصب از ابتدا تا انتها و verification سیستم بعد از نصب

## 📋 **سناریوهای تست**

### **سناریو ۱: نصب کامل با پارامترهای کامل**
```bash
# تست دستوری (بدون تعامل)
node dist/index.js init \
  --name test-project \
  --directory ./test-install \
  --port 8080 \
  --dbPassword SecurePass123 \
  --licenseKey TEST-LICENSE-123 \
  --useXray true \
  --createAdmin true \
  --domain pixelstack.test \
  --useHttps true \
  --generateCert true
```

### **سناریو ۲: بررسی مراحل نصب**
1. **پیش‌نیازها** ✅
2. **NDA نمایش داده می‌شود** ✅  
3. **دریافت پارامترها** ✅
4. **تنظیم دامنه و SSL** ✅
5. **ایجاد کاربر ادمین** ✅
6. **ایجاد فایل‌ها** ✅
7. **اعتبارسنجی لایسنس** ✅
8. **دانلود Docker image** ✅
9. **شروع سرویس‌ها** ✅
10. **Health Check کامل** ✅
11. **نمایش وضعیت نهایی** ✅

### **سناریو ۳: بررسی دیتابیس‌ها**
```bash
# بررسی PostgreSQL
docker exec test-install_postgres psql -U pixelstack -d pixelstack_db -c "\dt"

# بررسی Strapi tables
docker exec test-install_postgres psql -U pixelstack -d strapi_core_db -c "\dt"
```

### **سناریو ۴: بررسی کاربر اولیه**
```bash
# بررسی users table
docker exec test-install_postgres psql -U pixelstack -d pixelstack_db -c "SELECT * FROM users;"

# بررسی admin_credentials.json
cat test-install/.admin-credentials.json
```

### **سناریو ۵: بررسی صفحه خوش‌آمدگویی**
```bash
# دسترسی به صفحه welcome
curl http://pixelstack.test:8080/welcome.html

# یا با HTTPS
curl -k https://pixelstack.test:8443/welcome.html
```

### **سناریو ۶: بررسی Health Check**
```bash
# بررسی endpointهای health
curl http://pixelstack.test:8080/api/health
curl http://pixelstack.test:8080/api/health/detailed
```

### **سناریو ۷: بررسی Admin Panel**
```bash
# دسترسی به پنل ادمین
curl -L http://pixelstack.test:8080/admin

# یا استفاده از credentials از .admin-credentials.json
```

### **سناریو ۸: بررسی Xray Proxy**
```bash
# شروع proxy
node dist/index.js proxy start

# بررسی وضعیت
node dist/index.js proxy status

# دریافت لینک
node dist/index.js proxy link
```

### **سناریو ۹: بررسی SSL Management**
```bash
# تغییر SSL settings
node dist/index.js ssl

# مشاهده وضعیت SSL
node dist/index.js ssl status
```

### **سناریو ۱۰: بررسی Service Management**
```bash
# وضعیت سرویس‌ها
node dist/index.js status

# مشاهده لاگ‌ها
node dist/index.js logs

# ریستارت
node dist/index.js restart

# توقف سرویس‌ها
node dist/index.js down
```

## 🔍 **بررسی مشکلات اصلی**

### **۱. دیتابیس‌ها درست initialize می‌شوند؟**
✅ **بررسی:**
- PostgreSQL container بالا می‌آید
- دیتابیس‌های `pixelstack_db` و `strapi_core_db` ایجاد می‌شوند
- Migrationها اجرا می‌شوند (drizzle-kit push)
- Strapi content types sync می‌شوند

❌ **مشکل احتمالی:** اگر Strapi sync fail بشه، نیاز به manual intervention داره

### **۲. کاربر اولیه در پنل ادمین ساخته می‌شود؟**
✅ **بررسی:**
- اطلاعات کاربر در `.admin-credentials.json` ذخیره می‌شود
- اسکریپت `setup-first-admin.js` اجرا می‌شود
- کاربر در `users` table ایجاد می‌شود
- صفحه welcome نمایش داده می‌شود

❌ **مشکل احتمالی:** Strapi admin user ممکنه به صورت خودکار ساخته نشه

### **۳. صفحه "کانگراچولیشن" نمایش داده می‌شود؟**
✅ **بررسی:**
- صفحه `welcome.html` ایجاد می‌شود
- در root redirect می‌کند
- credentials رو نشون میده
- لینک به admin panel داره

❌ **مشکل احتمالی:** اگر .env کامل نباشه، credentials نمایش داده نمی‌شه

### **۴. CLI بعد از نصب verification انجام می‌دهد؟**
✅ **بررسی:**
- بعد از `pixelstart up`، health check کامل انجام می‌شه
- وضعیت همه سرویس‌ها چک می‌شه
- اگر healthy نباشن، warning نمایش داده می‌شه
- آدرس‌های دسترسی نمایش داده می‌شه

❌ **مشکل احتمالی:** اگر سرویسی start نشه، timeout اتفاق می‌افته

## 🧪 **مراحل تست عملی**

### **مرحله ۱: نصب تستی**
```bash
mkdir -p /tmp/pixelstack-test
cd /tmp/pixelstack-test

# نصب با پارامترهای تست
node /home/matin/Desktop/dev/PixelStack-Enterprise/pixelstart-cli/dist/index.js init \
  --name test-install \
  --directory ./test-install \
  --port 8080 \
  --dbPassword TestPass123 \
  --licenseKey DEMO-LICENSE-123 \
  --useXray false \
  --createAdmin true \
  --domain pixelstack.test \
  --useHttps false
```

### **مرحله ۲: بررسی فایل‌های ایجاد شده**
```bash
cd test-install
ls -la

# بررسی .env
cat .env

# بررسی docker-compose.yml
cat docker-compose.yml

# بررسی admin credentials
cat .admin-credentials.json

# بررسی config files
ls -la config/
```

### **مرحله ۳: شروع سرویس‌ها**
```bash
node /home/matin/Desktop/dev/PixelStack-Enterprise/pixelstart-cli/dist/index.js up
```

### **مرحله ۴: بررسی Health Check**
```bash
# منتظر بشید 30-60 ثانیه
sleep 30

# بررسی endpointها
curl -s http://pixelstack.test:8080/health | jq .
curl -s http://pixelstack.test:8080/api/health | jq .
```

### **مرحله ۵: بررسی دیتابیس**
```bash
# بررسی PostgreSQL
docker exec test-install_postgres psql -U pixelstack -d pixelstack_db -c "\dt" | head -20

# بررسی users table
docker exec test-install_postgres psql -U pixelstack -d pixelstack_db -c "SELECT email, username, role FROM users;"
```

### **مرحله ۶: بررسی Admin Panel**
```bash
# بررسی صفحه welcome
curl -s http://pixelstack.test:8080/welcome.html | grep -i "congratulations"

# یا با browser باز کنید
xdg-open http://pixelstack.test:8080/welcome.html
```

### **مرحله ۷: بررسی Admin Credentials**
```bash
# از فایل credentials استفاده کنید
ADMIN_EMAIL=$(cat .admin-credentials.json | jq -r '.email')
ADMIN_PASSWORD=$(cat .admin-credentials.json | jq -r '.password')

echo "Admin Email: $ADMIN_EMAIL"
echo "Admin Password: $ADMIN_PASSWORD"
```

### **مرحله ۸: پاکسازی**
```bash
# توقف سرویس‌ها
node /home/matin/Desktop/dev/PixelStack-Enterprise/pixelstart-cli/dist/index.js down

# حذف volumes
docker volume rm test-install_postgres_data test-install_redis_data test-install_minio_data

# حذف دایرکتوری
cd ..
rm -rf test-install
```

## 📊 **معیارهای موفقیت**

### **✅ موفق (Green)**
- همه سرویس‌ها healthy باشن
- دیتابیس‌ها initialize بشن
- کاربر ادمین ساخته بشه
- صفحه welcome نمایش داده بشه
- همه endpointها پاسخ بدن
- CLI health check انجام بده

### **⚠️ هشدار (Yellow)**
- بعضی سرویس‌ها healthy نباشن
- Strapi sync کامل انجام نشه
- SSL certificate issues
- Proxy کار نکنه

### **❌ شکست (Red)**
- سرویس‌ها start نشن
- دیتابیس initialize نشه
- کاربر ادمین ساخته نشه
- CLI crash کنه
- Health check fail بشه

## 🐛 **عیب‌یابی احتمالی**

### **مشکل ۱: PostgreSQL start نمیشه**
```bash
# بررسی logs
docker logs test-install_postgres

# بررسی volume
docker volume inspect test-install_postgres_data

# restart کردن
docker restart test-install_postgres
```

### **مشکل ۲: Strapi sync نمیشه**
```bash
# بررسی Strapi logs
docker logs test-install_strapi

# manual sync
docker exec test-install_strapi npm run strapi content-types:sync -- --force
```

### **مشکل ۳: Health check fail میشه**
```bash
# افزایش timeout
# در کد: timeout در waitForServices از 180000 به 300000 تغییر بدید

# بررسی port conflicts
netstat -tulpn | grep :8080
netstat -tulpn | grep :5432
```

### **مشکل ۴: صفحه welcome نمایش داده نمیشه**
```bash
# بررسی web container
docker logs test-install_web

# بررسی فایل
docker exec test-install_web ls -la /app/packages/web/public/

# ایجاد manual
docker exec test-install_web node /app/scripts/create-welcome-page.js create
```

## 📈 **نتیجه‌گیری**

### **اگر همه تست‌ها pass بشن:**
✅ سیستم end-to-end کار می‌کنه
✅ دیتابیس‌ها درست initialize می‌شن
✅ کاربر اولیه ساخته می‌شه
✅ صفحه خوش‌آمدگویی نمایش داده می‌شه
✅ CLI verification کامل انجام میده

### **اگر بعضی تست‌ها fail بشن:**
⚠️ نیاز به بهبود در اون بخش‌ها داریم
⚠️ ممکنه نیاز به manual intervention باشه
⚠️ باید error handling بهبود پیدا کنه

### **نکات مهم برای production:**
1. **Let's Encrypt** برای SSL واقعی
2. **Backup strategy** برای دیتابیس
3. **Monitoring** برای سرویس‌ها
4. **Log rotation** برای لاگ‌ها
5. **Security hardening** برای production

---

**تست‌ها رو اجرا کن و نتیجه رو گزارش بده!** 🚀