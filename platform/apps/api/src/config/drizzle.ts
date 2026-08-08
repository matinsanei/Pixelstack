/**
 * Database Pool Management (Enterprise Edition)
 * Primary → PgBouncer (writes)
 * Replica → Direct Postgres (reads)
 */

import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";
import { logger } from "../utils/logger.js";
import * as schema from "../db/schema.js";

const { Pool } = pkg;

// ==============================
//  ENV CONFIG
// ==============================
const DB_HOST =
  process.env.DB_HOST || process.env.DB_PRIMARY_HOST || "pgbouncer";
const DB_PORT = parseInt(
  process.env.DB_PORT || process.env.DB_PRIMARY_PORT || "5432",
);
const DB_USER = process.env.POSTGRES_USER || "pixelstack";
const DB_PASSWORD = process.env.POSTGRES_PASSWORD;
const DB_NAME = process.env.POSTGRES_DB || "pixelstack_db";

const DB_REPLICA_PORT = parseInt(
  process.env.DB_REPLICA_PORT || process.env.DB_PORT || "5432",
);
const WORKER_ID = process.env.WORKER_ID || "0";

export function parseReplicaHosts(rawHosts?: string): string[] {
  return (rawHosts || process.env.DB_REPLICA_HOST || "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
}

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

  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,

  // Passed via the `options` startup parameter (PostgreSQL rejects
  // statement_timeout as a raw startup param — 08P01).
  options: "-c statement_timeout=30000",
});

// ==============================
//  PRIMARY POOL EVENTS
// ==============================
pool.on("remove", () => {
  logger.debug("Client removed from pool");
});

pool.on("error", (err) => {
  logger.error("Unexpected error on idle client:", err);
});

// Pool exhaustion monitoring (only once, not per worker)
if (!process.env.WORKER_ID || process.env.WORKER_ID === "0") {
  setInterval(() => {
    if (pool.waitingCount > 0) {
      logger.warn(
        `[Pool] EXHAUSTION WARNING: ${pool.waitingCount} clients waiting, ${pool.totalCount} total, ${pool.idleCount} idle`,
      );
    }
  }, 10_000);
}

// ==============================
//  REPLICA POOLS (READ-ONLY)
// ==============================
const replicaHosts = parseReplicaHosts(
  process.env.DB_REPLICA_HOSTS || process.env.DB_REPLICA_HOST,
);

const replicaPools = replicaHosts.map((host, index) => {
  const replicaPool = new Pool({
    host,
    port: DB_REPLICA_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    application_name: `custom-api-replica-${WORKER_ID}-${index}`,
    max: 10,
    min: 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    ssl: false,
  });

  replicaPool.on("error", (err) => {
    logger.error(`Replica pool error (${host}):`, err);
  });

  return replicaPool;
});

if (replicaPools.length > 0) {
  logger.info(`Read replica pools configured → ${replicaHosts.join(", ")}`);
} else {
  logger.info(
    "No read replica configured (DB_REPLICA_HOSTS/DB_REPLICA_HOST not set)",
  );
}

let replicaIndex = 0;

function getNextReplicaPool(): pkg.Pool {
  if (replicaPools.length === 0) {
    return pool;
  }

  const selectedPool = replicaPools[replicaIndex] ?? replicaPools[0] ?? pool;
  replicaIndex = (replicaIndex + 1) % replicaPools.length;
  return selectedPool;
}

function createDrizzleInstance(targetPool: pkg.Pool) {
  return drizzle(targetPool, { schema });
}

// ==============================
//  GRACEFUL SHUTDOWN
// ==============================
async function shutdownPools() {
  logger.info("Shutting down connection pools...");
  await pool.end();
  for (const replicaPool of replicaPools) {
    await replicaPool.end();
  }
  logger.info("All pools closed");
}

// ==============================
//  DRIZZLE INSTANCES
// ==============================
export const db = createDrizzleInstance(pool);

export const readDb = new Proxy(
  {} as ReturnType<typeof createDrizzleInstance>,
  {
    get(_target, prop) {
      const instance = createDrizzleInstance(getNextReplicaPool());
      const value = (instance as unknown as Record<string, unknown>)[
        prop as string
      ];

      if (typeof value === "function") {
        return value.bind(instance);
      }

      return value;
    },
  },
) as ReturnType<typeof createDrizzleInstance>;

// Export raw pool too
export { pool };

// ==============================
//  HEALTH CHECK
// ==============================
export async function checkDatabaseHealth() {
  try {
    const result = await pool.query("SELECT NOW()");

    return {
      healthy: true,
      timestamp: result.rows[0].now,
      poolSize: pool.totalCount,
      idleConnections: pool.idleCount,
      waitingClients: pool.waitingCount,
      replicaCount: replicaPools.length,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);

    logger.error("Database health check failed:", message);

    return {
      healthy: false,
      error: message,
    };
  }
}

export { shutdownPools };
