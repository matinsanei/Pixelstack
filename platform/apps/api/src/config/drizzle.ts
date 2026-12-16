/**
 * Database Pool Management (Enterprise Edition)
 * Primary → PgBouncer (writes)
 * Replica → Direct Postgres (reads)
 *
 * High-Availability features:
 * - Per-replica circuit breaker: dead replicas are skipped automatically,
 *   reads fall back to other replicas or the primary pool.
 * - Background prober: periodically pings replicas so a recovered replica
 *   is re-added without a restart.
 * - Primary connect retry: transient connection errors (PgBouncer cached DNS
 *   lookup / brief primary restart) are retried with exponential backoff.
 * - Graceful degradation: when every replica is unhealthy or none are
 *   configured, readDb transparently serves from the primary pool.
 */

import { drizzle } from "drizzle-orm/node-postgres";
import pkg from "pg";
import { logger } from "../utils/logger.js";
import * as schema from "../db/schema.js";
import { wrapPoolWithTenant } from "../db/tenant-pool.js";

const { Pool } = pkg;

// ==============================
//  ENV CONFIG
// ==============================
const DB_HOST =
  process.env.DB_HOST || process.env.DB_PRIMARY_HOST || "localhost";
const DB_PORT = parseInt(
  process.env.DB_PORT || process.env.DB_PRIMARY_PORT || "5432",
);
const DB_USER = process.env.POSTGRES_USER || "pixelstack";
const DB_PASSWORD = process.env.POSTGRES_PASSWORD || "pixelstack_secure_password_2025";
const DB_NAME = process.env.POSTGRES_DB || "pixelstack_db";

const DB_REPLICA_PORT = parseInt(
  process.env.DB_REPLICA_PORT || process.env.DB_PORT || "5432",
);
const WORKER_ID = process.env.WORKER_ID || "0";

// Circuit-breaker tuning (env-driven, sensible defaults)
const REPLICA_PROBE_INTERVAL_MS = parseInt(
  process.env.REPLICA_PROBE_INTERVAL_MS || "10000",
  10,
);
const REPLICA_CONNECT_ATTEMPTS = parseInt(
  process.env.REPLICA_CONNECT_ATTEMPTS || "2",
  10,
);
const PRIMARY_CONNECT_ATTEMPTS = parseInt(
  process.env.PRIMARY_CONNECT_ATTEMPTS || "3",
  10,
);
const PRIMARY_CONNECT_BASE_DELAY_MS = parseInt(
  process.env.PRIMARY_CONNECT_BASE_DELAY_MS || "200",
  10,
);
const REPLICA_CONNECT_BASE_DELAY_MS = parseInt(
  process.env.REPLICA_CONNECT_BASE_DELAY_MS || "100",
  10,
);

export function parseReplicaHosts(rawHosts?: string): string[] {
  return (rawHosts || process.env.DB_REPLICA_HOST || "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);
}

// ==============================
//  CONNECTION ERROR DETECTION
// ==============================
// Matches the transient connection failures seen with PgBouncer cached DNS
// errors and during brief primary restarts — these are safe to retry.
const CONNECTION_ERROR_PATTERNS = [
  /ECONNREFUSED/i,
  /ECONNRESET/i,
  /ETIMEDOUT/i,
  /ENOTFOUND/i,
  /EAI_AGAIN/i,
  /EHOSTUNREACH/i,
  /ENETUNREACH/i,
  /connection refused/i,
  /connect timeout/i,
  /connection timeout/i,
  /server DNS lookup failed/i,
  /server login has been failing/i,
  /cached error/i,
  /connection terminated/i,
  /getaddrinfo/i,
  /socket hang up/i,
];

export function isConnectionError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return CONNECTION_ERROR_PATTERNS.some((pattern) =>
    pattern.test(error.message),
  );
}

/**
 * Wrap `pool.connect()` so that transient connection errors are retried with
 * exponential backoff. Optionally hooks report success/failure so the replica
 * circuit breaker can mark a pool down/up. Drizzle acquires clients through
 * `pool.connect()`, so every query benefits automatically.
 */
