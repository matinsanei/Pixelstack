import { drizzle } from 'drizzle-orm/node-postgres';
import pkg from 'pg';
import { logger } from '../utils/logger.js';
import * as schema from '../db/schema.js';

// For CommonJS compatibility
const { Pool } = pkg;

// Read connection details from env
const DB_HOST = process.env.DB_HOST || 'pgbouncer';        // ✅ PgBouncer write pool
const DB_PORT = parseInt(process.env.DB_PORT || '5432');   // ✅ PgBouncer internal port
const DB_USER = process.env.POSTGRES_USER || 'pixelstack';
const DB_PASSWORD = process.env.POSTGRES_PASSWORD || 'pixelstack_secure_password_2025';
const DB_NAME = process.env.POSTGRES_DB || 'pixelstack_db';

// ✅ Replica connection details
const DB_REPLICA_HOST = process.env.DB_REPLICA_HOST || '';
const DB_REPLICA_PORT = parseInt(process.env.DB_REPLICA_PORT || '5432');

// ✅ Primary (Write) Pool — connects to PgBouncer
// Each cluster worker opens max 10 conns → 4 workers × 10 = 40 conns to PgBouncer → 100 to PostgreSQL
const pool = new Pool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,

  // ✅ Reduced pool: PgBouncer handles the real pooling to PostgreSQL
  max: 10,                    // 10 per worker × 4 workers = 40 client conns to PgBouncer
  min: 2,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,

  // NOTE: statement_timeout CANNOT be set here when routing through PgBouncer
  // (transaction pool mode rejects startup parameters).
  // Set per-query timeout via: pool.query({text: '...', query_timeout: 60000})

  // ✅ Keep-alive
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,

  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

// ✅ Pool Event Handlers
pool.on('connect', (client) => {
  logger.info('📦 New client connected to pool');
});

pool.on('acquire', (client) => {
  logger.debug('🔓 Client acquired from pool');
});

pool.on('remove', (client) => {
  logger.info('🗑️  Client removed from pool');
});

pool.on('error', (err, client) => {
  logger.error('❌ Unexpected error on idle client:', err);
});

// ✅ Read Replica Pool (direct to postgres-replica-1, read-only queries)
const replicaPool = DB_REPLICA_HOST ? new Pool({
  host: DB_REPLICA_HOST,
  port: DB_REPLICA_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  max: 5,                     // Smaller — reads only
  min: 1,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
  ssl: false,
}) : null;

if (replicaPool) {
  replicaPool.on('error', (err) => {
    logger.error('❌ Replica pool error:', err);
  });
  logger.info(`✅ Read replica pool configured → ${DB_REPLICA_HOST}:${DB_REPLICA_PORT}`);
} else {
  logger.info('ℹ️  No read replica configured (DB_REPLICA_HOST not set)');
}

// ✅ Graceful Shutdown
process.on('SIGINT', async () => {
  logger.info('🛑 Shutting down connection pool...');
  await pool.end();
  if (replicaPool) await replicaPool.end();
  logger.info('✅ Pool closed');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('🛑 Shutting down connection pool...');
  await pool.end();
  if (replicaPool) await replicaPool.end();
  logger.info('✅ Pool closed');
  process.exit(0);
});

// ✅ Primary Drizzle instance (writes → PgBouncer → postgres-primary)
export const db = drizzle(pool, { schema });

// ✅ Read-only Drizzle instance (reads → postgres-replica-1)
// Falls back to primary if no replica is configured
export const readDb = replicaPool
  ? drizzle(replicaPool, { schema })
  : drizzle(pool, { schema });

// ✅ Export pool for direct use
export { pool };

// ✅ Health Check Function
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
  } catch (error) {
    logger.error('❌ Database health check failed:', error);
    return {
      healthy: false,
      error: error.message,
    };
  }
}
