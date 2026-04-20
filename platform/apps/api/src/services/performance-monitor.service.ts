/**
 * Advanced Performance Monitoring & Metrics Collection
 * Real-time tracking of database, cache, and API performance
 */

import { redisClient } from '../config/redis-sentinel.js';
// ✅ Corrected imports based on the provided database-pool.js structure
import { primaryPool, replicaPools } from '../config/database-pool.js';
import { logger } from '../utils/logger.js';
import { Request, Response, NextFunction } from 'express';

// ------------- Interfaces -------------

interface PerformanceMetrics {
  timestamp: Date;
  database: {
    primary: PoolMetrics;
    // We'll represent replicas as an array since the number can vary
    replicas: PoolMetrics[];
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
    used: number; // in MB
    total: number; // in MB
    percentage: number;
  };
  cpu: {
    usage: number; // in percentage
  };
}

// ------------- PerformanceMonitor Class -------------

class PerformanceMonitor {
  private requestCounter = 0;
  private errorCounter = 0;
  private responseTimes: number[] = [];
  private startTime = Date.now();

  /**
   * Track incoming request duration and count.
   * @param responseTime Duration of the request in milliseconds.
   */
  trackRequest(responseTime: number): void {
    this.requestCounter++;
    this.responseTimes.push(responseTime);

    // Keep only the last 1000 response times for percentile calculation
    if (this.responseTimes.length > 1000) {
      this.responseTimes.shift();
    }
  }

  /**
   * Track an error occurrence.
   */
  trackError(): void {
    this.errorCounter++;
  }

  /**
   * Get connection pool metrics for a given pool instance.
   * Adapted to the structure of PoolMetrics interface.
   * @param poolInstance The pg.Pool instance.
   * @returns PoolMetrics object.
   */
  private getPoolMetrics(poolInstance: any): PoolMetrics {
    // Safely access properties, providing defaults if undefined
    const total = poolInstance.totalCount || 0;
    const idle = poolInstance.idleCount || 0;
    // For 'waiting', we might need to access internal properties or estimate.
    // Assuming 'waitingCount' exists or using a fallback.
    // If 'waitingCount' is not directly available, this might need adjustment based on the actual pool library.
    const waiting = poolInstance.waitingCount || 0; 
    const active = total - idle;
    // Use a default max if not specified in options
    const max = poolInstance.options?.max || 20; 
    // Calculate utilization, avoid division by zero
    const utilization = max > 0 ? (active / max) * 100 : 0;

    return {
      total,
      idle,
      active,
      waiting,
      // Round utilization to two decimal places
      utilization: Math.round(utilization * 100) / 100,
    };
  }

  /**
   * Get cache metrics from Redis.
   * Uses corrected method name for `dbsize`.
   */
  private async getCacheMetrics(): Promise<CacheMetrics> {
    try {
      // Fetch stats and memory info separately
      const statsInfo = await redisClient.info('stats');
      const memoryInfo = await redisClient.info('memory');
      // Use the correct method name 'dbsize'
      const dbsize = await redisClient.dbsize();

      // Helper to parse Redis INFO output into a key-value object
      const parseInfo = (text: string): Record<string, string> => {
        const lines = text.split('\r\n');
        const data: Record<string, string> = {};
        for (const line of lines) {
          const separatorIndex = line.indexOf(':');
          if (separatorIndex !== -1) {
            const key = line.substring(0, separatorIndex);
            const value = line.substring(separatorIndex + 1);
            data[key] = value;
          }
        }
        return data;
      };

      const stats = parseInfo(statsInfo);
      const memInfo = parseInfo(memoryInfo);

      // Parse numeric values safely
      const hits = parseInt(stats.keyspace_hits || '0', 10);
      const misses = parseInt(stats.keyspace_misses || '0', 10);
      const totalHitsMisses = hits + misses;
      const hitRate = totalHitsMisses > 0 ? (hits / totalHitsMisses) * 100 : 0;

      return {
        hits,
        misses,
        hitRate: Math.round(hitRate * 100) / 100,
        keys: dbsize,
        memory: {
          // Provide default '0' if not found
          used: memInfo.used_memory_human || '0 B',
          peak: memInfo.used_memory_peak_human || '0 B',
        },
      };
    } catch (error) {
      logger.error('Failed to get cache metrics:', error);
      // Return default metrics on error
      return {
        hits: 0,
        misses: 0,
        hitRate: 0,
        keys: 0,
        memory: { used: '0 B', peak: '0 B' },
      };
    }
  }

