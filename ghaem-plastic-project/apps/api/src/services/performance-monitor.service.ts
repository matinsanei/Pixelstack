/**
 * Advanced Performance Monitoring & Metrics Collection
 * Real-time tracking of database, cache, and API performance
 */

import { redisClient } from '../config/redis-sentinel.js';
import { pool, readPool1, readPool2 } from '../config/database-pool.js';
import { logger } from '../utils/logger.js';

interface PerformanceMetrics {
  timestamp: Date;
  database: {
    primary: PoolMetrics;
    replica1: PoolMetrics;
    replica2: PoolMetrics;
  };
  cache: CacheMetrics;
  api: ApiMetrics;
  system: SystemMetrics;
}

interface PoolMetrics {
  total: number;
  idle: number;
  active: number;
  waiting: number;
  utilization: number;
}

interface CacheMetrics {
  hits: number;
  misses: number;
  hitRate: number;
  keys: number;
  memory: {
    used: string;
    peak: string;
  };
}

interface ApiMetrics {
  requests: {
    total: number;
    perSecond: number;
  };
  responseTime: {
    p50: number;
    p95: number;
    p99: number;
  };
  errors: number;
}

interface SystemMetrics {
  uptime: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  cpu: {
    usage: number;
  };
}

class PerformanceMonitor {
  private requestCounter = 0;
  private errorCounter = 0;
  private responseTimes: number[] = [];
  private startTime = Date.now();

  /**
   * Track incoming request
   */
  trackRequest(responseTime: number) {
    this.requestCounter++;
    this.responseTimes.push(responseTime);
    
    // Keep only last 1000 response times
    if (this.responseTimes.length > 1000) {
      this.responseTimes.shift();
    }
  }

  /**
   * Track error
   */
  trackError() {
    this.errorCounter++;
  }

  /**
   * Get pool metrics
   */
  private getPoolMetrics(poolInstance: any): PoolMetrics {
    const total = poolInstance.totalCount || 0;
    const idle = poolInstance.idleCount || 0;
    const waiting = poolInstance.waitingCount || 0;
    const active = total - idle;
    const max = poolInstance.options?.max || 20;
    const utilization = (active / max) * 100;

    return {
      total,
      idle,
      active,
      waiting,
      utilization: Math.round(utilization * 100) / 100,
    };
  }

  /**
   * Get cache metrics from Redis
   */
  private async getCacheMetrics(): Promise<CacheMetrics> {
    try {
      const info = await redisClient.info('stats');
      const memory = await redisClient.info('memory');
      const dbsize = await redisClient.dbSize();

      // Parse Redis INFO output
      const parseInfo = (text: string) => {
        const lines = text.split('\r\n');
        const data: any = {};
        for (const line of lines) {
          const [key, value] = line.split(':');
          if (key && value) {
            data[key] = value;
          }
        }
        return data;
      };

      const stats = parseInfo(info);
      const memInfo = parseInfo(memory);

      const hits = parseInt(stats.keyspace_hits || '0');
      const misses = parseInt(stats.keyspace_misses || '0');
      const total = hits + misses;
      const hitRate = total > 0 ? (hits / total) * 100 : 0;

      return {
        hits,
        misses,
        hitRate: Math.round(hitRate * 100) / 100,
        keys: dbsize,
        memory: {
          used: memInfo.used_memory_human || '0',
          peak: memInfo.used_memory_peak_human || '0',
        },
      };
    } catch (error) {
      logger.error('Failed to get cache metrics:', error);
      return {
        hits: 0,
        misses: 0,
        hitRate: 0,
        keys: 0,
        memory: { used: '0', peak: '0' },
      };
    }
  }

