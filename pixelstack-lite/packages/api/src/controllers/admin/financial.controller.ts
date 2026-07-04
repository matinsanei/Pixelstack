/**
 * Financial Performance Admin Controller (TypeScript)
 */

import { Request, Response, NextFunction } from 'express';
import financialService from '../../services/admin/financial.service.js';
import { logger } from '../../utils/logger.js';

/**
 * Get financial KPIs
 */
export const getFinancialKPIs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Financial KPIs requested for period: ${period}`);
    
    const kpis = await financialService.getFinancialKPIs(period as '30d' | '90d');
    
    res.status(200).json({
      success: true,
      data: kpis,
      meta: {
        total: kpis.length,
        period,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error fetching financial KPIs:', error);
    next(error);
  }
};

/**
 * Get profit margin data
 */
export const getProfitMargin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Profit margin data requested for period: ${period}`);
    
    const data = await financialService.getProfitMarginData(period as '30d' | '90d');
    
    const avgGrossMargin = data.reduce((sum, d) => sum + d.grossMargin, 0) / data.length || 0;
    const avgNetMargin = data.reduce((sum, d) => sum + d.netMargin, 0) / data.length || 0;
    
    res.status(200).json({
      success: true,
      data,
      meta: {
        periods: data.length,
        avgGrossMargin: avgGrossMargin.toFixed(2),
        avgNetMargin: avgNetMargin.toFixed(2),
      },
    });
  } catch (error) {
    logger.error('[Admin] Error fetching profit margin:', error);
    next(error);
  }
};

/**
 * Get cash flow data
 */
export const getCashFlow = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Cash flow data requested');
    
    const cashFlowData = await financialService.getCashFlowData();
    
    res.status(200).json({
      success: true,
      data: cashFlowData,
    });
  } catch (error) {
    logger.error('[Admin] Error fetching cash flow:', error);
    next(error);
  }
};

/**
 * Get expense breakdown
 */
export const getExpenseBreakdown = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Expense breakdown requested');
    
    const expenses = await financialService.getExpenseBreakdown();
    
    res.status(200).json({
      success: true,
      data: expenses,
      meta: {
        total: expenses.reduce((sum, e) => sum + e.amount, 0),
        categories: expenses.length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error fetching expense breakdown:', error);
    next(error);
  }
};

/**
 * Get revenue streams
 */
export const getRevenueStreams = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Revenue streams requested');
    
    const streams = await financialService.getRevenueStreams();
    
    res.status(200).json({
      success: true,
      data: streams,
      meta: {
        total: streams.reduce((sum, s) => sum + s.amount, 0),
        streams: streams.length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error fetching revenue streams:', error);
    next(error);
  }
};

/**
 * Get financial ratios
 */
export const getFinancialRatios = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Financial ratios requested');
    
    const ratios = await financialService.getFinancialRatios();
    
    res.status(200).json({
      success: true,
      data: ratios,
    });
  } catch (error) {
    logger.error('[Admin] Error fetching financial ratios:', error);
    next(error);
  }
};

/**
 * Get complete financial dashboard
 */
export const getFinancialDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Complete financial dashboard requested for period: ${period}`);
    
    // Fetch all data in parallel
    const [kpis, profitMargin, cashFlow, expenses, revenueStreams, ratios] = await Promise.all([
      financialService.getFinancialKPIs(period as '30d' | '90d'),
      financialService.getProfitMarginData(period as '30d' | '90d'),
      financialService.getCashFlowData(),
      financialService.getExpenseBreakdown(),
      financialService.getRevenueStreams(),
      financialService.getFinancialRatios(),
    ]);
    
    res.status(200).json({
      success: true,
      data: {
        kpis,
        profitMargin,
        cashFlow,
        expenses,
        revenueStreams,
        ratios,
      },
      meta: {
        timestamp: new Date().toISOString(),
        period,
        dataPoints: 6,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error fetching financial dashboard:', error);
    next(error);
  }
};
