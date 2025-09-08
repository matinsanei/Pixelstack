// src/middlewares/rateLimit.middleware.js
import rateLimit from 'express-rate-limit';

// یک پیام خطای عمومی
const standardLimitMessage = {
    success: false,
    message: 'تعداد درخواست‌های شما از این IP بیش از حد مجاز است. لطفاً بعداً تلاش کنید.'
};

/**
 * محدودکننده برای اندپوینت‌های حساس مثل لاگین و تایید کد.
 * اجازه ۵ درخواست در هر ۱۵ دقیقه از یک IP.
 */
export const strictLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 requests
    message: standardLimitMessage,
    standardHeaders: true, // هدرهای استاندارد RateLimit را به پاسخ اضافه می‌کند
    legacyHeaders: false,
});

/**
 * محدودکننده برای اندپوینت‌های ارسال کد (پیامک یا ایمیل) برای جلوگیری از اسپم.
 * اجازه ۳ درخواست در هر ۱ ساعت از یک IP.
 */
export const codeRequestLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3,
    message: {
        success: false,
        message: 'تعداد درخواست‌های ارسال کد بیش از حد مجاز است. لطفاً یک ساعت دیگر تلاش کنید.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});