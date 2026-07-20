/**
 * Executive Analytics Service — Lite version (mock data)
 */
import { logger } from '../../utils/logger.js';

export const getExecutiveKPIs = async () => {
  logger.info('[Executive] getExecutiveKPIs called (mock)');
  return { revenue: 0, orders: 0, customers: 0, growth: 0 };
};

export const getRevenueBreakdown = async () => [];
export const getRevenueTrend = async () => [];
export const getTopPerformers = async () => [];
export const getPerformanceAlerts = async () => [];
export const getComparativeMetrics = async () => [];
export const getCustomerSegments = async () => [];

export default { getExecutiveKPIs, getRevenueBreakdown, getRevenueTrend, getTopPerformers, getPerformanceAlerts, getComparativeMetrics, getCustomerSegments };
