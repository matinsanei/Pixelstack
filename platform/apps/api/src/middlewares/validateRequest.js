import { validationResult } from 'express-validator';
import { BadRequestError } from '../utils/customErrors.js';
import { logger } from '../utils/logger.js'; // Import your logger

export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => ({
      field: err.path, // use `path` instead of `param` (newer)
      message: err.msg,
    }));

    // Use the logger to record a warning
    // This is a client input error, not a server error, so `warn` is appropriate
    logger.warn(`Validation failed for ${req.method} ${req.originalUrl}`, {
      errors: errorMessages,
      ip: req.ip, // Record user's IP for security/auditing
    });

    // Create a BadRequestError and pass it to the central error handler
    // This keeps all error response logic centralized in `errorHandler.js`
    const error = new BadRequestError('Validation failed', errorMessages);
    return next(error);
  }

  // If no validation errors, proceed to the next controller
  next();
};