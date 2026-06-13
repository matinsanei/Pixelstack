/**
 * Redis Sentinel Client Configuration
 * Purpose: اتصال به Redis با High Availability و failover خودکار
 */

import { Redis } from 'ioredis';
import { logger } from '../utils/logger.js';

// ✅ Sentinel Configuration
const SENTINEL_HOSTS = (process.env.REDIS_SENTINEL_HOSTS || 'localhost:26379,localhost:26380,localhost:26381')
  .split(',')
  .map(host => {
    const [hostname, portRaw] = host.trim().split(':');

    // Safe & Enterprise parsing
    const port = portRaw ? parseInt(portRaw, 10) : 26379;

    return {
      host: hostname,
      port: Number.isFinite(port) ? port : 26379, // Final fallback
    };
  });

const REDIS_MASTER_NAME = process.env.REDIS_MASTER_NAME || 'mymaster';
const REDIS_PASSWORD = process.env.REDIS_PASSWORD || undefined;
const REDIS_DB = parseInt(process.env.REDIS_DB || '0');

// ✅ Create Redis client با Sentinel support
export const redisClient = new Redis({
  sentinels: SENTINEL_HOSTS,
  name: REDIS_MASTER_NAME,
  password: REDIS_PASSWORD,
  db: REDIS_DB,
  
  // Connection settings
  connectTimeout: 10000,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    logger.warn(`Redis connection retry attempt ${times}, delay: ${delay}ms`);
    return delay;
  },
  
  // Sentinel options
  sentinelRetryStrategy: (times) => {
    const delay = Math.min(times * 100, 3000);
    logger.warn(`Sentinel retry attempt ${times}, delay: ${delay}ms`);
    return delay;
  },
  
  // Enable offline queue
  enableOfflineQueue: true,
  
  // Max retry time
  maxRetriesPerRequest: 3,
});

// ✅ Event Handlers
redisClient.on('connect', () => {
  logger.info('✅ Redis client connected');
});

redisClient.on('ready', () => {
  logger.info('✅ Redis client ready');
});

redisClient.on('error', (err) => {
  logger.error('❌ Redis client error:', err);
});

redisClient.on('close', () => {
  logger.warn('⚠️  Redis connection closed');
});

redisClient.on('reconnecting', () => {
  logger.info('🔄 Redis reconnecting...');
});

redisClient.on('+switch-master', (data) => {
  logger.info('🔄 Redis master switched:', data);
});

redisClient.on('+sentinel', (data) => {
  logger.info('🛡️  Sentinel event:', data);
});

// ✅ Create separate client for Pub/Sub
export const redisPubSubClient = new Redis({
  sentinels: SENTINEL_HOSTS,
  name: REDIS_MASTER_NAME,
  password: REDIS_PASSWORD,
  db: REDIS_DB,
});

redisPubSubClient.on('error', (err) => {
  logger.error('❌ Redis Pub/Sub error:', err);
});

// ✅ Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('🛑 Shutting down Redis clients...');
  await redisClient.quit();
  await redisPubSubClient.quit();
  logger.info('✅ Redis clients closed');
});

process.on('SIGTERM', async () => {
  logger.info('🛑 Shutting down Redis clients...');
  await redisClient.quit();
  await redisPubSubClient.quit();
  logger.info('✅ Redis clients closed');
});

// ✅ Health Check
export async function checkRedisHealth() {
  try {
    const pong = await redisClient.ping();
    const info = await redisClient.info('server');
    
    return {
      healthy: pong === 'PONG',
      info: info,
      role: await redisClient.role(),
    };
  } catch (error) {
    logger.error('❌ Redis health check failed:', error);
    return {
      healthy: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// ✅ Get Redis Stats
export async function getRedisStats() {
  try {
    const info = await redisClient.info();
    const dbsize = await redisClient.dbsize();
    const memory = await redisClient.info('memory');
    
    return {
      dbsize,
      info,
      memory,
    };
  } catch (error) {
    logger.error('❌ Failed to get Redis stats:', error);
    return null;
  }
}

// redisClient is already the named export — use that directly
