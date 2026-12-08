import { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { logger } from '../config/logger.js';

export const artemisCssRouter: Router = Router();

artemisCssRouter.get('/:pluginId', async (req, res) => {
  const { pluginId } = req.params;
  const cssPath = path.join(process.cwd(), '.artemis', 'components', `${pluginId}.css`);

  try {
    const css = await fs.readFile(cssPath, 'utf-8');

    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(css);
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
      return res.status(200).send('');
    }

    logger.error({ error, pluginId }, 'Failed to read plugin CSS from vault');
    return res.status(500).json({ error: 'Internal server error' });
  }
});
