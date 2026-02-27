// File: apps/api/src/api/suggestions.routes.js

import express from 'express';
import { handleGetPersonalizedSuggestions } from './suggestions.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = express.Router();

// GET /for-me - returns personalized suggestions for the authenticated user
router.get('/for-me', authMiddleware, handleGetPersonalizedSuggestions);

export default router;