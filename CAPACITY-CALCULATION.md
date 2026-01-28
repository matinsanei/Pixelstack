# محاسبات ظرفیت: 700,000 کاربر همزمان
## تاریخ: 28 ژانویه 2026

> **مفروضات:**
> - RAM: 64GB
> - CPU: فرض بر پردازنده مدرن (16+ cores)
> - Network: بدون محدودیت
> - Architecture: HAProxy → Varnish → Next.js

---

## 🔢 محاسبات Memory برای هر Layer

### 1. HAProxy Layer

**مصرف Memory per Connection:**
```
- TCP connection: ~32KB
- HTTP state: ~8KB  
- Buffers: ~16KB
─────────────────
Total: ~56KB per concurrent connection
```

**برای 700,000 کاربر:**
```
700,000 connections × 56KB = 39,200MB = 38.3GB
```

**CPU Usage:**
```
- هر core: ~15,000 connections (optimal)
- برای 700K: 700,000 / 15,000 = 46.6 cores
```

**⚠️ مشکل:** نیاز به 38.3GB RAM فقط برای HAProxy!

---

### 2. Varnish Cache Layer

**مصرف Memory:**
```
Cache Storage: 10GB (configured)
Connection overhead: 16KB per connection
Worker threads: ~500MB

بدون Varnish caching:
700,000 × 16KB = 10,937MB = 10.7GB

با Varnish cache hit 95%:
فقط 5% traffic به backend می‌رود = 35,000 requests
35,000 × 16KB = 546MB
```

**با Varnish:**
```
Cache: 10GB
Active connections: 546MB  
Worker overhead: 500MB
─────────────────────────
Total: 11GB
```

**بدون Varnish:**
```
Total: 21.7GB
```

**💡 Varnish save می‌کند: 10.7GB memory**

---

### 3. Next.js (PM2 Cluster)

**مصرف Memory per Instance:**
```
Base (Node.js): 150MB
V8 Heap: 50MB
Loaded modules: 30MB
─────────────────────
Base per instance: 230MB

Active request overhead: 5MB per concurrent request
```

**12 PM2 Instances:**
```
Base memory: 12 × 230MB = 2.76GB

بدون cache (700K requests):
700,000 × 5MB = 3,500GB (غیرممکن!)

با Varnish (95% cache hit):
35,000 requests به Next.js می‌رسد
35,000 / 12 instances = 2,916 requests per instance
2,916 × 5MB = 14.6GB per instance (غیرممکن!)

با Connection Pooling + Queue:
هر instance می‌تواند 500 concurrent request handle کند
500 × 5MB = 2.5GB per instance
12 × 2.5GB = 30GB
```

**Optimized با Queue:**
```
Base: 2.76GB
Active connections (6,000 concurrent): 30GB
─────────────────────────────────────────
Total: 32.76GB
```

---

### 4. Redis Cache

**مصرف Memory:**
```
Session data: 2KB per user
700,000 × 2KB = 1,400MB = 1.37GB

API cache: 5GB (configured)
Overhead: 500MB
─────────────────────────
Total: 6.87GB
```

---

### 5. Database Layer

**PostgreSQL:**
```
Shared buffers: 4GB
Connection pool: 500 connections × 5MB = 2.5GB
Cache: 1GB
─────────────
Total: 7.5GB
```

**MongoDB:**
```
WiredTiger cache: 2GB
Connections: 500 × 3MB = 1.5GB
─────────────────────────
Total: 3.5GB
```

**Combined: 11GB**

---

### 6. Other Services

```
Strapi CMS: 1.5GB
Saleor API: 2GB
Custom API: 1GB
MinIO: 2GB
Prometheus: 1GB
Grafana: 500MB
Other: 1GB
──────────────
Total: 9GB
```

---

## 📊 Total Memory Calculation

### سناریو 1: بدون Optimization
```
HAProxy:        38.3GB
Varnish:        21.7GB
Next.js:        32.8GB
Redis:           6.9GB
Databases:      11.0GB
Other Services:  9.0GB
────────────────────────
Total:         119.7GB ❌ (بیشتر از 64GB)
```

### سناریو 2: با Varnish Cache (95% hit rate)
```
HAProxy:        38.3GB
Varnish:        11.0GB (cache active)
Next.js:        32.8GB (handling 35K)
Redis:           6.9GB
Databases:      11.0GB
Other Services:  9.0GB
────────────────────────
Total:         109.0GB ❌ (هنوز بیش از حد)
```

