/**
 * Health Check Controller
 * Purpose: Show API, system, and database health state
 */

import { Request, Response, NextFunction } from 'express';
import { checkDatabaseHealth } from '../config/drizzle.js';
import { checkAllPoolsHealth } from '../config/database-pool.js';
import { logger } from '../utils/logger.js';

/**
 * Basic health check
 */
export async function healthCheck(
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  try {
    const dbHealth = await checkDatabaseHealth();

    if (!dbHealth.healthy) {
      res.status(503).json({
        status: 'unhealthy',
        message: 'Database connection failed',
        database: dbHealth,
        timestamp: new Date().toISOString(),
      });
      return;
    }

    res.json({
      status: 'healthy',
      message: 'API is running',
      database: dbHealth,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    logger.error('Health check failed:', error);

    const err = error instanceof Error ? error : new Error('Unknown error');

    res.status(503).json({
      status: 'unhealthy',
      message: err.message,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Detailed health check (with additional system diagnostics)
 */
export async function detailedHealthCheck(
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  try {
    const [dbHealth, allPoolsHealth] = await Promise.all([
      checkDatabaseHealth(),
      checkAllPoolsHealth(),
    ]);

    const memory = process.memoryUsage();
    const cpu = process.cpuUsage();

    const overallHealthy =
      dbHealth.healthy && allPoolsHealth.every((p) => p.healthy);

    res.status(overallHealthy ? 200 : 503).json({
      status: overallHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),

      database: {
        primary: dbHealth,
        pools: allPoolsHealth,
      },

      system: {
        uptime: process.uptime(),

        memory: {
          rss: `${Math.round(memory.rss / 1024 / 1024)}MB`,
          heapUsed: `${Math.round(memory.heapUsed / 1024 / 1024)}MB`,
          heapTotal: `${Math.round(memory.heapTotal / 1024 / 1024)}MB`,
          external: `${Math.round(memory.external / 1024 / 1024)}MB`,
        },

        cpu: {
          user: `${Math.round(cpu.user / 1000)}ms`,
          system: `${Math.round(cpu.system / 1000)}ms`,
        },

        node: process.version,
        platform: process.platform,
        pid: process.pid,
      },

      environment: {
        nodeEnv: process.env.NODE_ENV,
        port: process.env.PORT,
      },
    });
  } catch (error: unknown) {
    logger.error('Detailed health check failed:', error);

    const err = error instanceof Error ? error : new Error('Unknown error');

    res.status(503).json({
      status: 'unhealthy',
      message: err.message,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Readiness probe (for Kubernetes)
 */
export async function readinessCheck(
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  try {
    const dbHealth = await checkDatabaseHealth();

    if (dbHealth.healthy) {
      res.status(200).send('Ready');
      return;
    }

    res.status(503).send('Not Ready');
  } catch (_error) {
    res.status(503).send('Not Ready');
  }
}

/**
 * Liveness probe (for Kubernetes)
 */
export async function livenessCheck(
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  res.status(200).send('Alive');
}


/**
 * Webhook secret diagnostics (SECURITY-ASSESSMENT Finding 4).
 * A shop whose engine signs webhooks needs its `<BASE>_<SHOP>` secret set —
 * silently missing secrets mean every push (cache invalidation, materialized
 * view refresh) dead-ends with 500 "secret not configured" and nobody knows.
 * Surfaced here so monitoring/dashboards can alert BEFORE the symptom:
 * stale product pages for days. Only booleans + shop ids — never secrets.
 */
export async function webhookSecretsCheck(
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> {
  try {
    const { listShops } = await import('../config/shops.js');
    const { getSecretStatus } = await import('../services/secret-store.service.js');
    const shops = listShops().map((s) => ({
      shop: s.id,
      secretKey: s.webhookSecretKey,
      configured: getSecretStatus(s.webhookSecretKey).set,
    }));
    const ok = shops.length > 0 && shops.every((s) => s.configured);
    res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'degraded',
      healthy: ok,
      allConfigured: ok,
      shops,
      message: ok ? 'All shops have signing secrets' : 'One or more shops have no signing secret — inbound webhooks will fail closed',
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    logger.error('Webhook secrets health check failed:', error);
    res.status(503).json({ healthy: false, timestamp: new Date().toISOString() });
  }
}
