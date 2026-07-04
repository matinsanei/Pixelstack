/**
 * Executive Overview Admin Routes (TypeScript)
 */

import express from 'express';
import * as executiveController from '../../controllers/admin/executive.controller.js';

const router = express.Router();

// Individual endpoints
router.get('/kpis', executiveController.getExecutiveKPIs);
router.get('/comparative', executiveController.getComparativeMetrics);
router.get('/alerts', executiveController.getPerformanceAlerts);
router.get('/revenue-breakdown', executiveController.getRevenueBreakdown);
router.get('/top-performers', executiveController.getTopPerformers);

// Combined dashboard endpoint
router.get('/dashboard', executiveController.getExecutiveDashboard);

export default router;
