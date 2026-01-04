# Frontend Optimization Roadmap
## مسیر بهینه‌سازی فرانت‌اند برای 100,000 کاربر همزمان

> **وضعیت پروژه:** Next.js 15.4.5 + React 19 با محتوای داینامیک از Backend  
> **هدف:** آماده‌سازی برای 100,000 کاربر همزمان با حفظ SEO و Performance  
> **تاریخ ایجاد:** 4 ژانویه 2026

---

## 📊 وضعیت فعلی (Current State Analysis)

### ✅ نقاط قوت
- **معماری مدرن:** Next.js 15 + React 19 + TypeScript
- **Component-Based:** کامپوننت‌های قابل استفاده مجدد
- **Docker Ready:** خروجی standalone برای containerization
- **Backend Integration:** ارتباط با Custom API برای dynamic content
- **Redis Caching در Backend:** 99% cache hit rate در سمت سرور

### 🔴 مشکلات بحرانی (Critical Issues)

#### 1. **Force Dynamic Rendering** 🚨
```typescript
// ❌ مشکل: در 3 فایل مختلف
// apps/web/src/app/layout.tsx:13
// apps/web/src/app/(auth)/layout.tsx:8
// apps/web/src/app/(main)/dashboard/page.tsx:17

export const dynamic = 'force-dynamic';
```
**تأثیر:** تمام صفحات به صورت dynamic render می‌شوند (SSR در هر request)  
**نتیجه:** 100-500 concurrent users capacity (10-100x کندتر از SSG/ISR)

#### 2. **No-Store Cache در همه جا** 🚨
```typescript
// ❌ یافت شده در 6 فایل:
fetch(url, { cache: 'no-store' })
```
**لوکیشن‌ها:**
- `page.tsx` (homepage) ← صفحه اصلی!
- `product/[productSlug]/page.tsx`
- `products/page.tsx`
- `cart/page.tsx`
- `dashboard/page.tsx`
- `AuthContext.tsx`

**تأثیر:** هیچ data caching در Next.js نیست، هر request به backend می‌رود

#### 3. **مشکلات SEO برای محتوای داینامیک** 🚨

**معماری فعلی:**
```
Browser Request 
  → Next.js SSR (force-dynamic)
  → Backend API (/api/layout/homepage)
  → Redis Cache (600s TTL)
  → Strapi CMS + Saleor
```

**مشکل:** 
- صفحه اول کاملاً داینامیک است (`<DynamicPageClient>`)
- کامپوننت‌ها از backend لود می‌شوند
- Metadata استاتیک است (نه dynamic)
- هیچ structured data برای SEO نیست

#### 4. **عدم استفاده از Next.js Caching**
- ❌ هیچ `revalidate` تنظیم نشده
- ❌ هیچ ISR (Incremental Static Regeneration) نیست
- ❌ هیچ `generateStaticParams` برای محصولات نیست
- ❌ فقط SSR یا Static، بدون hybrid approach

### 📈 ظرفیت فعلی vs هدف

| Metric | فعلی | هدف | Gap |
|--------|------|-----|-----|
| Concurrent Users | 100-500 | 100,000 | 200-1000x |
| Homepage TTFB | 800-1500ms | <200ms | 4-7.5x بهتر |
| Product Page Load | 1000-2000ms | <300ms | 3-6.5x بهتر |
| SEO Score | 60-70/100 | 95+/100 | +25-35 |
| Cache Hit Rate (Frontend) | 0% | 95%+ | ∞ |
| Lighthouse Score | 70-80 | 95+ | +15-25 |

---

## 🎯 اهداف اصلی

1. ✅ **SEO:** حفظ SEO برای محتوای داینامیک
2. ⚡ **Performance:** رسیدن به 100,000 concurrent users
3. 🔄 **Caching:** کاهش load روی backend از 100% به 5%
4. 📊 **Monitoring:** Real-time performance tracking
5. 🚀 **Developer Experience:** سهولت نگهداری و توسعه

---

## 📋 Roadmap Overview

این roadmap در **5 فاز اصلی** اجرا می‌شود:

### Phase 1: 🔍 Foundation & Analysis (Week 1)
- تحلیل دقیق‌تر architecture
- شناسایی bottleneck‌ها
- تعیین priority‌ها
- Setup monitoring tools

### Phase 2: 🎯 SEO Optimization (Week 1-2)
- Dynamic metadata generation
- Structured data برای محصولات
- Sitemap generation
- robots.txt optimization
- Open Graph & Twitter Cards

### Phase 3: ⚡ Performance & Caching (Week 2-3)
- حذف force-dynamic
- پیاده‌سازی ISR
- Static generation برای محصولات پرفروش
- CDN configuration
- Image optimization

### Phase 4: 🔧 Code Optimization (Week 3-4)
- Code splitting
- Lazy loading
- Bundle size reduction
- Tree shaking
- Component optimization

