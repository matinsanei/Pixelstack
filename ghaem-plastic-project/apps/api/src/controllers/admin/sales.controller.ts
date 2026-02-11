/**
 * Sales Analytics Admin Controller (TypeScript)
 */

import { Request, Response, NextFunction } from 'express';
import salesService from '../../services/admin/sales.service.js';
import { logger } from '../../utils/logger.js';

/**
 * Get Sales KPIs
 * GET /api/admin/sales/kpis
 */
export const getSalesKPIs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Sales KPIs requested for period: ${period}`);
    
    const kpis = await salesService.getSalesKPIs(period as '30d' | '90d');
    
    res.status(200).json({
      success: true,
      data: kpis,
    });
  } catch (error) {
    logger.error('[Admin] Error in getSalesKPIs:', error);
    next(error);
  }
};

/**
 * Get Revenue Chart Data
 * GET /api/admin/sales/revenue
 */
export const getRevenueData = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Revenue data requested for period: ${period}`);
    
    const revenueData = await salesService.getRevenueData(period as '30d' | '90d');
    
    const total = revenueData.reduce((sum, item) => sum + item.revenue, 0);
    
    res.status(200).json({
      success: true,
      data: revenueData,
      meta: {
        period,
        total,
        dataPoints: revenueData.length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getRevenueData:', error);
    next(error);
  }
};

/**
 * Get Sales Funnel Data
 * GET /api/admin/sales/funnel
 */
export const getSalesFunnelData = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Sales funnel data requested');
    
    const funnelData = await salesService.getSalesFunnelData();
    
    res.status(200).json({
      success: true,
      data: funnelData,
    });
  } catch (error) {
    logger.error('[Admin] Error in getSalesFunnelData:', error);
    next(error);
  }
};

/**
 * Get Top Products
 * GET /api/admin/sales/top-products
 */
export const getTopProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { limit = '5' } = req.query;
    logger.info(`[Admin] Top products requested, limit: ${limit}`);
    
    const products = await salesService.getTopProducts(parseInt(limit as string));
    
    res.status(200).json({
      success: true,
      data: products,
    });
  } catch (error) {
    logger.error('[Admin] Error in getTopProducts:', error);
    next(error);
  }
};

/**
 * Get Regional Performance
 * GET /api/admin/sales/regional
 */
export const getRegionalPerformance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Regional performance data requested');
    
    const regionalData = await salesService.getRegionalPerformance();
    
    res.status(200).json({
      success: true,
      data: regionalData,
      meta: {
        totalSales: regionalData.reduce((sum, r) => sum + r.sales, 0),
        totalRegions: regionalData.length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getRegionalPerformance:', error);
    next(error);
  }
};

/**
 * Get All Sales Analytics (Combined)
 * GET /api/admin/sales/dashboard
 */
export const getSalesDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Complete sales dashboard data requested for period: ${period}`);
    
    // Fetch all data in parallel
    const [kpis, revenue, funnel, topProducts, regional] = await Promise.all([
      salesService.getSalesKPIs(period as '30d' | '90d'),
      salesService.getRevenueData(period as '30d' | '90d'),
      salesService.getSalesFunnelData(),
      salesService.getTopProducts(5),
      salesService.getRegionalPerformance(),
    ]);
    
    res.status(200).json({
      success: true,
      data: {
        kpis,
        revenue,
        funnel,
        topProducts,
        regional,
      },
      meta: {
        lastUpdated: new Date().toISOString(),
        period,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getSalesDashboard:', error);
    next(error);
  }
};
