/**
 * @fileoverview Codegen API Routes
 * @module routes/codegen
 * 
 * RESTful routes for code generation and component management.
 */

import { Router } from 'express';
import { codegenController } from '../controllers/codegen.controller.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { conditionalAuth } from '../middleware/dev-mode.js';
import { codegenRateLimiter } from '../middleware/rateLimit.js';
import {
  GenerateCodeRequestSchema,
  SaveComponentSchema,
  CanvasStateSchema,
} from '../schemas/canvas.js';
import { z } from 'zod';

const router: Router = Router();

/**
 * POST /api/codegen/generate
 * Generate code from canvas state
 * DEV_MODE: Auth bypassed for rapid testing
 */
router.post(
  '/generate',
  conditionalAuth(authenticate),
  conditionalAuth(requirePermission('codegen:generate')),
  codegenRateLimiter as any,
  validate({ body: GenerateCodeRequestSchema }),
  asyncHandler(codegenController.generateCode.bind(codegenController))
);

/**
 * POST /api/codegen/components
 * Save component to vault
 */
router.post(
  '/components',
  authenticate,
  requirePermission('component:create'),
  validate({ body: SaveComponentSchema }),
  asyncHandler(codegenController.saveComponent.bind(codegenController))
);

/**
 * GET /api/codegen/components/:id
 * Get component by ID
 */
router.get(
  '/components/:id',
  authenticate,
  requirePermission('component:read'),
  validate({
    params: z.object({
      id: z.string().uuid(),
    }),
  }),
  asyncHandler(codegenController.getComponent.bind(codegenController))
);

/**
 * GET /api/codegen/components
 * List components with pagination
 */
router.get(
  '/components',
  authenticate,
  requirePermission('component:read'),
  validate({
    query: z.object({
      page: z.string().regex(/^\d+$/).optional(),
      limit: z.string().regex(/^\d+$/).optional(),
      framework: z.enum(['react', 'next', 'vue']).optional(),
      tags: z.string().optional(),
      isPublic: z.enum(['true', 'false']).optional(),
    }),
  }),
  asyncHandler(codegenController.listComponents.bind(codegenController))
);

/**
 * POST /api/codegen/components/:parentId/versions
 * Create new version of component
 */
router.post(
  '/components/:parentId/versions',
  authenticate,
  requirePermission('component:version'),
  validate({
    params: z.object({
      parentId: z.string().uuid(),
    }),
    body: z.object({
      canvasState: CanvasStateSchema,
      generatedCode: z.string().optional(),
      description: z.string().optional(),
      tags: z.array(z.string()).optional(),
    }),
  }),
  asyncHandler(codegenController.createVersion.bind(codegenController))
);

/**
 * POST /api/codegen/components/:name/rollback
 * Rollback component to specific version
 */
router.post(
  '/components/:name/rollback',
  authenticate,
  requirePermission('component:rollback'),
  validate({
    params: z.object({
      name: z.string().min(1),
    }),
    body: z.object({
      targetVersion: z.number().int().min(1),
    }),
  }),
  asyncHandler(codegenController.rollback.bind(codegenController))
);

export default router;
