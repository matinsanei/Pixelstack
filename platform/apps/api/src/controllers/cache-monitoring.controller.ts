/**
 * Cache Monitoring API Controller
 * Purpose: Expose cache metrics via REST API
 */

import { Router, Request, Response } from 'express';
import {
  getCacheMetrics,
  getCacheHealth,
  getTopCacheKeys,
  getPrometheusMetrics,
  resetMetrics,
} from '../services/cache-monitoring.service.js';
import { getCacheStats } from '../services/multi-tier-cache.service.js';
import { getRedisStats, checkRedisHealth } from '../config/redis-sentinel.js';
import { logger } from '../utils/logger.js';

const router = Router();

/**
 * GET /api/cache/metrics
 * دریافت metrics کامل cache
 */
router.get('/metrics', async (req: Request, res: Response) => {
  try {
    const metrics = await getCacheMetrics();
    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    logger.error('❌ Error getting cache metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get cache metrics',
    });
  }
});

/**
 * GET /api/cache/health
 * Health check برای cache system
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    const health = await getCacheHealth();
    const redisHealth = await checkRedisHealth();
    
    const status = health.healthy && redisHealth ? 200 : 503;
    
    res.status(status).json({
      success: health.healthy,
      redis: {
        healthy: redisHealth,
        status: redisHealth ? 'Connected' : 'Disconnected',
      },
      cache: {
        healthy: health.healthy,
        issues: health.issues,
      },
      metrics: health.metrics,
    });
  } catch (error) {
    logger.error('❌ Error checking cache health:', error);
    res.status(500).json({
      success: false,
      error: 'Health check failed',
    });
  }
});

/**
 * GET /api/cache/stats
 * دریافت آمار سریع cache
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const cacheStats = getCacheStats();
    const redisStats = await getRedisStats();
    
    res.json({
      success: true,
      data: {
        cache: cacheStats,
        redis: redisStats,
      },
    });
  } catch (error) {
    logger.error('❌ Error getting cache stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get cache stats',
    });
  }
});

/**
 * GET /api/cache/top-keys
 * دریافت پرکاربردترین cache keys
 */
router.get('/top-keys', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const topKeys = await getTopCacheKeys(limit);
    
    res.json({
      success: true,
      data: topKeys,
    });
  } catch (error) {
    logger.error('❌ Error getting top keys:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get top keys',
    });
  }
});

/**
 * GET /api/cache/prometheus
 * Export metrics در فرمت Prometheus
 */
router.get('/prometheus', async (req: Request, res: Response) => {
  try {
    const metrics = await getPrometheusMetrics();
    res.set('Content-Type', 'text/plain');
    res.send(metrics);
  } catch (error) {
    logger.error('❌ Error exporting Prometheus metrics:', error);
    res.status(500).send('# Error exporting metrics');
  }
});

/**
 * POST /api/cache/reset
 * Reset کردن metrics (فقط در dev mode)
 */
router.post('/reset', async (req: Request, res: Response) => {
  try {
    // چک کردن environment
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({
        success: false,
        error: 'Metrics reset is not allowed in production',
      });
    }
    
    resetMetrics();
    
    res.json({
      success: true,
      message: 'Metrics reset successfully',
    });
  } catch (error) {
    logger.error('❌ Error resetting metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to reset metrics',
    });
  }
});

/**
 * GET /api/cache/dashboard
 * HTML dashboard برای مشاهده metrics
 */
