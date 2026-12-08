/**
 * Circuit Breaker Monitoring Routes
 * Purpose: Monitor circuit breaker states and manually control them
 */

import { Router, Request, Response, NextFunction } from 'express';
import { getAllCircuitBreakerStats } from '../services/circuit-breaker.service.js';
import { getSaleorCircuitStats, checkSaleorHealth } from '../services/saleor-wrapper.service.js';

const router = Router();

function getCircuitBreakerByName(
  name: string,
  module: typeof import('../services/circuit-breaker.service.js')
) {
  switch (name) {
    case 'saleor':
      return module.saleorCircuitBreaker;
    case 'saleor-graphql':
      return module.saleorGraphqlBreaker;
    case 'strapi':
    case 'payload':
      return module.payloadCircuitBreaker;
    case 'payment':
      return module.paymentCircuitBreaker;
    case 'storage':
      return module.storageCircuitBreaker;
    case 'sms':
      return module.smsCircuitBreaker;
    case 'email':
      return module.emailCircuitBreaker;
    case 'google-oauth':
      return module.googleOAuthBreaker;
    case 'lldap':
      return module.lldapBreaker;
    default:
      return undefined;
  }
}

/**
 * GET /api/circuit-breakers
 * Get all circuit breaker states
 */
router.get('/', (_req: Request, res: Response) => {
  const stats = getAllCircuitBreakerStats();
  
  res.json({
    success: true,
    data: {
      circuitBreakers: stats,
      summary: {
        total: Object.keys(stats).length,
        open: Object.values(stats).filter(s => s.state === 'OPEN').length,
        closed: Object.values(stats).filter(s => s.state === 'CLOSED').length,
        halfOpen: Object.values(stats).filter(s => s.state === 'HALF_OPEN').length,
      },
    },
  });
});

/**
 * GET /api/circuit-breakers/saleor
 * Get Saleor circuit breaker detailed stats
 */
router.get('/saleor', async (_req: Request, res: Response) => {
  const stats = getSaleorCircuitStats();
  const health = await checkSaleorHealth();
  
  res.json({
    success: true,
    data: {
      ...stats,
      isHealthy: health,
      recommendation: stats.state === 'OPEN' 
        ? 'Saleor service is down. Requests are being rejected to prevent cascade failures.'
        : stats.state === 'HALF_OPEN'
        ? 'Testing Saleor recovery. Limited requests are being allowed.'
        : 'Saleor service is healthy.',
    },
  });
});

/**
 * POST /api/circuit-breakers/:name/force-open
 * Manually open a circuit breaker (admin only)
 */
router.post('/:name/force-open', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name } = req.params as { name: string };
    const module = await import('../services/circuit-breaker.service.js');
    const breaker = getCircuitBreakerByName(name, module);

    if (!breaker) {
      res.status(404).json({
        success: false,
        error: `Circuit breaker '${name}' not found`,
      });
      return;
    }

    breaker.forceOpen();

    res.json({
      success: true,
      message: `Circuit breaker '${name}' manually opened`,
      state: breaker.getStats(),
    });
    return;
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/circuit-breakers/:name/force-close
 * Manually close a circuit breaker (admin only)
 */
router.post('/:name/force-close', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name } = req.params as { name: string };
    const module = await import('../services/circuit-breaker.service.js');
    const breaker = getCircuitBreakerByName(name, module);

    if (!breaker) {
      res.status(404).json({
        success: false,
        error: `Circuit breaker '${name}' not found`,
      });
      return;
    }

    breaker.forceClose();

    res.json({
      success: true,
      message: `Circuit breaker '${name}' manually closed`,
      state: breaker.getStats(),
    });
    return;
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/circuit-breakers/:name/reset
 * Reset circuit breaker stats (admin only)
 */
router.post('/:name/reset', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name } = req.params as { name: string };
    const module = await import('../services/circuit-breaker.service.js');
    const breaker = getCircuitBreakerByName(name, module);

    if (!breaker) {
      res.status(404).json({
        success: false,
        error: `Circuit breaker '${name}' not found`,
      });
      return;
    }

    breaker.reset();

    res.json({
      success: true,
      message: `Circuit breaker '${name}' reset`,
      state: breaker.getStats(),
    });
    return;
  } catch (error) {
    next(error);
  }
});

export default router;
