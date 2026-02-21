// src/api/routes/blog.routes.js

import express from 'express';
import { getPosts, getPostBySlug } from './blog.controller.js';

const router = express.Router();

// Public blog endpoints — human-friendly notes:
// GET /api/blog        -> returns a list of all blog posts
router.get('/blog', getPosts);

// GET /api/blog/:slug  -> returns a single blog post identified by its slug
router.get('/blog/:slug', getPostBySlug);

export default router;