function withConnectRetry(
  targetPool: pkg.Pool,
  options: {
    attempts: number;
    baseDelayMs: number;
    onFailure?: (error: unknown) => void;
    onSuccess?: () => void;
  },
): void {
  const originalConnect = targetPool.connect.bind(targetPool);
  const { attempts, baseDelayMs, onFailure, onSuccess } = options;

  type ConnectCallback = (
    err: Error | null,
    client?: pkg.PoolClient,
    release?: () => void,
  ) => void;

  targetPool.connect = ((...args: unknown[]) => {
    const callback =
      typeof args[args.length - 1] === "function"
        ? (args.pop() as ConnectCallback)
        : null;

    const attempt = (remaining: number): Promise<pkg.PoolClient> =>
      originalConnect()
        .then((client) => {
          onSuccess?.();
          if (callback) {
            callback(null, client, client.release);
            return undefined as unknown as Promise<pkg.PoolClient>;
          }
          return client;
        })
        .catch((error: unknown) => {
          onFailure?.(error);
          if (remaining > 1 && isConnectionError(error)) {
            const delay = baseDelayMs * (attempts - remaining + 1);
            return new Promise<pkg.PoolClient>((resolve, reject) => {
              setTimeout(() => {
                attempt(remaining - 1).then(resolve).catch(reject);
              }, delay);
            });
          }
          if (callback) {
            callback(error instanceof Error ? error : new Error(String(error)));
            return undefined as unknown as Promise<pkg.PoolClient>;
          }
          throw error;
        });

    return attempt(attempts);
  }) as typeof targetPool.connect;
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
});

