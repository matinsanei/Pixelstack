# 🎯 Bundle Optimization Checklist

این چک‌لیست برای بهینه‌سازی تدریجی bundle و حذف پکیج‌های سنگین آماده شده.

---

## 📦 پکیج‌های هدف برای بهینه‌سازی

### 1️⃣ **ogl** (~50KB) - WebGL Library
- **وضعیت**: استفاده در 1 فایل
- **اولویت**: متوسط
- **راه حل**: Lazy load یا حذف

#### فایل‌های استفاده‌کننده:
- [ ] `src/components/ui/Aurora.tsx` - افکت WebGL پس‌زمینه
  - **راه حل پیشنهادی**: Lazy load با dynamic import
  - **جایگزین**: CSS gradient animation

---

### 2️⃣ **swiper** (~40KB) - Carousel Library
- **وضعیت**: استفاده در 8 فایل
- **اولویت**: بالا
- **راه حل**: مهاجرت به Embla Carousel

#### فایل‌های استفاده‌کننده:

##### فایل‌های فعال (باید تغییر کنند):
- [ ] `src/app/(main)/product/[productSlug]/components/ProductImageGallery.tsx`
  - **نوع**: گالری تصاویر محصول با zoom و thumbnail
  - **پیچیدگی**: بالا (zoom, thumbs, keyboard navigation)
  - **زمان تخمینی**: 2 ساعت

- [ ] `src/app/(main)/product/[productSlug]/components/FrequentlyBoughtTogether.tsx`
  - **نوع**: اسلایدر محصولات
  - **پیچیدگی**: پایین
  - **زمان تخمینی**: 30 دقیقه

- [ ] `src/app/(main)/product/[productSlug]/components/YouMayAlsoLike.tsx`
  - **نوع**: اسلایدر محصولات
  - **پیچیدگی**: پایین
  - **زمان تخمینی**: 30 دقیقه

- [ ] `src/app/(main)/product/[productSlug]/components/RelatedProducts.tsx`
  - **نوع**: اسلایدر محصولات
  - **پیچیدگی**: پایین
  - **زمان تخمینی**: 30 دقیقه

##### فایل‌های .old (قابل حذف):
- [x] `src/app/(main)/product/[productSlug]/components/ProductImageGallery.old.tsx` - حذف شود
- [x] `src/app/(main)/product/[productSlug]/components/FrequentlyBoughtTogether.old.tsx` - حذف شود
- [x] `src/app/(main)/product/[productSlug]/components/YouMayAlsoLike.old.tsx` - حذف شود
- [x] `src/app/(main)/product/[productSlug]/components/RelatedProducts.old.tsx` - حذف شود

**جمع زمان تخمینی**: 3.5 ساعت

---

### 3️⃣ **framer-motion** (~70KB) - Animation Library
- **وضعیت**: استفاده در 40+ فایل
- **اولویت**: بالا (بیشترین تاثیر)
- **راه حل**: جایگزینی با CSS animations

#### دسته‌بندی فایل‌ها:

##### 🔴 اولویت بالا - Navbar Components (7 فایل):
- [ ] `src/components/ui/navbarcomponents/CartButton.tsx`
  - **انیمیشن**: badge bounce, dropdown
  - **پیچیدگی**: متوسط
  - **زمان**: 20 دقیقه

- [ ] `src/components/ui/navbarcomponents/UserMenu.tsx`
  - **انیمیشن**: dropdown menu, fade in/out
  - **پیچیدگی**: متوسط
  - **زمان**: 20 دقیقه

- [ ] `src/components/ui/navbarcomponents/SearchBar.tsx`
  - **انیمیشن**: expand/collapse, results fade
  - **پیچیدگی**: متوسط
  - **زمان**: 25 دقیقه

- [ ] `src/components/ui/navbarcomponents/navbar.tsx`
  - **انیمیشن**: scroll effects
  - **پیچیدگی**: پایین
  - **زمان**: 15 دقیقه

- [ ] `src/components/ui/navbarcomponents/Logo.tsx`
  - **انیمیشن**: hover effects
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

