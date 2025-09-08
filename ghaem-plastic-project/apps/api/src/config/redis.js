import { createClient } from 'redis';
import { logger } from '../utils/logger.js';
import { REDIS_URL } from './index.js'; // آدرس Redis را از فایل کانفیگ مرکزی می‌خوانیم

// ۱. یک کلاینت جدید Redis با استفاده از آدرس اتصال می‌سازیم
const redisClient = createClient({
  url: REDIS_URL
});

// ۲. به رویدادهای مختلف کلاینت گوش می‌دهیم تا از وضعیت اتصال باخبر باشیم
// این کار برای دیباگ کردن بسیار مفید است

redisClient.on('connect', () => {
  logger.info('Connecting to Redis server...');
});

redisClient.on('ready', () => {
  // از لاگر سفارشی شما برای نمایش پیام موفقیت استفاده می‌کنیم
  logger.success('✅ Successfully connected and ready to use Redis.');
});

redisClient.on('error', (err) => {
  logger.error('Redis connection error:', err);
});

redisClient.on('end', () => {
    logger.warn('Connection to Redis has been closed.');
});

// ۳. یک تابع ناشناس async می‌سازیم تا اتصال را برقرار کنیم
// این کار جلوی مسدود شدن بقیه برنامه را در صورت بروز مشکل در اتصال اولیه می‌گیرد
(async () => {
  try {
    await redisClient.connect();
  } catch (err) {
    logger.error('Could not establish an initial connection with Redis:', err);
  }
})();


// ۴. کلاینت متصل شده را export می‌کنیم تا در بقیه بخش‌های برنامه (مانند seo.controller.js) قابل استفاده باشد
export default redisClient;