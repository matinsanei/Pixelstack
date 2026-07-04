import { Router } from 'express';
import { purgeCache } from '../controllers/cache-purge.controller.js';

const router = Router();

/**
 * POST /api/cache/purge
 *
 * Body (JSON, optional):
 *   { "slug": "homepage" }   — purge a specific page
 *   {}                       — purge all layout caches
 *
 * Protected: should be behind adminAuthMiddleware in app.ts.
 */
router.post('/purge', purgeCache);

export default router;
