import { Router, type Request, type Response } from 'express';
import { logger } from '../../config/logger.js';
import { pluginRegistry, selectVariant } from '../../services/plugin-registry.service.js';

export const abTestingRouter: Router = Router();

/**
 * GET /api/plugins/:pluginId/ab-test/status
 * Check if a plugin supports A/B testing and list variants
 */
abTestingRouter.get('/:pluginId/ab-test/status', async (req: Request, res: Response) => {
  try {
    const { pluginId } = req.params;
    const plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    // Check manifest for A/B support
    const manifestAny = plugin.manifest as any;
    const supportsAB = !!(manifestAny.supportsAB) || 
                       (manifestAny.backend?.enabled === true);

    // Collect instances of this plugin across all projects
    const allInstances = Array.from((pluginRegistry as any).instances?.values() || []);
    const instancesOfPlugin = allInstances.filter((i: any) => i.pluginId === pluginId);
    const variants = [...new Set(instancesOfPlugin.map((i: any) => i.variant).filter(Boolean))] as string[];

    return res.json({
      success: true,
      supportsAB,
      variants: variants.length ? variants : ['A', 'B'],
      defaultVariant: 'A',
      instances: instancesOfPlugin.map((i: any) => ({
        instanceId: i.id,
        variant: i.variant || 'default',
        enabled: i.enabled,
      })),
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get A/B status');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/instances
 * Create a new plugin instance with variant
 */
abTestingRouter.post('/instances', async (req: Request, res: Response) => {
  try {
    const { pluginId, projectId, variant, config, env } = req.body;
    if (!pluginId || !projectId) {
      return res.status(400).json({ error: 'Missing pluginId or projectId' });
    }

    const instance = await pluginRegistry.installPlugin(
      pluginId,
      projectId,
      config || {},
      env || {},
      variant
    );

    return res.status(201).json({
      success: true,
      instance,
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to create instance via AB route');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/ab-test/resolve
 * Resolve variant for a specific user
 */
abTestingRouter.get('/ab-test/resolve', async (req: Request, res: Response) => {
  try {
    const { userId, projectId } = req.query;
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'Missing userId query parameter' });
    }
    if (!projectId || typeof projectId !== 'string') {
      return res.status(400).json({ error: 'Missing projectId query parameter' });
    }

    const assignedVariant = selectVariant(userId, projectId);
    
    // Calculate hash using FNV-1a (same as selectVariant)
    let hash = 0x811c9dc5;
    const str = `${projectId}:${userId}`;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }

    return res.json({
      success: true,
      userId,
      projectId,
      hash,
      assignedVariant,
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to resolve A/B variant');
    return res.status(500).json({ error: error.message });
  }
});