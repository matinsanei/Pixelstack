import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import { BadRequestError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

export const validateRequest = (req: Request, _res: Response, next: NextFunction): void => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => ({
      field: (err as any).path,
      message: err.msg,
    }));

    logger.warn(`Validation failed for ${req.method} ${req.originalUrl}`, {
      errors: errorMessages,
      ip: req.ip,
    });

    return next(new BadRequestError('Validation failed', errorMessages));
  }

  next();
};
