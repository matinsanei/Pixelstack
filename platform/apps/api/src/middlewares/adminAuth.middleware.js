// This middleware should run after the main `authMiddleware`
export const adminAuthMiddleware = (req, res, next) => {
  // `authMiddleware` has already populated `req.user` from the token
  const userRoles = req.user?.roles || [];

  if (!userRoles.includes('admin')) {
    const error = new Error('Access denied. Admin privileges required.');
    error.statusCode = 403; // 403 Forbidden
    return next(error);
  }

  // If the user is an admin, proceed
  next();
};