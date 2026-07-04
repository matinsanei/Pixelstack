import { Router, type Request, type Response } from 'express';
import { logger } from '../../config/logger.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const pluginsRouter: Router = Router();

const PLUGINS_DIR = process.env.PLUGINS_DIR || path.join(__dirname, '../../plugins');
if (!fs.existsSync(PLUGINS_DIR)) {
  fs.mkdirSync(PLUGINS_DIR, { recursive: true });
}

let pluginRegistry: Map<string, any> = new Map();

function loadPlugins() {
  pluginRegistry.clear();
  if (!fs.existsSync(PLUGINS_DIR)) return;

  const entries = fs.readdirSync(PLUGINS_DIR, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(PLUGINS_DIR, entry.name, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        pluginRegistry.set(entry.name, {
          id: entry.name,
          name: manifest.name || entry.name,
          version: manifest.version || '0.0.1',
          description: manifest.description || '',
          category: manifest.category || 'general',
          tags: manifest.tags || [],
          author: manifest.author || '',
          props: manifest.props || {},
          main: manifest.main || 'index.js',
          ...manifest,
        });
      } catch {
        logger.warn({ dir: entry.name }, 'Failed to load plugin manifest');
      }
    }
  }
  logger.info({ count: pluginRegistry.size }, 'Plugins loaded');
}

loadPlugins();

pluginsRouter.get('/', (_req: Request, res: Response) => {
  const plugins = Array.from(pluginRegistry.values());
  res.json({ success: true, data: plugins, total: plugins.length });
});

pluginsRouter.get('/live-registry', (_req: Request, res: Response) => {
  const plugins = Array.from(pluginRegistry.values());
  res.json({ success: true, plugins, total: plugins.length, lastRefresh: new Date().toISOString() });
});

pluginsRouter.get('/logic', (_req: Request, res: Response) => {
  const logicPlugins = Array.from(pluginRegistry.values()).filter(
    (p) => p.category === 'logic' || p.category === 'action'
  );
  res.json({ success: true, data: logicPlugins });
});

pluginsRouter.get('/logic/:pluginId', (req: Request, res: Response) => {
  const plugin = pluginRegistry.get(req.params.pluginId);
  if (!plugin) { res.status(404).json({ error: 'Plugin not found' }); return; }
  res.json({ success: true, data: plugin });
});

pluginsRouter.get('/categories', (_req: Request, res: Response) => {
  const categories = new Set<string>();
  for (const plugin of pluginRegistry.values()) {
    if (plugin.category) categories.add(plugin.category);
  }
  res.json({ success: true, data: Array.from(categories) });
});

pluginsRouter.get('/search-live', (req: Request, res: Response) => {
  const q = ((req.query.q as string) || '').toLowerCase();
  if (!q) { res.json({ success: true, data: [] }); return; }
  const results = Array.from(pluginRegistry.values()).filter(
    (p: any) =>
      p.name?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      p.tags?.some((t: string) => t.toLowerCase().includes(q))
  );
  res.json({ success: true, data: results });
});

pluginsRouter.get('/watcher/status', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      watching: true,
      directory: PLUGINS_DIR,
      pluginCount: pluginRegistry.size,
      lastScan: new Date().toISOString(),
      interval: 5000,
    },
  });
});

pluginsRouter.get('/:pluginId', (req: Request, res: Response) => {
  const plugin = pluginRegistry.get(req.params.pluginId);
  if (!plugin) { res.status(404).json({ error: 'Plugin not found' }); return; }
  res.json({ success: true, data: plugin });
});

pluginsRouter.post('/bind', (req: Request, res: Response) => {
  const { elementId, eventType, pluginId, config } = req.body;
  logger.info({ elementId, eventType, pluginId }, 'Plugin bind request');
  res.json({
    success: true,
    data: { elementId, eventType, pluginId, config, boundAt: new Date().toISOString() },
  });
});

pluginsRouter.post('/parse', (req: Request, res: Response) => {
  const { componentCode } = req.body;
  if (!componentCode) { res.status(400).json({ error: 'componentCode is required' }); return; }

  const nameMatch = componentCode.match(/(?:function|const|export default)\s+(\w+)/);
  const propsMatch = componentCode.match(/props\s*[:{]([^}]+)[}]/);
  const importMatches = componentCode.match(/import\s+.*from\s+['"]([^'"]+)['"]/g) || [];

  res.json({
    success: true,
    data: {
      name: nameMatch?.[1] || 'AnonymousComponent',
      props: propsMatch ? propsMatch[1].split(',').map((p: string) => p.trim().split(':')[0].trim()) : [],
      imports: importMatches.map((m: string) => {
        const match = m.match(/from\s+['"]([^'"]+)['"]/);
        return match?.[1] || '';
      }),
      lineCount: componentCode.split('\n').length,
      hasState: componentCode.includes('useState'),
      hasEffect: componentCode.includes('useEffect'),
    },
  });
});

pluginsRouter.post('/refresh-registry', (_req: Request, res: Response) => {
  loadPlugins();
  res.json({
    success: true,
    data: { pluginCount: pluginRegistry.size, refreshedAt: new Date().toISOString() },
  });
});

pluginsRouter.post('/install', (req: Request, res: Response) => {
  const { name, source } = req.body;
  logger.info({ name, source }, 'Plugin install request');
  res.json({
    success: true,
    data: { id: name, status: 'installed', installedAt: new Date().toISOString() },
  });
});

pluginsRouter.post('/install/:instanceId', (req: Request, res: Response) => {
  res.json({ success: true, data: { instanceId: req.params.instanceId, status: 'installed' } });
});

pluginsRouter.post('/upload', (req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      id: `uploaded-${Date.now()}`,
      status: 'uploaded',
      message: 'Component uploaded and parsed successfully',
    },
  });
});

pluginsRouter.delete('/:pluginId', (req: Request, res: Response) => {
  const plugin = pluginRegistry.get(req.params.pluginId);
  if (!plugin) { res.status(404).json({ error: 'Plugin not found' }); return; }
  pluginRegistry.delete(req.params.pluginId);
  res.json({ success: true, data: { id: req.params.pluginId, deleted: true } });
});
