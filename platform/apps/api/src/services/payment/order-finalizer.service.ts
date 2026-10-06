import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import { redisClient } from '../cache.service.js';
import { runAcrossShops } from '../../core/tenant-scope.js';

// Fast async order finalizer.
//
// When a payment is verified, the callback now redirects the customer instantly
// instead of blocking ~4s building the Saleor order synchronously. This cron
// picks up those paid-but-not-yet-finalized orders and builds the Saleor order
// in the background, so the customer never waits on the wire.
//
// It reuses the battle-tested `reconcileOrder` machinery (atomic claim, retry,
// exponential backoff, dead-letter) from the 5-minute reconciliation safety net,
// but runs at much higher frequency with a lightweight limit-scoped query so a
// few hot rows don't rescan the whole 24h window every cycle.

const FINALIZER_INTERVAL_MS = 3000; // 3s
const FINALIZER_LOCK_KEY = 'order-finalizer:running';
const FINALIZER_LOCK_TTL = 20; // seconds — must exceed one drain cycle
const FINALIZER_BATCH = 10;
// Bounded parallelism — customers must never wait behind a serial loop.
const FINALIZER_CONCURRENCY = Math.max(1, Math.min(8, Number(process.env.ORDER_FINALIZER_CONCURRENCY || 4)));

interface PendingFinalization {
  orderId: string;
  orderNumber: string;
  totalAmount: string;
  currency: string | null;
  createdAt: Date | null;
  retryCount: number;
  lastRetryAt: Date | null;
}

function runWithConcurrency<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let index = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (index < items.length) {
      const item = items[index] as T;
      index++;
      await fn(item);
    }
  });
  return Promise.all(workers).then(() => undefined);
}

// Lightweight, index-friendly: only orders created in the last 30 minutes that
// are paid and not yet finalized, ordered oldest-first (longest-waiting first).
export async function findPendingFinalizations(): Promise<PendingFinalization[]> {
  try {
    const result = await db.execute(sql`
      SELECT
        o.id as order_id,
        o.order_number,
        o.total_amount,
        o.currency,
        o.created_at,
        COALESCE((o.metadata->>'retry_count')::int, 0) as retry_count,
        (o.metadata->>'last_retry_at')::timestamptz as last_retry_at
      FROM orders o
      WHERE o.payment_status = 'paid'
        AND (o.saleor_order_id IS NULL OR o.saleor_order_id = '' OR o.saleor_order_id = 'pending')
        AND o.created_at > NOW() - INTERVAL '30 minutes'
      ORDER BY o.created_at ASC
      LIMIT ${FINALIZER_BATCH}
    `);

    return result.rows.map((row: any) => ({
      orderId: String(row.order_id),
      orderNumber: row.order_number,
      totalAmount: row.total_amount,
      currency: row.currency ?? null,
      createdAt: row.created_at,
      retryCount: row.retry_count,
      lastRetryAt: row.last_retry_at ?? null,
    }));
  } catch (error: any) {
    if (error.code === '42P01' || error.code === '42703') {
      logger.warn(`[OrderFinalizer] Table or column missing — cron will skip until schema is applied. Detail: ${error.message}`);
      return [];
    }
    throw error;
  }
}

export async function runFinalizerCycle(): Promise<void> {
  const { isDueForRetry } = await import('./reconciliation.service.js');
  const MAX_RETRY_ATTEMPTS = 5;
  const pending = (await findPendingFinalizations())
    .filter((o) => o.retryCount < MAX_RETRY_ATTEMPTS)
    .filter(isDueForRetry);
  if (pending.length === 0) return;

  logger.info(`[OrderFinalizer] Found ${pending.length} paid order(s) awaiting finalization (concurrency=${FINALIZER_CONCURRENCY})`);

  await runWithConcurrency(pending, FINALIZER_CONCURRENCY, async (order) => {
    const { reconcileOrder } = await import('./reconciliation.service.js');
    try {
      const ok = await reconcileOrder(order);
      if (!ok) {
        logger.warn(`[OrderFinalizer] Finalize attempt failed for ${order.orderNumber} (will retry per backoff)`);
      }
    } catch (err: any) {
      logger.error(`[OrderFinalizer] Unexpected error finalizing ${order.orderNumber}: ${err.message}`);
    }
  });
}

let finalizerTimer: NodeJS.Timeout | null = null;

export function startOrderFinalizer(): void {
  if (finalizerTimer) return;

  logger.info(`[OrderFinalizer] Starting — checking every ${FINALIZER_INTERVAL_MS / 1000}s`);

  finalizerTimer = setInterval(async () => {
    // Redis lock ensures only ONE process/worker runs the finalizer at a time,
    // even with N API cluster workers. Others skip the cycle.
    const acquired = await redisClient.set(FINALIZER_LOCK_KEY, '1', 'EX', FINALIZER_LOCK_TTL, 'NX');
    if (!acquired) {
      logger.warn('[OrderFinalizer] Another worker is running — skipping this cycle');
      return;
    }

    try {
      // Phase-1 multi-tenancy: one cycle per shop under explicit tenant
      // context (see reconciliation.service for why — RLS hides contextless
      // rows as app_user). Sequential shops; the lock above forbids overlap.
      await runAcrossShops(async (shopId) => {
        logger.info(`[OrderFinalizer] Cycle for shop '${shopId}'`);
        await runFinalizerCycle();
      });
    } catch (error: any) {
      logger.error(`[OrderFinalizer] Cycle error: ${error.message || error}`, {
        code: error.code,
        detail: error.detail,
      });
    } finally {
      await redisClient.del(FINALIZER_LOCK_KEY).catch(() => { });
    }
  }, FINALIZER_INTERVAL_MS);
}

export function stopOrderFinalizer(): void {
  if (finalizerTimer) {
    clearInterval(finalizerTimer);
    finalizerTimer = null;
    logger.info('[OrderFinalizer] Stopped');
  }
}
