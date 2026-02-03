/**
 * @fileoverview Differential Preview Routes
 * @module routes/diff
 * 
 * Provides atomic delta updates for preview components.
 * Instead of re-sending 1.7M LoC, returns only changed properties.
 */

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { cacheService } from '../services/cache.service.js';
import { computeDiff, generatePatch } from '../utils/diff.js';
import { sendSuccess, sendError } from '../utils/response.js';
import { logger } from '../config/logger.js';

const router: Router = Router();

/**
 * GET /api/canvas/diff/:snapshotId
 * 
 * Compare current canvas state with a cached snapshot
 * Returns only the delta (changed properties)
 * 
 * Query params:
 * - previousSnapshotId: ID of the previous snapshot to compare against
 * 
 * Response format:
 * {
 *   "delta": {
 *     "elements": {
 *       "el-123": {
 *         "style.backgroundColor": "#ff0000",
 *         "className": "bg-red-500"
 *       }
 *     }
 *   },
 *   "changeCount": 2,
 *   "reduction": "99.8%"
 * }
 */
router.get('/:snapshotId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { snapshotId } = req.params;
    const { previousSnapshotId } = req.query;

    // Validate snapshot IDs
    if (!snapshotId || !previousSnapshotId) {
      return sendError(res, 'Missing snapshotId or previousSnapshotId', 400, 'MISSING_PARAMS');
    }

    // Fetch both snapshots from cache
    const currentSnapshot = await cacheService.get(`preview:${snapshotId}`);
    const previousSnapshot = await cacheService.get(`preview:${previousSnapshotId}`);

    if (!currentSnapshot || !previousSnapshot) {
      return sendError(res, 'Snapshot not found', 404, 'SNAPSHOT_NOT_FOUND');
    }

    // Parse JSON snapshots
    const currentState = JSON.parse(currentSnapshot);
    const previousState = JSON.parse(previousSnapshot);

    // Compute diff
    const startTime = Date.now();
    const diff = computeDiff(previousState, currentState);
    const patch = generatePatch(diff);
    const duration = Date.now() - startTime;

    // Calculate sizes for metrics
    const fullSize = JSON.stringify(currentState).length;
    const deltaSize = JSON.stringify(patch).length;
    const reduction = ((1 - deltaSize / fullSize) * 100).toFixed(2);

    logger.info(
      {
        snapshotId,
        previousSnapshotId,
        changeCount: (diff as any).changes?.length || 0,
        fullSize,
        deltaSize,
        reduction: `${reduction}%`,
        duration,
      },
      'Differential preview computed'
    );

    sendSuccess(res, {
      delta: patch,
      changeCount: (diff as any).changes?.length || 0,
      fullSize,
      deltaSize,
      reduction: `${reduction}%`,
      meta: {
        snapshotId,
        previousSnapshotId,
        duration,
      },
    });
  } catch (error) {
    logger.error({ error }, 'Differential preview failed');
    return next(error);
  }
});

/**
 * POST /api/canvas/diff/apply
 * 
 * Apply a delta patch to a canvas state
 * Useful for hot-applying style updates without full re-render
 * 
 * Request body:
 * {
 *   "snapshotId": "abc123",
 *   "patch": {
 *     "elements.el-123.style.backgroundColor": "#ff0000"
 *   }
 * }
 */
router.post('/apply', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { snapshotId, patch } = req.body;

    if (!snapshotId || !patch) {
      return sendError(res, 'Missing snapshotId or patch', 400, 'MISSING_PARAMS');
    }

    // Fetch current snapshot
    const snapshot = await cacheService.get(`preview:${snapshotId}`);
    if (!snapshot) {
      return sendError(res, 'Snapshot not found', 404, 'SNAPSHOT_NOT_FOUND');
    }

    const currentState = JSON.parse(snapshot);

    // Apply patch
    const diffModule = await import('../utils/diff.js');
    const updatedState = (diffModule as any).applyPatch(currentState, patch);

    // Save updated snapshot
    const newSnapshotId = `${snapshotId}-${Date.now()}`;
    await cacheService.set(`preview:${newSnapshotId}`, JSON.stringify(updatedState), 3600);

    logger.info(
      {
        originalSnapshotId: snapshotId,
        newSnapshotId,
        patchSize: JSON.stringify(patch).length,
      },
      'Patch applied successfully'
    );

    sendSuccess(res, {
      newSnapshotId,
      updatedState,
      patchApplied: Object.keys(patch).length,
    });
  } catch (error) {
    logger.error({ error }, 'Patch application failed');
    return next(error);
  }
});

/**
 * GET /api/canvas/diff/compare
 * 
 * Compare two arbitrary canvas states
 * Useful for showing changes between versions
 * 
 * Query params:
 * - fromSnapshotId: Starting snapshot
 * - toSnapshotId: Target snapshot
 */
router.get('/compare', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { fromSnapshotId, toSnapshotId } = req.query;

    if (!fromSnapshotId || !toSnapshotId) {
      return sendError(res, 'Missing fromSnapshotId or toSnapshotId', 400, 'MISSING_PARAMS');
    }

    const fromSnapshot = await cacheService.get(`preview:${fromSnapshotId}`);
    const toSnapshot = await cacheService.get(`preview:${toSnapshotId}`);

    if (!fromSnapshot || !toSnapshot) {
      return sendError(res, 'One or both snapshots not found', 404, 'SNAPSHOT_NOT_FOUND');
    }

    const fromState = JSON.parse(fromSnapshot);
    const toState = JSON.parse(toSnapshot);

    const diff = computeDiff(fromState, toState);
    const patch = generatePatch(diff);

    sendSuccess(res, {
      from: fromSnapshotId,
      to: toSnapshotId,
      changes: diff,
      patch,
      changeCount: (diff as any).changes?.length || 0,
    });
  } catch (error) {
    logger.error({ error }, 'Comparison failed');
    return next(error);
  }
});

export default router;
