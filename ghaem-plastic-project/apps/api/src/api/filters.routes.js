// مسیر: src/api/filters.routes.js

import express from 'express';
import * as filterController from './filters.controller.js';

const router = express.Router();

// تغییر: از router.get به router.post تغییر یافت
router.post('/metadata', filterController.getFiltersMetadata); // حالا این روت از نوع POST است

export default router;