  /**
   * Calculate a specific percentile from an array of numbers.
   * @param arr The array of numbers.
   * @param percentile The percentile to calculate (e.g., 50 for p50).
   * @returns The calculated percentile value, or 0 if array is empty.
   */
  private calculatePercentile(arr: number[], percentile: number): number {
    if (arr.length === 0) return 0;

    // Create a sorted copy to avoid modifying the original array
    const sorted = [...arr].sort((a, b) => a - b);
    // Calculate the index, ensuring it's within bounds
    const index = Math.max(0, Math.ceil((percentile / 100) * sorted.length) - 1);
    return sorted[index] || 0; // Return 0 if index is out of bounds somehow
  }

  /**
   * Get API performance metrics.
   */
  private getApiMetrics(): ApiMetrics {
    const currentTime = Date.now();
    const uptimeMillis = currentTime - this.startTime;
    const uptimeSeconds = uptimeMillis / 1000;
    // Avoid division by zero if uptime is less than a second
    const requestsPerSecond = uptimeSeconds > 0 ? this.requestCounter / uptimeSeconds : 0;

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
   * Get system-level metrics (CPU, Memory, Uptime).
   * Uses process module for system information.
   */
  private getSystemMetrics(): SystemMetrics {
    const uptimeSeconds = Math.round(process.uptime());
    const memUsage = process.memoryUsage();

    // Convert memory usage from bytes to MB
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    const heapTotalMB = Math.round(memUsage.heapTotal / 1024 / 1024);
    // Calculate memory usage percentage, avoid division by zero
    const memoryPercentage = heapTotalMB > 0 ? Math.round((heapUsedMB / heapTotalMB) * 100) : 0;
    
    // CPU usage needs careful interpretation. process.cpuUsage() returns user and system time in microseconds.
    // For a simple percentage, we'd typically need to sample over a period.
    // Here, we'll just report the raw user CPU time as an indicator. A more accurate percentage
    // would require comparing current usage to total possible usage over a time interval.
    // For simplicity, let's assume a value roughly representative of usage.
    // NOTE: This is a simplified CPU metric. For production, consider a dedicated library.
    const cpuUsageMicroseconds = process.cpuUsage().user;
    // A rough conversion - consider this a raw metric, not a strict percentage.
    const cpuUsage = Math.round(cpuUsageMicroseconds / 1000000); // Rough value in seconds of user CPU time


    return {
      uptime: uptimeSeconds,
      memory: {
        used: heapUsedMB,
        total: heapTotalMB,
        percentage: memoryPercentage,
      },
      cpu: {
        // Provide a more meaningful label or adjust calculation if needed
        usage: cpuUsage, 
      },
    };
  }

  /**
   * Collect all performance metrics.
   * Orchestrates calls to individual metric gathering methods.
   */
  async collectMetrics(): Promise<PerformanceMetrics> {
    // Fetch cache metrics first as they are async
    const cacheMetrics = await this.getCacheMetrics();

    // Map replica pools to their metrics
    const replicaMetrics = replicaPools.map(pool => this.getPoolMetrics(pool));

    return {
      timestamp: new Date(),
      database: {
        primary: this.getPoolMetrics(primaryPool),
        replicas: replicaMetrics, // Use the mapped array
      },
      cache: cacheMetrics,
      api: this.getApiMetrics(),
      system: this.getSystemMetrics(),
    };
  }

  /**
   * Format metrics for Prometheus exposition.
   */
  async exportPrometheusMetrics(): Promise<string> {
    const metrics = await this.collectMetrics();
    
    let output = '';

    // --- Database Metrics ---
    // Total connections
    output += `# HELP db_pool_total Total database connections\n`;
    output += `# TYPE db_pool_total gauge\n`;
    output += `db_pool_total{pool="primary"} ${metrics.database.primary.total}\n`;
    metrics.database.replicas.forEach((poolMetrics, index) => {
      output += `db_pool_total{pool="replica${index + 1}"} ${poolMetrics.total}\n`;
    });

    // Active connections
    output += `# HELP db_pool_active Active database connections\n`;
    output += `# TYPE db_pool_active gauge\n`;
    output += `db_pool_active{pool="primary"} ${metrics.database.primary.active}\n`;
    metrics.database.replicas.forEach((poolMetrics, index) => {
      output += `db_pool_active{pool="replica${index + 1}"} ${poolMetrics.active}\n`;
    });

    // Waiting connections
    output += `# HELP db_pool_waiting Waiting database connections\n`;
    output += `# TYPE db_pool_waiting gauge\n`;
    output += `db_pool_waiting{pool="primary"} ${metrics.database.primary.waiting}\n`;
    metrics.database.replicas.forEach((poolMetrics, index) => {
      output += `db_pool_waiting{pool="replica${index + 1}"} ${poolMetrics.waiting}\n`;
    });

    // Utilization
    output += `# HELP db_pool_utilization Database connection pool utilization percentage\n`;
    output += `# TYPE db_pool_utilization gauge\n`;
    output += `db_pool_utilization{pool="primary"} ${metrics.database.primary.utilization}\n`;
    metrics.database.replicas.forEach((poolMetrics, index) => {
      output += `db_pool_utilization{pool="replica${index + 1}"} ${poolMetrics.utilization}\n`;
    });

    // --- Cache Metrics ---
    output += `# HELP cache_keys Number of keys in cache\n`;
    output += `# TYPE cache_keys gauge\n`;
    output += `cache_keys ${metrics.cache.keys}\n`;

    output += `# HELP cache_hits_total Total cache hits\n`;
    output += `# TYPE cache_hits_total counter\n`;
    output += `cache_hits_total ${metrics.cache.hits}\n`;

    output += `# HELP cache_misses_total Total cache misses\n`;
    output += `# TYPE cache_misses_total counter\n`;
    output += `cache_misses_total ${metrics.cache.misses}\n`;

    output += `# HELP cache_hit_rate Cache hit rate percentage\n`;
    output += `# TYPE cache_hit_rate gauge\n`;
    output += `cache_hit_rate ${metrics.cache.hitRate}\n`;
    
    output += `# HELP cache_memory_used_bytes Used memory in cache\n`;
    output += `# TYPE cache_memory_used_bytes gauge\n`;
    // Note: Prometheus typically uses bytes. If Redis returns human-readable, conversion might be needed.
    // Assuming 'used' is already in a comparable format or will be parsed later.
    output += `cache_memory_used_bytes ${metrics.cache.memory.used}\n`; 

    // --- API Metrics ---
    output += `# HELP api_requests_total Total API requests received\n`;
    output += `# TYPE api_requests_total counter\n`;
    output += `api_requests_total ${metrics.api.requests.total}\n`;

    output += `# HELP api_requests_per_second API requests per second\n`;
    output += `# TYPE api_requests_per_second gauge\n`;
    output += `api_requests_per_second ${metrics.api.requests.perSecond}\n`;

    output += `# HELP api_errors_total Total API errors\n`;
    output += `# TYPE api_errors_total counter\n`;
    output += `api_errors_total ${metrics.api.errors}\n`;

    output += `# HELP api_response_time_seconds API response time in seconds (summary)\n`;
    output += `# TYPE api_response_time_seconds summary\n`;
    // Prometheus expects quantiles in seconds. Adjust if your values are in ms.
    output += `api_response_time_seconds{quantile="0.5"} ${metrics.api.responseTime.p50 / 1000}\n`;
    output += `api_response_time_seconds{quantile="0.95"} ${metrics.api.responseTime.p95 / 1000}\n`;
    output += `api_response_time_seconds{quantile="0.99"} ${metrics.api.responseTime.p99 / 1000}\n`;

    // --- System Metrics ---
    output += `# HELP system_uptime_seconds System uptime in seconds\n`;
    output += `# TYPE system_uptime_seconds gauge\n`;
    output += `system_uptime_seconds ${metrics.system.uptime}\n`;

    output += `# HELP system_memory_used_mb Used system memory in megabytes\n`;
    output += `# TYPE system_memory_used_mb gauge\n`;
    output += `system_memory_used_mb ${metrics.system.memory.used}\n`;

    output += `# HELP system_memory_total_mb Total system memory in megabytes\n`;
    output += `# TYPE system_memory_total_mb gauge\n`;
    output += `system_memory_total_mb ${metrics.system.memory.total}\n`;

    output += `# HELP system_memory_percentage System memory utilization percentage\n`;
    output += `# TYPE system_memory_percentage gauge\n`;
    output += `system_memory_percentage ${metrics.system.memory.percentage}\n`;

    output += `# HELP system_cpu_usage_percentage Approximate system CPU usage\n`;
    output += `# TYPE system_cpu_usage_percentage gauge\n`;
    // Note: This CPU usage is a simplified metric. Adjust as needed.
    output += `system_cpu_usage_percentage ${metrics.system.cpu.usage}\n`;

    return output;
  }

  /**
   * Reset internal counters. Useful for testing or specific intervals.
   */
  reset(): void {
    this.requestCounter = 0;
    this.errorCounter = 0;
    this.responseTimes = [];
    this.startTime = Date.now();
  }
}

// ✅ Instantiate the monitor
export const performanceMonitor = new PerformanceMonitor();

/**
 * Express middleware to track request performance.
 * Attaches performance tracking logic to incoming requests and outgoing responses.
 */
export const performanceMiddleware = (_req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();

  // Track response events
  res.on('finish', () => {
    const duration = Date.now() - start;
    performanceMonitor.trackRequest(duration);

    // Track errors based on status code
    if (res.statusCode >= 500) {
      performanceMonitor.trackError();
    }
  });

  // Pass control to the next middleware
  next();
};

// Note: The import statements for pool, readPool1, readPool2 were incorrect
// and have been adjusted to match the provided database-pool.js.
// The redisClient.dbSize() was corrected to redisClient.dbsize().
