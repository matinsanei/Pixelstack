# مراحل بعدی - نصب پلاگین renderwithrouter

## ✅ کارهایی که انجام شد

1. **پلاگین قدیمی پاک شد**
   - پلاگین `renderwithrouter` با manifest قدیمی حذف شد
   - Registry refresh شد و الان فقط 2 پلاگین داره (hero-section, pixel-button)

2. **مشکل redirect برطرف شد**
   - دکمه "Go to Plugin Dashboard" حالا به `/plugins` redirect می‌کنه (درست شد)

3. **کد بهینه شد**
   - `generatePluginManifest()` حالا همه فیلدهای لازم رو اضافه می‌کنه
   - Auto-registration از hot-watcher در route نصب فعال شد

## ⏳ کاری که باید انجام بدی

### مرحله 1: دوباره کامپوننت رو آپلود کن

1. برو به: `http://artemis.pixelstack.cloud/plugin-installer`
2. روی "Local File" کلیک کن
3. فایل `renderWithRouter.tsx` رو انتخاب کن
4. روی "Upload & Convert" کلیک کن
5. منتظر بمون تا پیغام موفقیت بیاد

### مرحله 2: بررسی که پلاگین درست register شده

```bash
curl http://localhost:3100/api/plugins/renderwithrouter
```

باید یک JSON کامل با این فیلدها ببینی:
- ✅ `id`: "renderwithrouter"
- ✅ `type`: "ui-component"
- ✅ `context`: "client"
- ✅ `stateHooks`: []
- ✅ `events`: []
- ✅ `envVariables`: []
- ✅ `configSchema`: []
- ✅ `hookExport`: "default"
- ✅ `artemisVersion`: ">=0.1.0"

### مرحله 3: تست نصب پلاگین

```bash
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "renderwithrouter",
    "projectId": "test-project-001",
    "config": {},
    "variant": "A"
  }'
```

باید پیغام موفقیت ببینی:
```json
{
  "success": true,
  "instance": {
    "id": "...",
    "pluginId": "renderwithrouter",
    "status": "installed",
    ...
  }
}
```

## 🎯 چرا این کار لازم بود؟

پلاگین قدیمی با manifest ناقص ذخیره شده بود. وقتی سیستم می‌خواست اون رو register کنه، validation fail می‌شد چون فیلدهای لازم رو نداشت:

```
❌ قبل (manifest قدیمی):
{
  "name": "renderwithrouter",
  "version": "1.0.0",
  "actions": [...],
  "dependencies": [...]
  // فیلدهای لازم نبود: id, type, context, stateHooks, ...
}

✅ بعد (manifest جدید):
{
  "id": "renderwithrouter",
  "name": "renderwithrouter",
  "type": "ui-component",
  "context": "client",
  "stateHooks": [],
  "events": [],
  "envVariables": [],
  "configSchema": [],
  "hookExport": "default",
  "artemisVersion": ">=0.1.0",
  "actions": [...],
  "dependencies": [...]
}
```

## 📝 نکات مهم

1. **"No global configuration"** یک پیغام عادیه - نه همه پلاگین‌ها config دارن
2. **Visual Editor** لازم نیست - می‌تونی مستقیم در کد استفاده کنی
3. **Plugin Instance** فقط برای A/B testing لازمه
4. بعد از آپلود، پلاگین خودکار در Plugin Hub نمایش داده می‌شه

## 🚀 بعد از نصب موفق

می‌تونی پلاگین رو در کد استفاده کنی:

```tsx
// در هر کامپوننت Next.js
import { renderWithRouter } from '@artemis/plugins/renderwithrouter';

function MyPage() {
  return renderWithRouter(
    <div>
      <h1>My Content</h1>
    </div>
  );
}
```

یا از API استفاده کنی:

```tsx
// دریافت لیست پلاگین‌ها
const response = await fetch('http://localhost:3100/api/plugins/live-registry');
const { plugins } = await response.json();

// پیدا کردن پلاگین
const myPlugin = plugins.find(p => p.id === 'renderwithrouter');
```

## ❓ اگه مشکلی پیش اومد

1. **پلاگین در Plugin Hub نیست:**
   ```bash
   curl -X POST http://localhost:3100/api/plugins/refresh-registry
   ```

2. **خطای validation:**
   - مطمئن شو که فایل `.tsx` درست آپلود شده
   - لاگ‌های artemis-api رو چک کن: `docker compose logs artemis-api -f`

3. **خطای permission:**
   - مطمئن شو که Docker volume درست mount شده
   - چک کن: `docker compose exec artemis-api ls -la /app/plugins`

---

**موفق باشی! 🎉**
