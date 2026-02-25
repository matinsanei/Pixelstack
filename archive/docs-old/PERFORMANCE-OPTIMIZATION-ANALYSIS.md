# Performance Optimization Analysis - Web App Bundle

## Current Status
- **Performance Score**: 52/100 (Lighthouse)
- **Main Bundle**: `npm..pnpm-f32d785bc8919fab.js` (351.4 KB, 62% unused code)
- **LCP**: 6.3s (images not optimized, 6.3MB total)
- **TBT**: 660ms (JavaScript execution)
- **CLS**: 0.146 (layout shifts)

## Package Analysis Results

### ✅ CONFIRMED: Packages NOT Used in Web App (Can Remove Immediately)

#### 1. `graphql` + `graphql-request` (~30-40KB)
- **Status**: NOT used in web app
- **Found in**: Only in `platform/apps/admin-vip/` (different app)
- **Action**: Safe to remove from web app
- **Savings**: ~30-40KB

#### 2. `lodash` (~70KB)
- **Status**: NOT used in web app
- **Found in**: Only in test files in `cms-middleware/` (different workspace)
- **Action**: Safe to remove from web app
- **Savings**: ~70KB

#### 3. `ogl` (~50KB)
- **Status**: Used in ONLY 1 file
- **Location**: `platform/apps/web/src/components/ui/Aurora.tsx`
- **Usage**: WebGL renderer for Aurora effect
- **Action**: 
  - Option A: Remove if Aurora component is not critical
  - Option B: Lazy load Aurora component
- **Savings**: ~50KB (if removed) or ~50KB from initial bundle (if lazy loaded)

### ⚠️ PACKAGES CURRENTLY IN USE (Need Strategy)

#### 4. `swiper` (~40KB) - ACTIVELY USED
- **Status**: USED in multiple files
- **Locations**:
  - `HeroSection.tsx` (main hero slider)
  - `ProductImageGallery.tsx` (product images)
  - `RelatedProducts.tsx`, `FrequentlyBoughtTogether.tsx`, `YouMayAlsoLike.tsx`
- **Action**: CANNOT remove - actively used
- **Alternative**: Already using `embla-carousel` in Marquee - could migrate all sliders to embla
- **Effort**: High (would need to refactor 8+ files)
- **Savings**: ~40KB if migrated to embla

#### 5. `gsap` (~50KB) - USED
- **Status**: Used in 1 web file + cms-middleware
- **Location**: `platform/apps/web/src/components/ui/AnimatedContent.tsx`
- **Usage**: Scroll-triggered animations with ScrollTrigger
- **Action**: 
  - Option A: Replace with CSS animations + Intersection Observer
  - Option B: Lazy load AnimatedContent component
- **Effort**: Medium (1 file to refactor)
- **Savings**: ~50KB

#### 6. `react-confetti` (~20KB) - USED
- **Status**: Used in checkout success
- **Location**: `platform/apps/web/src/app/checkout/payment/CheckoutClient.tsx`
- **Usage**: Celebration animation on successful order
- **Action**: Lazy load (only loads when user completes checkout)
- **Effort**: Low (add dynamic import)
- **Savings**: ~20KB from initial bundle

#### 7. `framer-motion` (~60-80KB) - HEAVILY USED
- **Status**: Used in 15+ files
- **Usage**: Animations throughout the app
- **Action**: 
  - Option A: Replace with CSS animations (high effort)
  - Option B: Keep but optimize imports (use specific imports)
- **Effort**: Very High
- **Savings**: ~60-80KB (if fully replaced)

## Recommended Action Plan

### 🚀 Phase 1: Quick Wins (5 minutes, ~120KB savings)

Remove unused packages:
```bash
cd platform/apps/web
npm uninstall graphql graphql-request lodash
```

**Expected Savings**: ~100-110KB
**Risk**: Zero (not used in web app)
**Effort**: 1 command

### 🎯 Phase 2: Lazy Loading (15 minutes, ~70KB from initial bundle)

#### 2.1 Lazy Load react-confetti
```typescript
// In CheckoutClient.tsx
const Confetti = dynamic(() => import('react-confetti'), { ssr: false });
```

#### 2.2 Lazy Load Aurora component (if used)
```typescript
const Aurora = dynamic(() => import('@/components/ui/Aurora'), { ssr: false });
```

