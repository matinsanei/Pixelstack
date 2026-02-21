// File: src/api/filters.routes.js

import express from 'express';
import * as filterController from './filters.controller.js';

const router = express.Router();

// GET /api/filters/metadata - return filters metadata
router.get('/metadata', filterController.getFiltersMetadata);

// POST /api/filters/metadata - same endpoint via POST (useful for complex/custom filter payloads)
router.post('/metadata', filterController.getFiltersMetadata);

export default router;