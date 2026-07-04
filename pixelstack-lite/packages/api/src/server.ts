import http from 'http';
import { createApp } from './app.js';
import { PORT } from './config/index.js';
import { logger } from './utils/logger.js';
import { checkDatabaseHealth } from './config/drizzle.js';

process.on('uncaughtException', (err) => {
  logger.error('UNCAUGHT EXCEPTION! Shutting down...', err);
  process.exit(1);
});

const startServer = async () => {
  try {
    logger.info('Starting server initialization...');

    try {
      const health = await checkDatabaseHealth();
      if (health.healthy) {
        logger.info(`SQLite database ready`);
      } else {
        logger.warn('Database health check failed', health);
      }
    } catch (err) {
      logger.warn('Database test query failed', err as any);
    }

    const app = createApp();
    const server = http.createServer(app);

    server.listen(PORT, () => {
      logger.info(`API running on port ${PORT} [${process.env.NODE_ENV}]`);
    });

    const shutdown = (signal: string) => {
      logger.info(`${signal} received. Closing...`);
      server.close(() => {
        logger.info('HTTP server closed.');
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10_000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (err) {
    logger.error('Fatal startup error:', err);
    process.exit(1);
  }
};

startServer();