- [ ] `src/components/ui/navbarcomponents/MobileSearchOverlay.tsx`
  - **انیمیشن**: overlay slide, backdrop
  - **پیچیدگی**: متوسط
  - **زمان**: 20 دقیقه

- [ ] `src/components/ui/Mainheader.tsx`
  - **انیمیشن**: scroll-based transforms
  - **پیچیدگی**: بالا (useScroll, useTransform)
  - **زمان**: 40 دقیقه

**جمع**: 2.5 ساعت

##### 🟡 اولویت متوسط - UI Components (10 فایل):
- [ ] `src/components/ui/ImageWithLoader.tsx`
  - **انیمیشن**: fade in on load
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

- [ ] `src/components/ui/NavigationMenu.tsx`
  - **انیمیشن**: dropdown, submenu
  - **پیچیدگی**: متوسط
  - **زمان**: 25 دقیقه

- [ ] `src/components/ui/Button.tsx`
  - **انیمیشن**: hover, tap effects
  - **پیچیدگی**: پایین
  - **زمان**: 15 دقیقه

- [ ] `src/components/ui/megamenu.tsx`
  - **انیمیشن**: mega menu expand
  - **پیچیدگی**: متوسط
  - **زمان**: 30 دقیقه

- [ ] `src/components/ui/ProductCategoryPanel.tsx`
  - **انیمیشن**: panel slide
  - **پیچیدگی**: متوسط
  - **زمان**: 20 دقیقه

**جمع**: 1.5 ساعت

##### 🟢 اولویت پایین - Page Blocks (11 فایل):
- [ ] `src/components/page-blocks/FeaturedProducts.tsx`
  - **انیمیشن**: card hover, scroll reveal
  - **پیچیدگی**: پایین
  - **زمان**: 15 دقیقه

- [ ] `src/components/page-blocks/HeroGrid.tsx`
  - **انیمیشن**: stagger, fade in
  - **پیچیدگی**: متوسط
  - **زمان**: 20 دقیقه

- [ ] `src/components/page-blocks/FeatureGrid.tsx`
  - **انیمیشن**: grid items fade
  - **پیچیدگی**: پایین
  - **زمان**: 15 دقیقه

- [ ] `src/components/page-blocks/NewProducts.tsx`
  - **انیمیشن**: product cards
  - **پیچیدگی**: پایین
  - **زمان**: 15 دقیقه

- [ ] `src/components/page-blocks/PromotionalBanner.tsx`
  - **انیمیشن**: banner slide
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

- [ ] `src/components/page-blocks/FeatureItem.tsx`
  - **انیمیشن**: item reveal
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

- [ ] `src/components/page-blocks/CategoryGrid.tsx`
  - **انیمیشن**: grid animation
  - **پیچیدگی**: پایین
  - **زمان**: 15 دقیقه

- [x] `src/components/page-blocks/Marquee.tsx` ✅ **انجام شد**

- [ ] `src/components/page-blocks/PromoCard.tsx`
  - **انیمیشن**: card hover
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

**جمع**: 1.5 ساعت

##### 🔵 Pages & Forms (12 فایل):
- [ ] `src/components/froms/CompleteProfileForm.jsx`
  - **انیمیشن**: form transitions
  - **پیچیدگی**: متوسط
  - **زمان**: 20 دقیقه

- [ ] `src/app/not-found.tsx`
  - **انیمیشن**: 404 animation
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

- [ ] `src/app/checkout/payment/CheckoutClient.tsx`
  - **انیمیشن**: stepper, form transitions
  - **پیچیدگی**: بالا
  - **زمان**: 45 دقیقه

- [ ] `src/app/loading.tsx`
  - **انیمیشن**: loading spinner
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

- [ ] `src/app/(main)/about-us/page.tsx`
  - **انیمیشن**: scroll reveals
  - **پیچیدگی**: متوسط
  - **زمان**: 25 دقیقه

- [ ] `src/app/(main)/product/[productSlug]/components/ProductImageGallery.tsx`
  - **انیمیشن**: modal, zoom overlay
  - **پیچیدگی**: متوسط
  - **زمان**: 30 دقیقه

