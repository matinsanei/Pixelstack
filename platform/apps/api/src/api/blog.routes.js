// src/api/routes/blog.routes.js

import express from 'express';
import { getPosts, getPostBySlug, getDraftPostBySlug } from './blog.controller.js';
import { previewAuthMiddleware } from '../middleware/preview-auth.middleware.js';

const router = express.Router();

// Preview route (no cache, token-protected) — MUST be before cached route
router.get('/preview/:slug', previewAuthMiddleware, getDraftPostBySlug);

// Public blog endpoints
router.get('/', getPosts);
router.get('/:slug', getPostBySlug);

export default router;