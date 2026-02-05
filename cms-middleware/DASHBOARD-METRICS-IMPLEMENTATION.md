# Dashboard Real-Time Metrics Implementation

## تغییرات اعمال شده ✅

### Backend (Artemis API)

#### 1. System Metrics Service
فایل جدید: `src/services/system-metrics.service.js`

**قابلیت‌ها:**
- ✅ جمع‌آوری metrics واقعی سیستم
- ✅ پیگیری CPU Usage (درصد استفاده از پردازنده)
- ✅ پیگیری Memory Usage (درصد استفاده از حافظه)
- ✅ محاسبه System Uptime (بر اساس process uptime)
- ✅ پیگیری Response Time / Latency (میانگین، min, max, p95, p99)
- ✅ پیگیری Total Requests (موفق، خطا، در دقیقه)

**متریک‌های جمع‌آوری شده:**
```javascript
{
  uptime: {
    percentage: 99.97,    // درصد uptime
    uptimeSeconds: 3600,  // ثانیه
    uptimeDays: 0.04      // روز
  },
  cpu: {
    percentage: 42.3,     // درصد استفاده
    cores: 8,             // تعداد هسته‌ها
    model: "Intel...",    // مدل CPU
    speed: 2400           // سرعت MHz
  },
  memory: {
    percentage: 58.7,     // درصد استفاده
    total: 16,            // GB
    used: 9,              // GB
    free: 7,              // GB
    process: {
      heapUsed: 120,      // MB
      heapTotal: 200,     // MB
      rss: 300            // MB
    }
  },
  latency: {
    avg: 187,             // میانگین (ms)
    min: 50,              // کمترین (ms)
    max: 500,             // بیشترین (ms)
    p95: 250,             // percentile 95
    p99: 400              // percentile 99
  },
  requests: {
    total: 8234521,       // کل درخواست‌ها
    success: 8234498,     // موفق
    error: 23,            // خطا
    successRate: 99.99,   // درصد موفقیت
    requestsPerMinute: 45 // درخواست در دقیقه
  }
}
```

#### 2. Dashboard Routes
فایل جدید: `src/routes/dashboard.routes.js`

**Endpoints:**

```bash
# دریافت خلاصه metrics برای داشبورد
GET /api/dashboard/metrics

# دریافت جزئیات کامل metrics
GET /api/dashboard/metrics/detailed

# دریافت اطلاعات uptime
GET /api/dashboard/metrics/uptime

# دریافت CPU usage
GET /api/dashboard/metrics/cpu

# دریافت Memory usage
GET /api/dashboard/metrics/memory

# دریافت آمار latency
GET /api/dashboard/metrics/latency

# دریافت آمار requests
GET /api/dashboard/metrics/requests

# Health check ساده
GET /api/dashboard/health
```

**مثال Response:**
```json
{
  "success": true,
  "data": {
    "status": "OPTIMAL",
    "uptime": 99.97,
    "cpu": 42.3,
    "memory": 58.7,
    "latency": 187,
    "requests": {
      "total": 8234521,
      "success": 8234498,
      "error": 23,
      "successRate": 99.99,
      "requestsPerMinute": 45
    },
    "timestamp": "2026-02-05T12:30:00.000Z"
  }
}
```

#### 3. Request Tracking Middleware
تغییرات در `src/server.js`:

- ✅ اضافه شدن middleware برای track کردن زمان response
- ✅ ثبت خودکار metrics برای هر request
- ✅ تشخیص خطاها (status >= 400)
- ✅ محاسبه میانگین latency

```javascript
// در هر request:
systemMetricsService.recordRequest(duration, isError);
```

#### 4. CORS Configuration
CORS برای دسترسی frontend:
```javascript
origin: [
  'http://localhost:5173',      // Local development
  'http://localhost:3200',      // Artemis frontend port
  'http://artemis.pixelstack.cloud',
  'http://artemis-frontend'     // Docker container name
]
```

---

### Frontend (Artemis Electron)

#### 1. Real-Time Data Fetching
تغییرات در `src/pages/project-dashboard/index.jsx`:

**Auto-refresh هر 5 ثانیه:**
```javascript
useEffect(() => {
  fetchMetrics();
  const interval = setInterval(fetchMetrics, 5000);
  return () => clearInterval(interval);
}, []);
```

**Fetch از API:**
```javascript
const response = await fetch(`${apiUrl}/api/dashboard/metrics`);
const result = await response.json();
```

#### 2. نمایش داده‌های واقعی

**بخش‌های به‌روز شده:**

1. **System Uptime** ✅
   - نمایش درصد واقعی uptime
   - نمایش وضعیت (OPTIMAL/DEGRADED)

