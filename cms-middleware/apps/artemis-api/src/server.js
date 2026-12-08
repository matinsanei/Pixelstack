/**
 * Artemis API Server
 * 
 * Architecture:
 * - RESTful API for Artemis Core operations
 * - State management and persistence
 * - Code generation service
 * - Real-time collaboration (future)
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import dotenv from 'dotenv';

import canvasRoutes from './routes/canvas.js';
import codegenRoutes from './routes/codegen.js';
import effectsRoutes from './routes/effects.js';
import projectRoutes from './routes/project.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import { systemMetricsService } from './services/system-metrics.service.js';
// Temporarily disabled - need React dependencies
// import canvasRenderRoutes from './routes/canvas-render.js';
// import editorRoutes from './routes/editor.js';
// import shaderRoutes from './routes/shaders.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3100;

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    'http://localhost:3200',
    'http://artemis.pixelstack.cloud',
    'http://artemis-frontend'
  ],
  credentials: true
}));
app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging and metrics tracking
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode} - ${duration}ms`);
    
    // Track metrics for dashboard
    const isError = res.statusCode >= 400;
    systemMetricsService.recordRequest(duration, isError);
  });
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'UP',
    service: 'Artemis API',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API Routes
app.use('/api/canvas', canvasRoutes);
app.use('/api/codegen', codegenRoutes);
app.use('/api/effects', effectsRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/dashboard', dashboardRoutes);
// Temporarily disabled - need React dependencies
// app.use('/api/canvas-render', canvasRenderRoutes);
// app.use('/api/editor', editorRoutes);
// app.use('/api/shaders', shaderRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
    timestamp: new Date().toISOString()
  });
});

// Error Handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 Artemis API Server                                   ║
║                                                           ║
║   Server:    http://localhost:${PORT}                        ║
║   Health:    http://localhost:${PORT}/health                ║
║   Status:    ✅ Running                                   ║
║   Env:       ${process.env.NODE_ENV || 'development'}                              ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\nSIGINT received, shutting down gracefully...');
  process.exit(0);
});
