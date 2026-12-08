/**
 * Health Check Routes
 */

import { Router } from 'express';
import {
  healthCheck,
  detailedHealthCheck,
  readinessCheck,
  livenessCheck,
  webhookSecretsCheck,
} from '../controllers/health.controller.js';

const router = Router();

/**
 * @route   GET /health
 * @desc    Basic health check
 * @access  Public
 */
router.get('/', healthCheck);

/**
 * @route   GET /health/detailed
 * @desc    Detailed health check with full system information
 * @access  Public (should be restricted in production)
 */
router.get('/detailed', detailedHealthCheck);

/**
 * @route   GET /health/ready
 * @desc    Kubernetes readiness probe
 * @access  Public
 */
router.get('/ready', readinessCheck);

/**
 * @route   GET /health/live
 * @desc    Kubernetes liveness probe
 * @access  Public
 */
router.get('/live', livenessCheck);

/**
 * @route   GET /health/webhook-secrets
 * @desc    Per-shop signing-secret presence (503 + degraded when a shop is unconfigured)
 * @access  Public (no secret values exposed — boolean + shop ids only)
 */
router.get('/webhook-secrets', webhookSecretsCheck);

export default router;
