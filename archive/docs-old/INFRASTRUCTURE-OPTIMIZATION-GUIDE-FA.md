# 🏗️ راهنمای بهینه‌سازی زیرساخت - Infrastructure Optimization Guide

## 📊 وضعیت فعلی (Lighthouse Analysis)

### Performance Score: 75/100 (Mobile)

**مشکلات اصلی شناسایی شده:**
1. ❌ HTTP/1.1 به جای HTTP/2 (670ms potential savings)
2. ❌ Render blocking CSS (1,010ms delay)
3. ⚠️ Unused JavaScript (176KB - طبیعی برای Next.js)
4. ⚠️ Image optimization issues (14KB - sizes prop)
5. ⚠️ Legacy JavaScript polyfills (14KB - Babel config)

---

## 🔍 معماری زیرساخت شناسایی شده

### لایه‌های Performance (به ترتیب از بیرون به داخل):

```
Internet
    ↓
[Traefik v3.6.8] ← Reverse Proxy (HTTP/1.1 ⚠️)
    ↓
[HAProxy 3.0] ← Load Balancer + Compression
    ↓
[Varnish 7.5] ← HTTP Cache (10GB)
    ↓
[NGINX Brotli] ← Static Files + Compression
    ↓
[Next.js 15.4.5] ← Application (Port 3000)
```

### سرویس‌های پشتیبان:
- **PostgreSQL Cluster**: Primary + 2 Replicas + PgBouncer
- **Redis Sentinel**: Master + 2 Replicas + 3 Sentinels
- **ClickHouse Cluster**: 2 Shards (Analytics)
- **MinIO Cluster**: 4 Nodes + NGINX LB (Object Storage)

---

## 🚀 بهینه‌سازی‌های پیشنهادی

### 1️⃣ فعال‌سازی HTTP/2 در Traefik (بالاترین اولویت)

**مشکل**: Traefik فعلاً با HTTP/1.1 کار میکنه
**تاثیر**: 670ms کاهش زمان بارگذاری

#### راه‌حل:

**فایل**: `docker-compose.yml` - سرویس `traefik`

```yaml
traefik:
  image: "traefik:v3.6.8"
  command:
    # ... existing commands ...
    
    # ✅ اضافه کردن HTTP/2
    - "--entrypoints.web.http2.maxConcurrentStreams=250"
    - "--entrypoints.websecure.http2.maxConcurrentStreams=250"
    
    # ✅ فعال‌سازی HTTP/3 (اختیاری - برای آینده)
    - "--experimental.http3=true"
    - "--entrypoints.websecure.http3=true"
```

**تست**:
```bash
# بعد از restart Traefik
curl -I --http2 http://pixelstack.cloud
# باید ببینی: HTTP/2 200
```

---

### 2️⃣ بهینه‌سازی CSS Loading (Render Blocking)

**مشکل**: CSS فایل‌ها render رو block میکنن (1,010ms)
**تاثیر**: بیشترین تاثیر روی FCP (First Contentful Paint)

#### راه‌حل A: Critical CSS Extraction

**فایل**: `platform/apps/web/next.config.ts`

```typescript
// اضافه کردن به experimental
experimental: {
  optimizeCss: true, // ✅ فعال‌سازی CSS optimization
  // ... existing config
}
```

#### راه‌حل B: Font Optimization

**فایل**: `platform/apps/web/src/app/layout.tsx`

```typescript
import { Inter } from 'next/font/google'

const inter = Inter({
  subsets: ['latin'],
  display: 'swap', // ✅ جلوگیری از FOIT (Flash of Invisible Text)
  preload: true,
})

export default function RootLayout({ children }) {
  return (
    <html lang="fa" className={inter.className}>
      {children}
    </html>
  )
}
```

---

### 3️⃣ حذف Unused JavaScript (176KB)

**وضعیت**: این مقدار برای Next.js طبیعیه، اما میشه کمتر کرد

#### راه‌حل: Tree Shaking بهتر

**فایل**: `platform/apps/web/package.json`

```json
{
  "sideEffects": false
}
```

**فایل**: `platform/apps/web/next.config.ts` (قبلاً اضافه شده ✅)

```typescript
webpack: (config, { isServer, dev }) => {
  if (!dev && !isServer) {
    config.optimization.usedExports = true; // ✅ قبلاً فعاله
  }
  return config;
}
```

---

### 4️⃣ Image Optimization (14KB)

**مشکل**: sizes prop در Image component درست تنظیم نشده

#### راه‌حل: اضافه کردن sizes prop

**مثال**:
```tsx
// ❌ قبل
<Image src="/hero.jpg" alt="Hero" width={1920} height={1080} />

// ✅ بعد
<Image 
  src="/hero.jpg" 
  alt="Hero" 
  width={1920} 
  height={1080}
  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
  priority // برای hero images
/>
```

**فایل‌های نیاز به بررسی**:
- `platform/apps/web/src/components/page-blocks/HeroSection.tsx`
- `platform/apps/web/src/app/(main)/product/[productSlug]/components/ProductImageGallery.tsx`
- همه کامپوننت‌هایی که Image دارن

---

### 5️⃣ حذف Legacy Polyfills (14KB)

**مشکل**: Babel polyfills برای مرورگرهای قدیمی

