import { validationResult } from 'express-validator';
import { BadRequestError } from '../utils/customErrors.js';
import { logger } from '../utils/logger.js'; // ✅ لاگر شما را ایمپورت می‌کنیم

export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => ({
      field: err.path, // به جای param از path استفاده می‌کنیم که جدیدتر است
      message: err.msg,
    }));

    // ✅ از لاگر شما برای ثبت یک هشدار (Warning) استفاده می‌کنیم
    // این یک خطای سرور نیست، بلکه یک خطای ورودی از سمت کاربر است، پس warn مناسب‌تر است
    logger.warn(`Validation failed for ${req.method} ${req.originalUrl}`, {
      errors: errorMessages,
      ip: req.ip, // ثبت IP کاربر برای امنیت
    });

    // یک خطای BadRequestError می‌سازیم و آن را به errorHandler مرکزی پاس می‌دهیم
    // این کار باعث می‌شود تمام منطق پاسخ به خطا در یک جا (errorHandler.js) متمرکز بماند
    const error = new BadRequestError('Validation failed', errorMessages);
    return next(error);
  }

  // اگر هیچ خطایی وجود نداشت، به کنترلر بعدی برو
  next();
};