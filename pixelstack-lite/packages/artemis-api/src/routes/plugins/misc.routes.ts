import { Router } from 'express';
import multer from 'multer';
import { logger } from '../../config/logger.js';
import { hotWatcherService } from '../../services/hot-watcher/index.js';
import { reversePluginService } from '../../services/reverse-plugin.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/octet-stream' || file.originalname.match(/\.(tsx|ts|jsx|js)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only React component files (.tsx, .jsx) are allowed'));
    }
  },
});

export const miscRouter: Router = Router();

// GET /api/plugins/live-registry
miscRouter.get('/live-registry', async (req, res) => {
  try {
    const rawPlugins = await hotWatcherService.getAllPluginsFromCache();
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
    return res.json({ success: true, plugins, count: plugins.length, timestamp: new Date().toISOString() });
  } catch (error: any) {
    logger.error({ error }, 'Failed to fetch live registry');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/upload
miscRouter.post('/upload', upload.single('component') as any, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const { version, author, license } = req.body;
    const fileName = req.file.originalname;
    const fileContent = req.file.buffer.toString('utf-8');
    const result = await reversePluginService.processUploadedComponent(fileContent, fileName, { version, author, license });
    return res.status(201).json({
      success: true,
      message: 'Component converted to plugin successfully',
      plugin: result.manifest,
      filePath: result.pluginDir,
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to upload and process component');
    return res.status(500).json({ error: error.message });
  }
});

// POST /api/plugins/parse
miscRouter.post('/parse', async (req, res) => {
  try {
    const { componentCode } = req.body;
    if (!componentCode) return res.status(400).json({ error: 'componentCode is required' });
    const metadata = await reversePluginService.parseComponentFromString(componentCode, 'Component.tsx');
    const manifest = reversePluginService.generatePluginManifest(metadata);
    return res.json({ success: true, message: 'Component parsed successfully', metadata, manifest });
  } catch (error: any) {
    logger.error({ error }, 'Failed to parse component');
    return res.status(500).json({ error: error.message });
  }
});

// GET /api/plugins/categories
miscRouter.get('/categories', async (req, res) => {
  try {
    const plugins = await hotWatcherService.getAllPluginsFromCache();
    const categories = plugins.reduce((acc, plugin) => {
      const cat = plugin.manifest.category || 'other';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push({ id: plugin.id, name: plugin.manifest.displayName, version: plugin.manifest.version });
      return acc;
    }, {} as Record<string, any[]>);
    return res.json({ success: true, categories, totalCategories: Object.keys(categories).length, totalPlugins: plugins.length });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get categories');
    return res.status(500).json({ error: error.message });
  }
});

// GET /api/plugins/search-live
miscRouter.get('/search-live', async (req, res) => {
  try {
    const { q, category, tag } = req.query;
    let plugins = await hotWatcherService.getAllPluginsFromCache();
    if (q && typeof q === 'string') {
      const query = q.toLowerCase();
      plugins = plugins.filter(p =>
        p.manifest.displayName?.toLowerCase().includes(query) ||
        p.manifest.description?.toLowerCase().includes(query) ||
        p.manifest.tags?.some(t => t.toLowerCase().includes(query))
      );
    }
    if (category && typeof category === 'string') plugins = plugins.filter(p => p.manifest.category === category);
    if (tag && typeof tag === 'string') plugins = plugins.filter(p => p.manifest.tags?.includes(tag));
    return res.json({ success: true, plugins, count: plugins.length, filters: { q, category, tag } });
  } catch (error: any) {
    logger.error({ error }, 'Failed to search plugins');
    return res.status(500).json({ error: error.message });
  }
});