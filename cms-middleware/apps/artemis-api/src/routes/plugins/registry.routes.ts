import { Router } from 'express';
import { logger } from '../../config/logger.js';
import { pluginRegistry } from '../../services/plugin-registry.service.js';
import { hotWatcherService } from '../../services/hot-watcher/index.js';
import { PluginType, PluginContext } from '../../types/plugin.types.js';

export const registryRouter: Router = Router();

// GET /api/plugins
registryRouter.get('/', async (req, res) => {
  try {
    const { type, context, tags, search } = req.query;
    const filters: any = {};
    if (type) filters.type = type as PluginType;
    if (context) filters.context = context as PluginContext;
    if (tags) filters.tags = (tags as string).split(',');
    if (search) filters.search = search as string;

    const plugins = await pluginRegistry.listPlugins(filters);
    return res.json({ success: true, plugins, total: plugins.length });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list plugins');
    return res.status(500).json({ error: 'Failed to list plugins' });
  }
});

// GET /api/plugins/:pluginId
registryRouter.get('/:pluginId', async (req, res) => {
  try {
    const { pluginId } = req.params;
    let plugin = await pluginRegistry.getPlugin(pluginId);
    
    if (!plugin) {
      const plugins = await hotWatcherService.getAllPluginsFromCache();
      const hotPlugin = plugins.find(p => p.id === pluginId);
      if (hotPlugin) {
        const now = new Date().toISOString();
        plugin = {
          id: hotPlugin.id,
          manifest: hotPlugin.manifest,
          sourceType: 'local' as const,
          sourceUrl: hotPlugin.path,
          published: false,
          registeredAt: now,
          syncedAt: now,
          versions: [hotPlugin.manifest.version],
          latestVersion: hotPlugin.manifest.version,
          deprecated: false
        };
      }
    }
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    return res.json({ success: true, plugin });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin');
    return res.status(500).json({ error: 'Failed to get plugin' });
  }
});

// POST /api/plugins/register
registryRouter.post('/register', async (req, res) => {
  try {
    const { manifest, sourceType, sourceUrl } = req.body;
    if (!manifest || !sourceType || !sourceUrl) {
      return res.status(400).json({ error: 'Missing required fields: manifest, sourceType, sourceUrl' });
    }
    const entry = await pluginRegistry.registerPlugin(manifest, sourceType, sourceUrl);
    return res.json({ success: true, plugin: entry });
  } catch (error: any) {
    logger.error({ error }, 'Failed to register plugin');
    return res.status(500).json({ error: error.message });
  }
});

// DELETE /api/plugins/:pluginId
registryRouter.delete('/:pluginId', async (req, res) => {
  try {
    const { pluginId } = req.params;
    await pluginRegistry.unregisterPlugin(pluginId);
    return res.json({ success: true, message: 'Plugin unregistered successfully' });
  } catch (error: any) {
    logger.error({ error }, 'Failed to unregister plugin');
    return res.status(500).json({ error: error.message });
  }
});

// GET /api/plugins/search/:query
registryRouter.get('/search/:query', async (req, res) => {
  try {
    const { query } = req.params;
    const plugins = await pluginRegistry.searchPlugins(query);
    return res.json({ success: true, plugins, total: plugins.length });
  } catch (error: any) {
    logger.error({ error }, 'Failed to search plugins');
    return res.status(500).json({ error: 'Failed to search plugins' });
  }
});

// GET /api/plugins/:pluginId/versions
registryRouter.get('/:pluginId/versions', async (req, res) => {
  try {
    const { pluginId } = req.params;
    const versions = await pluginRegistry.getPluginVersions(pluginId);
    return res.json({ success: true, versions });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin versions');
    return res.status(500).json({ error: 'Failed to get plugin versions' });
  }
});

// GET /api/plugins/registry/stats
registryRouter.get('/registry/stats', async (_req, res) => {
  try {
    const stats = pluginRegistry.getRegistryStats();
    return res.json({ success: true, stats });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get registry stats');
    return res.status(500).json({ error: 'Failed to get registry stats' });
  }
});

// POST /api/plugins/:pluginId/verify
registryRouter.post('/:pluginId/verify', async (req, res) => {
  try {
    const { pluginId } = req.params;
    await pluginRegistry.verifyPlugin(pluginId);
    return res.json({ success: true, message: 'Plugin verified successfully' });
  } catch (error: any) {
    logger.error({ error }, 'Failed to verify plugin');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/:pluginId/deprecate
registryRouter.post('/:pluginId/deprecate', async (req, res) => {
  try {
    const { pluginId } = req.params;
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'Missing deprecation message' });
    await pluginRegistry.deprecatePlugin(pluginId, message);
    return res.json({ success: true, message: 'Plugin deprecated successfully' });
  } catch (error: any) {
    logger.error({ error }, 'Failed to deprecate plugin');
    return res.status(500).json({ error: error.message });
  }
});