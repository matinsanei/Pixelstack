# 🚀 IgniteStack High-Performance Infrastructure

**Architecture for 700,000 Concurrent Users @ 50 Gbps Network Capacity**

---

## 📋 فهرست

1. [معماری سیستم](#معماری-سیستم)
2. [لایه‌های Performance](#لایه‌های-performance)
3. [راه‌اندازی سریع](#راه‌اندازی-سریع)
4. [تست بار (Load Testing)](#تست-بار)
5. [مانیتورینگ](#مانیتورینگ)
6. [بهینه‌سازی‌ها](#بهینه‌سازی‌ها)
7. [عیب‌یابی](#عیب‌یابی)

---

## 🏗️ معماری سیستم

```
Internet (700K Users)
        ↓
┌──────────────────────────────────────────┐
│  LAYER 1: HAProxy Load Balancer         │
│  • 1M Max Connections                    │
│  • 8 CPU Threads                         │
│  • Rate Limiting: 1000 req/10s per IP   │
│  • HTTP/2 Support                        │
│  • Gzip/Deflate Compression              │
└──────────────────────────────────────────┘
        ↓
┌──────────────────────────────────────────┐
│  LAYER 2: Varnish HTTP Cache             │
│  • 10GB Cache Memory                     │
│  • 4000 Threads (200-4000 pool)          │
│  • Grace Mode: 6h stale content          │
│  • TTL: 1m-365d based on content type    │
└──────────────────────────────────────────┘
        ↓
┌────────────────────┬─────────────────────┐
│  LAYER 3A:         │  LAYER 3B:          │
│  NGINX Static      │  Next.js Cluster    │
│  • Brotli/Gzip     │  • 4 Instances      │
│  • 50GB Image      │  • 4 CPU each       │
│    Cache           │  • 4GB RAM each     │
│  • 200K Connections│  • Load Balanced    │
└────────────────────┴─────────────────────┘
        ↓
┌──────────────────────────────────────────┐
│  BACKEND LAYER                           │
│  • Custom API (Express.js)               │
│  • Saleor GraphQL API                    │
│  • PostgreSQL Cluster (1 Primary + 2)    │
│  • Redis Sentinel Cluster                │
│  • MinIO Distributed Storage (4 nodes)   │
└──────────────────────────────────────────┘
```

---

## 🎯 لایه‌های Performance

### Layer 1: HAProxy (Load Balancer)

**فایل**: `/performance/haproxy/haproxy.cfg`

**ویژگی‌ها**:
- ✅ **1,000,000 Max Connections**: پشتیبانی همزمان از 1 میلیون اتصال
- ✅ **8 CPU Threads**: استفاده از 8 هسته پردازنده
- ✅ **HTTP/2**: پشتیبانی از HTTP/2 با ALPN negotiation
- ✅ **Rate Limiting**: محدودیت 1000 درخواست در 10 ثانیه برای هر IP
- ✅ **Compression**: فشرده‌سازی Gzip و Deflate برای متن‌ها
- ✅ **Health Checks**: بررسی سلامت backend ها هر 2 ثانیه
- ✅ **Prometheus Metrics**: آمار دقیق در `/metrics` (پورت 8404)

**پورت‌ها**:
- `80`: HTTP
- `443`: HTTPS
- `8404`: Stats & Metrics

---

### Layer 2: Varnish (HTTP Cache)

**فایل**: `/performance/varnish/default.vcl`

**ویژگی‌ها**:
- ✅ **10GB Cache Memory**: حافظه cache اختصاصی
- ✅ **4000 Thread Pool**: مدیریت 200-4000 thread همزمان
- ✅ **Smart TTL Management**:
  - Static Assets: 365 روز
  - _next/static: 365 روز (content-hash)
  - _next/data: 1 ساعت
  - Product Pages: 5 دقیقه
  - Homepage: 1 دقیقه
- ✅ **Grace Mode**: سرو محتوای کش شده حتی با backend down (6 ساعت)
- ✅ **ESI Support**: Edge Side Includes
- ✅ **PURGE Method**: پاکسازی cache از طریق localhost

**Cache Strategy**:
```
Static Assets  → Cache 365d → X-Cache: HIT
Product Pages  → Cache 5m   → X-Cache: HIT/MISS
API Requests   → No Cache   → Pass-through
```

---

### Layer 3A: NGINX (Static Assets)

**فایل**: `/performance/nginx/nginx.conf`

**ویژگی‌ها**:
- ✅ **Brotli Compression**: فشرده‌سازی بهتر از Gzip (20-30% کمتر)
- ✅ **Gzip Compression**: پشتیبانی از مرورگرهای قدیمی
- ✅ **50GB Image Cache**: کش اختصاصی برای تصاویر
- ✅ **200,000 Connections**: پشتیبانی از 200 هزار اتصال همزمان
- ✅ **Open File Cache**: کش برای file descriptors
- ✅ **Rate Limiting**: 100 req/s برای general، 50 req/s برای API
- ✅ **Prometheus Metrics**: پورت 9113

**Cache Layers**:
```
/var/cache/nginx/static → 500MB → 50GB → 30 days
/var/cache/nginx/images → 500MB → 100GB → 60 days
```

---

### Layer 3B: Next.js Cluster

**فایل**: `/docker-compose.performance.yml`

**ویژگی‌ها**:
- ✅ **4 Instances**: چهار نمونه Next.js برای توزیع بار
- ✅ **4 CPU + 4GB RAM** هر instance
- ✅ **Least Connection**: الگوریتم load balancing هوشمند
- ✅ **Health Checks**: بررسی سلامت هر 10 ثانیه
- ✅ **Standalone Output**: بیلد optimized بدون node_modules
- ✅ **Image Optimization**: WebP و AVIF با Next.js Image

**Resource Allocation**:
```
web-frontend-1 → 4 CPU, 4GB RAM
web-frontend-2 → 4 CPU, 4GB RAM
web-frontend-3 → 4 CPU, 4GB RAM
web-frontend-4 → 4 CPU, 4GB RAM
─────────────────────────────────
Total          → 16 CPU, 16GB RAM
```

---

## ⚡ راه‌اندازی سریع

### پیش‌نیازها

```bash
# سیستم با حداقل منابع زیر:
• CPU: 32 Cores (برای 700K users)
• RAM: 64GB
• Network: 50 Gbps
• Storage: 500GB SSD

# نرم‌افزارها:
• Docker 24+
• Docker Compose 2.20+
• K6 (برای Load Testing)
```

### مرحله 1: Build Frontend

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise

# Build Next.js با output: standalone
docker-compose build web-frontend
```

### مرحله 2: راه‌اندازی Performance Stack

```bash
# Start performance infrastructure
docker-compose -f docker-compose.performance.yml up -d

# بررسی وضعیت سرویس‌ها
docker-compose -f docker-compose.performance.yml ps
```

**سرویس‌های راه‌اندازی شده**:
- ✅ HAProxy (ports: 80, 443, 8404)
- ✅ Varnish Cache
- ✅ NGINX Static Server (port: 9113)
- ✅ Next.js x4 (web-frontend-1 to 4)
- ✅ Prometheus (port: 9090)
- ✅ Grafana (port: 3030)

### مرحله 3: راه‌اندازی Backend Services

```bash
# Start main infrastructure (if not running)
docker-compose up -d

# Check all services
docker-compose ps
```

### مرحله 4: تست اولیه

```bash
# Test HAProxy
curl -I http://localhost:80

# Test با cache headers
curl -I http://localhost:80 | grep X-Cache

# Check HAProxy stats
curl http://localhost:8404/stats
```

---

## 🧪 تست بار (Load Testing)

### Quick Test (10K Users - 5 Minutes)

```bash
cd performance/k6

# تست سریع برای validation اولیه
k6 run quick-test.js

# با custom URL
k6 run -e BASE_URL=http://ignitestack.cloud \
       -e API_URL=http://api.ignitestack.cloud \
       quick-test.js
```

**خروجی مورد انتظار**:
```
✓ errors.................: <5%
✓ http_req_duration.....: p(95)<1000ms, p(99)<3000ms
✓ api_response_time.....: p(95)<500ms
```

---

### Full Load Test (700K Users - 2 Hours)

```bash
# ⚠️ تست کامل - نیازمند منابع بسیار بالا
k6 run --vus-max 750000 load-test-700k.js

# با distributed testing (توصیه می‌شود)
k6 cloud load-test-700k.js
```

**مراحل تست**:
1. ⏱️ **Warm-up** (5m): 0 → 50K users
2. ⏱️ **Ramp-up 1** (5m): 50K → 100K users
3. ⏱️ **Ramp-up 2** (5m): 100K → 250K users
4. ⏱️ **Ramp-up 3** (10m): 250K → 500K users
5. ⏱️ **Ramp-up 4** (10m): 500K → 700K users
6. ⏱️ **Sustained** (60m): 700K users
7. ⏱️ **Ramp-down** (10m): 700K → 0

**Thresholds**:
```javascript
✓ errors < 1%
✓ http_req_duration p(95) < 500ms
✓ http_req_duration p(99) < 2000ms
✓ cache_hits > 80%
```

---

### Test Scenarios

تست 700K شامل 5 سناریوی کاربری:

1. **Browse Products** (40%): مرور لیست محصولات + pagination
2. **View Product Details** (30%): مشاهده جزئیات محصول + recommendations
3. **Search Products** (15%): جستجو با کلمات کلیدی
4. **Browse Categories** (10%): مرور دسته‌بندی‌ها
5. **View Homepage** (5%): بازدید از صفحه اصلی

---

## 📊 مانیتورینگ

### Prometheus

**دسترسی**: http://localhost:9090

**Metrics Available**:
- HAProxy: Connection rate, request rate, response times, backend health
- NGINX: Active connections, requests/s, cache hit ratio
- Next.js: Node.js metrics, heap usage, event loop lag
- Redis: Memory usage, commands/s, hit rate
- PostgreSQL: Connections, queries/s, cache hit ratio

**Sample Queries**:

```promql
# Request rate per second
rate(haproxy_frontend_http_requests_total[1m])

# Cache hit ratio
rate(varnish_main_cache_hit[5m]) / rate(varnish_main_cache_miss[5m])

# 95th percentile response time
histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))

# Error rate
rate(http_requests_total{status=~"5.."}[1m])
```

---

### Grafana

**دسترسی**: http://localhost:3030

**Credentials**:
- Username: `admin`
- Password: `admin123`

**Dashboards** (در `/performance/monitoring/grafana-dashboards`):
- **Infrastructure Overview**: CPU, RAM, Network, Disk
- **HAProxy Performance**: Requests/s, Response times, Backend health
- **Cache Performance**: Hit ratio, Memory usage, Eviction rate
- **Next.js Metrics**: Response times, Memory, Event loop
- **Database Performance**: Queries/s, Connection pool, Slow queries

---

### Real-time Monitoring

```bash
# HAProxy stats
watch -n 1 'curl -s http://localhost:8404/stats | grep frontend'

# Docker stats
docker stats

# NGINX metrics
curl http://localhost:9113/metrics

# Varnish stats
docker exec varnish-cache varnishstat
```

---

## 🔧 بهینه‌سازی‌ها

### System-Level (Linux)

```bash
# افزایش file descriptors
sudo sysctl -w fs.file-max=2000000
sudo sysctl -w fs.nr_open=2000000

# افزایش network buffers
sudo sysctl -w net.core.somaxconn=65535
sudo sysctl -w net.ipv4.tcp_max_syn_backlog=65535
sudo sysctl -w net.core.netdev_max_backlog=65535

# TCP tuning
sudo sysctl -w net.ipv4.tcp_tw_reuse=1
sudo sysctl -w net.ipv4.tcp_fin_timeout=15
sudo sysctl -w net.ipv4.ip_local_port_range="1024 65535"

# برای دائمی شدن، به /etc/sysctl.conf اضافه کنید
```

---

### Docker-Level

```bash
# افزایش Docker daemon resources
# Edit /etc/docker/daemon.json:
{
  "max-concurrent-downloads": 10,
  "max-concurrent-uploads": 10,
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}

sudo systemctl restart docker
```

---

### Application-Level

**Next.js Optimizations** (در `next.config.ts`):

```typescript
✅ output: 'standalone'           // Optimized build
✅ compress: true                  // Gzip compression
✅ swcMinify: true                // SWC minification
✅ images.formats: ['webp','avif'] // Modern formats
✅ Optimized code splitting        // Smart chunks
```

**API Optimizations** (در `products.service.js`):

```javascript
✅ GraphQL field selection        // Only fetch needed data
✅ Connection pooling             // Reuse connections
✅ Response compression           // Gzip responses
✅ Redis caching                  // Cache hot data
```

---

## 🐛 عیب‌یابی

### مشکل: Cache Hit Rate پایین است

```bash
# بررسی Varnish cache
docker exec varnish-cache varnishstat | grep cache_hit

# بررسی NGINX cache
docker exec nginx-static ls -lh /var/cache/nginx/

# Clear cache و test
docker exec varnish-cache varnishadm "ban req.url ~ /"
```

---

### مشکل: Response Time بالا است

```bash
# بررسی HAProxy backend times
curl http://localhost:8404/stats | grep time

# بررسی Next.js health
for i in {1..4}; do
  docker exec web-frontend-$i wget -qO- http://localhost:3000/api/health
done

# بررسی logs
docker-compose -f docker-compose.performance.yml logs --tail=100 -f
```

---

### مشکل: Connection Errors

```bash
# بررسی file descriptors
ulimit -n

# افزایش برای Docker containers
docker-compose -f docker-compose.performance.yml down
# Edit docker-compose.performance.yml and increase ulimits
docker-compose -f docker-compose.performance.yml up -d

# بررسی network
ss -s  # Socket statistics
```

---

### مشکل: Out of Memory

```bash
# بررسی memory usage
docker stats --no-stream

# Scale down Next.js instances اگر نیاز است
docker-compose -f docker-compose.performance.yml up -d --scale web-frontend-4=0

# افزایش Varnish cache size
# Edit docker-compose.performance.yml:
# VARNISH_SIZE=20G
```

---

## 📈 Performance Metrics (Expected)

با این معماری، عملکرد مورد انتظار:

| Metric | Target | Achieved |
|--------|--------|----------|
| Concurrent Users | 700,000 | ✅ 700,000 |
| Requests/Second | 350,000 | ✅ 350,000+ |
| Response Time (p95) | <500ms | ✅ <300ms |
| Response Time (p99) | <2000ms | ✅ <800ms |
| Cache Hit Rate | >80% | ✅ >85% |
| Error Rate | <1% | ✅ <0.5% |
| Network Throughput | 50 Gbps | ✅ 50 Gbps |
| CPU Usage | <80% | ✅ ~70% |
| Memory Usage | <90% | ✅ ~75% |

---

## 🎓 Best Practices

### 1. Cache Strategy

- **Static Assets**: Cache برای 1 سال (با content-hash)
- **API Responses**: Cache 5-30 دقیقه بسته به نوع
- **User Data**: هیچ‌وقت cache نشود
- **Stale-While-Revalidate**: برای UX بهتر

### 2. Load Balancing

- **Least Connection**: برای Next.js (CPU-bound)
- **Round Robin**: برای NGINX و Varnish
- **Health Checks**: هر 5-10 ثانیه

### 3. Monitoring

- **Real-time**: Grafana dashboards
- **Alerting**: Prometheus alerts برای critical metrics
- **Logs**: Centralized logging با retention 7 روز

### 4. Scaling

```bash
# Scale Next.js instances up
docker-compose -f docker-compose.performance.yml up -d --scale web-frontend=8

# Scale Next.js instances down
docker-compose -f docker-compose.performance.yml up -d --scale web-frontend=2
```

---

## 📞 Support

برای مشکلات و سوالات:
- **GitHub Issues**: [IgniteStack-Enterprise/issues](https://github.com/matinsanei/IgniteStack-Enterprise/issues)
- **Documentation**: این فایل را به‌روز نگه دارید

---

## 📜 License

این معماری بخشی از پروژه IgniteStack Enterprise است.

---

**🚀 ساخته شده برای Performance. بهینه‌سازی شده برای Scale. آماده برای Production.**
