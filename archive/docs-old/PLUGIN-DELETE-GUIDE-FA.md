# راهنمای حذف پلاگین - Artemis Plugin System

## ✅ قابلیت جدید: حذف پلاگین از Dashboard

حالا می‌تونی پلاگین‌ها رو مستقیم از Plugin Hub حذف کنی!

### از UI (توصیه می‌شه)

1. برو به: `http://artemis.pixelstack.cloud/plugins`
2. پلاگینی که می‌خوای حذف کنی رو پیدا کن
3. روی دکمه قرمز **Delete** (با آیکون ❌) کلیک کن
4. تایید کن که می‌خوای حذف کنی
5. پلاگین از لیست حذف میشه

### از API

```bash
curl -X DELETE http://localhost:3100/api/plugins/renderwithrouter
```

**نتیجه:**
```json
{
  "success": true,
  "message": "Plugin deleted successfully"
}
```

## 🔄 چه اتفاقی می‌افته؟

وقتی یک پلاگین رو حذف می‌کنی:

```
1. Frontend → DELETE /api/plugins/:pluginId
       ↓
2. Backend checks plugin exists
       ↓
3. Unregister from plugin-registry
   └─ Remove from Map (in-memory)
   └─ Remove from registry.json (disk)
       ↓
4. Delete physical files
   └─ rm -rf /app/plugins/[pluginId]/
       ↓
5. Refresh hot-watcher cache
   └─ Rescan /app/plugins/
   └─ Update Redis cache
       ↓
6. WebSocket notification
   └─ Event: 'plugin:deleted'
   └─ Frontend updates UI
       ↓
7. Plugin removed from Plugin Hub ✅
```

## 📋 دکمه‌های Plugin Card

هر کارت پلاگین حالا 4 دکمه داره:

| دکمه | آیکون | عملکرد |
|------|-------|--------|
| **Manage** | ⚙️ | باز کردن تنظیمات پلاگین |
| **Enable/Disable** | ⚡ | فعال/غیرفعال کردن پلاگین |
| **Delete** | ❌ | حذف کامل پلاگین |
| **Export** | 📥 | Export به فایل .artemis-plugin |

## ⚠️ نکات مهم

### 1. حذف برگشت‌ناپذیره

وقتی پلاگین رو حذف می‌کنی:
- ✅ از Registry حذف میشه
- ✅ فایل‌های فیزیکی پاک میشن
- ✅ از Cache پاک میشه
- ❌ قابل بازگردانی نیست (مگه backup داشته باشی)

### 2. چک کردن Instance ها

قبل از حذف، سیستم چک می‌کنه که آیا پلاگین در حال استفاده هست:

```typescript
// در plugin-registry.service.ts
const instances = Array.from(this.instances.values()).filter(
  i => i.pluginId === pluginId
);

if (instances.length > 0) {
  throw new Error(`Cannot delete plugin: ${instances.length} instances are using it`);
}
```

**یعنی:** اگه پلاگین رو در پروژه‌ای نصب کردی (instance ساختی)، اول باید instance رو uninstall کنی.

### 3. فقط Local Plugins

فعلاً فقط پلاگین‌های local (که خودت آپلود کردی) رو می‌تونی حذف کنی.

پلاگین‌های NPM یا GitHub رو نمی‌تونی حذف کنی (چون از منبع خارجی هستن).

## 🧪 تست کردن

### مرحله 1: آپلود یک پلاگین تست

```bash
# ساخت یک کامپوننت ساده
cat > TestComponent.tsx << 'EOF'
import React from 'react';

export default function TestComponent({ message = "Hello" }) {
  return <div>{message}</div>;
}
EOF

# آپلود
curl -X POST http://localhost:3100/api/plugins/upload \
  -F "file=@TestComponent.tsx"
```

### مرحله 2: بررسی که اضافه شده

```bash
curl http://localhost:3100/api/plugins/live-registry | grep testcomponent
```

### مرحله 3: حذف از UI

1. برو به Plugin Hub
2. پلاگین `testcomponent` رو پیدا کن
3. روی دکمه Delete کلیک کن
4. تایید کن

### مرحله 4: بررسی که حذف شده

```bash
# چک کن که از API حذف شده
curl http://localhost:3100/api/plugins/testcomponent
# باید بگه: {"error":"Plugin not found"}

# چک کن که فایل‌ها پاک شدن
docker compose exec artemis-api ls /app/plugins/
# نباید testcomponent رو ببینی
```

## 🔧 Troubleshooting

### مشکل 1: دکمه Delete کار نمی‌کنه

**علت:** Frontend کد قدیمی داره

**راه حل:**
```bash
# Clear browser cache
# یا
# Hard refresh: Ctrl+Shift+R (Windows/Linux) یا Cmd+Shift+R (Mac)
```

### مشکل 2: خطای "Plugin has active instances"

**علت:** پلاگین در حال استفاده است

**راه حل:**
```bash
# لیست instance ها
curl http://localhost:3100/api/plugins/instances/[projectId]

# حذف instance
curl -X DELETE http://localhost:3100/api/plugins/install/[instanceId]

# حالا می‌تونی پلاگین رو حذف کنی
curl -X DELETE http://localhost:3100/api/plugins/[pluginId]
```

### مشکل 3: فایل‌ها پاک نمیشن

**علت:** Permission issue در Docker

**راه حل:**
```bash
# حذف دستی از داخل container
docker compose exec artemis-api rm -rf /app/plugins/[pluginId]

# Refresh registry
curl -X POST http://localhost:3100/api/plugins/refresh-registry
```

## 📊 مقایسه: قبل و بعد

### قبل (بدون قابلیت حذف)

```
❌ نمی‌تونستی پلاگین حذف کنی
❌ باید دستی از Docker پاک می‌کردی
❌ باید registry رو دستی refresh می‌کردی
❌ UI update نمی‌شد
```

### بعد (با قابلیت حذف)

```
✅ یک کلیک در UI
✅ خودکار از Registry حذف میشه
✅ خودکار فایل‌ها پاک میشن
✅ خودکار Cache refresh میشه
✅ خودکار UI update میشه
```

## 🎯 خلاصه

حالا سیستم پلاگین Artemis یک **CRUD کامل** داره:

- ✅ **Create**: آپلود کامپوننت → تبدیل به پلاگین
- ✅ **Read**: مشاهده لیست پلاگین‌ها در Plugin Hub
- ✅ **Update**: Enable/Disable و تنظیمات
- ✅ **Delete**: حذف کامل با یک کلیک

**یک Plugin Manager کامل! 🚀**
