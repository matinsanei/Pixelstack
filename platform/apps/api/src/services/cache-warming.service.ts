/**
 * Cache Warming Service (MVP Version)
 * Purpose: Minimal functional version with TODO placeholders
 */

import { multiTierSet } from './multi-tier-cache.service.js';
import { getDbReplica } from '../config/database-pool.js';
import { logger } from '../utils/logger.js';
import { sql } from 'drizzle-orm';

/**
 * Warm up user data (MVP)
 */
export async function warmUserCache(limit: number = 1000): Promise<number> {
  logger.info(`🔥 Warming user cache (limit: ${limit})...`);

  try {
    const db = getDbReplica(); // used immediately below

    // TODO: Replace with real query once schema is finalized
    const result = await db.execute(sql.raw(`
      SELECT id, email, first_name, last_name, role, is_active, metadata
      FROM users
      WHERE is_active = true
      ORDER BY id DESC
      LIMIT ${limit}
    `));

    let warmed = 0;

    for (const user of result.rows) {
      await multiTierSet(`user:${user.id}`, user, {
        l1TTL: 600,
        l2TTL: 1800,
      });
      warmed++;
    }

    logger.info(`✅ Warmed ${warmed} user caches`);
    return warmed;

  } catch (err) {
    logger.error("❌ Error warming user cache:", err);
    return 0;
  }
}

/**
 * Warm products (MVP Placeholder)
 */
export async function warmProductCache(): Promise<number> {
  logger.info("⚠️ warmProductCache: TODO – not implemented yet");
  return 0;
}

/**
 * Warm categories (MVP Placeholder)
 */
export async function warmCategoryCache(): Promise<number> {
  logger.info("⚠️ warmCategoryCache: TODO – not implemented yet");
  return 0;
}

/**
 * Warm config (MVP)
 */
export async function warmConfigCache(): Promise<number> {
  logger.info('🔥 Warming config cache...');

  try {
    // TODO: Replace static config with DB-driven config
    await multiTierSet('config:app', { version: 'MVP' }, {
      l1TTL: 3600,
      l2TTL: 7200,
    });

    logger.info('✅ Config cache warmed');
    return 1;

  } catch (err) {
    logger.error("❌ Error warming config cache:", err);
    return 0;
  }
}

/**
 * Warm all caches
 */
export async function warmAllCaches(): Promise<void> {
  logger.info("🔥🔥🔥 Starting cache warming (MVP)");

  const start = Date.now();
  let total = 0;

  total += await warmConfigCache();
  total += await warmUserCache(100); // reduced for MVP
  total += await warmProductCache();
  total += await warmCategoryCache();

  const duration = Date.now() - start;

  logger.info(`✅ Cache warming completed: ${total} items in ${duration}ms`);
}

export default {
  warmUserCache,
  warmProductCache,
  warmCategoryCache,
  warmConfigCache,
  warmAllCaches,
};
