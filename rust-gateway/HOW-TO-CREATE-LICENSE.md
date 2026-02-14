# 🎫 راهنمای ساخت لایسنس جدید

## 🚀 3 روش برای ساخت لایسنس

### روش 1️⃣: از Supabase Dashboard (ساده‌ترین)

1. برو به: https://supabase.com/dashboard/project/ecctqsbsofriwgimnwvb/editor
2. کلیک روی **SQL Editor**
3. فایل `CREATE-LICENSE-GUIDE.sql` رو باز کن
4. یکی از templateهای آماده رو کپی کن
5. مقادیر رو تغییر بده:
   ```sql
   INSERT INTO licenses (
       license_key,        -- 'MYKEY-2026'
       is_active,          -- true
       expiry_date,        -- '2027-12-31 23:59:59+00'
       license_type,       -- 'DEV' یا 'PRODUCTION' یا 'ENTERPRISE'
       max_activations,    -- 1
       metadata            -- '{"owner": "Matin"}'::jsonb
   ) VALUES (
       'MATIN-STUDIO-2026',
       true,
       '2027-12-31 23:59:59+00',
       'DEV',
       1,
       '{"owner": "Matin", "project": "MyApp"}'::jsonb
   );
   ```
6. دکمه **Run** رو بزن

✅ **تمام!** لایسنست آماده است.

---

### روش 2️⃣: از Terminal با اسکریپت (سریع‌ترین)

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

# اجازه اجرا بده
chmod +x create-license.sh

# ساخت لایسنس DEV ساده
./create-license.sh

# ساخت لایسنس با کلید دلخواه
./create-license.sh --key MATIN-2026 --type DEV --days 365

# ساخت لایسنس TRIAL برای مشتری
./create-license.sh --type TRIAL --days 30 --customer "John Doe"

# ساخت لایسنس ENTERPRISE با 10 activation
./create-license.sh --type ENTERPRISE --max-activations 10 --customer "Big Corp"
```

**خروجی:**
```
╔═══════════════════════════════════════════════════╗
║   🎫 PixelStack License Generator                ║
║   Create new licenses for your customers         ║
╚═══════════════════════════════════════════════════╝

Generated license key: DEV-20260215-A3F2B1

Creating license...
License Key: DEV-20260215-A3F2B1
Type: DEV
Expiry: 2027-02-15 10:30:00+00
Max Activations: 1

✓ License created successfully!

You can now use this license key:
DEV-20260215-A3F2B1
```

---

### روش 3️⃣: از Supabase CLI (حرفه‌ای‌ترین)

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

# ساخت لایسنس با SQL مستقیم
npx supabase db execute <<SQL
INSERT INTO licenses (
    license_key,
    is_active,
    expiry_date,
    license_type,
    max_activations,
    metadata
) VALUES (
    'CUSTOM-2026-$(openssl rand -hex 3 | tr '[:lower:]' '[:upper:]')',
    true,
    NOW() + INTERVAL '365 days',
    'DEV',
    1,
    '{"created_by": "cli", "date": "$(date -u +%Y-%m-%d)"}'::jsonb
) RETURNING license_key, expiry_date;
SQL
```

---

## 📝 Template‌های آماده

### 🔧 لایسنس DEV (برای خودت)
```sql
INSERT INTO licenses (license_key, is_active, expiry_date, license_type, max_activations, metadata)
VALUES (
    'MATIN-DEV-2026',
    true,
    '2027-12-31 23:59:59+00',
    'DEV',
    1,
    '{"owner": "Matin", "environment": "development"}'::jsonb
);
```

### ⏰ لایسنس TRIAL (30 روزه)
```sql
INSERT INTO licenses (license_key, is_active, expiry_date, license_type, metadata)
VALUES (
    'TRIAL-' || to_char(NOW(), 'YYYYMMDD') || '-' || floor(random() * 1000)::text,
    true,
    NOW() + INTERVAL '30 days',
    'TRIAL',
    '{"type": "trial", "created_at": "' || NOW()::text || '"}'::jsonb
) RETURNING license_key;
```

### 🏢 لایسنس PRODUCTION (برای مشتری)
```sql
INSERT INTO licenses (license_key, is_active, expiry_date, license_type, metadata)
VALUES (
    'CUSTOMER-PROD-ABC123',
    true,
    '2027-06-30 23:59:59+00',
    'PRODUCTION',
    '{"customer": "Company XYZ", "plan": "Professional"}'::jsonb
);
```

### 🚀 لایسنس ENTERPRISE (چند دستگاه)
```sql
INSERT INTO licenses (license_key, is_active, expiry_date, license_type, max_activations, metadata)
VALUES (
    'ENTERPRISE-2026-XYZ',
    true,
    '2028-12-31 23:59:59+00',
    'ENTERPRISE',
    10,  -- 10 دستگاه
    '{"customer": "Big Corp", "features": ["full_access", "priority_support"]}'::jsonb
);
```

---

## 🔍 Query‌های کاربردی

### مشاهده تمام لایسنس‌ها
```sql
SELECT 
    license_key,
    license_type,
    is_active,
    hardware_id,
    expiry_date,
    activated_at
FROM licenses 
ORDER BY created_at DESC;
```

### لایسنس‌های فعال
```sql
SELECT license_key, license_type, expiry_date
FROM licenses 
WHERE is_active = true AND expiry_date > NOW();
```

### لایسنس‌های منقضی شده
```sql
SELECT license_key, expiry_date
FROM licenses 
WHERE expiry_date < NOW();
```

