import { NextFunction, Request, Response } from 'express';
import { RateLimiter } from '../middleware/rate-limiter.middleware.js';

/**
 * Hard guard for the /api/admin router: a tight, per-admin ceiling on
 * mutation calls (non-GET). Blunts any compromised admin token — even a
 * stolen key cannot bulk-rip content faster than ~2 ops/sec across all
 * /admin routes. Reads stay unlimited (dashboards poll aggressively).
 */
const mutationLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Too many admin mutations. Slow down.',
  keyGenerator: (req) => `ratelimit:admin:mutation:${(req as Request & { user?: { userId?: string } }).user?.userId || req.ip}`,
});

export function adminRateGuard(req: Request, _res: Response, next: NextFunction): void {
  const isMutation = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
  if (!isMutation) return next();
  mutationLimiter.middleware()(req, _res, next);
}
