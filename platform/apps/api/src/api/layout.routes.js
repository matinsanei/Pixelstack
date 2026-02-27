import express from 'express';
import { getPageLayout } from './layout.controller.js';

const router = express.Router();

// Route for page layouts, e.g. GET /api/layout/homepage
router.get('/:slug', getPageLayout);

export default router;
