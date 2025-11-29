import http from 'http';
import createApp from './app.js';
import { PORT } from './config/index.js';
import { logger } from './utils/logger.js';
import { initializeSearchIndex } from './services/search.service.js';

process.on('uncaughtException', (err) => {
  logger.error('UNCAUGHT EXCEPTION! Shutting down...', err as any);
  process.exit(1);
});

const startServer = async () => {
  try {
    // Database / other initializations can go here (connect postgres/redis etc)
    logger.info('Databases (if any) should be connected here');

    const app = createApp();
    const server = http.createServer(app);

    server.listen(PORT, () => {
      logger.info(`🚀 Orchestrator API running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV}`);

      if (process.env.DISABLE_SALEOR_SEARCH !== 'true') {
        initializeSearchIndex().catch((err) => logger.error('Search Index Init Failed', err as any));
      }
    });

    const shutdown = (signal: string) => {
      logger.info(`${signal} received — shutting down gracefully`);
      server.close(() => {
        logger.info('HTTP server closed.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    logger.error('Failed to start server:', err as any);
    process.exit(1);
  }
};

startServer();
