// این میدلور باید *بعد* از authMiddleware عمومی اجرا شود
export const adminAuthMiddleware = (req, res, next) => {
  // authMiddleware قبلاً req.user را از توکن ساخته است
  const userRoles = req.user?.roles || [];

  if (!userRoles.includes('admin')) {
    const error = new Error('Access denied. Admin privileges required.');
    error.statusCode = 403; // 403 Forbidden
    return next(error);
  }

  // اگر کاربر ادمین بود، به مرحله بعد برو
  next();
};