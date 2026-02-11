/**
 * Validation Middleware using Zod
 * Validates request body, query, or params against a Zod schema
 */

import { z } from 'zod';
import { logger } from '../utils/logger.js';

/**
 * Validate middleware factory
 * @param {z.ZodSchema} schema - Zod schema to validate against
 * @param {string} source - Where to validate: 'body', 'query', or 'params'
 * @returns {Function} Express middleware
 */
export const validate = (schema, source = 'body') => {
  return async (req, res, next) => {
    try {
      const data = req[source];
      
      // Validate and parse data
      const validated = await schema.parseAsync(data);
      
      // Replace with validated data (removes extra fields, transforms types)
      req[source] = validated;
      
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        logger.warn(`Validation failed for ${req.method} ${req.path}:`, error.errors);
        
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: error.errors.map(err => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        });
      }
      
      // Pass other errors to error handler
      next(error);
    }
  };
};

/**
 * Validate body shorthand
 */
export const validateBody = (schema) => validate(schema, 'body');

/**
 * Validate query shorthand
 */
export const validateQuery = (schema) => validate(schema, 'query');

/**
 * Validate params shorthand
 */
export const validateParams = (schema) => validate(schema, 'params');
