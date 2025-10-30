import * as financialData from '../../data/admin/financial.data.js';
import { logger } from '../../utils/logger.js';

/**
 * Get financial KPIs
 */
export const getFinancialKPIs = async (req, res, next) => {
  try {
    logger.info('[Admin] Financial KPIs requested');
    
    res.status(200).json({
      success: true,
      data: financialData.financialKPIData,
      meta: {
        total: financialData.financialKPIData.length,
        period: 'current_month'
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching financial KPIs:', error);
    next(error);
  }
};

/**
 * Get profit margin data
 */
export const getProfitMargin = async (req, res, next) => {
  try {
    logger.info('[Admin] Profit margin data requested');
    
    const avgGrossMargin = financialData.profitMarginData.reduce((sum, d) => sum + d.grossMargin, 0) / financialData.profitMarginData.length;
    const avgNetMargin = financialData.profitMarginData.reduce((sum, d) => sum + d.netMargin, 0) / financialData.profitMarginData.length;
    
    res.status(200).json({
      success: true,
      data: financialData.profitMarginData,
      meta: {
        periods: financialData.profitMarginData.length,
        avgGrossMargin: avgGrossMargin.toFixed(2),
        avgNetMargin: avgNetMargin.toFixed(2)
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching profit margin:', error);
    next(error);
  }
};

/**
 * Get cash flow data
 */
export const getCashFlow = async (req, res, next) => {
  try {
    logger.info('[Admin] Cash flow data requested');
    
    res.status(200).json({
      success: true,
      data: financialData.cashFlowData,
      meta: {
        currentBalance: financialData.cashFlowData.summary.cashBalance,
        netCashFlow: financialData.cashFlowData.summary.netCashFlow
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching cash flow:', error);
    next(error);
  }
};

/**
 * Get expense breakdown data
 */
export const getExpenseBreakdown = async (req, res, next) => {
  try {
    logger.info('[Admin] Expense breakdown requested');
    
    res.status(200).json({
      success: true,
      data: financialData.expenseBreakdownData,
      meta: {
        totalExpenses: financialData.expenseBreakdownData.total,
        categories: financialData.expenseBreakdownData.categories.length,
        budgetUtilization: financialData.expenseBreakdownData.budgetUtilization
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching expense breakdown:', error);
    next(error);
  }
};

/**
 * Get revenue streams data
 */
export const getRevenueStreams = async (req, res, next) => {
  try {
    logger.info('[Admin] Revenue streams data requested');
    
    const totalRevenue = financialData.revenueStreamsData.reduce((sum, stream) => sum + stream.revenue, 0);
    
    res.status(200).json({
      success: true,
      data: financialData.revenueStreamsData,
      meta: {
        streams: financialData.revenueStreamsData.length,
        totalRevenue
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching revenue streams:', error);
    next(error);
  }
};

/**
 * Get financial ratios data
 */
export const getFinancialRatios = async (req, res, next) => {
  try {
    logger.info('[Admin] Financial ratios requested');
    
    res.status(200).json({
      success: true,
      data: financialData.financialRatiosData,
      meta: {
        categories: financialData.financialRatiosData.length
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching financial ratios:', error);
    next(error);
  }
};

/**
 * Get complete financial performance dashboard
 */
export const getFinancialDashboard = async (req, res, next) => {
  try {
    logger.info('[Admin] Complete financial dashboard requested');
    
    res.status(200).json({
      success: true,
      data: {
        kpis: financialData.financialKPIData,
        profitMargin: financialData.profitMarginData,
        cashFlow: financialData.cashFlowData,
        expenses: financialData.expenseBreakdownData,
        revenueStreams: financialData.revenueStreamsData,
        ratios: financialData.financialRatiosData
      },
      meta: {
        timestamp: new Date().toISOString(),
        dataPoints: 6
      }
    });
  } catch (error) {
    logger.error('[Admin] Error fetching financial dashboard:', error);
    next(error);
  }
};