- [ ] `src/app/(main)/dashboard/components/SecurityActivity.tsx`
- [ ] `src/app/(main)/dashboard/components/user-settings.tsx`
- [ ] `src/app/(main)/dashboard/components/UserWallet.tsx`
- [ ] `src/app/(main)/dashboard/components/UserOverview.tsx`
- [ ] `src/app/(main)/dashboard/components/UserAddresses.tsx`
- [ ] `src/app/(main)/dashboard/components/UserTickets.tsx`
- [ ] `src/app/(main)/dashboard/components/UserOrders.tsx`
- [ ] `src/app/(main)/dashboard/components/DataManagement.tsx`
  - **انیمیشن**: dashboard transitions
  - **پیچیدگی**: پایین-متوسط
  - **زمان**: 10-15 دقیقه هر کدام (جمع: 2 ساعت)

- [ ] `src/app/(main)/products/ProductListingClient.tsx`
  - **انیمیشن**: filter panel, product grid
  - **پیچیدگی**: بالا
  - **زمان**: 40 دقیقه

- [ ] `src/app/(main)/dashboard/dashboard-client.tsx`
  - **انیمیشن**: sidebar, tab transitions
  - **پیچیدگی**: بالا
  - **زمان**: 45 دقیقه

- [ ] `src/app/error.tsx`
  - **انیمیشن**: error animation
  - **پیچیدگی**: پایین
  - **زمان**: 10 دقیقه

**جمع**: 5 ساعت

**جمع کل framer-motion**: ~10.5 ساعت

---

### 4️⃣ **gsap** (~50KB) - Animation Library
- **وضعیت**: استفاده در 1 فایل
- **اولویت**: بالا (آسان)
- **راه حل**: جایگزینی با CSS + Intersection Observer

#### فایل‌های استفاده‌کننده:
- [ ] `src/components/ui/AnimatedContent.tsx`
  - **انیمیشن**: scroll-triggered fade/slide
  - **پیچیدگی**: متوسط
  - **زمان**: 30 دقیقه
  - **راه حل**: استفاده از Intersection Observer API + CSS transitions

---

### 5️⃣ **react-confetti** (~20KB) - Confetti Animation
- **وضعیت**: استفاده در 1 فایل
- **اولویت**: بالا (آسان)
- **راه حل**: Lazy load با dynamic import

#### فایل‌های استفاده‌کننده:
- [ ] `src/app/checkout/payment/CheckoutClient.tsx`
  - **استفاده**: فقط موقع موفقیت checkout
  - **پیچیدگی**: خیلی پایین
  - **زمان**: 5 دقیقه
  - **راه حل**: `const Confetti = dynamic(() => import('react-confetti'), { ssr: false })`

---

## 📋 پلن اجرایی پیشنهادی

### فاز 1: Quick Wins (1 ساعت) 🚀
**هدف**: حداکثر تاثیر با کمترین زمان

1. [ ] **حذف فایل‌های .old** (5 دقیقه)
   ```bash
   rm src/app/(main)/product/[productSlug]/components/*.old.tsx
   ```

2. [ ] **Lazy load react-confetti** (5 دقیقه)
   - فایل: `CheckoutClient.tsx`

3. [ ] **جایگزینی AnimatedContent (gsap)** (30 دقیقه)
   - فایل: `AnimatedContent.tsx`

4. [ ] **حذف پکیج‌های unused** (5 دقیقه)
   ```bash
   npm uninstall graphql graphql-request lodash
   ```

5. [ ] **Lazy load Aurora (ogl)** (15 دقیقه)
   - فایل: `Aurora.tsx`

**صرفه‌جویی**: ~180KB

---

### فاز 2: Navbar Optimization (2.5 ساعت) 🎯
**هدف**: بهینه‌سازی کامپوننت‌های navbar (بیشترین استفاده)

1. [ ] CartButton.tsx (20 دقیقه)
2. [ ] UserMenu.tsx (20 دقیقه)
3. [ ] SearchBar.tsx (25 دقیقه)
4. [ ] navbar.tsx (15 دقیقه)
5. [ ] Logo.tsx (10 دقیقه)
6. [ ] MobileSearchOverlay.tsx (20 دقیقه)
7. [ ] Mainheader.tsx (40 دقیقه)

