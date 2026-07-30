import express from 'express';
import * as controller from './recommendations.controller.js';

const router = express.Router();

router.get('/related/:productId', controller.getRelatedProducts);
router.get('/bundle/:productId', controller.getBundleProducts);
router.get('/suggestions', controller.getSuggestedProducts);

export default router;
