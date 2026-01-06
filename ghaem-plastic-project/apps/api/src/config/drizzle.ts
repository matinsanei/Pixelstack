import { drizzle } from 'drizzle-orm/node-postgres';
import pkg from 'pg';
import { logger } from '../utils/logger.js';
import * as schema from '../db/schema.js';

// For CommonJS compatibility
const { Pool } = pkg;

// Read connection details from env
const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = parseInt(process.env.DB_PORT || '6432'); // ✅ PgBouncer port
const DB_USER = process.env.POSTGRES_USER || 'postgres';
const DB_PASSWORD = process.env.POSTGRES_PASSWORD || 'postgres';
const DB_NAME = process.env.POSTGRES_DB || 'ghaem_plastic';

// ✅ بهینه‌سازی Connection Pool برای 100k users
const pool = new Pool({
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  
  // ✅ Pool Configuration
  max: 20,                    // حداکثر 20 connection در هر API instance
  min: 2,                     // حداقل 2 connection همیشه باز
  idleTimeoutMillis: 30000,   // بستن idle connections بعد از 30 ثانیه
  connectionTimeoutMillis: 10000, // timeout برای برقراری connection
  
  // ✅ Statement Timeout
  statement_timeout: 60000,   // حداکثر 60 ثانیه برای هر query
  
  // ✅ Keep-alive برای جلوگیری از dropped connections
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
  
  // ✅ SSL Configuration (controlled by DB_SSL env var)
  ssl: process.env.DB_SSL === 'true' ? {
    rejectUnauthorized: false
  } : false,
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
  // در production باید این error را به monitoring system بفرستید
});

// ✅ Graceful Shutdown
process.on('SIGINT', async () => {
  logger.info('🛑 Shutting down connection pool...');
  await pool.end();
  logger.info('✅ Pool closed');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('🛑 Shutting down connection pool...');
  await pool.end();
  logger.info('✅ Pool closed');
  process.exit(0);
});

// ✅ Export Drizzle instance با schema
export const db = drizzle(pool, { schema });

// ✅ Export pool برای استفاده مستقیم در جاهای خاص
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
