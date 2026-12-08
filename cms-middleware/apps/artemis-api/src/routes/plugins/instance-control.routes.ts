import { Router, type Request, type Response } from 'express';
import { logger } from '../../config/logger.js';
import { pluginRegistry } from '../../services/plugin-registry.service.js';
import { ownerOf, isAdmin } from '../../middleware/identity.js';

export const instanceControlRouter: Router = Router();

/**
 * PATCH /api/plugins/instances/:instanceId/toggle
 * Enable or disable a plugin instance
 */
instanceControlRouter.patch('/instances/:instanceId/toggle', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'Missing or invalid "enabled" field (boolean required)' });
    }

    const instance = pluginRegistry.getPluginInstance(instanceId);
    if (!instance) {
      return res.status(404).json({ error: 'Plugin instance not found' });
    }
    if (!isAdmin(req) && (instance.owner ?? 'admin') !== ownerOf(req)) {
      return res.status(404).json({ error: 'Plugin instance not found' });
    }

    // Update enabled flag directly
    instance.enabled = enabled;
    instance.updatedAt = new Date().toISOString();

    logger.info({ instanceId, enabled }, 'Plugin instance toggled');

    return res.json({
      success: true,
      instance,
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to toggle plugin instance');
    return res.status(500).json({ error: error.message });
  }
});