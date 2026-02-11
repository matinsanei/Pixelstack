/**
 * Executive Overview Admin Controller
 */

import * as executiveData from '../../data/admin/executive.data.js';
import { logger } from '../../utils/logger.js';

/**
 * Get Executive KPIs
 * GET /api/admin/executive/kpis
 */
export const getExecutiveKPIs = async (req, res, next) => {
  try {
    logger.info('[Admin] Executive KPIs requested');
    
    res.status(200).json({
      success: true,
      data: executiveData.executiveKPIData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Comparative Metrics
 * GET /api/admin/executive/comparative
 */
export const getComparativeMetrics = async (req, res, next) => {
  try {
    logger.info('[Admin] Comparative metrics requested');
    
    res.status(200).json({
      success: true,
      data: executiveData.comparativeMetricsData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Performance Alerts
 * GET /api/admin/executive/alerts
 */
export const getPerformanceAlerts = async (req, res, next) => {
  try {
    const { type } = req.query;
    logger.info(`[Admin] Performance alerts requested, type: ${type || 'all'}`);
    
    let alerts = executiveData.performanceAlertsData;
    
    if (type) {
      alerts = alerts.filter(alert => alert.type === type);
    }
    
    res.status(200).json({
      success: true,
      data: alerts,
      meta: {
        total: alerts.length,
        critical: alerts.filter(a => a.type === 'critical').length,
        warning: alerts.filter(a => a.type === 'warning').length,
        info: alerts.filter(a => a.type === 'info').length
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Revenue Breakdown
 * GET /api/admin/executive/revenue-breakdown
 */
export const getRevenueBreakdown = async (req, res, next) => {
  try {
    logger.info('[Admin] Revenue breakdown requested');
    
    res.status(200).json({
      success: true,
      data: executiveData.revenueBreakdownData,
      meta: {
        totalRevenue: executiveData.revenueBreakdownData.reduce((sum, item) => sum + item.value, 0)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Top Performers
 * GET /api/admin/executive/top-performers
 */
export const getTopPerformers = async (req, res, next) => {
  try {
    const { limit = 3 } = req.query;
    logger.info(`[Admin] Top performers requested, limit: ${limit}`);
    
    const performers = executiveData.topPerformersData.slice(0, parseInt(limit));
    
    res.status(200).json({
      success: true,
      data: performers
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Complete Executive Dashboard
 * GET /api/admin/executive/dashboard
 */
export const getExecutiveDashboard = async (req, res, next) => {
  try {
    logger.info('[Admin] Complete executive dashboard data requested');
    
    res.status(200).json({
      success: true,
      data: {
        kpis: executiveData.executiveKPIData,
        comparative: executiveData.comparativeMetricsData,
        alerts: executiveData.performanceAlertsData,
        revenueBreakdown: executiveData.revenueBreakdownData,
        topPerformers: executiveData.topPerformersData
      },
      meta: {
        lastUpdated: new Date().toISOString(),
        version: '1.0'
      }
    });
  } catch (error) {
    next(error);
  }
};
