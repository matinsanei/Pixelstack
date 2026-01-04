# 🚀 Backend API Performance Optimization

> **Project:** Ghaem Plastic Backend API  
> **Target:** 100,000 Concurrent Users  
> **Document:** Phase 3 - API Performance & Integration Layer

---

## 📦 Phase 3: API Performance & External Integration

> **Duration:** Week 2-3 (5 working days)  
> **Priority:** 🔥🔥 HIGH  
> **Impact:** Response time p95 200-500ms → <100ms | External API failures 10-20/day → 0

### 🚨 مشکلات فعلی External APIs

#### 1. **No Connection Pooling for HTTP Clients** 🔴

```javascript
// apps/api/src/services/layout.service.js

// ❌ هر request یک connection جدید باز می‌کند
const strapiClient = axios.create({
  baseURL: STRAPI_URL,
  timeout: 5000, // خیلی کم
});

const saleorClient = axios.create({
  baseURL: SALEOR_URL,
  timeout: 5000, // خیلی کم
});

// ❌ No retry logic
// ❌ No circuit breaker
// ❌ No connection reuse
// ❌ No request timeout strategy
```

**مشکل:** هر request باید:
1. DNS lookup
2. TCP handshake (3-way)
3. TLS handshake (2 round trips)
4. HTTP request/response
5. Connection close

→ **100-300ms overhead** فقط برای connection setup!

#### 2. **No Error Handling Strategy** 🔴

```javascript
// ❌ اگر Strapi down شود، API fail می‌شود
const strapiData = await strapiClient.get('/api/layouts');

// ❌ No fallback
// ❌ No retry
// ❌ No circuit breaker
// ❌ Cascade failure: Frontend → API → Strapi (زنجیره‌ای)
```

#### 3. **No Request Prioritization** 🔴

```javascript
// ❌ همه requests با هم priority دارند
// Critical: Homepage layout fetch
// Non-critical: Analytics event tracking

// اگر traffic زیاد شود، همه requests queue می‌شوند
```

#### 4. **Compression Not Optimized** 🔴

```javascript
// apps/api/src/app.ts

app.use(compression({ level: 6 })); // ❌ Fixed level

// Level 6 برای همه responses
// برای JSON کوچک (< 1KB): overhead بیشتر از benefit
// برای JSON بزرگ (> 100KB): باید level 9 باشد
```

---

### 📋 Task List (5 روز)

#### Day 1: HTTP Connection Pooling & Keepalive ⭐⭐⭐

**هدف:** کاهش connection overhead با connection reuse

**1. HTTP/2 Agent با Connection Pooling**

```bash
# نصب dependencies
cd apps/api
pnpm add agentkeepalive http2-wrapper
```

```typescript
// apps/api/src/lib/http-client.ts

import axios, { AxiosInstance } from 'axios';
import Agent from 'agentkeepalive';
import { logger } from '../utils/logger';

// ✅ Keepalive agent برای HTTP/1.1
const httpAgent = new Agent({
  maxSockets: 100,        // حداکثر 100 socket همزمان
  maxFreeSockets: 10,     // 10 socket idle نگه دار
  timeout: 60000,         // 60s socket timeout
  freeSocketTimeout: 30000, // 30s برای idle sockets
  keepAlive: true,
});

const httpsAgent = new Agent.HttpsAgent({
  maxSockets: 100,
  maxFreeSockets: 10,
  timeout: 60000,
  freeSocketTimeout: 30000,
  keepAlive: true,
});

/**
 * ✅ Create HTTP client با connection pooling
 */
export function createHttpClient(config: {
  baseURL: string;
  timeout?: number;
  headers?: Record<string, string>;
}): AxiosInstance {
  const client = axios.create({
    baseURL: config.baseURL,
    timeout: config.timeout || 10000,
    headers: config.headers,
    
    // ✅ Use keepalive agents
    httpAgent,
    httpsAgent,
    
    // ✅ Response compression
    decompress: true,
    
    // ✅ Max redirects
    maxRedirects: 5,
  });

  // ✅ Request interceptor (logging)
  client.interceptors.request.use(
    (config) => {
      logger.debug(`HTTP ${config.method?.toUpperCase()} ${config.url}`);
      return config;
    },
    (error) => {
      logger.error('HTTP request error:', error);
      return Promise.reject(error);
    }
  );

  // ✅ Response interceptor (logging + timing)
  client.interceptors.response.use(
    (response) => {
      const duration = Date.now() - (response.config as any).requestStartTime;
      logger.debug(`HTTP ${response.status} in ${duration}ms`);
      return response;
    },
    (error) => {
      if (error.response) {
        logger.error(`HTTP ${error.response.status}: ${error.response.statusText}`);
      } else {
        logger.error('HTTP error:', error.message);
      }
      return Promise.reject(error);
    }
  );

  return client;
}
```

