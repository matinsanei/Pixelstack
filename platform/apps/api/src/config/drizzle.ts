/**
 * Database Pool Management (Enterprise Edition)
 * Primary → PgBouncer (writes)
 * Replica → Direct Postgres (reads)
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import pkg from 'pg';
import { logger } from '../utils/logger.js';
import * as schema from '../db/schema.js';

const { Pool } = pkg;

// ==============================
//  ENV CONFIG
// ==============================
const DB_HOST = process.env.DB_HOST || 'pgbouncer';
const DB_PORT = parseInt(process.env.DB_PORT || '5432');
const DB_USER = process.env.POSTGRES_USER || 'pixelstack';
const DB_PASSWORD = process.env.POSTGRES_PASSWORD;
const DB_NAME = process.env.POSTGRES_DB || 'pixelstack_db';

const DB_REPLICA_HOST = process.env.DB_REPLICA_HOST || '';
const DB_REPLICA_PORT = parseInt(process.env.DB_REPLICA_PORT || '5432');

const WORKER_ID = process.env.WORKER_ID || '0';

// ==============================
//  PRIMARY POOL (WRITE → PgBouncer)
// ==============================
const pool = new Pool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  application_name: `custom-api-worker-${WORKER_ID}`,

  max: 15,
  min: 2,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,

  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,

  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// ==============================
//  PRIMARY POOL EVENTS
// ==============================
pool.on('connect', (client) => {
  logger.debug('New client connected to pool');
  client.query('SET statement_timeout = 30000').catch(() => {});
});

pool.on('remove', () => {
  logger.debug('Client removed from pool');
});

pool.on('error', (err) => {
  logger.error('Unexpected error on idle client:', err);
});

// Pool exhaustion monitoring (only once, not per worker)
if (!process.env.WORKER_ID || process.env.WORKER_ID === '0') {
  setInterval(() => {
    if (pool.waitingCount > 0) {
      logger.warn(`[Pool] EXHAUSTION WARNING: ${pool.waitingCount} clients waiting, ${pool.totalCount} total, ${pool.idleCount} idle`);
    }
  }, 10_000);
}

// ==============================
//  REPLICA POOL (READ-ONLY)
// ==============================
const replicaPool = DB_REPLICA_HOST
  ? new Pool({
      host: DB_REPLICA_HOST,
      port: DB_REPLICA_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      application_name: `custom-api-replica-worker-${WORKER_ID}`,
      max: 10,
      min: 1,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      keepAlive: true,
      ssl: false,
    })
  : null;

if (replicaPool) {
  replicaPool.on('error', (err) => {
    logger.error('Replica pool error:', err);
  });
  logger.info(`Read replica pool configured → ${DB_REPLICA_HOST}:${DB_REPLICA_PORT}`);
} else {
  logger.info('No read replica configured (DB_REPLICA_HOST not set)');
}

// ==============================
//  GRACEFUL SHUTDOWN
// ==============================
async function shutdownPools() {
  logger.info('Shutting down connection pools...');
  await pool.end();
  if (replicaPool) await replicaPool.end();
  logger.info('All pools closed');
}

// ==============================
//  DRIZZLE INSTANCES
// ==============================
export const db = drizzle(pool, { schema });

export const readDb = replicaPool
  ? drizzle(replicaPool, { schema })
  : drizzle(pool, { schema });

// Export raw pool too
export { pool };

// ==============================
//  HEALTH CHECK
// ==============================
export async function checkDatabaseHealth() {
  try {
    const result = await pool.query('SELECT NOW()');

    return {
      healthy: true,
      timestamp: result.rows[0].now,
      poolSize: pool.totalCount,
      idleConnections: pool.idleCount,
      waitingClients: pool.waitingCount,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    logger.error('Database health check failed:', message);

    return {
      healthy: false,
      error: message,
    };
  }
}

export { shutdownPools };
