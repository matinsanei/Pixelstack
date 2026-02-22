// src/middlewares/profileCompletionAuth.middleware.js

import jwt from 'jsonwebtoken';
import { JWT_REFRESH_SECRET } from '../config/index.js';

// Middleware to validate a special-purpose token used for completing a user's profile.
// Requires a Bearer token that was signed with `action: 'complete-profile'` and a `userId`.
export const profileCompletionAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication token is required.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET);

    // Ensure this token is specifically for profile completion
    if (decoded.action !== 'complete-profile' || !decoded.userId) {
      return res.status(403).json({ message: 'Invalid token for this action.' });
    }

    // Attach userId to the request for downstream handlers
    req.user = { userId: decoded.userId };
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token is invalid or expired.' });
  }
};