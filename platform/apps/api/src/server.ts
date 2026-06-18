import http from 'http';
import cluster from 'cluster';
import { createApp, ensureSaleorViews } from './app.js';
import { PORT } from './config/index.js';
import { logger } from './utils/logger.js';
import { db } from './config/drizzle.js';
import { warmAllCaches } from './services/cache-warming.service.js';
import { initializeSearchIndex } from './services/search.service.js';

const WORKERS = parseInt(process.env.WORKERS || '1', 10);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

if (cluster.isPrimary && IS_PRODUCTION && WORKERS > 1) {
  logger.info(`🔱 Master ${process.pid}: spawning ${WORKERS} workers (Node ${process.version})`);
  // Run one-time startup tasks in master — workers are HTTP-only
  ensureSaleorViews().catch(err => logger.error('❌ Saleor DB init failed:', err));
  for (let i = 0; i < WORKERS; i++) cluster.fork();
  cluster.on('exit', (worker, code, signal) => {
    logger.warn(`⚠️ Worker ${worker.process.pid} died [${signal || code}] — restarting...`);
    cluster.fork();
  });
} else {
  process.on('uncaughtException', (err) => {
    logger.error('🔥 UNCAUGHT EXCEPTION! Shutting down...', err);
    process.exit(1);
  });

  const startServer = async () => {
    try {
      logger.info('⏳ Starting server initialization...');

      // In single-process mode (dev / WORKERS=1) run init here.
      // In cluster mode this already ran in the master branch above.
      if (!IS_PRODUCTION || WORKERS <= 1) {
        ensureSaleorViews().catch(err => logger.error('❌ Saleor DB init failed:', err));
      }

      try {
        const now = await db.execute('SELECT NOW()');
        const ts = (now as any)?.rows?.[0]?.now || now;
        logger.info(`✅ Connected to Postgres! Time: ${ts}`);
      } catch (err) {
        logger.warn('⚠️ Postgres test query failed', err as any);
      }

      const app = createApp();
      const server = http.createServer(app);

      server.listen(PORT, () => {
        logger.info(`🚀 API running on port ${PORT} [${process.env.NODE_ENV}]`);

        // Non-blocking background tasks
        Promise.allSettled([
          warmAllCaches(),
          initializeSearchIndex(),
        ]).then(results => {
          results.forEach((r, i) => {
            if (r.status === 'rejected') logger.warn(`⚠️ Startup task ${i} failed:`, r.reason);
          });
          logger.info('🔥 Background startup tasks complete');
        });
      });

      const shutdown = (signal: string) => {
        logger.info(`👋 ${signal} received. Closing...`);
        server.close(() => {
          logger.info('🛑 HTTP server closed.');
          process.exit(0);
        });
        setTimeout(() => process.exit(1), 10_000);
      };

      process.on('SIGTERM', () => shutdown('SIGTERM'));
      process.on('SIGINT', () => shutdown('SIGINT'));

    } catch (err) {
      logger.error('❌ Fatal startup error:', err);
      process.exit(1);
    }
  };

  startServer();
}