// Retry transient connection failures (PgBouncer cached DNS, brief restart).
withConnectRetry(pool, {
  attempts: PRIMARY_CONNECT_ATTEMPTS,
  baseDelayMs: PRIMARY_CONNECT_BASE_DELAY_MS,
  onFailure: (error) => {
    logger.warn(
      `[DB] Primary connect failed (will retry): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  },
});

// Multi-tenancy: stamp app.current_shop (SET LOCAL) on every checkout.
// Applied AFTER withConnectRetry so tenant wrapping sees the final client.
// Covers db AND readDb fallback (readDb degrades to this pool).
wrapPoolWithTenant(pool);

// ==============================
//  PRIMARY POOL EVENTS
// ==============================
pool.on("connect", (client) => {
  logger.debug("New client connected to pool");
  client.query("SET statement_timeout = 30000").catch(() => {});
});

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
//  REPLICA POOLS (READ-ONLY) + CIRCUIT BREAKER
// ==============================
const replicaHosts = parseReplicaHosts(
  process.env.DB_REPLICA_HOSTS || process.env.DB_REPLICA_HOST,
);

interface ReplicaState {
  host: string;
  healthy: boolean;
  lastCheck: number;
  lastError: string | null;
}

const replicaStates: ReplicaState[] = [];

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

  replicaStates[index] = {
    host,
    healthy: true,
    lastCheck: Date.now(),
    lastError: null,
  };

  // Instant failure detection: idle-client errors and failed connects.
  replicaPool.on("error", (err) => {
    logger.error(`Replica pool error (${host}):`, err);
    markReplicaUnhealthy(index, err);
  });

  // Transient blips are retried; a still-failing connect marks the replica down.
  withConnectRetry(replicaPool, {
    attempts: REPLICA_CONNECT_ATTEMPTS,
    baseDelayMs: REPLICA_CONNECT_BASE_DELAY_MS,
    onFailure: (error) => markReplicaUnhealthy(index, error),
    onSuccess: () => markReplicaHealthy(index),
  });

  // Multi-tenancy: reads need the same RLS context as writes.
  wrapPoolWithTenant(replicaPool);

  return replicaPool;
});

if (replicaPools.length > 0) {
  logger.info(`Read replica pools configured → ${replicaHosts.join(", ")}`);
} else {
  logger.info(
    "No read replica configured (DB_REPLICA_HOSTS/DB_REPLICA_HOST not set)",
  );
}

function markReplicaUnhealthy(index: number, error: unknown): void {
  const state = replicaStates[index];
  if (!state) return;

  const message = error instanceof Error ? error.message : String(error);
  const wasHealthy = state.healthy;
  state.healthy = false;
  state.lastCheck = Date.now();
  state.lastError = message;

  if (wasHealthy) {
    logger.error(`[ReplicaBreaker] Marking replica "${state.host}" UNHEALTHY: ${message}`);
  }
}

function markReplicaHealthy(index: number): void {
  const state = replicaStates[index];
  if (!state) return;

  if (!state.healthy) {
    logger.info(`[ReplicaBreaker] Replica "${state.host}" recovered, back in rotation`);
  }

  state.healthy = true;
  state.lastCheck = Date.now();
  state.lastError = null;
}

/**
 * Background prober: re-checks every replica so a recovered replica re-enters
 * the rotation automatically. Runs in every worker (each worker owns its own
 * pools and needs its own circuit state).
 */
function probeReplicas(): void {
  replicaPools.forEach((replicaPool, index) => {
    replicaPool
      .query("SELECT 1")
      .then(() => markReplicaHealthy(index))
      .catch((error: unknown) => markReplicaUnhealthy(index, error));
  });
}

setInterval(probeReplicas, REPLICA_PROBE_INTERVAL_MS);
logger.info(
  `[ReplicaBreaker] Prober started (interval: ${REPLICA_PROBE_INTERVAL_MS}ms)`,
);

let replicaIndex = 0;

function getNextReplicaPool(): pkg.Pool {
  if (replicaPools.length === 0) {
    return pool;
  }

  const healthyIndices = replicaStates
    .map((state, index) => (state.healthy ? index : -1))
    .filter((index) => index !== -1);

  if (healthyIndices.length === 0) {
    logger.warn(
      "[ReplicaBreaker] No healthy replicas — falling back to primary pool for reads",
    );
    return pool;
  }

  const selectedIndex =
    healthyIndices[replicaIndex % healthyIndices.length] ?? healthyIndices[0] ?? 0;
  replicaIndex = (replicaIndex + 1) % healthyIndices.length;
  return replicaPools[selectedIndex] ?? pool;
}

function createDrizzleInstance(targetPool: pkg.Pool) {
  const instance = drizzle(targetPool, { schema });
  type TxFn = typeof instance.transaction;
  // Work around drizzle-orm 0.45.2 leaking a checked-out pg client when BEGIN fails.
  instance.transaction = (async (
    callback: Parameters<TxFn>[0],
    config?: Parameters<TxFn>[1],
  ) => {
    const client = await targetPool.connect();
    let destroyErr: unknown;
    try {
      const txInstance = drizzle(client, { schema });
      const beginParts = ["BEGIN"];
      if (config?.isolationLevel) {
        beginParts.push(`ISOLATION LEVEL ${config.isolationLevel}`);
      }
      if (config?.accessMode) {
        beginParts.push(config.accessMode);
      }
      if (config?.deferrable !== undefined) {
        beginParts.push(config.deferrable ? "DEFERRABLE" : "NOT DEFERRABLE");
      }
      try {
        await client.query(beginParts.join(" "));
      } catch (beginErr) {
        destroyErr = beginErr;
        throw beginErr;
      }
      try {
        const result = await callback(
          txInstance as unknown as Parameters<Parameters<TxFn>[0]>[0],
        );
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch((rollbackErr: unknown) => {
          destroyErr = rollbackErr;
        });
        throw err;
      }
    } finally {
      client.release(
        destroyErr
          ? destroyErr instanceof Error
            ? destroyErr
            : new Error(String(destroyErr))
          : undefined,
      );
    }
  }) as TxFn;
  return instance;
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

// Write methods are blocked on readDb so a misplaced write fails loudly at
// dev time instead of silently executing against the primary fallback.
const READ_ONLY_BLOCKED_METHODS = new Set(["insert", "update", "delete"]);

export const readDb = new Proxy(
  {} as ReturnType<typeof createDrizzleInstance>,
  {
    get(_target, prop) {
      if (
        typeof prop === "string" &&
        READ_ONLY_BLOCKED_METHODS.has(prop)
      ) {
        throw new Error(
          `[readDb] Write operation "${prop}" is not allowed on the read replica. Use \`db\` (primary pool) for all writes.`,
        );
      }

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
async function probePool(
  targetPool: pkg.Pool,
  label: string,
): Promise<{
  healthy: boolean;
  timestamp?: string;
  error?: string;
  latencyMs?: number;
}> {
  const started = Date.now();

  try {
    const result = await targetPool.query("SELECT NOW()");
    return {
      healthy: true,
      timestamp: result.rows[0].now,
      latencyMs: Date.now() - started,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Database health check failed (${label}):`, message);

    return {
      healthy: false,
      error: message,
      latencyMs: Date.now() - started,
    };
  }
}

export async function checkDatabaseHealth() {
  const replicaChecks = await Promise.all(
    replicaPools.map((replicaPool, index) =>
      probePool(replicaPool, `replica-${index} (${replicaHosts[index] ?? "unknown"})`),
    ),
  );
  const primaryCheck = await probePool(pool, `primary (${DB_HOST})`);

  return {
    healthy: primaryCheck.healthy,
    timestamp: primaryCheck.timestamp,
    poolSize: pool.totalCount,
    idleConnections: pool.idleCount,
    waitingClients: pool.waitingCount,
    replicaCount: replicaPools.length,
    replicas: replicaPools.map((_replicaPool, index) => ({
      host: replicaHosts[index] ?? `replica-${index}`,
      healthy: replicaChecks[index]?.healthy ?? false,
      error: replicaChecks[index]?.error,
      latencyMs: replicaChecks[index]?.latencyMs,
      circuitOpen: !(replicaStates[index]?.healthy ?? false),
    })),
  };
}

export { shutdownPools };