**2. Strapi & Saleor Clients با Pooling**

```typescript
// apps/api/src/services/external-api-clients.ts

import { createHttpClient } from '../lib/http-client';

// ✅ Strapi client با connection pooling
export const strapiClient = createHttpClient({
  baseURL: process.env.STRAPI_URL || 'http://localhost:1337',
  timeout: 15000, // 15s (افزایش از 5s)
  headers: {
    'Authorization': `Bearer ${process.env.STRAPI_API_TOKEN}`,
  },
});

// ✅ Saleor client با connection pooling
export const saleorClient = createHttpClient({
  baseURL: process.env.SALEOR_URL || 'http://localhost:8000',
  timeout: 15000,
  headers: {
    'Authorization': `Bearer ${process.env.SALEOR_API_TOKEN}`,
  },
});

// ✅ تست connection pooling
export async function testConnectionPooling() {
  const start = Date.now();
  
  // 10 requests همزمان به Strapi
  await Promise.all(
    Array.from({ length: 10 }, () => 
      strapiClient.get('/api/pages?pagination[limit]=1')
    )
  );
  
  const duration = Date.now() - start;
  console.log(`10 requests in ${duration}ms (avg: ${duration / 10}ms)`);
  
  // بدون pooling: ~1500-2000ms (150-200ms per request)
  // با pooling: ~300-500ms (30-50ms per request) ✅
}
```

**3. استفاده در Services**

```typescript
// apps/api/src/services/layout.service.ts

import { strapiClient, saleorClient } from './external-api-clients';
import { cacheWithSWR } from '../lib/cache-swr';

export async function fetchPageLayout(slug: string) {
  const cacheKey = `layout:${slug}`;
  
  return cacheWithSWR(
    cacheKey,
    async () => {
      // ✅ استفاده از clients با connection pooling
      const [strapiLayout, saleorProducts] = await Promise.all([
        strapiClient.get(`/api/layouts/${slug}`),
        saleorClient.post('/graphql', {
          query: '{ products(first: 10) { edges { node { id name } } } }',
        }),
      ]);
      
      return {
        layout: strapiLayout.data,
        products: saleorProducts.data,
      };
    },
    600, // 10min TTL
    60   // 1min stale time
  );
}
```

---

#### Day 2: Circuit Breakers & Fallback Strategy ⭐⭐⭐

**هدف:** جلوگیری از cascade failures

**1. نصب Opossum (Circuit Breaker)**

```bash
cd apps/api
pnpm add opossum
pnpm add -D @types/opossum
```

**2. Circuit Breaker Wrapper**

```typescript
// apps/api/src/lib/circuit-breaker.ts

import CircuitBreaker from 'opossum';
import { logger } from '../utils/logger';

interface CircuitBreakerOptions {
  timeout?: number;
  errorThresholdPercentage?: number;
  resetTimeout?: number;
  name: string;
}

/**
 * ✅ Create circuit breaker برای external service
 */
export function createCircuitBreaker<T, A extends any[]>(
  fn: (...args: A) => Promise<T>,
  options: CircuitBreakerOptions
): CircuitBreaker<A, T> {
  const breaker = new CircuitBreaker(fn, {
    timeout: options.timeout || 10000,              // 10s timeout
    errorThresholdPercentage: options.errorThresholdPercentage || 50, // 50% error rate
    resetTimeout: options.resetTimeout || 30000,    // 30s reset timeout
    name: options.name,
  });

  // ✅ Event listeners
  breaker.on('open', () => {
    logger.error(`Circuit breaker OPEN: ${options.name}`);
  });

  breaker.on('halfOpen', () => {
    logger.warn(`Circuit breaker HALF-OPEN: ${options.name}`);
  });

  breaker.on('close', () => {
    logger.info(`Circuit breaker CLOSED: ${options.name}`);
  });

  breaker.on('fallback', (result) => {
    logger.debug(`Circuit breaker FALLBACK: ${options.name}`);
  });

  return breaker;
}
```

