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
import multer from 'multer';
import { logger } from '../config/logger.js';
import { pluginRegistry, selectVariant } from '../services/plugin-registry.service.js';
import { pluginLoader } from '../services/plugin-loader.service.js';
import { logicInjector } from '../codegen/logic-injector.js';
import { reversePluginService } from '../services/reverse-plugin.service.js';
import { hotWatcherService } from '../services/hot-watcher.service.js';
import { validateManifest } from '@artemis/sdk';
import {
  PluginManifestSchema,
  ActionBindingSchema,
  StateBindingSchema,
  PluginType,
  PluginContext
} from '../types/plugin.types.js';

// Configure multer for file uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max
  },
  fileFilter: (req, file, cb) => {
    // Only accept .tsx, .ts, .jsx, .js files
    if (file.mimetype === 'application/octet-stream' ||
      file.originalname.match(/\.(tsx|ts|jsx|js)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only React component files (.tsx, .jsx) are allowed'));
    }
  },
});

export const pluginRouter: Router = Router();

// ==================
// Phase 26: Reverse-Plugin Engine & Hot-Sync
// ⚠️ IMPORTANT: These routes MUST come BEFORE /:pluginId to avoid conflicts
// ==================

/**
 * GET /api/plugins/live-registry
 * Get all plugins from the live registry (Redis cache)
 */
