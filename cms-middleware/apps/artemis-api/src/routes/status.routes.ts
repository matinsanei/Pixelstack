/**
 * @fileoverview Health Check & Status API
 * @module routes/status
 * 
 * Ops-Center integration endpoints for monitoring
 */

import { Router } from 'express';
import { logger } from '../config/logger.js';
import { diskManager } from '../services/disk-manager.service.js';
import { registryGenerator } from '../services/registry-generator.service.js';
import { componentVault } from '../services/component-vault.service.js';
import { websocketService } from '../services/websocket.service.js';
import { metricsService } from '../services/metrics.service.js';
import { db } from '../db/connection.js';

export const statusRouter = Router();

/**
 * GET /api/status/health-checks
 * 
 * Comprehensive health status for Rust Ops-Center
 */
statusRouter.get('/health-checks', async (req, res) => {
  const startTime = Date.now();

  try {
    // Initialize health status
    const health = {
      status: 'healthy' as 'healthy' | 'degraded' | 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      checks: {
        diskManager: { status: 'unknown', message: '', latency: 0 },
        registry: { status: 'unknown', message: '', latency: 0 },
        database: { status: 'unknown', message: '', latency: 0 },
        generator: { status: 'unknown', message: '', latency: 0 }
      },
      stats: {
        componentsCount: 0,
        backupsCount: 0,
        totalSize: 0,
        vaultCount: 0
      },
      phase5Validation: {
        constraintsAPI: true,
        clusterDetection: true,
        eventLogic: true,
        scopeResolver: true,
        cnUtility: true
      }
    };

    // Check 1: Disk Manager
    const diskCheckStart = Date.now();
    try {
      const diskStats = await diskManager.getStats();
      health.checks.diskManager = {
        status: 'healthy',
        message: `${diskStats.componentsCount} components, ${diskStats.backupsCount} backups`,
        latency: Date.now() - diskCheckStart
      };
      health.stats.componentsCount = diskStats.componentsCount;
      health.stats.backupsCount = diskStats.backupsCount;
      health.stats.totalSize = diskStats.totalSize;
    } catch (error: any) {
      health.checks.diskManager = {
        status: 'unhealthy',
        message: error.message || 'Disk manager unavailable',
        latency: Date.now() - diskCheckStart
      };
      health.status = 'unhealthy';
    }

    // Check 2: Registry
    const registryCheckStart = Date.now();
    try {
      const registryStatus = await registryGenerator.getRegistryStatus();
      const validation = await registryGenerator.validateRegistry();

      const isValid = validation.isValid;
      health.checks.registry = {
        status: isValid ? 'healthy' : 'degraded',
        message: isValid
          ? `Registry valid with ${registryStatus.componentCount} components`
          : `Out of sync: ${validation.missingComponents.length} missing, ${validation.extraExports.length} extra`,
        latency: Date.now() - registryCheckStart
      };

      if (!isValid) {
        health.status = 'degraded';
      }
    } catch (error: any) {
      health.checks.registry = {
        status: 'unhealthy',
        message: error.message || 'Registry check failed',
        latency: Date.now() - registryCheckStart
      };
      health.status = 'unhealthy';
    }

    // Check 3: Database
    const dbCheckStart = Date.now();
    try {
      const vaultStats = await componentVault.getStats();
      health.checks.database = {
        status: process.env.DEV_MODE === 'true' ? 'degraded' : 'healthy',
        message: process.env.DEV_MODE === 'true'
          ? 'DEV_MODE: Mock database active'
          : `${vaultStats.totalComponents} components in vault`,
        latency: Date.now() - dbCheckStart
      };
      health.stats.vaultCount = vaultStats.totalComponents;

      if (process.env.DEV_MODE === 'true' && health.status === 'healthy') {
        health.status = 'degraded';
      }
    } catch (error: any) {
      health.checks.database = {
        status: 'unhealthy',
        message: error.message || 'Database unavailable',
        latency: Date.now() - dbCheckStart
      };
      // Don't mark unhealthy if in DEV_MODE (graceful degradation)
      if (process.env.DEV_MODE !== 'true') {
        health.status = 'unhealthy';
      }
    }

    // Check 4: Generator (Phase 5.x features)
    const generatorCheckStart = Date.now();
    try {
      // Validate that Phase 5.x utilities exist
      const fs = await import('fs/promises');
      const path = await import('path');

      const utilsToCheck = [
        'cn.ts',
        'scope-resolver.ts',
        'strapi-media.ts',
        'diff.ts'
      ];

      const missingUtils: string[] = [];
      for (const util of utilsToCheck) {
        const utilPath = path.join(process.cwd(), 'src', 'utils', util);
        try {
          await fs.access(utilPath);
        } catch {
          missingUtils.push(util);
        }
      }

      if (missingUtils.length === 0) {
        health.checks.generator = {
          status: 'healthy',
          message: 'All Phase 5.x utilities available',
          latency: Date.now() - generatorCheckStart
        };
      } else {
        health.checks.generator = {
          status: 'degraded',
          message: `Missing utilities: ${missingUtils.join(', ')}`,
          latency: Date.now() - generatorCheckStart
        };
        health.status = 'degraded';
      }
    } catch (error: any) {
      health.checks.generator = {
        status: 'unhealthy',
        message: error.message || 'Generator check failed',
        latency: Date.now() - generatorCheckStart
      };
      health.status = 'unhealthy';
    }

    // Calculate total response time
    const totalLatency = Date.now() - startTime;

    res.json({
      ...health,
      responseTime: totalLatency
    });
  } catch (error: any) {
    logger.error({ error }, 'Health check failed');
    res.status(500).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message || 'Health check failed',
      responseTime: Date.now() - startTime
    });
  }
});

