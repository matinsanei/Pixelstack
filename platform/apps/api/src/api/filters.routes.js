import express from 'express';
import { getFiltersMetadata } from './filters.controller.js';

const router = express.Router();

router.get('/metadata', getFiltersMetadata);
router.post('/metadata', getFiltersMetadata);

export default router;   // 👈 این خط حیاتی