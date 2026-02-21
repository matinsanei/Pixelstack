import express from 'express';
import * as searchController from './search.controller.js';

const router = express.Router();

// Example: GET /api/search/suggestions?q=dish
router.get('/suggestions', searchController.getSuggestions);

export default router;