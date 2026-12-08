/**
 * Metrics & Monitoring Routes
 */

import express from 'express';
import { 
  getPerformanceMetrics, 
  exportPrometheusMetrics,
  getDetailedHealth 
} from '../controllers/metrics.controller.js';

const router = express.Router();

// Detailed health check with metrics
router.get('/health', getDetailedHealth);

// Performance metrics (JSON)
router.get('/performance', getPerformanceMetrics);

// Prometheus metrics endpoint
router.get('/prometheus', exportPrometheusMetrics);

export default router;
