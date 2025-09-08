// src/api/routes/blog.routes.js

import express from 'express';
import { getPosts, getPostBySlug } from './blog.controller.js';

const router = express.Router();

//  GET /api/blog  ->  لیست تمام مقالات
router.get('/blog', getPosts);

//  GET /api/blog/some-slug  ->  یک مقاله خاص
router.get('/blog/:slug', getPostBySlug);

export default router;