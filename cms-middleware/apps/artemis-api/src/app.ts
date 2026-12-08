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
import { startApiKeyRotation } from './services/api-key-rotation.service.js';
import { websocketService } from './services/websocket.service.js';
import { hotWatcherService } from './services/hot-watcher/index.js';
import { pluginRegistry } from './services/plugin-registry.service.js';
import { pluginLoader } from './services/plugin-loader.service.js';
import { sessionManager } from './services/ai-session-manager.service.js';
import aiSessionRoutes from './routes/ai-sessions.routes';
import aiRoutes from './routes/ai.routes.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import mcpRoutes from './routes/mcp.routes.js';
import { requireArtemisSession } from './middleware/artemis-session.js';

// Create a dedicated router for dynamic plugin backends (sidecars)
export const pluginSidecarRouter: Router = express.Router();

// Import routes
import { e2eRouter } from './routes/e2e.routes.js';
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
import { pluginRouter } from './routes/plugins/index.js';
import proxyRoutes from './routes/proxy.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import { systemMetricsService } from './services/system-metrics.service.js';
import { devModeIndicator } from './middleware/dev-mode.js';
import { sidecarProxyMiddleware } from './features/backend-sidecar/sidecar-proxy.js';
import { deliveryRouter } from './features/delivery/delivery.router.js';
import { sidecarManager } from './features/backend-sidecar/sidecar-manager.js';
import { abTestingRouter } from './routes/ab-testing.routes.js';
import moduleRoutes from './routes/modules.routes.js';
import { artemisCssRouter } from './routes/artemis-css.routes.js';
import { feedCmsRouter } from './routes/feed-cms.routes.js';
import { externalModuleBuilderService } from './features/installation/external-module-builder.service.js';
// Setup uncaught exception handlers
setupUncaughtExceptionHandlers();

// Create Express app
const app: Application = express();
const PORT = process.env.PORT || 3100;

// Single-hop edge proxy (Traefik): trust X-Forwarded-* for real client IPs
// (rate limiter, logs). Backend is never exposed directly in production
// (loopback publish + Authelia middleware), so hop count 1 is exact.
app.set('trust proxy', 1);

