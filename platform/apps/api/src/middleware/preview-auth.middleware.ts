import { Request, Response, NextFunction } from 'express';
import { cmsConfig } from '../config/shop-settings.js';
import { logger } from '../utils/logger.js';

/**
 * Validates preview requests. Checks either:
 * - X-Preview-Token header (set by Next.js server component)
 * - preview_token query parameter
 *
 * Returns 401 if token is invalid or missing.
 */
export function previewAuthMiddleware(req: Request, res: Response, next: NextFunction): any {
  const token = (req.headers['x-preview-token'] as string)
    || (req.query.preview_token as string);

  // Fleet: preview secret is per-shop (draft CMS per seller).
  const PREVIEW_SECRET = cmsConfig().previewSecret || process.env.PREVIEW_SECRET || '';
  if (!PREVIEW_SECRET) {
    logger.warn('PREVIEW_SECRET not configured — rejecting preview request');
    return res.status(503).json({ error: 'Preview not configured' });
  }

  if (!token || token !== PREVIEW_SECRET) {
    logger.warn(`Invalid preview token from ${req.ip}`);
    return res.status(401).json({ error: 'Unauthorized preview request' });
  }

  return next();
}
