// src/api/webhooks.controller.js
import { saleorDb } from '../config/saleor-db.js';
import { logger } from '../utils/logger.js';

export const refreshProductView = async (req, res) => {
  try {
    // میتوانی در آینده شرط‌های امنیتی (امضا) اضافه کنی
    await saleorDb.execute(
      `REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view`
    );
    logger.info('✅ Materialized view refreshed via webhook');
    res.sendStatus(200);
  } catch (error) {
    logger.error('❌ Failed to refresh view', error);
    res.sendStatus(500);
  }
};