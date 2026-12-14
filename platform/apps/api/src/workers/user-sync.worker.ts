import cluster from 'cluster';
import { Worker, Job } from 'bullmq';
import { logger } from '../utils/logger.js';
import { Redis } from 'ioredis';
import { UserSyncQueueName, UserSyncPayload } from '../services/queues/user-sync.queue.js';
import { db } from '../config/drizzle.js';
import { users } from '../db/schema.js';
import { eq, sql } from 'drizzle-orm';
import { ensureSaleorCustomer } from '../services/saleor-user.service.js';

let userSyncWorker: Worker<UserSyncPayload> | null = null;

// Only execute the worker on the primary thread to prevent multiple DB/Redis connections per worker cluster
if (cluster.isPrimary) {
    const connection = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD,
        maxRetriesPerRequest: null,
    });

    userSyncWorker = new Worker<UserSyncPayload>(
        UserSyncQueueName,
        async (job: Job<UserSyncPayload>) => {
            const { userId, email, createCheckout, channel } = job.data;
            logger.info(`[UserSyncWorker] Processing sync for user ${userId} (${email})`);

            try {
                const saleorUser = await ensureSaleorCustomer(userId);

                if (!saleorUser || !saleorUser.saleorUserId) {
                    throw new Error(`Failed to create/retrieve Saleor customer for userId ${userId}`);
                }

                // 2. Save the saleor_id to our local Postgres users table
                await db.update(users)
                    .set({ saleorId: saleorUser.saleorUserId })
                    .where(eq(users.id, userId));

                logger.info(`[UserSyncWorker] Saved saleorId ${saleorUser.saleorUserId} for user ${userId}`);

                // 3. Optional Checkout Creation pre-flight
                if (createCheckout) {
                    const cartRes = await db.execute(sql`SELECT id, items, metadata FROM carts WHERE user_id = ${userId}::uuid LIMIT 1`);
                    const cart = cartRes.rows[0];
                    if (cart && (cart as any).metadata?.saleorCheckoutId) {
                        logger.info(`[UserSyncWorker] Cart ${cart.id} already has checkout ${(cart as any).metadata.saleorCheckoutId}; skipping pre-flight initialization`);
                    } else if (cart && Array.isArray((cart as any).items) && (cart as any).items.length > 0) {
                        const { createCheckoutWithLines } = await import('../services/cart-service/index.js');
                        const { enrichCartItems } = await import('../services/cartLocal.service.js');
                        const enrichedItems = await enrichCartItems((cart as any).items);
                        const lines = enrichedItems.map((item: any) => ({
                            variantId: item.variantId,
                            quantity: item.quantity,
                        }));
                        const checkoutResult = await createCheckoutWithLines(lines, channel || (cart as any).metadata?.channel || 'default-channel', userId);
                        const checkoutFingerprint = lines
                            .map((l) => `${l.variantId}:${l.quantity || 1}`)
                            .sort()
                            .join('|');
                        const metaUnchanged = (cart as any).metadata == null
                            ? sql`metadata IS NULL`
                            : sql`metadata = ${JSON.stringify((cart as any).metadata)}::jsonb`;

                        // Save checkpoint inside the cart only if the cart has not changed since read
                        const updateRes = await db.execute(sql`
                            UPDATE carts
                            SET metadata = CASE
                                WHEN jsonb_typeof(metadata) = 'array' THEN '{}'::jsonb
                                ELSE COALESCE(metadata, '{}'::jsonb)
                            END || ${JSON.stringify({
                                saleorCheckoutId: checkoutResult.checkoutId,
                                saleorCheckoutFingerprint: checkoutFingerprint,
                            })}::jsonb
                            WHERE id = ${cart.id}::uuid
                              AND items = ${JSON.stringify((cart as any).items)}::jsonb
                              AND ${metaUnchanged}
                            RETURNING id
                        `);
                        if (updateRes.rows.length > 0) {
                            logger.info(`[UserSyncWorker] Prepared checkout ${checkoutResult.checkoutId} for user ${userId}`);
                        } else {
                            logger.info(`[UserSyncWorker] Cart ${cart.id} changed during checkout prep; skipped checkpoint for ${checkoutResult.checkoutId}`);
                        }
                    }
                }

                return { success: true, saleorId: saleorUser.saleorUserId };
            } catch (error: any) {
                logger.error(`[UserSyncWorker] Error syncing user ${userId}:`, error.message);
                throw error; // Let BullMQ handle retries
            }
        },
        { connection }
    );

    userSyncWorker.on('completed', (job: Job) => {
        logger.info(`[UserSyncWorker] Job ${job.id} uniquely completed.`);
    });

    userSyncWorker.on('failed', (job: Job | undefined, err: Error) => {
        logger.warn(`[UserSyncWorker] Job ${job?.id} failed with ${err.message}`);
    });
}

export { userSyncWorker };