#### راه‌حل: بروزرسانی browserslist

**فایل**: `platform/apps/web/package.json`

```json
{
  "browserslist": {
    "production": [
      ">0.5%",
      "not dead",
      "not op_mini all",
      "not IE 11"
    ],
    "development": [
      "last 1 chrome version",
      "last 1 firefox version",
      "last 1 safari version"
    ]
  }
}
```

---

### 6️⃣ HAProxy HTTP/2 Support

**فایل**: `performance/haproxy/haproxy.cfg`

```cfg
frontend http-in
    bind *:80
    bind *:443 ssl crt /path/to/cert.pem alpn h2,http/1.1 # ✅ HTTP/2
    
    # ... existing config
```

**نکته**: برای HTTP/2 نیاز به HTTPS هست

---

### 7️⃣ Varnish HTTP/2 Support

**مشکل**: Varnish 7.5 از HTTP/2 پشتیبانی نمیکنه (فقط HTTP/1.1)

#### راه‌حل: استفاده از Hitch (TLS Proxy)

```yaml
# docker-compose.yml
hitch:
  image: varnish/hitch:latest
  ports:
    - "443:443"
  volumes:
    - ./performance/hitch/hitch.conf:/etc/hitch/hitch.conf
  depends_on:
    - varnish-cache
```

**یا**: استفاده از Varnish Enterprise (پولی)

---

### 8️⃣ NGINX Brotli Compression

**وضعیت**: قبلاً فعاله ✅ (image: fholzer/nginx-brotli)

**بررسی تنظیمات**: `performance/nginx/nginx.conf`

```nginx
# باید این تنظیمات باشه:
brotli on;
brotli_comp_level 6;
brotli_types text/plain text/css application/json application/javascript text/xml application/xml;

gzip on;
gzip_vary on;
gzip_comp_level 6;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml;
```

---

## 📋 چک‌لیست اجرا (به ترتیب اولویت)

### فاز 1: Quick Wins (1 ساعت)
- [ ] 1. فعال‌سازی HTTP/2 در Traefik
- [ ] 2. اضافه کردن `optimizeCss: true` به Next.js
- [ ] 3. اضافه کردن `sideEffects: false` به package.json
- [ ] 4. بروزرسانی browserslist

### فاز 2: Image Optimization (2 ساعت)
- [ ] 5. اضافه کردن sizes prop به همه Image components
- [ ] 6. اضافه کردن priority به hero images
- [ ] 7. بررسی و بهینه‌سازی image formats (WebP/AVIF)

### فاز 3: Infrastructure (4 ساعت)
- [ ] 8. تنظیم HTTP/2 در HAProxy (نیاز به SSL)
- [ ] 9. بررسی Varnish cache hit rate
- [ ] 10. بررسی NGINX compression settings

### فاز 4: Testing & Monitoring
- [ ] 11. تست Lighthouse بعد از هر تغییر
- [ ] 12. مانیتور کردن metrics در Grafana
- [ ] 13. Load testing با Apache Bench یا k6

---

## 🎯 نتایج مورد انتظار

### بعد از فاز 1:
- **Performance Score**: 75 → 85 (+10)
- **FCP**: کاهش 500-700ms
- **LCP**: کاهش 300-500ms

### بعد از فاز 2:
- **Performance Score**: 85 → 90 (+5)
- **LCP**: کاهش 200-300ms اضافی

### بعد از فاز 3:
- **Performance Score**: 90 → 95+ (+5)
- **TTFB**: کاهش 100-200ms

---

## 🔧 دستورات مفید

### Restart Traefik:
```bash
docker-compose restart traefik
```

### بررسی HTTP/2:
```bash
curl -I --http2 http://pixelstack.cloud
```

### تست Performance:
```bash
# Lighthouse CLI
npx lighthouse http://pixelstack.cloud --only-categories=performance --view

# Apache Bench
ab -n 1000 -c 100 http://pixelstack.cloud/
```

### مانیتور Cache Hit Rate:
```bash
# Varnish stats
docker exec varnish-cache varnishstat -1 | grep cache_hit

# HAProxy stats
curl http://localhost:8404/stats
```

---

## 📚 منابع

- [Traefik HTTP/2 Docs](https://doc.traefik.io/traefik/routing/entrypoints/#http2)
- [Next.js Performance](https://nextjs.org/docs/app/building-your-application/optimizing)
- [HAProxy HTTP/2](https://www.haproxy.com/blog/haproxy-2-0-and-beyond#http-2)
- [Varnish + HTTP/2 (Hitch)](https://varnish-cache.org/docs/trunk/phk/ssl_again.html)

---

## ⚠️ نکات مهم

1. **HTTP/2 نیاز به HTTPS داره**: برای production باید SSL certificate داشته باشی
2. **Varnish HTTP/2**: نیاز به Hitch یا Varnish Enterprise
3. **Testing**: حتماً بعد از هر تغییر تست کن
4. **Monitoring**: Grafana رو چک کن که مشکلی پیش نیاد
5. **Backup**: قبل از تغییرات بزرگ، backup بگیر

---

**تاریخ ایجاد**: 2025
**آخرین بروزرسانی**: بعد از تحلیل Lighthouse
**وضعیت**: آماده برای اجرا ✅
