// src/config/saleor-db.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { logger } from '../utils/logger.js';
import { defaultShop, getShop, listShops, requireShopSaleorDb, type ShopConfig } from './shops.js';
import { RequestContextStore } from '../core/request-context.js';

function shopPoolMax(): number {
  // Connection budget: saleor-db caps at 200 total. Per-shop pools stay
  // small (idle shops hold ~0 — node-pg creates lazily); bursts cap here.
  const v = parseInt(process.env.SALEOR_SHOP_POOL_MAX || "5", 10);
  return Number.isFinite(v) && v > 0 ? Math.min(v, 20) : 5;
}

function makePool(s: ShopConfig): Pool {
  const pool = new Pool({
    host: s.saleorDb.host,
    port: s.saleorDb.port,
    user: s.saleorDb.user,
    password: s.saleorDb.password,
    database: s.saleorDb.database,
    max: shopPoolMax(),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  pool.on('error', (err) => {
    logger.error(`❌ Saleor DB pool error [${s.id}]`, err);
  });
  return pool;
}

// Fleet: one pool per shop DB (single shared PG cluster, N databases).
// Pools are created lazily and cached; the legacy `saleorDb` export is the
// default shop's pool, so all existing imports keep working unchanged.
const pools = new Map<string, Pool>();
const dbs = new Map<string, ReturnType<typeof drizzle>>();

function poolFor(shopId: string): Pool {
  let p = pools.get(shopId);
  if (!p) {
    // Fail-closed: unprovisioned shops throw instead of sharing a DB.
    const cfg = requireShopSaleorDb(shopId);
    const shop = getShop(shopId) ?? defaultShop();
    p = makePool({ ...shop, saleorDb: cfg });
    pools.set(shop.id, p);
  }
  return p;
}

/**
 * Drop cached pools for a shop (supervisor calls this after re-provisioning
 * a node with a new database — otherwise the old pool keeps serving).
 */
export async function dropSaleorPools(shopId: string): Promise<void> {
  const id = (shopId || "").trim();
  for (const key of [...dbs.keys()]) {
    if (key === id || key.startsWith(`${id}:`)) dbs.delete(key);
  }
  const pool = pools.get(id);
  if (pool) {
    pools.delete(id);
    try {
      await pool.end();
    } catch {
      // Best-effort; a half-closed pool is still unreferenced afterwards.
    }
  }
}

export function saleorDbFor(shopId?: string): ReturnType<typeof drizzle> {
  // Fail-closed: unprovisioned shops throw instead of sharing a DB.
  const cfg = requireShopSaleorDb(shopId || defaultShop().id);
  const shop = (shopId && getShop(shopId)) || defaultShop();
  const key = `${shop.id}:${cfg.database}`;
  let db = dbs.get(key);
  if (!db) {
    db = drizzle(poolFor(shop.id));
    dbs.set(key, db);
  }
  return db;
}

async function closeAll(): Promise<void> {
  for (const [id, p] of pools) {
    await p.end();
    logger.info(`Saleor DB pool closed [${id}]`);
  }
}

process.on('SIGTERM', () => {
  void closeAll();
});

export const saleorDb = saleorDbFor();

/**
 * Request-scoped Saleor DB: resolves the shop from AsyncLocalStorage.
 * Drop-in replacement for the `saleorDb` singleton in request paths —
 * readers always hit their OWN shop's engine database, never default's.
 * Outside a request (warmers, boot) it IS the legacy default (identical).
 * Unprovisioned shops throw (ShopNotProvisionedError) instead of leaking.
 */
export function saleorDbForContext(): ReturnType<typeof drizzle> {
  let shopId = defaultShop().id;
  try {
    const rawId = RequestContextStore.get()?.shopId;
    if (rawId && (rawId !== 'default' || getShop('default'))) {
      shopId = rawId;
    }
  } catch {
    // No ALS (scripts, early boot) → legacy default engine.
  }
  return saleorDbFor(shopId);
}

/** All shop pools (views-refresh / bootstrapper loops over these). */
export function allSaleorDbs(): Array<{ shopId: string; db: ReturnType<typeof drizzle> }> {
  return listShops().map((s) => ({ shopId: s.id, db: saleorDbFor(s.id) }));
}