# سیستم پلاگین Artemis - توضیح کامل

## 🎯 تعریف پلاگین در Artemis

پلاگین در Artemis یک **React Component بسته‌بندی شده** است که:
1. Metadata کاملی داره (manifest.json)
2. در یک دایرکتوری مجزا ذخیره شده
3. قابل استفاده مجدد در پروژه‌های مختلف
4. می‌تونه config داشته باشه (اختیاری)
5. می‌تونه dependencies خودش رو داشته باشه

## 📦 ساختار یک پلاگین

```
/app/plugins/renderwithrouter/
├── plugin.json          # Manifest (metadata)
├── renderWithRouter.tsx # کامپوننت اصلی (wrapped)
└── README.md           # مستندات
```

### محتوای plugin.json (Manifest)

```json
{
  "id": "renderwithrouter",
  "name": "renderwithrouter",
  "displayName": "Render With Router",
  "version": "1.0.0",
  "description": "Component with router support",
  "author": "Artemis",
  "license": "MIT",
  
  // نوع پلاگین
  "type": "ui-component",
  
  // کجا اجرا میشه
  "context": "client",
  
  // دسته‌بندی
  "category": "ui",
  "tags": ["component", "router"],
  
  // Actions (توابع قابل فراخوانی)
  "actions": [{
    "id": "render",
    "name": "Render Component",
    "inputs": [...],
    "output": {...}
  }],
  
  // State Hooks (state های reactive)
  "stateHooks": [],
  
  // Events (رویدادهای قابل emit)
  "events": [],
  
  // Dependencies (پکیج‌های npm)
  "dependencies": [
    {
      "package": "react-router-dom",
      "version": "*"
    }
  ],
  
  // Environment Variables (اختیاری)
  "envVariables": [],
  
  // Configuration Schema (اختیاری)
  "configSchema": [],
  
  // Export اصلی
  "hookExport": "default",
  
  // نسخه Artemis
  "artemisVersion": ">=0.1.0"
}
```

## 🔄 جریان کامل سیستم پلاگین

### مرحله 1: آپلود کامپوننت

```
User uploads .tsx file
       ↓
POST /api/plugins/upload
       ↓
reverse-plugin.service.ts
  ├─ parseComponentFromString()
  │  └─ استخراج metadata با ts-morph
  │     ├─ نام کامپوننت
  │     ├─ Props و type های اونها
  │     ├─ Dependencies (imports)
  │     └─ JSDoc comments
  │
  ├─ generatePluginManifest()
  │  └─ ساخت manifest.json کامل
  │     ├─ id, type, context
  │     ├─ actions (از props)
  │     ├─ dependencies (از imports)
  │     └─ همه فیلدهای لازم
  │
  └─ savePlugin()
     └─ ذخیره در /app/plugins/[name]/
        ├─ plugin.json
        ├─ Component.tsx (wrapped)
        └─ README.md
```

### مرحله 2: Hot-Watcher Detection

```
File System Change Detected
       ↓
hot-watcher.service.ts
  ├─ scanPluginsDirectory()
  │  └─ خواندن همه پوشه‌های /app/plugins/
  │
  ├─ validateManifest()
  │  └─ بررسی صحت plugin.json
  │
  ├─ updateCache()
  │  └─ ذخیره در Redis
  │     Key: plugin:cache:all
  │     Value: Array of plugins
  │
  └─ notifyClients()
     └─ ارسال WebSocket event
        Event: 'plugin:added'
        Data: plugin metadata
```

### مرحله 3: Plugin Registry

```
Plugin در Hot-Watcher Cache
       ↓
plugin-registry.service.ts
  ├─ registerPlugin()
  │  ├─ Validate manifest با Zod
  │  ├─ Check version conflicts
  │  ├─ ذخیره در Map (in-memory)
  │  └─ Persist to disk (registry.json)
  │
  └─ Plugin در Registry
     └─ قابل استفاده برای:
        ├─ Installation (ساخت instance)
        ├─ Search & Discovery
        └─ Version Management
```

### مرحله 4: Frontend Display

```
WebSocket Event Received
       ↓
usePluginWebSocket() hook
  └─ Update React state
       ↓
Plugin Hub UI
  └─ نمایش کارت پلاگین
     ├─ Icon
     ├─ Name & Description
     ├─ Version
     ├─ Status (active/inactive)
     └─ Actions (Configure, Delete)
```

## 🎨 انواع پلاگین‌ها

### 1. UI Component Plugin (مثل renderwithrouter)

```typescript
{
  "type": "ui-component",
  "context": "client",
  "actions": [{
    "id": "render",
    "inputs": [props],
    "output": { "type": "component" }
  }]
}
```

**استفاده:**
```tsx
import { renderWithRouter } from '@artemis/plugins/renderwithrouter';

function MyPage() {
  return renderWithRouter(<div>Content</div>);
}
```

### 2. Logic Plugin (مثل Stripe Payment)

```typescript
{
  "type": "payment",
  "context": "hybrid",
  "actions": [
    {
      "id": "initiate_payment",
      "inputs": [{ "name": "amount", "type": "number" }],
      "output": { "type": "object" }
    }
  ],
  "configSchema": [
    {
      "name": "apiKey",
      "type": "text",
      "required": true,
      "secret": true
    }
  ]
}
```

