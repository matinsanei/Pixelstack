/**
 * Cache Monitoring & Metrics Service
 * Purpose: جمع‌آوری و نمایش metrics مربوط به cache performance
 */

import { getCacheStats } from './multi-tier-cache.service.js';
import { redisClient } from '../config/redis-sentinel.js';
import { logger } from '../utils/logger.js';

/**
 * Cache Metrics Interface
 */
export interface CacheMetrics {
  // Hit/Miss Rates
  l1HitRate: number;
  l2HitRate: number;
  overallHitRate: number;
  
  // Counts
  totalRequests: number;
  totalHits: number;
  totalMisses: number;
  
  // Redis Stats
  redisMemoryUsed: string;
  redisConnections: number;
  redisKeys: number;
  redisEvictions: number;
  
  // Performance
  avgResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  
  // Errors
  cacheErrors: number;
  
  // Timestamp
  timestamp: Date;
}

/**
 * Response Time Tracker
 */
const responseTimes: number[] = [];
const MAX_RESPONSE_TIMES = 1000;

/**
 * Error Counter
 */
let cacheErrors = 0;

/**
 * Track cache response time
 */
export function trackResponseTime(time: number): void {
  responseTimes.push(time);
  
  // Keep only last N response times
  if (responseTimes.length > MAX_RESPONSE_TIMES) {
    responseTimes.shift();
  }
}

/**
 * Track cache error
 */
export function trackCacheError(): void {
  cacheErrors++;
}

/**
 * Get cache metrics
 */
export async function getCacheMetrics(): Promise<CacheMetrics> {
  try {
    // Get multi-tier cache stats
    const cacheStats = getCacheStats();
    
    // Get Redis info
    const redisInfo = await getRedisInfo();
    
    // Calculate response time percentiles
    const sorted = [...responseTimes].sort((a, b) => a - b);
    const avgResponseTime = sorted.length > 0 
      ? sorted.reduce((a, b) => a + b, 0) / sorted.length 
      : 0;
    const p95ResponseTime = sorted.length > 0 
      ? sorted[Math.floor(sorted.length * 0.95)] 
      : 0;
    const p99ResponseTime = sorted.length > 0 
      ? sorted[Math.floor(sorted.length * 0.99)] 
      : 0;

    return {
      // Hit rates از cache stats
      l1HitRate: parseFloat(cacheStats.l1HitRate),
      l2HitRate: parseFloat(cacheStats.l2HitRate),
      overallHitRate: parseFloat(cacheStats.overallHitRate),
      
      // Counts
      totalRequests: cacheStats.totalRequests,
      totalHits: cacheStats.totalHits,
      totalMisses: cacheStats.l1Misses + cacheStats.l2Misses,
      
      // Redis stats
      redisMemoryUsed: redisInfo.memoryUsed,
      redisConnections: redisInfo.connections,
      redisKeys: redisInfo.keys,
      redisEvictions: redisInfo.evictions,
      
      // Performance
      avgResponseTime: Math.round(avgResponseTime * 100) / 100,
      p95ResponseTime: Math.round(p95ResponseTime * 100) / 100,
      p99ResponseTime: Math.round(p99ResponseTime * 100) / 100,
      
      // Errors
      cacheErrors,
      
      // Timestamp
      timestamp: new Date(),
    };
  } catch (error) {
    logger.error('❌ Error getting cache metrics:', error);
    throw error;
  }
}

/**
 * Get Redis information
 */
async function getRedisInfo(): Promise<{
  memoryUsed: string;
  connections: number;
  keys: number;
  evictions: number;
}> {
  try {
    const info = await redisClient.info();
    const lines = info.split('\r\n');
    
    const stats: any = {};
    for (const line of lines) {
      const [key, value] = line.split(':');
      if (key && value) {
        stats[key] = value;
      }
    }
    
    const keys = await redisClient.dbsize();
    
    return {
      memoryUsed: formatBytes(parseInt(stats.used_memory || '0')),
      connections: parseInt(stats.connected_clients || '0'),
      keys,
      evictions: parseInt(stats.evicted_keys || '0'),
    };
  } catch (error) {
    logger.error('❌ Error getting Redis info:', error);
    return {
      memoryUsed: '0 B',
      connections: 0,
      keys: 0,
      evictions: 0,
    };
  }
}

/**
 * Format bytes to human readable
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Get cache health status
 */
