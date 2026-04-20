/**
 * Operations Command Center Controller (TypeScript)
 */

import { Request, Response, NextFunction } from 'express';
import operationsService from '../../services/admin/operations.service.js';
import { logger } from '../../utils/logger.js';

/**
 * Get Operations KPIs
 * GET /api/admin/operations/kpis
 */
export const getOperationsKPIs = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Operations KPIs requested');
    
    const kpis = await operationsService.getOperationsKPIs();
    
    res.status(200).json({
      success: true,
      data: kpis,
    });
  } catch (error) {
    logger.error('[Admin] Error in getOperationsKPIs:', error);
    next(error);
  }
};

/**
 * Get Realtime Orders
 * GET /api/admin/operations/orders
 */
export const getRealtimeOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { status, limit = '20' } = req.query;
    logger.info(`[Admin] Realtime orders requested, status: ${status || 'all'}, limit: ${limit}`);
    
    let orders = await operationsService.getTeamActivity(parseInt(limit as string));
    
    if (status) {
      orders = orders.filter((order: any) => order.status === status);
    }
    
    res.status(200).json({
      success: true,
      data: orders,
      meta: {
        total: orders.length,
        filtered: orders.length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getRealtimeOrders:', error);
    next(error);
  }
};

/**
 * Get Inventory Alerts
 * GET /api/admin/operations/inventory-alerts
 */
export const getInventoryAlerts = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Inventory alerts requested');
    
    const alerts = await operationsService.getInventoryAlerts();
    
    res.status(200).json({
      success: true,
      data: alerts,
      meta: {
        total: alerts.length,
        critical: alerts.filter((a: any) => a.status === 'out').length,
        low: alerts.filter((a: any) => a.status === 'low').length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getInventoryAlerts:', error);
    next(error);
  }
};

/**
 * Get System Health
 * GET /api/admin/operations/system-health
 */
export const getSystemHealth = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] System health requested');
    
    const health = await operationsService.getSystemHealth();
    
    res.status(200).json({
      success: true,
      data: health,
    });
  } catch (error) {
    logger.error('[Admin] Error in getSystemHealth:', error);
    next(error);
  }
};

/**
 * Get Performance Metrics
 * GET /api/admin/operations/performance
 */
export const getPerformanceMetrics = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Performance metrics requested');
    
    const metrics = await operationsService.getSystemHealth();
    
    res.status(200).json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    logger.error('[Admin] Error in getPerformanceMetrics:', error);
    next(error);
  }
};

/**
 * Get Team Activity
 * GET /api/admin/operations/team-activity
 */
export const getTeamActivity = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { limit = '20' } = req.query;
    logger.info(`[Admin] Team activity requested, limit: ${limit}`);
    
    const activities = await operationsService.getTeamActivity(parseInt(limit as string));
    
    res.status(200).json({
      success: true,
      data: activities,
    });
  } catch (error) {
    logger.error('[Admin] Error in getTeamActivity:', error);
    next(error);
  }
};

/**
 * Get Complete Operations Dashboard
 * GET /api/admin/operations/dashboard
 */
export const getOperationsDashboard = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Complete operations dashboard data requested');
    
    // Fetch all data in parallel
    const [kpis, pipelineData, teamActivity, inventoryAlerts] = await Promise.all([
      operationsService.getOperationsKPIs(),
      operationsService.getPipelineData(),
      operationsService.getTeamActivity(20),
      operationsService.getInventoryAlerts(),
    ]);
    
    res.status(200).json({
      success: true,
      data: {
        kpis,
        pipelineData,
        teamActivity,
        inventoryAlerts,
      },
      meta: {
        lastUpdated: new Date().toISOString(),
        version: '2.0',
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getOperationsDashboard:', error);
    next(error);
  }
};

/**
 * Hot Reload Test Endpoint
 * GET /api/admin/operations/test
 */
export const getHotReloadTest = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Hot reload test endpoint called');
    
    res.status(200).json({
      success: true,
      message: 'Hot reload test endpoint',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    });
  } catch (error) {
    logger.error('[Admin] Error in getHotReloadTest:', error);
    next(error);
  }
};
