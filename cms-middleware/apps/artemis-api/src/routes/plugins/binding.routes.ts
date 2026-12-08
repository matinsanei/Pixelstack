import { Router } from 'express';
import { logger } from '../../config/logger.js';
import { pluginRegistry } from '../../services/plugin-registry.service.js';
import { ActionBindingSchema, StateBindingSchema } from '../../types/plugin.types.js';

export const bindingRouter: Router = Router();

// GET /api/plugins/:pluginId/actions
bindingRouter.get('/:pluginId/actions', async (req, res) => {
  try {
    const { pluginId } = req.params;
    const plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    return res.json({ success: true, actions: plugin.manifest.actions });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin actions');
    return res.status(500).json({ error: 'Failed to get plugin actions' });
  }
});

// POST /api/plugins/bind/action
bindingRouter.post('/bind/action', async (req, res) => {
  try {
    const binding = req.body;
    const validation = ActionBindingSchema.safeParse(binding);
    if (!validation.success) {
      return res.status(400).json({ error: 'Invalid action binding', details: validation.error.issues });
    }
    logger.info({ binding }, 'Action binding created');
    return res.json({ success: true, binding });
  } catch (error: any) {
    logger.error({ error }, 'Failed to create action binding');
    return res.status(500).json({ error: 'Failed to create action binding' });
  }
});

// GET /api/plugins/:pluginId/states
bindingRouter.get('/:pluginId/states', async (req, res) => {
  try {
    const { pluginId } = req.params;
    const plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    return res.json({ success: true, stateHooks: plugin.manifest.stateHooks });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin state hooks');
    return res.status(500).json({ error: 'Failed to get plugin state hooks' });
  }
});

// POST /api/plugins/bind/state
bindingRouter.post('/bind/state', async (req, res) => {
  try {
    const binding = req.body;
    const validation = StateBindingSchema.safeParse(binding);
    if (!validation.success) {
      return res.status(400).json({ error: 'Invalid state binding', details: validation.error.issues });
    }
    logger.info({ binding }, 'State binding created');
    return res.json({ success: true, binding });
  } catch (error: any) {
    logger.error({ error }, 'Failed to create state binding');
    return res.status(500).json({ error: 'Failed to create state binding' });
  }
});