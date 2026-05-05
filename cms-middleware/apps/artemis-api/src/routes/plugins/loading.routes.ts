import { Router } from 'express';
import { logger } from '../../config/logger.js';
import { pluginLoader } from '../../services/plugin-loader.service.js';
import { hotWatcherService } from '../../services/hot-watcher/index.js';

export const loadingRouter: Router = Router();

// POST /api/plugins/load/npm
loadingRouter.post('/load/npm', async (req, res) => {
  try {
    const { packageName, version } = req.body;
    if (!packageName) return res.status(400).json({ error: 'Missing packageName' });
    const manifest = await pluginLoader.loadFromNPM(packageName, version);
    return res.json({ success: true, plugin: manifest });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from NPM');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/load/github
loadingRouter.post('/load/github', async (req, res) => {
  try {
    const { repo, ref } = req.body;
    if (!repo) return res.status(400).json({ error: 'Missing repo' });
    const manifest = await pluginLoader.loadFromGitHub(repo, ref);
    return res.json({ success: true, plugin: manifest });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from GitHub');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/load/strapi
loadingRouter.post('/load/strapi', async (req, res) => {
  try {
    const { pluginId } = req.body;
    if (!pluginId) return res.status(400).json({ error: 'Missing pluginId' });
    const manifest = await pluginLoader.loadFromStrapi(pluginId);
    return res.json({ success: true, plugin: manifest });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from Strapi');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/load/local
loadingRouter.post('/load/local', async (req, res) => {
  try {
    const { manifestPath } = req.body;
    if (!manifestPath) return res.status(400).json({ error: 'Missing manifestPath' });
    const manifest = await pluginLoader.loadFromLocal(manifestPath);
    return res.json({ success: true, plugin: manifest });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from local filesystem');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/refresh-registry
loadingRouter.post('/refresh-registry', async (req, res) => {
  try {
    await hotWatcherService.refreshRegistry();
    const plugins = await hotWatcherService.getAllPluginsFromCache();
    return res.json({ success: true, message: 'Plugin registry refreshed', count: plugins.length });
  } catch (error: any) {
    logger.error({ error }, 'Failed to refresh registry');
    return res.status(500).json({ error: error.message });
  }
});

// GET /api/plugins/watcher/status
loadingRouter.get('/watcher/status', async (req, res) => {
  try {
    const status = hotWatcherService.getStatus();
    return res.json({ success: true, ...status, timestamp: new Date().toISOString() });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get hot-watcher status');
    return res.status(500).json({ error: error.message });
  }
});