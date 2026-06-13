// src/api/webhook.routes.js
import express from 'express';
import { saleorDb } from '../config/saleor-db.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

router.post('/refresh-products-view', async (req, res) => {
  try {
    await saleorDb.execute(
      `REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view`
    );
    logger.info('✅ Materialized view refreshed via webhook');
    res.sendStatus(200);
  } catch (error) {
    logger.error('❌ Failed to refresh view', error);
    res.sendStatus(500);
  }
});

export default router;