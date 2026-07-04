/**
 * Cache Monitoring API Controller
 * Purpose: Expose cache metrics via REST API
 */

import { Router, Request, Response, NextFunction } from 'express'; // Import NextFunction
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
router.get('/metrics', async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const metrics = await getCacheMetrics();
    res.json({
      success: true,
      data: metrics,
    });
  } catch (error: unknown) { // Use unknown for error type
    logger.error('❌ Error getting cache metrics:', error);
    // Ensure a response is always sent
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: 'Failed to get cache metrics',
      });
    }
  }
});

/**
 * GET /api/cache/health
 * Health check برای cache system
 */
router.get('/health', async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const health = await getCacheHealth();
    const redisHealth = await checkRedisHealth();
    
    const status = health.healthy && redisHealth ? 200 : 503;
    
    res.status(status).json({
      success: health.healthy && redisHealth, // Reflect actual connection status
      redis: {
        healthy: redisHealth,
        status: redisHealth ? 'Connected' : 'Disconnected',
      },
      cache: {
        healthy: health.healthy,
        issues: health.issues,
        metrics: health.metrics, // Include metrics in health response if available
      },
    });
  } catch (error: unknown) {
    logger.error('❌ Error checking cache health:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: 'Health check failed',
      });
    }
  }
});

/**
 * GET /api/cache/stats
 * دریافت آمار سریع cache
 */
router.get('/stats', async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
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
  } catch (error: unknown) {
    logger.error('❌ Error getting cache stats:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: 'Failed to get cache stats',
      });
    }
  }
});

/**
 * GET /api/cache/top-keys
 * دریافت پرکاربردترین cache keys
 */
router.get('/top-keys', async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    // Safely parse limit, defaulting to 10 if invalid or not provided
    const limit = parseInt(req.query.limit as string) || 10;
    if (isNaN(limit) || limit <= 0) {
      res.status(400).json({ success: false, error: 'Invalid limit parameter' });
      return;
    }

    const topKeys = await getTopCacheKeys(limit);
    
    res.json({
      success: true,
      data: topKeys,
    });
  } catch (error: unknown) {
    logger.error('❌ Error getting top keys:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: 'Failed to get top keys',
      });
    }
  }
});

/**
 * GET /api/cache/prometheus
 * Export metrics در فرمت Prometheus
 */
router.get('/prometheus', async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const metrics = await getPrometheusMetrics();
    res.set('Content-Type', 'text/plain');
    res.send(metrics);
  } catch (error: unknown) {
    logger.error('❌ Error exporting Prometheus metrics:', error);
    if (!res.headersSent) {
      res.status(500).send('# Error exporting metrics');
    }
  }
});

/**
 * POST /api/cache/reset
 * Reset کردن metrics (فقط در dev mode)
 */
router.post('/reset', async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    // Check environment securely
    if (process.env.NODE_ENV === 'production') {
      res.status(403).json({
        success: false,
        error: 'Metrics reset is not allowed in production',
      });
      return; // Explicit return
    }
    
    await resetMetrics(); // Ensure resetMetrics is awaited if it's async
    
    res.json({
      success: true,
      message: 'Metrics reset successfully',
    });
  } catch (error: unknown) {
    logger.error('❌ Error resetting metrics:', error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: 'Failed to reset metrics',
      });
    }
  }
});

/**
 * GET /api/cache/dashboard
 * HTML dashboard برای مشاهده metrics
 */
