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
// ✅ 1. میدلور جدید را ایمپورت کن
import { optionalAuthMiddleware } from '../middlewares/optionalAuth.middleware.js';

const router = express.Router();

// --- Public Route ---
// ✅ 2. از میدلور جدید در روت track استفاده کن
router.post('/track', optionalAuthMiddleware, handleTrackEvents);

// --- Protected Admin Routes ---
router.get('/summary/clicks', authMiddleware, adminAuthMiddleware, handleGetPageClickSummary);
router.get('/journey', authMiddleware, adminAuthMiddleware, handleGetUserJourney);
router.get('/popular-pages', authMiddleware, adminAuthMiddleware, handleGetPopularPages);

export default router;