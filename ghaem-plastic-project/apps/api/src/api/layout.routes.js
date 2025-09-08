import express from 'express';
import { getPageLayout } from './layout.controller.js';

const router = express.Router();

// این روت درخواست‌ها مثل /api/layout/homepage را مدیریت می‌کند
router.get('/:slug', getPageLayout);

export default router;