**3. Strapi & Saleor با Circuit Breaker**

```typescript
// apps/api/src/services/strapi.service.ts

import { strapiClient } from './external-api-clients';
import { createCircuitBreaker } from '../lib/circuit-breaker';
import { cacheManager } from '../lib/cache-manager';

// ✅ Fetch page layout از Strapi
async function fetchStrapiLayout(slug: string) {
  const response = await strapiClient.get(`/api/layouts/${slug}?populate=deep`);
  return response.data;
}

// ✅ Wrap با circuit breaker
const strapiLayoutBreaker = createCircuitBreaker(fetchStrapiLayout, {
  name: 'strapi-layout',
  timeout: 15000,
  errorThresholdPercentage: 50,
  resetTimeout: 30000,
});

// ✅ Fallback: return cached data
strapiLayoutBreaker.fallback(async (slug: string) => {
  // Try cache first
  const cached = await cacheManager.get(`layout:${slug}`);
  if (cached) {
    return cached;
  }
  
  // Fallback to default layout
  return {
    slug,
    title: 'صفحه در حال بروزرسانی',
    components: [],
    meta: {
      description: 'لطفاً چند لحظه صبر کنید',
    },
  };
});

/**
 * ✅ Public API با circuit breaker + fallback
 */
export async function getStrapiLayout(slug: string) {
  try {
    return await strapiLayoutBreaker.fire(slug);
  } catch (error) {
    // Circuit breaker باز است یا خطای دیگر
    return strapiLayoutBreaker.fallback(slug);
  }
}
```

```typescript
// apps/api/src/services/saleor.service.ts

import { saleorClient } from './external-api-clients';
import { createCircuitBreaker } from '../lib/circuit-breaker';

async function fetchSaleorProducts(categoryId?: string, limit: number = 10) {
  const query = `
    query GetProducts($first: Int!, $channel: String!) {
      products(first: $first, channel: $channel) {
        edges {
          node {
            id
            name
            slug
            thumbnail { url alt }
            pricing {
              priceRange {
                start { gross { amount currency } }
              }
            }
          }
        }
      }
    }
  `;
  
  const response = await saleorClient.post('/graphql', {
    query,
    variables: { first: limit, channel: 'default-channel' },
  });
  
  return response.data.data.products.edges.map(e => e.node);
}

// ✅ Circuit breaker برای Saleor
const saleorProductsBreaker = createCircuitBreaker(fetchSaleorProducts, {
  name: 'saleor-products',
  timeout: 15000,
  errorThresholdPercentage: 50,
  resetTimeout: 30000,
});

// ✅ Fallback: empty array
saleorProductsBreaker.fallback(async () => {
  return [];
});

export async function getSaleorProducts(categoryId?: string, limit: number = 10) {
  return saleorProductsBreaker.fire(categoryId, limit);
}
```

**4. Health Check با Circuit Breaker Status**

```typescript
// apps/api/src/api/health.routes.ts

import express from 'express';
import { strapiLayoutBreaker } from '../services/strapi.service';
import { saleorProductsBreaker } from '../services/saleor.service';

const router = express.Router();

router.get('/health', async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      strapi: {
        status: strapiLayoutBreaker.opened ? 'degraded' : 'healthy',
        stats: strapiLayoutBreaker.stats,
      },
      saleor: {
        status: saleorProductsBreaker.opened ? 'degraded' : 'healthy',
        stats: saleorProductsBreaker.stats,
      },
    },
  };
  
  const statusCode = 
    strapiLayoutBreaker.opened || saleorProductsBreaker.opened ? 503 : 200;
  
  res.status(statusCode).json(health);
});

export default router;
```