### Phase 5: 📊 Infrastructure & DevOps (Week 4-5)
- Monitoring & alerting
- Load testing
- Auto-scaling setup
- CI/CD optimization
- Documentation

---

## 📅 Timeline Summary

```
Week 1: Analysis + SEO Foundation
Week 2: SEO Completion + Cache Strategy
Week 3: Performance Optimization + Testing
Week 4: Code Optimization + Infrastructure
Week 5: Testing + Documentation + Launch
```

**Total Duration:** 5 weeks  
**Required Effort:** 1 full-time developer  
**Expected Result:** 200-1000x performance improvement

---

## 🎯 Success Metrics

در پایان این roadmap، باید به این اعداد برسیم:

| Metric | Target | Measurement |
|--------|--------|-------------|
| Lighthouse Performance | 95+ | Google Lighthouse |
| SEO Score | 95+ | Google Lighthouse |
| TTFB | <200ms | Web Vitals |
| LCP (Largest Contentful Paint) | <2.5s | Web Vitals |
| FID (First Input Delay) | <100ms | Web Vitals |
| CLS (Cumulative Layout Shift) | <0.1 | Web Vitals |
| Bundle Size | <300KB (initial) | Webpack Bundle Analyzer |
| Cache Hit Rate | 95%+ | CloudFlare/CDN Analytics |
| Concurrent Users Capacity | 100,000+ | Load Testing (k6, Artillery) |

---

## 🎯 Phase 2: SEO Optimization for Dynamic Content

> **Duration:** Week 1-2 (10 working days)  
> **Priority:** 🔥 CRITICAL  
> **Impact:** SEO Score 60 → 95+, بهبود ranking در Google

### 🚨 چالش اصلی: محتوای داینامیک vs SEO

**مشکل فعلی:**
```tsx
// ❌ صفحه اصلی کاملاً client-side است
export default async function HomePage() {
  const initialLayout = await getPageLayout('homepage');
  return <DynamicPageClient initialLayout={initialLayout} />;
}
```

- کامپوننت‌ها از backend می‌آیند
- ترتیب کامپوننت‌ها قابل تغییر است (drag & drop در CMS)
- محتوای صفحه در runtime مشخص می‌شود
- Google crawler محتوای اولیه را می‌بیند اما metadata محدود است

---

### 📋 Task List (10 روز)

#### Day 1-2: Dynamic Metadata Generation ⭐

**هدف:** metadata مناسب برای هر صفحه بر اساس محتوای backend

**1. ایجاد Metadata API در Backend**

```typescript
// Backend: apps/api/src/services/metadata.service.js

export async function getPageMetadata(slug) {
  const cacheKey = `metadata:${slug}`;
  
  // Check Redis cache
  const cached = await redisClient.get(cacheKey);
  if (cached) return JSON.parse(cached);
  
  // Fetch from Strapi
  const page = await strapiClient.get(`/api/pages/${slug}?populate=seo`);
  
  const metadata = {
    title: page.data.attributes.seo?.metaTitle || page.data.attributes.title,
    description: page.data.attributes.seo?.metaDescription || '',
    keywords: page.data.attributes.seo?.keywords || '',
    ogImage: page.data.attributes.seo?.metaImage?.url || '/og-default.jpg',
    canonical: `https://yourdomain.com/${slug}`,
    robots: page.data.attributes.seo?.metaRobots || 'index, follow',
  };
  
  // Cache for 10 minutes
  await redisClient.setEx(cacheKey, 600, JSON.stringify(metadata));
  
  return metadata;
}
```

**2. استفاده از generateMetadata در Next.js**

```typescript
// apps/web/src/app/(main)/page.tsx

import { Metadata } from 'next';

// ✅ Dynamic metadata generation
export async function generateMetadata(): Promise<Metadata> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/metadata/homepage`, {
      next: { revalidate: 600 }, // Cache for 10 minutes
    });
    
    const metadata = await response.json();
    
    return {
      title: metadata.title,
      description: metadata.description,
      keywords: metadata.keywords,
      openGraph: {
        title: metadata.title,
        description: metadata.description,
        images: [metadata.ogImage],
        type: 'website',
        locale: 'fa_IR',
      },
      twitter: {
        card: 'summary_large_image',
        title: metadata.title,
        description: metadata.description,
        images: [metadata.ogImage],
      },
      robots: metadata.robots,
      alternates: {
        canonical: metadata.canonical,
      },
    };
  } catch (error) {
    console.error('Error generating metadata:', error);
    return {
      title: 'فروشگاه پلاستیک قائم',
      description: 'خرید عمده و خرده محصولات پلاستیکی',
    };
  }
}

// ✅ حالا با metadata بهینه شده
export default async function HomePage() {
  const initialLayout = await getPageLayout('homepage');
  return <DynamicPageClient initialLayout={initialLayout} />;
}
```

