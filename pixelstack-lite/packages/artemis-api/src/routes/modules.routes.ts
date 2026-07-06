// src/routes/modules.routes.ts
import { Router, Request, Response } from 'express';
import * as path from 'path';
import * as fs from 'fs';
import { logger } from '../config/logger';

const router: Router = Router();
const VAULT_MODULES_DIR = path.resolve(process.cwd(), '.artemis/modules');

/**
 * Serves pre-built ESM modules with immutable caching.
 * Pattern: /api/modules/:pkgWithVersion/index.mjs
 * Pattern: /api/modules/core/react-bridge.mjs
 */
router.get('/*', (req: Request, res: Response): any => {
  const filePath = req.params[0] || (req.params as any)['*'];
  
  if (!filePath) {
    return res.status(400).send('Missing module path');
  }

  const fullPath = path.join(VAULT_MODULES_DIR, filePath);

  if (!fs.existsSync(fullPath)) {
    logger.warn({ path: filePath }, '[Module Route] Module not found');
    return res.status(404).send('Module not found');
  }

  // Set immutable caching for versioned assets
  // If it's a versioned package (contains @) or the core bridge, cache it heavily
  if (filePath.includes('@') || filePath.startsWith('core/')) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=3600');
  }

  // Set Content-Type based on extension
  const ext = path.extname(fullPath).toLowerCase();
  let contentType = 'application/javascript; charset=utf-8';
  
  if (ext === '.css') contentType = 'text/css; charset=utf-8';
  else if (ext === '.json') contentType = 'application/json; charset=utf-8';
  else if (ext === '.png') contentType = 'image/png';
  else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
  else if (ext === '.svg') contentType = 'image/svg+xml';
  else if (ext === '.woff') contentType = 'font/woff';
  else if (ext === '.woff2') contentType = 'font/woff2';

  res.setHeader('Content-Type', contentType);
  
  const stream = fs.createReadStream(fullPath);
  return stream.pipe(res);
});

export default router;
