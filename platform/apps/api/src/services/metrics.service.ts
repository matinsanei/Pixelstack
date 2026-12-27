import client from 'prom-client';
import { Request, Response, NextFunction } from 'express';

// ===============================================
// Prometheus Metrics for API Monitoring
// ===============================================
// Collect and expose metrics for:
// - HTTP requests (count, duration, status codes)
// - Database queries
// - Cache hit/miss rates
// - Circuit breaker states
// - System resources (CPU, memory)
// ===============================================

// Enable default metrics (CPU, memory, etc.)
client.collectDefaultMetrics({
  prefix: 'pixelstack_',
  gcDurationBuckets: [0.001, 0.01, 0.1, 1, 2, 5],
  eventLoopMonitoringPrecision: 10,
});

// ===============================================
// Custom Metrics
// ===============================================

// HTTP Request Counter
export const httpRequestTotal = new client.Counter({
  name: 'pixelstack_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
});

// HTTP Request Duration
export const httpRequestDuration = new client.Histogram({
  name: 'pixelstack_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5], // 1ms to 5s
});

// HTTP Requests In Progress
export const httpRequestsInProgress = new client.Gauge({
  name: 'pixelstack_http_requests_in_progress',
  help: 'Number of HTTP requests currently being processed',
  labelNames: ['method', 'route'],
});

// Database Query Counter
export const dbQueryTotal = new client.Counter({
  name: 'pixelstack_db_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table', 'status'],
});

// Database Query Duration
export const dbQueryDuration = new client.Histogram({
  name: 'pixelstack_db_query_duration_seconds',
  help: 'Database query duration in seconds',
  labelNames: ['operation', 'table'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
});

// Cache Operations Counter
export const cacheOperations = new client.Counter({
  name: 'pixelstack_cache_operations_total',
  help: 'Total number of cache operations',
  labelNames: ['operation', 'result'], // operation: get/set/del, result: hit/miss/success/error
});

// Cache Hit Rate
export const cacheHitRate = new client.Gauge({
  name: 'pixelstack_cache_hit_rate',
  help: 'Cache hit rate percentage',
});

// Redis Connection Status
export const redisConnectionStatus = new client.Gauge({
  name: 'pixelstack_redis_connection_status',
  help: 'Redis connection status (1 = connected, 0 = disconnected)',
  labelNames: ['instance'], // master/replica-1/replica-2
});

// PostgreSQL Connection Pool
export const dbPoolSize = new client.Gauge({
  name: 'pixelstack_db_pool_size',
  help: 'Current database connection pool size',
  labelNames: ['state'], // active/idle/waiting
});

// Circuit Breaker State
export const circuitBreakerState = new client.Gauge({
  name: 'pixelstack_circuit_breaker_state',
  help: 'Circuit breaker state (0 = closed, 1 = half-open, 2 = open)',
  labelNames: ['client'], // strapi/saleor/external
});

// Business Metrics
export const orderTotal = new client.Counter({
  name: 'pixelstack_orders_total',
  help: 'Total number of orders',
  labelNames: ['status'], // pending/confirmed/completed/cancelled
});
// Creation-only counter: the denominator for funnel/rate panels must not grow
// when an order changes status (delivery is an event, not a new order).
export const orderCreatedTotal = new client.Counter({
  name: 'pixelstack_orders_created_total',
  help: 'Total number of orders created',
});
// Initialize series so alerts can evaluate after a restart before the first
// order arrives (a labeled counter emits no series until first increment).
for (const status of ['pending', 'confirmed', 'completed', 'delivered', 'cancelled']) {
  orderTotal.inc({ status }, 0);
}
orderCreatedTotal.inc(0);

export const revenueTotal = new client.Counter({
  name: 'pixelstack_revenue_total',
  help: 'Total revenue in cents',
  labelNames: ['currency'],
});

export const activeUsers = new client.Gauge({
  name: 'pixelstack_active_users',
  help: 'Number of currently active users',
});

// Error Counter
export const errorTotal = new client.Counter({
  name: 'pixelstack_errors_total',
  help: 'Total number of errors',
  labelNames: ['type', 'severity'], // type: db/cache/http, severity: warning/error/critical
});

// ===============================================
// Metrics Middleware
// ===============================================

export function metricsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/metrics') {
      return next();
    }

    const start = Date.now();
    const route = req.route?.path || req.path;

    // Track request in progress
    httpRequestsInProgress.inc({ method: req.method, route });

    // Override res.end to capture metrics
const originalEnd = res.end.bind(res);

res.end = ((chunk?: any, encoding?: any, callback?: any) => {
  const duration = (Date.now() - start) / 1000;

  httpRequestTotal.inc({
    method: req.method,
    route,
    status: res.statusCode,
  });

  httpRequestDuration.observe(
    {
      method: req.method,
      route,
      status: res.statusCode,
    },
    duration
  );

  httpRequestsInProgress.dec({ method: req.method, route });

  return originalEnd(chunk, encoding, callback);
}) as any;


    next();
  };
}

