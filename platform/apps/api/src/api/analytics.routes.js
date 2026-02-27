// src/api/analytics.routes.js
import express from 'express';
import {
  handleTrackEvents,
  handleGetPageClickSummary,
  handleGetUserJourney,
  handleGetPopularPages,
} from './analytics.controller.js';

import { authMiddleware } from '../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../middlewares/adminAuth.middleware.js';
// ✅ 1. Import the new middleware
import { optionalAuthMiddleware } from '../middlewares/optionalAuth.middleware.js';

const router = express.Router();

// Health check
router.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// --- Public Route ---
// ✅ 2. Use the new middleware on the /track route
router.post('/track', optionalAuthMiddleware, handleTrackEvents);

// --- Protected Admin Routes ---
router.get('/summary/clicks', authMiddleware, adminAuthMiddleware, handleGetPageClickSummary);
router.get('/journey', authMiddleware, adminAuthMiddleware, handleGetUserJourney);
router.get('/popular-pages', authMiddleware, adminAuthMiddleware, handleGetPopularPages);

export default router;