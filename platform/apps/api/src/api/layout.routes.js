import express from 'express';
import { getPageLayout, getProductLayout } from './layout.controller.js';

const router = express.Router();

router.get('/product/:productSlug', getProductLayout);
router.get('/:slug', getPageLayout);

export default router;