// ===============================================
// Metrics Endpoint Handler
// ===============================================

export async function metricsHandler(_req: Request, res: Response) {
  try {
    res.set('Content-Type', client.register.contentType);
    const metrics = await client.register.metrics();
    res.end(metrics);
  } catch (error) {
    console.error('[Metrics] Error generating metrics:', error);
    res.status(500).end('Error generating metrics');
  }
}

// ===============================================
// Helper Functions
// ===============================================

/**
 * Track database query
 */
export function trackDbQuery(
  operation: 'select' | 'insert' | 'update' | 'delete',
  table: string,
  durationMs: number,
  success: boolean = true
) {
  const durationSeconds = durationMs / 1000;

  dbQueryTotal.inc({
    operation,
    table,
    status: success ? 'success' : 'error',
  });

  dbQueryDuration.observe({ operation, table }, durationSeconds);
}

/**
 * Track cache operation
 */
export function trackCacheOperation(
  operation: 'get' | 'set' | 'del',
  result: 'hit' | 'miss' | 'success' | 'error'
) {
  cacheOperations.inc({ operation, result });
}

/**
 * Update cache hit rate
 */
let cacheHits = 0;
let cacheMisses = 0;

export function updateCacheHitRate(isHit: boolean) {
  if (isHit) {
    cacheHits++;
    trackCacheOperation('get', 'hit');
  } else {
    cacheMisses++;
    trackCacheOperation('get', 'miss');
  }

  const total = cacheHits + cacheMisses;
  if (total > 0) {
    cacheHitRate.set((cacheHits / total) * 100);
  }
}

/**
 * Track error
 */
export function trackError(
  type: 'db' | 'cache' | 'http' | 'business',
  severity: 'warning' | 'error' | 'critical',
  error?: Error
) {
  errorTotal.inc({ type, severity });
  
  if (error) {
    console.error(`[Error] ${type} - ${severity}:`, error.message);
  }
}

/**
 * Update database pool metrics
 */
export function updateDbPoolMetrics(active: number, idle: number, waiting: number) {
  dbPoolSize.set({ state: 'active' }, active);
  dbPoolSize.set({ state: 'idle' }, idle);
  dbPoolSize.set({ state: 'waiting' }, waiting);
}

/**
 * Update circuit breaker state
 */
export function updateCircuitBreakerState(
  client: 'strapi' | 'saleor' | 'external',
  state: 'CLOSED' | 'HALF_OPEN' | 'OPEN'
) {
  const stateValue = state === 'CLOSED' ? 0 : state === 'HALF_OPEN' ? 1 : 2;
  circuitBreakerState.set({ client }, stateValue);
}

/**
 * Update Redis connection status
 */
export function updateRedisConnectionStatus(
  instance: 'master' | 'replica-1' | 'replica-2',
  connected: boolean
) {
  redisConnectionStatus.set({ instance }, connected ? 1 : 0);
}

/**
 * Track business metric - order
 */
export function trackOrder(status: 'pending' | 'confirmed' | 'completed' | 'delivered' | 'cancelled') {
  orderTotal.inc({ status });
}

export function trackOrderCreated() {
  orderCreatedTotal.inc();
}

/**
 * Track business metric - revenue
 */
export function trackRevenue(amountCents: number, currency: string = 'USD') {
  revenueTotal.inc({ currency }, amountCents);
}

/**
 * Update active users count
 */
export function updateActiveUsers(count: number) {
  activeUsers.set(count);
}

// ===============================================
// Periodic Metrics Collection
// ===============================================

/**
 * Start collecting metrics periodically
 */
export function startMetricsCollection(intervalMs: number = 30000) {
  setInterval(async () => {
    try {
      // Add any periodic metrics collection here
      console.log('[Metrics] Periodic collection...');
    } catch (error) {
      console.error('[Metrics] Collection error:', error);
    }
  }, intervalMs);
}

// ===============================================
// Export Prometheus Registry
// ===============================================

export const register = client.register;

// ===============================================
// Unified Metrics Service Export
// ===============================================

export const metricsService = {
  register: client.register,
  trackHttpRequest: (method: string, route: string, status: number, duration: number) => {
    httpRequestTotal.inc({ method, route, status: status.toString() });
    httpRequestDuration.observe({ method, route, status: status.toString() }, duration);
  },
  incrementInProgressRequests: (method: string, route: string) => {
    httpRequestsInProgress.inc({ method, route });
  },
  decrementInProgressRequests: (method: string, route: string) => {
    httpRequestsInProgress.dec({ method, route });
  },
  trackError: (type: string, severity: string) => {
    errorTotal.inc({ type, severity });
  },
};
