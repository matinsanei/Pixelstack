/**
 * @fileoverview Request Validation Middleware
 * @module middleware/validate
 * 
 * Validates request bodies, query params, and URL params using Zod schemas.
 */

import type { Request, Response, NextFunction } from 'express';
import type { ZodObject, ZodError, ZodRawShape } from 'zod';
import { ValidationError } from '../errors/AppError.js';

export interface ValidateOptions {
  body?: ZodObject<ZodRawShape>;
  query?: ZodObject<ZodRawShape>;
  params?: ZodObject<ZodRawShape>;
}

/**
 * Validation middleware factory
 */
export function validate(schemas: ValidateOptions) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (schemas.body) {
        req.body = await schemas.body.parseAsync(req.body) as any;
      }

      if (schemas.query) {
        req.query = await schemas.query.parseAsync(req.query) as any;
      }

      if (schemas.params) {
        req.params = await schemas.params.parseAsync(req.params) as any;
      }

      next();
    } catch (error) {
      if (error instanceof Error && 'issues' in error) {
        const zodError = error as ZodError;
        const validationErrors: Record<string, string[]> = {};

        zodError.issues.forEach((issue) => {
          const path = issue.path.join('.');
          if (!validationErrors[path]) {
            validationErrors[path] = [];
          }
          validationErrors[path].push(issue.message);
        });

        next(
          new ValidationError('Validation failed', {
            errors: validationErrors,
            details: zodError.issues,
          })
        );
      } else {
        next(error);
      }
    }
  };
}