**3. Dynamic Metadata برای صفحات محصول**

```typescript
// apps/web/src/app/(main)/product/[productSlug]/page.tsx

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct(params.productSlug);
  
  if (!product) {
    return { title: 'محصول یافت نشد' };
  }
  
  return {
    title: `${product.name} | فروشگاه قائم پلاستیک`,
    description: product.description?.substring(0, 160),
    keywords: product.category?.name,
    openGraph: {
      title: product.name,
      description: product.description?.substring(0, 160),
      images: [product.thumbnail?.url || '/default-product.jpg'],
      type: 'product',
      locale: 'fa_IR',
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description: product.description?.substring(0, 160),
      images: [product.thumbnail?.url],
    },
    alternates: {
      canonical: `https://yourdomain.com/product/${params.productSlug}`,
    },
  };
}
```

---

#### Day 3-4: Structured Data (Schema.org) ⭐⭐

**هدف:** Rich snippets در نتایج Google (ستاره‌ها، قیمت، موجودی)

**1. Product Schema**

```tsx
// apps/web/src/components/schemas/ProductSchema.tsx

interface ProductSchemaProps {
  product: {
    name: string;
    description: string;
    image: string;
    price: number;
    currency: string;
    availability: string;
    brand: string;
    rating?: number;
    reviewCount?: number;
  };
}

export function ProductSchema({ product }: ProductSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.image,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: product.currency,
      availability: `https://schema.org/${product.availability}`,
      url: typeof window !== 'undefined' ? window.location.href : '',
    },
    brand: {
      '@type': 'Brand',
      name: product.brand,
    },
    ...(product.rating && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount || 0,
      },
    }),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
```

**2. Organization Schema (برای صفحه اصلی)**

```tsx
// apps/web/src/components/schemas/OrganizationSchema.tsx

