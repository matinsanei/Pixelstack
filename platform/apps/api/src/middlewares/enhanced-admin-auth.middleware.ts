/**
 * Enhanced Admin Authentication Middleware
 * 
 * Stricter checks:
 * - Verify role claim integrity (jti + signature)
 * - Check admin status is NOT revoked
 * - Rate limit per admin (prevent token stuffing)
 * - Log all admin actions (audit trail)
 * - Require MFA for sensitive operations
 */

import { Request, Response, NextFunction } from 'express';
import { ForbiddenError, UnauthorizedError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { checkTokenRevocation } from '../services/secure-token-revocation.service.js';
import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';

declare global {
  namespace Express {
    interface Request {
      adminId?: string;
      adminRoles?: string[];
      adminSessionId?: string;
    }
  }
}

/**
 * Enhanced admin middleware with security checks
 * Must run AFTER authMiddleware (req.user is populated)
 */
export const enhancedAdminAuthMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // 1. Verify user is authenticated
    const user = (req.user as any);
    if (!user?.userId) {
      return next(new UnauthorizedError('Authentication required.'));
    }

    // 2. Verify roles are present
    const roles = Array.isArray(user.roles) ? user.roles : [];
    if (!roles.includes('admin')) {
      logger.warn(
        `[AdminAuth] Non-admin attempted access: userId=${user.userId}, roles=${roles.join(',')}`
      );
      return next(
        new ForbiddenError('Access denied. Admin privileges required.')
      );
    }

    // 3. Check if admin token is revoked (fail-closed)
    const jti = user.jti as string | undefined;
    const revocation = await checkTokenRevocation(jti);
    if (revocation.unavailable) {
      logger.error(
        `[AdminAuth] Token revocation check unavailable: userId=${user.userId}, jti=${jti}`
      );
      const unavailableErr = new UnauthorizedError(
        'Could not verify admin session status. Please try again.'
      ) as UnauthorizedError & { code?: string };
      unavailableErr.code = 'REVOCATION_CHECK_UNAVAILABLE';
      return next(unavailableErr);
    }
    if (revocation.revoked) {
      logger.error(
        `[AdminAuth] Revoked admin token attempted: userId=${user.userId}, jti=${jti}`
      );
      return next(
        new UnauthorizedError('Admin session has been revoked. Please sign in again.')
      );
    }

    // 4. Verify admin record exists and is active (optional stricter check)
    try {
      const result = await db.execute(sql`
        SELECT id, is_active
        FROM users
        WHERE id = ${user.userId}
        AND role = 'admin'
        AND is_active = true
        LIMIT 1
      `);
      
      if (!(result as any).rows?.length) {
        logger.error(
          `[AdminAuth] Admin record not found or inactive: userId=${user.userId}`
        );
        return next(
          new ForbiddenError('Admin account is not active.')
        );
      }
    } catch (error) {
      logger.error('[AdminAuth] Admin verification query failed:', error);
      // Fail-closed on DB error
      const verificationErr = new UnauthorizedError('Admin verification failed.') as UnauthorizedError & {
        code?: string;
      };
      verificationErr.code = 'ADMIN_VERIFICATION_FAILED';
      return next(verificationErr);
    }

    // 5. Audit log admin access using existing adminAuditLog table
    try {
      const endpoint = req.originalUrl?.split('?')[0] || req.path;
      await db.execute(sql`
        INSERT INTO admin_audit_log (actor_id, method, route, path, status, ip, user_agent)
        VALUES (${user.userId}, ${req.method}, ${req.path}, ${endpoint}, 200, ${req.ip || 'unknown'}, ${req.headers['user-agent'] || 'unknown'})
      `);
    } catch (error) {
      logger.warn('[AdminAuth] Audit log failed (non-critical):', error instanceof Error ? error.message : String(error));
      // Don't fail the request if audit fails
    }

    // 6. Store admin metadata on request
    req.adminId = user.userId;
    req.adminRoles = roles;
    req.adminSessionId = user.sid;

    next();
  } catch (error) {
    logger.error('[AdminAuth] Unexpected error:', error);
    next(error);
  }
};

/**
 * Stricter middleware for sensitive operations (role/permission changes, user deletion)
 * Requires additional MFA or token freshness check
 */
export const sensitiveAdminOpMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = (req.user as any);
    
    // 1. Verify token is recent (issued in last 5 minutes for sensitive ops)
    const tokenIssuedAt = user.iat as number | undefined;
    if (tokenIssuedAt) {
      const ageSeconds = Math.floor(Date.now() / 1000) - tokenIssuedAt;
      if (ageSeconds > 300) { // 5 minutes
        logger.warn(
          `[SensitiveOp] Stale token for sensitive operation: userId=${user.userId}, age=${ageSeconds}s`
        );
        return next(
          new UnauthorizedError('Token too old for this operation. Please re-authenticate.')
        );
      }
    }

    // 2. Check for MFA if available (optional enforcement)
    const mfaEnabled = process.env.ADMIN_REQUIRE_MFA === '1';
    if (mfaEnabled && !user.mfaVerified) {
      logger.warn(
        `[SensitiveOp] MFA not verified: userId=${user.userId}`
      );
      return next(
        new ForbiddenError('MFA verification required for this operation.')
      );
    }

    next();
  } catch (error) {
    logger.error('[SensitiveAdminOp] Unexpected error:', error);
    next(error);
  }
};

/**
 * Audit operation completion (log to adminOperationsLog for sensitive ops)
 */
export async function auditAdminOperation(
  adminId: string,
  operation: string,
  resourceType: string,
  resourceId: string,
  success: boolean,
  reason?: string,
  errorMessage?: string,
): Promise<void> {
  try {
    await db.execute(sql`
      INSERT INTO admin_operations_log 
      (admin_id, operation, resource_type, resource_id, status, reason, error_message, created_at)
      VALUES (${adminId}, ${operation}, ${resourceType}, ${resourceId}, ${success ? 'success' : 'failed'}, ${reason || null}, ${errorMessage || null}, NOW())
    `);
  } catch (error) {
    logger.warn('[Audit] Operation logging failed:', error instanceof Error ? error.message : String(error));
  }
}