2. **CPU Usage** ✅
   - نمایش درصد واقعی استفاده از CPU
   - نوار progress با رنگ gradient

3. **Memory Usage** ✅
   - نمایش درصد واقعی استفاده از Memory
   - نوار progress با رنگ gradient

4. **Speed/Latency** ✅
   - نمایش میانگین latency واقعی (ms)

5. **Total Requests** ✅
   - نمایش کل درخواست‌ها
   - نمایش Success Rate
   - نمایش تعداد Errors
   - نمایش Requests per Minute

6. **Performance Analytics** ✅
   - نمایش Success Rate واقعی
   - نمایش Avg Load Time
   - نمایش تعداد API Errors

7. **Request Statistics Panel** (جدید) ✅
   - جدول زنده با آمار کامل requests
   - نمایش Total Requests
   - نمایش Success Rate
   - نمایش Error Count
   - نمایش Requests/Minute

---

## نحوه استفاده

### 1. راه‌اندازی Backend

```bash
cd cms-middleware/apps/artemis-api

# نصب dependencies (اگر نیاز است)
pnpm install

# اجرای API
pnpm dev
```

API روی پورت `3100` اجرا می‌شود.

### 2. راه‌اندازی Frontend

```bash
cd cms-middleware/apps/artemis-electron

# نصب dependencies (اگر نیاز است)
pnpm install

# اجرای frontend
pnpm dev
```

Frontend روی پورت `5173` اجرا می‌شود.

### 3. دسترسی به داشبورد

- **Local Development:** http://localhost:5173
- **Docker:** http://artemis.pixelstack.cloud (پورت 3200)

---

## تست API Endpoints

### با curl:

```bash
# دریافت metrics خلاصه
curl http://localhost:3100/api/dashboard/metrics

# دریافت جزئیات کامل
curl http://localhost:3100/api/dashboard/metrics/detailed

# Health check
curl http://localhost:3100/api/dashboard/health

# فقط CPU
curl http://localhost:3100/api/dashboard/metrics/cpu

# فقط Memory
curl http://localhost:3100/api/dashboard/metrics/memory

# فقط Latency
curl http://localhost:3100/api/dashboard/metrics/latency

# فقط Requests
curl http://localhost:3100/api/dashboard/metrics/requests
```

### با httpie:

```bash
http GET http://localhost:3100/api/dashboard/metrics
```

### در مرورگر:

```
http://localhost:3100/api/dashboard/metrics
```

---

## Docker Deployment

### docker-compose.yml

سرویس‌ها آماده هستند:
- ✅ `artemis-api` (پورت 3100)
- ✅ `artemis-frontend` (پورت 3200)

### راه‌اندازی:

```bash
# ری‌استارت سرویس‌ها
docker-compose restart artemis-api artemis-frontend

# مشاهده logs
docker-compose logs -f artemis-api
docker-compose logs -f artemis-frontend
```

---

## Monitoring & Debugging

### چک کردن Metrics:

```bash
# از داخل کانتینر API
docker exec -it pixelstack_artemis_api sh
wget -O- http://localhost:3100/api/dashboard/metrics
```

### مشاهده CPU واقعی:

```bash
# از داخل کانتینر
top
htop  # اگر نصب باشد
```

### مشاهده Memory:

```bash
free -h
cat /proc/meminfo
```

---

## فایل‌های تغییر یافته

### Backend:
- ✅ `cms-middleware/apps/artemis-api/src/services/system-metrics.service.js` (جدید)
- ✅ `cms-middleware/apps/artemis-api/src/routes/dashboard.routes.js` (جدید)
- ✅ `cms-middleware/apps/artemis-api/src/server.js` (تغییر یافته)

### Frontend:
- ✅ `cms-middleware/apps/artemis-electron/src/pages/project-dashboard/index.jsx` (تغییر یافته)

---

## Performance Considerations

1. **Caching:** Metrics هر 5 ثانیه refresh می‌شوند (قابل تنظیم)
2. **Lightweight:** سرویس metrics overhead کمی دارد
3. **Real-time:** تمام داده‌ها از سیستم واقعی خوانده می‌شوند
4. **History:** 100 آخرین response time ذخیره می‌شود برای محاسبه دقیق

---

## Next Steps (پیشنهادی)

1. ✨ اضافه کردن **Redis metrics** (cache hit rate, keys count)
2. ✨ اضافه کردن **Database metrics** (query time, connections)
3. ✨ اضافه کردن **Network metrics** واقعی
4. ✨ ذخیره **historical data** در database
5. ✨ اضافه کردن **alerts** برای وضعیت‌های بحرانی
6. ✨ نمودارهای **time-series** برای trends

---

## توسعه‌دهنده
ساخته شده با ❤️ برای PixelStack Enterprise
