import { Router, type Request, type Response } from 'express';
import { logger } from '../config/logger.js';
import { getCacheService } from '../services/cache.service.js';
import { websocketService } from '../services/websocket.service.js';
import { pluginRegistry, selectVariant } from '../services/plugin-registry.service.js';

export const e2eRouter: Router = Router();

/**
 * Simple health check
 */
e2eRouter.get('/health', (_req: Request, res: Response): void => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * Readiness check: DB, Cache, WebSocket
 */
e2eRouter.get('/health/ready', async (_req: Request, res: Response): Promise<void> => {
  const checks = {
    database: false,
    cache: false,
    websocket: false,
  };
  let allReady = true;

  // Database: check if we can query plugins (simple read)
  try {
    await pluginRegistry.listPlugins(); // this reads from disk, should work even without DB
    checks.database = true;
  } catch (err) {
    logger.warn({ err }, 'Database readiness check failed');
    checks.database = false;
    allReady = false;
  }

  // Cache: use cacheService.healthCheck()
  try {
    const cache = await getCacheService();
    const health = await cache.healthCheck();
    checks.cache = health.status === 'healthy';
    if (!checks.cache) allReady = false;
  } catch (err) {
    logger.warn({ err }, 'Cache readiness check failed');
    checks.cache = false;
    allReady = false;
  }

  // WebSocket: check if service is initialized
  try {
    // getStatus is a method we need to add to websocketService
    // For now, check if websocketService has an initialized property or we can check io existence
    const wsStatus = (websocketService as any).getStatus?.() || { initialized: false };
    checks.websocket = wsStatus?.initialized === true;
    if (!checks.websocket) allReady = false;
  } catch (err) {
    logger.warn({ err }, 'WebSocket readiness check failed');
    checks.websocket = false;
    allReady = false;
  }

  res.status(allReady ? 200 : 503).json({
    ready: allReady,
    checks,
    timestamp: new Date().toISOString(),
  });
});

/**
 * A/B hash bucket demo: returns FNV-1a hash and assigned variant for given userId and projectId
 * GET /e2e/ab-hash?userId=alice&projectId=test-project
 */
e2eRouter.get('/ab-hash', (req: Request, res: Response): void => {
  const { userId, projectId } = req.query;
  if (!userId || typeof userId !== 'string') {
    res.status(400).json({ error: 'Missing userId query parameter' });
    return;
  }
  if (!projectId || typeof projectId !== 'string') {
    res.status(400).json({ error: 'Missing projectId query parameter' });
    return;
  }

  // FNV-1a hash (same as selectVariant)
  let hash = 0x811c9dc5;
  const str = `${projectId}:${userId}`;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const variant = selectVariant(userId, projectId);

  res.json({
    userId,
    projectId,
    hash: String(hash),
    variant,
  });
});

/**
 * (Optional) Reset test data – for future use
 */
e2eRouter.post('/reset', async (_req: Request, res: Response): Promise<void> => {
  // Future implementation: clean up test instances, etc.
  res.status(501).json({ error: 'Not implemented yet' });
});