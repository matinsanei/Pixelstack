// src/services/saleor-supervisor.service.ts
//
// Mini-K8s: supervises per-shop Saleor workers on a single Docker node.
// The custom-api IS the orchestrator (one instance — RAM is scarce): it
// resolves every request's shop and routes it to that shop's dedicated
// Saleor worker (own container + own database). Channels are an IN-APP
// feature (a seller may own many) and are NOT tenancy.
//
// Lifecycle per shop (idempotent, resumable):
//   1. upsert saleor_nodes row (provisioning)
//   2. CREATE DATABASE saleor_<shop> on the shared Saleor PG cluster
//      (a DATABASE is cheap, a cluster is not)
//   3. run Django migrations in a one-off container (Rust engine is
//      schema-faithful; same pattern as saleor-rust-init in compose)
//   4. create (or start) the Rust worker container `saleor-<shop>`
//      on pixelstack-network — NO published ports (docker DNS only)
//   5. health-check the engine (/health → db:true)
//   6. mark node active + refresh the resolution overlay + drop stale pools
//
// Requires: /var/run/docker.sock mounted (rw), SALEOR_DB_* env for the
// admin connection, ./private_key.pem mounted ro (worker RSA key, same as
// saleor-api). All Docker calls go through DockerClient (mockable).

