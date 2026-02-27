/**
 * Dashboard Metrics Routes
 * Real-time system monitoring endpoints
 */

import { Router } from 'express';
import { systemMetricsService } from '../services/system-metrics.service.js';
import { logger } from '../config/logger.js';

/** @type {import('express').Router} */
const router: Router = Router();

/**
 * GET /api/dashboard/metrics
 * Get comprehensive dashboard metrics
 */
router.get('/metrics', async (req, res) => {
  try {
    const metrics = await systemMetricsService.getDashboardMetrics();
    res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get dashboard metrics');
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve metrics'
    });
  }
});

/**
 * GET /api/dashboard/metrics/detailed
 * Get detailed system metrics
 */
router.get('/metrics/detailed', async (req, res) => {
  try {
    const metrics = await systemMetricsService.getAllMetrics();
    res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get detailed metrics');
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve detailed metrics'
    });
  }
});

/**
 * GET /api/dashboard/metrics/uptime
 * Get system uptime information
 */
router.get('/metrics/uptime', async (req, res) => {
  try {
    const uptime = await systemMetricsService.getSystemUptime();
    res.json({
      success: true,
      data: uptime
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get uptime');
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve uptime'
    });
  }
});

/**
 * GET /api/dashboard/metrics/cpu
 * Get CPU usage
 */
router.get('/metrics/cpu', async (req, res) => {
  try {
    const cpu = await systemMetricsService.getCPUUsage();
    res.json({
      success: true,
      data: cpu
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get CPU usage');
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve CPU usage'
    });
  }
});

/**
 * GET /api/dashboard/metrics/memory
 * Get memory usage
 */
router.get('/metrics/memory', (req, res) => {
  try {
    const memory = systemMetricsService.getMemoryUsage();
    res.json({
      success: true,
      data: memory
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get memory usage');
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve memory usage'
    });
  }
});

/**
 * GET /api/dashboard/metrics/latency
 * Get latency statistics
 */
router.get('/metrics/latency', (req, res) => {
  try {
    const latency = systemMetricsService.getAverageLatency();
    res.json({
      success: true,
      data: latency
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get latency');
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve latency'
    });
  }
});

/**
 * GET /api/dashboard/metrics/requests
 * Get request statistics
 */
router.get('/metrics/requests', (req, res) => {
  try {
    const requests = systemMetricsService.getRequestStats();
    res.json({
      success: true,
      data: requests
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get request stats');
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve request stats'
    });
  }
});

/**
 * GET /api/dashboard/health
 * Simple health check with basic metrics
 */
router.get('/health', async (req, res) => {
  try {
    const [uptime, cpu, memory] = await Promise.all([
      systemMetricsService.getSystemUptime(),
      systemMetricsService.getCPUUsage(),
      Promise.resolve(systemMetricsService.getMemoryUsage())
    ]);

    const status = uptime.percentage > 99 && cpu.percentage < 80 && memory.percentage < 85
      ? 'healthy'
      : 'degraded';

    res.json({
      status,
      uptime: uptime.percentage,
      cpu: cpu.percentage,
      memory: memory.percentage,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error({ error }, 'Health check failed');
    res.status(503).json({
      status: 'unhealthy',
      error: 'Health check failed',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
