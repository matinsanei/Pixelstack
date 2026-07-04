/**
 * Customer Intelligence Admin Routes (TypeScript)
 */

import express from 'express';
import * as customerController from '../../controllers/admin/customer.controller.js';

const router = express.Router();

// Customer Intelligence Routes
router.get('/segments', customerController.getCustomerSegments);
router.get('/cohort', customerController.getCohortAnalysis);
router.get('/behavior', customerController.getBehaviorPatterns);
router.get('/lifetime-value', customerController.getLifetimeValue);
router.get('/churn', customerController.getChurnData);
router.get('/engagement', customerController.getEngagementMetrics);

// Combined dashboard endpoint
router.get('/dashboard', customerController.getCustomerDashboard);

export default router;
