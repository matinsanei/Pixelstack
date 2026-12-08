import { Router, type Request, type Response } from 'express';
import { logger } from '../../config/logger.js';
import { pluginRegistry, selectVariant } from '../../services/plugin-registry.service.js';
import { abTestingService } from '../../services/ab-testing.service.js';
import { ownerOf } from '../../middleware/identity.js';

export const abTestingRouter: Router = Router();

// ==================== Routes with static paths (MUST come before /:id) ====================

/**
 * GET /api/ab-tests/resolve
 * Resolve the assigned variant for a specific user
 */
abTestingRouter.get('/resolve', async (req: Request, res: Response) => {
  logger.info('[AB-TEST] /resolve route hit');
  try {
    const { testId, userId } = req.query;
    if (!testId || typeof testId !== 'string') {
      return res.status(400).json({ error: 'Missing testId query parameter' });
    }
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'Missing userId query parameter' });
    }
    const variantId = await abTestingService.resolveVariant(testId, userId);
    if (variantId === null) {
      return res.status(404).json({ error: 'Test not found or user not in traffic' });
    }
    return res.json({ success: true, variantId });
  } catch (err: any) {
    logger.error({ err }, 'Failed to resolve A/B variant');
    return res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/ab-tests
 * List all A/B tests
 */
abTestingRouter.get('/', async (req: Request, res: Response) => {
  try {
    const { projectId, pluginId, status } = req.query;
    const tests = await abTestingService.listTests(
      projectId as string,
      pluginId as string,
      status as string
    );
    return res.json({ success: true, tests });
  } catch (err: any) {
    logger.error({ err }, 'Failed to fetch AB tests');
    return res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/ab-tests
 * Create a new A/B test experiment
 */
abTestingRouter.post('/', async (req: Request, res: Response) => {
  try {
    const { projectId, pluginId, name, description, variants, trafficAllocation, status, startDate, endDate } = req.body;
    if (!projectId || !pluginId || !name || !variants || trafficAllocation === undefined) {
      return res.status(400).json({ error: 'Missing required fields: projectId, pluginId, name, variants, trafficAllocation' });
    }
    const newTest = await abTestingService.createTest({
      projectId,
      pluginId,
      name,
      description,
      status: status || 'draft',
      variants,
      trafficAllocation,
      startDate,
      endDate,
    });
    return res.status(201).json({ success: true, test: newTest });
  } catch (err: any) {
    logger.error({ err }, 'Failed to create AB test');
    return res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/ab-tests/:id/track
 * Track an impression or conversion for a variant
 */
abTestingRouter.post('/:id/track', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { variantId, conversion } = req.body;
    if (!variantId) return res.status(400).json({ error: 'Missing variantId' });
    await abTestingService.track(id, variantId, conversion === true);
    return res.json({ success: true });
  } catch (err: any) {
    logger.error({ err }, 'Failed to track');
    return res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/ab-tests/:id/stats
 * Get statistics for an A/B test
 */
abTestingRouter.get('/:id/stats', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const stats = await abTestingService.getStats(id);
    if (!stats) return res.status(404).json({ error: 'Stats not found for this test' });
    return res.json({ success: true, stats });
  } catch (err: any) {
    logger.error({ err }, 'Failed to get stats');
    return res.status(500).json({ error: err.message });
  }
});

/**
 * PATCH /api/ab-tests/:id/status
 * Change the status of an A/B test
 */
abTestingRouter.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!status) return res.status(400).json({ error: 'Missing status' });
    const test = await abTestingService.getTest(id);
    if (!test) return res.status(404).json({ error: 'Test not found' });
    const updated = await abTestingService.updateTest(id, { status });
    return res.json({ success: true, test: updated });
  } catch (err: any) {
    logger.error({ err }, 'Failed to update test status');
    return res.status(500).json({ error: err.message });
  }
});

// ==================== Dynamic routes with :id (only UUID format, LAST) ====================
// UUID regex: /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/

/**
 * GET /api/ab-tests/:id
 * Get a specific A/B test by UUID
 */
abTestingRouter.get('/:id([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const test = await abTestingService.getTest(id);
    if (!test) return res.status(404).json({ error: 'Test not found' });
    return res.json({ success: true, test });
  } catch (err: any) {
    logger.error({ err }, 'Failed to get test');
    return res.status(500).json({ error: err.message });
  }
});

/**
 * PUT /api/ab-tests/:id
 * Update an existing A/B test
 */
abTestingRouter.put('/:id([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, variants, trafficAllocation, status, startDate, endDate } = req.body;
    const updated = await abTestingService.updateTest(id, {
      name,
      description,
      variants,
      trafficAllocation,
      status,
      startDate,
      endDate,
    });
    if (!updated) return res.status(404).json({ error: 'Test not found' });
    return res.json({ success: true, test: updated });
  } catch (err: any) {
    logger.error({ err }, 'Failed to update test');
    return res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/ab-tests/:id
 * Delete an A/B test
 */
abTestingRouter.delete('/:id([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await abTestingService.deleteTest(id);
    if (!deleted) return res.status(404).json({ error: 'Test not found' });
    return res.json({ success: true });
  } catch (err: any) {
    logger.error({ err }, 'Failed to delete test');
    return res.status(500).json({ error: err.message });
  }
});

// ==================== Legacy / Plugin-Level A/B Support ====================

/**
 * GET /api/plugins/:pluginId/ab-test/status
 */
abTestingRouter.get('/:pluginId/ab-test/status', async (req: Request, res: Response) => {
  try {
    const { pluginId } = req.params;
    const plugin = await pluginRegistry.getPlugin(pluginId);
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    const manifestAny = plugin.manifest as any;
    const supportsAB = !!(manifestAny.supportsAB) || (manifestAny.backend?.enabled === true);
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
 */
abTestingRouter.post('/instances', async (req: Request, res: Response) => {
  try {
    const { pluginId, projectId, variant, config, env } = req.body;
    if (!pluginId || !projectId) return res.status(400).json({ error: 'Missing pluginId or projectId' });
    const instance = await pluginRegistry.installPlugin(pluginId, projectId, config || {}, env || {}, variant, ownerOf(req));
    return res.status(201).json({ success: true, instance });
  } catch (error: any) {
    logger.error({ error }, 'Failed to create instance via AB route');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/ab-test/resolve
 */
abTestingRouter.get('/ab-test/resolve', async (req: Request, res: Response) => {
  try {
    const { userId, projectId } = req.query;
    if (!userId || typeof userId !== 'string') return res.status(400).json({ error: 'Missing userId' });
    if (!projectId || typeof projectId !== 'string') return res.status(400).json({ error: 'Missing projectId' });
    const assignedVariant = selectVariant(userId, projectId);
    let hash = 0x811c9dc5;
    const str = `${projectId}:${userId}`;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return res.json({ success: true, userId, projectId, hash, assignedVariant });
  } catch (error: any) {
    logger.error({ error }, 'Failed to resolve A/B variant');
    return res.status(500).json({ error: error.message });
  }
});