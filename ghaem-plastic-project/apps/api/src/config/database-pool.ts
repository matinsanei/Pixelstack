/**
 * Database Pool Management
 * Purpose: مدیریت Read/Write splitting برای horizontal scaling
 */

import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { logger } from '../utils/logger.js';
import * as schema from '../db/schema.js';

// ✅ Primary Pool (Write Operations)
export const primaryPool = new Pool({
  host: process.env.DB_PRIMARY_HOST || 'localhost',
  port: parseInt(process.env.DB_PRIMARY_PORT || '6432'),
  user: process.env.POSTGRES_USER || 'postgres',
  password: process.env.POSTGRES_PASSWORD || 'postgres',
  database: process.env.POSTGRES_DB || 'ghaem_plastic',
  max: 20,
  min: 2,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

// ✅ Read Replica Pools (Read Operations)
const replicaHosts = (process.env.DB_REPLICA_HOSTS || 'localhost').split(',');
export const replicaPools: Pool[] = replicaHosts.map((host, index) => {
  const pool = new Pool({
    host: host.trim(),
    port: parseInt(process.env.DB_REPLICA_PORT || '6432'),
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || 'postgres',
    database: process.env.POSTGRES_DB || 'ghaem_plastic',
    max: 20,
    min: 2,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });
  
  pool.on('error', (err) => {
    logger.error(`❌ Replica ${index} error:`, err);
  });
  
  return pool;
});

// ✅ Round-robin load balancer برای read replicas
let replicaIndex = 0;
export function getReplicaPool(): Pool {
  if (replicaPools.length === 0) {
    logger.warn('⚠️  No replicas available, using primary pool');
    return primaryPool;
  }
  
  const pool = replicaPools[replicaIndex];
  replicaIndex = (replicaIndex + 1) % replicaPools.length;
  return pool;
}

// ✅ Drizzle instances
export const dbPrimary = drizzle(primaryPool, { schema });
export const dbReplica = drizzle(getReplicaPool(), { schema });

// ✅ Smart query router
export function getDb(operation: 'read' | 'write' = 'read') {
  return operation === 'write' ? dbPrimary : dbReplica;
}

// ✅ Health check برای همه pools
export async function checkAllPoolsHealth() {
  const checks = [];
  
  // Check primary
  try {
    const result = await primaryPool.query('SELECT NOW()');
    checks.push({
      type: 'primary',
      healthy: true,
      timestamp: result.rows[0].now,
      poolSize: primaryPool.totalCount,
      idleConnections: primaryPool.idleCount,
    });
  } catch (error) {
    checks.push({
      type: 'primary',
      healthy: false,
      error: error.message,
    });
  }
  
  // Check replicas
  for (let i = 0; i < replicaPools.length; i++) {
    try {
      const result = await replicaPools[i].query('SELECT NOW()');
      checks.push({
        type: `replica-${i}`,
        healthy: true,
        timestamp: result.rows[0].now,
        poolSize: replicaPools[i].totalCount,
        idleConnections: replicaPools[i].idleCount,
      });
    } catch (error) {
      checks.push({
        type: `replica-${i}`,
        healthy: false,
        error: error.message,
      });
    }
  }
  
  return checks;
}

// ✅ Graceful shutdown
async function shutdownPools() {
  logger.info('🛑 Shutting down all database pools...');
  
  await primaryPool.end();
  logger.info('✅ Primary pool closed');
  
  for (let i = 0; i < replicaPools.length; i++) {
    await replicaPools[i].end();
    logger.info(`✅ Replica ${i} pool closed`);
  }
}

process.on('SIGINT', async () => {
  await shutdownPools();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await shutdownPools();
  process.exit(0);
});
