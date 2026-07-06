/**
 * @fileoverview Preview Routes
 * @module routes/preview
 * 
 * Routes for component preview and hydration
 */

import { Router } from 'express';
import { previewController } from '../controllers/preview.controller.js';
import { authenticateApiKey } from '../middleware/auth.js';

const router: Router = Router();

// All preview routes require API key authentication
router.use(authenticateApiKey);

/**
 * GET /api/canvas/preview/:componentId
 * Get hydrated component preview
 * 
 * Query params:
 * - includeSaleor: boolean - Include Saleor product data
 * - includeStrapi: boolean - Include Strapi content data
 * - designTokens: JSON string - Override design tokens
 */
router.get('/:componentId', (req, res, next) => 
  previewController.getPreview(req, res, next)
);

/**
 * POST /api/canvas/preview/live
 * Generate live preview without saving
 * 
 * Body:
 * - elements: Element[] - Canvas elements
 * - designTokens?: DesignTokens - Design tokens
 * - framework?: string - Target framework
 * - typescript?: boolean - Use TypeScript
 */
router.post('/live', (req, res, next) => 
  previewController.generateLivePreview(req, res, next)
);

export default router;
