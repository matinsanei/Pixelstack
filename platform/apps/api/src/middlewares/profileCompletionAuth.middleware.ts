import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_EMAIL_VERIFICATION_SECRET } from '../config/index.js';
import { UnauthorizedError, ForbiddenError } from '../utils/ApiError.js';

interface ProfileCompletionPayload extends jwt.JwtPayload {
  action: string;
  userId?: string;
  phone?: string;
}

export const profileCompletionAuth = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Authentication token is required.'));
  }

  const token = authHeader.split(' ')[1] ?? '';

  try {
    const decoded = jwt.verify(token, JWT_EMAIL_VERIFICATION_SECRET! as string) as unknown as ProfileCompletionPayload;

    if (decoded.action !== 'complete-profile' || (!decoded.userId && !decoded.phone)) {
      return next(new ForbiddenError('Invalid token for this action.'));
    }

    req.user = { userId: decoded.userId, phone: decoded.phone };
    next();
  } catch {
    next(new UnauthorizedError('Token is invalid or expired.'));
  }
};