**صرفه‌جویی**: ~20KB (framer-motion هنوز در جاهای دیگه استفاده میشه)

---

### فاز 3: Swiper Migration (3.5 ساعت) 🔄
**هدف**: مهاجرت تمام Swiper به Embla

1. [ ] RelatedProducts.tsx (30 دقیقه)
2. [ ] YouMayAlsoLike.tsx (30 دقیقه)
3. [ ] FrequentlyBoughtTogether.tsx (30 دقیقه)
4. [ ] ProductImageGallery.tsx (2 ساعت)

**صرفه‌جویی**: ~40KB

---

### فاز 4: Page Blocks (1.5 ساعت) 📦
**هدف**: بهینه‌سازی کامپوننت‌های صفحه اصلی

1. [ ] FeaturedProducts.tsx (15 دقیقه)
2. [ ] HeroGrid.tsx (20 دقیقه)
3. [ ] FeatureGrid.tsx (15 دقیقه)
4. [ ] NewProducts.tsx (15 دقیقه)
5. [ ] PromotionalBanner.tsx (10 دقیقه)
6. [ ] FeatureItem.tsx (10 دقیقه)
7. [ ] CategoryGrid.tsx (15 دقیقه)

**صرفه‌جویی**: ~10KB

---

### فاز 5: Dashboard & Complex Pages (5 ساعت) 🏢
**هدف**: بهینه‌سازی صفحات پیچیده

1. [ ] Dashboard components (8 فایل) - 2 ساعت
2. [ ] ProductListingClient.tsx (40 دقیقه)
3. [ ] dashboard-client.tsx (45 دقیقه)
4. [ ] CheckoutClient.tsx (45 دقیقه)
5. [ ] about-us page (25 دقیقه)
6. [ ] سایر pages (30 دقیقه)

**صرفه‌جویی**: ~15KB

---

### فاز 6: Final Cleanup (30 دقیقه) 🧹
**هدف**: حذف پکیج‌های دیگر استفاده نشده

1. [ ] بررسی نهایی imports
2. [ ] حذف پکیج‌ها:
   ```bash
   npm uninstall framer-motion gsap swiper ogl react-confetti
   ```
3. [ ] Build و تست
4. [ ] بررسی bundle size

**صرفه‌جویی نهایی**: ~70KB (framer-motion)

---

## 📊 خلاصه صرفه‌جویی

| فاز | زمان | صرفه‌جویی |
|-----|------|-----------|
| فاز 1: Quick Wins | 1 ساعت | ~180KB |
| فاز 2: Navbar | 2.5 ساعت | ~20KB |
| فاز 3: Swiper | 3.5 ساعت | ~40KB |
| فاز 4: Page Blocks | 1.5 ساعت | ~10KB |
| فاز 5: Dashboard | 5 ساعت | ~15KB |
| فاز 6: Cleanup | 0.5 ساعت | ~70KB |
| **جمع کل** | **14 ساعت** | **~335KB** |

---

## 🎯 Bundle Size پیش‌بینی شده

```
فعلی:     356KB (gzipped)
بعد فاز 1: 176KB (-180KB) ✨
بعد فاز 3: 136KB (-40KB)
نهایی:    ~21KB (-335KB) 🎉
```

**توجه**: 21KB شامل React, Next.js و dependencies ضروری دیگر نیست. واقع‌بینانه‌تر: ~120-150KB

---

## 📝 نکات مهم

1. **تست بعد از هر فاز**: حتما بعد از هر فاز build بگیر و تست کن
2. **Git commit**: بعد از هر فاز commit کن
3. **Backup**: قبل از شروع یه branch جدید بساز
4. **اولویت**: اگه وقت محدوده، فقط فاز 1 و 2 رو انجام بده

---

## 🚀 دستورات مفید

```bash
# Build و بررسی bundle size
npm run build

# تست local
npm run dev

# بررسی dependencies استفاده نشده
npx depcheck

# بررسی bundle analyzer (بعد از نصب)
ANALYZE=true npm run build
```

---

**آخرین بروزرسانی**: $(date)
**وضعیت**: آماده برای شروع
