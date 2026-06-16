
import { Request, Response, NextFunction } from 'express';
import * as tokenService from '../services/token.service.js';
import { UnauthorizedError, InternalServerError } from '../utils/ApiError.js';

declare global {
  namespace Express {
    interface Request {
      user?: Record<string, any>;
      guestId?: string;
    }
  }
}

export const authMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return next(new UnauthorizedError('Authentication token is required.'));
    }

    const token = authHeader.split(' ')[1] ?? '';
    const secrets = {
      access: process.env.JWT_ACCESS_SECRET!,
      refresh: process.env.JWT_REFRESH_SECRET!,
    };

    if (!secrets.access || !secrets.refresh) {
      return next(new InternalServerError('Server configuration error: JWT secrets missing.'));
    }

    const payload = tokenService.verifyToken(token, false, secrets as unknown as { access: string; refresh: string });
    req.user = payload;
    next();
  } catch (error) {
    if (error instanceof Error && /token has expired/i.test(error.message)) {
      return next(new UnauthorizedError('Token has expired'));
    }
    next(error);
  }
};
