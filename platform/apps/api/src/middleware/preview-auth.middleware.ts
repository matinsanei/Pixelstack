import { Request, Response, NextFunction } from 'express';
import { verifyPreviewSignature } from '../utils/preview-signature.js';
import { logger } from '../utils/logger.js';

export interface VerifiedPreview {
  tenantId: string;
  collection: string;
  slug: string;
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      preview?: VerifiedPreview;
    }
  }
}

function readParam(req: Request, name: string): string {
  const fromQuery = req.query[name];
  const q = Array.isArray(fromQuery) ? fromQuery[0] : fromQuery;
  if (typeof q === 'string' && q) return q;
  const headerName = `x-preview-${name}`;
  const h = req.headers[headerName];
  if (typeof h === 'string' && h) return h;
  return '';
}

/**
 * Signed-preview gate. Accepts tenant proof ONLY as an HMAC signature
 * (query params t/collection/slug/exp/sig or X-Preview-* headers, sent
 * server-to-server by the web storefront). No static secrets, nothing
 * per-shop to configure, nothing in browser bundles to steal.
 *
 * On preview routes with :collection/:slug path params, the SIGNED values
 * must match the path — swapping them 404s the signature instead of
 * leaking another document.
 */
export function previewAuthMiddleware(req: Request, res: Response, next: NextFunction): any {
  return previewAuthForRoute()(req, res, next);
}

/**
 * Route-bound variant: the collection is fixed by the route itself
 * (e.g. /blog/preview/:slug is always 'posts'), so callers only send
 * t/slug/exp/sig. The SIGNED collection must still match the route.
 */
export function previewAuthForRoute(fixedCollection?: string) {
  return (req: Request, res: Response, next: NextFunction): any => {
    try {
      const collection = fixedCollection || readParam(req, 'collection') || req.params.collection || '';
      const verified = verifyPreviewSignature({
        tenantId: readParam(req, 't'),
        collection,
        slug: readParam(req, 'slug') || req.params.slug || req.params.productSlug || '',
        exp: readParam(req, 'exp'),
        sig: readParam(req, 'sig'),
      });

      if (fixedCollection && verified.collection !== fixedCollection) {
        logger.warn(`Preview collection mismatch from ${req.ip}`);
        return res.status(401).json({ error: 'Unauthorized preview request' });
      }
      // Bind path params to the signature (anti-swap).
      if (req.params.collection && req.params.collection !== verified.collection) {
        logger.warn(`Preview collection mismatch from ${req.ip}`);
        return res.status(401).json({ error: 'Unauthorized preview request' });
      }
      const pathSlug = req.params.slug || req.params.productSlug;
      if (pathSlug && pathSlug !== verified.slug) {
        logger.warn(`Preview slug mismatch from ${req.ip}`);
        return res.status(401).json({ error: 'Unauthorized preview request' });
      }

      req.preview = verified;
      return next();
    } catch (error: any) {
      logger.warn(`Invalid preview request from ${req.ip}: ${error?.message || error}`);
      return res.status(401).json({ error: 'Unauthorized preview request' });
    }
  };
}