router.get('/dashboard', async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    // Fetch all necessary data concurrently
    const [metrics, health, cacheStats] = await Promise.all([
      getCacheMetrics(),
      getCacheHealth(),
      getCacheStats(), // Assuming getCacheStats is synchronous or returns a Promise
    ]);
    
    // Safely access potentially undefined properties and provide defaults
    const l1HitRate = metrics.l1HitRate ?? 0;
    const l2HitRate = metrics.l2HitRate ?? 0;
    const overallHitRate = metrics.overallHitRate ?? 0;
    const totalRequests = metrics.totalRequests ?? 0;
    const totalHits = metrics.totalHits ?? 0;
    const totalMisses = metrics.totalMisses ?? 0;
    const cacheErrors = metrics.cacheErrors ?? 0;
    const avgResponseTime = metrics.avgResponseTime ?? 0;
    const p95ResponseTime = metrics.p95ResponseTime ?? 0;
    const p99ResponseTime = metrics.p99ResponseTime ?? 0;
    const redisMemoryUsed = metrics.redisMemoryUsed ?? 'N/A';
    const redisConnections = metrics.redisConnections ?? 'N/A';
    const redisKeys = metrics.redisKeys ?? 0;
    const redisEvictions = metrics.redisEvictions ?? 0;
    const l1Size = cacheStats.l1Size ?? 0;
    const l1Hits = cacheStats.l1Hits ?? 0;
    const l1Misses = cacheStats.l1Misses ?? 0;
    const l2Hits = cacheStats.l2Hits ?? 0;
    const l2Misses = cacheStats.l2Misses ?? 0;


    const html = `
    <!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cache Control Center – PixelStack Enterprise</title>
    <style>
        /* ---------- Design Tokens ---------- */
        :root {
            --bg-primary: #0e1017;
            --bg-card: #161822;
            --border: rgba(255, 255, 255, 0.06);
            --text-primary: #eef2f5;
            --text-secondary: #a0a8b8;
            --accent: #6c5ce7;
            --success: #00c853;
            --warn: #ffc400;
            --danger: #ff1744;
            --radius-lg: 18px;
            --radius-md: 14px;
            --radius-sm: 10px;
        }

        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: var(--bg-primary);
            color: var(--text-primary);
            padding: 32px 24px;
            min-height: 100vh;
            display: flex;
            justify-content: center;
            -webkit-font-smoothing: antialiased;
            letter-spacing: -0.01em;
        }

        .dashboard {
            width: 100%;
            max-width: 1380px;
        }

        /* ---------- Header ---------- */
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 36px;
            flex-wrap: wrap;
            gap: 20px;
        }

        .header h1 {
            font-size: 2rem;
            font-weight: 650;
            letter-spacing: -0.02em;
            background: linear-gradient(135deg, #c4b5fd, #a78bfa);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
            display: flex;
            align-items: center;
            gap: 14px;
        }

        .header h1 .icon {
            width: 48px;
            height: 48px;
            background: rgba(124, 92, 252, 0.12);
            border: 1px solid rgba(124, 92, 252, 0.2);
            border-radius: 14px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #a78bfa;
            font-size: 24px;
            -webkit-text-fill-color: #a78bfa;
        }

        .live-badge {
            display: flex;
            align-items: center;
            gap: 8px;
            background: var(--bg-card);
            padding: 8px 18px;
            border-radius: 30px;
            border: 1px solid var(--border);
            font-size: 13px;
            color: var(--text-secondary);
            font-weight: 500;
        }
        .live-dot {
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: var(--success);
            box-shadow: 0 0 12px rgba(0, 200, 83, 0.6);
            animation: pulse 1.8s infinite;
        }
        @keyframes pulse {
            0% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.5; transform: scale(1.2); }
            100% { opacity: 1; transform: scale(1); }
        }

        /* ---------- Status Bar ---------- */
        .status-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: var(--radius-lg);
            padding: 18px 28px;
            margin-bottom: 28px;
            flex-wrap: wrap;
            gap: 16px;
        }
        .status-indicator {
            display: flex;
            align-items: center;
            gap: 10px;
            font-weight: 600;
        }
        .status-dot {
            width: 14px;
            height: 14px;
            border-radius: 50%;
            background: var(--success);
            box-shadow: 0 0 16px rgba(0, 200, 83, 0.5);
        }
        .issues-list {
            display: flex;
            align-items: center;
            gap: 10px;
            color: var(--warn);
            font-size: 14px;
        }

        /* ---------- Grid ---------- */
        .grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 22px;
        }

        .card {
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: var(--radius-lg);
            padding: 24px;
            backdrop-filter: blur(8px);
            transition: all 0.25s ease;
        }
        .card:hover {
            border-color: rgba(124, 92, 252, 0.35);
            box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
        }

        .card-header {
            display: flex;
            align-items: center;
            gap: 10px;
            margin-bottom: 20px;
            font-weight: 650;
            color: var(--text-primary);
            letter-spacing: -0.01em;
            border-bottom: 1px solid var(--border);
            padding-bottom: 14px;
        }
        .card-header svg { width: 20px; height: 20px; color: var(--accent); }

        /* ---------- Metrics ---------- */
        .metric-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 16px;
            font-size: 14px;
        }
        .metric-label {
            color: var(--text-secondary);
            font-weight: 450;
        }
        .metric-value {
            font-weight: 650;
            font-variant-numeric: tabular-nums;
            letter-spacing: -0.02em;
        }

        .progress {
            height: 8px;
            background: rgba(255, 255, 255, 0.06);
            border-radius: 8px;
            margin: -6px 0 18px 0;
            overflow: hidden;
        }
        .progress-fill {
            height: 100%;
            border-radius: 8px;
            background: linear-gradient(90deg, #6c5ce7, #a78bfa);
            width: 0%;
            transition: width 0.4s ease;
        }

        .tag {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            background: rgba(255, 255, 255, 0.04);
            padding: 6px 12px;
            border-radius: 30px;
            font-size: 12px;
            font-weight: 500;
            color: var(--text-secondary);
            margin-right: 6px;
            margin-bottom: 8px;
        }

        /* ---------- Refresh Button ---------- */
        .fab {
            position: fixed;
            bottom: 32px;
            right: 32px;
            width: 56px;
            height: 56px;
            border-radius: 28px;
            background: var(--accent);
            color: white;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 8px 28px rgba(108, 92, 231, 0.45);
            cursor: pointer;
            border: none;
            transition: transform 0.2s, box-shadow 0.2s;
            z-index: 10;
        }
        .fab:hover {
            transform: scale(1.08);
            box-shadow: 0 14px 38px rgba(108, 92, 231, 0.6);
        }
        .fab svg { width: 28px; height: 28px; }

        /* ---------- Responsive ---------- */
        @media (max-width: 640px) {
            body { padding: 20px 14px; }
            .header h1 { font-size: 1.6rem; }
        }
    </style>
    <script>
        setTimeout(() => window.location.reload(), 12000); // 12s refresh
    </script>
</head>
<body>
    <div class="dashboard">
        <!-- Header -->
        <div class="header">
            <h1>
                <span class="icon">
                    <!-- Sliders/Cache icon (simple SVG) -->
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                </span>
                Cache Control Center
            </h1>
            <div class="live-badge">
                <span class="live-dot"></span> LIVE
            </div>
        </div>

        <!-- Status Bar -->
        <div class="status-bar">
            <div class="status-indicator">
                <span class="status-dot"></span>
                ${health.healthy ? 'All Systems Operational' : 'Degraded Performance'}
            </div>
            ${health.issues && health.issues.length > 0 ? `
            <div class="issues-list">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                ${health.issues.join(', ')}
            </div>` : ''}
        </div>

        <!-- Cards Grid -->
        <div class="grid">
            <!-- Hit Rates Card -->
            <div class="card">
                <div class="card-header">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                    Hit Rates
                </div>
                <div class="metric-row">
                    <span class="metric-label">L1 Memory</span>
                    <span class="metric-value">${l1HitRate.toFixed(1)}%</span>
                </div>
                <div class="progress"><div class="progress-fill" style="width: ${l1HitRate}%"></div></div>
                <div class="metric-row">
                    <span class="metric-label">L2 Redis</span>
                    <span class="metric-value">${l2HitRate.toFixed(1)}%</span>
                </div>
                <div class="progress"><div class="progress-fill" style="width: ${l2HitRate}%"></div></div>
                <div class="metric-row">
                    <span class="metric-label">Overall</span>
                    <span class="metric-value">${overallHitRate.toFixed(1)}%</span>
                </div>
                <div class="progress"><div class="progress-fill" style="width: ${overallHitRate}%"></div></div>
            </div>

            <!-- Request Stats -->
            <div class="card">
                <div class="card-header">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/><path d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z"/></svg>
                    Traffic
                </div>
                <div class="metric-row"><span class="metric-label">Total Requests</span><span class="metric-value">${totalRequests.toLocaleString()}</span></div>
                <div class="metric-row"><span class="metric-label">Hits</span><span class="metric-value" style="color: var(--success)">${totalHits.toLocaleString()}</span></div>
                <div class="metric-row"><span class="metric-label">Misses</span><span class="metric-value" style="color: var(--danger)">${totalMisses.toLocaleString()}</span></div>
                <div class="metric-row"><span class="metric-label">Errors</span><span class="metric-value">${cacheErrors}</span></div>
            </div>

            <!-- Performance -->
            <div class="card">
                <div class="card-header">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    Latency
                </div>
                <div class="metric-row"><span class="metric-label">Avg</span><span class="metric-value">${avgResponseTime.toFixed(2)} ms</span></div>
                <div class="metric-row"><span class="metric-label">p95</span><span class="metric-value">${p95ResponseTime.toFixed(2)} ms</span></div>
                <div class="metric-row"><span class="metric-label">p99</span><span class="metric-value">${p99ResponseTime.toFixed(2)} ms</span></div>
            </div>

            <!-- Redis Stats -->
            <div class="card">
                <div class="card-header">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>
                    Redis
                </div>
                <div class="metric-row"><span class="metric-label">Memory</span><span class="metric-value">${redisMemoryUsed}</span></div>
                <div class="metric-row"><span class="metric-label">Connections</span><span class="metric-value">${redisConnections}</span></div>
                <div class="metric-row"><span class="metric-label">Keys</span><span class="metric-value">${redisKeys.toLocaleString()}</span></div>
                <div class="metric-row"><span class="metric-label">Evictions</span><span class="metric-value">${redisEvictions}</span></div>
            </div>

            <!-- L1 Details -->
            <div class="card">
                <div class="card-header">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                    L1 Memory
                </div>
                <div class="metric-row"><span class="metric-label">Items</span><span class="metric-value">${l1Size.toLocaleString()}</span></div>
                <div class="metric-row"><span class="metric-label">Hits</span><span class="metric-value">${l1Hits.toLocaleString()}</span></div>
                <div class="metric-row"><span class="metric-label">Misses</span><span class="metric-value">${l1Misses.toLocaleString()}</span></div>
            </div>

            <!-- L2 Details -->
            <div class="card">
                <div class="card-header">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/></svg>
                    L2 Redis
                </div>
                <div class="metric-row"><span class="metric-label">Hits</span><span class="metric-value">${l2Hits.toLocaleString()}</span></div>
                <div class="metric-row"><span class="metric-label">Misses</span><span class="metric-value">${l2Misses.toLocaleString()}</span></div>
            </div>
        </div>

        <!-- Refresh Button -->
        <button class="fab" onclick="window.location.reload()" title="Refresh now">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>
        </button>
    </div>
</body>
</html>
    `;
    
    res.send(html);
  } catch (error: unknown) {
    logger.error('❌ Error generating dashboard:', error);
    if (!res.headersSent) {
      res.status(500).send('<h1>Error generating dashboard</h1>');
    }
  }
});

export default router;