**استفاده:**
```tsx
import { useStripePayment } from '@artemis/plugins/stripe-payment';

function CheckoutPage() {
  const { initiatePayment } = useStripePayment();
  
  const handlePay = async () => {
    const result = await initiatePayment({ amount: 100 });
  };
}
```

### 3. State Management Plugin

```typescript
{
  "type": "custom",
  "context": "client",
  "stateHooks": [
    {
      "id": "cart_items",
      "hookName": "useCartItems",
      "type": "array",
      "initialValue": []
    }
  ]
}
```

## 🔧 Plugin Instance (نصب پلاگین)

وقتی یک پلاگین رو "نصب" می‌کنی، یک **Instance** ازش ساخته میشه:

```bash
POST /api/plugins/install
{
  "pluginId": "stripe-payment",
  "projectId": "my-ecommerce",
  "config": {
    "apiKey": "sk_live_...",
    "webhookUrl": "https://..."
  },
  "variant": "A"  # برای A/B testing
}
```

**نتیجه:**
```json
{
  "id": "instance-123",
  "pluginId": "stripe-payment",
  "projectId": "my-ecommerce",
  "config": { "apiKey": "***" },
  "variant": "A",
  "status": "installed",
  "installedAt": "2024-02-24T..."
}
```

### چرا Instance لازمه؟

1. **Multi-Project Support**: یک پلاگین در چند پروژه با config های مختلف
2. **A/B Testing**: variant A با config متفاوت از variant B
3. **Environment Separation**: dev, staging, production با config های جداگانه

## 🎯 تفاوت Plugin و Plugin Instance

| Plugin | Plugin Instance |
|--------|----------------|
| تعریف کامپوننت | نصب شده در پروژه |
| یک بار ثبت میشه | چندین instance ممکنه |
| Metadata کلی | Config خاص پروژه |
| در Registry | در Project |
| مثل "npm package" | مثل "node_modules" |

## 📊 مثال واقعی: Stripe Payment Plugin

### 1. Plugin Definition (در Registry)

```json
{
  "id": "stripe-payment",
  "name": "Stripe Payment",
  "type": "payment",
  "actions": [
    {
      "id": "create_payment_intent",
      "inputs": [
        { "name": "amount", "type": "number" },
        { "name": "currency", "type": "string" }
      ]
    }
  ],
  "configSchema": [
    { "name": "apiKey", "type": "text", "secret": true },
    { "name": "webhookSecret", "type": "text", "secret": true }
  ]
}
```

### 2. Plugin Instances (در پروژه‌ها)

**پروژه E-commerce:**
```json
{
  "id": "inst-ecom-001",
  "pluginId": "stripe-payment",
  "projectId": "ecommerce-shop",
  "config": {
    "apiKey": "sk_live_ecommerce_...",
    "webhookSecret": "whsec_ecom_..."
  }
}
```

**پروژه SaaS:**
```json
{
  "id": "inst-saas-001",
  "pluginId": "stripe-payment",
  "projectId": "saas-platform",
  "config": {
    "apiKey": "sk_live_saas_...",
    "webhookSecret": "whsec_saas_..."
  }
}
```

## 🔄 چرخه حیات پلاگین

```
1. UPLOAD
   └─ کامپوننت آپلود میشه
   
2. PARSE
   └─ Metadata استخراج میشه
   
3. GENERATE
   └─ Manifest ساخته میشه
   
4. SAVE
   └─ در /app/plugins/ ذخیره میشه
   
5. DETECT
   └─ Hot-watcher تشخیص میده
   
6. CACHE
   └─ در Redis ذخیره میشه
   
7. REGISTER
   └─ در Registry ثبت میشه
   
8. NOTIFY
   └─ WebSocket به frontend خبر میده
   
9. DISPLAY
   └─ در Plugin Hub نمایش داده میشه
   
10. INSTALL (اختیاری)
    └─ Instance ساخته میشه
    
11. USE
    └─ در کد استفاده میشه
```

## 💡 نکات مهم

### 1. Plugin ≠ Plugin Instance

- **Plugin**: تعریف کلی (مثل class)
- **Instance**: نصب شده در پروژه (مثل object)

### 2. Config اختیاریه

- UI Components معمولاً config ندارن
- Logic Plugins (Payment, Auth) config دارن

### 3. استفاده بدون Instance

```tsx
// مستقیم استفاده کن (بدون نیاز به install)
import MyPlugin from '@artemis/plugins/my-plugin';

function Page() {
  return <MyPlugin />;
}
```

### 4. استفاده با Instance (برای A/B testing)

```tsx
// با instance (برای config و A/B testing)
const instances = await fetch('/api/plugins/instances/my-project');
const myPlugin = instances.find(i => i.pluginId === 'my-plugin');

// استفاده از config
<MyPlugin config={myPlugin.config} />
```

## 🎯 خلاصه

سیستم پلاگین Artemis یک **Component Registry + Package Manager** است که:

1. ✅ کامپوننت‌ها رو parse می‌کنه
2. ✅ Metadata استخراج می‌کنه
3. ✅ در Docker volume ذخیره می‌کنه
4. ✅ Real-time sync با WebSocket
5. ✅ قابل استفاده در چند پروژه
6. ✅ پشتیبانی از A/B testing
7. ✅ مدیریت version و dependencies

**نه یک Visual Editor پیچیده، بلکه یک Component Library هوشمند! 🚀**