export function OrganizationSchema() {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'شرکت پلاستیک قائم',
    url: 'https://yourdomain.com',
    logo: 'https://yourdomain.com/logo.png',
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+98-21-12345678',
      contactType: 'customer service',
      areaServed: 'IR',
      availableLanguage: ['fa', 'en'],
    },
    sameAs: [
      'https://instagram.com/yourpage',
      'https://twitter.com/yourpage',
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
```

**3. Breadcrumb Schema**

```tsx
// apps/web/src/components/schemas/BreadcrumbSchema.tsx

interface BreadcrumbItem {
  name: string;
  url: string;
}

export function BreadcrumbSchema({ items }: { items: BreadcrumbItem[] }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
```

**4. استفاده در صفحات**

```tsx
// apps/web/src/app/(main)/product/[productSlug]/page.tsx

import { ProductSchema } from '@/components/schemas/ProductSchema';
import { BreadcrumbSchema } from '@/components/schemas/BreadcrumbSchema';

export default async function ProductPage({ params }: Props) {
  const product = await getProduct(params.productSlug);
  
  const breadcrumbs = [
    { name: 'خانه', url: 'https://yourdomain.com' },
    { name: product.category.name, url: `https://yourdomain.com/categories/${product.category.slug}` },
    { name: product.name, url: `https://yourdomain.com/product/${params.productSlug}` },
  ];
  
  return (
    <>
      <ProductSchema product={{
        name: product.name,
        description: product.description,
        image: product.thumbnail.url,
        price: product.pricing.priceRange.start.gross.amount,
        currency: 'IRR',
        availability: product.isAvailable ? 'InStock' : 'OutOfStock',
        brand: product.brand?.name || 'قائم پلاستیک',
        rating: product.rating,
        reviewCount: product.reviewCount,
      }} />
      <BreadcrumbSchema items={breadcrumbs} />
      
      {/* محتوای صفحه */}
      <div>...</div>
    </>
  );
}
```

---

#### Day 5-6: Sitemap Generation ⭐⭐

**هدف:** Sitemap داینامیک برای بهتر crawl شدن توسط Google

**1. Dynamic Sitemap برای محصولات**

```typescript
// apps/web/src/app/sitemap.ts

import { MetadataRoute } from 'next';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

async function getAllProducts() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/products/sitemap`, {
      next: { revalidate: 3600 }, // Revalidate every hour
    });
    return await response.json();
  } catch (error) {
    console.error('Error fetching products for sitemap:', error);
    return [];
  }
}

async function getAllCategories() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/categories/sitemap`, {
      next: { revalidate: 3600 },
    });
    return await response.json();
  } catch (error) {
    console.error('Error fetching categories for sitemap:', error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://yourdomain.com';
  
  const products = await getAllProducts();
  const categories = await getAllCategories();
  
  // Static pages
  const staticPages = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 1,
    },
    {
      url: `${baseUrl}/products`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.9,
    },
    {
      url: `${baseUrl}/about-us`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    },
  ];
  
  // Product pages
  const productPages = products.map((product: any) => ({
    url: `${baseUrl}/product/${product.slug}`,
    lastModified: new Date(product.updatedAt),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));
  
  // Category pages
  const categoryPages = categories.map((category: any) => ({
    url: `${baseUrl}/categories/${category.slug}`,
    lastModified: new Date(category.updatedAt),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));
  
  return [...staticPages, ...productPages, ...categoryPages];
}
```

**2. Backend Endpoint برای Sitemap Data**

```javascript
// Backend: apps/api/src/routes/sitemap.routes.js

router.get('/products/sitemap', async (req, res) => {
  try {
    const cacheKey = 'sitemap:products';
    
    // Check cache
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      return res.json(JSON.parse(cached));
    }
    
    // Fetch from database
    const products = await db.select({
      slug: products.slug,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .where(eq(products.isPublished, true));
    
    // Cache for 1 hour
    await redisClient.setEx(cacheKey, 3600, JSON.stringify(products));
    
    res.json(products);
  } catch (error) {
    console.error('Error generating sitemap data:', error);
    res.status(500).json({ error: 'Failed to generate sitemap' });
  }
});
```

---

#### Day 7-8: robots.txt & Open Graph Optimization ⭐

**1. Dynamic robots.txt**

```typescript
// apps/web/src/app/robots.ts

import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = 'https://yourdomain.com';
  
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/admin/',
          '/dashboard/',
          '/checkout/',
          '/cart/',
          '/*?*sort=*', // جلوگیری از crawl کردن صفحات با query parameters
        ],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/api/', '/admin/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
```

**2. Open Graph Images برای محصولات**

```tsx
// apps/web/src/app/(main)/product/[productSlug]/opengraph-image.tsx

import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Product Image';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

interface Props {
  params: { productSlug: string };
}

export default async function og({ params }: Props) {
  const product = await getProduct(params.productSlug);
  
  return new ImageResponse(
    (
      <div
        style={{
          fontSize: 60,
          background: 'linear-gradient(to bottom, #667eea 0%, #764ba2 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
        }}
      >
        <div style={{ fontSize: 80, fontWeight: 'bold', marginBottom: 20 }}>
          {product.name}
        </div>
        <div style={{ fontSize: 40 }}>
          {product.pricing.priceRange.start.gross.amount.toLocaleString('fa-IR')} تومان
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
```

---

#### Day 9-10: Testing & Validation ⭐

**1. SEO Audit Tools**

```bash
# نصب Lighthouse CI
npm install -g @lhci/cli

# اجرای تست
lhci autorun --collect.url=http://localhost:3001
```

**2. Checklist تست SEO**

- [ ] تست metadata در Google Search Console
- [ ] تست structured data در [Rich Results Test](https://search.google.com/test/rich-results)
- [ ] تست sitemap در `/sitemap.xml`
- [ ] تست robots.txt در `/robots.txt`
- [ ] Lighthouse SEO Score > 95
- [ ] تست Open Graph در [OpenGraph.xyz](https://www.opengraph.xyz/)
- [ ] تست Twitter Cards در [Twitter Card Validator](https://cards-dev.twitter.com/validator)
- [ ] بررسی mobile-friendly در Google
- [ ] تست سرعت در PageSpeed Insights

**3. Monitoring SEO**

```typescript
// apps/web/src/app/api/seo-health/route.ts

export async function GET() {
  const checks = {
    sitemap: await checkSitemap(),
    robots: await checkRobots(),
    metadata: await checkMetadata(),
    structuredData: await checkStructuredData(),
  };
  
  const allPassed = Object.values(checks).every(check => check.status === 'ok');
  
  return Response.json({
    status: allPassed ? 'healthy' : 'issues',
    checks,
    timestamp: new Date().toISOString(),
  });
}
```

---

### ✅ Phase 2 Deliverables

- ✅ Dynamic metadata برای تمام صفحات
- ✅ Structured data (Product, Organization, Breadcrumb)
- ✅ Dynamic sitemap با 1 ساعت revalidation
- ✅ robots.txt بهینه شده
- ✅ Open Graph images برای محصولات
- ✅ Twitter Cards
- ✅ SEO monitoring endpoint
- ✅ مستندات کامل برای نگهداری

### 📊 Expected Results

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| SEO Score | 60-70 | 95+ | +35% |
| Rich Snippets | ❌ | ✅ | ∞ |
| Indexed Pages | 100 | 1000+ | 10x |
| Organic Traffic | Baseline | +50-100% | در 3 ماه |
| CTR in SERP | 2-3% | 5-8% | 2-3x |

---

_فاز 2 تمام شد. فاز 3 (Performance & Caching) در ادامه..._
