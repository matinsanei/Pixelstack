import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import { PORT } from './src/config/index.js';
import connectDB from './src/config/database.js';
import authRoutes from './src/api/auth.routes.js';
import sessionRoutes from './src/api/session.routes.js';
import userRoutes from './src/api/user.routes.js'; // ۱. ایمپورت روت جدید
import { logger } from './src/utils/logger.js';
import { errorHandler } from './src/utils/errorHandler.js';
import layoutRoutes from './src/api/layout.routes.js'; // ۱. ایمپورت روت جدید
import filterRoutes from './src/api/filters.routes.js'; // ۱. روت جدید فیلترها را ایمپورت کن
import productRoutes from './src/api/products.routes.js';
import reviewRoutes from './src/api/review.routes.js';
import recommendationRoutes from './src/api/recommendations.routes.js';
import searchRoutes from './src/api/search.routes.js';
import { initializeSearchIndex } from './src/services/search.service.js'; 
import blogRoutes from './src/api/blog.routes.js'; 
import cartRoutes from './src/api/cart.routes.js'; 
import authConfirmRoutes from './src/api/auth-confirm.routes.js';
import analyticsRoutes from './src/api/analytics.routes.js';
import seoRoutes from './src/api/seo.routes.js';
import suggestionsRoutes from './src/api/suggestions.routes.js';
import productMetadataRoutes from './src/api/productMetadata.routes.js';
import dockerRoutes from './src/api/docker.routes.js';
// Admin Panel Routes
import adminSalesRoutes from './src/routes/admin/sales.routes.js';
import adminExecutiveRoutes from './src/routes/admin/executive.routes.js';
import adminOperationsRoutes from './src/routes/admin/operations.routes.js';
import adminCustomerRoutes from './src/routes/admin/customer.routes.js';
import adminFinancialRoutes from './src/routes/admin/financial.routes.js';
// اتصال به دیتابیس
connectDB();

const app = express();

// --- Middlewares عمومی (باید اول باشند) ---
const allowedOrigins = [
  'http://localhost:4029',
  'http://localhost:3001',
  'http://192.168.52.103:4029',
  'http://192.168.1.100:4173',
  'http://192.168.1.100:4029',
  'http://192.168.59.103:4173',
  'http://localhost:4173',
  'http://192.168.28.103:4029',
  'http://192.168.183.128',
  'http://192.168.183.128:80',
  'http://192.168.183.128:4029',
  'http://pixelstack.cloud',
  'https://pixelstack.cloud',
  // این آدرس را برای تست از دستگاه‌های دیگر نگه دارید
];

const corsOptions = {
  origin: (origin, callback) => {
     console.log("--> [CORS DEBUG] Received request from origin:", origin);
    // به درخواست‌هایی که origin ندارند (مثل Postman یا server-to-server) اجازه بده
    // یا اگر origin در لیست مجاز ما بود، اجازه بده
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // در غیر این صورت، با یک خطای استاندارد CORS آن را رد کن
      callback(new Error('This origin is not allowed by CORS policy.'));
    }
  },
  credentials: true, // برای ارسال کوکی‌ها ضروری است
};

// استفاده از CORS با تنظیمات جدید
app.use(cors(corsOptions));

// فشرده‌سازی پاسخ‌ها با gzip/Brotli
app.use(compression({ 
  level: 9, // حداکثر سطح فشرده‌سازی
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  }
}));

app.use(cookieParser());
app.use(express.json());

app.use((req, res, next) => {
  logger.info(`Incoming Request: ${req.method} ${req.originalUrl}`);
  next();
});

// --- Health Check Endpoint (باید قبل از API routes باشد) ---
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'API is healthy' });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'API is healthy' });
});

// --- API Routes (اینها باید قبل از 404 و Error Handler باشند) ---
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/products', productRoutes); 
app.use('/api/me', userRoutes); 
app.use('/api/layout', layoutRoutes);
app.use('/api/filters', filterRoutes); 
app.use('/api/reviews', reviewRoutes); 
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/search', searchRoutes);
app.use('/api', blogRoutes); 
app.use('/api', cartRoutes);
app.use('/api/auth', authConfirmRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/seo', seoRoutes); 
app.use('/api/suggestions', suggestionsRoutes);
app.use('/api/product-metadata', productMetadataRoutes);
// Docker management and logs endpoints
app.use('/api/docker', dockerRoutes);

// --- Admin Panel API Routes ---
app.use('/api/admin/sales', adminSalesRoutes);
app.use('/api/admin/executive', adminExecutiveRoutes);
app.use('/api/admin/operations', adminOperationsRoutes);
app.use('/api/admin/customer', adminCustomerRoutes);
app.use('/api/admin/financial', adminFinancialRoutes);

// --- Middleware 404 (باید بعد از تمام روت‌ها باشد) ---
app.use((req, res, next) => {
  res.status(404).json({ message: "Not Found" });
});

// --- Global Error Handling (باید آخرین باشد) ---
app.use(errorHandler);

// --- Start Server ---
app.listen(PORT, () => {
  logger.info(`🚀 Server is running on http://localhost:${PORT}`);
  
  // فقط در صورتی که DISABLE_SALEOR_SEARCH false باشد search index را initialize کن
  if (process.env.DISABLE_SALEOR_SEARCH !== 'true') {
    initializeSearchIndex();
  } else {
    logger.info('🔍 Saleor search index disabled by environment variable');
  }
});