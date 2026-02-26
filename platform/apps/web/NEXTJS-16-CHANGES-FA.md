# خلاصه تغییرات Next.js 16

## ✅ تغییرات اعمال شده

### 1. آپدیت نسخه‌ها
```json
"next": "^16.0.0"           // قبلاً: 15.4.5
"react": "^19.2.0"          // قبلاً: 19.1.0
"react-dom": "^19.2.0"      // قبلاً: 19.1.0
```

### 2. تغییر نام Middleware → Proxy
- فایل `src/middleware.ts` به `src/proxy.ts` تغییر نام داد
- دلیل: وضوح بیشتر در مرز شبکه (network boundary)
- تابع `middleware` همچنان export می‌شود

### 3. تنظیمات next.config.ts

#### Server Actions خارج از experimental شد
```typescript
// ❌ قبل
experimental: {
  serverActions: { ... }
}

// ✅ حالا
serverActions: { ... }
```

#### تنظیمات Image Optimization
- حذف `16` از `imageSizes` (پشتیبانی نمی‌شود)
- `minimumCacheTTL`: 30 روز → 4 ساعت (default جدید)

### 4. revalidateTag آپدیت شد
```typescript
// ❌ قبل (deprecated)
revalidateTag('session')

// ✅ حالا (نیاز به argument دوم)
revalidateTag('session', 'max')
```

## 🚀 ویژگی‌های جدید

### 1. Turbopack پیش‌فرض
- 2-5 برابر سریع‌تر در build
- 10 برابر سریع‌تر در Fast Refresh
- Filesystem caching برای restart سریع

### 2. Cache Components
```typescript
'use cache'

export default async function MyComponent() {
  // این کامپوننت cache می‌شود
  return <div>...</div>
}
```

### 3. APIهای جدید Cache
```typescript
import { updateTag, refresh } from 'next/cache'

// Expire و refresh فوری
await updateTag('products')

// فقط uncached data را refresh کن
await refresh()
```

### 4. React 19.2
- View Transitions
- `useEffectEvent()`
- کامپوننت `<Activity/>`

## 📋 چک‌لیست تست

قبل از deploy production، این موارد را تست کنید:

- [ ] صفحه اصلی (/)
- [ ] لیست محصولات (/products)
- [ ] جزئیات محصول (/product/[slug])
- [ ] Dashboard
- [ ] Authentication (login/logout)
- [ ] Cart و Checkout
- [ ] API Routes
- [ ] Image Optimization
- [ ] Rate Limiting (proxy.ts)
- [ ] Mobile Responsive

## 🔧 نصب و اجرا

### روش 1: استفاده از اسکریپت خودکار
```bash
cd platform/apps/web
./upgrade-nextjs-16.sh
```

### روش 2: دستی
```bash
cd platform/apps/web

# پاک کردن cache
rm -rf .next node_modules/.cache

# نصب dependencies
pnpm install

# تست build
pnpm build

# اجرای dev server
pnpm dev
```

## ⚠️ نکات مهم

### 1. Turbopack حالا پیش‌فرض است
اگر می‌خواهید به Webpack برگردید:
```bash
pnpm dev -- --webpack
pnpm build -- --webpack
```

### 2. Caching تغییر کرده
- مدل جدید: explicit caching با `"use cache"`
- مدل قدیم (Partial Pre-Rendering) حذف شد

### 3. Breaking Changes
این موارد در کد شما بررسی شدند و مشکلی نداشتند:
- ✅ `cookies()` قبلاً async بود
- ✅ `params` و `searchParams` استفاده نشده
- ✅ `images.domains` استفاده نشده (از `remotePatterns` استفاده شده)
- ✅ `revalidateTag` آپدیت شد

## 🐛 عیب‌یابی

### Build خطا می‌دهد؟
```bash
rm -rf .next node_modules/.cache
pnpm install
pnpm build
```

### Dev server کند است؟
Turbopack باید سریع‌تر باشد. اگر مشکل دارید:
```bash
pnpm dev -- --webpack
```

### تصاویر نمایش داده نمی‌شوند؟
بررسی کنید:
- `remotePatterns` در `next.config.ts` صحیح است
- سرور MinIO در دسترس است
- `minimumCacheTTL` به 4 ساعت تغییر کرده

## 📚 منابع

- [Next.js 16 Blog](https://nextjs.org/blog/next-16)
- [Upgrade Guide](https://nextjs.org/docs/app/building-your-application/upgrading/version-16)
- [Turbopack Docs](https://nextjs.org/docs/architecture/turbopack)
- [React 19 Features](https://react.dev/blog/2024/12/05/react-19)

## 🎯 خلاصه

Next.js 16 یک major update است با تغییرات مهم:
- ✅ سرعت بیشتر (Turbopack)
- ✅ مدل caching جدید
- ✅ React 19.2
- ✅ APIهای بهتر

همه تغییرات لازم اعمال شده و کد شما آماده است. فقط کافی است:
1. `pnpm install` را اجرا کنید
2. تست کامل انجام دهید
3. در صورت موفقیت، deploy کنید

موفق باشید! 🚀
