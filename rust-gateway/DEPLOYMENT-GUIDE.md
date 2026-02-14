# PixelStack Enterprise License System - Deployment Guide

## 📋 Overview

سیستم لایسنس enterprise-grade با امکانات:
- ✅ HMAC-SHA256 signature verification
- ✅ Hardware ID binding
- ✅ Audit logging
- ✅ Rate limiting ready
- ✅ Comprehensive error handling
- ✅ Request tracking with UUID

---

## 🚀 Step 1: Setup Supabase Database

### 1.1 اجرای Migration

در Supabase Dashboard:
1. برو به **SQL Editor**
2. محتوای فایل `supabase-migrations.sql` رو کپی کن
3. Execute کن

این کار موارد زیر رو انجام میده:
- جدول `licenses` رو می‌سازه
- جدول `license_validation_logs` برای audit logging
- Index‌های لازم برای performance
- دو لایسنس نمونه (`MATIN-DEV-2026` و `FULL-DEV`)

---

## 🔧 Step 2: Deploy Edge Function

### 2.1 نصب Supabase CLI

```bash
npm install -g supabase
supabase login
```

### 2.2 لینک کردن پروژه

```bash
supabase link --project-ref ecctqsbsofriwgimnwvb
```

### 2.3 ساخت Edge Function

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

# ساخت دایرکتوری function
mkdir -p supabase/functions/super-handler

# کپی کردن کد
cp supabase-edge-function.ts supabase/functions/super-handler/index.ts
```

### 2.4 تنظیم Environment Variables

```bash
supabase secrets set APP_PRIVATE_KEY="your-hardcoded-private-key-here"
```

**⚠️ مهم:** این کلید باید با کلید موجود در [hardware.rs:88](rust-gateway/crates/ops-core/src/hardware.rs#L88) یکسان باشه.

### 2.5 Deploy کردن

```bash
supabase functions deploy super-handler
```

---

## 🧪 Step 3: Testing

### 3.1 تست مستقیم با curl

```bash
curl -X POST 'https://ecctqsbsofriwgimnwvb.supabase.co/functions/v1/super-handler' \
  -H "apikey: YOUR_ANON_KEY" \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "license_key": "FULL-DEV",
    "hardware_id": "ed280596b530bcd30e376ff0e445717d351a5599041191e7e02f2b654e14a046"
  }'
```

پاسخ موفق:
```json
{
  "status": "valid",
  "signature": "5d1f0377b705d016e085079b70575f2ff1626d80d30f0639fe6243b50ef9a472",
  "expires_at": "2035-02-02T20:23:02",
  "request_id": "550e8400-e29b-41d4-a716-446655440000"
}
```

### 3.2 تست با Operations Center

```bash
# از طریق CLI
cargo run --release --bin ops-cli validate-license -- "FULL-DEV" "https://ecctqsbsofriwgimnwvb.supabase.co/functions/v1/super-handler"

# از طریق API
curl -X POST http://localhost:10101/validate-license \
  -H "Content-Type: application/json" \
  -d '{
    "license_key": "FULL-DEV",
    "hardware_id": "ed280596b530bcd30e376ff0e445717d351a5599041191e7e02f2b654e14a046"
  }'
```

---

## 📊 Step 4: Monitoring & Audit

### 4.1 مشاهده لاگ‌های Validation

در Supabase Dashboard > SQL Editor:

```sql
-- آخرین تلاش‌های validation
SELECT 
    request_id,
    license_key,
    hardware_id,
    success,
    error_message,
    ip_address,
    created_at
FROM license_validation_logs 
ORDER BY created_at DESC 
LIMIT 50;
```

### 4.2 آمار لایسنس‌ها

```sql
SELECT 
    license_key,
    COUNT(*) as total_attempts,
    SUM(CASE WHEN success THEN 1 ELSE 0 END) as successful,
    SUM(CASE WHEN NOT success THEN 1 ELSE 0 END) as failed,
    MAX(created_at) as last_attempt
FROM license_validation_logs
GROUP BY license_key
ORDER BY total_attempts DESC;
```

### 4.3 مشاهده لاگ‌های Edge Function

```bash
supabase functions logs super-handler
```

---

## 🔐 Security Best Practices

### Environment Variables

در production حتما موارد زیر رو تنظیم کن:

```bash
# Private key برای HMAC (باید با Rust code یکسان باشه)
supabase secrets set APP_PRIVATE_KEY="your-super-secret-key-minimum-32-chars"

