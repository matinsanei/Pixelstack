import express from 'express';
import * as searchController from './search.controller.js';
import { cacheMiddleware } from '../middleware/cache.middleware.js';

const router = express.Router();

// Search suggestions — 1 min TTL (query-based key variation)
router.get('/suggestions',
  cacheMiddleware({ ttl: 60, keyPrefix: 'search:suggestions' }),
  searchController.getSuggestions
);

export default router;
