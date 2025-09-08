// مسیر: src/middlewares/optionalAuth.middleware.js

import * as tokenService from '@ghaem-plastic/identity-logic/security/token.service.js';

export const optionalAuthMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // ✅ تغییر اصلی اینجاست: اگر توکن وجود نداشت، بدون خطا به مرحله بعد برو
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(); 
    }

    const token = authHeader.split(' ')[1];
    const secrets = {
      access: process.env.JWT_ACCESS_SECRET,
      refresh: process.env.JWT_REFRESH_SECRET,
    };

    if (!secrets.access || !secrets.refresh) {
      // این یک خطای سرور است و باید لاگ شود، اما نباید جلوی کاربر مهمان را بگیرد
      console.error('Server configuration error: JWT secrets missing.');
      return next();
    }

    const payload = tokenService.verifyToken(token, false, secrets);

    // اگر توکن معتبر بود، کاربر را به req اضافه کن
    if (payload) {
      req.user = payload;
    }

    // در هر صورت به مرحله بعد برو
    next();

  } catch (error) {
    // اگر توکن نامعتبر یا منقضی بود، باز هم خطا نده و فقط به مرحله بعد برو
    // این اجازه می‌دهد که کاربری با توکن خراب، مثل یک کاربر مهمان رفتار کند
    next();
  }
};