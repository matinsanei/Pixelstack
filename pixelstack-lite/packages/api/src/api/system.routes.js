import express from 'express';
import { getFirstTimeSetupStatus } from './middlewares/first-time-setup.middleware.js';

const router = express.Router();

// System health check
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'PixelStack Lite API',
    version: process.env.npm_package_version || '1.0.0',
  });
});

// First-time setup status
router.get('/first-time-setup', getFirstTimeSetupStatus);

// System info
router.get('/info', (req, res) => {
  res.json({
    service: 'PixelStack Lite',
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    nodeVersion: process.version,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

export default router;