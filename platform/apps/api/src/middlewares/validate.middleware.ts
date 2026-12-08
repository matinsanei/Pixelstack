import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

type Source = 'body' | 'query' | 'params';

/**
 * Zod-based validation middleware factory.
 * Validates req[source] against the schema and replaces it with the parsed (sanitized) value.
 */
export const validate = (schema: z.ZodTypeAny, source: Source = 'body') => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req[source] = await schema.parseAsync(req[source]);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        logger.warn(`Validation failed for ${req.method} ${req.path}:`, error.errors);
        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message,
            code: e.code,
          })),
        });
        return;
      }
      next(error);
    }
  };
};

export const validateBody = (schema: z.ZodTypeAny) => validate(schema, 'body');
export const validateQuery = (schema: z.ZodTypeAny) => validate(schema, 'query');
export const validateParams = (schema: z.ZodTypeAny) => validate(schema, 'params');
