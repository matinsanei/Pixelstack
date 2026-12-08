// src/api/routes/blog.routes.js

import express from 'express';
import { getPosts, getPostBySlug, getDraftPostBySlug } from './blog.controller.js';
import { previewAuthForRoute } from '../middleware/preview-auth.middleware.js';

const router = express.Router();

// Preview route (no cache, SIGNED preview) — MUST be before cached route.
// Collection is fixed to 'posts' by the route itself.
router.get('/preview/:slug', previewAuthForRoute('posts'), getDraftPostBySlug);

// Public blog endpoints
router.get('/', getPosts);
router.get('/:slug', getPostBySlug);

export default router;