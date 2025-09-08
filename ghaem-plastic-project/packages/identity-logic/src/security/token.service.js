// مسیر: packages/identity-logic/src/security/token.service.js

import jwt from 'jsonwebtoken';
// ❌ این ایمپورت باید حذف شود چون پکیج مشترک نباید به کانفیگ پروژه خاصی وابسته باشد
// import { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } from '../config/index.js';

const ACCESS_TOKEN_EXPIRATION = '15m';
const REFRESH_TOKEN_EXPIRATION = '7d';

/**
 * ✅ تغییر: تابع حالا آبجکت سکرت‌ها را به عنوان آرگومان سوم دریافت می‌کند
 */
export const issueTokenPair = (payload, sessionId, secrets) => {
  // ✅ بررسی می‌کنیم که سکرت‌ها پاس داده شده باشند
  if (!secrets || !secrets.access || !secrets.refresh) {
    throw new Error('JWT secrets must be provided to issueTokenPair');
  }

  const tokenPayload = { ...payload, sid: sessionId };
  const accessToken = jwt.sign(tokenPayload, secrets.access, { expiresIn: ACCESS_TOKEN_EXPIRATION });
  const refreshToken = jwt.sign(tokenPayload, secrets.refresh, { expiresIn: REFRESH_TOKEN_EXPIRATION });

  return { accessToken, refreshToken };
};

/**
 * ✅ تغییر: تابع حالا آبجکت سکرت‌ها را به عنوان آرگومان سوم دریافت می‌کند
 */
export const verifyToken = (token, isRefreshToken = false, secrets) => {
  if (!secrets || !secrets.access || !secrets.refresh) {
    throw new Error('JWT secrets must be provided to verifyToken');
  }

  try {
    const secret = isRefreshToken ? secrets.refresh : secrets.access;
    return jwt.verify(token, secret);
  } catch (error) {
    return null;
  }
};