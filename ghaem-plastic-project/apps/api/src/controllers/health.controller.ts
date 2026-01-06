/**
 * Health Check Controller
 * Purpose: نمایش وضعیت سلامت سیستم و database
 */

import { Request, Response } from 'express';
import { checkDatabaseHealth } from '../config/drizzle.js';
import { checkAllPoolsHealth } from '../config/database-pool.js';
import { logger } from '../utils/logger.js';

/**
 * Basic health check
 */
export async function healthCheck(req: Request, res: Response) {
  try {
    const dbHealth = await checkDatabaseHealth();
    
    if (!dbHealth.healthy) {
      return res.status(503).json({
        status: 'unhealthy',
        message: 'Database connection failed',
        database: dbHealth,
        timestamp: new Date().toISOString(),
      });
    }
    
    res.json({
      status: 'healthy',
      message: 'API is running',
      database: dbHealth,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      status: 'unhealthy',
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Detailed health check (با اطلاعات بیشتر)
 */
export async function detailedHealthCheck(req: Request, res: Response) {
  try {
    const [dbHealth, allPoolsHealth] = await Promise.all([
      checkDatabaseHealth(),
      checkAllPoolsHealth(),
    ]);
    
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    const overallHealthy = dbHealth.healthy && 
                          allPoolsHealth.every(p => p.healthy);
    
    res.status(overallHealthy ? 200 : 503).json({
      status: overallHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      
      // Database Health
      database: {
        primary: dbHealth,
        pools: allPoolsHealth,
      },
      
      // System Health
      system: {
        uptime: process.uptime(),
        memory: {
          rss: `${Math.round(memoryUsage.rss / 1024 / 1024)}MB`,
          heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
          heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`,
          external: `${Math.round(memoryUsage.external / 1024 / 1024)}MB`,
        },
        cpu: {
          user: `${Math.round(cpuUsage.user / 1000)}ms`,
          system: `${Math.round(cpuUsage.system / 1000)}ms`,
        },
        node: process.version,
        platform: process.platform,
        pid: process.pid,
      },
      
      // Environment
      environment: {
        nodeEnv: process.env.NODE_ENV,
        port: process.env.PORT,
      },
    });
  } catch (error) {
    logger.error('Detailed health check failed:', error);
    res.status(503).json({
      status: 'unhealthy',
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Readiness probe (برای Kubernetes)
 */
export async function readinessCheck(req: Request, res: Response) {
  try {
    const dbHealth = await checkDatabaseHealth();
    
    if (dbHealth.healthy) {
      res.status(200).send('Ready');
    } else {
      res.status(503).send('Not Ready');
    }
  } catch (error) {
    res.status(503).send('Not Ready');
  }
}

/**
 * Liveness probe (برای Kubernetes)
 */
export async function livenessCheck(req: Request, res: Response) {
  res.status(200).send('Alive');
}

export default {
  healthCheck,
  detailedHealthCheck,
  readinessCheck,
  livenessCheck,
};
