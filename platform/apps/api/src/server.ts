import http from 'http';
import cluster from 'cluster';
import { createApp } from './app.js'; // ✅ تغییر: استفاده از named import
import { PORT } from './config/index.js';
import { logger } from './utils/logger.js';
import { db } from './config/drizzle.js';
// MongoDB removed - now using PostgreSQL only
import { initializeSearchIndex } from './services/search.service.js';

console.log('🔥 HOT RELOAD TEST - POLLING MODE -', new Date().toISOString());

// ✅ Cluster: multi-core support
// WORKERS env var controls how many workers spawn (default: 1 for dev, 4 for prod)
const WORKERS = parseInt(process.env.WORKERS || '1', 10);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

if (cluster.isPrimary && IS_PRODUCTION && WORKERS > 1) {
  console.log(`🔱 Master ${process.pid}: spawning ${WORKERS} workers (Node ${process.version})`);
  for (let i = 0; i < WORKERS; i++) cluster.fork();
  cluster.on('exit', (worker, code, signal) => {
    console.warn(`⚠️  Worker ${worker.process.pid} died [${signal || code}] — restarting...`);
    cluster.fork();
  });
} else {
  // Catch unhandled errors
  process.on('uncaughtException', (err) => {
    logger.error('🔥 UNCAUGHT EXCEPTION! Shutting down...', err);
    process.exit(1);
  });

  const startServer = async () => {
    try {
      logger.info('⏳ Starting server initialization...');

      // 1. Database Connection - PostgreSQL Only
      logger.info('✅ Using PostgreSQL (via Drizzle ORM)');
      
      // Quick test: check Postgres connection
      try {
        const now = await db.execute('SELECT NOW()');
        // drizzle's execute result may differ; fallback safely
        const ts = (now as any)?.rows?.[0]?.now || now;
        logger.info(`✅ Connected to Postgres Cluster! Time: ${ts}`);
      } catch (err) {
        logger.warn('⚠️ Postgres test query failed', err as any);
      }
      
      logger.info('✅ Database Ready');

      // 2. Initialize Express App
      const app = createApp(); // ✅ حالا درست کار می‌کند
      
      const server = http.createServer(app);

      // 3. Start Listener
      server.listen(PORT, () => {
        logger.info(`🚀 Orchestrator API is running on port ${PORT}`);
        logger.info(`⭐️ Environment: ${process.env.NODE_ENV}`);
        logger.info(`📡 Server listening at http://localhost:${PORT}`);

        // Initialize Saleor Search (Background Task)
        if (process.env.DISABLE_SALEOR_SEARCH !== 'true') {
          initializeSearchIndex()
            .then(() => logger.info('✅ Search index initialized'))
            .catch(err => logger.error('❌ Search Index Init Failed', err));
        }
      });

      // 4. Graceful Shutdown
      const shutdown = (signal: string) => {
        logger.info(`👋 ${signal} received. Closing connections...`);
        server.close(() => {
          logger.info('🛑 HTTP server closed.');
          // Disconnect database connections here
          process.exit(0);
        });
        
        // Force close after 10 seconds if graceful shutdown fails
        setTimeout(() => {
          logger.error('⚠️ Forcefully shutting down after timeout');
          process.exit(1);
        }, 10000);
      };

      process.on('SIGTERM', () => shutdown('SIGTERM'));
      process.on('SIGINT', () => shutdown('SIGINT'));

    } catch (err) {
      logger.error('❌ Fatal Error during startup:', err);
      process.exit(1);
    }
  };

  startServer();
} // end else (cluster worker / dev mode)