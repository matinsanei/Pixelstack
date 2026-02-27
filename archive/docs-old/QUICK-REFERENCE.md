# 🚀 Quick Reference - Bundle Optimization

## دستورات سریع

```bash
# Build و بررسی size
cd platform/apps/web
npm run build

# حذف فایل‌های .old
find src -name "*.old.tsx" -delete

# حذف پکیج‌های unused
npm uninstall graphql graphql-request lodash

# بعد از تکمیل فاز 3
npm uninstall swiper

# بعد از تکمیل فاز 6
npm uninstall framer-motion gsap ogl react-confetti
```

---

## پترن‌های جایگزینی

### 1. Framer Motion → CSS

**قبل:**
```tsx
import { motion } from 'framer-motion';

<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.5 }}
>
  Content
</motion.div>
```

**بعد:**
```tsx
<div className="animate-fade-in-up">
  Content
</div>
```

### 2. GSAP → Intersection Observer

**قبل:**
```tsx
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.to(el, {
  scrollTrigger: { trigger: el },
  opacity: 1,
  y: 0
});
```

**بعد:**
```tsx
const ref = useRef(null);

useEffect(() => {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animate-in');
      }
    },
    { threshold: 0.1 }
  );
  
  if (ref.current) observer.observe(ref.current);
  return () => observer.disconnect();
}, []);
```

### 3. Swiper → Embla

**قبل:**
```tsx
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';

<Swiper>
  <SwiperSlide>Slide 1</SwiperSlide>
</Swiper>
```

**بعد:**
```tsx
import useEmblaCarousel from 'embla-carousel-react';

const [emblaRef] = useEmblaCarousel({ loop: true });

<div className="embla" ref={emblaRef}>
  <div className="embla__container">
    <div className="embla__slide">Slide 1</div>
  </div>
</div>
```

### 4. Lazy Load

**قبل:**
```tsx
import Confetti from 'react-confetti';
```

**بعد:**
```tsx
import dynamic from 'next/dynamic';

const Confetti = dynamic(() => import('react-confetti'), { 
  ssr: false 
});
```

---

## فایل‌های کلیدی

### پکیج‌ها:
- `platform/apps/web/package.json`

### تنظیمات:
- `platform/apps/web/next.config.ts`
- `platform/apps/web/tailwind.config.js`

### استایل‌ها:
- `platform/apps/web/src/app/globals.css`
- `platform/apps/web/src/styles/animations.css`

### چک‌لیست‌ها:
- `OPTIMIZATION-CHECKLIST.md` - جزئیات کامل
- `OPTIMIZATION-PROGRESS.md` - پیگیری پیشرفت
- `PERFORMANCE-OPTIMIZATION-ANALYSIS.md` - تحلیل اولیه

---

## آمار سریع

| پکیج | حجم | فایل‌ها | اولویت |
|------|-----|---------|--------|
| framer-motion | 70KB | 40+ | 🔴 بالا |
| swiper | 40KB | 4 | 🔴 بالا |
| gsap | 50KB | 1 | 🟡 متوسط |
| ogl | 50KB | 1 | 🟡 متوسط |
| react-confetti | 20KB | 1 | 🟢 پایین |
| graphql* | 40KB | 0 | 🟢 حذف فوری |
| lodash* | 70KB | 0 | 🟢 حذف فوری |

*استفاده نمیشه

---

## مراحل بعد از هر تغییر

1. ✅ تست local: `npm run dev`
2. ✅ Build: `npm run build`
3. ✅ بررسی bundle size در output
4. ✅ Git commit
5. ✅ بروزرسانی OPTIMIZATION-PROGRESS.md

---

## لینک‌های مفید

- [Embla Carousel Docs](https://www.embla-carousel.com/)
- [Intersection Observer API](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)
- [Next.js Dynamic Import](https://nextjs.org/docs/advanced-features/dynamic-import)
- [Tailwind Animations](https://tailwindcss.com/docs/animation)