  /**
   * Calculate percentiles
   */
  private calculatePercentile(arr: number[], percentile: number): number {
    if (arr.length === 0) return 0;
    
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index] || 0;
  }

  /**
   * Get API metrics
   */
  private getApiMetrics(): ApiMetrics {
    const uptime = Date.now() - this.startTime;
    const uptimeSeconds = uptime / 1000;
    const requestsPerSecond = this.requestCounter / uptimeSeconds;

    return {
      requests: {
        total: this.requestCounter,
        perSecond: Math.round(requestsPerSecond * 100) / 100,
      },
      responseTime: {
        p50: Math.round(this.calculatePercentile(this.responseTimes, 50)),
        p95: Math.round(this.calculatePercentile(this.responseTimes, 95)),
        p99: Math.round(this.calculatePercentile(this.responseTimes, 99)),
      },
      errors: this.errorCounter,
    };
  }

  /**
   * Get system metrics
   */
  private getSystemMetrics(): SystemMetrics {
    const uptime = process.uptime();
    const memUsage = process.memoryUsage();
    
    return {
      uptime: Math.round(uptime),
      memory: {
        used: Math.round(memUsage.heapUsed / 1024 / 1024), // MB
        total: Math.round(memUsage.heapTotal / 1024 / 1024), // MB
        percentage: Math.round((memUsage.heapUsed / memUsage.heapTotal) * 100),
      },
      cpu: {
        usage: Math.round(process.cpuUsage().user / 1000000), // Convert to seconds
      },
    };
  }

  /**
   * Collect all metrics
   */
  async collectMetrics(): Promise<PerformanceMetrics> {
    const cacheMetrics = await this.getCacheMetrics();

    return {
      timestamp: new Date(),
      database: {
        primary: this.getPoolMetrics(pool),
        replica1: this.getPoolMetrics(readPool1),
        replica2: this.getPoolMetrics(readPool2),
      },
      cache: cacheMetrics,
      api: this.getApiMetrics(),
      system: this.getSystemMetrics(),
    };
  }

  /**
   * Export metrics for Prometheus
   */
  async exportPrometheusMetrics(): Promise<string> {
    const metrics = await this.collectMetrics();
    
    let output = '';

    // Database metrics
    output += `# HELP db_pool_total Total database connections\n`;
    output += `# TYPE db_pool_total gauge\n`;
    output += `db_pool_total{pool="primary"} ${metrics.database.primary.total}\n`;
    output += `db_pool_total{pool="replica1"} ${metrics.database.replica1.total}\n`;
    output += `db_pool_total{pool="replica2"} ${metrics.database.replica2.total}\n`;

    output += `# HELP db_pool_active Active database connections\n`;
    output += `# TYPE db_pool_active gauge\n`;
    output += `db_pool_active{pool="primary"} ${metrics.database.primary.active}\n`;
    output += `db_pool_active{pool="replica1"} ${metrics.database.replica1.active}\n`;
    output += `db_pool_active{pool="replica2"} ${metrics.database.replica2.active}\n`;

    output += `# HELP db_pool_waiting Waiting database connections\n`;
    output += `# TYPE db_pool_waiting gauge\n`;
    output += `db_pool_waiting{pool="primary"} ${metrics.database.primary.waiting}\n`;
    output += `db_pool_waiting{pool="replica1"} ${metrics.database.replica1.waiting}\n`;
    output += `db_pool_waiting{pool="replica2"} ${metrics.database.replica2.waiting}\n`;

    // Cache metrics
    output += `# HELP cache_hits_total Total cache hits\n`;
    output += `# TYPE cache_hits_total counter\n`;
    output += `cache_hits_total ${metrics.cache.hits}\n`;

    output += `# HELP cache_misses_total Total cache misses\n`;
    output += `# TYPE cache_misses_total counter\n`;
    output += `cache_misses_total ${metrics.cache.misses}\n`;

    output += `# HELP cache_hit_rate Cache hit rate percentage\n`;
    output += `# TYPE cache_hit_rate gauge\n`;
    output += `cache_hit_rate ${metrics.cache.hitRate}\n`;

    // API metrics
    output += `# HELP api_requests_total Total API requests\n`;
    output += `# TYPE api_requests_total counter\n`;
    output += `api_requests_total ${metrics.api.requests.total}\n`;

    output += `# HELP api_response_time_ms API response time in milliseconds\n`;
    output += `# TYPE api_response_time_ms summary\n`;
    output += `api_response_time_ms{quantile="0.5"} ${metrics.api.responseTime.p50}\n`;
    output += `api_response_time_ms{quantile="0.95"} ${metrics.api.responseTime.p95}\n`;
    output += `api_response_time_ms{quantile="0.99"} ${metrics.api.responseTime.p99}\n`;

    return output;
  }

  /**
   * Reset counters (for testing)
   */
  reset() {
    this.requestCounter = 0;
    this.errorCounter = 0;
    this.responseTimes = [];
    this.startTime = Date.now();
  }
}

export const performanceMonitor = new PerformanceMonitor();

/**
 * Express middleware to track request performance
 */
export const performanceMiddleware = (req: any, res: any, next: any) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    performanceMonitor.trackRequest(duration);
    
    if (res.statusCode >= 500) {
      performanceMonitor.trackError();
    }
  });
  
  next();
};
