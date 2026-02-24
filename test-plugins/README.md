# Test Plugins - Artemis Plugin System

این پوشه شامل پلاگین‌های تست برای سیستم پلاگین Artemis است.

## 📦 پلاگین‌های موجود

### 1. ConfigurableAlert.tsx

یک پلاگین Alert Box قابل تنظیم که نمونه کاملی از یک پلاگین با صفحه تنظیمات است.

**ویژگی‌ها:**
- ✅ صفحه تنظیمات کامل (configSchema)
- ✅ پشتیبانی از 4 نوع alert (info, success, warning, error)
- ✅ قابلیت نمایش/مخفی کردن icon
- ✅ قابلیت dismiss
- ✅ Theme های قابل تنظیم
- ✅ انیمیشن‌های قابل تنظیم

**تنظیمات قابل تغییر:**
- `defaultType`: نوع پیش‌فرض alert (info/success/warning/error)
- `defaultShowIcon`: نمایش icon به صورت پیش‌فرض
- `defaultDismissible`: قابلیت بستن به صورت پیش‌فرض
- `customTheme.primaryColor`: رنگ اصلی
- `customTheme.borderRadius`: شعاع گوشه‌ها
- `animation.enabled`: فعال‌سازی انیمیشن
- `animation.duration`: مدت زمان انیمیشن

## 🚀 نحوه استفاده

### روش 1: آپلود از UI

1. برو به: `http://artemis.pixelstack.cloud/plugin-installer`
2. روی "Local File" کلیک کن
3. فایل `ConfigurableAlert.tsx` رو انتخاب کن
4. روی "Upload & Convert" کلیک کن

### روش 2: آپلود با اسکریپت

```bash
cd test-plugins
./upload-test-plugin.sh
```

### روش 3: آپلود با curl

```bash
curl -X POST http://localhost:3100/api/plugins/upload \
  -F "file=@test-plugins/ConfigurableAlert.tsx" \
  -F "version=1.0.0" \
  -F "author=Artemis Team" \
  -F "license=MIT"
```

## ⚙️ تنظیم پلاگین

بعد از آپلود:

1. برو به: `http://artemis.pixelstack.cloud/plugins`
2. پلاگین "Configurable Alert Box" رو پیدا کن
3. روی دکمه "Manage" کلیک کن
4. تنظیمات رو تغییر بده:
   - نوع پیش‌فرض alert
   - نمایش icon
   - رنگ‌ها
   - انیمیشن‌ها
5. ذخیره کن

## 💻 استفاده در کد

### استفاده ساده

```tsx
import ConfigurableAlert from '@artemis/plugins/configurable-alert';

function MyPage() {
  return (
    <ConfigurableAlert
      title="موفق!"
      message="عملیات با موفقیت انجام شد"
      type="success"
    />
  );
}
```

### استفاده با تنظیمات

```tsx
import ConfigurableAlert from '@artemis/plugins/configurable-alert';
import { usePluginConfig } from '@artemis/core';

function MyPage() {
  // دریافت تنظیمات پلاگین
  const config = usePluginConfig('configurable-alert');

  return (
    <ConfigurableAlert
      title="اطلاعیه"
      message="این یک پیام تست است"
      type={config.defaultType}
      showIcon={config.defaultShowIcon}
      dismissible={config.defaultDismissible}
    />
  );
}
```

### استفاده با A/B Testing

```tsx
import ConfigurableAlert from '@artemis/plugins/configurable-alert';
import { usePluginInstance } from '@artemis/core';

function MyPage() {
  // دریافت instance مناسب برای user
  const instance = usePluginInstance('configurable-alert', 'my-project');

  return (
    <ConfigurableAlert
      title="پیام"
      message="این پیام بر اساس variant شما نمایش داده می‌شود"
      {...instance.config}
    />
  );
}
```

## 🧪 تست کردن

### تست 1: آپلود و نمایش

```bash
# آپلود
cd test-plugins
./upload-test-plugin.sh

# بررسی که در registry هست
curl http://localhost:3100/api/plugins/configurable-alert

# بررسی که در Plugin Hub نمایش داده میشه
# برو به: http://artemis.pixelstack.cloud/plugins
```

### تست 2: تنظیمات

```bash
# دریافت manifest با configSchema
curl http://localhost:3100/api/plugins/configurable-alert | jq '.plugin.manifest.configSchema'

# باید آرایه‌ای از تنظیمات رو ببینی
```

### تست 3: نصب با config

```bash
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "configurable-alert",
    "projectId": "test-project",
    "config": {
      "defaultType": "success",
      "defaultShowIcon": true,
      "customTheme": {
        "primaryColor": "#10b981"
      }
    },
    "variant": "A"
  }'
```

## 📋 ساختار configSchema

```typescript
{
  name: 'defaultType',           // نام فیلد
  type: 'select',                // نوع input (text, number, boolean, select, color)
  label: 'Default Alert Type',   // برچسب نمایشی
  description: 'نوع پیش‌فرض',    // توضیحات
  required: false,               // اجباری بودن
  defaultValue: 'info',          // مقدار پیش‌فرض
  options: [                     // گزینه‌ها (برای select)
    { value: 'info', label: 'Information' }
  ]
}
```

## 🎯 نکات مهم

### 1. Export کردن configSchema

برای اینکه سیستم configSchema رو تشخیص بده، باید یکی از این دو رو export کنی:

**روش 1: pluginMetadata (توصیه می‌شه)**
```typescript
export const pluginMetadata = {
  configSchema: [
    { name: 'setting1', type: 'text', ... }
  ]
};
```

**روش 2: pluginConfig**
```typescript
export const pluginConfig = {
  setting1: 'default value',
  setting2: true
};
```

### 2. نوع‌های پشتیبانی شده

- `text`: ورودی متنی
- `number`: ورودی عددی
- `boolean`: چک‌باکس
- `select`: لیست کشویی
- `color`: انتخاب رنگ
- `textarea`: متن چند خطی

### 3. Nested Config

می‌تونی از dot notation برای config های تو در تو استفاده کنی:

```typescript
{
  name: 'customTheme.primaryColor',
  type: 'color',
  ...
}
```

## 🔧 Troubleshooting

### مشکل: configSchema نمایش داده نمیشه

**راه حل:**
1. مطمئن شو که `pluginMetadata` یا `pluginConfig` export شده
2. لاگ‌های backend رو چک کن: `docker compose logs artemis-api -f`
3. manifest رو بررسی کن: `curl http://localhost:3100/api/plugins/configurable-alert`

### مشکل: تنظیمات ذخیره نمیشه

**راه حل:**
1. مطمئن شو که instance ساختی (نه فقط plugin)
2. config رو با API بررسی کن:
   ```bash
   curl http://localhost:3100/api/plugins/instance/[instanceId]
   ```

## 📚 منابع

- [ARTEMIS-PLUGIN-SYSTEM-EXPLAINED-FA.md](../ARTEMIS-PLUGIN-SYSTEM-EXPLAINED-FA.md)
- [PLUGIN-DELETE-GUIDE-FA.md](../PLUGIN-DELETE-GUIDE-FA.md)
- [ACTUAL-PLUGIN-FLOW.md](../ACTUAL-PLUGIN-FLOW.md)
