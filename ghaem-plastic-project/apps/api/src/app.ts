import express, { Express } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import helmet from 'helmet';
import { logger } from './utils/logger.js';
import { errorHandler } from './utils/errorHandler.js';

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

// --- Imports: Admin Routes ---
import adminSalesRoutes from './routes/admin/sales.routes.js';
import adminExecutiveRoutes from './routes/admin/executive.routes.js';
import adminOperationsRoutes from './routes/admin/operations.routes.js';
import adminCustomerRoutes from './routes/admin/customer.routes.js';
import adminFinancialRoutes from './routes/admin/financial.routes.js';

const ALLOWED_ORIGINS = [
  // Production Domains
  'http://ignitestack.cloud',
  'http://www.ignitestack.cloud',
  'https://ignitestack.cloud',
  'https://www.ignitestack.cloud',
  
  // Admin Panel
  'http://admin.ignitestack.cloud',
  'https://admin.ignitestack.cloud',
  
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
  'http://ignitestack.local:3000',
  'http://ignitestack.local:3001',
];

const createApp = (): Express => {
  const app = express();

  // ✅ Trust proxy for Docker deployments
  app.set('trust proxy', 1);

  // 1. Security & Headers
  app.use(helmet());
  app.use(cors({
    origin: true, // Allow all origins for development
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
      
      // 👇👇👇 این دو تا رو اضافه کن تا مشکل قرمز حل بشه 👇👇👇
      'Cache-Control',
      'Pragma' 
    ],
    exposedHeaders: ['X-Total-Count', 'X-Page-Count'],
    maxAge: 86400, // 24 ساعت
  }));

  // 2. Middlewares
  app.use(compression({ level: 6 }));
  app.use(cookieParser());
  app.use(express.json({ limit: '10mb' }));

  app.use((req, res, next) => {
    logger.info(`[HTTP] ${req.method} ${req.url}`);
    next();
  });

  // 3. Health Checks
  app.get(['/health', '/api/health'], (_, res) => {
    res.status(200).json({ status: 'UP', timestamp: new Date().toISOString() });
  });

  // 4. API Routes (The Main Logic)
  const apiRouter = express.Router();

  // User Facing Routes
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/auth/confirm', authConfirmRoutes); // نکته: مسیرش ممکنه تو فایل روت قبلی فرق داشته باشه
  apiRouter.use('/sessions', sessionRoutes);
  apiRouter.use('/me', userRoutes);
  apiRouter.use('/layout', layoutRoutes);
  apiRouter.use('/filters', filterRoutes);
  apiRouter.use('/products', productRoutes);
  apiRouter.use('/search', searchRoutes);
  apiRouter.use('/reviews', reviewRoutes);
  apiRouter.use('/recommendations', recommendationRoutes);
  apiRouter.use('/blog', blogRoutes); // معمولاً /blog در ریشه است ولی اینجا /api/blog میشه
  apiRouter.use('/cart', cartRoutes);
  apiRouter.use('/analytics', analyticsRoutes);
  apiRouter.use('/seo', seoRoutes);
  apiRouter.use('/suggestions', suggestionsRoutes);
  apiRouter.use('/product-metadata', productMetadataRoutes);
  apiRouter.use('/docker', dockerRoutes); // این خطرناکه! باید محافظت شده باشه

  // Admin Routes (Sub-router)
  const adminRouter = express.Router();
  adminRouter.use('/sales', adminSalesRoutes);
  adminRouter.use('/executive', adminExecutiveRoutes);
  adminRouter.use('/operations', adminOperationsRoutes);
  adminRouter.use('/customer', adminCustomerRoutes);
  adminRouter.use('/financial', adminFinancialRoutes);

  // Mount Admin to /api/admin
  apiRouter.use('/admin', adminRouter);

  // Mount Main Router to /api (standard path)
  app.use('/api', apiRouter);

  // Mount Main Router to / (for frontend compatibility)
  app.use('/', apiRouter);

  // 5. Error Handling
  app.use((_, res) => {
    res.status(404).json({ error: 'Endpoint Not Found' });
  });
  
  app.use(errorHandler);

  return app;
};

export default createApp;