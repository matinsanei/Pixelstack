# 🎨 Artemis Core

موتور اصلی پلتفرم Artemis - Visual Development Engine

## 📦 نصب

این پکیج به صورت خودکار در workspace نصب می‌شود:

```bash
pnpm install
```

## 🚀 استفاده

### در artemis-electron

```jsx
import { ArtemisCanvas } from 'artemis-core';

function DesignCanvas() {
  return (
    <div className="canvas-wrapper">
      <ArtemisCanvas />
    </div>
  );
}
```

## 🏗️ ساختار

```
artemis-core/
├── src/
│   └── ArtemisCanvas.jsx    # کامپوننت اصلی Canvas
├── index.js                  # Entry point
└── package.json
```

## 🔗 اتصال به Electron

این پکیج با استفاده از `workspace:*` به اپلیکیشن Electron متصل شده است:

```json
{
  "dependencies": {
    "artemis-core": "workspace:*"
  }
}
```

## 📝 کامپوننت‌ها

### ArtemisCanvas

کامپوننت اصلی که یک iframe ایزوله برای ویرایشگر بصری فراهم می‌کند.

**Props:** هیچ (فعلاً)

**ویژگی‌ها:**
- محیط ایزوله برای رندر کردن
- پشتیبانی از canvas.html
- آماده برای توسعه

## 🎯 مراحل بعدی

1. ✅ ساخت کامپوننت پایه
2. 🔄 افزودن سیستم ارتباطی (postMessage)
3. 🔄 پیاده‌سازی سیستم component rendering
4. 🔄 مدیریت state و events
5. 🔄 سیستم drag & drop

## 📄 لایسنس

UNLICENSED - پروژه خصوصی
