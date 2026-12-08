import { Router, type Request, type Response } from 'express';
import { logger } from '../../config/logger.js';
import { pluginRegistry } from '../../services/plugin-registry.service.js';
import { sidecarManager } from '../../features/backend-sidecar/sidecar-manager.js';

interface HealthResponse {
  success: boolean;
  backend: string;
  status: string;
  lastResponseTime: number | null;
  error?: string;
}

interface StatsResponse {
  success: boolean;
  stats: {
    deliveryRequests: number;
    lastError: string | null;
    lastRequestAt: string;
  };
}

export const monitoringRouter: Router = Router();

/**
 * GET /api/plugins/instances/:instanceId/health
 * Check health of a plugin instance (backend sidecar if exists)
 */
monitoringRouter.get('/instances/:instanceId/health', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const instance = pluginRegistry.getPluginInstance(instanceId);
    if (!instance) {
      return res.status(404).json({ error: 'Plugin instance not found' });
    }

    const pluginId = instance.pluginId;
    const hasSidecar = sidecarManager.hasHandler(pluginId);

    if (!hasSidecar) {
      const response: HealthResponse = {
        success: true,
        backend: 'none',
        status: 'healthy',
        lastResponseTime: null,
      };
      return res.json(response);
    }

    const start = Date.now();
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2000);
      const response = await fetch(`http://localhost:${process.env.PORT || 3100}/api/plugins/${pluginId}/ping`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const latency = Date.now() - start;
      
      if (response.ok) {
        const healthRes: HealthResponse = {
          success: true,
          backend: 'active',
          status: 'healthy',
          lastResponseTime: latency,
        };
        return res.json(healthRes);
      } else {
        const healthRes: HealthResponse = {
          success: true,
          backend: 'active',
          status: 'unhealthy',
          lastResponseTime: latency,
          error: `HTTP ${response.status}`,
        };
        return res.json(healthRes);
      }
    } catch (pingError: any) {
      const healthRes: HealthResponse = {
        success: true,
        backend: 'active',
        status: 'unreachable',
        lastResponseTime: Date.now() - start,
        error: pingError.message,
      };
      return res.json(healthRes);
    }
  } catch (error: any) {
    logger.error({ error }, 'Failed to check instance health');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/instances/:instanceId/stats
 * Provide usage statistics
 */
monitoringRouter.get('/instances/:instanceId/stats', async (req: Request, res: Response) => {
  try {
    const { instanceId } = req.params;
    const instance = pluginRegistry.getPluginInstance(instanceId);
    if (!instance) {
      return res.status(404).json({ error: 'Plugin instance not found' });
    }

    // In a real implementation, we would have a metrics store.
    // For now, return mock data.
    const statsData = {
      deliveryRequests: Math.floor(Math.random() * 100),
      lastError: null as string | null,
      lastRequestAt: new Date().toISOString(),
    };

    const response: StatsResponse = {
      success: true,
      stats: statsData,
    };
    return res.json(response);
  } catch (error: any) {
    logger.error({ error }, 'Failed to get instance stats');
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/plugins/health
 * Overall health of all plugin instances
 */
monitoringRouter.get('/health', async (req: Request, res: Response) => {
  try {
    const allInstances = Array.from((pluginRegistry as any).instances?.values() || []);
    const healthStatus = await Promise.all(
      allInstances.map(async (instance: any) => {
        const pluginId = instance.pluginId;
        const hasSidecar = sidecarManager.hasHandler(pluginId);
        let sidecarStatus = 'none';
        
        if (hasSidecar) {
          try {
            const pingRes = await fetch(`http://localhost:${process.env.PORT || 3100}/api/plugins/${pluginId}/ping`, {
              signal: AbortSignal.timeout(1000),
            });
            sidecarStatus = pingRes.ok ? 'healthy' : 'unhealthy';
          } catch {
            sidecarStatus = 'unreachable';
          }
        }
        
        return {
          instanceId: instance.id,
          pluginId,
          variant: instance.variant || 'default',
          enabled: instance.enabled,
          sidecar: sidecarStatus,
        };
      })
    );

    return res.json({
      success: true,
      health: healthStatus,
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get overall health');
    return res.status(500).json({ error: error.message });
  }
});