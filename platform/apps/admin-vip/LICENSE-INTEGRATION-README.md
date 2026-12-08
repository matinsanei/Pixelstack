# License Management Integration

## Overview

بخش مدیریت لایسنس در Admin VIP Dashboard که به Operations Center (Rust Gateway) متصل است.

## Features

✅ **Hardware ID Display** - نمایش Hardware ID منحصر به فرد سیستم  
✅ **License Validation** - اعتبارسنجی لایسنس با Operations Center  
✅ **Real-time Status** - نمایش وضعیت فعلی لایسنس  
✅ **Connection Check** - بررسی اتصال به Operations Center  
✅ **Local Storage** - ذخیره‌سازی اطلاعات لایسنس در localStorage  
✅ **Tab Navigation** - تب‌های جداگانه برای Billing و License

## Architecture

```
Frontend (React)
    ↓
    ├─→ LicenseManagement Component
    │   ├─→ GET /status (Hardware ID)
    │   └─→ POST /validate-license
    ↓
Operations Center (Rust - Port 10101)
    ↓
    └─→ Supabase Edge Function
        └─→ Supabase Database (licenses table)
```

## API Endpoints

### 1. Check Health
```bash
GET http://localhost:10101/health
```

**Response:**
```
Operations Service is Healthy
```

### 2. Get Hardware ID
```bash
GET http://localhost:10101/status
```

**Response:**
```json
{
  "id": "88720f2d-0fb3-4c2e-a5e5-f4efeb457343",
  "name": "Default Cluster Monitor",
  "status": "Healthy",
  "version": "0.1.0",
  "last_check": "2026-02-14T21:30:41.560796917Z",
  "metrics": {
    "cpu_usage": 0.5,
    "memory_usage": 0.3
  }
}
```

### 3. Validate License
```bash
POST http://localhost:10101/validate-license
Content-Type: application/json

{
  "license_key": "FULL-DEV",
  "hardware_id": "ed280596b530bcd30e376ff0e445717d351a5599041191e7e02f2b654e14a046"
}
```

**Success Response:**
```json
{
  "valid": true,
  "message": "License is valid"
}
```

**Error Response:**
```json
{
  "valid": false,
  "message": "License is invalid"
}
```

## Component Structure

### LicenseManagement.jsx

**Location:** `src/pages/admin-settings/components/LicenseManagement.jsx`

**Props:** None (standalone component)

**State:**
- `licenseKey` - کلید لایسنس وارد شده
- `hardwareId` - شناسه سخت‌افزاری سیستم
- `validationResult` - نتیجه اعتبارسنجی
- `loading` - وضعیت loading
- `error` - پیام خطا
- `currentLicense` - لایسنس فعلی (از localStorage)

**Functions:**
- `fetchHardwareId()` - دریافت Hardware ID از API
- `loadSavedLicense()` - بارگذاری لایسنس ذخیره شده
- `validateLicense()` - اعتبارسنجی لایسنس
- `removeLicense()` - حذف لایسنس
- `copyHardwareId()` - کپی Hardware ID
- `checkHealth()` - بررسی سلامت Operations Center

## Usage

### 1. Navigation

در صفحه Admin Settings، به تب **Billing** بروید و سپس تب **License Management** را انتخاب کنید.

### 2. View Hardware ID

Hardware ID به صورت خودکار نمایش داده می‌شود. می‌توانید با کلیک روی دکمه "Copy" آن را کپی کنید.

### 3. Activate License

1. کلید لایسنس خود را در فیلد "License Key" وارد کنید
2. روی دکمه "Validate License" کلیک کنید
3. اگر لایسنس معتبر باشد، وضعیت Active نمایش داده می‌شود

### 4. Check Connection

برای بررسی اتصال به Operations Center، روی "Check Connection Status" کلیک کنید.

## LocalStorage Schema

```javascript
{
  "pixelstack_license": {
    "license_key": "FULL-DEV",
    "hardware_id": "ed280596b530bcd30e376ff0e445717d351a5599041191e7e02f2b654e14a046",
    "validated_at": "2026-02-15T10:30:00.000Z",
    "status": "active"
  }
}
```

## Error Handling

### Connection Errors
- ✅ Check if Operations Center is running (`docker ps`)
- ✅ Verify port 10101 is accessible
- ✅ Check Docker container logs

### Validation Errors
- ✅ **"License not found"** - لایسنس در database وجود ندارد
- ✅ **"Hardware ID mismatch"** - لایسنس به hardware دیگری bind شده
- ✅ **"License expired"** - تاریخ انقضا گذشته
- ✅ **"License is inactive"** - لایسنس غیرفعال شده

## Development

### Prerequisites

```bash
# 1. Operations Center باید در حال اجرا باشد
docker ps | grep pixelstack_ops_center

# 2. Frontend dev server
cd platform/apps/admin-vip
npm run dev
```

### Testing

```bash
# Test Operations Center
curl http://localhost:10101/health

# Test License Validation
curl -X POST http://localhost:10101/validate-license \
  -H "Content-Type: application/json" \
  -d '{"license_key": "FULL-DEV", "hardware_id": "test-id"}'
```

## UI Components

### Status Indicators

- 🟢 **Green Badge** - لایسنس فعال و معتبر
- 🔵 **Blue Alert** - اطلاعات Operations Center
- 🟡 **Yellow** - در حال بارگذاری
- 🔴 **Red Alert** - خطا یا validation ناموفق

### Action Buttons

- **Validate License** - اعتبارسنجی لایسنس
- **Remove** - حذف لایسنس فعلی
- **Copy** - کپی Hardware ID
- **Check Connection Status** - بررسی اتصال

## Deployment Notes

### Production Checklist

- [ ] API endpoint را به production URL تغییر دهید
- [ ] HTTPS را فعال کنید
- [ ] Error tracking اضافه کنید (Sentry)
- [ ] Rate limiting را بررسی کنید
- [ ] Audit logs را فعال کنید

### Environment Variables

```env
VITE_OPS_CENTER_URL=http://localhost:10101
VITE_LICENSE_CHECK_INTERVAL=3600000  # 1 hour
```

## Troubleshooting

### Issue: "Failed to connect to Operations Center"

**Solution:**
```bash
# Check if container is running
docker ps | grep pixelstack_ops_center

# Restart container
docker restart pixelstack_ops_center

# Check logs
docker logs pixelstack_ops_center
```

### Issue: "Hardware ID not loading"

**Solution:**
- بررسی کنید که `/status` endpoint کار می‌کند
- Console browser را برای خطاهای CORS بررسی کنید
- Fallback hardware ID استفاده می‌شود

### Issue: "License validation always fails"

**Solution:**
- Hardware ID را بررسی کنید
- لایسنس را در Supabase database چک کنید
- لاگ‌های Edge Function را بررسی کنید

## Future Enhancements

- [ ] Auto-refresh license status
- [ ] License expiry notifications
- [ ] Multi-license management
- [ ] License transfer workflow
- [ ] Offline license validation
- [ ] License analytics dashboard

## Support

برای مشکلات مربوط به لایسنس:
- 📧 Email: support@pixelstack.com
- 📚 Docs: [License Documentation](../rust-gateway/DEPLOYMENT-GUIDE.md)
- 🐛 Issues: GitHub Issues

---

**آخرین آپدیت:** February 15, 2026  
**نسخه:** 1.0.0
