/**
 * Financial Performance Admin Routes (TypeScript)
 */

import express from 'express';
import * as financialController from '../../controllers/admin/financial.controller.js';

const router = express.Router();

// Financial Performance Routes
router.get('/kpis', financialController.getFinancialKPIs);
router.get('/profit-margin', financialController.getProfitMargin);
router.get('/cash-flow', financialController.getCashFlow);
router.get('/expenses', financialController.getExpenseBreakdown);
router.get('/revenue-streams', financialController.getRevenueStreams);
router.get('/ratios', financialController.getFinancialRatios);

// Combined dashboard endpoint
router.get('/dashboard', financialController.getFinancialDashboard);

export default router;
