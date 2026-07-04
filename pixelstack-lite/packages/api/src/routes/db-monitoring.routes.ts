/**
 * Database Monitoring Routes
 * Enterprise-grade performance monitoring & query analysis
 */

import express from 'express';
import { getPoolStats, getDatabaseHealth } from '../controllers/db-monitoring.controller.js';
import { 
  getSlowQueries, 
  getIndexUsage, 
  getTableStats,
  explainQuery,
  getCacheStats,
  refreshMaterializedViews 
} from '../controllers/query-analyzer.controller.js';

const router = express.Router();

// Health & Pool Monitoring
router.get('/health', getDatabaseHealth);
router.get('/pool-stats', getPoolStats);

// Query Performance Analysis
router.get('/slow-queries', getSlowQueries);
router.get('/index-usage', getIndexUsage);
router.get('/table-stats', getTableStats);
router.get('/cache-stats', getCacheStats);
router.post('/explain', explainQuery);

// Materialized Views Management
router.post('/refresh-views', refreshMaterializedViews);

export default router;
