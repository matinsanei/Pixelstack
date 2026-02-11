/**
 * Sales Analytics Admin Routes (TypeScript)
 */

import express from 'express';
import * as salesController from '../../controllers/admin/sales.controller.js';

const router = express.Router();

// Individual endpoints
router.get('/kpis', salesController.getSalesKPIs);
router.get('/revenue', salesController.getRevenueData);
router.get('/funnel', salesController.getSalesFunnelData);
router.get('/top-products', salesController.getTopProducts);
router.get('/regional', salesController.getRegionalPerformance);

// Combined dashboard endpoint
router.get('/dashboard', salesController.getSalesDashboard);

export default router;
