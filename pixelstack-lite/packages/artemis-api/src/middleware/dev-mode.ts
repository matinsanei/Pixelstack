/**
 * @fileoverview Development Mode Middleware
 * @module middleware/dev-mode
 * 
 * Bypass authentication in development mode for rapid testing
 */

import type { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.js';

/**
 * Check if DEV_MODE is enabled
 */
export function isDevMode(): boolean {
  return process.env.DEV_MODE === 'true' || process.env.NODE_ENV === 'development';
}

/**
 * Development mode auth bypass middleware
 * Skips API Key and JWT verification when DEV_MODE=true
 */
export function devModeBypass(req: Request, _res: Response, next: NextFunction): void {
  if (isDevMode()) {
    // Mock authenticated user for dev mode
    (req as any).user = {
      id: 'dev-user',
      email: 'dev@pixelstack.local',
      permissions: ['*'], // All permissions in dev mode
    };
    
    (req as any).apiKey = {
      id: 'dev-api-key',
      name: 'Development Key',
      permissions: ['*'],
    };
    
    logger.debug({ path: req.path }, '🔓 DEV_MODE: Authentication bypassed');
    next();
    return;
  }
  
  // Not in dev mode, proceed to normal auth
  next();
}

/**
 * Conditional auth wrapper
 * Uses dev bypass if enabled, otherwise uses provided auth middleware
 */
export function conditionalAuth(authMiddleware: (req: Request, res: Response, next: NextFunction) => void) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (isDevMode()) {
      devModeBypass(req, res, next);
      next();
    } else {
      authMiddleware(req, res, next);
    }
  };
}

/**
 * Dev mode indicator middleware
 * Adds X-Dev-Mode header to responses
 */
export function devModeIndicator(_req: Request, res: Response, next: NextFunction): void {
  if (isDevMode()) {
    res.setHeader('X-Dev-Mode', 'enabled');
    res.setHeader('X-Auth-Bypass', 'true');
  }
  next();
}
