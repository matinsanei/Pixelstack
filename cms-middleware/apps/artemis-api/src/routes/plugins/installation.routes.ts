// src/routes/plugins/installation.routes.ts
import { Router } from 'express';
import { logger } from '../../config/logger.js';
import { pluginRegistry, selectVariant } from '../../services/plugin-registry.service.js';
import { hotWatcherService } from '../../services/hot-watcher/index.js';
import { ownerOf, isAdmin } from '../../middleware/identity.js';

export const installationRouter: Router = Router();

/**
 * Ownership gate for a single instance. Admins pass; owners access only
 * their own installs (legacy rows belong to 'admin').
 */
function assertInstanceAccess(req: any, instance: any) {
  const owner = ownerOf(req);
  if (isAdmin(req)) return;
  if ((instance.owner ?? 'admin') !== owner) {
    const err: any = new Error('Plugin instance not found');
    err.status = 404;
    throw err;
  }
}

/**
 * Helper to ensure instances is always an array
 */
function normalizeInstances(instances: any): any[] {
  if (Array.isArray(instances)) return instances;
  if (typeof instances === 'string') {
    try {
      const parsed = JSON.parse(instances);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Invalidate cache for plugin instances of a project (all variants)
 */
async function invalidateInstancesCache(projectId: string): Promise<void> {
  try {
    const { getCacheService } = await import('../../services/cache.service.js');
    const cacheService = await getCacheService();
    const pattern = `plugin_instances:${projectId}:*`;
    await cacheService.invalidate(pattern);
    logger.debug({ projectId, pattern }, 'Instances cache invalidated');
  } catch (err) {
    logger.error({ err, projectId }, 'Failed to invalidate instances cache');
  }
}

// ==================== POST /install ====================
installationRouter.post('/install', async (req, res) => {
  try {
    const { pluginId, projectId, config, env, variant } = req.body;
    
    logger.info({ pluginId, projectId, variant }, 'Install request received');
    
    if (!pluginId || !projectId) {
      return res.status(400).json({ error: 'Missing required fields: pluginId, projectId' });
    }

    let plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) {
      logger.info({ pluginId }, 'Plugin not in registry, checking hot-watcher');
      const plugins = await hotWatcherService.getAllPluginsFromCache();
      const hotPlugin = plugins.find(p => p.id === pluginId);
      if (!hotPlugin) {
        return res.status(404).json({ error: `Plugin ${pluginId} not found in registry or hot-watcher` });
      }
      plugin = await pluginRegistry.registerPlugin(hotPlugin.manifest as any, 'local', hotPlugin.path);
    }

    const instance = await pluginRegistry.installPlugin(pluginId, projectId, config || {}, env || {}, variant, ownerOf(req));
    // Invalidate cache for this project
    await invalidateInstancesCache(projectId);
    return res.json({ success: true, instance });
  } catch (error: any) {
    logger.error({ 
      message: error?.message || String(error),
      stack: error?.stack,
      pluginId: req.body.pluginId,
      projectId: req.body.projectId
    }, 'Failed to install plugin');
    return res.status(500).json({ error: error?.message || 'Internal server error' });
  }
});

// ==================== DELETE /install/:instanceId ====================
installationRouter.delete('/install/:instanceId', async (req, res) => {
  try {
    const { instanceId } = req.params;
    const instance = pluginRegistry.getPluginInstance(instanceId);
    if (!instance) {
      return res.status(404).json({ error: 'Plugin instance not found' });
    }
    assertInstanceAccess(req, instance);
    await pluginRegistry.uninstallPlugin(instanceId);
    // Invalidate cache for the project
    await invalidateInstancesCache(instance.projectId);
    return res.json({ success: true, message: 'Plugin uninstalled successfully' });
  } catch (error: any) {
    logger.error({ 
      message: error?.message || String(error),
      stack: error?.stack,
      instanceId: req.params.instanceId
    }, 'Failed to uninstall plugin');
    return res.status(500).json({ error: error?.message || 'Internal server error' });
  }
});

// ==================== PATCH /instances/:instanceId/toggle ====================
installationRouter.patch('/instances/:instanceId/toggle', async (req, res) => {
  try {
    const { instanceId } = req.params;
    const { enabled } = req.body;
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'Missing or invalid "enabled" field' });
    }
    const instance = pluginRegistry.getPluginInstance(instanceId);
    if (!instance) return res.status(404).json({ error: 'Instance not found' });
    assertInstanceAccess(req, instance);
    // Persisted toggle (DB + disk) — previously mutated memory only and was lost on restart
    const updated = await pluginRegistry.togglePluginInstance(instanceId, enabled);
    await invalidateInstancesCache(updated.projectId);
    return res.json({ success: true, instance: updated });
  } catch (error: any) {
    logger.error({ error, instanceId: req.params.instanceId }, 'Failed to toggle instance');
    return res.status(500).json({ error: error.message });
  }
});

