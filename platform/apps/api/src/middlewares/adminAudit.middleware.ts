import { NextFunction, Request, Response } from 'express';
import { recordAdminAudit } from '../services/admin-audit.service.js';

/**
 * Audit trail for the whole guarded /api/admin router.
 * Records every mutation (non-GET, any status) and any denied/failed
 * request (4xx/5xx on GET too) at response finish — after the handler ran,
 * fire-and-forget, never delaying or failing the request.
 */
export function adminAuditMiddleware(req: Request, res: Response, next: NextFunction): void {
  res.on('finish', () => {
    try {
      const isMutation = req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS';
      const isDenied = res.statusCode >= 400;
      if (!isMutation && !isDenied) return;

      const user = (req as Request & { user?: { userId?: string } }).user;
      recordAdminAudit({
        actorId: user?.userId ?? null,
        method: req.method,
        route: (req.route?.path as string) || '(unmatched)',
        path: req.originalUrl,
        status: res.statusCode,
        ip: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip,
        userAgent: req.headers['user-agent'],
      });
    } catch {
      /* auditing must never break the request path */
    }
  });
  next();
}