router.get('/dashboard', async (req: Request, res: Response) => {
  try {
    const metrics = await getCacheMetrics();
    const health = await getCacheHealth();
    const cacheStats = getCacheStats();
    
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cache Monitoring Dashboard</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f5f5f5; padding: 20px; }
        .container { max-width: 1200px; margin: 0 auto; }
        h1 { color: #333; margin-bottom: 30px; text-align: center; }
        .status { padding: 20px; background: ${health.healthy ? '#4CAF50' : '#f44336'}; color: white; border-radius: 8px; margin-bottom: 20px; text-align: center; }
        .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; margin-bottom: 20px; }
        .card { background: white; padding: 20px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .card h2 { color: #555; font-size: 18px; margin-bottom: 15px; border-bottom: 2px solid #4CAF50; padding-bottom: 10px; }
        .metric { display: flex; justify-content: space-between; margin-bottom: 10px; padding: 10px; background: #f9f9f9; border-radius: 4px; }
        .metric-label { color: #666; }
        .metric-value { font-weight: bold; color: #333; }
        .progress-bar { height: 30px; background: #e0e0e0; border-radius: 15px; overflow: hidden; margin-top: 10px; }
        .progress-fill { height: 100%; background: linear-gradient(90deg, #4CAF50, #8BC34A); display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; transition: width 0.3s; }
        .issues { background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 4px; margin-top: 10px; }
        .issues li { margin-left: 20px; color: #856404; }
        .refresh { position: fixed; bottom: 20px; right: 20px; background: #4CAF50; color: white; border: none; padding: 15px 30px; border-radius: 25px; cursor: pointer; box-shadow: 0 4px 8px rgba(0,0,0,0.2); }
        .refresh:hover { background: #45a049; }
    </style>
    <script>
        // Auto refresh every 10 seconds
        setTimeout(() => window.location.reload(), 10000);
    </script>
</head>
<body>
    <div class="container">
        <h1>🚀 Cache Monitoring Dashboard</h1>
        
        <div class="status">
            <h2>${health.healthy ? '✅ All Systems Operational' : '⚠️ Issues Detected'}</h2>
            ${!health.healthy ? `<div class="issues"><ul>${health.issues.map(i => `<li>${i}</li>`).join('')}</ul></div>` : ''}
        </div>
        
        <div class="grid">
            <div class="card">
                <h2>📊 Hit Rates</h2>
                <div class="metric">
                    <span class="metric-label">L1 Cache (Memory)</span>
                    <span class="metric-value">${metrics.l1HitRate.toFixed(2)}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${metrics.l1HitRate}%">${metrics.l1HitRate.toFixed(1)}%</div>
                </div>
                
                <div class="metric" style="margin-top: 15px;">
                    <span class="metric-label">L2 Cache (Redis)</span>
                    <span class="metric-value">${metrics.l2HitRate.toFixed(2)}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${metrics.l2HitRate}%">${metrics.l2HitRate.toFixed(1)}%</div>
                </div>
                
                <div class="metric" style="margin-top: 15px;">
                    <span class="metric-label">Overall Hit Rate</span>
                    <span class="metric-value">${metrics.overallHitRate.toFixed(2)}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${metrics.overallHitRate}%">${metrics.overallHitRate.toFixed(1)}%</div>
                </div>
            </div>
            
            <div class="card">
                <h2>📈 Request Stats</h2>
                <div class="metric">
                    <span class="metric-label">Total Requests</span>
                    <span class="metric-value">${metrics.totalRequests.toLocaleString()}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Total Hits</span>
                    <span class="metric-value">${metrics.totalHits.toLocaleString()}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Total Misses</span>
                    <span class="metric-value">${metrics.totalMisses.toLocaleString()}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Cache Errors</span>
                    <span class="metric-value">${metrics.cacheErrors}</span>
                </div>
            </div>
            
            <div class="card">
                <h2>⚡ Performance</h2>
                <div class="metric">
                    <span class="metric-label">Avg Response Time</span>
                    <span class="metric-value">${metrics.avgResponseTime.toFixed(2)} ms</span>
                </div>
                <div class="metric">
                    <span class="metric-label">P95 Response Time</span>
                    <span class="metric-value">${metrics.p95ResponseTime.toFixed(2)} ms</span>
                </div>
                <div class="metric">
                    <span class="metric-label">P99 Response Time</span>
                    <span class="metric-value">${metrics.p99ResponseTime.toFixed(2)} ms</span>
                </div>
            </div>
            
            <div class="card">
                <h2>🔴 Redis Stats</h2>
                <div class="metric">
                    <span class="metric-label">Memory Used</span>
                    <span class="metric-value">${metrics.redisMemoryUsed}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Connections</span>
                    <span class="metric-value">${metrics.redisConnections}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Total Keys</span>
                    <span class="metric-value">${metrics.redisKeys.toLocaleString()}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Evictions</span>
                    <span class="metric-value">${metrics.redisEvictions}</span>
                </div>
            </div>
            
            <div class="card">
                <h2>💾 L1 Cache (Memory)</h2>
                <div class="metric">
                    <span class="metric-label">Items</span>
                    <span class="metric-value">${cacheStats.l1Size}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Hits</span>
                    <span class="metric-value">${cacheStats.l1Hits.toLocaleString()}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Misses</span>
                    <span class="metric-value">${cacheStats.l1Misses.toLocaleString()}</span>
                </div>
            </div>
            
            <div class="card">
                <h2>🔴 L2 Cache (Redis)</h2>
                <div class="metric">
                    <span class="metric-label">Hits</span>
                    <span class="metric-value">${cacheStats.l2Hits.toLocaleString()}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Misses</span>
                    <span class="metric-value">${cacheStats.l2Misses.toLocaleString()}</span>
                </div>
            </div>
        </div>
        
        <button class="refresh" onclick="window.location.reload()">🔄 Refresh Now</button>
    </div>
</body>
</html>
    `;
    
    res.send(html);
  } catch (error) {
    logger.error('❌ Error generating dashboard:', error);
    res.status(500).send('<h1>Error generating dashboard</h1>');
  }
});

export default router;
