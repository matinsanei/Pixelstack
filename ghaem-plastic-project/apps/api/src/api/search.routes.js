import express from 'express';
import * as searchController from './search.controller.js';

const router = express.Router();

//  مثال: GET /api/search/suggestions?q=ظرف
router.get('/suggestions', searchController.getSuggestions);

export default router;