### لایسنس‌هایی که activate نشدن
```sql
SELECT license_key, created_at
FROM licenses 
WHERE hardware_id IS NULL;
```

---

## 🛠️ مدیریت لایسنس‌ها

### تمدید لایسنس
```sql
UPDATE licenses 
SET expiry_date = '2028-12-31 23:59:59+00'
WHERE license_key = 'YOUR-LICENSE-KEY';
```

### غیرفعال کردن
```sql
UPDATE licenses 
SET is_active = false 
WHERE license_key = 'YOUR-LICENSE-KEY';
```

### Unbind کردن (برای transfer)
```sql
UPDATE licenses 
SET hardware_id = NULL, activated_at = NULL
WHERE license_key = 'YOUR-LICENSE-KEY';
```

### حذف لایسنس
```sql
DELETE FROM licenses 
WHERE license_key = 'YOUR-LICENSE-KEY';
```

---

## 🧪 تست لایسنس

### از Terminal
```bash
curl -X POST http://localhost:10101/validate-license \
  -H 'Content-Type: application/json' \
  -d '{
    "license_key": "YOUR-LICENSE-KEY",
    "hardware_id": "test-hardware-id"
  }'
```

### از Frontend
1. برو به: http://localhost:3000/admin-settings
2. تب **Billing** → **License Management**
3. لایسنس رو وارد کن
4. کلیک روی **Validate License**

---

## 📊 آمار و گزارش

### تعداد لایسنس‌ها به تفکیک نوع
```sql
SELECT 
    license_type,
    COUNT(*) as total,
    SUM(CASE WHEN is_active THEN 1 ELSE 0 END) as active,
    SUM(CASE WHEN hardware_id IS NOT NULL THEN 1 ELSE 0 END) as activated
FROM licenses
GROUP BY license_type;
```

### آخرین validation‌ها
```sql
SELECT 
    license_key,
    success,
    error_message,
    created_at
FROM license_validation_logs 
ORDER BY created_at DESC 
LIMIT 20;
```

### نرخ موفقیت validation
```sql
SELECT 
    DATE(created_at) as date,
    COUNT(*) as total,
    SUM(CASE WHEN success THEN 1 ELSE 0 END) as successful,
    ROUND(100.0 * SUM(CASE WHEN success THEN 1 ELSE 0 END) / COUNT(*), 2) as success_rate
FROM license_validation_logs
WHERE created_at > NOW() - INTERVAL '7 days'
GROUP BY DATE(created_at)
ORDER BY date DESC;
```

---

## 💡 نکات مهم

### ✅ فرمت کلید لایسنس
- باید **منحصر به فرد** باشه
- توصیه: `PREFIX-DATE-RANDOM`
- مثال: `MATIN-20260215-ABC123`

### ✅ تاریخ انقضا
- همیشه UTC timezone استفاده کن: `+00`
- Format: `YYYY-MM-DD HH:MI:SS+00`
- مثال: `2027-12-31 23:59:59+00`

### ✅ انواع لایسنس
- **DEV**: برای توسعه
- **TRIAL**: نسخه آزمایشی (معمولاً 30 روز)
- **PRODUCTION**: محیط production
- **ENTERPRISE**: سازمان‌های بزرگ

### ✅ Hardware Binding
- اولین validation → hardware_id ذخیره می‌شه
- بعدش فقط همون hardware میتونه استفاده کنه
- برای transfer باید `hardware_id = NULL` کنی

---

## 🎯 مثال‌های عملی

### مثال 1: لایسنس برای خودت
```bash
./create-license.sh --key MATIN-STUDIO-2026 --type DEV --days 365
```

### مثال 2: لایسنس Trial برای مشتری
```bash
./create-license.sh --type TRIAL --days 30 --customer "John Doe"
```

### مثال 3: لایسنس Enterprise
```bash
./create-license.sh --key BIGCORP-2026 --type ENTERPRISE --max-activations 10 --days 730 --customer "Big Corporation"
```

### مثال 4: Bulk generation (10 لایسنس trial)
```sql
INSERT INTO licenses (license_key, is_active, expiry_date, license_type, metadata)
SELECT 
    'TRIAL-' || to_char(NOW(), 'YYYYMMDD') || '-' || LPAD(generate_series::text, 4, '0'),
    true,
    NOW() + INTERVAL '30 days',
    'TRIAL',
    ('{"batch": "trial_batch_001"}')::jsonb
FROM generate_series(1, 10)
RETURNING license_key;
```

---

## ❓ سوالات متداول

**Q: چطور لایسنس رو test کنم؟**
```bash
curl -X POST http://localhost:10101/validate-license \
  -H 'Content-Type: application/json' \
  -d '{"license_key": "YOUR-KEY", "hardware_id": "test"}'
```

**Q: چطور ببینم چند لایسنس دارم؟**
```sql
SELECT COUNT(*) FROM licenses;
```

**Q: چطور لایسنس منقضی شده رو تمدید کنم؟**
```sql
UPDATE licenses 
SET expiry_date = NOW() + INTERVAL '1 year'
WHERE license_key = 'YOUR-KEY';
```

**Q: چطور لایسنس رو unbind کنم؟**
```sql
UPDATE licenses 
SET hardware_id = NULL, activated_at = NULL
WHERE license_key = 'YOUR-KEY';
```

---

**🎉 حالا آماده‌ای که لایسنس بسازی و مدیریتشون کنی!**
