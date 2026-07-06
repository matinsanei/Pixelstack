import type { Request, Response, NextFunction } from 'express';
import { sidecarManager } from './sidecar-manager.js';
import { logger } from '../../config/logger.js';

// مسیرهای رزرو شده برای خود پلاگین‌ها (که نباید به عنوان پلاگین شناسایی شوند)
const RESERVED_PATHS = new Set([
  'install',
  'uninstall',
  'register',
  'load',
  'refresh-registry',
  'watcher',
  'categories',
  'search-live',
  'live-registry',
  'search',
  'versions',
  'registry',
  'stats',
  'verify',
  'deprecate',
  'actions',
  'states',
  'bind',
  'generate',
  'orchestration',
  'instances',
  'instance',
  'health',
  'ab-test',
  'resolve',
]);

export async function sidecarProxyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // req.path بدون base '/api/plugins' است (مثلاً '/hello-backend/hello')
  const match = req.path.match(/^\/([^/]+)(?:\/(.+))?$/);
  if (!match) {
    return next();
  }

  const [, firstSegment, subpath] = match;

  // اگر مسیر رزرو شده است (مثل /install) یا اصلاً subpath ندارد (فقط /pluginId)، به router اصلی بفرست
  if (RESERVED_PATHS.has(firstSegment) || !subpath) {
    logger.debug({ path: req.path, firstSegment }, 'Reserved path or no subpath, skipping sidecar');
    return next();
  }

  // حالا firstSegment واقعاً pluginId است
  const pluginId = firstSegment;

  const handler = sidecarManager.getHandler(pluginId);
  if (!handler) {
    logger.debug({ pluginId, path: req.path }, 'No sidecar handler, passing to pluginRouter');
    return next();
  }

  logger.info({ pluginId, method: req.method, path: req.path, subpath }, 'Proxying to sidecar');

  try {
    const protocol = req.protocol;
    const host = req.get('host');
    const newPath = '/' + subpath;
    const url = new URL(newPath, `${protocol}://${host}`);

    const fetchRequest = new Request(url.toString(), {
      method: req.method,
      headers: req.headers as HeadersInit,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : JSON.stringify(req.body),
    });

    const response = await handler.fetch(fetchRequest);

    res.status(response.status);
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });

    const body = await response.text();
    res.send(body);
  } catch (error: any) {
    logger.error({ error, pluginId, path: req.path }, '❌ Sidecar proxy error');
    res.status(500).json({ error: 'Sidecar handler error', details: error.message });
  }
}