# اگر rate limiting می‌خوای
supabase secrets set RATE_LIMIT_PER_MINUTE="10"
```

### Hardware ID Binding

- اولین بار که لایسنس validate میشه، hardware_id ذخیره میشه
- بعد از اون، فقط همون hardware_id میتونه از لایسنس استفاده کنه
- برای unbind کردن، باید hardware_id رو از database null کنی

### Signature Verification

کد Rust و Edge Function هر دو از HMAC-SHA256 استفاده می‌کنند:
- **Message format:** `license_key + hardware_id + expires_at`
- **Algorithm:** HMAC-SHA256
- **Key:** `APP_PRIVATE_KEY`

---

## 📝 Managing Licenses

### ساخت لایسنس جدید

```sql
INSERT INTO licenses (
    license_key, 
    is_active, 
    expiry_date, 
    license_type,
    max_activations
) VALUES (
    'ENTERPRISE-2026-XYZ',
    true,
    '2027-12-31 23:59:59+00',
    'ENTERPRISE',
    5  -- اجازه 5 activation
);
```

### غیرفعال کردن لایسنس

```sql
UPDATE licenses 
SET is_active = false 
WHERE license_key = 'SOME-LICENSE-KEY';
```

### Unbind کردن Hardware

```sql
UPDATE licenses 
SET hardware_id = NULL,
    activated_at = NULL 
WHERE license_key = 'SOME-LICENSE-KEY';
```

### تمدید لایسنس

```sql
UPDATE licenses 
SET expiry_date = '2030-12-31 23:59:59+00'
WHERE license_key = 'SOME-LICENSE-KEY';
```

---

## 🐛 Troubleshooting

### مشکل: "Hardware ID mismatch"

**علت:** لایسنس قبلاً به یک hardware دیگه bind شده

**حل:**
```sql
-- ببین کدوم hardware_id ثبت شده
SELECT hardware_id FROM licenses WHERE license_key = 'YOUR-KEY';

-- اگر می‌خوای unbind کنی
UPDATE licenses SET hardware_id = NULL WHERE license_key = 'YOUR-KEY';
```

### مشکل: "License expired"

**حل:**
```sql
-- تمدید تاریخ
UPDATE licenses 
SET expiry_date = '2030-12-31 23:59:59+00'
WHERE license_key = 'YOUR-KEY';
```

### مشکل: Signature mismatch در Rust

**علت:** Private key در Edge Function و Rust code یکسان نیست

**حل:**
1. چک کن که `APP_PRIVATE_KEY` در Supabase secrets درست تنظیم شده
2. چک کن که [hardware.rs:88](rust-gateway/crates/ops-core/src/hardware.rs#L88) همون key رو داره
3. Edge function رو دوباره deploy کن

---

## 📈 Performance Tips

1. **Indexes:** همه index‌های لازم در migration ساخته شدن
2. **Connection Pooling:** Supabase به صورت خودکار handle می‌کنه
3. **Caching:** می‌تونی Redis اضافه کنی برای cache کردن valid licenses
4. **Rate Limiting:** می‌تونی از Supabase Edge Functions rate limiting استفاده کنی

---

## 🔄 Rebuild & Redeploy Rust Service

بعد از هر تغییر در کد:

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

# کامپایل
cargo build --release

# ساخت ایمیج
docker build -t pixelstack-ops-center .

# اجرای کانتینر
docker stop pixelstack_ops_center 2>/dev/null || true
docker rm pixelstack_ops_center 2>/dev/null || true

docker run -d \
  --name pixelstack_ops_center \
  -p 10101:10101 \
  -e SUPABASE_LICENSE_URL="https://ecctqsbsofriwgimnwvb.supabase.co/functions/v1/super-handler" \
  -e SUPABASE_ANON_KEY="YOUR_ANON_KEY" \
  --health-cmd="curl -f http://localhost:10101/health || exit 1" \
  --health-interval=30s \
  --health-timeout=10s \
  --health-retries=3 \
  pixelstack-ops-center
```

---

## ✅ Final Checklist

- [ ] Migration در Supabase اجرا شده
- [ ] Edge Function deploy شده
- [ ] `APP_PRIVATE_KEY` تنظیم شده
- [ ] Rust service کامپایل و اجرا شده
- [ ] تست با curl موفق بوده
- [ ] تست با Operations Center موفق بوده
- [ ] Audit logs کار می‌کنند

---

**🎉 تبریک! سیستم لایسنس enterprise شما آماده است!**