// ==================
// Security Middleware
// ==================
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
app.use(cors({
  origin: true,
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
app.use('/auth', authRoutes);
// Session gate for everything under /api EXCEPT:
//  - /api/mcp (own bearer-token auth for external clients)
//  - /api/mock/* (static mock data, no user scope)
// Browsers authenticate via hub SSO cookie; services via x-api-key.
app.use('/api', (req, res, next) => {
  if (req.path === '/mcp' || req.path.startsWith('/mcp/')) return next();
  if (req.path === '/mock' || req.path.startsWith('/mock/')) return next();
  return requireArtemisSession(req, res, next);
});
app.use('/api/publish', deliveryRouter);
app.use('/api/codegen', codegenRoutes);
app.use('/api/codegen', draftRouter);
app.use('/api/plugins-backend', pluginSidecarRouter);
app.use('/api/canvas/preview', previewRoutes);
app.use('/api/transform', transformRoutes);
app.use('/api/constraints', constraintsRoutes);
app.use('/api/diff', diffRoutes);
app.use('/api/publish', publisherRouter);
app.use('/api/status', statusRouter);
app.use('/api/plugins', sidecarProxyMiddleware);
app.use('/api/plugins', pluginRouter);
app.use('/api/dev', devRoutes);
app.use('/api/proxy', proxyRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ab-tests', abTestingRouter);
app.use('/api/ai/sessions', aiSessionRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/mcp', mcpRoutes);
app.use('/api/artemis/css', artemisCssRouter);
app.use('/api/feed', feedCmsRouter);
app.use('/api/modules', moduleRoutes);
app.use('/e2e', requireArtemisSession, e2eRouter);
// Mock data endpoint for dynamic props (Phase 2)
app.get('/api/mock/test-plugin', (req, res) => {
  const referenceId = req.query.referenceId as string || 'unknown';
  res.json({
    props: {
      dynamicTitle: `Dynamic title for ref: ${referenceId}`,
      timestamp: new Date().toISOString()
    }
  });
});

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

    // Initialize database schema
    if (dbConnected) {
      try {
        await initializeDatabaseWithRetry();
      } catch (error) {
        logger.error({ error }, '⚠️ Failed to initialize database schema - continuing anyway');
      }

      // Self-managed internal service key (web BFF ← volume file). Auto-
      // creates the api_keys table (missing from all migrations) and
      // publishes the current key for the web-frontend container. No .env.
      try {
        startApiKeyRotation();
      } catch (error) {
        logger.warn({ error }, '⚠️ api-key rotation failed to start - x-api-key auth falls back to env');
      }

      // ============================================================
      // 💾 CRITICAL: Restore marketplace state from PostgreSQL
      // (plugins, instances, AI sessions). DB is authoritative;
      // disk JSON under .artemis/ is fallback + backfilled.
      // Must run BEFORE sidecar restoration below.
      // ============================================================
      try {
        const pluginsRestored = await pluginRegistry.restorePluginsFromDatabase();
        const instancesRestored = await pluginRegistry.restoreInstancesFromDatabase();
        const sessionsRestored = await sessionManager.restoreFromDatabase();
        logger.info(
          { pluginsRestored, instancesRestored, sessionsRestored },
          '✅ Marketplace state restored from database'
        );
      } catch (error) {
        logger.error({ error }, '⚠️ Failed to restore marketplace state - using disk copy');
      }

      // ============================================================
      // 🔌 Seed built-in AI provider plugins (idempotent).
      // They surface in the marketplace; the capability lives in the
      // server-side gateway (keys never touch the browser).
      // ============================================================
      try {
        const fsMod = await import('fs/promises');
        const pathMod = await import('path');
        const seeds = [
          'plugins/ai-provider-openai/plugin.json',
          'plugins/ai-provider-anthropic/plugin.json',
        ];
        for (const rel of seeds) {
          try {
            const raw = await fsMod.readFile(pathMod.join(process.cwd(), rel), 'utf-8');
            const manifest = JSON.parse(raw);
            const existing = await pluginRegistry.getPlugin(manifest.id);
            if (!existing) {
              await pluginRegistry.registerPlugin(manifest, 'local', rel);
              logger.info({ pluginId: manifest.id }, '🔌 AI provider plugin seeded');
            }
          } catch (error) {
            logger.warn({ error, seed: rel }, 'AI provider seed skipped');
          }
        }
      } catch (error) {
        logger.error({ error }, '⚠️ AI provider seeding failed (non-critical)');
      }
    }

    // Connect to cache
    try {
      await getCacheService();
      logger.info('✅ Cache service initialized');
    } catch (error) {
      logger.warn('⚠️ Failed to initialize cache - continuing without cache');
    }

    // Initialize publisher
    try {
      await publisher.initialize();
    } catch (error) {
      logger.error({ error }, '⚠️ Failed to initialize publisher - file operations may fail');
    }

    // Initialize External Module System (Artemis Enterprise)
    try {
      externalModuleBuilderService; // Accessing getter initializes it
      logger.info('✅ External Module System initialized (React bridge ready)');
    } catch (error) {
      logger.error({ error }, '⚠️ Failed to initialize External Module System');
    }

    // Start listening
    const server = app.listen(PORT, () => {
      logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 Artemis API Server                                   ║
║                                                           ║
║   Server:    http://localhost:${PORT}                        ║
║   Health:    http://localhost:${PORT}/health                 ║
║   WebSocket: ws://localhost:${PORT}/ws/hmr                   ║
║   Status:    ✅ Running                                   ║
║   Env:       ${process.env.NODE_ENV?.padEnd(14) || 'development'.padEnd(14)}                               ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
      `);
    });

    // Initialize WebSocket HMR
    try {
      websocketService.initialize(server);
    } catch (error) {
      logger.error({ error }, '⚠️ Failed to initialize WebSocket HMR');
    }

    // Initialize Hot-Watcher
    try {
      await hotWatcherService.start();
      logger.info('✅ Hot-Watcher initialized - monitoring plugins directory');
    } catch (error) {
      logger.error({ error }, '⚠️ Failed to initialize Hot-Watcher');
    }

    // ============================================================
    // 🔄 CRITICAL: Restore sidecars after hot-watcher is ready
    // ============================================================
    try {
      // Method 1: Using sidecarManager.restoreAllSidecars (if available)
      if (typeof sidecarManager.restoreAllSidecars === 'function') {
        const restoredCount = await sidecarManager.restoreAllSidecars(pluginRegistry, pluginLoader);
        logger.info({ restoredCount }, '✅ Sidecar restoration completed');
      } else {
        // Method 2: Using pluginRegistry.restoreSidecarsForAllInstances (Enterprise version)
        if (typeof pluginRegistry.restoreSidecarsForAllInstances === 'function') {
          const restoredCount = await pluginRegistry.restoreSidecarsForAllInstances();
          logger.info({ restoredCount }, '✅ Sidecar restoration via pluginRegistry completed');
        } else {
          logger.warn('⚠️ No sidecar restoration method available - sidecars may need manual reload');
        }
      }
    } catch (error) {
      logger.error({ error }, '⚠️ Failed to restore sidecars on startup');
    }

    // ============================================================
    // 📦 Optional: Log instance statistics
    // ============================================================
    try {
      if (typeof pluginRegistry.getFullStats === 'function') {
        const stats = pluginRegistry.getFullStats();
        logger.info({ 
          totalPlugins: stats.registry.totalPlugins,
          totalInstances: stats.instances.total,
          projectsWithPlugins: Object.keys(stats.instances.byProject).length
        }, '📊 Plugin system statistics');
      }
    } catch (error) {
      logger.debug('Could not fetch plugin stats (non-critical)');
    }

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info(`${signal} received, shutting down gracefully...`);

      try {
        await hotWatcherService.stop();
      } catch (error) {
        logger.error({ error }, 'Error shutting down Hot-Watcher service');
      }

      server.close(async () => {
        logger.info('HTTP server closed');

        try {
          await websocketService.shutdown();
        } catch (error) {
          logger.error({ error }, 'Error shutting down WebSocket service');
        }

        await closeDbConnection();
        const cache = await getCacheService();
        await cache.disconnect();

        logger.info('All connections closed - exiting');
        process.exit(0);
      });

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
