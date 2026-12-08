import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_EMAIL_VERIFICATION_SECRET } from '../config/index.js';
import { UnauthorizedError, ForbiddenError } from '../utils/ApiError.js';
import { RequestContextStore } from '../core/request-context.js';

interface ProfileCompletionPayload extends jwt.JwtPayload {
  action: string;
  userId?: string;
  phone?: string;
  email?: string;
  shop?: string;
}

export const profileCompletionAuth = (req: Request, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Authentication token is required.'));
  }

  const token = authHeader.split(' ')[1] ?? '';

  try {
    const decoded = jwt.verify(token, JWT_EMAIL_VERIFICATION_SECRET! as string) as unknown as ProfileCompletionPayload;

    if (decoded.action !== 'complete-profile' || (!decoded.userId && !decoded.phone && !decoded.email)) {
      return next(new ForbiddenError('Invalid token for this action.'));
    }

    // Phase-1 multi-tenancy: the completion token is bound to the shop that
    // verified the OTP. Redeeming it on another shop is a hard 403 — this
    // closes the shop-A-token-on-shop-B hole (which would otherwise create
    // the account in the wrong tenant). Legacy tokens without a shop claim
    // are treated as 'default', same convention as auth.middleware.ts.
    const tokenShop = (typeof decoded.shop === 'string' && decoded.shop) || 'default';
    const requestShop = RequestContextStore.get().shopId || 'default';
    if (tokenShop !== requestShop) {
      return next(new ForbiddenError('Token was issued for a different shop.'));
    }

    req.user = { userId: decoded.userId, phone: decoded.phone, email: decoded.email };
    next();
  } catch {
    next(new UnauthorizedError('Token is invalid or expired.'));
  }
};