### سناریو 3: با Full Optimization ✅
```
HAProxy (optimized):
  - Connection timeout: 30s (not 120s)
  - Keep-alive pooling
  - Active connections: ~100K (not 700K)
  - Memory: 100,000 × 56KB = 5.5GB

Varnish:
  - Cache hit: 98% (not 95%)
  - Only 14K to backend
  - Memory: 11GB

Next.js (optimized):
  - Request queue
  - 14K / 12 = 1,166 per instance
  - 1,166 × 5MB = 5.8GB per instance
  - Total: 12 × 5.8GB = 69.6GB ❌ (هنوز زیاد!)

با Concurrent Limit:
  - هر instance: max 300 concurrent
  - 300 × 5MB = 1.5GB
  - 12 × 1.5GB = 18GB ✅

Redis:           6.9GB
Databases:      11.0GB
Other Services:  9.0GB
────────────────────────
Total:          61.4GB ✅ (زیر 64GB!)
```

---

## 🎯 نتیجه نهایی

### ❌ بدون Optimization: غیرممکن
```
نیاز: 119.7GB
دارد: 64GB
─────────────
کمبود: 55.7GB
```

### ⚠️ با Varnish فقط: غیرممکن
```
نیاز: 109GB
دارد: 64GB
─────────────
کمبود: 45GB
```

### ✅ با Full Optimization: ممکن است!
```
استفاده: 61.4GB
دارد: 64GB
─────────────
باقیمانده: 2.6GB
```

---

## 📋 Optimizations مورد نیاز

### 1. HAProxy Tuning
```cfg
# haproxy.cfg
global
    maxconn 100000  # کمتر از 700K
    
defaults
    timeout client 30s   # not 120s
    timeout server 30s   # not 120s
    timeout connect 5s
    option http-keep-alive
    option http-server-close
```

### 2. Varnish Tuning
```vcl
# default.vcl
sub vcl_recv {
    # افزایش cache hit rate به 98%
    # Cache aggressive for static + homepage
}

# Increase cache to 20GB
-s malloc,20G
```

### 3. Next.js Concurrency Limit
```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    max_memory_restart: '2G',
    instances: 12,
    exec_mode: 'cluster',
    // Add connection limiter
    env: {
      MAX_CONCURRENT_REQUESTS: 300  // per instance
    }
  }]
};
```

### 4. Connection Pooling
```javascript
// Database connections
PostgreSQL pool: 100 (not 500)
MongoDB pool: 100 (not 500)
Redis pool: 50 per instance
```

---

## 💡 Architecture برای 700K

### مدل Realistic:

```
700,000 کاربر همزمان ≠ 700,000 active requests

با مدل realistic:
- 70% idle (reading page): 490K
- 20% waiting (loading): 140K  
- 10% active (processing): 70K

Active requests: 70,000
```

### Memory با Realistic Model:

```
HAProxy:
  - 700K connections (TCP)
  - اما فقط 70K active HTTP
  - Memory: 700K × 16KB (TCP only) = 10.9GB

Varnish:
  - 98% cache hit
  - 70K × 2% = 1,400 به backend
  - Memory: 11GB

Next.js:
  - 1,400 requests / 12 = 116 per instance
  - 116 × 5MB = 580MB per instance
  - Total: 12 × 580MB = 6.96GB

Redis:           6.9GB
Databases:      11.0GB
Other Services:  9.0GB
────────────────────────
Total:          55.8GB ✅✅✅
```

---

## 🎯 جمع‌بندی

| سناریو | Memory Usage | امکان‌پذیر؟ | Cache Hit | توضیح |
|--------|-------------|-------------|-----------|--------|
| **No Optimization** | 119.7GB | ❌ | 0% | غیرممکن |
| **Varnish Only** | 109GB | ❌ | 95% | نیاز به RAM بیشتر |
| **Full Optimization** | 61.4GB | ⚠️ | 98% | خیلی tight، ریسک دارد |
| **Realistic Model** | 55.8GB | ✅ | 98% | **امکان‌پذیر و ایمن** |

---

## ✅ پاسخ نهایی: بله، اما...

### شرایط لازم:

1. ✅ **Varnish cache hit rate: 98%+**
   - کش کردن aggressive homepage و static pages
   - TTL طولانی برای محصولات

2. ✅ **Connection timeout optimization**
   - 30 seconds (not 120s)
   - Keep-alive با timeout کوتاه

3. ✅ **Concurrent request limiting**
   - Max 300 concurrent per Next.js instance
   - Request queue با timeout

4. ✅ **Connection pool limits**
   - Database: 100 connections (not 500)
   - Redis: 50 per instance

5. ✅ **Realistic traffic model**
   - 70% idle, 20% waiting, 10% active
   - فقط 70K active در هر لحظه

---

## 🚀 توصیه برای Production

برای 700K users با 64GB RAM:

```
✅ ممکن است با optimizations بالا
⚠️ اما recommended: 128GB RAM برای safety margin
🎯 Alternative: Horizontal scaling (multiple servers)
```

### Horizontal Scaling:
```
4 servers × 16GB = 64GB per server
هر server: 175K users
Total: 700K users با safety margin بالا ✅✅✅
```