**Expected Savings**: ~70KB from initial bundle
**Risk**: Low (components load on demand)
**Effort**: 15 minutes

### 🔧 Phase 3: Replace GSAP (30 minutes, ~50KB savings)

Replace `AnimatedContent.tsx` with CSS + Intersection Observer:

```typescript
// New implementation without GSAP
import { useEffect, useRef, ReactNode } from 'react';

interface AnimatedContentProps {
  children: ReactNode;
  direction?: 'up' | 'down' | 'left' | 'right';
  delay?: number;
}

const AnimatedContent: React.FC<AnimatedContentProps> = ({ 
  children, 
  direction = 'up',
  delay = 0 
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('animate-in');
          }
        });
      },
      { threshold: 0.1 }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div 
      ref={ref} 
      className={`opacity-0 transition-all duration-800 ${
        direction === 'up' ? 'translate-y-10' : 
        direction === 'down' ? '-translate-y-10' :
        direction === 'left' ? 'translate-x-10' :
        '-translate-x-10'
      }`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
};
```

Add to `tailwind.config.js`:
```javascript
theme: {
  extend: {
    keyframes: {
      'fade-in': {
        '0%': { opacity: '0', transform: 'translateY(20px)' },
        '100%': { opacity: '1', transform: 'translateY(0)' }
      }
    }
  }
}
```

Then uninstall:
```bash
npm uninstall gsap
```

**Expected Savings**: ~50KB
**Risk**: Low (simple animation replacement)
**Effort**: 30 minutes

### 🎨 Phase 4: Swiper Migration (Optional, 2-3 hours, ~40KB)

Migrate all Swiper instances to embla-carousel (already installed):
- HeroSection.tsx
- ProductImageGallery.tsx
- RelatedProducts.tsx
- FrequentlyBoughtTogether.tsx
- YouMayAlsoLike.tsx

**Expected Savings**: ~40KB
**Risk**: Medium (need to test all sliders)
**Effort**: 2-3 hours

### 🔥 Phase 5: Framer Motion Optimization (Optional, High Effort)

Two approaches:
1. **Keep but optimize**: Use specific imports instead of full package
2. **Replace**: Migrate to CSS animations (very high effort)

**Expected Savings**: ~20-80KB depending on approach
**Risk**: High (used extensively)
**Effort**: 1-2 days for full replacement

## Summary Table

| Package | Size | Status | Action | Effort | Savings | Risk |
|---------|------|--------|--------|--------|---------|------|
| graphql + graphql-request | ~40KB | Not used | Remove | 1 min | 40KB | Zero |
| lodash | ~70KB | Not used | Remove | 1 min | 70KB | Zero |
| ogl | ~50KB | 1 file | Lazy load | 5 min | 50KB* | Low |
| react-confetti | ~20KB | 1 file | Lazy load | 5 min | 20KB* | Low |
| gsap | ~50KB | 1 file | Replace | 30 min | 50KB | Low |
| swiper | ~40KB | 8+ files | Migrate | 2-3 hrs | 40KB | Medium |
| framer-motion | ~70KB | 15+ files | Optimize | 1-2 days | 20-70KB | High |

*From initial bundle, still loads on demand

## Total Potential Savings

- **Phase 1 (Quick Wins)**: ~110KB (5 minutes)
- **Phase 2 (Lazy Loading)**: ~70KB from initial bundle (15 minutes)
- **Phase 3 (GSAP Replacement)**: ~50KB (30 minutes)
- **Total Easy Wins**: ~230KB reduction in ~50 minutes

## Next Steps

1. ✅ Start with Phase 1 (remove unused packages)
2. ✅ Implement Phase 2 (lazy loading)
3. ✅ Implement Phase 3 (GSAP replacement)
4. ⏸️ Evaluate Phase 4 & 5 based on results

## Additional Optimizations Needed

Beyond JavaScript bundle:
- **Images**: 6.3MB needs compression and CDN
- **HTTP/2**: Enable on server
- **Code splitting**: Review webpack configuration
- **CSS**: Minimize render-blocking CSS

---

**Generated**: $(date)
**Analyzed Bundle**: npm..pnpm-f32d785bc8919fab.js (351.4 KB)
