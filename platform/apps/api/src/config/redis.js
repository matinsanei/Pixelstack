import { createClient } from 'redis';
import { logger } from '../utils/logger.js';
import { REDIS_URL } from './index.js'; // The Redis address comes from the central config

// 1. Create a new Redis client from the connection address
const redisClient = createClient({
  url: REDIS_URL
});

// 2. Listen to client events to stay aware of the connection state
// This is very useful for debugging

redisClient.on('connect', () => {
  logger.info('Connecting to Redis server...');
});

redisClient.on('ready', () => {
  // Use the custom logger to report the successful connection
  logger.success('✅ Successfully connected and ready to use Redis.');
});

redisClient.on('error', (err) => {
  logger.error('Redis connection error:', err);
});

redisClient.on('end', () => {
    logger.warn('Connection to Redis has been closed.');
});

// 3. Create an async function to establish the connection
// This keeps the rest of the app from blocking if the initial connection fails
(async () => {
  try {
    await redisClient.connect();
  } catch (err) {
    logger.error('Could not establish an initial connection with Redis:', err);
  }
})();


// 4. Export the connected client so the rest of the app (e.g. seo.controller.js) can use it
export default redisClient;
