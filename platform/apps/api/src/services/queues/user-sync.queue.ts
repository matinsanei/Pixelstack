import { Queue } from 'bullmq';
import { logger } from '../../utils/logger.js';
import { Redis } from 'ioredis';

// Reuse existing Redis instance or create a new dedicated one for queues
// For architecture mockup:
const connection = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD
});

export const UserSyncQueueName = 'user-creation-sync';

// Initialize the queue
export const userSyncQueue = new Queue(UserSyncQueueName, {
    connection,
    defaultJobOptions: {
        attempts: 5,
        backoff: {
            type: 'exponential',
            delay: 5000,
        },
        removeOnComplete: true,
    },
});

export interface UserSyncPayload {
    userId: string;
    email: string;
    createCheckout?: boolean;
    channel?: string;
}

/**
 * Enqueue a job to create/sync a user in Saleor and optionally initialize their checkout
 */
export async function enqueueUserSync(payload: UserSyncPayload) {
    try {
        await userSyncQueue.add('sync-user', payload, {
            jobId: `sync-${payload.userId}`, // Deduplication per user
        });
        logger.info(`[UserSyncQueue] Enqueued sync job for user ${payload.userId}`);
    } catch (error: any) {
        logger.error(`[UserSyncQueue] Failed to enqueue job for user ${payload.userId}:`, error);
        throw error;
    }
}
