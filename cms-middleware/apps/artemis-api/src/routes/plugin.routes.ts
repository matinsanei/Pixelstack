/**
 * @fileoverview Plugin Management Routes
 * @module routes/plugin
 * 
 * Visual Action-Mapping Interface API
 * 
 * Endpoints for:
 * - Plugin registry management
 * - Plugin installation/uninstallation
 * - Action binding (UI → Plugin)
 * - State binding (Plugin → UI)
 * - Plugin discovery and search
 * 
 * @version 0.7.0
 */

import { Router } from 'express';
import { logger } from '../config/logger.js';
import { pluginRegistry } from '../services/plugin-registry.service.js';
import { pluginLoader } from '../services/plugin-loader.service.js';
import { logicInjector } from '../codegen/logic-injector.js';
import { 
  PluginManifestSchema, 
  ActionBindingSchema, 
  StateBindingSchema,
  PluginType,
  PluginContext 
} from '../types/plugin.types.js';

export const pluginRouter: Router = Router();

// ==================
// Plugin Registry Management
// ==================

/**
 * GET /api/plugins
 * List all plugins with optional filters
 */
pluginRouter.get('/', async (req, res) => {
  try {
    const { type, context, tags, search } = req.query;

    const filters: any = {};
    if (type) filters.type = type as PluginType;
    if (context) filters.context = context as PluginContext;
    if (tags) filters.tags = (tags as string).split(',');
    if (search) filters.search = search as string;

    const plugins = await pluginRegistry.listPlugins(filters);

    res.json({
      success: true,
      plugins,
      total: plugins.length
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list plugins');
    res.status(500).json({ error: 'Failed to list plugins' });
  }
});

/**
 * GET /api/plugins/:pluginId
 * Get plugin details
 */
pluginRouter.get('/:pluginId', async (req, res) => {
  try {
    const { pluginId } = req.params;

    const plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    return res.json({
      success: true,
      plugin
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin');
    return res.status(500).json({ error: 'Failed to get plugin' });
  }
});

/**
 * POST /api/plugins/register
 * Register a new plugin
 */
pluginRouter.post('/register', async (req, res) => {
  try {
    const { manifest, sourceType, sourceUrl } = req.body;

    if (!manifest || !sourceType || !sourceUrl) {
      return res.status(400).json({
        error: 'Missing required fields: manifest, sourceType, sourceUrl'
      });
    }

    // Validate manifest
    const validation = PluginManifestSchema.safeParse(manifest);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid plugin manifest',
        details: validation.error.issues
      });
    }

    const entry = await pluginRegistry.registerPlugin(
      manifest,
      sourceType,
      sourceUrl
    );

    return res.json({
      success: true,
      plugin: entry
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to register plugin');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/plugins/:pluginId
 * Unregister a plugin
 */
pluginRouter.delete('/:pluginId', async (req, res) => {
  try {
    const { pluginId } = req.params;

    await pluginRegistry.unregisterPlugin(pluginId);

    res.json({
      success: true,
      message: 'Plugin unregistered successfully'
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to unregister plugin');
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/search/:query
 * Search plugins
 */
pluginRouter.get('/search/:query', async (req, res) => {
  try {
    const { query } = req.params;

    const plugins = await pluginRegistry.searchPlugins(query);

    res.json({
      success: true,
      plugins,
      total: plugins.length
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to search plugins');
    res.status(500).json({ error: 'Failed to search plugins' });
  }
});

/**
 * GET /api/plugins/:pluginId/versions
 * Get plugin versions
 */
pluginRouter.get('/:pluginId/versions', async (req, res) => {
  try {
    const { pluginId } = req.params;

    const versions = await pluginRegistry.getPluginVersions(pluginId);

    res.json({
      success: true,
      versions
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin versions');
    res.status(500).json({ error: 'Failed to get plugin versions' });
  }
});

// ==================
// Plugin Loading
// ==================

/**
 * POST /api/plugins/load/npm
 * Load plugin from NPM
 */
pluginRouter.post('/load/npm', async (req, res) => {
  try {
    const { packageName, version } = req.body;

    if (!packageName) {
      return res.status(400).json({ error: 'Missing packageName' });
    }

    const manifest = await pluginLoader.loadFromNPM(packageName, version);

    return res.json({
      success: true,
      plugin: manifest
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from NPM');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/load/github
 * Load plugin from GitHub
 */
pluginRouter.post('/load/github', async (req, res) => {
  try {
    const { repo, ref } = req.body;

    if (!repo) {
      return res.status(400).json({ error: 'Missing repo' });
    }

    const manifest = await pluginLoader.loadFromGitHub(repo, ref);

    return res.json({
      success: true,
      plugin: manifest
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from GitHub');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/load/strapi
 * Load plugin from Strapi
 */
pluginRouter.post('/load/strapi', async (req, res) => {
  try {
    const { pluginId } = req.body;

    if (!pluginId) {
      return res.status(400).json({ error: 'Missing pluginId' });
    }

    const manifest = await pluginLoader.loadFromStrapi(pluginId);

    return res.json({
      success: true,
      plugin: manifest
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from Strapi');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/load/local
 * Load plugin from local filesystem
 */
pluginRouter.post('/load/local', async (req, res) => {
  try {
    const { manifestPath } = req.body;

    if (!manifestPath) {
      return res.status(400).json({ error: 'Missing manifestPath' });
    }

    const manifest = await pluginLoader.loadFromLocal(manifestPath);

    return res.json({
      success: true,
      plugin: manifest
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to load plugin from local filesystem');
    return res.status(500).json({ error: error.message });
  }
});

// ==================
// Plugin Installation
// ==================

/**
 * POST /api/plugins/install
 * Install plugin instance
 */
pluginRouter.post('/install', async (req, res) => {
  try {
    const { pluginId, projectId, config, env } = req.body;

    if (!pluginId || !projectId) {
      return res.status(400).json({
        error: 'Missing required fields: pluginId, projectId'
      });
    }

    const instance = await pluginRegistry.installPlugin(
      pluginId,
      projectId,
      config || {},
      env || {}
    );

    return res.json({
      success: true,
      instance
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to install plugin');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/plugins/install/:instanceId
 * Uninstall plugin instance
 */
pluginRouter.delete('/install/:instanceId', async (req, res) => {
  try {
    const { instanceId } = req.params;

    await pluginRegistry.uninstallPlugin(instanceId);

    res.json({
      success: true,
      message: 'Plugin uninstalled successfully'
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to uninstall plugin');
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/instances/:projectId
 * List plugin instances for project
 */
pluginRouter.get('/instances/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;

    const instances = pluginRegistry.listPluginInstances(projectId);

    res.json({
      success: true,
      instances,
      total: instances.length
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list plugin instances');
    res.status(500).json({ error: 'Failed to list plugin instances' });
  }
});

/**
 * GET /api/plugins/instance/:instanceId
 * Get plugin instance details
 */
pluginRouter.get('/instance/:instanceId', async (req, res) => {
  try {
    const { instanceId } = req.params;

    const instance = pluginRegistry.getPluginInstance(instanceId);
    if (!instance) {
      return res.status(404).json({ error: 'Plugin instance not found' });
    }

    return res.json({
      success: true,
      instance
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin instance');
    return res.status(500).json({ error: 'Failed to get plugin instance' });
  }
});

/**
 * PUT /api/plugins/instance/:instanceId/config
 * Update plugin instance config
 */
pluginRouter.put('/instance/:instanceId/config', async (req, res) => {
  try {
    const { instanceId } = req.params;
    const { config } = req.body;

    if (!config) {
      return res.status(400).json({ error: 'Missing config' });
    }

    const instance = await pluginRegistry.updatePluginConfig(instanceId, config);

    return res.json({
      success: true,
      instance
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to update plugin config');
    return res.status(500).json({ error: error.message });
  }
});

// ==================
// Action Binding
// ==================

/**
 * GET /api/plugins/:pluginId/actions
 * List available actions for a plugin
 */
pluginRouter.get('/:pluginId/actions', async (req, res) => {
  try {
    const { pluginId } = req.params;

    const plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    return res.json({
      success: true,
      actions: plugin.manifest.actions
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin actions');
    return res.status(500).json({ error: 'Failed to get plugin actions' });
  }
});

/**
 * POST /api/plugins/bind/action
 * Create action binding (UI element → Plugin action)
 */
pluginRouter.post('/bind/action', async (req, res) => {
  try {
    const binding = req.body;

    // Validate binding
    const validation = ActionBindingSchema.safeParse(binding);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid action binding',
        details: validation.error.issues
      });
    }

    // Store binding (in practice, this would go to database)
    logger.info({ binding }, 'Action binding created');

    return res.json({
      success: true,
      binding
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to create action binding');
    return res.status(500).json({ error: 'Failed to create action binding' });
  }
});

// ==================
// State Binding
// ==================

/**
 * GET /api/plugins/:pluginId/states
 * List available state hooks for a plugin
 */
pluginRouter.get('/:pluginId/states', async (req, res) => {
  try {
    const { pluginId } = req.params;

    const plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) {
      return res.status(404).json({ error: 'Plugin not found' });
    }

    return res.json({
      success: true,
      stateHooks: plugin.manifest.stateHooks
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get plugin state hooks');
    return res.status(500).json({ error: 'Failed to get plugin state hooks' });
  }
});

/**
 * POST /api/plugins/bind/state
 * Create state binding (Plugin state → UI property)
 */
pluginRouter.post('/bind/state', async (req, res) => {
  try {
    const binding = req.body;

    // Validate binding
    const validation = StateBindingSchema.safeParse(binding);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid state binding',
        details: validation.error.issues
      });
    }

    // Store binding (in practice, this would go to database)
    logger.info({ binding }, 'State binding created');

    return res.json({
      success: true,
      binding
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to create state binding');
    return res.status(500).json({ error: 'Failed to create state binding' });
  }
});

// ==================
// Code Generation
// ==================

/**
 * POST /api/plugins/generate
 * Generate component with plugin logic
 */
pluginRouter.post('/generate', async (req, res) => {
  try {
    const { canvasState, projectId } = req.body;

    if (!canvasState || !projectId) {
      return res.status(400).json({
        error: 'Missing required fields: canvasState, projectId'
      });
    }

    const code = await logicInjector.generateComponentWithLogic(
      canvasState,
      projectId
    );

    return res.json({
      success: true,
      code
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to generate component');
    return res.status(500).json({ error: error.message });
  }
});

// ==================
// Plugin Stats
// ==================

/**
 * GET /api/plugins/stats
 * Get registry statistics
 */
pluginRouter.get('/registry/stats', async (_req, res) => {
  try {
    const stats = pluginRegistry.getRegistryStats();

    res.json({
      success: true,
      stats
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get registry stats');
    res.status(500).json({ error: 'Failed to get registry stats' });
  }
});

// ==================
// Plugin Verification
// ==================

/**
 * POST /api/plugins/:pluginId/verify
 * Verify a plugin (mark as trusted)
 */
pluginRouter.post('/:pluginId/verify', async (req, res) => {
  try {
    const { pluginId } = req.params;

    await pluginRegistry.verifyPlugin(pluginId);

    res.json({
      success: true,
      message: 'Plugin verified successfully'
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to verify plugin');
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/:pluginId/deprecate
 * Deprecate a plugin
 */
pluginRouter.post('/:pluginId/deprecate', async (req, res) => {
  try {
    const { pluginId } = req.params;
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Missing deprecation message' });
    }

    await pluginRegistry.deprecatePlugin(pluginId, message);

    return res.json({
      success: true,
      message: 'Plugin deprecated successfully'
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to deprecate plugin');
    return res.status(500).json({ error: error.message });
  }
});
// ==================
// Orchestration
// ==================

/**
 * POST /api/plugins/orchestration/analyze
 * Analyze component for orchestration (Suspense, SSR, state classification)
 */
pluginRouter.post('/orchestration/analyze', async (req, res) => {
  try {
    const { projectId, componentId, canvasState } = req.body;

    if (!projectId || !componentId || !canvasState) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Import orchestration engine
    const { orchestrationEngine } = await import('../services/orchestration-engine.service.js');

    // Collect bindings
    const actionBindings: any[] = [];
    const stateBindings: any[] = [];
    const pluginInstances: any[] = [];

    if (canvasState.elements) {
      for (const element of canvasState.elements) {
        if (element.event_logic) {
          actionBindings.push(...element.event_logic);
        }
        if (element.state_bindings) {
          stateBindings.push(...element.state_bindings);
        }
      }
    }

    // Get plugin instances
    const instances = await pluginRegistry.listPluginInstances(projectId);
    pluginInstances.push(...instances);

    // Build orchestration context
    const context = await orchestrationEngine.buildOrchestrationContext(
      projectId,
      componentId,
      pluginInstances,
      actionBindings,
      stateBindings
    );

    // Generate report
    const report = orchestrationEngine.generateOrchestrationReport(context);

    return res.json({
      success: true,
      context,
      report
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to analyze orchestration');
    return res.status(500).json({ error: error.message });
  }
});