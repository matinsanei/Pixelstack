/**
 * @fileoverview Strapi Transformation Routes
 * @module routes/transform
 * 
 * Endpoints for transforming Strapi Dynamic Zones to Artemis Elements
 */

import { Router } from 'express';
import { z, type ZodError } from 'zod';
import { transformerService } from '../services/transformer.service.js';
import type { StrapiComponent } from '../types/transformer.js';
import type { Response } from 'express';

const router = Router();

/**
 * Handle Zod validation errors
 */
function handleValidationError(error: ZodError, res: Response): Response {
  const validationErrors: Record<string, string[]> = {};

  error.issues.forEach((issue) => {
    const path = issue.path.join('.');
    if (!validationErrors[path]) {
      validationErrors[path] = [];
    }
    validationErrors[path].push(issue.message);
  });

  return res.status(400).json({
    status: 'fail',
    message: 'Validation failed',
    data: { errors: validationErrors },
  });
}

/**
 * Success response helper
 */
function successResponse(data: unknown, message?: string) {
  return {
    status: 'success',
    data,
    ...(message && { message }),
    meta: {
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Request validation schema
 */
const TransformRequestSchema = z.object({
  components: z.array(z.record(z.any())).min(1),
  context: z.object({
    strapiBaseUrl: z.string().url().optional(),
    locale: z.string().optional(),
    designTokens: z.record(z.any()).optional(),
    metadata: z.record(z.any()).optional(),
  }).optional(),
  generateCode: z.boolean().optional(),
  codeOptions: z.object({
    typescript: z.boolean().optional(),
    framework: z.enum(['react', 'next', 'nextjs']).optional(),
    styleMethod: z.enum(['tailwind', 'css-modules', 'styled-components']).optional(),
    serverComponent: z.boolean().optional(),
  }).optional(),
});

/**
 * POST /api/transform/strapi
 * Transform Strapi Dynamic Zone to Artemis Elements
 * 
 * @body {components} - Array of Strapi Dynamic Zone components
 * @body {context} - Transformation context (baseUrl, locale, etc)
 * @body {generateCode} - Optional: generate code from elements
 * @body {codeOptions} - Optional: code generation options
 * 
 * @returns {elements, metadata, code?}
 */
router.post('/strapi', async (req, res, next) => {
  try {
    // Basic validation
    const { components, context, generateCode, codeOptions } = req.body;
    
    if (!components || !Array.isArray(components) || components.length === 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'components array is required and must not be empty',
      });
    }

    // Transform components
    if (generateCode) {
      // Transform + Generate code
      const result = await transformerService.transformAndGenerate(
        components as StrapiComponent[],
        context || {},
        codeOptions || {}
      );

      return res.json(
        successResponse(result, 'Transformation and code generation completed')
      );
    } else {
      // Transform only
      const result = transformerService.transform(
        components as StrapiComponent[],
        context || {}
      );

      return res.json(
        successResponse(result, 'Transformation completed')
      );
    }
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/transform/preview
 * Transform and generate preview snapshot
 * 
 * @body {components} - Strapi components
 * @body {context} - Transformation context
 * @body {ttl} - Optional: snapshot TTL in seconds (default: 3600)
 * 
 * @returns {snapshotId, previewUrl, elements}
 */
router.post('/preview', async (req, res, next) => {
  try {
    const { components, context, ttl = 3600 } = req.body;

    if (!components || !Array.isArray(components) || components.length === 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'components array is required',
      });
    }

    // Transform components
    const { elements, metadata } = transformerService.transform(
      components as StrapiComponent[],
      context || {}
    );

    // Generate snapshot ID
    const snapshotId = generateSnapshotId();

    // Store snapshot in cache
    const { getCacheService } = await import('../services/cache.service.js');
    const cache = await getCacheService();
    
    await cache.set(
      `snapshot:${snapshotId}`,
      JSON.stringify({ elements, context, metadata, createdAt: Date.now() }),
      ttl
    );

    // Generate preview URL
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const previewUrl = `${baseUrl}/preview/${snapshotId}`;

    return res.json(
      successResponse(
        {
          snapshotId,
          previewUrl,
          elements,
          metadata,
          expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
        },
        'Preview snapshot created'
      )
    );
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/transform/preview/:snapshotId
 * Retrieve preview snapshot
 * 
 * @param {snapshotId} - Snapshot ID
 * @returns {elements, context, metadata}
 */
router.get('/preview/:snapshotId', async (req, res, next) => {
  try {
    const { snapshotId } = req.params;

    if (!snapshotId || !/^[a-z0-9]{8,16}$/.test(snapshotId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid snapshot ID',
      });
    }

    const { getCacheService } = await import('../services/cache.service.js');
    const cache = await getCacheService();
    
    const snapshotData = await cache.get(`snapshot:${snapshotId}`);

    if (!snapshotData) {
      return res.status(404).json({
        success: false,
        message: 'Snapshot not found or expired',
      });
    }

    // Parse if string, otherwise use as-is (MockCache returns objects)
    const snapshot = typeof snapshotData === 'string' 
      ? JSON.parse(snapshotData) 
      : snapshotData;

    return res.json(
      successResponse(snapshot, 'Snapshot retrieved')
    );
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/transform/strategies
 * List registered transformation strategies
 * 
 * @returns {strategies[]}
 */
router.get('/strategies', async (_req, res) => {
  // Access private strategies map via reflection (dev only)
  const strategies = (transformerService as any).strategies;
  
  const strategyList = Array.from(strategies.entries()).map(([name, strategy]: [string, any]) => ({
    componentName: name,
    targetType: strategy.targetType,
  }));

  return res.json(
    successResponse(
      {
        strategies: strategyList,
        total: strategyList.length,
      },
      'Transformation strategies retrieved'
    )
  );
});

/**
 * Generate short random ID for snapshots
 */
function generateSnapshotId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 12; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

export default router;