import { readFile } from "fs/promises";
import pkg from "pg";
import { eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { saleorNodes } from "../db/schema.js";
import { getShop, setNodeProvider, type NodeOverride } from "../config/shops.js";
import { dropSaleorPools } from "../config/saleor-db.js";
import { DockerClient, dockerClient } from "./docker-client.js";
import { logger } from "../utils/logger.js";

const { Pool } = pkg;

export const SHOP_LABEL = "com.artemify.shop";
export const MANAGED_LABEL = "com.artemify.managed";

function env(name: string, fallback: string): string {
  const v = process.env[name];
  return v !== undefined && v !== "" ? v : fallback;
}

export function sanitizeShopHandle(shopId: string): string {
  const cleaned = String(shopId || "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 40);
  if (!cleaned) throw new Error(`Invalid shop id for worker provisioning: '${shopId}'`);
  return cleaned;
}

export function workerContainerName(shopId: string): string {
  return `saleor-${sanitizeShopHandle(shopId)}`;
}

export function workerDbName(shopId: string): string {
  return `saleor_${sanitizeShopHandle(shopId)}`;
}

export function workerEngineUrl(shopId: string): string {
  return `http://${workerContainerName(shopId)}:8000/graphql/`;
}

function workerImage(): string {
  return env("RUSTIFY_IMAGE", "ghcr.io/matinsanei/saleor-rustify:latest");
}

function migrateImage(): string {
  return env("SALEOR_MIGRATE_IMAGE", "ghcr.io/saleor/saleor:3.23.33");
}

function dockerNetwork(): string {
  return env("DOCKER_NETWORK", "pixelstack-network");
}

function workerResources(): { memoryBytes: number; nanoCpus: number } {
  // Rust engine idles ~8MB / ~60MB loaded: 256MB default fits ~3x headroom.
  const memMb = Math.max(128, parseInt(env("SALEOR_WORKER_MEM_MB", "256"), 10) || 256);
  const cpus = Math.max(0.1, parseFloat(env("SALEOR_WORKER_CPUS", "0.5")) || 0.5);
  return { memoryBytes: memMb * 1024 * 1024, nanoCpus: Math.floor(cpus * 1e9) };
}

/**
 * Admission control (K8s-like capacity guard). Each active worker costs RAM
 * + PG connections from a fixed box budget — provisioning past the cap
 * degrades EVERY shop, so refuse loudly instead. Raise SALEOR_MAX_WORKERS
 * only after raising the underlying resources (box RAM, max_connections).
 */
export function workerCapacity(): { max: number; env: string } {
  const v = parseInt(env("SALEOR_MAX_WORKERS", "15"), 10);
  return { max: Number.isFinite(v) && v > 0 ? v : 15, env: "SALEOR_MAX_WORKERS" };
}

export async function assertCapacity(client: DockerClient, shopId: string): Promise<void> {
  const { max } = workerCapacity();
  const workers = await client.listLabeled(MANAGED_LABEL, "saleor-worker");
  const running = workers.filter(
    (w) => w.State === "running" && !w.Names.some((n) => n.includes(shopId)),
  );
  if (running.length >= max) {
    throw new Error(
      `Capacity reached: ${running.length}/${max} Saleor workers running. ` +
        `Refusing to provision '${shopId}' (would starve all shops). ` +
        `Raise SALEOR_MAX_WORKERS only with more box RAM + PG connections.`,
    );
  }
}

function saleorAdminConfig() {
  return {
    host: env("SALEOR_DB_HOST", "saleor-db"),
    port: parseInt(env("SALEOR_DB_PORT", "5432"), 10) || 5432,
    user: env("SALEOR_DB_USER", "saleor"),
    password: env("SALEOR_DB_PASSWORD", ""),
    database: "postgres",
  };
}

async function readPrivateKey(): Promise<string> {
  const path = env("SALEOR_RSA_KEY_PATH", "/app/private_key.pem");
  try {
    return (await readFile(path, "utf8")).trim();
  } catch (error) {
    throw new Error(
      `Cannot read worker RSA key at ${path} (mount ./private_key.pem into custom-api): ` +
        `${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

async function ensureDatabase(dbName: string): Promise<"created" | "exists"> {
  const cfg = saleorAdminConfig();
  if (!cfg.password) {
    throw new Error("SALEOR_DB_PASSWORD is not set — cannot provision Saleor databases");
  }
  const pool = new Pool({ ...cfg, connectionTimeoutMillis: 10000, max: 1 });
  try {
    const found = await pool.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
    if (found.rowCount && found.rowCount > 0) return "exists";
    // Identifier allowlisted by sanitizeShopHandle ([a-z0-9_]) — safe to quote.
    await pool.query(`CREATE DATABASE "${dbName}"`);
    logger.info(`[Supervisor] Database created: ${dbName}`);
    return "created";
  } finally {
    await pool.end().catch(() => {});
  }
}

async function runMigrations(
  client: DockerClient,
  dbName: string,
  shopId: string,
): Promise<void> {
  const cfg = saleorAdminConfig();
  const name = `saleor-migrate-${sanitizeShopHandle(shopId)}-${Date.now()}`;
  const dsn = `postgres://${cfg.user}:${cfg.password}@saleor-db:5432/${dbName}`;
  const secretKey = env("SALEOR_SECRET_KEY", "");
  await client.createContainer({
    name,
    image: migrateImage(),
    env: [`DATABASE_URL=${dsn}`, `SECRET_KEY=${secretKey}`],
    memoryBytes: 512 * 1024 * 1024,
    nanoCpus: Math.floor(0.5 * 1e9),
    network: dockerNetwork(),
    labels: { [MANAGED_LABEL]: "migrate", [SHOP_LABEL]: sanitizeShopHandle(shopId) },
    entrypoint: ["/bin/sh", "-c"],
    command: ["python /app/manage.py migrate --no-input"],
  });
  try {
    await client.start(name);
    const code = await client.waitExit(name, 600000);
    if (code !== 0) {
      const logs = await client.logs(name, 30).catch(() => "(no logs)");
      throw new Error(`Migration container exited ${code}: ${logs}`);
    }
    logger.info(`[Supervisor] Migrations applied for ${dbName}`);
  } finally {
    await client.remove(name, true).catch(() => {});
  }
}

async function waitEngineHealthy(engineUrl: string, timeoutMs = 120000): Promise<void> {
  const healthUrl = engineUrl.replace(/\/graphql\/?$/, "/health");
  const started = Date.now();
  let lastError = "unknown";
  while (Date.now() - started < timeoutMs) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(healthUrl, { signal: controller.signal });
        const body = (await res.json().catch(() => null)) as { db?: boolean } | null;
        if (res.ok && body?.db === true) return;
        lastError = `HTTP ${res.status}`;
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error(`Engine unhealthy after ${timeoutMs}ms (${healthUrl}): ${lastError}`);
}

async function markNode(
  shopId: string,
  patch: Partial<{ status: "pending" | "provisioning" | "active" | "stopped" | "failed"; lastError: string | null; engineUrl: string; dbName: string; containerName: string; image: string }>,
): Promise<void> {
  await db
    .insert(saleorNodes)
    .values({
      shopId,
      containerName: workerContainerName(shopId),
      engineUrl: workerEngineUrl(shopId),
      dbName: workerDbName(shopId),
      image: workerImage(),
      status: "pending",
      ...patch,
    })
    .onConflictDoUpdate({
      target: saleorNodes.shopId,
      set: { ...patch, updatedAt: new Date() },
    });
}

// In-memory overlay cache: resolution must not hit the DB per request.
const overlayCache = new Map<string, { at: number; node: NodeOverride | undefined }>();
const OVERLAY_TTL_MS = 30000;

async function refreshOverlay(shopId: string): Promise<void> {
  overlayCache.delete(shopId);
  const rows = await db
    .select()
    .from(saleorNodes)
    .where(eq(saleorNodes.shopId, shopId))
    .limit(1);
  const row = rows[0];
  overlayCache.set(shopId, {
    at: Date.now(),
    node:
      row && row.status === "active"
        ? { engineUrl: row.engineUrl, dbName: row.dbName }
        : undefined,
  });
}

/** Wire the resolution overlay (call once at boot + after every transition). */
export function initNodeProvider(): void {
  setNodeProvider((shopId) => {
    const hit = overlayCache.get(shopId);
    if (hit && Date.now() - hit.at < OVERLAY_TTL_MS) return hit.node;
    // Cache miss OUTSIDE async context: fall back to static config rather
    // than blocking resolution on a DB round-trip. ensure/stop refresh the
    // cache, so steady-state always hits memory.
    void refreshOverlay(shopId).catch((e) =>
      logger.warn(`[Supervisor] Overlay refresh failed for ${shopId}: ${e instanceof Error ? e.message : String(e)}`),
    );
    return hit?.node;
  });
}

export interface EnsureResult {
  shopId: string;
  status: string;
  engineUrl: string;
  dbName: string;
  containerName: string;
  database: "created" | "exists";
  worker: "created" | "started" | "already-running";
}

/**
 * Bring up a dedicated Saleor worker for a shop (idempotent — safe to
 * re-run; a running healthy node short-circuits to active).
 */
export async function ensureSaleorNode(
  shopId: string,
  client: DockerClient = dockerClient,
): Promise<EnsureResult> {
  const shop = getShop(shopId);
  if (!shop) throw new Error(`Unknown shop '${shopId}' (register it in SHOPS_JSON first)`);
  const id = shop.id;
  const containerName = workerContainerName(id);
  const dbName = workerDbName(id);
  const engineUrl = workerEngineUrl(id);

  await markNode(id, { status: "provisioning", lastError: null, engineUrl, dbName, containerName, image: workerImage() });
  try {
    // -1. Admission control BEFORE touching anything (no half-provisioned mess).
    await assertCapacity(client, sanitizeShopHandle(id));
    // 0. Worker image must be present (ops pulls it; never surprise-pull).
    if (!(await client.imageExists(workerImage()))) {
      throw new Error(
        `Worker image missing: ${workerImage()}. Pull it on the server first: docker pull ${workerImage()}`,
      );
    }

    // 1. Fast path: container already running + healthy → just mark active.
    const existing = await client.inspect(containerName).catch(() => null);
    let worker: EnsureResult["worker"] = "already-running";
    if (existing?.State.Running) {
      try {
        await waitEngineHealthy(engineUrl, 30000);
      } catch {
        logger.warn(`[Supervisor] ${containerName} running but unhealthy — recreating`);
        await client.stop(containerName).catch(() => {});
        await client.remove(containerName, true).catch(() => {});
        worker = "created";
      }
    } else if (existing && !existing.State.Running) {
      await client.start(containerName);
      worker = "started";
    }

    // 2. Database (cheap) + schema (Django migrations, Rust is schema-faithful).
    const database = await ensureDatabase(dbName);
    if (worker !== "already-running" || database === "created") {
      await runMigrations(client, dbName, id);
    }

    // 3. Worker container (fresh only — start path handled above).
    if (worker === "created" || !(await client.inspect(containerName).catch(() => null))) {
      const rsaKey = await readPrivateKey();
      const { memoryBytes, nanoCpus } = workerResources();
      const cfg = saleorAdminConfig();
      await client.createContainer({
        name: containerName,
        image: workerImage(),
        env: [
          `RUSTIFY_DATABASE_URL=postgres://${cfg.user}:${cfg.password}@saleor-db:5432/${dbName}`,
          `RUSTIFY_GRAPHQL_ADDR=0.0.0.0:8000`,
          `RUST_LOG=${process.env.RUST_LOG || "info"}`,
          `RSA_PRIVATE_KEY=${rsaKey}`,
        ],
        memoryBytes,
        nanoCpus,
        network: dockerNetwork(),
        labels: { [MANAGED_LABEL]: "saleor-worker", [SHOP_LABEL]: sanitizeShopHandle(id) },
      });
      await client.start(containerName);
      worker = "created";
    }

    // 4. Health gate before marking active (never route to a sick node).
    await waitEngineHealthy(engineUrl);
    await dropSaleorPools(id);
    await markNode(id, { status: "active", lastError: null });
    await refreshOverlay(id);
    logger.info(`[Supervisor] Node active: ${id} → ${engineUrl} (db ${dbName})`);
    return { shopId: id, status: "active", engineUrl, dbName, containerName, database, worker };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markNode(id, { status: "failed", lastError: message.slice(0, 2000) }).catch(() => {});
    throw error;
  }
}

export async function stopSaleorNode(
  shopId: string,
  client: DockerClient = dockerClient,
): Promise<void> {
  const id = getShop(shopId)?.id ?? sanitizeShopHandle(shopId);
  const containerName = workerContainerName(id);
  await client.stop(containerName).catch(() => {});
  await dropSaleorPools(id);
  await markNode(id, { status: "stopped", lastError: null }).catch(() => {});
  await refreshOverlay(id).catch(() => {});
  logger.info(`[Supervisor] Node stopped: ${id} (database kept)`);
}

/**
 * Self-healing reconcile loop (K8s-style control loop, single-node).
 * Every interval: for each ACTIVE node, verify its container exists and
 * runs; restart stopped ones (cheap, safe — DB + migrations already done);
 * mark failed + alert when a running container stays unhealthy (needs ops
 * judgment — never auto-delete data-bearing state).
 * Runs on worker-1 only (same pattern as the other crons). Skips silently
 * when the Docker socket is unavailable (logs once).
 */
let reconcileTimer: NodeJS.Timeout | null = null;
let socketWarned = false;

export interface NodeRow {
  shopId: string;
  containerName: string;
  engineUrl: string;
}

export async function reconcileRows(
  rows: NodeRow[],
  client: DockerClient = dockerClient,
): Promise<{ checked: number; restarted: number; failed: string[] }> {
  const result = { checked: 0, restarted: 0, failed: [] as string[] };
  for (const row of rows) {
    result.checked += 1;
    let container;
    try {
      container = await client.inspect(row.containerName);
    } catch (error) {
      if (!socketWarned) {
        logger.warn(`[Supervisor] Docker unreachable — reconcile degraded: ${error instanceof Error ? error.message : String(error)}`);
        socketWarned = true;
      }
      return result;
    }
    if (!container) {
      logger.error(`[Supervisor] Worker container missing for '${row.shopId}' — marking failed (re-run ensure to recreate)`);
      await markNode(row.shopId, { status: "failed", lastError: `container ${row.containerName} missing` }).catch(() => {});
      result.failed.push(row.shopId);
      continue;
    }
    if (!container.State.Running) {
      try {
        await client.start(row.containerName);
        await waitEngineHealthy(row.engineUrl, 60000);
        await dropSaleorPools(row.shopId);
        result.restarted += 1;
        logger.info(`[Supervisor] Worker restarted: ${row.shopId}`);
      } catch (error) {
        await markNode(row.shopId, {
          status: "failed",
          lastError: `restart failed: ${error instanceof Error ? error.message : String(error)}`.slice(0, 2000),
        }).catch(() => {});
        result.failed.push(row.shopId);
      }
      continue;
    }
    try {
      await waitEngineHealthy(row.engineUrl, 15000);
    } catch {
      await markNode(row.shopId, { status: "failed", lastError: "running but unhealthy" }).catch(() => {});
      result.failed.push(row.shopId);
    }
  }
  return result;
}

export async function reconcileSaleorNodes(client: DockerClient = dockerClient): Promise<{
  checked: number;
  restarted: number;
  failed: string[];
}> {
  const empty = { checked: 0, restarted: 0, failed: [] as string[] };
  let rows;
  try {
    rows = await db.select().from(saleorNodes).where(eq(saleorNodes.status, "active"));
  } catch (error) {
    logger.warn(`[Supervisor] Reconcile skipped (registry unreadable): ${error instanceof Error ? error.message : String(error)}`);
    return empty;
  }
  return reconcileRows(
    rows.map((r) => ({ shopId: r.shopId, containerName: r.containerName, engineUrl: r.engineUrl })),
    client,
  );
}

export function startNodeReconciler(intervalMs?: number): void {
  if (reconcileTimer) return;
  const every = Math.max(
    60000,
    intervalMs ?? (parseInt(process.env.SALEOR_RECONCILE_MS || "300000", 10) || 300000),
  );
  logger.info(`[Supervisor] Self-healing reconcile every ${every / 1000}s`);
  reconcileTimer = setInterval(() => {
    reconcileSaleorNodes().catch((error) => {
      logger.error(`[Supervisor] Reconcile cycle error: ${error instanceof Error ? error.message : String(error)}`);
    });
  }, every);
}

export function stopNodeReconciler(): void {
  if (reconcileTimer) {
    clearInterval(reconcileTimer);
    reconcileTimer = null;
  }
}

export async function saleorNodeStatus(shopId: string, client: DockerClient = dockerClient) {
  const id = getShop(shopId)?.id ?? sanitizeShopHandle(shopId);
  const rows = await db
    .select()
    .from(saleorNodes)
    .where(eq(saleorNodes.shopId, id))
    .limit(1);
  const row = rows[0] ?? null;
  const container = await client.inspect(workerContainerName(id)).catch(() => null);
  let healthy: boolean | null = null;
  if (container?.State.Running && row?.status === "active") {
    try {
      await waitEngineHealthy(row.engineUrl, 10000);
      healthy = true;
    } catch {
      healthy = false;
    }
  } else if (container) {
    healthy = false;
  }
  return {
    shopId: id,
    registered: !!row,
    status: row?.status ?? "unregistered",
    engineUrl: row?.engineUrl ?? workerEngineUrl(id),
    dbName: row?.dbName ?? workerDbName(id),
    container: container
      ? { running: container.State.Running, health: container.State.Health?.Status ?? null }
      : null,
    healthy,
    lastError: row?.lastError ?? null,
  };
}
