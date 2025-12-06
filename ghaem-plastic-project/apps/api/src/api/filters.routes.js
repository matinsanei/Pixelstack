// مسیر: src/api/filters.routes.js

import express from 'express';
import * as filterController from './filters.controller.js';

const router = express.Router();

// GET /api/filters/metadata - دریافت metadata فیلترها
router.get('/metadata', filterController.getFiltersMetadata);

// POST /api/filters/metadata - اگه بخواهی از POST استفاده کنی (برای فیلتر custom)
router.post('/metadata', filterController.getFiltersMetadata);

export default router;