pluginRouter.get('/live-registry', async (req, res) => {
  try {
    logger.info('📋 Fetching live plugin registry');

    // Get plugins from Redis cache (faster)
    const rawPlugins = await hotWatcherService.getAllPluginsFromCache();

    // Flatten plugins to match WebSocket format and Frontend expectations
    const plugins = rawPlugins.map(entry => ({
      id: entry.id,
      name: entry.manifest.displayName || entry.manifest.name,
      description: entry.manifest.description,
      category: entry.manifest.category,
      version: entry.manifest.version,
      path: entry.path,
      status: entry.status,
      manifest: entry.manifest,
      props: entry.manifest.props,
      dependencies: entry.manifest.dependencies,
      config: entry.manifest.config,
      icon: entry.manifest.icon || '🔌'
    }));

    return res.json({
      success: true,
      plugins,
      count: plugins.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to fetch live registry');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/watcher/status
 * Get hot-watcher service status
 */
pluginRouter.get('/watcher/status', async (req, res) => {
  try {
    const status = hotWatcherService.getStatus();

    return res.json({
      success: true,
      ...status,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to get hot-watcher status');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/upload
 * Upload a React component and convert it to a plugin
 */
pluginRouter.post('/upload', upload.single('component'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { version, author, license } = req.body;
    const fileName = req.file.originalname;
    const fileContent = req.file.buffer.toString('utf-8');

    logger.info({ fileName, size: req.file.size }, '📤 Processing uploaded component');

    // Process component
    const result = await reversePluginService.processUploadedComponent(
      fileContent,
      fileName,
      { version, author, license }
    );

    return res.status(201).json({
      success: true,
      message: 'Component converted to plugin successfully',
      plugin: result.manifest,
      filePath: result.pluginDir,
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to upload and process component');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/parse
 * Parse a component without saving (preview mode)
 */
pluginRouter.post('/parse', async (req, res) => {
  try {
    const { componentCode } = req.body;

    if (!componentCode) {
      return res.status(400).json({ error: 'componentCode is required' });
    }

    logger.info('🔍 Parsing component (preview mode)');

    // Parse component
    const metadata = await reversePluginService.parseComponentFromString(componentCode, 'Component.tsx');
    const manifest = reversePluginService.generatePluginManifest(metadata);

    return res.json({
      success: true,
      message: 'Component parsed successfully',
      metadata,
      manifest,
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to parse component');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/refresh-registry
 * Force refresh the plugin registry from disk
 */
pluginRouter.post('/refresh-registry', async (req, res) => {
  try {
    logger.info('🔄 Refreshing plugin registry');

    await hotWatcherService.refreshRegistry();
    const plugins = await hotWatcherService.getAllPluginsFromCache();

    return res.json({
      success: true,
      message: 'Plugin registry refreshed',
      count: plugins.length,
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to refresh registry');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/categories
 * Get available plugin categories
 */
pluginRouter.get('/categories', async (req, res) => {
  try {
    const plugins = await hotWatcherService.getAllPluginsFromCache();

    // Group by category
    const categories = plugins.reduce((acc, plugin) => {
      const category = plugin.manifest.category || 'other';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push({
        id: plugin.id,
        name: plugin.manifest.displayName,
        version: plugin.manifest.version,
      });
      return acc;
    }, {} as Record<string, any[]>);

    return res.json({
      success: true,
      categories,
      totalCategories: Object.keys(categories).length,
      totalPlugins: plugins.length,
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to get categories');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/search-live
 * Search plugins by name, description, or tags
 */
pluginRouter.get('/search-live', async (req, res) => {
  try {
    const { q, category, tag } = req.query;

    logger.info({ q, category, tag }, '🔍 Searching plugins');

    let plugins = await hotWatcherService.getAllPluginsFromCache();

    // Filter by search query
    if (q && typeof q === 'string') {
      const query = q.toLowerCase();
      plugins = plugins.filter(
        (plugin) =>
          plugin.manifest.displayName?.toLowerCase().includes(query) ||
          plugin.manifest.description?.toLowerCase().includes(query) ||
          plugin.manifest.tags?.some((t) => t.toLowerCase().includes(query))
      );
    }

    // Filter by category
    if (category && typeof category === 'string') {
      plugins = plugins.filter((plugin) => plugin.manifest.category === category);
    }

    // Filter by tag
    if (tag && typeof tag === 'string') {
      plugins = plugins.filter((plugin) =>
        plugin.manifest.tags?.includes(tag)
      );
    }

    return res.json({
      success: true,
      plugins,
      count: plugins.length,
      filters: { q, category, tag },
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to search plugins');
    return res.status(500).json({ error: error.message });
  }
});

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
 * ⚠️ This is a catch-all route - must come AFTER all specific routes
 */
pluginRouter.get('/:pluginId', async (req, res) => {
  try {
    const { pluginId } = req.params;

    // Try plugin registry first
    let plugin = await pluginRegistry.getPlugin(pluginId);
    
    // If not found, try hot-watcher cache
    if (!plugin) {
      const plugins = await hotWatcherService.getAllPluginsFromCache();
      const hotPlugin = plugins.find(p => p.id === pluginId);
      
      if (hotPlugin) {
        // Convert hot-watcher format to registry format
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

    // Validate manifest using the official Artemis SDK
    const validation = validateManifest(manifest);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid plugin manifest',
        details: (validation as any).errors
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
    const { pluginId, projectId, config, env, variant } = req.body;

    if (!pluginId || !projectId) {
      return res.status(400).json({
        error: 'Missing required fields: pluginId, projectId'
      });
    }

    // Check if plugin exists in registry
    let plugin = await pluginRegistry.getPlugin(pluginId);
    
    // If not in registry, try hot-watcher and auto-register
    if (!plugin) {
      logger.info({ pluginId }, 'Plugin not in registry, checking hot-watcher');
      
      const plugins = await hotWatcherService.getAllPluginsFromCache();
      const hotPlugin = plugins.find(p => p.id === pluginId);
      
      if (!hotPlugin) {
        return res.status(404).json({
          error: `Plugin ${pluginId} not found in registry or hot-watcher`
        });
      }
      
      // Auto-register from hot-watcher
      logger.info({ pluginId }, 'Auto-registering plugin from hot-watcher');
      try {
        plugin = await pluginRegistry.registerPlugin(
          hotPlugin.manifest as any,
          'local',
          hotPlugin.path
        );
      } catch (regError: any) {
        logger.error({ error: regError, pluginId }, 'Failed to auto-register plugin');
        return res.status(500).json({
          error: `Failed to register plugin: ${regError.message}`
        });
      }
    }

    // Now install the plugin instance
    const instance = await pluginRegistry.installPlugin(
      pluginId,
      projectId,
      config || {},
      env || {},
      variant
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
 * List plugin instances for project, optionally filtered by A/B variant
 */
pluginRouter.get('/instances/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;
    const { visitorId } = req.query;

    let variant: string | undefined = undefined;

    // A/B test logic: hash visitorId to variant A or B deterministically using FNV-1a
    if (visitorId && typeof visitorId === 'string') {
      variant = selectVariant(visitorId, projectId);
    }

    // Try cache first if no specific visitorId is changing variants dynamically
    // Caching logic adapted for variant
    const cacheKey = `plugin_instances:${projectId}:${variant || 'default'}`;

    // Lazy load cache service to avoid top-level issues
    const { getCacheService } = await import('../services/cache.service.js');
    const cacheService = await getCacheService();

    const cachedData = await cacheService.get(cacheKey);
    if (cachedData) {
      return res.json({
        success: true,
        instances: cachedData,
        total: cachedData.length,
        variant,
        cached: true
      });
    }

    const instances = pluginRegistry.listPluginInstances(projectId, variant);

    // Cache the result for 5 minutes (300 seconds)
    await cacheService.set(cacheKey, instances, 300);

    return res.json({
      success: true,
      instances,
      total: instances.length,
      variant,
      cached: false
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list plugin instances');
    return res.status(500).json({ error: 'Failed to list plugin instances' });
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

// ==================
// Phase 26: Reverse-Plugin Engine & Hot-Sync (Moved to top of file)
// ==================

/**
 * GET /api/plugins/watcher/status
 * Get hot-watcher service status
 */
pluginRouter.get('/watcher/status', async (req, res) => {
  try {
    const status = hotWatcherService.getStatus();

    return res.json({
      success: true,
      ...status,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to get hot-watcher status');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/upload
 * Upload a React component and convert it to a plugin
 * 
 * Multipart form-data:
 * - file: .tsx/.jsx component file (required)
 * - version: Plugin version (optional, default: 1.0.0)
 * - author: Plugin author (optional, default: Artemis)
 * - license: Plugin license (optional, default: MIT)
 */
pluginRouter.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { version, author, license } = req.body;
    const fileName = req.file.originalname;
    const fileContent = req.file.buffer.toString('utf-8');

    logger.info({ fileName, size: req.file.size }, '📤 Processing uploaded component');

    // Process component
    const result = await reversePluginService.processUploadedComponent(
      fileContent,
      fileName,
      { version, author, license }
    );

    return res.status(201).json({
      success: true,
      message: 'Component converted to plugin successfully',
      plugin: {
        id: result.manifest.name,
        name: result.manifest.displayName,
        version: result.manifest.version,
        path: result.pluginDir,
        metadata: result.metadata,
        manifest: result.manifest,
      },
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to upload and process component');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/parse
 * Parse a component without saving (preview mode)
 * 
 * Body:
 * - code: Component code (string)
 * - fileName: File name (optional)
 */
pluginRouter.post('/parse', async (req, res) => {
  try {
    const { code, fileName = 'Component.tsx' } = req.body;

    if (!code) {
      return res.status(400).json({ error: 'Code is required' });
    }

    logger.info({ fileName }, '🔍 Parsing component (preview mode)');

    // Parse component
    const metadata = await reversePluginService.parseComponentFromString(code, fileName);

    // Generate manifest (without saving)
    const manifest = reversePluginService.generatePluginManifest(metadata);

    return res.json({
      success: true,
      message: 'Component parsed successfully',
      metadata,
      manifest,
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to parse component');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/plugins/refresh-registry
 * Force refresh the plugin registry from disk
 */
pluginRouter.post('/refresh-registry', async (req, res) => {
  try {
    logger.info('🔄 Refreshing plugin registry');

    await hotWatcherService.refreshRegistry();

    const plugins = await hotWatcherService.getAllPlugins();

    return res.json({
      success: true,
      message: 'Plugin registry refreshed',
      count: plugins.length,
      plugins,
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to refresh registry');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/categories
 * Get available plugin categories
 */
pluginRouter.get('/categories', async (req, res) => {
  try {
    const plugins = await hotWatcherService.getAllPluginsFromCache();

    // Group by category
    const categories = plugins.reduce((acc, plugin) => {
      const category = plugin.manifest.category || 'other';
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push({
        id: plugin.id,
        name: plugin.manifest.displayName,
        version: plugin.manifest.version,
      });
      return acc;
    }, {} as Record<string, any[]>);

    return res.json({
      success: true,
      categories,
      totalCategories: Object.keys(categories).length,
      totalPlugins: plugins.length,
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to get categories');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/search-live
 * Search plugins by name, description, or tags
 * 
 * Query params:
 * - q: Search query
 * - category: Filter by category
 * - tag: Filter by tag
 */
pluginRouter.get('/search-live', async (req, res) => {
  try {
    const { q, category, tag } = req.query;

    logger.info({ q, category, tag }, '🔍 Searching plugins');

    let plugins = await hotWatcherService.getAllPluginsFromCache();

    // Filter by search query
    if (q && typeof q === 'string') {
      const query = q.toLowerCase();
      plugins = plugins.filter(
        (plugin) =>
          plugin.manifest.displayName?.toLowerCase().includes(query) ||
          plugin.manifest.description?.toLowerCase().includes(query) ||
          plugin.manifest.tags?.some((t) => t.toLowerCase().includes(query))
      );
    }

    // Filter by category
    if (category && typeof category === 'string') {
      plugins = plugins.filter((plugin) => plugin.manifest.category === category);
    }

    // Filter by tag
    if (tag && typeof tag === 'string') {
      plugins = plugins.filter((plugin) =>
        plugin.manifest.tags?.includes(tag)
      );
    }

    return res.json({
      success: true,
      plugins,
      count: plugins.length,
      filters: { q, category, tag },
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Failed to search plugins');
    return res.status(500).json({ error: error.message });
  }
});