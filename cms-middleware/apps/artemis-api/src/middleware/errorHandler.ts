/**
 * @fileoverview Global Error Handler Middleware
 * @module middleware/errorHandler
 * 
 * Centralized error handling with structured logging and JSend responses.
 * Handles both operational and programming errors with proper sanitization.
 */

import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError.js';
import { sendError } from '../utils/response.js';
import { logger } from '../config/logger.js';

/**
 * Async handler wrapper to catch errors in async route handlers
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Global error handling middleware
 */
export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Default error properties
  let statusCode = 500;
  let message = 'Internal server error';
  let code: string | undefined;
  let data: Record<string, unknown> | undefined;
  let isOperational = false;

  // Handle AppError instances
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
    data = err.metadata;
    isOperational = err.isOperational;
  }

  // Log error with context
  const errorContext = {
    error: {
      name: err.name,
      message: err.message,
      code,
      statusCode,
      isOperational,
      stack: err.stack,
    },
    request: {
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    },
    timestamp: new Date().toISOString(),
  };

  if (isOperational) {
    logger.warn(errorContext, 'Operational error occurred');
  } else {
    logger.error(errorContext, 'Programming error occurred');
  }

  // Don't expose internal error details in production for non-operational errors
  if (!isOperational && process.env.NODE_ENV === 'production') {
    message = 'Internal server error';
    code = 'INTERNAL_ERROR';
    data = undefined;
  }

  // Send error response
  sendError(
    res,
    message,
    statusCode,
    code,
    data,
    process.env.NODE_ENV === 'development' ? err.stack : undefined
  );
}

/**
 * Handle 404 Not Found
 */
export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  const error = new AppError(
    `Route ${req.method} ${req.originalUrl} not found`,
    404,
    true,
    'ROUTE_NOT_FOUND'
  );
  next(error);
}

/**
 * Handle uncaught exceptions
 */
export function setupUncaughtExceptionHandlers(): void {
  process.on('uncaughtException', (error: Error) => {
    logger.fatal(
      {
        error: {
          name: error.name,
          message: error.message,
          stack: error.stack,
        },
      },
      'Uncaught Exception - Shutting down gracefully'
    );

    // Give some time for logs to flush
    setTimeout(() => {
      process.exit(1);
    }, 1000);
  });

  process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
    logger.fatal(
      {
        reason,
        promise,
      },
      'Unhandled Promise Rejection - Shutting down gracefully'
    );

    // Give some time for logs to flush
    setTimeout(() => {
      process.exit(1);
    }, 1000);
  });
}
