/**
 * Database Pool Monitoring Controller
 * Endpoint: GET /api/db/pool-stats
 */

import { pool } from '../config/drizzle.js';
import { logger } from '../utils/logger.js';

export const getPoolStats = async (req, res, next) => {
  try {
    // Pool statistics from pg Pool
    const poolStats = {
      // Client pool stats
      totalCount: pool.totalCount,           // تعداد کل clients (فعال + idle)
      idleCount: pool.idleCount,             // تعداد idle clients
      waitingCount: pool.waitingCount,       // تعداد requests منتظر

      // Configuration
      config: {
        max: pool.options.max,               // حداکثر connections
        min: pool.options.min,               // حداقل connections
        idleTimeoutMillis: pool.options.idleTimeoutMillis,
        connectionTimeoutMillis: pool.options.connectionTimeoutMillis,
      },

      // Calculated metrics
      activeConnections: pool.totalCount - pool.idleCount,
      utilization: ((pool.totalCount - pool.idleCount) / pool.options.max * 100).toFixed(2) + '%',
      
      // Health status
      health: {
        status: pool.waitingCount > 0 ? 'warning' : 'healthy',
        message: pool.waitingCount > 0 
          ? `${pool.waitingCount} requests waiting for connection`
          : 'All connections available'
      }
    };

    // Optional: Get PostgreSQL connection stats (requires connection)
    let pgStats = null;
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

  } catch (error) {
    logger.error('Failed to get pool stats:', error);
    next(error);
  }
};

/**
 * Database Health Check
 * Endpoint: GET /api/db/health
 */
export const getDatabaseHealth = async (req, res, next) => {
  try {
    const startTime = Date.now();
    
    // Test connection
    const client = await pool.connect();
    let queryResult;
    
    try {
      queryResult = await client.query('SELECT NOW() as timestamp, version() as pg_version');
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
      }
    });

  } catch (error) {
    logger.error('Database health check failed:', error);
    
    res.status(503).json({
      success: false,
      status: 'unhealthy',
      error: error.message,
      pool: {
        total: pool.totalCount,
        idle: pool.idleCount,
        waiting: pool.waitingCount,
      }
    });
  }
};
