/**
 * Database Pool Management
 * Purpose: Manage read/write splitting for horizontal scaling
 */

import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { logger } from "../utils/logger.js";
import * as schema from "../db/schema.js";
import { wrapPoolWithTenant } from "../db/tenant-pool.js";
import { updateDbPoolMetrics } from "../services/metrics.service.js";
import { 
  getReplicaHealthMonitor 
} from "../services/replica-health.service.js";

// ✅ Primary Pool (Write Operations)
const PRIMARY_POOL_MAX = parseInt(process.env.DB_PRIMARY_POOL_MAX || "40");
export const primaryPool = new Pool({
  host: process.env.DB_PRIMARY_HOST || process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PRIMARY_PORT || process.env.DB_PORT || "5432"),
  user: process.env.POSTGRES_USER || "pixelstack",
  password: process.env.POSTGRES_PASSWORD || "pixelstack_secure_password_2025",
  database: process.env.POSTGRES_DB || "pixelstack_db",
  max: PRIMARY_POOL_MAX,
  min: 2,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

primaryPool.on("connect", (client) => {
  client.query("SET statement_timeout = 30000").catch(() => {});
});

// ✅ Read Replica Pools (Read Operations)
const replicaHosts = (process.env.DB_REPLICA_HOSTS || "localhost").split(",");
const REPLICA_POOL_MAX = parseInt(process.env.DB_REPLICA_POOL_MAX || "30");
export const replicaPools: Pool[] = replicaHosts.map((host, index) => {
  const pool = new Pool({
    host: host.trim(),
    port: parseInt(process.env.DB_REPLICA_PORT || process.env.DB_PORT || "5432"),
    user: process.env.POSTGRES_USER || "pixelstack",
    password: process.env.POSTGRES_PASSWORD || "pixelstack_secure_password_2025",
    database: process.env.POSTGRES_DB || "pixelstack_db",
    max: REPLICA_POOL_MAX,
    min: 2,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  pool.on("connect", (client) => {
    client.query("SET statement_timeout = 30000").catch(() => {});
  });

  pool.on("error", (err) => logger.error(`Replica ${index}`, err));

  return pool;
});

// ✅ Round-robin load balancer for read replicas
let replicaIndex = 0;

/**
 * Get replica with least active connections (Enterprise Load Balancing)
 */
function getReplicaByLeastConnections(): Pool {
  if (replicaPools.length === 0) {
    logger.warn("⚠️ No replicas available, using primary pool");
    return primaryPool;
  }

  let selectedPool = replicaPools[0]!;
  let minActive = selectedPool.totalCount - selectedPool.idleCount;

  for (const pool of replicaPools) {
    const activeCount = pool.totalCount - pool.idleCount;
    if (activeCount < minActive) {
      minActive = activeCount;
      selectedPool = pool;
    }
  }

  return selectedPool;
}

/**
 * Get replica pool with health awareness and fallback mechanism
 */
export function getReplicaPool(): Pool {
  // Check if replica health monitoring is available
  try {
    const healthMonitor = getReplicaHealthMonitor();
    const healthyReplicas = healthMonitor.getHealthyReplicas();
    
    if (healthyReplicas.length === 0) {
      logger.warn("⚠️ No healthy replicas available, falling back to primary");
      return primaryPool;
    }
    
    // Filter pools to only healthy ones
    const healthyPools = replicaPools.filter((_poolItem, index) => {
      const replicaHosts = (process.env.DB_REPLICA_HOSTS || 'localhost').split(',');
      const host = replicaHosts[index]?.trim() || 'localhost';
      const port = parseInt(process.env.DB_REPLICA_PORT || '6432');
      const replica = healthMonitor.getReplica(host, port);
      return replica?.isHealthy;
    });
    
    if (healthyPools.length === 0) {
      logger.warn("⚠️ All replicas unhealthy, falling back to primary");
      return primaryPool;
    }
    
    // Use strategy on healthy pools only
    const strategy = process.env.REPLICA_STRATEGY || "least-connections";
    
    if (strategy === "round-robin") {
      const pool = healthyPools[replicaIndex % healthyPools.length]!;
      replicaIndex = (replicaIndex + 1) % healthyPools.length;
      return pool;
    }
    
    // Least connections among healthy pools
    let selectedPool = healthyPools[0]!;
    let minActive = selectedPool.totalCount - selectedPool.idleCount;
    
    for (const pool of healthyPools) {
      const activeCount = pool.totalCount - pool.idleCount;
      if (activeCount < minActive) {
        minActive = activeCount;
        selectedPool = pool;
      }
    }
    
    return selectedPool;
  } catch (error) {
    // Health monitor not initialized, fallback to original logic
    const strategy = process.env.REPLICA_STRATEGY || "least-connections";

    if (strategy === "round-robin") {
      if (replicaPools.length === 0) {
        logger.warn("⚠️ No replicas available, using primary pool");
        return primaryPool;
      }

      const pool = replicaPools[replicaIndex]!;
      replicaIndex = (replicaIndex + 1) % replicaPools.length;
      return pool;
    }

    return getReplicaByLeastConnections();
  }
}

// Multi-tenancy: every checkout carries app.current_shop (SET LOCAL).
// Same choke-point as config/drizzle.ts — both pool systems covered.
wrapPoolWithTenant(primaryPool);
for (const pool of replicaPools) {
  wrapPoolWithTenant(pool);
}

// ✅ Drizzle instances
export const dbPrimary = drizzle(primaryPool, { schema, logger: false });

/**
 * Get Drizzle instance for replica (with dynamic pool selection)
 */
export function getDbReplica() {
  const pool = getReplicaPool();
  return drizzle(pool, { schema, logger: false });
}

// ✅ Smart query router with retry mechanism
export async function executeRead<T>(
  queryFn: (db: typeof dbPrimary) => Promise<T>,
  options: { preferPrimary?: boolean; maxRetries?: number } = {},
): Promise<T> {
  const { preferPrimary = false, maxRetries = 2 } = options;

  if (preferPrimary) {
    logger.debug("Read query executed on PRIMARY (strong consistency)");
    return queryFn(dbPrimary);
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const db = getDbReplica();
      logger.debug(`Read query executed on REPLICA (attempt ${attempt + 1})`);
      return await queryFn(db);
    } catch (error) {
      logger.warn(
        `Read query failed (attempt ${attempt + 1}/${maxRetries + 1})`,
      );

      if (attempt < maxRetries) {
        await new Promise((resolve) =>
          setTimeout(resolve, 100 * (attempt + 1)),
        );
      }
    }
  }

  // Fallback to primary
  logger.error("All read attempts failed, falling back to primary");
  return queryFn(dbPrimary);
}

export async function executeWrite<T>(
  queryFn: (db: typeof dbPrimary) => Promise<T>,
  options: { maxRetries?: number } = {},
): Promise<T> {
  const { maxRetries = 2 } = options;

  let lastError: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      logger.debug(`Write query executed on PRIMARY (attempt ${attempt + 1})`);
      return await queryFn(dbPrimary);
    } catch (error) {
      lastError = error;
      logger.error(
        `Write query failed (attempt ${attempt + 1}/${maxRetries + 1})`,
        error,
      );

      if (attempt < maxRetries) {
        await new Promise((resolve) =>
          setTimeout(resolve, 200 * (attempt + 1)),
        );
      }
    }
  }

  throw lastError;
}

