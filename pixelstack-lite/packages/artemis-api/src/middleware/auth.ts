/**
 * @fileoverview Authentication & Authorization Middleware
 * @module middleware/auth
 * 
 * API Key and JWT-based authentication for secure API access.
 */

import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticationError, AuthorizationError } from '../errors/AppError.js';
import { logger } from '../config/logger.js';
import { db } from '../db/connection.js';
import { apiKeys } from '../db/schema.js';
import { eq } from 'drizzle-orm';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      apiKey?: {
        id: string;
        name: string;
        permissions: string[];
        createdBy: string;
      };
      user?: {
        id: string;
        email?: string;
        roles?: string[];
      };
    }
  }
}

/**
 * API Key Authentication Middleware
 */
export async function authenticateApiKey(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get API key from header
    const apiKeyHeader = req.headers['x-api-key'] as string;

    if (!apiKeyHeader) {
      throw new AuthenticationError('API key required');
    }

    // Query database for API key
    const [keyRecord] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.key, apiKeyHeader))
      .limit(1);

    if (!keyRecord) {
      logger.warn({ apiKey: apiKeyHeader.slice(0, 8) + '...' }, 'Invalid API key attempt');
      throw new AuthenticationError('Invalid API key');
    }

    // Check if key is active
    if (!keyRecord.isActive) {
      throw new AuthenticationError('API key is inactive');
    }

    // Check if key is expired
    if (keyRecord.expiresAt && new Date(keyRecord.expiresAt) < new Date()) {
      throw new AuthenticationError('API key has expired');
    }

    // Update last used timestamp (async, don't await)
    db.update(apiKeys)
      .set({
        lastUsedAt: new Date(),
        requestCount: keyRecord.requestCount + 1,
      })
      .where(eq(apiKeys.id, keyRecord.id))
      .execute()
      .catch((error) => {
        logger.error({ error, keyId: keyRecord.id }, 'Failed to update API key usage');
      });

    // Attach API key info to request
    req.apiKey = {
      id: keyRecord.id,
      name: keyRecord.name,
      permissions: keyRecord.permissions || [],
      createdBy: keyRecord.createdBy,
    };

    logger.debug({ apiKeyId: keyRecord.id, apiKeyName: keyRecord.name }, 'API key authenticated');
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * JWT Authentication Middleware
 */
export function authenticateJWT(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AuthenticationError('JWT token required');
    }

    const token = authHeader.substring(7);

    // Verify JWT
    const secret = process.env.JWT_SECRET || 'your-secret-key';
    const decoded = jwt.verify(token, secret) as any;

    // Attach user info to request
    req.user = {
      id: decoded.sub || decoded.userId,
      email: decoded.email,
      roles: decoded.roles || [],
    };

    logger.debug({ userId: req.user.id }, 'JWT authenticated');
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      next(new AuthenticationError('Invalid JWT token'));
    } else if (error instanceof jwt.TokenExpiredError) {
      next(new AuthenticationError('JWT token expired'));
    } else {
      next(error);
    }
  }
}

/**
 * Combined authentication (API Key OR JWT)
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const apiKeyHeader = req.headers['x-api-key'];
  const authHeader = req.headers.authorization;

  if (apiKeyHeader) {
    // Use API Key authentication
    await authenticateApiKey(req, res, next);
  } else if (authHeader) {
    // Use JWT authentication
    authenticateJWT(req, res, next);
  } else {
    next(new AuthenticationError('Authentication required (API Key or JWT)'));
  }
}

/**
 * Permission check middleware factory
 */
export function requirePermission(...permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      // Check API key permissions
      if (req.apiKey) {
        const hasPermission = permissions.some((perm) =>
          req.apiKey!.permissions.includes(perm) ||
          req.apiKey!.permissions.includes('*') ||
          req.apiKey!.permissions.includes('admin')
        );

        if (!hasPermission) {
          throw new AuthorizationError(
            `Missing required permission: ${permissions.join(' or ')}`
          );
        }
      }

      // Check user roles
      if (req.user) {
        const hasRole = permissions.some((perm) =>
          req.user!.roles?.includes(perm) ||
          req.user!.roles?.includes('admin')
        );

        if (!hasRole) {
          throw new AuthorizationError(
            `Missing required role: ${permissions.join(' or ')}`
          );
        }
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Optional authentication (doesn't fail if not authenticated)
 */
export async function optionalAuthenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await authenticate(req, res, next);
  } catch (error) {
    // Ignore authentication errors, continue without auth
    next();
  }
}
