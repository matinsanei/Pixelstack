import { logger } from './logger.js';
import { ApiError } from './ApiError.js';

export const errorHandler = (err, req, res, next) => {
  // If headers are already sent, delegate to the default Express error handler
  if (res.headersSent) {
    return next(err);
  }

  let error = err;

  // If it's not an instance of ApiError, it's an unexpected error
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
    const message = error.message || 'Something went wrong on the server';
    
    // Handle Zod or custom validation error formats if necessary
    const errors = error.errors || [];
    
    error = new ApiError(statusCode, message, errors, err.stack);
  }

  // Response mapping
  const response = {
    success: false,
    message: error.message,
    statusCode: error.statusCode,
    errors: error.errors,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  };

  // Log only the important stuff for operational errors
  if (error.statusCode >= 500) {
    logger.error(`[ERROR] ${req.method} ${req.url}: ${error.message}`);
    logger.error(error.stack);
  } else {
    logger.warn(`[WARN] ${req.method} ${req.url}: ${error.message}`);
  }

  res.status(error.statusCode).json(response);
};