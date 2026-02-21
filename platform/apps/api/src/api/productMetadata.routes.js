// File: apps/api/src/api/productMetadata.routes.js

import express from 'express';
import * as controller from './productMetadata.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../middlewares/adminAuth.middleware.js';

const router = express.Router();

// PATCH /:saleorId - update metadata for a specific product (Saleor ID)
router.patch('/:saleorId', authMiddleware, adminAuthMiddleware, controller.handleUpdateMetadata);

// POST /sync-from-saleor - trigger a full sync of products from Saleor (admin only)
router.post('/sync-from-saleor', authMiddleware, adminAuthMiddleware, controller.handleSyncProducts);

export default router;