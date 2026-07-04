/**
 * Executive Overview Admin Controller (TypeScript)
 * Provides real data from Saleor and PostgreSQL
 */

import { Request, Response, NextFunction } from 'express';
import executiveService from '../../services/admin/executive.service.js';
import { logger } from '../../utils/logger.js';

/**
 * Get Executive KPIs
 * GET /api/admin/executive/kpis
 */
export const getExecutiveKPIs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Executive KPIs requested for period: ${period}`);
    
    const kpis = await executiveService.getExecutiveKPIs(period as '30d' | '90d');
    
    res.status(200).json({
      success: true,
      data: kpis,
    });
  } catch (error) {
    logger.error('[Admin] Error in getExecutiveKPIs:', error);
    next(error);
  }
};

/**
 * Get Comparative Metrics
 * GET /api/admin/executive/comparative
 */
export const getComparativeMetrics = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Comparative metrics requested');
    
    const metrics = await executiveService.getComparativeMetrics();
    
    res.status(200).json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    logger.error('[Admin] Error in getComparativeMetrics:', error);
    next(error);
  }
};

/**
 * Get Performance Alerts
 * GET /api/admin/executive/alerts
 */
export const getPerformanceAlerts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { type } = req.query;
    logger.info(`[Admin] Performance alerts requested, type: ${type || 'all'}`);
    
    let alerts = await executiveService.getPerformanceAlerts();
    
    if (type) {
      alerts = alerts.filter((alert: any) => alert.type === type);
    }
    
    res.status(200).json({
      success: true,
      data: alerts,
      meta: {
        total: alerts.length,
        critical: alerts.filter((a: any) => a.type === 'critical').length,
        warning: alerts.filter((a: any) => a.type === 'warning').length,
        info: alerts.filter((a: any) => a.type === 'info').length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getPerformanceAlerts:', error);
    next(error);
  }
};

/**
 * Get Revenue Breakdown
 * GET /api/admin/executive/revenue-breakdown
 */
export const getRevenueBreakdown = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Revenue breakdown requested for period: ${period}`);
    
    const breakdown = await executiveService.getRevenueBreakdown(period as '30d' | '90d');
    
    res.status(200).json({
      success: true,
      data: breakdown,
      meta: {
        totalRevenue: breakdown.reduce((sum: number, item: any) => sum + item.value, 0),
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getRevenueBreakdown:', error);
    next(error);
  }
};

/**
 * Get Top Performers
 * GET /api/admin/executive/top-performers
 */
export const getTopPerformers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { limit = '5' } = req.query;
    logger.info(`[Admin] Top performers requested, limit: ${limit}`);
    
    const performers = await executiveService.getTopPerformers(parseInt(limit as string));
    
    res.status(200).json({
      success: true,
      data: performers,
    });
  } catch (error) {
    logger.error('[Admin] Error in getTopPerformers:', error);
    next(error);
  }
};

/**
 * Get Complete Executive Dashboard
 * GET /api/admin/executive/dashboard
 */
export const getExecutiveDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Complete executive dashboard data requested for period: ${period}`);
    
    // Fetch all data in parallel
    const [kpis, comparative, alerts, revenueBreakdown, revenueTrend, topPerformers, customerSegments] = await Promise.all([
      executiveService.getExecutiveKPIs(period as '30d' | '90d'),
      executiveService.getComparativeMetrics(),
      executiveService.getPerformanceAlerts(),
      executiveService.getRevenueBreakdown(period as '30d' | '90d'),
      executiveService.getRevenueTrend(period as '30d' | '90d'),
      executiveService.getTopPerformers(5),
      executiveService.getCustomerSegments(),
    ]);
    
    res.status(200).json({
      success: true,
      data: {
        kpis,
        comparative,
        alerts,
        revenueBreakdown,
        revenue: revenueTrend,
        topPerformers,
        customerSegments,
      },
      meta: {
        lastUpdated: new Date().toISOString(),
        period,
        version: '2.0',
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getExecutiveDashboard:', error);
    next(error);
  }
};