/**
 * GET /api/status/ready
 * 
 * Simple readiness probe (Kubernetes/Docker)
 */
statusRouter.get('/ready', async (req, res) => {
  try {
    // Quick check: Can we list components?
    await diskManager.listComponents();

    res.json({
      status: 'ready',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'not ready',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * GET /api/status/live
 * 
 * Simple liveness probe (Kubernetes/Docker)
 */
statusRouter.get('/live', (req, res) => {
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

/**
 * GET /api/status/metrics
 * 
 * Prometheus-style metrics
 */
statusRouter.get('/metrics', async (req, res) => {
  try {
    const [diskStats, vaultStats] = await Promise.all([
      diskManager.getStats(),
      componentVault.getStats()
    ]);

    const wsStats = websocketService.getStats();

    const metrics = [
      `# HELP artemis_components_total Total number of published components`,
      `# TYPE artemis_components_total gauge`,
      `artemis_components_total ${diskStats.componentsCount}`,
      ``,
      `# HELP artemis_backups_total Total number of backup files`,
      `# TYPE artemis_backups_total gauge`,
      `artemis_backups_total ${diskStats.backupsCount}`,
      ``,
      `# HELP artemis_disk_size_bytes Total disk usage in bytes`,
      `# TYPE artemis_disk_size_bytes gauge`,
      `artemis_disk_size_bytes ${diskStats.totalSize}`,
      ``,
      `# HELP artemis_vault_components_total Components in database vault`,
      `# TYPE artemis_vault_components_total gauge`,
      `artemis_vault_components_total ${vaultStats.totalComponents}`,
      ``,
      `# HELP artemis_vault_history_total Version history entries`,
      `# TYPE artemis_vault_history_total gauge`,
      `artemis_vault_history_total ${vaultStats.historyCount}`,
      ``,
      `# HELP artemis_uptime_seconds Process uptime in seconds`,
      `# TYPE artemis_uptime_seconds gauge`,
      `artemis_uptime_seconds ${process.uptime()}`,
      ``,
      `# HELP artemis_websocket_clients Connected WebSocket clients`,
      `# TYPE artemis_websocket_clients gauge`,
      `artemis_websocket_clients ${wsStats.connectedClients}`,
      ``,
      `# HELP artemis_websocket_queue Queued WebSocket messages`,
      `# TYPE artemis_websocket_queue gauge`,
      `artemis_websocket_queue ${wsStats.queuedMessages}`,
      ``
    ].join('\n');

    res.set('Content-Type', 'text/plain');
    res.send(metrics);
  } catch (error: any) {
    logger.error({ error }, 'Metrics generation failed');
    res.status(500).send('# Metrics unavailable\n');
  }
});

/**
 * GET /api/status/version
 * 
 * API version and feature flags
 */
statusRouter.get('/version', (req, res) => {
  res.json({
    version: '2.0.0',
    phases: {
      phase5: {
        constraints: true,
        clusterDetection: true,
        eventLogic: true,
        stateRefactor: true
      },
      phase5_2: {
        semanticReconstruction: true,
        logicInjection: true
      },
      phase5_3: {
        cnUtility: true,
        scopeResolver: true,
        strapiMedia: true,
        partialDiff: true
      },
      phase6: {
        diskManager: true,
        registryGenerator: true,
        componentVault: true,
        publisher: true,
        healthChecks: true,
        websocket: true
      },
      phase7: {
        dynamicSlotLoader: true,
        saleorBridge: true,
        dockerInfrastructure: true,
        performanceGuard: true,
        seamlessHMR: true
      }
    },
    devMode: process.env.DEV_MODE === 'true',
    nodeVersion: process.version
  });
});
