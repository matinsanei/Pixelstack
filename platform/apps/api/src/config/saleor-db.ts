// src/config/saleor-db.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { logger } from '../utils/logger.js';
import { defaultShop, getShop, listShops, type ShopConfig } from './shops.js';

function makePool(s: ShopConfig): Pool {
  const pool = new Pool({
    host: s.saleorDb.host,
    port: s.saleorDb.port,
    user: s.saleorDb.user,
    password: s.saleorDb.password,
    database: s.saleorDb.database,
    max: 10,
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
    const shop = getShop(shopId) ?? defaultShop();
    p = makePool(shop);
    pools.set(shop.id, p);
  }
  return p;
}

export function saleorDbFor(shopId?: string): ReturnType<typeof drizzle> {
  const shop = (shopId && getShop(shopId)) || defaultShop();
  let db = dbs.get(shop.id);
  if (!db) {
    db = drizzle(poolFor(shop.id));
    dbs.set(shop.id, db);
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

/** All shop pools (views-refresh / bootstrapper loops over these). */
export function allSaleorDbs(): Array<{ shopId: string; db: ReturnType<typeof drizzle> }> {
  return listShops().map((s) => ({ shopId: s.id, db: saleorDbFor(s.id) }));
}