import { Request, Response, NextFunction } from 'express';
import * as tokenService from '../services/token.service.js';

/**
 * Tries to authenticate if a Bearer token is present.
 * If missing/invalid, the request continues as guest — no error thrown.
 */
export const optionalAuthMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1] ?? '';
    const secrets = {
      access: process.env.JWT_ACCESS_SECRET!,
      refresh: process.env.JWT_REFRESH_SECRET!,
    };

    if (!secrets.access || !secrets.refresh) {
      return next();
    }

    const payload = tokenService.verifyToken(token, false, secrets as unknown as { access: string; refresh: string });
    if (payload) req.user = payload;

    next();
  } catch {
    next(); // Treat expired/invalid tokens as guest
  }
};
