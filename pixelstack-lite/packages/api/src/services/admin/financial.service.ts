/**
 * Financial Analytics Service — Lite version (mock data)
 */
import { logger } from '../../utils/logger.js';

export const getFinancialKPIs = async () => {
  logger.info('[Financial] getFinancialKPIs called (mock)');
  return { revenue: 0, expenses: 0, profit: 0, margin: 0 };
};

export const getProfitMarginData = async () => [];
export const getCashFlowData = async () => [];
export const getExpenseBreakdown = async () => [];
export const getRevenueStreams = async () => [];
export const getFinancialRatios = async () => {};

export default { getFinancialKPIs, getProfitMarginData, getCashFlowData, getExpenseBreakdown, getRevenueStreams, getFinancialRatios };
