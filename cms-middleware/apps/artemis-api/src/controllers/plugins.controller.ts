import { Router, Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';
// import AdmZip from 'adm-zip'; // TODO: Install package
// import { getRedisClient } from '../db/redis'; // TODO: Implement Redis client
// import { validatePluginSchema } from '../utils/plugin-validator'; // TODO: Implement validator

const router: Router = Router();

const PLUGIN_REGISTRY_PATH = path.join(__dirname, '../config/plugin-registry.json');
const PLUGINS_DIR = path.join(__dirname, '../plugins');
const REDIS_PREFIX = 'artemis:plugin:';
const CACHE_TTL = 3600; // 1 hour

/**
 * GET /api/plugins
 * List all registered plugins with optional filtering
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, type, search } = req.query;
    
    // Try to get from Redis cache first
    // const redis = await getRedisClient();
    const cacheKey = `${REDIS_PREFIX}list:${status || 'all'}:${type || 'all'}:${search || ''}`;
    // const cached = await redis?.get(cacheKey);
    const cached: string | null = null; // TODO: Implement Redis caching
    
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    // Load from filesystem
    const registryData = await fs.readFile(PLUGIN_REGISTRY_PATH, 'utf-8');
    const registry = JSON.parse(registryData);
    
    let plugins = registry.plugins || [];

    // Apply filters
    if (status && typeof status === 'string') {
      plugins = plugins.filter((p: any) => p.status === status);
    }
    if (type && typeof type === 'string') {
      plugins = plugins.filter((p: any) => p.type === type);
    }
    if (search && typeof search === 'string') {
      const searchLower = search.toLowerCase();
      plugins = plugins.filter((p: any) => 
        p.name.toLowerCase().includes(searchLower) ||
        p.description.toLowerCase().includes(searchLower) ||
        p.id.toLowerCase().includes(searchLower)
      );
    }

    const response = {
      version: registry.version,
      lastUpdated: registry.lastUpdated,
      plugins,
      total: plugins.length
    };

    // Cache the result
    // if (redis) {
    //   await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(response));
    // }

    return res.json(response);
  } catch (error) {
    console.error('Error loading plugins:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return res.status(500).json({ error: 'Failed to load plugins', message });
  }
});

/**
 * GET /api/plugins/:id
 * Get a specific plugin by ID with all metadata
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Check Redis cache
    // const redis = await getRedisClient();
    const cacheKey = `${REDIS_PREFIX}${id}`;
    // const cached = await redis?.get(cacheKey);
    const cached: string | null = null; // TODO: Implement Redis
    
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    const registryData = await fs.readFile(PLUGIN_REGISTRY_PATH, 'utf-8');
    const registry = JSON.parse(registryData);
    const plugin = registry.plugins.find((p: any) => p.id === id);

    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Cache individual plugin
    // if (redis) {
    //   await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(plugin));
    // }

    return res.json(plugin);
  } catch (error) {
    console.error('Error loading plugin:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return res.status(500).json({ error: 'Failed to load plugin', message });
  }
});

/**
 * POST /api/plugins/:id/config
 * Update plugin configuration
 */
router.post('/:id/config', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { config, secrets } = req.body;

    const registryData = await fs.readFile(PLUGIN_REGISTRY_PATH, 'utf-8');
    const registry = JSON.parse(registryData);
    const pluginIndex = registry.plugins.findIndex((p: any) => p.id === id);

    if (pluginIndex === -1) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Update configuration
    if (config) {
      registry.plugins[pluginIndex].config = {
        ...registry.plugins[pluginIndex].config,
        ...config
      };
    }

    // Update secrets (should be encrypted in production)
    if (secrets) {
      registry.plugins[pluginIndex].secrets = secrets.map((s: any) => ({
        key: s.key,
        encrypted: `encrypted_${s.value}`, // TODO: Use proper encryption
        expiresAt: s.expiresAt || null
      }));
    }

    registry.lastUpdated = new Date().toISOString();

    // Save to filesystem
    await fs.writeFile(PLUGIN_REGISTRY_PATH, JSON.stringify(registry, null, 2));

    // Invalidate cache
    // const redis = await getRedisClient();
    // if (redis) {
    //   await redis.del(`${REDIS_PREFIX}${id}`);
    //   await redis.del(`${REDIS_PREFIX}list:*`);
    // }

    return res.json({ success: true, plugin: registry.plugins[pluginIndex] });
  } catch (error) {
    console.error('Error updating plugin config:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return res.status(500).json({ error: 'Failed to update plugin', message });
  }
});

/**
 * POST /api/plugins/:id/toggle
 * Enable or disable a plugin
 */
router.post('/:id/toggle', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const registryData = await fs.readFile(PLUGIN_REGISTRY_PATH, 'utf-8');
    const registry = JSON.parse(registryData);
    const plugin = registry.plugins.find((p: any) => p.id === id);

    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Toggle status
    plugin.status = plugin.status === 'active' ? 'inactive' : 'active';
    registry.lastUpdated = new Date().toISOString();

    await fs.writeFile(PLUGIN_REGISTRY_PATH, JSON.stringify(registry, null, 2));

    // Invalidate cache
    // const redis = await getRedisClient();
    // if (redis) {
    //   await redis.del(`${REDIS_PREFIX}${id}`);
    //   await redis.del(`${REDIS_PREFIX}list:*`);
    // }

    return res.json({ success: true, status: plugin.status });
  } catch (error) {
    console.error('Error toggling plugin:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return res.status(500).json({ error: 'Failed to toggle plugin', message });
  }
});

/**
 * POST /api/plugins/import
 * Import a .artemis-plugin file (ZIP) - TODO: Implement with file upload middleware
 */
router.post('/import', async (req: Request, res: Response) => {
  return res.status(501).json({ 
    error: 'Not implemented', 
    message: 'Plugin import requires adm-zip package and file upload middleware' 
  });
});

/**
 * GET /api/plugins/:id/export
 * Export a plugin as .artemis-plugin (ZIP) - TODO: Implement with adm-zip
 */
router.get('/:id/export', async (req: Request, res: Response) => {
  return res.status(501).json({ 
    error: 'Not implemented', 
    message: 'Plugin export requires adm-zip package' 
  });
});

/**
 * DELETE /api/plugins/:id
 * Uninstall a plugin
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const registryData = await fs.readFile(PLUGIN_REGISTRY_PATH, 'utf-8');
    const registry = JSON.parse(registryData);
    const pluginIndex = registry.plugins.findIndex((p: any) => p.id === id);

    if (pluginIndex === -1) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Remove from registry
    registry.plugins.splice(pluginIndex, 1);
    registry.lastUpdated = new Date().toISOString();
    
    await fs.writeFile(PLUGIN_REGISTRY_PATH, JSON.stringify(registry, null, 2));

    // Remove plugin files
    const pluginDir = path.join(PLUGINS_DIR, id);
    try {
      await fs.rm(pluginDir, { recursive: true, force: true });
    } catch (err) {
      console.warn('Could not delete plugin directory:', err);
    }

    return res.json({ success: true, message: 'Plugin uninstalled' });
  } catch (error) {
    console.error('Error uninstalling plugin:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return res.status(500).json({ error: 'Failed to uninstall plugin', message });
  }
});

export default router;