export async function getCacheHealth(): Promise<{
  healthy: boolean;
  issues: string[];
  metrics: CacheMetrics;
}> {
  const metrics = await getCacheMetrics();
  const issues: string[] = [];
  
  // Check hit rate
  if (metrics.overallHitRate < 70) {
    issues.push(`Low cache hit rate: ${metrics.overallHitRate}%`);
  }
  
  // Check error rate
  const errorRate = (metrics.cacheErrors / metrics.totalRequests) * 100;
  if (errorRate > 1) {
    issues.push(`High error rate: ${errorRate.toFixed(2)}%`);
  }
  
  // Check Redis memory
  if (metrics.redisEvictions > 100) {
    issues.push(`High Redis evictions: ${metrics.redisEvictions}`);
  }
  
  // Check response time
  if (metrics.p95ResponseTime > 100) {
    issues.push(`High p95 response time: ${metrics.p95ResponseTime}ms`);
  }
  
  return {
    healthy: issues.length === 0,
    issues,
    metrics,
  };
}

/**
 * Get top cache keys (most accessed)
 */
export async function getTopCacheKeys(limit: number = 10): Promise<Array<{
  key: string;
  hits: number;
  misses: number;
  hitRate: number;
}>> {
  // این feature نیاز به tracking hits/misses per key دارد
  // می‌توانید از Redis MONITOR یا custom tracking استفاده کنید
  
  logger.warn('⚠️  Top cache keys tracking not implemented yet');
  return [];
}

/**
 * Export metrics برای Prometheus
 */
export async function getPrometheusMetrics(): Promise<string> {
  const metrics = await getCacheMetrics();
  
  return `
# HELP cache_hit_rate_percent Cache hit rate percentage
# TYPE cache_hit_rate_percent gauge
cache_hit_rate_percent{tier="l1"} ${metrics.l1HitRate}
cache_hit_rate_percent{tier="l2"} ${metrics.l2HitRate}
cache_hit_rate_percent{tier="overall"} ${metrics.overallHitRate}

# HELP cache_requests_total Total cache requests
# TYPE cache_requests_total counter
cache_requests_total ${metrics.totalRequests}

# HELP cache_hits_total Total cache hits
# TYPE cache_hits_total counter
cache_hits_total ${metrics.totalHits}

# HELP cache_misses_total Total cache misses
# TYPE cache_misses_total counter
cache_misses_total ${metrics.totalMisses}

# HELP cache_response_time_ms Cache response time in milliseconds
# TYPE cache_response_time_ms gauge
cache_response_time_ms{quantile="avg"} ${metrics.avgResponseTime}
cache_response_time_ms{quantile="p95"} ${metrics.p95ResponseTime}
cache_response_time_ms{quantile="p99"} ${metrics.p99ResponseTime}

# HELP cache_errors_total Total cache errors
# TYPE cache_errors_total counter
cache_errors_total ${metrics.cacheErrors}

# HELP redis_keys_total Total Redis keys
# TYPE redis_keys_total gauge
redis_keys_total ${metrics.redisKeys}

# HELP redis_connections Current Redis connections
# TYPE redis_connections gauge
redis_connections ${metrics.redisConnections}

# HELP redis_evictions_total Total Redis evictions
# TYPE redis_evictions_total counter
redis_evictions_total ${metrics.redisEvictions}
`.trim();
}

/**
 * Log metrics periodically
 */
export function startMetricsLogging(intervalMs: number = 60000): void {
  setInterval(async () => {
    try {
      const metrics = await getCacheMetrics();
      logger.info('📊 Cache Metrics:', {
        hitRate: `${metrics.overallHitRate}%`,
        requests: metrics.totalRequests,
        avgResponseTime: `${metrics.avgResponseTime}ms`,
        redisKeys: metrics.redisKeys,
        redisMemory: metrics.redisMemoryUsed,
      });
    } catch (error) {
      logger.error('❌ Error logging metrics:', error);
    }
  }, intervalMs);
  
  logger.info(`✅ Cache metrics logging started (interval: ${intervalMs}ms)`);
}

/**
 * Reset metrics
 */
export function resetMetrics(): void {
  responseTimes.length = 0;
  cacheErrors = 0;
  logger.info('✅ Cache metrics reset');
}

export default {
  trackResponseTime,
  trackCacheError,
  getCacheMetrics,
  getCacheHealth,
  getTopCacheKeys,
  getPrometheusMetrics,
  startMetricsLogging,
  resetMetrics,
};
