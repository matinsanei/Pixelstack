import http from 'http';
import createApp from './app.js';
import { PORT } from './config/index.js';
import { logger } from './utils/logger.js';
import { db } from './config/drizzle.js';
// import connectDB from './config/database.js'; 
// import { connectPostgres } from './config/postgres.js'; // برای آینده
import { initializeSearchIndex } from './services/search.service.js';

// Catch unhandled errors
process.on('uncaughtException', (err) => {
  logger.error('🔥 UNCAUGHT EXCEPTION! Shutting down...', err);
  process.exit(1);
});

const startServer = async () => {
  try {
    logger.info('⏳ Starting server initialization...');

    // 1. Database Connections
    // await connectDB(); 
    // await connectPostgres(); // اتصال به پستگرس (جدید - بعداً فعال میشه)
    // await connectRedis();    // اتصال به ردیس (اگه داری)
    
    logger.info('✅ All Databases Connected');

    // 2. Initialize Express App
    const app = createApp();
    // Quick test: check Postgres connection
    try {
      const now = await db.execute('SELECT NOW()');
      // drizzle's execute result may differ; fallback safely
      const ts = (now as any)?.rows?.[0]?.now || now;
      logger.info(`✅ Connected to Postgres Cluster! Time: ${ts}`);
    } catch (err) {
      logger.warn('⚠️ Postgres test query failed', err as any);
    }
    const server = http.createServer(app);

    // 3. Start Listener
    server.listen(PORT, () => {
      logger.info(`🚀 Orchestrator API is running on port ${PORT}`);
      logger.info(`⭐️ Environment: ${process.env.NODE_ENV}`);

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
        // اینجا دیسکانکت دیتابیس‌ها میاد
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (err) {
    logger.error('❌ Fatal Error during startup:', err);
    process.exit(1);
  }
};

startServer();