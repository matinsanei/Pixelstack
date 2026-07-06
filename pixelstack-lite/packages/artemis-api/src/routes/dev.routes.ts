/**
 * @fileoverview Development Testing Routes
 * @module routes/dev
 * 
 * Internal endpoints for rapid development and testing
 * Only available when DEV_MODE=true or NODE_ENV=development
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import { createCodeGenerator } from '../codegen/generator.js';
import { componentRegistry } from '../services/component-registry.service.js';
import { getConnectionInfo } from '../db/connection.js';
import { cacheService } from '../services/cache.service.js';
import { logger } from '../config/logger.js';
import { isDevMode } from '../middleware/dev-mode.js';

const router: Router = Router();

// Middleware to restrict dev routes
router.use((_req, res, next) => {
  if (!isDevMode()) {
    return res.status(403).json({
      status: 'error',
      message: 'Development endpoints are disabled',
      code: 'DEV_MODE_DISABLED',
    });
  }
  return next();
});

/**
 * POST /api/dev/test-generator
 * Quick test code generator with JSON snippet
 */
router.post('/test-generator', async (req: Request, res: Response) => {
  try {
    const { 
      elements = [], 
      framework = 'nextjs', 
      typescript = true,
      designTokens,
      name = 'TestComponent'
    } = req.body;

    logger.info({ elementCount: elements.length, framework }, '🧪 Testing generator');

    const generator = createCodeGenerator({
      framework,
      typescript,
      designTokens,
      useAbsoluteImports: true,
    });

    const code = await generator.generate({
      id: 'dev-test',
      name,
      version: 1,
      framework: 'next',

      elements,
      designTokens,
    });

    // Log to console for visual feedback
    console.log('\n' + '='.repeat(80));
    console.log('🎨 GENERATED CODE:');
    console.log('='.repeat(80));
    console.log(code);
    console.log('='.repeat(80) + '\n');

    res.json({
      status: 'success',
      data: {
        code,
        stats: {
          length: code.length,
          lines: code.split('\n').length,
          hasClientDirective: code.includes("'use client'"),
          framework,
          typescript,
        },
        console: 'Code printed to server console ✅',
      },
    });
  } catch (error: any) {
    logger.error({ 
      error,
      message: error?.message,
      stack: error?.stack,
      name: error?.name
    }, '❌ Generator test failed');
    res.status(500).json({
      status: 'error',
      message: error?.message || 'Failed to generate code',
      code: 'GENERATOR_TEST_FAILED',
      details: error?.stack,
    });
  }
});

/**
 * GET /api/dev/registry
 * List all registered components
 */
router.get('/registry', (_req: Request, res: Response) => {
  const components = componentRegistry.getAllComponents();
  
  res.json({
    status: 'success',
    data: {
      total: components.length,
      components: components.map(c => ({
        id: c.id,
        displayName: c.displayName,
        category: c.category,
        importPath: c.importPath,
        propsCount: c.props.length,
        version: c.version,
        tags: c.tags,
      })),
    },
  });
});

/**
 * GET /api/dev/system-info
 * Get system information for debugging
 */
router.get('/system-info', async (_req: Request, res: Response) => {
  const dbInfo = getConnectionInfo();
  const cacheHealthy = await cacheService.healthCheck();
  
  res.json({
    status: 'success',
    data: {
      environment: {
        NODE_ENV: process.env.NODE_ENV,
        DEV_MODE: process.env.DEV_MODE,
        PORT: process.env.PORT,
      },
      database: {
        ...dbInfo,
      },
      cache: {
        type: cacheService.constructor.name,
        health: cacheHealthy,
      },
      componentRegistry: {
        total: componentRegistry.getAllComponents().length,
      },
      server: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        nodeVersion: process.version,
      },
    },
  });
});

/**
 * POST /api/dev/cache/clear
 * Clear cache
 */
router.post('/cache/clear', async (_req: Request, res: Response) => {
  try {
    await cacheService.deletePattern('*');
    
    res.json({
      status: 'success',
      data: {
        message: 'Cache cleared successfully',
      },
    });
  } catch (error: any) {
    res.status(500).json({
      status: 'error',
      message: error.message,
    });
  }
});

/**
 * POST /api/dev/test-component
 * Test a specific PixelStack component
 */
router.post('/test-component', async (req: Request, res: Response) => {
  try {
    const { componentId, props = {} } = req.body;

    if (!componentId) {
      return res.status(400).json({
        status: 'error',
        message: 'componentId is required',
      });
    }

    const component = componentRegistry.getComponent(componentId);
    if (!component) {
      return res.status(404).json({
        status: 'error',
        message: `Component ${componentId} not found`,
      });
    }

    // Validate props
    const validation = componentRegistry.validateProps(componentId, props);

    // Generate test code
    const generator = createCodeGenerator({
      framework: 'nextjs',
      typescript: true,
      useAbsoluteImports: true,
    });

    const code = await generator.generate({
      id: `test-${componentId}`,
      name: `Test${componentId}`,
      version: 1,
      framework: 'next',

      elements: [
        {
          id: '1',
          type: componentId,
          attributes: props,
          children: [],
        },
      ],
    });

    console.log('\n' + '='.repeat(80));
    console.log(`🧪 TESTING: ${componentId}`);
    console.log('='.repeat(80));
    console.log(code);
    console.log('='.repeat(80) + '\n');

    return res.json({
      status: 'success',
      data: {
        component: {
          id: component.id,
          displayName: component.displayName,
          importPath: component.importPath,
        },
        validation,
        code,
        console: 'Code printed to server console ✅',
      },
    });
  } catch (error: any) {
    logger.error({ error }, '❌ Component test failed');
    return res.status(500).json({
      status: 'error',
      message: error.message,
    });
  }
});

export default router;
