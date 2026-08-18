import { Request, Response, NextFunction } from 'express';
import { logger } from './logger.js';
import { ApiError } from './ApiError.js';

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (res.headersSent) {
    return next(err as Error);
  }

  let error: ApiError;
  const raw = err as any;

  if (err instanceof ApiError) {
    error = err;
  } else {
    const statusCode = raw?.statusCode ?? (raw?.name === 'ValidationError' ? 400 : 500);
    error = new ApiError(statusCode, raw?.message ?? 'Something went wrong', raw?.errors ?? [], raw?.stack ?? '');
  }

  const response: Record<string, unknown> = {
    success: false,
    message: error.message,
    statusCode: error.statusCode,
    ...(error.errors.length > 0 && { errors: error.errors }),
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  };

  // Pass through machine-readable error codes and rate-limit cooldowns so the
  // frontend can translate the message and render an accurate countdown.
  if (raw?.code) response.code = raw.code;
  if (typeof raw?.retryAfter === 'number') response.retryAfter = raw.retryAfter;

  if (error.statusCode >= 500) {
    logger.error(`[ERROR] ${req.method} ${req.url}: ${error.message}`, error.stack);
  } else {
    logger.warn(`[WARN] ${req.method} ${req.url}: ${error.message}`);
  }

  res.status(error.statusCode).json(response);
};
