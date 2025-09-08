// src/middlewares/profileCompletionAuth.middleware.js

import jwt from 'jsonwebtoken';
import { JWT_REFRESH_SECRET } from '../config/index.js';

export const profileCompletionAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication token is required.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET);

    // چک می‌کنیم که این توکن مخصوص تکمیل پروفایل باشد
    if (decoded.action !== 'complete-profile' || !decoded.userId) {
      return res.status(403).json({ message: 'Invalid token for this action.' });
    }

    req.user = { userId: decoded.userId }; // userId را به درخواست اضافه می‌کنیم
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token is invalid or expired.' });
  }
};