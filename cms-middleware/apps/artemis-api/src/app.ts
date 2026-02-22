/**
 * @fileoverview Main Server Application
 * @module server
 * 
 * Enterprise-grade Express server for Artemis API.
 * Port 3100 | TypeScript Microservice | Production-Ready
 */

import 'dotenv/config';
import express, { type Application, Router } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { logger, requestLogger } from './config/logger.js';
import { errorHandler, notFoundHandler, setupUncaughtExceptionHandlers } from './middleware/errorHandler.js';
import { globalRateLimiter } from './middleware/rateLimit.js';
import { testConnection as testDbConnection, closeConnection as closeDbConnection } from './db/connection.js';
import { getCacheService } from './services/cache.service.js';
import { publisher } from './services/publisher.service.js';
import { initializeDatabaseWithRetry } from './scripts/init-db.js';
import { websocketService } from './services/websocket.service.js';
import { hotWatcherService } from './services/hot-watcher.service.js';

// Create a dedicated router for dynamic plugin backends (sidecars)
export const pluginSidecarRouter: Router = express.Router();

// Import routes
import healthRoutes from './routes/health.routes.js';
import codegenRoutes from './routes/codegen.routes.js';
import previewRoutes from './routes/preview.routes.js';
import devRoutes from './routes/dev.routes.js';
import transformRoutes from './routes/transform.routes.js';
import constraintsRoutes from './routes/constraints.routes.js';
import diffRoutes from './routes/diff.routes.js';
import { publisherRouter } from './routes/publisher.routes.js';
import { statusRouter } from './routes/status.routes.js';
import { draftRouter } from './routes/draft.routes.js';
import { pluginRouter } from './routes/plugin.routes.js';
import proxyRoutes from './routes/proxy.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import { systemMetricsService } from './services/system-metrics.service.js';
import { devModeIndicator } from './middleware/dev-mode.js';

// Setup uncaught exception handlers
setupUncaughtExceptionHandlers();

// Create Express app
const app: Application = express();
const PORT = process.env.PORT || 3100;

// ==================
// Security Middleware
// ==================
// Phase 27: Relaxed CSP for WebSocket & Dev Tools
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      connectSrc: ["'self'", "http://localhost:*", "ws://localhost:*", "wss://localhost:*", "http://127.0.0.1:*", "ws://127.0.0.1:*"],
      imgSrc: ["'self'", "data:", "blob:"],
      styleSrc: ["'self'", "'unsafe-inline'"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
}));

// ==================
// CORS Configuration
// ==================
// Phase 27: Universal CORS for Local Dev
app.use(cors({
  origin: true, // Reflects the request origin, allowing all
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-request-id'],
  exposedHeaders: ['X-Request-Id', 'X-Response-Time'],
}));

// ==================
// Performance & Parsing
// ==================
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ==================
// Request Logging
// ==================
app.use(requestLogger());
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const isError = res.statusCode >= 400;
    systemMetricsService.recordRequest(duration, isError);
  });
  next();
});
app.use(devModeIndicator);

// ==================
// Rate Limiting
// ==================
app.use(globalRateLimiter);

// ==================
// API Routes
// ==================
app.use('/health', healthRoutes);
app.use('/api/codegen', codegenRoutes);
app.use('/api/codegen', draftRouter);
app.use('/api/plugins', pluginRouter);
app.use('/api/plugins-backend', pluginSidecarRouter); // Dynamic mounts
app.use('/api/canvas/preview', previewRoutes);
app.use('/api/transform', transformRoutes);
app.use('/api/constraints', constraintsRoutes);
app.use('/api/diff', diffRoutes);
app.use('/api/publish', publisherRouter);
app.use('/api/status', statusRouter);
app.use('/api/dev', devRoutes);
app.use('/api/proxy', proxyRoutes);
app.use('/api/dashboard', dashboardRoutes);

// ==================
// Error Handling
// ==================
app.use(notFoundHandler);
app.use(errorHandler);

// ==================
// Server Lifecycle
// ==================

/**
 * Start server
 */
async function startServer(): Promise<void> {
  try {
    // Test database connection
    const dbConnected = await testDbConnection();
    if (!dbConnected) {
      logger.error('Failed to connect to database - starting anyway');
    }

    // Initialize database schema (Phase 6.5: Auto-provisioning)
    if (dbConnected) {
      try {
        await initializeDatabaseWithRetry();
      } catch (error) {
        logger.error({ error }, '⚠️  Failed to initialize database schema - continuing anyway');
      }
    }

    // Connect to cache (Redis or Mock)
    try {
      await getCacheService();
      logger.info('✅ Cache service initialized');
    } catch (error) {
      logger.warn('⚠️  Failed to initialize cache - continuing without cache');
    }

    // Initialize publisher (Phase 6: Disk manager & registry)
    try {
      await publisher.initialize();
    } catch (error) {
      logger.error({ error }, '⚠️  Failed to initialize publisher - file operations may fail');
    }

    // Start listening
    const server = app.listen(PORT, () => {
      logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 Artemis API Server                                   ║
║                                                           ║
║   Server:    http://localhost:${PORT}                        ║
║   Health:    http://localhost:${PORT}/health                ║
║   WebSocket: ws://localhost:${PORT}/ws/hmr                  ║
║   Status:    ✅ Running                                   ║
║   Env:       ${process.env.NODE_ENV?.padEnd(14) || 'development'.padEnd(14)}║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });

    // Initialize WebSocket HMR (Phase 6.5: Real-time updates)
    try {
      websocketService.initialize(server);
    } catch (error) {
      logger.error({ error }, '⚠️  Failed to initialize WebSocket HMR');
    }

    // Initialize Hot-Watcher (Phase 26: Reverse-Plugin Engine)
    try {
      await hotWatcherService.start();
      logger.info('✅ Hot-Watcher initialized - monitoring plugins directory');
    } catch (error) {
      logger.error({ error }, '⚠️  Failed to initialize Hot-Watcher');
    }

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`${signal} received, shutting down gracefully...`);

      // Shutdown Hot-Watcher service
      try {
        await hotWatcherService.stop();
      } catch (error) {
        logger.error({ error }, 'Error shutting down Hot-Watcher service');
      }

      server.close(async () => {
        logger.info('HTTP server closed');

        // Shutdown WebSocket service
        try {
          await websocketService.shutdown();
        } catch (error) {
          logger.error({ error }, 'Error shutting down WebSocket service');
        }

        // Close database connection
        await closeDbConnection();

        // Close cache connection
        const cache = await getCacheService();
        await cache.disconnect();

        logger.info('All connections closed - exiting');
        process.exit(0);
      });

      // Force close after 30 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 30000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    logger.fatal({ error }, 'Failed to start server');
    process.exit(1);
  }
}

// Start the server
startServer();

export default app;
