# بهبودهای Frontend - Plugin Dashboard

## 🎯 مشکلات قبلی

1. ❌ دکمه Delete نبود
2. ❌ دکمه Manage هیچ کاری نمی‌کرد
3. ❌ پیغام "No global configuration" برای همه پلاگین‌ها
4. ❌ configSchema نمایش داده نمی‌شد

## ✅ تغییرات انجام شده

### 1. اصلاح Configuration Modal

**قبل:**
```jsx
{(!selectedPlugin.config || Object.keys(selectedPlugin.config).length === 0) && (
  <p>No global configuration available</p>
)}
```

**بعد:**
```jsx
{(!selectedPlugin.manifest?.configSchema || selectedPlugin.manifest.configSchema.length === 0) && (
  <p>No configuration available for this plugin</p>
)}

{selectedPlugin.manifest?.configSchema && selectedPlugin.manifest.configSchema.map((field) => (
  // Render appropriate input based on field.type
))}
```

### 2. پشتیبانی از انواع Input

حالا modal از این type ها پشتیبانی می‌کنه:

- ✅ **String**: `<input type="text">`
- ✅ **Select**: `<select>` با options
- ✅ **Number**: `<input type="number">` با min/max
- ✅ **Boolean**: `<input type="checkbox">`

### 3. نمایش اطلاعات بیشتر

- ✅ Label و Description برای هر فیلد
- ✅ Required indicator (*)
- ✅ Default values
- ✅ Placeholder/Example values

### 4. بهبود Footer

**قبل:**
- Cancel
- Save Changes (فقط alert)

**بعد:**
- View Details (نمایش اطلاعات پلاگین)
- Close
- Save Defaults (فقط اگه configSchema داشته باشه)

### 5. دکمه Delete (قبلاً اضافه شده)

```jsx
<button
  onClick={() => handleDeletePlugin(plugin.id)}
  className="... border-destructive/20 bg-destructive/10 text-destructive ..."
  title="Delete Plugin"
>
  <XCircle size={14} />
</button>
```

## 📊 مقایسه قبل و بعد

### Modal برای پلاگین بدون config:

**قبل:**
```
┌─────────────────────────────┐
│ No global configuration     │
│ available for this plugin.  │
│                             │
│ [Cancel] [Save Changes]     │
└─────────────────────────────┘
```

**بعد:**
```
┌─────────────────────────────┐
│ ⚙️  No configuration        │
│    available for this       │
│    plugin                   │
│                             │
│ [View Details] [Close]      │
└─────────────────────────────┘
```

### Modal برای پلاگین با configSchema:

**قبل:**
```
┌─────────────────────────────┐
│ No global configuration     │
│ available for this plugin.  │
│                             │
│ [Cancel] [Save Changes]     │
└─────────────────────────────┘
```

**بعد:**
```
┌─────────────────────────────────────┐
│ Plugin Configuration                │
│ Configure default settings          │
│                                     │
│ Default Alert Type *                │
│ نوع پیش‌فرض alert                   │
│ [Info ▼]                            │
│                                     │
│ Show Icon by Default                │
│ آیا icon نمایش داده شود             │
│ ☑ Enable                            │
│                                     │
│ Primary Color                       │
│ رنگ اصلی theme                      │
│ [#3b82f6        ]                   │
│                                     │
│ Animation Duration (ms)             │
│ مدت زمان انیمیشن                    │
│ [300] (0-1000)                      │
│                                     │
│ ℹ️  7 Configuration Options         │
│    These settings will be used as   │
│    defaults when installing...      │
│                                     │
│ [View Details] [Close] [Save Defaults]│
└─────────────────────────────────────┘
```

## 🎨 UI Components

### Input Types

#### 1. Text Input
```jsx
<input
  type="text"
  defaultValue={field.defaultValue}
  placeholder={field.example}
  className="w-full px-4 py-2 rounded-lg border..."
/>
```

#### 2. Select Input
```jsx
<select defaultValue={field.defaultValue} className="...">
  {field.options.map((opt) => (
    <option key={opt.value} value={opt.value}>
      {opt.label}
    </option>
  ))}
</select>
```

#### 3. Number Input
```jsx
<input
  type="number"
  defaultValue={field.defaultValue}
  min={field.min}
  max={field.max}
  className="..."
/>
```

#### 4. Boolean Input
```jsx
<label className="flex items-center gap-3">
  <input
    type="checkbox"
    defaultChecked={field.defaultValue}
    className="w-5 h-5 rounded..."
  />
  <span>{field.label}</span>
</label>
```

## 🔄 جریان کار جدید

### 1. کاربر روی "Manage" کلیک می‌کنه

```
Plugin Card → Click "Manage" → Modal Opens
```

### 2. Modal بررسی می‌کنه

```javascript
if (!selectedPlugin.manifest?.configSchema || 
    selectedPlugin.manifest.configSchema.length === 0) {
  // نمایش پیغام "No configuration"
} else {
  // نمایش فرم با فیلدهای configSchema
}
```

### 3. کاربر تنظیمات رو تغییر میده

```
User edits fields → Click "Save Defaults" → Alert + Close
```

### 4. کاربر جزئیات رو می‌بینه

```
Click "View Details" → Alert with plugin info
```

## 📝 نکات مهم

### 1. configSchema vs config

- **configSchema**: تعریف فیلدها (از manifest)
- **config**: مقادیر ذخیره شده (از instance)

```javascript
// configSchema (تعریف)
{
  name: "defaultType",
  type: "string",
  label: "Default Alert Type",
  options: [...]
}

// config (مقدار)
{
  defaultType: "success"
}
```

### 2. Nested Config

برای فیلدهای nested (مثل `customTheme.primaryColor`):

```javascript
field.name = "customTheme.primaryColor"
// نمایش: "Primary Color"
// ذخیره: config.customTheme.primaryColor
```

### 3. Required Fields

```jsx
{field.required && <span className="text-destructive ml-1">*</span>}
```

## 🚀 مراحل بعدی

### 1. Rebuild Frontend

```bash
docker compose build artemis-frontend
docker compose up -d artemis-frontend
```

### 2. تست در مرورگر

1. برو به: `http://artemis.pixelstack.cloud/plugins`
2. پلاگین "ConfigurableAlert" رو پیدا کن
3. روی "Manage" کلیک کن
4. باید 7 فیلد تنظیمات رو ببینی

### 3. تست دکمه‌ها

- ✅ View Details: نمایش alert با اطلاعات
- ✅ Close: بستن modal
- ✅ Save Defaults: ذخیره (فعلاً alert)
- ✅ Delete: حذف پلاگین

## 🎯 نتیجه

حالا Plugin Dashboard یک UI کامل و حرفه‌ای داره که:

- ✅ configSchema رو نمایش میده
- ✅ انواع input رو پشتیبانی می‌کنه
- ✅ دکمه Delete داره
- ✅ دکمه Manage کار می‌کنه
- ✅ پیغام‌های واضح و مفید
- ✅ UI زیبا و responsive

**یک Plugin Management UI حرفه‌ای! 🎉**
