# توضیح Bundle و npm..pnpm Chunk

## این فایل چیه؟ 🤔

فایل `npm..pnpm-fb1fe04e859b85db.js` (350KB) یک **vendor chunk** هست که توسط webpack ساخته میشه.

## چرا اینجوری نام‌گذاری شده؟

در `next.config.ts` خط 363-372، این کد وجود داره:

```typescript
lib: {
  test: /[\\/]node_modules[\\/]/,
  name: (module: WebpackModule): string => {
    const packageName = module.context.match(
      /[\\/]node_modules[\\/](.*?)([\\/]|$)/
    )?.[1];
    return `npm.${packageName?.replace('@', '') || 'vendor'}`;
  },
  priority: 30,
  minChunks: 1,
  reuseExistingChunk: true,
},
```

این کد میگه:
1. تمام پکیج‌های `node_modules` رو پیدا کن
2. اسمشون رو بگیر و `npm.` بهش اضافه کن
3. اگه از pnpm استفاده میشه، اسم پکیج ممکنه `.pnpm` داشته باشه

## چی توی این فایل هست؟ 📦

این chunk شامل تمام dependencies از node_modules هست که در صفحات مختلف استفاده میشن:

### پکیج‌های احتمالی داخل این chunk:

1. **React Ecosystem** (~100KB):
   - react
   - react-dom
   - scheduler

2. **UI Libraries** (~80KB):
   - @headlessui/react
   - lucide-react (icons)
   - clsx

3. **Carousel/Slider** (~40KB):
   - embla-carousel-react
   - embla-carousel-autoplay
   - ~~swiper~~ (حذف شد ✅)

4. **Animation** (~70KB):
   - ~~framer-motion~~ (هنوز استفاده میشه در فایل‌های دیگه)

5. **Form & Validation** (~30KB):
   - zod
   - react-hot-toast
   - sonner

6. **Utilities** (~30KB):
   - jose (JWT)
   - axios
   - uuid
   - dompurify

## چرا 350KB هست؟ 🔍

### قبل از بهینه‌سازی: 351KB
- Swiper: ~40KB
- Framer Motion: ~70KB (در همه جا)
- سایر پکیج‌ها: ~241KB

### بعد از بهینه‌سازی HeroSection: 356KB ⚠️
**چرا افزایش یافت؟**

دلیل: **Embla Carousel** اضافه شد!

- قبلا: Swiper فقط در HeroSection بود (lazy load نمیشد)
- حالا: Embla در HeroSection + Marquee استفاده میشه
- Embla: ~20KB
- Embla Autoplay plugin: ~5KB

**محاسبه:**
```
351KB (قبل)
- 40KB (Swiper حذف شد)
+ 25KB (Embla + Autoplay اضافه شد)
= 336KB (انتظار)

ولی نتیجه: 356KB
```

**دلیل اختلاف:**
- Framer Motion هنوز در فایل‌های دیگه استفاده میشه
- ممکنه dependencies جدید Embla اضافه شده باشن
- Tree shaking کامل نشده

## چطور بفهمیم دقیقا چی توشه؟ 🔬

### روش 1: استفاده از Bundle Analyzer

```bash
cd platform/apps/web
npm install --save-dev @next/bundle-analyzer
```

در `next.config.ts` اضافه کن:
```typescript
const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
})

module.exports = withBundleAnalyzer(nextConfig)
```

سپس:
```bash
ANALYZE=true npm run build
```

### روش 2: استفاده از webpack-bundle-analyzer

```bash
npm install --save-dev webpack-bundle-analyzer
```

### روش 3: بررسی دستی

```bash
# Build کن
npm run build

# فایل رو پیدا کن
ls -lh .next/static/chunks/npm*

# محتوای minified رو ببین (سخته!)
cat .next/static/chunks/npm*.js | head -1000
```

## چرا هنوز بزرگه؟ 🤷

### پکیج‌هایی که هنوز استفاده میشن:

1. **framer-motion** (~70KB) - در 15+ فایل
   - Marquee.tsx ✅ (حذف شد)
   - HeroSection.tsx ✅ (حذف شد)
   - CheckoutClient.tsx ❌ (هنوز هست)
   - OtpForm.tsx ❌ (هنوز هست)
   - سایر فایل‌ها ❌

2. **react-confetti** (~20KB)
   - CheckoutClient.tsx ❌

3. **swiper** (~40KB)
   - ProductImageGallery.tsx ❌
   - RelatedProducts.tsx ❌
   - FrequentlyBoughtTogether.tsx ❌
   - YouMayAlsoLike.tsx ❌

4. **gsap** (~50KB)
   - AnimatedContent.tsx ❌

## راه حل: مراحل بعدی 🎯

### فاز 1: حذف پکیج‌های unused (5 دقیقه)
```bash
npm uninstall graphql graphql-request lodash ogl
```
**صرفه‌جویی**: ~160KB

### فاز 2: Lazy load react-confetti (5 دقیقه)
```typescript
const Confetti = dynamic(() => import('react-confetti'), { ssr: false });
```
**صرفه‌جویی**: ~20KB از initial bundle

### فاز 3: جایگزینی GSAP (30 دقیقه)
حذف AnimatedContent.tsx و استفاده از CSS
**صرفه‌جویی**: ~50KB

### فاز 4: حذف framer-motion از بقیه فایل‌ها (2-3 ساعت)
جایگزینی با CSS animations
**صرفه‌جویی**: ~70KB

### فاز 5: مهاجرت Swiper به Embla (3-4 ساعت)
مهاجرت تمام فایل‌ها
**صرفه‌جویی**: ~40KB

## نتیجه نهایی پیش‌بینی شده 📊

```
356KB (فعلی)
- 160KB (unused packages)
- 20KB (lazy load confetti)
- 50KB (GSAP)
- 70KB (framer-motion)
- 40KB (swiper)
= 16KB (فقط dependencies ضروری!)
```

**البته این غیرممکنه!** چون React و Next.js خودشون ~100KB هستن.

**واقع‌بینانه:**
```
356KB (فعلی)
- 160KB (unused)
- 70KB (optimizations)
= ~126KB (بهینه شده)
```

## چک کردن دقیق محتوا 🔍

برای دیدن دقیق اینکه چی توی این chunk هست:

```bash
# نصب bundle analyzer
cd platform/apps/web
npm install --save-dev @next/bundle-analyzer

# تغییر next.config.ts
# اضافه کردن withBundleAnalyzer

# Build با analysis
ANALYZE=true npm run build

# یه صفحه HTML باز میشه که نشون میده دقیقا چی توی هر chunk هست
```

---

**خلاصه:**
- این فایل = تمام node_modules dependencies
- 350KB = React + UI libs + Carousel + Animation + Utils
- برای کاهش: باید پکیج‌های unused رو حذف کنیم
- بهترین ابزار: Bundle Analyzer

