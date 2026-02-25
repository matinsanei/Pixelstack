# Artemis Plugin System - جریان واقعی کار

## 🎯 هدف اصلی سیستم

سیستم پلاگین Artemis برای این طراحی شده که:
1. **کامپوننت‌های React** رو به **پلاگین** تبدیل کنه
2. این پلاگین‌ها رو در **Plugin Hub** نمایش بده
3. بتونی اونها رو در **پروژه‌های مختلف** استفاده کنی
4. **A/B Testing** روی اونها انجام بدی

## ❌ چیزی که الان نیست (و نباید باشه)

- **Visual Editor**: نیازی به visual editor نیست
- **Manual Injection**: نیازی به inject کردن دستی نیست
- **Complex Configuration**: اکثر پلاگین‌ها config ندارن

## ✅ جریان واقعی کار

### مرحله 1: آپلود و نصب پلاگین ✅ (تکمیل شده)

```
User uploads component
       ↓
Parse component (extract props, dependencies)
       ↓
Generate manifest.json
       ↓
Save to /app/plugins/[plugin-name]/
       ↓
Register in plugin-registry ← این رو اضافه کردیم
       ↓
Hot-watcher detects change
       ↓
Update Redis cache
       ↓
Notify clients via WebSocket
       ↓
Plugin appears in Plugin Hub
```

**وضعیت فعلی:** ✅ کامل
- پلاگین آپلود شد
- در Plugin Hub نمایش داده می‌شه
- Manifest درست generate شده

### مرحله 2: استفاده از پلاگین در Frontend

این مرحله **خیلی ساده‌تر** از چیزیه که فکر می‌کردیم:

#### روش 1: استفاده مستقیم در کد (توصیه می‌شه)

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

#### روش 2: استفاده از Plugin Registry API

```tsx
// دریافت لیست پلاگین‌ها
const plugins = await fetch('http://localhost:3100/api/plugins/live-registry')
  .then(r => r.json());

// استفاده dynamic
const PluginComponent = plugins.find(p => p.id === 'renderwithrouter');
```

### مرحله 3: A/B Testing (اختیاری)

اگه می‌خوای A/B testing داشته باشی:

```bash
# ساخت instance با variant A
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "renderwithrouter",
    "projectId": "my-project",
    "config": { "theme": "light" },
    "variant": "A"
  }'

# ساخت instance با variant B
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "renderwithrouter",
    "projectId": "my-project",
    "config": { "theme": "dark" },
    "variant": "B"
  }'
```

بعد در frontend:

```tsx
// دریافت variant مناسب برای user
const instances = await fetch(
  `http://localhost:3100/api/plugins/instances/my-project?visitorId=${userId}`
).then(r => r.json());

// استفاده از variant مناسب
const myPlugin = instances.find(i => i.pluginId === 'renderwithrouter');
```

## 🔧 مشکلات فعلی و راه حل

### مشکل 1: Manifest قدیمی فیلدهای لازم رو نداره ✅ حل شد

**علت:** پلاگین `renderwithrouter` با manifest قدیمی ذخیره شده بود که فیلدهای جدید رو نداشت:
- `id`, `type`, `context`, `stateHooks`, `events`, `envVariables`, `configSchema`, `hookExport`, `artemisVersion`

**راه حل:** 
1. پلاگین قدیمی رو پاک کردیم: `docker compose exec artemis-api rm -rf /app/plugins/renderwithrouter`
2. Registry رو refresh کردیم: `curl -X POST http://localhost:3100/api/plugins/refresh-registry`
3. حالا باید دوباره کامپوننت رو از Plugin Installer آپلود کنی تا manifest جدید generate بشه

**وضعیت فعلی:** 
- ✅ پلاگین قدیمی پاک شد
- ✅ Registry فقط 2 پلاگین داره (hero-section, pixel-button)
- ⏳ منتظر آپلود دوباره کامپوننت

### مشکل 2: "No global configuration" ✅ طبیعیه

