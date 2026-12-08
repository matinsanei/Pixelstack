/**
 * Operations Command Center Admin Routes (TypeScript)
 */

import express from 'express';
import * as operationsController from '../../controllers/admin/operations.controller.js';

const router = express.Router();

// Individual endpoints
router.get('/kpis', operationsController.getOperationsKPIs);
router.get('/orders', operationsController.getRealtimeOrders);
router.get('/inventory-alerts', operationsController.getInventoryAlerts);
router.get('/system-health', operationsController.getSystemHealth);
router.get('/performance', operationsController.getPerformanceMetrics);
router.get('/team-activity', operationsController.getTeamActivity);

// Test endpoint for hot reload verification
router.get('/test', operationsController.getHotReloadTest);

// Combined dashboard endpoint
router.get('/dashboard', operationsController.getOperationsDashboard);

export default router;
