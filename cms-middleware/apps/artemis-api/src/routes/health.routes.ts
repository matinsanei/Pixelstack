/**
 * @fileoverview Health Check Routes
 * @module routes/health
 * 
 * System health and readiness endpoints for monitoring.
 */

import { Router, type Request, type Response } from 'express';
import { sendSuccess } from '../utils/response.js';
import { testConnection, getConnectionInfo } from '../db/connection.js';
import { getCacheService } from '../services/cache.service.js';

const router: Router = Router();

/**
 * GET /health
 * Basic health check
 */
router.get('/', async (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'healthy',
    service: 'artemis-api',
    version: process.env.npm_package_version || '0.1.0',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

/**
 * GET /health/ready
 * Readiness check (includes dependencies)
 */
router.get('/ready', async (_req: Request, res: Response) => {
  // Check database
  const dbConnected = await testConnection();
  const dbInfo = getConnectionInfo();

  // Check cache
  const cache = await getCacheService();
  const cacheHealthy = await cache.healthCheck();

  const isReady = dbConnected && cacheHealthy;
  const statusCode = isReady ? 200 : 503;

  sendSuccess(res, {
    status: isReady ? 'ready' : 'degraded',
    checks: {
      database: {
        status: dbConnected ? 'healthy' : 'unavailable',
        ...dbInfo,
      },
      cache: {
        status: cacheHealthy ? 'healthy' : 'unavailable',
      },
    },
    timestamp: new Date().toISOString(),
  }, statusCode);
});

/**
 * GET /health/live
 * Liveness check
 */
router.get('/live', (_req: Request, res: Response) => {
  sendSuccess(res, {
    status: 'alive',
    timestamp: new Date().toISOString(),
  });
});

export default router;
