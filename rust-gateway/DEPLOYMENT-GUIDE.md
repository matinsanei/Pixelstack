# PixelStack Enterprise License System – Deployment Guide

## 📋 Overview

This document describes the deployment and operational setup of the **PixelStack Enterprise License Validation System**.

Key capabilities of the system include:

- ✅ **HMAC‑SHA256 signature verification** for tamper‑proof validation responses  
- ✅ **Hardware ID binding** to restrict license usage to authorized devices  
- ✅ **Comprehensive audit logging** for all validation attempts  
- ✅ **Rate‑limiting ready architecture** for abuse protection  
- ✅ **Robust error handling** with structured responses  
- ✅ **Request tracing with UUID identifiers** for observability and debugging  

---

# 🚀 Step 1: Setup Supabase Database

## 1.1 Run the Database Migration

In the **Supabase Dashboard**:

1. Navigate to **SQL Editor**
2. Copy the contents of the file `supabase-migrations.sql`
3. Execute the script

This migration performs the following tasks:

- Creates the **`licenses`** table for license storage
- Creates **`license_validation_logs`** for audit and validation tracking
- Adds **performance indexes** required for high‑volume validation requests
- Inserts **two example licenses** for testing:
  - `MATIN-DEV-2026`
  - `FULL-DEV`

---

# 🔧 Step 2: Deploy the Edge Function

## 2.1 Install Supabase CLI

```bash
npm install -g supabase
supabase login
```

---

## 2.2 Link the Project

```bash
supabase link --project-ref ecctqsbsofriwgimnwvb
```

This command associates the local project with the Supabase backend.

---

## 2.3 Create the Edge Function

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

# Create function directory
mkdir -p supabase/functions/super-handler

# Copy implementation
cp supabase-edge-function.ts supabase/functions/super-handler/index.ts
```

---

## 2.4 Configure Environment Variables

```bash
supabase secrets set APP_PRIVATE_KEY="your-hardcoded-private-key-here"
```

⚠️ **Important**

The value of `APP_PRIVATE_KEY` **must match** the key defined in:

```
rust-gateway/crates/ops-core/src/hardware.rs (line 88)
```

Any mismatch will cause **signature verification failures**.

---

## 2.5 Deploy the Function

```bash
supabase functions deploy super-handler
```

After deployment, the validation endpoint will be available at:

```
https://<project-id>.supabase.co/functions/v1/super-handler
```

---

# 🧪 Step 3: Testing

## 3.1 Direct Test Using curl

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

Successful response example:

```json
{
  "status": "valid",
  "signature": "5d1f0377b705d016e085079b70575f2ff1626d80d30f0639fe6243b50ef9a472",
  "expires_at": "2035-02-02T20:23:02",
  "request_id": "550e8400-e29b-41d4-a716-446655440000"
}
```

---

## 3.2 Testing via Operations Center

### CLI

```bash
cargo run --release --bin ops-cli validate-license -- "FULL-DEV" "https://ecctqsbsofriwgimnwvb.supabase.co/functions/v1/super-handler"
```

### API

```bash
curl -X POST http://localhost:10101/validate-license \
  -H "Content-Type: application/json" \
  -d '{
    "license_key": "FULL-DEV",
    "hardware_id": "ed280596b530bcd30e376ff0e445717d351a5599041191e7e02f2b654e14a046"
  }'
```

---

# 📊 Step 4: Monitoring & Audit

## 4.1 View Validation Logs

Open **Supabase Dashboard → SQL Editor** and run:

```sql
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

This query displays the **most recent license validation attempts**.

---

## 4.2 License Usage Statistics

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

This provides an overview of **license usage patterns and failure rates**.

---

## 4.3 View Edge Function Logs

```bash
supabase functions logs super-handler
```

Useful for diagnosing runtime issues or validation failures.

---

# 🔐 Security Best Practices

## Environment Variables

In production environments, configure the following secrets:

```bash
supabase secrets set APP_PRIVATE_KEY="your-super-secret-key-minimum-32-chars"
supabase secrets set RATE_LIMIT_PER_MINUTE="10"
```

`APP_PRIVATE_KEY` must be:

- **at least 32 characters**
- **identical across all services performing signature validation**

---

## Hardware ID Binding

The system enforces **device binding**:

- On the **first successful validation**, the `hardware_id` is stored
- All subsequent validations must originate from the **same hardware ID**
- To reassign a license, the hardware binding must be cleared manually

---

## Signature Verification

Both the **Rust service** and the **Edge Function** generate signatures using:

- **Algorithm:** HMAC‑SHA256
- **Message format:**

```
license_key + hardware_id + expires_at
```

- **Key:** `APP_PRIVATE_KEY`

This ensures responses **cannot be forged or modified**.

---

# 📝 Managing Licenses

## Create a New License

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
    5
);
```

---

## Disable a License

```sql
UPDATE licenses 
SET is_active = false 
WHERE license_key = 'SOME-LICENSE-KEY';
```

---

## Remove Hardware Binding

```sql
UPDATE licenses 
SET hardware_id = NULL,
    activated_at = NULL 
WHERE license_key = 'SOME-LICENSE-KEY';
```

---

## Extend License Expiration

```sql
UPDATE licenses 
SET expiry_date = '2030-12-31 23:59:59+00'
WHERE license_key = 'SOME-LICENSE-KEY';
```

---

# 🐛 Troubleshooting

## Hardware ID Mismatch

Cause:

The license has already been bound to another device.

Check stored hardware ID:

```sql
SELECT hardware_id FROM licenses WHERE license_key = 'YOUR-KEY';
```

Unbind the license if required:

```sql
UPDATE licenses SET hardware_id = NULL WHERE license_key = 'YOUR-KEY';
```

---

## License Expired

Extend expiration date:

```sql
UPDATE licenses 
SET expiry_date = '2030-12-31 23:59:59+00'
WHERE license_key = 'YOUR-KEY';
```

---

## Signature Verification Failure (Rust)

Cause:

`APP_PRIVATE_KEY` differs between the **Edge Function** and the **Rust service**.

Resolution:

1. Verify the secret in Supabase:

```bash
supabase secrets list
```

2. Ensure it matches the key defined in:

```
rust-gateway/crates/ops-core/src/hardware.rs
```

3. Redeploy the Edge Function:

```bash
supabase functions deploy super-handler
```

---

# 📈 Performance Recommendations

1. **Indexes**  
   All required indexes are created during migration.

2. **Connection Pooling**  
   Managed automatically by Supabase infrastructure.

3. **Caching Layer (Optional)**  
   A Redis cache can significantly reduce validation latency for frequently validated licenses.

4. **Rate Limiting**  
   Implement rate limiting in Edge Functions or upstream API gateway.

---

# 🔄 Rebuild & Redeploy Rust Service

After modifying the Rust code:

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

cargo build --release

docker build -t pixelstack-ops-center .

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

# ✅ Final Deployment Checklist

- [ ] Database migration executed successfully  
- [ ] Edge Function deployed  
- [ ] `APP_PRIVATE_KEY` configured correctly  
- [ ] Rust service compiled and running  
- [ ] Direct curl validation successful  
- [ ] Operations Center validation successful  
- [ ] Audit logging verified  

---

✅ **Congratulations — your PixelStack Enterprise License System is now fully operational.**

