import express, { Express } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import { logger } from './utils/logger.js';
import { errorHandler } from './utils/errorHandler.js';
import { metricsMiddleware, metricsService } from './services/metrics.service.js';
import { adminAuthMiddleware } from './middlewares/adminAuth.middleware.js';
import { authMiddleware } from './middlewares/auth.middleware.js';
import rateLimit from 'express-rate-limit';

// --- Imports: Core Routes ---
import authRoutes from './api/auth.routes.js';
import sessionRoutes from './api/session.routes.js';
import userRoutes from './api/user.routes.js';
import layoutRoutes from './api/layout.routes.js';
import filterRoutes from './api/filters.routes.js';
import productRoutes from './api/products.routes.js';
import searchRoutes from './api/search.routes.js';
import reviewRoutes from './api/review.routes.js';
import recommendationRoutes from './api/recommendations.routes.js';
import blogRoutes from './api/blog.routes.js';
import cartRoutes from './api/cart.routes.js';
import authConfirmRoutes from './api/auth-confirm.routes.js';
import analyticsRoutes from './api/analytics.routes.js';
import seoRoutes from './api/seo.routes.js';
import suggestionsRoutes from './api/suggestions.routes.js';
import productMetadataRoutes from './api/productMetadata.routes.js';
import dockerRoutes from './api/docker.routes.js';
import dbMonitoringRoutes from './routes/db-monitoring.routes.js';

// --- Imports: New Module Routes ---
import addressRoutes from './modules/addresses/addresses.routes.js';
import walletRoutes from './modules/wallet/wallet.routes.js';
import orderRoutes from './modules/orders/orders.routes.js';
import ticketRoutes from './modules/tickets/tickets.routes.js';

// --- Imports: Admin Routes ---
import adminSalesRoutes from './routes/admin/sales.routes.js';
import adminExecutiveRoutes from './routes/admin/executive.routes.js';
import adminOperationsRoutes from './routes/admin/operations.routes.js';
import adminCustomerRoutes from './routes/admin/customer.routes.js';
import adminFinancialRoutes from './routes/admin/financial.routes.js';
import adminTicketsRoutes from './routes/admin/tickets.routes.js';

// ---db : check and db init ---
import { ensureSaleorViews } from './db/saleor-init.js';

const ALLOWED_ORIGINS = [
  // Production Domains
  'http://pixelstack.cloud',
  'http://www.pixelstack.cloud',
  'https://pixelstack.cloud',
  'https://www.pixelstack.cloud',

  // Admin Panel
  'http://admin.pixelstack.cloud',
  'https://admin.pixelstack.cloud',

  // Local Development
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:4028',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
  'http://127.0.0.1:4028',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',

  // VM/Network Development
  'http://192.168.183.128:3000',
  'http://192.168.183.128:3001',
  'http://192.168.183.128:4028',
  'http://192.168.183.128:5173',
  'http://192.168.183.128:5174',

  // Alternative local domain
  'http://pixelstack.local:3000',
  'http://pixelstack.local:3001',
];

const createApp = (): Express => {
  const app = express();

  // ✅ Trust proxy for Docker deployments
  app.set('trust proxy', 1);

  // 1. Security & Headers
  app.use(helmet());
  app.use(cors({
    origin: process.env.NODE_ENV === 'production' ? ALLOWED_ORIGINS : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],

    // ✅ Updated allowed headers including x-device-id
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'Origin',
      'x-device-id',
      'Cache-Control',
      'Pragma',
      'Expires'
    ],
    exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
    maxAge: 86400, // 24 ساعت
  }));

  // 2. Middlewares
  app.use(compression({ level: 6 }));
  app.use(cookieParser());
  app.use(express.json({ limit: '10mb' }));

  // Metrics tracking middleware
  app.use(metricsMiddleware());

  app.use((req, _res, next) => {
    logger.info(`[HTTP] ${req.method} ${req.url}`);
    next();
  });

  // 3. Health Checks & Metrics
  app.get(['/health', '/api/health'], (_, res) => {
    res.status(200).json({ status: 'UP', timestamp: new Date().toISOString() });
  });

  // Prometheus metrics endpoint
  app.get('/metrics', async (_, res) => {
    try {
      res.set('Content-Type', metricsService.register.contentType);
      const metrics = await metricsService.register.metrics();
      res.send(metrics);
    } catch (error) {
      logger.error('Error getting metrics:', error);
      res.status(500).send('Error getting metrics');
    }
  });

  // 4. API Routes (The Main Logic)
  const apiRouter = express.Router();

  // User Facing Routes
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/auth/confirm', authConfirmRoutes);
  apiRouter.use('/sessions', sessionRoutes);
  apiRouter.use('/me', userRoutes);
  apiRouter.use('/layout', layoutRoutes);
  apiRouter.use('/filters', filterRoutes);
  apiRouter.use('/products', productRoutes);
  apiRouter.use('/search', searchRoutes);
  apiRouter.use('/reviews', reviewRoutes);
  apiRouter.use('/recommendations', recommendationRoutes);
  apiRouter.use('/blog', blogRoutes);
  apiRouter.use('/cart', cartRoutes);
  apiRouter.use('/analytics', analyticsRoutes);
  apiRouter.use('/seo', seoRoutes);
  apiRouter.use('/suggestions', suggestionsRoutes);
  apiRouter.use('/product-metadata', productMetadataRoutes);
  apiRouter.use('/docker', adminAuthMiddleware, dockerRoutes);
  apiRouter.use('/db', adminAuthMiddleware, dbMonitoringRoutes);
  apiRouter.use('/addresses', addressRoutes);
  apiRouter.use('/wallet', walletRoutes);
  apiRouter.use('/orders', orderRoutes);
  apiRouter.use('/tickets', ticketRoutes);

  // Admin Routes (Sub-router)
  const adminRouter = express.Router();
  adminRouter.use('/sales', adminSalesRoutes);
  adminRouter.use('/executive', adminExecutiveRoutes);
  adminRouter.use('/operations', adminOperationsRoutes);
  adminRouter.use('/financial', adminFinancialRoutes);
  adminRouter.use('/customers', adminCustomerRoutes);
  adminRouter.use('/tickets', adminTicketsRoutes);

  // Mount Admin to /api/admin
  const adminLimiter = rateLimit({ windowMs: 60_000, limit: 60 });
  apiRouter.use('/admin', adminLimiter, authMiddleware, adminAuthMiddleware, adminRouter);

  // Mount Main Router to /api (standard path)
  app.use('/api', apiRouter);

  // Mount Main Router to / (for frontend compatibility)
  app.use('/', apiRouter);

  // 5. Error Handling
  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint Not Found' });
  });

  app.use(errorHandler);

  return app;
};

// ✅ ایجاد یک نمونه از app برای استفاده در صورت نیاز
const app = createApp();

ensureSaleorViews().catch(err => logger.error('❌ Saleor DB init failed:', err));

// ✅ Exportها را اصلاح کردیم
export default app;  // برای استفاده در تست‌ها و فایل‌های دیگر
export { createApp }; // برای استفاده در server.ts