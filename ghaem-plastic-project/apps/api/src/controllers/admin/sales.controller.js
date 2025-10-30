/**
 * Sales Analytics Admin Controller
 */

import * as salesData from '../../data/admin/sales.data.js';
import { logger } from '../../utils/logger.js';

/**
 * Get Sales KPIs
 * GET /api/admin/sales/kpis
 */
export const getSalesKPIs = async (req, res, next) => {
  try {
    logger.info('[Admin] Sales KPIs requested');
    
    res.status(200).json({
      success: true,
      data: salesData.salesKPIData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Revenue Chart Data
 * GET /api/admin/sales/revenue
 */
export const getRevenueData = async (req, res, next) => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Revenue data requested for period: ${period}`);
    
    res.status(200).json({
      success: true,
      data: salesData.revenueChartData,
      meta: {
        period,
        total: salesData.revenueChartData.reduce((sum, item) => sum + item.revenue, 0),
        avgConversion: (salesData.revenueChartData.reduce((sum, item) => sum + item.conversionRate, 0) / salesData.revenueChartData.length).toFixed(2)
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Sales Funnel Data
 * GET /api/admin/sales/funnel
 */
export const getSalesFunnelData = async (req, res, next) => {
  try {
    logger.info('[Admin] Sales funnel data requested');
    
    // Calculate conversion rates
    const funnelWithRates = salesData.salesFunnelData.map((stage, index) => ({
      ...stage,
      conversionRate: stage.previousValue 
        ? ((stage.value / stage.previousValue) * 100).toFixed(2)
        : null
    }));
    
    res.status(200).json({
      success: true,
      data: funnelWithRates
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Top Products
 * GET /api/admin/sales/top-products
 */
export const getTopProducts = async (req, res, next) => {
  try {
    const { limit = 5 } = req.query;
    logger.info(`[Admin] Top products requested, limit: ${limit}`);
    
    const products = salesData.topProductsData.slice(0, parseInt(limit));
    
    res.status(200).json({
      success: true,
      data: products
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Regional Performance
 * GET /api/admin/sales/regional
 */
export const getRegionalPerformance = async (req, res, next) => {
  try {
    logger.info('[Admin] Regional performance data requested');
    
    res.status(200).json({
      success: true,
      data: salesData.regionalPerformanceData,
      meta: {
        totalSales: salesData.regionalPerformanceData.reduce((sum, r) => sum + r.sales, 0),
        totalRegions: salesData.regionalPerformanceData.length
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get All Sales Analytics (Combined)
 * GET /api/admin/sales/dashboard
 */
export const getSalesDashboard = async (req, res, next) => {
  try {
    logger.info('[Admin] Complete sales dashboard data requested');
    
    res.status(200).json({
      success: true,
      data: {
        kpis: salesData.salesKPIData,
        revenue: salesData.revenueChartData,
        funnel: salesData.salesFunnelData,
        topProducts: salesData.topProductsData,
        regional: salesData.regionalPerformanceData
      },
      meta: {
        lastUpdated: new Date().toISOString(),
        period: '30d'
      }
    });
  } catch (error) {
    next(error);
  }
};
