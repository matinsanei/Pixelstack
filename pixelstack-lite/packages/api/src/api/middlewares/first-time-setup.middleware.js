import { eq, sql } from 'drizzle-orm';
import { db } from '../../config/drizzle.js';
import { users } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';

/**
 * Middleware to check if first-time setup is needed.
 * Allows first-admin endpoint and system endpoints through.
 * Blocks other auth/admin endpoints if no admin exists.
 */
export const checkFirstTimeSetup = async (req, res, next) => {
  try {
    // Always allow these paths
    if (req.path === '/api/auth/first-admin') return next();
    if (req.path.startsWith('/api/system/')) return next();
    if (req.path === '/api/health') return next();
    if (req.path === '/health') return next();
    if (req.path === '/metrics') return next();

    // Allow login/register so users can sign in after setup
    if (req.path === '/api/auth/login' || req.path === '/api/auth/register') return next();

    // Allow the setup status check
    if (req.path === '/api/auth/setup/status') return next();

    // Check if any admin exists
    const adminCount = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);

    if (adminCount.length === 0) {
      // Block admin/dashboard/protected endpoints until first admin is created
      if (
        req.path.startsWith('/api/admin/') ||
        req.path.startsWith('/api/dashboard/') ||
        req.path.startsWith('/api/docker/') ||
        req.path.startsWith('/api/cache/') ||
        req.path.startsWith('/api/db/') ||
        req.path.startsWith('/internal/')
      ) {
        return res.status(403).json({
          success: false,
          error: 'First-time setup required. Please create an admin account first.',
          redirectTo: '/first-admin',
          setupRequired: true,
        });
      }
    }

    next();
  } catch (error) {
    logger.error('[FirstTimeSetup] Error checking setup:', error);
    next(error);
  }
};

/**
 * GET /api/system/first-time-setup
 * Returns whether first-time setup is needed.
 */
export const getFirstTimeSetupStatus = async (req, res) => {
  try {
    const adminCount = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);

    res.json({
      success: true,
      setupRequired: adminCount.length === 0,
      hasAdmin: adminCount.length > 0,
    });
  } catch (error) {
    logger.error('[FirstTimeSetup] Error getting setup status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to check setup status',
    });
  }
};