---

#### Day 3: Retry Mechanisms & Exponential Backoff ⭐⭐

**هدف:** Retry transient failures به صورت هوشمند

**1. نصب axios-retry**

```bash
cd apps/api
pnpm add axios-retry
```

**2. Retry Configuration**

```typescript
// apps/api/src/lib/retry-config.ts

import axiosRetry from 'axios-retry';
import { AxiosInstance } from 'axios';
import { logger } from '../utils/logger';

/**
 * ✅ Configure retry با exponential backoff
 */
export function configureRetry(client: AxiosInstance, maxRetries: number = 3) {
  axiosRetry(client, {
    retries: maxRetries,
    
    // ✅ فقط برای خطاهای network و 5xx retry کن
    retryCondition: (error) => {
      return (
        axiosRetry.isNetworkError(error) ||
        axiosRetry.isRetryableError(error) ||
        (error.response?.status ?? 0) >= 500
      );
    },
    
    // ✅ Exponential backoff: 1s, 2s, 4s
    retryDelay: (retryCount, error) => {
      const delay = Math.pow(2, retryCount - 1) * 1000; // 1s, 2s, 4s
      logger.debug(`Retry #${retryCount} after ${delay}ms for ${error.config?.url}`);
      return delay;
    },
    
    // ✅ Retry on specific methods only
    shouldResetTimeout: true,
    
    onRetry: (retryCount, error, requestConfig) => {
      logger.warn(
        `Retrying request to ${requestConfig.url} (attempt ${retryCount}/${maxRetries})`
      );
    },
  });
}
```

**3. Apply Retry به Clients**

```typescript
// apps/api/src/services/external-api-clients.ts

import { createHttpClient } from '../lib/http-client';
import { configureRetry } from '../lib/retry-config';

export const strapiClient = createHttpClient({
  baseURL: process.env.STRAPI_URL || 'http://localhost:1337',
  timeout: 15000,
  headers: {
    'Authorization': `Bearer ${process.env.STRAPI_API_TOKEN}`,
  },
});

// ✅ Configure retry
configureRetry(strapiClient, 3);

export const saleorClient = createHttpClient({
  baseURL: process.env.SALEOR_URL || 'http://localhost:8000',
  timeout: 15000,
  headers: {
    'Authorization': `Bearer ${process.env.SALEOR_API_TOKEN}`,
  },
});

// ✅ Configure retry
configureRetry(saleorClient, 3);
```

**4. Custom Retry Logic برای Critical Operations**

```typescript
// apps/api/src/lib/retry-with-backoff.ts

import { logger } from '../utils/logger';

interface RetryOptions {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  shouldRetry?: (error: any) => boolean;
}

