# رفع مشکل اسکرول در رابط کاربری

## 🐛 مشکل

صفحات Plugin Dashboard و Plugin Installer قابلیت اسکرول نداشتند و بخشی از محتوا قابل مشاهده نبود.

## 🔍 علت مشکل

### 1. مشکل Global در `App.jsx`
```jsx
// ❌ قبل
<div className="h-screen overflow-hidden flex flex-col">
  <div className="flex-1 overflow-hidden">
    <Routes />
  </div>
</div>
```

دو `overflow-hidden` باعث می‌شد که هیچ صفحه‌ای نتواند اسکرول کند.

### 2. مشکل در Modal تنظیمات
```jsx
// ❌ قبل
<div className="max-h-[80vh] overflow-hidden">
  <div className="max-h-[60vh] overflow-auto">
```

محدودیت ارتفاع و `overflow-hidden` باعث می‌شد محتوای زیاد قابل اسکرول نباشد.

### 3. مشکل در صفحات لیست
```jsx
// ❌ قبل
<div className="h-screen flex flex-col">
  <div className="flex-1 overflow-auto">
```

استفاده از `h-screen` باعث می‌شد صفحه محدود به ارتفاع viewport شود.

## ✅ راه‌حل

### 1. اصلاح Layout Global (`App.jsx`)
```jsx
// ✅ بعد
<div className="h-screen flex flex-col bg-background text-foreground">
  <CustomTitleBar {...props} />
  <div className="flex-1 overflow-auto">
    <Routes />
  </div>
</div>
```

**تغییرات:**
- حذف `overflow-hidden` از container اصلی
- تغییر `overflow-hidden` به `overflow-auto` در container Routes

### 2. اصلاح Modal تنظیمات
```jsx
// ✅ بعد
<div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
  <div className="bg-card rounded-lg shadow-xl max-w-2xl w-full my-8 flex flex-col max-h-[calc(100vh-4rem)]">
    <div className="border-b border-border p-6 flex-shrink-0">
      {/* Header */}
    </div>
    
    <div className="p-6 overflow-y-auto flex-1">
      {/* Content - قابل اسکرول */}
    </div>
    
    <div className="border-t border-border p-6 flex-shrink-0">
      {/* Footer */}
    </div>
  </div>
</div>
```

**تغییرات:**
- اضافه کردن `overflow-y-auto` به backdrop
- استفاده از `flex flex-col` برای layout
- `flex-shrink-0` برای header و footer
- `flex-1` و `overflow-y-auto` برای محتوا
- `max-h-[calc(100vh-4rem)]` برای محدودیت ارتفاع با فاصله

### 3. اصلاح صفحات لیست

#### Plugin Dashboard
```jsx
// ✅ بعد
<div className="min-h-screen flex flex-col bg-background">
  <div className="border-b border-border bg-card px-6 py-4 sticky top-0 z-10">
    {/* Header - ثابت در بالا */}
  </div>
  
  <div className="border-b border-border bg-card px-6 py-4 sticky top-[88px] z-10">
    {/* Search & Filters - ثابت زیر header */}
  </div>
  
  <div className="flex-1 p-6">
    {/* Plugin Grid - قابل اسکرول */}
  </div>
</div>
```

**تغییرات:**
- تغییر `h-screen` به `min-h-screen`
- اضافه کردن `sticky top-0` به header
- اضافه کردن `sticky top-[88px]` به search bar
- حذف `overflow-auto` از grid container

#### Plugin Installer
```jsx
// ✅ بعد
<div className="min-h-screen flex flex-col bg-background">
  <div className="border-b border-border bg-card px-6 py-4 sticky top-0 z-10">
    {/* Header - ثابت در بالا */}
  </div>
  
  <div className="flex-1 p-6">
    {/* Content - قابل اسکرول */}
  </div>
</div>
```

## 📋 فایل‌های تغییر یافته

1. **`cms-middleware/apps/artemis-electron/src/App.jsx`**
   - حذف `overflow-hidden` از layout اصلی
   - تغییر به `overflow-auto` برای Routes container

2. **`cms-middleware/apps/artemis-electron/src/pages/plugin-dashboard/index.jsx`**
   - تغییر `h-screen` به `min-h-screen`
   - اضافه کردن `sticky` positioning به header و search
   - بهبود modal با flexbox layout
   - حذف محدودیت‌های ارتفاع غیرضروری

3. **`cms-middleware/apps/artemis-electron/src/pages/plugin-installer/index.tsx`**
   - تغییر `h-screen` به `min-h-screen`
   - اضافه کردن `sticky` positioning به header
   - حذف `overflow-auto` از container اصلی

## 🎯 نتیجه

### قبل از اصلاح:
- ❌ صفحات قابل اسکرول نبودند
- ❌ بخشی از محتوا پنهان بود
- ❌ modal تنظیمات محدودیت ارتفاع داشت
- ❌ تجربه کاربری ضعیف

### بعد از اصلاح:
- ✅ تمام صفحات به صورت کامل قابل اسکرول هستند
- ✅ header و search bar ثابت می‌مانند (sticky)
- ✅ modal تنظیمات به صورت کامل قابل اسکرول است
- ✅ تجربه کاربری بهبود یافته
- ✅ responsive و سازگار با تمام اندازه‌های صفحه

## 🔧 نکات فنی

### Sticky Positioning
```css
.sticky {
  position: sticky;
  top: 0;
  z-index: 10;
}
```

این باعث می‌شود header و search bar هنگام اسکرول در بالای صفحه ثابت بمانند.

### Flexbox Layout برای Modal
```jsx
<div className="flex flex-col max-h-[calc(100vh-4rem)]">
  <div className="flex-shrink-0">{/* Header */}</div>
  <div className="flex-1 overflow-y-auto">{/* Content */}</div>
  <div className="flex-shrink-0">{/* Footer */}</div>
</div>
```

این pattern تضمین می‌کند که:
- Header و Footer همیشه قابل مشاهده باشند
- فقط محتوای وسط اسکرول شود
- ارتفاع کل modal از viewport تجاوز نکند

### Min-height vs Height
```jsx
// ❌ محدود به viewport
<div className="h-screen">

// ✅ حداقل viewport، اما قابل رشد
<div className="min-h-screen">
```

استفاده از `min-h-screen` به جای `h-screen` اجازه می‌دهد محتوا بیشتر از ارتفاع صفحه باشد.

## 🧪 تست

برای تست تغییرات:

1. باز کردن صفحه Plugin Dashboard
2. اسکرول کردن لیست پلاگین‌ها
3. باز کردن modal تنظیمات
4. اسکرول کردن محتوای modal
5. تغییر اندازه پنجره مرورگر

همه موارد باید به درستی کار کنند.

## 📝 نتیجه‌گیری

مشکل اسکرول به صورت کامل برطرف شد و تجربه کاربری بهبود یافت. تغییرات شامل:

- اصلاح layout global
- بهبود modal design
- اضافه کردن sticky positioning
- حذف محدودیت‌های غیرضروری

---

**تاریخ:** 2026-02-24  
**نسخه:** 1.0.0  
**وضعیت:** ✅ تکمیل شده
