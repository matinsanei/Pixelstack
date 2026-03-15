# 🎫 License Creation Guide

## 🚀 Available Methods for Creating a License

### Method 1️⃣: Using the Supabase Dashboard (Simplest)

1. Navigate to:  
   https://supabase.com/dashboard/project/ecctqsbsofriwgimnwvb/editor
2. Open **SQL Editor**
3. Open the file `CREATE-LICENSE-GUIDE.sql`
4. Copy one of the provided templates
5. Update the required fields:

```sql
INSERT INTO licenses (
    license_key,        -- Unique license identifier (e.g., 'MYKEY-2026')
    is_active,          -- Activation status (true = active)
    expiry_date,        -- License expiration timestamp
    license_type,       -- 'DEV', 'PRODUCTION', or 'ENTERPRISE'
    max_activations,    -- Maximum number of allowed device activations
    metadata            -- Additional structured metadata stored as JSONB
) VALUES (
    'MATIN-STUDIO-2026',
    true,
    '2027-12-31 23:59:59+00',
    'DEV',
    1,
    '{"owner": "Matin", "project": "MyApp"}'::jsonb
);
```

6. Click **Run**

✅ The license will be created immediately.

---

# Method 2️⃣: Using the Terminal Script (Fastest)

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

# Grant execution permission
chmod +x create-license.sh

# Create a simple DEV license
./create-license.sh

# Create a license with a custom key
./create-license.sh --key MATIN-2026 --type DEV --days 365

# Generate a TRIAL license for a customer
./create-license.sh --type TRIAL --days 30 --customer "John Doe"

# Create an ENTERPRISE license with 10 activations
./create-license.sh --type ENTERPRISE --max-activations 10 --customer "Big Corp"
```

Example Output:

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

# Method 3️⃣: Using Supabase CLI (Advanced / Automated)

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise/rust-gateway

# Create a license using direct SQL execution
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

# 📝 Ready‑to‑Use Templates

## 🔧 DEV License (Internal Development)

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

## ⏰ TRIAL License (30‑Day Evaluation)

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

## 🏢 PRODUCTION License (Customer Deployment)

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

## 🚀 ENTERPRISE License (Multi‑Device)

```sql
INSERT INTO licenses (license_key, is_active, expiry_date, license_type, max_activations, metadata)
VALUES (
    'ENTERPRISE-2026-XYZ',
    true,
    '2028-12-31 23:59:59+00',
    'ENTERPRISE',
    10,
    '{"customer": "Big Corp", "features": ["full_access", "priority_support"]}'::jsonb
);
```

---

# 🔍 Useful Queries

## List All Licenses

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

## Active Licenses

```sql
SELECT license_key, license_type, expiry_date
FROM licenses 
WHERE is_active = true AND expiry_date > NOW();
```

## Expired Licenses

```sql
SELECT license_key, expiry_date
FROM licenses 
WHERE expiry_date < NOW();
```

## Licenses Not Yet Activated

```sql
SELECT license_key, created_at
FROM licenses 
WHERE hardware_id IS NULL;
```

---

# 🛠 License Management

## Extend License Expiration

```sql
UPDATE licenses 
SET expiry_date = '2028-12-31 23:59:59+00'
WHERE license_key = 'YOUR-LICENSE-KEY';
```

## Deactivate License

```sql
UPDATE licenses 
SET is_active = false 
WHERE license_key = 'YOUR-LICENSE-KEY';
```

## Unbind Hardware (License Transfer)

```sql
UPDATE licenses 
SET hardware_id = NULL, activated_at = NULL
WHERE license_key = 'YOUR-LICENSE-KEY';
```

## Delete License

```sql
DELETE FROM licenses 
WHERE license_key = 'YOUR-LICENSE-KEY';
```

---

# 🧪 License Validation Testing

## Using Terminal

```bash
curl -X POST http://localhost:10101/validate-license \
  -H 'Content-Type: application/json' \
  -d '{
    "license_key": "YOUR-LICENSE-KEY",
    "hardware_id": "test-hardware-id"
  }'
```

## Using the Admin UI

1. Navigate to:  
   http://localhost:3000/admin-settings
2. Open **Billing → License Management**
3. Enter the license key
4. Click **Validate License**

---

# 📊 Reporting and Analytics

## License Distribution by Type

```sql
SELECT 
    license_type,
    COUNT(*) as total,
    SUM(CASE WHEN is_active THEN 1 ELSE 0 END) as active,
    SUM(CASE WHEN hardware_id IS NOT NULL THEN 1 ELSE 0 END) as activated
FROM licenses
GROUP BY license_type;
```

## Recent Validation Attempts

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

## Validation Success Rate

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

# 💡 Best Practices

## License Key Format

- Must be **globally unique**
- Recommended pattern:  

```
PREFIX-DATE-RANDOM
```

Example:

```
MATIN-20260215-ABC123
```

---

## Expiration Date

Always store timestamps in **UTC timezone**.

Format:

```
YYYY-MM-DD HH:MI:SS+00
```

Example:

```
2027-12-31 23:59:59+00
```

---

## License Types

DEV → Internal development usage  
TRIAL → Time‑limited evaluation (typically 30 days)  
PRODUCTION → Standard production deployment  
ENTERPRISE → Multi‑device or organization‑wide license

---

## Hardware Binding

- On the first successful validation, the `hardware_id` is stored.
- Future validations must originate from the same hardware.
- To transfer a license to another device, reset the binding:

```
hardware_id = NULL
```

---

# 🎯 Practical Examples

### Personal Development License

```bash
./create-license.sh --key MATIN-STUDIO-2026 --type DEV --days 365
```

### Trial License for Customer

```bash
./create-license.sh --type TRIAL --days 30 --customer "John Doe"
```

### Enterprise License

```bash
./create-license.sh --key BIGCORP-2026 --type ENTERPRISE --max-activations 10 --days 730 --customer "Big Corporation"
```

### Bulk Generation (10 Trial Licenses)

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

# ❓ FAQ

**How can I test a license?**

```bash
curl -X POST http://localhost:10101/validate-license \
  -H 'Content-Type: application/json' \
  -d '{"license_key": "YOUR-KEY", "hardware_id": "test"}'
```

**How can I count all licenses?**

```sql
SELECT COUNT(*) FROM licenses;
```

**How can I extend an expired license?**

```sql
UPDATE licenses 
SET expiry_date = NOW() + INTERVAL '1 year'
WHERE license_key = 'YOUR-KEY';
```

**How can I unbind a license from hardware?**

```sql
UPDATE licenses 
SET hardware_id = NULL, activated_at = NULL
WHERE license_key = 'YOUR-KEY';
```

---

🎉 Your license management workflow is now fully operational.