**علت:** پلاگین `renderWithRouter` config نداره

**توضیح:** این طبیعیه! نه همه پلاگین‌ها config دارن. فقط پلاگین‌هایی که نیاز به API key یا تنظیمات سیستمی دارن، config دارن.

**مثال پلاگین با config:**
```json
{
  "id": "stripe-payment",
  "config": {
    "apiKey": "sk_test_...",
    "webhookUrl": "https://..."
  }
}
```

**مثال پلاگین بدون config:**
```json
{
  "id": "renderwithrouter",
  "config": {}  // ← هیچ config نداره
}
```

## 📋 چک لیست تکمیل

### Phase 1: Plugin Installation ✅
- [x] Upload component
- [x] Parse component
- [x] Generate manifest
- [x] Save to volume
- [x] Register in registry ← جدید اضافه شد
- [x] Display in Plugin Hub

### Phase 2: Plugin Usage (ساده‌تر از چیزی که فکر می‌کردیم)
- [ ] Import plugin in code
- [ ] Use plugin component
- [ ] Test in browser

### Phase 3: A/B Testing (اختیاری)
- [ ] Create variant A
- [ ] Create variant B
- [ ] Test variant selection

## 🚀 مراحل بعدی (واقعی)

### 1. ✅ پلاگین قدیمی پاک شد

```bash
# این کار انجام شد:
docker compose exec artemis-api rm -rf /app/plugins/renderwithrouter
curl -X POST http://localhost:3100/api/plugins/refresh-registry
# نتیجه: {"success":true,"message":"Plugin registry refreshed","count":2}
```

### 2. ⏳ دوباره کامپوننت رو آپلود کن

**از Plugin Installer UI:**
1. برو به `http://artemis.pixelstack.cloud/plugin-installer`
2. فایل `renderWithRouter.tsx` رو دوباره آپلود کن
3. منتظر بمون تا پیغام موفقیت بیاد

**یا با curl:**
```bash
curl -X POST http://localhost:3100/api/plugins/upload \
  -F "file=@path/to/renderWithRouter.tsx" \
  -F "version=1.0.0" \
  -F "author=Artemis" \
  -F "license=MIT"
```

### 3. بررسی که پلاگین درست register شده

```bash
# چک کن که پلاگین در registry هست
curl http://localhost:3100/api/plugins/renderwithrouter

# باید manifest کامل با همه فیلدها رو ببینی:
# - id, type, context, stateHooks, events, envVariables, configSchema, hookExport, artemisVersion
```

### 4. تست نصب پلاگین

```bash
curl -X POST http://localhost:3100/api/plugins/install \
  -H "Content-Type: application/json" \
  -d '{
    "pluginId": "renderwithrouter",
    "projectId": "test-project-001",
    "config": {},
    "variant": "A"
  }'

# باید پیغام موفقیت بیاد:
# {"success":true,"instance":{...}}
```

### 5. استفاده در کد

```tsx
// در هر کامپوننت Next.js
import { renderWithRouter } from '@artemis/plugins/renderwithrouter';

function TestPage() {
  return renderWithRouter(
    <div>
      <h1>Testing Plugin</h1>
      <p>This content is wrapped with renderWithRouter</p>
    </div>
  );
}
```

## 💡 نکات مهم

1. **Visual Editor اختیاریه**: می‌تونی مستقیم در کد استفاده کنی
2. **Config اختیاریه**: نه همه پلاگین‌ها config دارن
3. **Instance فقط برای A/B testing لازمه**: اگه A/B testing نمی‌خوای، نیازی به instance نیست
4. **Hot-watcher خودکاره**: تغییرات رو خودکار detect می‌کنه

## 🎯 خلاصه

سیستم پلاگین Artemis یک **Component Registry** سادست که:
- کامپوننت‌ها رو ذخیره می‌کنه
- Metadata اونها رو نگه می‌داره
- بهشون دسترسی آسون می‌ده
- A/B testing اختیاری داره

**نه یک Visual Editor پیچیده!** 🎉