// ==================== GET /instances/:projectId ====================
installationRouter.get('/instances/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { visitorId } = req.query;
    // Owner-scoped list AND cache key (a shared key would leak installs across users).
    const owner = isAdmin(req) ? undefined : ownerOf(req);
    let variant: string | undefined;
    if (visitorId && typeof visitorId === 'string') variant = selectVariant(visitorId, projectId);

    const cacheKey = `plugin_instances:${projectId}:${owner ?? 'admin'}:${variant || 'default'}`;
    const { getCacheService } = await import('../../services/cache.service.js');
    const cacheService = await getCacheService();

    const cachedData = await cacheService.get(cacheKey);
    if (cachedData) {
      const instances = normalizeInstances(cachedData);
      return res.json({ 
        success: true, 
        instances, 
        total: instances.length, 
        variant, 
        cached: true 
      });
    }
    

    const instances = pluginRegistry.listPluginInstances(projectId, variant, undefined, true, owner);
    await cacheService.set(cacheKey, instances, 300);
    return res.json({ success: true, instances, total: instances.length, variant, cached: false });
  } catch (error: any) {
    logger.error({ 
      message: error?.message || String(error),
      stack: error?.stack,
      projectId: req.params.projectId
    }, 'Failed to list plugin instances');
    return res.status(500).json({ error: 'Failed to list plugin instances' });
  }
});

// ==================== GET /instance/:instanceId ====================
installationRouter.get('/instance/:instanceId', async (req, res) => {
  try {
    const { instanceId } = req.params;
    const existing = pluginRegistry.getPluginInstance(instanceId);
    if (!existing) return res.status(404).json({ error: 'Plugin instance not found' });
    assertInstanceAccess(req, existing);
    return res.json({ success: true, instance: existing });
  } catch (error: any) {
    logger.error({ 
      message: error?.message || String(error),
      stack: error?.stack,
      instanceId: req.params.instanceId
    }, 'Failed to get plugin instance');
    return res.status(500).json({ error: 'Failed to get plugin instance' });
  }
});

// ==================== PUT /instance/:instanceId/config ====================
installationRouter.put('/instance/:instanceId/config', async (req, res) => {
  try {
    const { instanceId } = req.params;
    const { config } = req.body;
    if (!config) return res.status(400).json({ error: 'Missing config' });
    const existing = pluginRegistry.getPluginInstance(instanceId);
    if (!existing) return res.status(404).json({ error: 'Plugin instance not found' });
    assertInstanceAccess(req, existing);
    const instance = await pluginRegistry.updatePluginConfig(instanceId, config);
    // Invalidate cache for the project
    await invalidateInstancesCache(instance.projectId);
    return res.json({ success: true, instance });
  } catch (error: any) {
    logger.error({ 
      message: error?.message || String(error),
      stack: error?.stack,
      instanceId: req.params.instanceId
    }, 'Failed to update plugin config');
    return res.status(500).json({ error: error?.message || 'Internal server error' });
  }
});