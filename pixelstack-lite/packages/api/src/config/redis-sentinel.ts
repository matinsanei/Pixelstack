import { Redis } from 'ioredis';
import { logger } from '../utils/logger.js';

const REDIS_HOST = process.env.REDIS_HOST || 'localhost';
const REDIS_PORT = parseInt(process.env.REDIS_PORT || '6379');
const REDIS_PASSWORD = process.env.REDIS_PASSWORD || undefined;
const REDIS_DB = parseInt(process.env.REDIS_DB || '0');

const redisOpts = {
  host: REDIS_HOST,
  port: REDIS_PORT,
  password: REDIS_PASSWORD,
  db: REDIS_DB,
  connectTimeout: 5000,
  retryStrategy: (times: number) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  enableOfflineQueue: true,
  maxRetriesPerRequest: 3,
};

export const redisClient = new Redis(redisOpts);

redisClient.on('connect', () => logger.info('Redis connected'));
redisClient.on('ready', () => logger.info('Redis ready'));
redisClient.on('error', (err) => logger.error('Redis error:', err));
redisClient.on('close', () => logger.warn('Redis connection closed'));

export const redisPubSubClient = new Redis(redisOpts);
redisPubSubClient.on('error', (err) => logger.error('Redis PubSub error:', err));

process.on('SIGINT', async () => {
  await redisClient.quit();
  await redisPubSubClient.quit();
});

process.on('SIGTERM', async () => {
  await redisClient.quit();
  await redisPubSubClient.quit();
});

export async function checkRedisHealth() {
  try {
    const pong = await redisClient.ping();
    return { healthy: pong === 'PONG' };
  } catch (error) {
    return { healthy: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function getRedisStats() {
  try {
    const dbsize = await redisClient.dbsize();
    return { dbsize };
  } catch {
    return null;
  }
}
