import { Router, type Request, type Response } from 'express';
import { logger } from '../config/logger.js';
import { abTestingService } from '../services/ab-testing.service.js';

export const abTestingRouter: Router = Router();

// Helper برای هندل کردن خطاها
const handleError = (res: Response, err: any, status: number = 500) => {
  logger.error({ err }, 'AB Testing route error');
  res.status(status).json({ error: err.message || 'Internal server error' });
};

// ==================== Routes with static paths (MUST come before /:id) ====================

/**
 * GET /api/ab-tests/resolve?testId=...&userId=...
 */
abTestingRouter.get('/resolve', async (req: Request, res: Response) => {
  try {
    const { testId, userId } = req.query;
    if (!testId || typeof testId !== 'string' || !userId || typeof userId !== 'string') {
      res.status(400).json({ error: 'Missing testId or userId (both required)' });
      return;
    }
    const variantId = await abTestingService.resolveVariant(testId, userId);
    if (variantId === null) {
      res.status(404).json({ error: 'Test not found or user not in traffic' });
      return;
    }
    res.json({ success: true, variantId });
  } catch (err: any) {
    handleError(res, err);
  }
});

/**
 * GET /api/ab-tests
 */
abTestingRouter.get('/', async (req: Request, res: Response) => {
  try {
    const { projectId, pluginId, status } = req.query;
    const tests = await abTestingService.listTests(
      projectId as string,
      pluginId as string,
      status as string
    );
    res.json({ success: true, tests });
  } catch (err: any) {
    handleError(res, err);
  }
});

/**
 * POST /api/ab-tests
 */
abTestingRouter.post('/', async (req: Request, res: Response) => {
  try {
    const { projectId, pluginId, name, description, variants, trafficAllocation, status, startDate, endDate } = req.body;
    if (!projectId || !pluginId || !name || !variants || trafficAllocation === undefined) {
      res.status(400).json({ error: 'Missing required fields: projectId, pluginId, name, variants, trafficAllocation' });
      return;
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
    res.status(201).json({ success: true, test: newTest });
  } catch (err: any) {
    handleError(res, err);
  }
});

/**
 * POST /api/ab-tests/:id/track
 */
abTestingRouter.post('/:id/track', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { variantId, conversion } = req.body;
    if (!variantId) {
      res.status(400).json({ error: 'Missing variantId' });
      return;
    }
    await abTestingService.track(id, variantId, conversion === true);
    res.json({ success: true });
  } catch (err: any) {
    handleError(res, err);
  }
});

/**
 * GET /api/ab-tests/:id/stats
 */
abTestingRouter.get('/:id/stats', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const stats = await abTestingService.getStats(id);
    if (!stats) {
      res.status(404).json({ error: 'Stats not found for this test' });
      return;
    }
    res.json({ success: true, stats });
  } catch (err: any) {
    handleError(res, err);
  }
});

/**
 * PATCH /api/ab-tests/:id/status
 */
abTestingRouter.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!status) {
      res.status(400).json({ error: 'Missing status' });
      return;
    }
    const test = await abTestingService.getTest(id);
    if (!test) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    const updated = await abTestingService.updateTest(id, { status });
    res.json({ success: true, test: updated });
  } catch (err: any) {
    handleError(res, err);
  }
});

// ==================== Dynamic routes with :id (must be LAST) ====================

/**
 * GET /api/ab-tests/:id
 */
abTestingRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const test = await abTestingService.getTest(req.params.id);
    if (!test) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    res.json({ success: true, test });
  } catch (err: any) {
    handleError(res, err);
  }
});

/**
 * PUT /api/ab-tests/:id
 */
abTestingRouter.put('/:id', async (req: Request, res: Response) => {
  try {
    const { name, description, variants, trafficAllocation, status, startDate, endDate } = req.body;
    const updated = await abTestingService.updateTest(req.params.id, {
      name,
      description,
      variants,
      trafficAllocation,
      status,
      startDate,
      endDate,
    });
    if (!updated) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    res.json({ success: true, test: updated });
  } catch (err: any) {
    handleError(res, err);
  }
});

/**
 * DELETE /api/ab-tests/:id
 */
abTestingRouter.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await abTestingService.deleteTest(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    res.json({ success: true });
  } catch (err: any) {
    handleError(res, err);
  }
});