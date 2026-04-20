/**
 * Database Pool Monitoring Controller
 * Endpoint: GET /api/db/pool-stats
 */

import { Request, Response, NextFunction } from 'express';
import { pool } from '../config/drizzle.js';
import { logger } from '../utils/logger.js';

/**
 * Get detailed statistics about PostgreSQL connection pool
 */
export const getPoolStats = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Pool statistics from pg Pool
    const poolStats = {
      // Connection pool stats
      totalCount: pool.totalCount, // total clients (active + idle)
      idleCount: pool.idleCount, // idle clients
      waitingCount: pool.waitingCount, // waiting connection requests

      // Pool configuration values
      config: {
        max: pool.options.max, // maximum connections
        min: pool.options.min, // minimum connections
        idleTimeoutMillis: pool.options.idleTimeoutMillis,
        connectionTimeoutMillis: pool.options.connectionTimeoutMillis,
      },

      // Derived metrics
      activeConnections: pool.totalCount - pool.idleCount,
      utilization:
        (
          ((pool.totalCount - pool.idleCount) / pool.options.max) *
          100
        ).toFixed(2) + '%',

      // Simple health indicator
      health: {
        status: pool.waitingCount > 0 ? 'warning' : 'healthy',
        message:
          pool.waitingCount > 0
            ? `${pool.waitingCount} requests waiting for connection`
            : 'All connections are available',
      },
    };

    // Optional: Query PostgreSQL for live connection stats
    let pgStats: any = null;
    try {
      const client = await pool.connect();
      try {
        const result = await client.query(`
          SELECT 
            COUNT(*) FILTER (WHERE state = 'active') as active,
            COUNT(*) FILTER (WHERE state = 'idle') as idle,
            COUNT(*) FILTER (WHERE state = 'idle in transaction') as idle_in_transaction,
            COUNT(*) as total
          FROM pg_stat_activity
          WHERE datname = current_database();
        `);
        pgStats = result.rows[0];
      } finally {
        client.release();
      }
    } catch (err) {
      logger.error('Failed to fetch PostgreSQL stats:', err);
    }

    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      pool: poolStats,
      postgresql: pgStats,
    });
  } catch (error: unknown) {
    logger.error('Failed to get pool stats:', error);
    const err = error instanceof Error ? error : new Error('Unknown error');
    next(err);
  }
};

/**
 * Database Health Check
 * Endpoint: GET /api/db/health
 */
export const getDatabaseHealth = async (
  _req: Request,
  res: Response,
  _next: NextFunction
): Promise<void> => {
  try {
    const startTime = Date.now();

    // Test the connection
    const client = await pool.connect();
    let queryResult;
    try {
      queryResult = await client.query(
        'SELECT NOW() as timestamp, version() as pg_version'
      );
    } finally {
      client.release();
    }

    const responseTime = Date.now() - startTime;

    res.json({
      success: true,
      status: 'healthy',
      responseTime: `${responseTime}ms`,
      database: {
        connected: true,
        timestamp: queryResult.rows[0].timestamp,
        version: queryResult.rows[0].pg_version,
      },
      pool: {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount,
        active: pool.totalCount - pool.idleCount,
      },
    });
  } catch (error: unknown) {
    logger.error('Database health check failed:', error);
    const err = error instanceof Error ? error : new Error('Unknown error');

    res.status(503).json({
      success: false,
      status: 'unhealthy',
      error: err.message,
      pool: {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount,
      },
    });
  }
};