/**
 * ✅ Generic retry function با exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions
): Promise<T> {
  const {
    maxRetries,
    initialDelay,
    maxDelay,
    shouldRetry = () => true,
  } = options;

  let lastError: any;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      // Check if should retry
      if (attempt === maxRetries || !shouldRetry(error)) {
        throw error;
      }
      
      // Calculate delay با exponential backoff
      const delay = Math.min(
        initialDelay * Math.pow(2, attempt - 1),
        maxDelay
      );
      
      logger.warn(`Retry attempt ${attempt}/${maxRetries} after ${delay}ms`);
      
      // Wait
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}
```

**استفاده:**

```typescript
// apps/api/src/services/critical-operation.service.ts

import { retryWithBackoff } from '../lib/retry-with-backoff';

export async function fetchCriticalData() {
  return retryWithBackoff(
    async () => {
      // عملیات critical
      const response = await strapiClient.get('/api/critical-data');
      return response.data;
    },
    {
      maxRetries: 5,
      initialDelay: 1000,  // 1s
      maxDelay: 30000,     // 30s max
      shouldRetry: (error) => {
        // فقط برای network errors و 5xx retry کن
        return !error.response || error.response.status >= 500;
      },
    }
  );
}
```

---

#### Day 4: Request Queue & Rate Limiting ⭐⭐

**هدف:** Prioritization و rate limiting برای external APIs

**1. نصب Bull (Job Queue)**

```bash
cd apps/api
pnpm add bull
pnpm add -D @types/bull
```

**2. Job Queue Setup**

```typescript
// apps/api/src/lib/queue.ts

import Queue from 'bull';
import redisClient from '../config/redis-sentinel';
import { logger } from '../utils/logger';

// ✅ High priority queue
export const highPriorityQueue = new Queue('high-priority', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

// ✅ Low priority queue
export const lowPriorityQueue = new Queue('low-priority', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  },
  defaultJobOptions: {
    attempts: 2,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: true,
  },
});

// ✅ Process high priority jobs
highPriorityQueue.process('fetch-layout', 10, async (job) => {
  const { slug } = job.data;
  logger.info(`Processing high priority job: fetch-layout for ${slug}`);
  
  const { getStrapiLayout } = await import('../services/strapi.service');
  return getStrapiLayout(slug);
});

// ✅ Process low priority jobs
lowPriorityQueue.process('analytics-event', 5, async (job) => {
  const { event } = job.data;
  logger.info(`Processing low priority job: analytics-event`);
  
  // Send to analytics service
  // ...
  return { processed: true };
});

// ✅ Event listeners
highPriorityQueue.on('completed', (job, result) => {
  logger.info(`Job ${job.id} completed`);
});

highPriorityQueue.on('failed', (job, err) => {
  logger.error(`Job ${job.id} failed:`, err);
});
```

**3. Rate Limiting برای External APIs**

```typescript
// apps/api/src/lib/rate-limiter.ts

import Bottleneck from 'bottleneck';

// ✅ Rate limiter برای Strapi (100 req/min)
export const strapiLimiter = new Bottleneck({
  maxConcurrent: 10,    // 10 requests همزمان
  minTime: 600,         // 600ms بین هر request (= 100 req/min)
  reservoir: 100,       // 100 requests
  reservoirRefreshAmount: 100,
  reservoirRefreshInterval: 60 * 1000, // هر 1 دقیقه refresh
});

// ✅ Rate limiter برای Saleor (200 req/min)
export const saleorLimiter = new Bottleneck({
  maxConcurrent: 20,
  minTime: 300,         // 300ms = 200 req/min
  reservoir: 200,
  reservoirRefreshAmount: 200,
  reservoirRefreshInterval: 60 * 1000,
});

// ✅ Event listeners
strapiLimiter.on('failed', async (error, jobInfo) => {
  const id = jobInfo.options.id;
  console.warn(`Job ${id} failed: ${error}`);
  
  if (jobInfo.retryCount < 2) {
    console.log(`Retrying job ${id} in ${jobInfo.retryCount * 1000}ms...`);
    return jobInfo.retryCount * 1000; // Retry after delay
  }
});
```

**4. Wrap Client Calls با Rate Limiter**

```typescript
// apps/api/src/services/strapi.service.ts (updated)

import { strapiClient } from './external-api-clients';
import { strapiLimiter } from '../lib/rate-limiter';

async function fetchStrapiLayout(slug: string) {
  // ✅ Wrap با rate limiter
  return strapiLimiter.schedule(async () => {
    const response = await strapiClient.get(`/api/layouts/${slug}?populate=deep`);
    return response.data;
  });
}
```

---

#### Day 5: Compression Optimization & Monitoring ⭐⭐

**1. Dynamic Compression Strategy**

```typescript
// apps/api/src/lib/compression-strategy.ts

import compression from 'compression';
import { Request, Response } from 'express';

/**
 * ✅ Dynamic compression level based on content size
 */
export const dynamicCompression = compression({
  filter: (req: Request, res: Response) => {
    // ❌ Skip compression for small responses
    const contentLength = parseInt(res.getHeader('content-length') as string || '0');
    if (contentLength < 1024) { // < 1KB
      return false;
    }
    
    // ✅ Compress JSON, text, etc.
    return compression.filter(req, res);
  },
  
  level: (req: Request, res: Response) => {
    const contentLength = parseInt(res.getHeader('content-length') as string || '0');
    
    if (contentLength < 10 * 1024) {       // < 10KB
      return 1; // Fastest
    } else if (contentLength < 100 * 1024) { // 10-100KB
      return 6; // Balanced
    } else {                                // > 100KB
      return 9; // Best compression
    }
  },
  
  threshold: 1024, // فقط responses > 1KB
});
```

**2. Response Time Monitoring**

```typescript
// apps/api/src/middleware/response-time.middleware.ts

