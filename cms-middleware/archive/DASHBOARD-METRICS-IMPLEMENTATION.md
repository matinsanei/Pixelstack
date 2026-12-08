# Dashboard Real-Time Metrics Implementation

## Applied Changes ✅

### Backend (Artemis API)

#### 1. System Metrics Service
New file: `src/services/system-metrics.service.js`

**Capabilities:**
- ✅ Collecting real system metrics
- ✅ Tracking CPU Usage (processor usage percentage)
- ✅ Tracking Memory Usage (memory usage percentage)
- ✅ Calculating System Uptime (based on process uptime)
- ✅ Tracking Response Time / Latency (average, min, max, p95, p99)
- ✅ Tracking Total Requests (success, errors, per minute)

**Collected Metrics:**
```javascript
{
  uptime: {
    percentage: 99.97,    // uptime percentage
    uptimeSeconds: 3600,  // seconds
    uptimeDays: 0.04      // days
  },
  cpu: {
    percentage: 42.3,     // usage percentage
    cores: 8,             // number of cores
    model: "Intel...",    // CPU model
    speed: 2400           // MHz speed
  },
  memory: {
    percentage: 58.7,     // usage percentage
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
    avg: 187,             // average (ms)
    min: 50,              // minimum (ms)
    max: 500,             // maximum (ms)
    p95: 250,             // percentile 95
    p99: 400              // percentile 99
  },
  requests: {
    total: 8234521,       // total requests
    success: 8234498,     // successful
    error: 23,            // errors
    successRate: 99.99,   // success percentage
    requestsPerMinute: 45 // requests per minute
  }
}
```

#### 2. Dashboard Routes
New file: `src/routes/dashboard.routes.js`

**Endpoints:**

```bash
# Get summary metrics for the dashboard
GET /api/dashboard/metrics

# Get full detailed metrics
GET /api/dashboard/metrics/detailed

# Get uptime information
GET /api/dashboard/metrics/uptime

# Get CPU usage
GET /api/dashboard/metrics/cpu

# Get memory usage
GET /api/dashboard/metrics/memory

# Get latency statistics
GET /api/dashboard/metrics/latency

# Get request statistics
GET /api/dashboard/metrics/requests

# Simple health check
GET /api/dashboard/health
```

**Example Response:**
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
Changes in `src/server.js`:

- ✅ Added middleware to track response time
- ✅ Automatic metrics recording for every request
- ✅ Error detection (status >= 400)
- ✅ Average latency calculation

```javascript
// On every request:
systemMetricsService.recordRequest(duration, isError);
```

#### 4. CORS Configuration
CORS configured for frontend access:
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
Changes in `src/pages/project-dashboard/index.jsx`:

**Auto-refresh every 5 seconds:**
```javascript
useEffect(() => {
  fetchMetrics();
  const interval = setInterval(fetchMetrics, 5000);
  return () => clearInterval(interval);
}, []);
```

**Fetching from API:**
```javascript
const response = await fetch(`${apiUrl}/api/dashboard/metrics`);
const result = await response.json();
```

#### 2. Displaying Real Data

**Updated Sections:**

1. **System Uptime** ✅
   - Displays real uptime percentage
   - Shows status (OPTIMAL / DEGRADED)

2. **CPU Usage** ✅
   - Displays real CPU usage percentage
   - Progress bar with gradient color

3. **Memory Usage** ✅
   - Displays real memory usage percentage
   - Progress bar with gradient color

4. **Speed / Latency** ✅
   - Displays real average latency (ms)

5. **Total Requests** ✅
   - Displays total requests
   - Displays success rate
   - Displays number of errors
   - Displays requests per minute

6. **Performance Analytics** ✅
   - Displays real success rate
   - Displays average load time
   - Displays number of API errors

7. **Request Statistics Panel** (New) ✅
   - Live table with full request statistics
   - Shows Total Requests
   - Shows Success Rate
   - Shows Error Count
   - Shows Requests per Minute

---

## How to Use

### 1. Start the Backend

```bash
cd cms-middleware/apps/artemis-api

# install dependencies if needed
pnpm install

# run the API
pnpm dev
```

The API runs on port `3100`.

### 2. Start the Frontend

```bash
cd cms-middleware/apps/artemis-electron

# install dependencies if needed
pnpm install

# run the frontend
pnpm dev
```

The frontend runs on port `5173`.

### 3. Access the Dashboard

- **Local Development:** http://localhost:5173  
- **Docker:** http://artemis.pixelstack.cloud (port 3200)

---

## Testing API Endpoints

### Using curl:

```bash
# get summary metrics
curl http://localhost:3100/api/dashboard/metrics

# get full details
curl http://localhost:3100/api/dashboard/metrics/detailed

# health check
curl http://localhost:3100/api/dashboard/health

# CPU only
curl http://localhost:3100/api/dashboard/metrics/cpu

# memory only
curl http://localhost:3100/api/dashboard/metrics/memory

# latency only
curl http://localhost:3100/api/dashboard/metrics/latency

# requests only
curl http://localhost:3100/api/dashboard/metrics/requests
```

### Using httpie:

```bash
http GET http://localhost:3100/api/dashboard/metrics
```

### In the browser:

```
http://localhost:3100/api/dashboard/metrics
```

---

## Docker Deployment

### docker-compose.yml

Services are ready:
- ✅ `artemis-api` (port 3100)
- ✅ `artemis-frontend` (port 3200)

### Start / Restart:

```bash
# restart services
docker-compose restart artemis-api artemis-frontend

# view logs
docker-compose logs -f artemis-api
docker-compose logs -f artemis-frontend
```

---

## Monitoring & Debugging

### Checking Metrics:

```bash
# inside the API container
docker exec -it pixelstack_artemis_api sh
wget -O- http://localhost:3100/api/dashboard/metrics
```

### Checking Real CPU Usage:

```bash
# inside the container
top
htop  # if installed
```

### Checking Memory:

```bash
free -h
cat /proc/meminfo
```

---

## Modified Files

### Backend:
- ✅ `cms-middleware/apps/artemis-api/src/services/system-metrics.service.js` (new)
- ✅ `cms-middleware/apps/artemis-api/src/routes/dashboard.routes.js` (new)
- ✅ `cms-middleware/apps/artemis-api/src/server.js` (modified)

### Frontend:
- ✅ `cms-middleware/apps/artemis-electron/src/pages/project-dashboard/index.jsx` (modified)

---

## Performance Considerations

1. **Caching:** Metrics refresh every 5 seconds (configurable)
2. **Lightweight:** Metrics service has minimal overhead
3. **Real-time:** All data is read from the real system
4. **History:** The last 100 response times are stored for accurate calculations

---

## Next Steps (Suggested)

1. ✨ Add **Redis metrics** (cache hit rate, keys count)
2. ✨ Add **Database metrics** (query time, connections)
3. ✨ Add real **Network metrics**
4. ✨ Store **historical data** in the database
5. ✨ Add **alerts** for critical states
6. ✨ Add **time-series charts** for trends

---

## Developer
Built with ❤️ for PixelStack Enterprise