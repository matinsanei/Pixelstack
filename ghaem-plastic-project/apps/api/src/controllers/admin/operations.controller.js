/**
 * Operations Command Center Controller
 */

import * as operationsData from '../../data/admin/operations.data.js';
import { logger } from '../../utils/logger.js';

/**
 * Get Operations KPIs
 * GET /api/admin/operations/kpis
 */
export const getOperationsKPIs = async (req, res, next) => {
  try {
    logger.info('[Admin] Operations KPIs requested');
    
    res.status(200).json({
      success: true,
      data: operationsData.operationsKPIData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Realtime Orders
 * GET /api/admin/operations/orders
 */
export const getRealtimeOrders = async (req, res, next) => {
  try {
    const { status, limit = 10 } = req.query;
    logger.info(`[Admin] Realtime orders requested, status: ${status || 'all'}, limit: ${limit}`);
    
    let orders = operationsData.realtimeOrdersData;
    
    if (status) {
      orders = orders.filter(order => order.status === status);
    }
    
    orders = orders.slice(0, parseInt(limit));
    
    res.status(200).json({
      success: true,
      data: orders,
      meta: {
        total: operationsData.realtimeOrdersData.length,
        filtered: orders.length
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Inventory Alerts
 * GET /api/admin/operations/inventory-alerts
 */
export const getInventoryAlerts = async (req, res, next) => {
  try {
    const { status } = req.query;
    logger.info(`[Admin] Inventory alerts requested, status: ${status || 'all'}`);
    
    let alerts = operationsData.inventoryAlertsData;
    
    if (status) {
      alerts = alerts.filter(alert => alert.status === status);
    }
    
    res.status(200).json({
      success: true,
      data: alerts,
      meta: {
        total: alerts.length,
        critical: alerts.filter(a => a.status === 'critical').length,
        warning: alerts.filter(a => a.status === 'warning').length
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get System Health
 * GET /api/admin/operations/system-health
 */
export const getSystemHealth = async (req, res, next) => {
  try {
    logger.info('[Admin] System health data requested');
    
    const healthData = operationsData.systemHealthData;
    const avgUptime = (healthData.reduce((sum, s) => sum + s.uptime, 0) / healthData.length).toFixed(2);
    const avgResponseTime = (healthData.reduce((sum, s) => sum + s.responseTime, 0) / healthData.length).toFixed(0);
    
    res.status(200).json({
      success: true,
      data: healthData,
      meta: {
        overallStatus: healthData.every(s => s.status === 'healthy') ? 'healthy' : 'degraded',
        avgUptime: parseFloat(avgUptime),
        avgResponseTime: parseInt(avgResponseTime),
        totalServices: healthData.length
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Performance Metrics
 * GET /api/admin/operations/performance
 */
export const getPerformanceMetrics = async (req, res, next) => {
  try {
    logger.info('[Admin] Performance metrics requested');
    
    res.status(200).json({
      success: true,
      data: operationsData.performanceMetricsData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Team Activity
 * GET /api/admin/operations/team-activity
 */
export const getTeamActivity = async (req, res, next) => {
  try {
    const { limit = 10 } = req.query;
    logger.info(`[Admin] Team activity requested, limit: ${limit}`);
    
    const activity = operationsData.teamActivityData.slice(0, parseInt(limit));
    
    res.status(200).json({
      success: true,
      data: activity
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Complete Operations Dashboard
 * GET /api/admin/operations/dashboard
 */
export const getOperationsDashboard = async (req, res, next) => {
  try {
    logger.info('[Admin] Complete operations dashboard data requested');
    
    res.status(200).json({
      success: true,
      data: {
        kpis: operationsData.operationsKPIData,
        pipelineData: operationsData.pipelineData,
        orders: operationsData.realtimeOrdersData,
        inventoryAlerts: operationsData.inventoryAlertsData,
        systemHealth: operationsData.systemHealthData,
        performance: operationsData.performanceMetricsData,
        teamActivity: operationsData.teamActivityData
      },
      meta: {
        lastUpdated: new Date().toISOString(),
        refreshInterval: 30 // seconds
      }
    });
  } catch (error) {
    next(error);
  }
};