export async function executeTransaction<T>(
  transactionFn: (tx: typeof dbPrimary) => Promise<T>,
): Promise<T> {
  logger.debug("Transaction started on PRIMARY");
  return dbPrimary.transaction(async (tx) => {
    return transactionFn(tx as any);
  });
}

// ✅ Health check for all pools
export async function checkAllPoolsHealth() {
  const checks = [];

  // Check primary
  try {
    const result = await primaryPool.query("SELECT NOW()");
    // Report pool metrics to Prometheus
    updateDbPoolMetrics(
      primaryPool.totalCount - primaryPool.idleCount,
      primaryPool.idleCount,
      primaryPool.waitingCount,
    );
    checks.push({
      type: "primary",
      healthy: true,
      timestamp: result.rows[0].now,
      poolSize: primaryPool.totalCount,
      idleConnections: primaryPool.idleCount,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    checks.push({
      type: "primary",
      healthy: false,
      error: message,
    });
  }

  // Check replicas
  for (let i = 0; i < replicaPools.length; i++) {
    try {
      const pool = replicaPools[i]!;
      const result = await pool.query("SELECT NOW()");
      checks.push({
        type: `replica-${i}`,
        healthy: true,
        timestamp: result.rows[0].now,
        poolSize: pool.totalCount,
        idleConnections: pool.idleCount,
      });
    } catch (error: unknown) {
      const err = error instanceof Error ? error.message : String(error);
      checks.push({
        type: `replica-${i}`,
        healthy: false,
        error: err,
      });
    }
  }

  return checks;
}

// ✅ Graceful shutdown
async function shutdownPools() {
  logger.info("🛑 Shutting down all database pools...");

  await primaryPool.end();
  logger.info("✅ Primary pool closed");

  for (let i = 0; i < replicaPools.length; i++) {
    const pool = replicaPools[i]!;
    await pool.end();
    logger.info(`✅ Replica ${i} pool closed`);
  }
}

process.on("SIGINT", async () => {
  await shutdownPools();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await shutdownPools();
  process.exit(0);
});
