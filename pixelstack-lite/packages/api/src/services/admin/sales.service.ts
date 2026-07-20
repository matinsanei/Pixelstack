/**
 * Sales Analytics Service — Lite version
 * Returns mock data since Saleor is removed.
 * TODO: Replace with real Strapi-based analytics.
 */

import { logger } from '../../utils/logger.js';

export const getSalesKPIs = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  logger.info(`[Sales] getSalesKPIs called (mock data, period=${period})`);
  return [
    { label: 'Total Sales', value: 0, change: 0, trend: 'stable', unit: 'IRR' },
    { label: 'Orders', value: 0, change: 0, trend: 'stable', unit: 'orders' },
    { label: 'Avg Order Value', value: 0, change: 0, trend: 'stable', unit: 'IRR' },
    { label: 'Conversion Rate', value: 0, change: 0, trend: 'stable', unit: '%' },
  ];
};

export const getRevenueData = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  return [];
};

export const getSalesFunnelData = async (): Promise<any[]> => {
  return [];
};

export const getTopProducts = async (limit: number = 5): Promise<any[]> => {
  return [];
};

export const getRegionalPerformance = async (): Promise<any[]> => {
  return [];
};

export default { getSalesKPIs, getRevenueData, getSalesFunnelData, getTopProducts, getRegionalPerformance };
