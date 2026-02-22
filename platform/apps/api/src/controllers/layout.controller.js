// این فایل مسئول دریافت درخواست و ارسال پاسخ است

// مهم: مطمئن شو که فایل layout.service.js رو ایمپورت می‌کنه
import { fetchPageLayout } from '../services/layout.service.js';
import { logger } from '../utils/logger.js';

export const getPageLayout = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const visitorId = req.query.visitorId || req.headers['x-visitor-id'] || null;
    const layout = await fetchPageLayout(slug, visitorId);
    res.status(200).json(layout);
  } catch (error) {
    // لاگ کردن خطا و ارسال به errorHandler عمومی
    logger.error(`Error in getPageLayout controller for slug: ${req.params.slug}`, {
      message: error.message,
      stack: error.stack
    });
    next(error);
  }
};
