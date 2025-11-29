import express, { Express } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import { logger } from './utils/logger.js';
import { errorHandler } from './utils/errorHandler.js';

// Import Routes
import authRoutes from './api/auth.routes.js';
import sessionRoutes from './api/session.routes.js';
import userRoutes from './api/user.routes.js';
import layoutRoutes from './api/layout.routes.js';
import filterRoutes from './api/filters.routes.js';
import productRoutes from './api/products.routes.js';
import searchRoutes from './api/search.routes.js';
// NOTE: other routes remain available in src/api

const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').filter(Boolean);

const createApp = (): Express => {
  const app = express();

  // Security headers
  app.use(helmet());

  // CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (ALLOWED_ORIGINS.length === 0 || ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
        logger.warn(`CORS blocked request from: ${origin}`);
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  // Performance / parsers
  app.use(compression({ level: 6 }));
  app.use(cookieParser());
  app.use(express.json({ limit: '10mb' }));

  // Logging
  app.use((req, res, next) => {
    logger.info(`[HTTP] ${req.method} ${req.url} | IP: ${req.ip}`);
    next();
  });

  // Health
  app.get(['/health', '/api/health'], (_req, res) => {
    res.status(200).json({ status: 'UP', timestamp: new Date().toISOString() });
  });

  // API router
  const apiRouter = express.Router();
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/sessions', sessionRoutes);
  apiRouter.use('/me', userRoutes);
  apiRouter.use('/layout', layoutRoutes);
  apiRouter.use('/filters', filterRoutes);
  apiRouter.use('/products', productRoutes);
  apiRouter.use('/search', searchRoutes);

  app.use('/api', apiRouter);

  // 404
  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint Not Found' });
  });

  // Error handler
  app.use(errorHandler);

  return app;
};

export default createApp;
