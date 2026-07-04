// src/services/personalization.service.js
import { logger } from '../utils/logger.js';

/**
 * یک پلن ساده برای پیشنهادات کاربر برمی‌گرداند.
 * در آینده می‌تواند بر اساس تاریخچه کاربر (از PostgreSQL) پیچیده‌تر شود.
 * @param {string} userId - شناسه کاربر
 * @returns {Promise<object>} - برنامه پیشنهاد
 */
export const getSuggestionsForUser = async (userId) => {
  // TODO: بعد از راه‌اندازی کامل دیتابیس کاربران، می‌توان این منطق را به پروفایل علاقه‌مندی واقعی متصل کرد.
  logger.info(`[Personalization] Generating suggestion plan for user: ${userId}`);
  return { type: 'newest_products' };
};