import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

export function responseTimeMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const route = `${req.method} ${req.route?.path || req.path}`;
    
    // ✅ Log slow requests
    if (duration > 1000) {
      logger.warn(`SLOW REQUEST: ${route} took ${duration}ms`);
    } else {
      logger.debug(`${route} took ${duration}ms`);
    }
    
    // ✅ Add header
    res.setHeader('X-Response-Time', `${duration}ms`);
  });
  
  next();
}
```

**3. API Performance Dashboard**

```typescript
// apps/api/src/api/performance.routes.ts

import express from 'express';
import { highPriorityQueue, lowPriorityQueue } from '../lib/queue';
import { strapiLimiter, saleorLimiter } from '../lib/rate-limiter';

const router = express.Router();

router.get('/performance', async (req, res) => {
  // ✅ Queue stats
  const [
    highWaiting,
    highActive,
    highCompleted,
    highFailed,
    lowWaiting,
    lowActive,
  ] = await Promise.all([
    highPriorityQueue.getWaitingCount(),
    highPriorityQueue.getActiveCount(),
    highPriorityQueue.getCompletedCount(),
    highPriorityQueue.getFailedCount(),
    lowPriorityQueue.getWaitingCount(),
    lowPriorityQueue.getActiveCount(),
  ]);
  
  res.json({
    queues: {
      highPriority: {
        waiting: highWaiting,
        active: highActive,
        completed: highCompleted,
        failed: highFailed,
      },
      lowPriority: {
        waiting: lowWaiting,
        active: lowActive,
      },
    },
    rateLimiters: {
      strapi: {
        running: strapiLimiter.counts().RUNNING,
        queued: strapiLimiter.counts().QUEUED,
      },
      saleor: {
        running: saleorLimiter.counts().RUNNING,
        queued: saleorLimiter.counts().QUEUED,
      },
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
```

**4. Update app.ts**

```typescript
// apps/api/src/app.ts (updated)

import { dynamicCompression } from './lib/compression-strategy';
import { responseTimeMiddleware } from './middleware/response-time.middleware';
import performanceRoutes from './api/performance.routes';

const app = express();

// ✅ Response time tracking
app.use(responseTimeMiddleware);

// ✅ Dynamic compression
app.use(dynamicCompression);

// ... existing middleware

// ✅ Performance monitoring endpoint
app.use('/api/monitoring', performanceRoutes);

export default app;
```

---

### ✅ Phase 3 Expected Results

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Response Time (p95) | 200-500ms | <100ms | 2-5x ⚡ |
| Connection Overhead | 100-300ms | <10ms | 10-30x 🚀 |
| External API Failures | 10-20/day | 0 | 100% کاهش ✅ |
| Concurrent Ext. Requests | 10-20 | 100+ | 5-10x 📈 |
| Retry Success Rate | N/A | 95%+ | ∞ 🔄 |
| Circuit Breaker Trips | N/A | <1/day | Monitored 📊 |
| Compression Ratio | 1:1 | 5:1 (avg) | 80% کاهش size ⬇️ |
| Rate Limit Violations | Unknown | 0 | Controlled 🎯 |

**Key Achievements:**
- ✅ Connection pooling: 100-300ms → <10ms overhead
- ✅ Circuit breakers: جلوگیری از cascade failures
- ✅ Retry با exponential backoff: 95%+ success rate
- ✅ Request queue: prioritization برای critical operations
- ✅ Rate limiting: محافظت از external APIs
- ✅ Dynamic compression: 80% کاهش bandwidth

---

_Phase 3 تمام شد. Phase 4 (Horizontal Scaling) و Phase 5 (Monitoring) در فایل بعدی..._
