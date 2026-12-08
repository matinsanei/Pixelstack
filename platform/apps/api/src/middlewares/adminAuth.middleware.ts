import { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../utils/ApiError.js';

/** Must run AFTER authMiddleware (req.user must already be populated) */
export const adminAuthMiddleware = (req: Request, _res: Response, next: NextFunction): void => {
  const roles: string[] = req.user?.roles ?? [];

  if (!roles.includes('admin')) {
    return next(new ForbiddenError('Access denied. Admin privileges required.'));
  }

  next();
};
