# راهنمای مهاجرت به Next.js 16

## تغییرات اعمال شده

### 1. آپدیت Package Versions
- ✅ Next.js: `15.4.5` → `^16.0.0`
- ✅ React: `19.1.0` → `^19.2.0`
- ✅ React DOM: `19.1.0` → `^19.2.0`
- ✅ ESLint Config Next: `15.4.5` → `^16.0.0`

### 2. تغییر نام Middleware به Proxy
- ✅ `src/middleware.ts` → `src/proxy.ts`
- این تغییر برای وضوح بیشتر مرز شبکه (network boundary) انجام شده
- تابع `middleware` همچنان export می‌شود (سازگاری با Next.js 16)

### 3. تنظیمات next.config.ts

#### Server Actions (خارج از experimental)
```typescript
// قبل (Next.js 15)
experimental: {
  serverActions: { ... }
}

// بعد (Next.js 16)
serverActions: { ... }  // در سطح اصلی config
```

#### Image Optimization
- ✅ حذف `16` از `imageSizes` (Next.js 16 دیگر از این سایز پشتیبانی نمی‌کند)
- ✅ تغییر `minimumCacheTTL` از 30 روز به 4 ساعت (default جدید)

### 4. Turbopack به عنوان Bundler پیش‌فرض
Next.js 16 به طور پیش‌فرض از Turbopack استفاده می‌کند که:
- 2-5 برابر سریع‌تر در build
- تا 10 برابر سریع‌تر در Fast Refresh
- پشتیبانی از filesystem caching

اگر می‌خواهید به Webpack برگردید:
```bash
npm run dev -- --webpack
npm run build -- --webpack
```

## مراحل نصب

### 1. نصب Dependencies
```bash
cd platform/apps/web
pnpm install
```

### 2. پاک کردن Cache
```bash
rm -rf .next
rm -rf node_modules/.cache
```

### 3. اجرای Development Server
```bash
pnpm dev
```

### 4. Build Production
```bash
pnpm build
```

## Breaking Changes که نیاز به بررسی دارند

### ⚠️ موارد احتمالی که باید چک شوند:

1. **Dynamic Routes با params/searchParams**
   - در Next.js 16، دسترسی به `params` و `searchParams` باید async باشد
   - بررسی کنید که آیا در کامپوننت‌های شما استفاده شده؟

2. **cookies() و headers()**
   - این توابع حالا async هستند
   - باید با `await` استفاده شوند

3. **Parallel Routes**
   - نیاز به فایل `default.js` صریح دارند
   - بررسی کنید آیا از parallel routes استفاده می‌کنید؟

4. **revalidateTag()**
   - حالا نیاز به argument دوم دارد (cacheLife profile)
   - مثال: `revalidateTag('products', 'max')`

## ویژگی‌های جدید Next.js 16

### 1. Cache Components با "use cache"
```typescript
'use cache'

export default async function ProductList() {
  const products = await fetchProducts()
  return <div>{/* ... */}</div>
}
```

### 2. APIهای جدید Cache Management
```typescript
import { updateTag, refresh } from 'next/cache'

// Expire و refresh فوری
await updateTag('products')

// فقط داده‌های uncached را refresh کن
await refresh()
```

### 3. React 19.2 Features
- View Transitions
- `useEffectEvent()`
- کامپوننت `<Activity/>`

## تست‌های پیشنهادی

- [ ] صفحه اصلی (/) بارگذاری می‌شود
- [ ] صفحات محصولات (/products) کار می‌کنند
- [ ] صفحه جزئیات محصول (/product/[slug]) کار می‌کند
- [ ] Dashboard و authentication کار می‌کند
- [ ] Cart و checkout عملکرد صحیح دارند
- [ ] API routes پاسخ می‌دهند
- [ ] Image optimization کار می‌کند
- [ ] Rate limiting در proxy.ts فعال است

## منابع

- [Next.js 16 Release Notes](https://nextjs.org/blog/next-16)
- [Next.js 16 Upgrade Guide](https://nextjs.org/docs/app/building-your-application/upgrading/version-16)
- [Turbopack Documentation](https://nextjs.org/docs/architecture/turbopack)

## نکات مهم

1. **Development**: Turbopack حالا پیش‌فرض است و filesystem caching دارد
2. **Production**: Build سریع‌تر است اما حتماً تست کامل انجام دهید
3. **Caching**: مدل caching تغییر کرده - از "use cache" برای explicit caching استفاده کنید
4. **Proxy**: middleware.ts به proxy.ts تغییر نام داده شده

## در صورت بروز مشکل

اگر مشکلی پیش آمد:
1. Cache را پاک کنید: `rm -rf .next node_modules/.cache`
2. Dependencies را دوباره نصب کنید: `pnpm install`
3. با Webpack امتحان کنید: `pnpm dev -- --webpack`
4. لاگ‌های خطا را بررسی کنید

---

**تاریخ مهاجرت**: $(date)
**نسخه قبلی**: Next.js 15.4.5
**نسخه جدید**: Next.js 16.0.0
