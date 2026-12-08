/**
 * Stories GC: hourly hard-delete of long-expired stories.
 *
 * Reads already filter `expires_at > NOW()`, so expiry is instant from the
 * client's view. This cron only reaps corpses (>7 days past expiry) to keep
 * the table small — views cascade, story media rows cascade, bucket objects
 * follow the orphan lifecycle rule. Best-effort: a missed tick only delays
 * disk reclamation, never correctness.
 *
 * Singleton discipline (same as the other crons): worker-1 in clustered
 * production, the single process otherwise — see server.ts wiring.
 */
import { sql } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { logger } from "../utils/logger.js";
import { safely } from "../utils/safely.js";

const INTERVAL_MS = 60 * 60 * 1000;
const GRACE_DAYS = 7;

async function collectOnce() {
  try {
    const out = await db.execute(
      sql`DELETE FROM social_stories WHERE expires_at < NOW() - ${`${GRACE_DAYS} days`}::interval`,
    );
    const n = out?.rowCount ?? 0;
    if (n > 0) logger.info(`[StoriesGC] reaped ${n} expired stories`);
  } catch (err) {
    logger.warn(`[StoriesGC] collect failed (best-effort): ${err?.message || err}`);
  }
}

export function startStoriesGcCron() {
  // Jittered first run (5-15min after boot) so deploys don't stampede PG.
  const first = 5 * 60 * 1000 + Math.floor(Math.random() * 10 * 60 * 1000);
  const t = setTimeout(function tick() {
    safely(collectOnce().finally(() => {
      const next = setInterval(() => safely(collectOnce()), INTERVAL_MS);
      next.unref?.();
    }));
  }, first);
  t.unref?.();
  logger.info("[StoriesGC] hourly stories reaper scheduled");
}
