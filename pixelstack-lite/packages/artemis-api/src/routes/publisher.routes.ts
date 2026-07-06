/**
 * @fileoverview Publisher API Routes
 * @module routes/publisher
 * 
 * Endpoints for component publishing and filesystem operations
 */

import { Router } from 'express';
import { publisher } from '../services/publisher.service.js';
import { diskManager } from '../services/disk-manager.service.js';
import { registryGenerator } from '../services/registry-generator.service.js';
import { componentVault } from '../services/component-vault.service.js';
import { CanvasStateSchema } from '../schemas/canvas.js';
import { logger } from '../config/logger.js';

export const publisherRouter: Router = Router();

/**
 * POST /api/publish
 * 
 * Publish component to filesystem + database
 */
publisherRouter.post('/publish', async (req, res) => {
  try {
    const { componentName, canvasState, metadata } = req.body;

    // Validate component name
    if (!componentName || typeof componentName !== 'string') {
      return res.status(400).json({
        error: 'Invalid component name'
      });
    }

    // Validate canvas state with transparent error reporting
    const validation = CanvasStateSchema.safeParse(canvasState);
    if (!validation.success) {
      // Format Zod errors for client consumption
      const formattedErrors = validation.error.issues.map(err => ({
        path: err.path.join('.'),
        message: err.message,
        code: err.code,
        expected: (err as any).expected,
        received: (err as any).received
      }));

      logger.warn({ 
        componentName,
        errors: formattedErrors 
      }, 'Canvas state validation failed');

      return res.status(400).json({
        error: 'Invalid canvas state',
        message: 'Validation failed. Please check the details below.',
        details: formattedErrors,
        totalErrors: formattedErrors.length
      });
    }

    // Execute publish flow
    const result = await publisher.publish({
      componentName,
      canvasState: validation.data,
      metadata,
      enableBackup: true
    });

    if (!result.success) {
      return res.status(500).json({
        error: result.error || 'Publish failed',
        result
      });
    }

    return res.json({
      success: true,
      data: result
    });
  } catch (error: any) {
    logger.error({ error }, 'Publish endpoint error');
    return res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * POST /api/publish/batch
 * 
 * Publish multiple components
 */
publisherRouter.post('/publish/batch', async (req, res) => {
  try {
    const { components } = req.body;

    if (!Array.isArray(components)) {
      return res.status(400).json({
        error: 'Components must be an array'
      });
    }

    const results = await publisher.publishBatch(components);

    const failedCount = results.filter(r => !r.success).length;

    return res.json({
      success: failedCount === 0,
      total: results.length,
      succeeded: results.length - failedCount,
      failed: failedCount,
      results
    });
  } catch (error: any) {
    logger.error({ error }, 'Batch publish error');
    return res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * DELETE /api/publish/:componentName
 * 
 * Unpublish component (soft delete)
 */
publisherRouter.delete('/publish/:componentName', async (req, res) => {
  try {
    const { componentName } = req.params;

    const success = await publisher.unpublish(componentName);

    if (!success) {
      return res.status(500).json({
        error: 'Unpublish failed'
      });
    }

    return res.json({
      success: true,
      message: `Component ${componentName} unpublished`
    });
  } catch (error: any) {
    logger.error({ error }, 'Unpublish error');
    return res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/status/:componentName
 * 
 * Get publish status for component
 */
publisherRouter.get('/status/:componentName', async (req, res) => {
  try {
    const { componentName } = req.params;

    const status = await publisher.getStatus(componentName);

    res.json({
      success: true,
      data: status
    });
  } catch (error: any) {
    logger.error({ error }, 'Status check error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/list
 * 
 * List all published components
 */
publisherRouter.get('/list', async (_req, res) => {
  try {
    const components = await diskManager.listComponents();

    res.json({
      success: true,
      count: components.length,
      components
    });
  } catch (error: any) {
    logger.error({ error }, 'List components error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/registry
 * 
 * Get current registry content
 */
publisherRouter.get('/registry', async (_req, res) => {
  try {
    const registryContent = await registryGenerator.generateRegistry();

    res.json({
      success: true,
      content: registryContent
    });
  } catch (error: any) {
    logger.error({ error }, 'Registry generation error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * POST /api/publish/registry/regenerate
 * 
 * Force regenerate registry file
 */
publisherRouter.post('/registry/regenerate', async (_req, res) => {
  try {
    const indexPath = await registryGenerator.writeRegistry();

    res.json({
      success: true,
      message: 'Registry regenerated',
      path: indexPath
    });
  } catch (error: any) {
    logger.error({ error }, 'Registry regeneration error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/registry/validate
 * 
 * Validate registry is in sync with disk
 */
publisherRouter.get('/registry/validate', async (_req, res) => {
  try {
    const validation = await registryGenerator.validateRegistry();

    res.json({
      success: true,
      data: validation
    });
  } catch (error: any) {
    logger.error({ error }, 'Registry validation error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/vault/:componentName
 * 
 * Get component from database vault
 */
publisherRouter.get('/vault/:componentName', async (req, res) => {
  try {
    const { componentName } = req.params;

    const vaultEntry = await componentVault.retrieve(componentName);

    if (!vaultEntry) {
      return res.status(404).json({
        error: 'Component not found in vault'
      });
    }

    return res.json({
      success: true,
      data: vaultEntry
    });
  } catch (error: any) {
    logger.error({ error }, 'Vault retrieval error');
    return res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/vault/:componentName/history
 * 
 * Get component version history
 */
publisherRouter.get('/vault/:componentName/history', async (req, res) => {
  try {
    const { componentName } = req.params;
    const limit = parseInt(req.query.limit as string) || 10;

    const history = await componentVault.getHistory(componentName, limit);

    res.json({
      success: true,
      count: history.length,
      data: history
    });
  } catch (error: any) {
    logger.error({ error }, 'Vault history error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/stats
 * 
 * Get filesystem and vault statistics
 */
publisherRouter.get('/stats', async (_req, res) => {
  try {
    const [diskStats, vaultStats] = await Promise.all([
      diskManager.getStats(),
      componentVault.getStats()
    ]);

    res.json({
      success: true,
      data: {
        disk: diskStats,
        vault: vaultStats
      }
    });
  } catch (error: any) {
    logger.error({ error }, 'Stats error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * POST /api/publish/cleanup
 * 
 * Clean old backups (maintenance endpoint)
 */
publisherRouter.post('/cleanup', async (_req, res) => {
  try {
    const deletedCount = await diskManager.cleanOldBackups();

    res.json({
      success: true,
      message: `Cleaned ${deletedCount} old backups`
    });
  } catch (error: any) {
    logger.error({ error }, 'Cleanup error');
    res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/publish/component/:componentName
 * 
 * Fetch component code by name (for ArtemisSlot)
 */
publisherRouter.get('/component/:componentName', async (req, res) => {
  try {
    const { componentName } = req.params;

    // Get component code from disk manager
    const componentCode = await diskManager.readComponent(componentName);
    
    if (!componentCode) {
      return res.status(404).json({
        error: 'Component not found',
        componentName
      });
    }
    
    // Get version from vault if available
    let versionHash = 'unknown';
    try {
      const vaultEntry = await componentVault.retrieve(componentName);
      versionHash = vaultEntry?.version_hash || 'unknown';
    } catch (vaultError) {
      logger.debug({ componentName }, 'Could not fetch version from vault');
    }

    return res.json({
      componentName,
      code: componentCode,
      versionHash,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    logger.error({ error }, 'Component fetch error');
    
    if (error.message?.includes('Invalid component name')) {
      return res.status(400).json({
        error: 'Invalid component name',
        message: error.message
      });
    }
    
    return res.status(500).json({
      error: error.message || 'Internal server error'
    });
  }
});
