/**
 * Performance Monitoring Controller
 * Real-time metrics and health monitoring
 */

import { performanceMonitor } from '../services/performance-monitor.service.js';
import { logger } from '../utils/logger.js';

/**
 * Get comprehensive performance metrics
 * GET /api/metrics/performance
 */
export const getPerformanceMetrics = async (req: any, res: any, next: any) => {
  try {
    const metrics = await performanceMonitor.collectMetrics();
    
    res.json({
      success: true,
      metrics,
    });
  } catch (error) {
    logger.error('Failed to collect performance metrics:', error);
    next(error);
  }
};

/**
 * Export metrics in Prometheus format
 * GET /metrics
 */
export const exportPrometheusMetrics = async (req: any, res: any, next: any) => {
  try {
    const metrics = await performanceMonitor.exportPrometheusMetrics();
    
    res.set('Content-Type', 'text/plain; version=0.0.4');
    res.send(metrics);
  } catch (error) {
    logger.error('Failed to export Prometheus metrics:', error);
    next(error);
  }
};

/**
 * Get health status with detailed checks
 * GET /api/metrics/health
 */
export const getDetailedHealth = async (req: any, res: any, next: any) => {
  try {
    const metrics = await performanceMonitor.collectMetrics();
    
    // Health checks
    const checks = {
      database: {
        status: 'healthy',
        details: {
          primary: metrics.database.primary.waiting === 0 ? 'healthy' : 'degraded',
          replica1: metrics.database.replica1.waiting === 0 ? 'healthy' : 'degraded',
          replica2: metrics.database.replica2.waiting === 0 ? 'healthy' : 'degraded',
        }
      },
      cache: {
        status: metrics.cache.hitRate > 80 ? 'healthy' : 'warning',
        hitRate: metrics.cache.hitRate,
      },
      api: {
        status: metrics.api.responseTime.p95 < 200 ? 'healthy' : 'warning',
        responseTime: metrics.api.responseTime,
      },
      system: {
        status: metrics.system.memory.percentage < 80 ? 'healthy' : 'warning',
        memory: metrics.system.memory.percentage,
      }
    };

    // Overall health
    const overallHealth = Object.values(checks).every(
      check => check.status === 'healthy'
    ) ? 'healthy' : 'degraded';

    const statusCode = overallHealth === 'healthy' ? 200 : 503;

    res.status(statusCode).json({
      success: overallHealth === 'healthy',
      status: overallHealth,
      timestamp: new Date().toISOString(),
      checks,
      metrics: {
        uptime: metrics.system.uptime,
        requests: metrics.api.requests,
      }
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
