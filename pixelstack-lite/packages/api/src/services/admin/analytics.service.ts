/**
 * Analytics Service — Lite version (mock data)
 */
import { logger } from '../../utils/logger.js';

export const getDateRange = (period: '30d' | '90d') => {
  const end = new Date();
  const start = new Date(end.getTime() - (period === '90d' ? 90 : 30) * 24 * 60 * 60 * 1000);
  return { start, end };
};

export const getTotalSales = async () => 0;
export const getOrderCount = async () => 0;
export const getRevenueTrend = async () => [];

export default { getDateRange, getTotalSales, getOrderCount, getRevenueTrend };
