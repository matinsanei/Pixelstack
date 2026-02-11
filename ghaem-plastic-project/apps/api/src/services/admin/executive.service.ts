/**
 * Executive Dashboard Service
 * Provides aggregated metrics for executive overview
 */

import analyticsService from './analytics.service.js';
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';

 interface KPICata {
  title: string;
  value: number;
  change: number;
  changeType: 'positive' | 'negative' | 'neutral';
  trend: 'up' | 'down' | 'stable';
  icon: string;
  currency?: string;
  suffix?: string;
  sparklineData?: number[];
}

/**
 * Get Executive Dashboard KPIs
 */
export const getExecutiveKPIs = async (period: '30d' | '90d' = '30d'): Promise<KPICata[]> => {
  try {
    const dateRange = analyticsService.getDateRange(period);
    const previousDateRange = {
      start: new Date(dateRange.start.getTime() - (dateRange.end.getTime() - dateRange.start.getTime())),
      end: dateRange.start,
    };

    // Get current period data
    const [currentSales, currentOrders, currentCustomers] = await Promise.all([
      analyticsService.getTotalSales(dateRange),
      analyticsService.getOrderCount(dateRange),
      analyticsService.getNewCustomerCount(dateRange),
    ]);

    // Get previous period data for comparison
    const [previousSales, previousOrders, previousCustomers] = await Promise.all([
      analyticsService.getTotalSales(previousDateRange),
      analyticsService.getOrderCount(previousDateRange),
      analyticsService.getNewCustomerCount(previousDateRange),
    ]);

    // Calculate changes
    const salesChange = previousSales > 0 ? ((currentSales - previousSales) / previousSales) * 100 : 0;
    const ordersChange = previousOrders > 0 ? ((currentOrders - previousOrders) / previousOrders) * 100 : 0;
    const customersChange = previousCustomers > 0 ? ((currentCustomers - previousCustomers) / previousCustomers) * 100 : 0;

    const avgOrderValue = currentOrders > 0 ? currentSales / currentOrders : 0;
    const previousAvgOrderValue = previousOrders > 0 ? previousSales / previousOrders : 0;
    const avgOrderValueChange = previousAvgOrderValue > 0 
      ? ((avgOrderValue - previousAvgOrderValue) / previousAvgOrderValue) * 100 
      : 0;

    // Generate mock sparkline data for visualization
    const generateSparkline = () => Array.from({ length: 8 }, () => 0.5 + Math.random() * 0.5);

    return [
      {
        title: 'کل فروش',
        value: currentSales,
        change: parseFloat(salesChange.toFixed(1)),
        changeType: salesChange >= 0 ? 'positive' : 'negative',
        trend: salesChange >= 0 ? 'up' : 'down',
        icon: 'DollarSign',
        currency: 'IRR',
        sparklineData: generateSparkline()
      },
      {
        title: 'تعداد سفارشات',
        value: currentOrders,
        change: parseFloat(ordersChange.toFixed(1)),
        changeType: ordersChange >= 0 ? 'positive' : 'negative',
        trend: ordersChange >= 0 ? 'up' : 'down',
        icon: 'ShoppingCart',
        sparklineData: generateSparkline()
      },
      {
        title: 'مشتریان جدید',
        value: currentCustomers,
        change: parseFloat(customersChange.toFixed(1)),
        changeType: customersChange >= 0 ? 'positive' : 'negative',
        trend: customersChange >= 0 ? 'up' : 'down',
        icon: 'Users',
        sparklineData: generateSparkline()
      },
      {
        title: 'میانگین ارزش سفارش',
        value: avgOrderValue,
        change: parseFloat(avgOrderValueChange.toFixed(1)),
        changeType: avgOrderValueChange >= 0 ? 'positive' : 'negative',
        trend: avgOrderValueChange >= 0 ? 'up' : 'down',
        icon: 'TrendingUp',
        currency: 'IRR',
        sparklineData: generateSparkline()
      },
    ];
  } catch (error) {
    logger.error('[Executive] Error fetching KPIs:', error);
    throw error;
  }
};

/**
 * Get revenue breakdown by category
 */
export const getRevenueBreakdown = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange(period);

    const query = `
      query GetOrdersWithProducts($filter: OrderFilterInput) {
        orders(first: 100, filter: $filter) {
          edges {
            node {
              id
              lines {
                id
                productName
                variant {
                  product {
                    category {
                      name
                    }
                  }
                }
                totalPrice {
                  gross {
                    amount
                  }
                }
              }
            }
          }
        }
      }
    `;

    const variables = {
      filter: {
        created: {
          gte: dateRange.start.toISOString(),
          lte: dateRange.end.toISOString()
        }
      }
    };

    const response = await executeGraphQL(query, variables);

    if (response.errors) {
      logger.error('[Executive] Saleor GraphQL errors:', response.errors);
      return [];
    }

    // Aggregate by category
    const categoryRevenue: { [key: string]: number } = {};
    const orders = response.data?.orders?.edges || [];

    orders.forEach((edge: any) => {
      edge.node.lines?.forEach((line: any) => {
        const categoryName = line.variant?.product?.category?.name || 'سایر';
        const amount = line.totalPrice?.gross?.amount || 0;

        if (!categoryRevenue[categoryName]) {
          categoryRevenue[categoryName] = 0;
        }
        categoryRevenue[categoryName] += amount;
      });
    });

    // Convert to array and calculate percentages
    const totalRevenue = Object.values(categoryRevenue).reduce((sum, val) => sum + val, 0);

    return Object.entries(categoryRevenue)
      .map(([category, value]) => ({
        category,
        value,
        percentage: totalRevenue > 0 ? (value / totalRevenue) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  } catch (error) {
    logger.error('[Executive] Error fetching revenue breakdown:', error);
    return [];
  }
};

/**
 * Get top performing products
 */
export const getTopPerformers = async (limit: number = 5): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange('30d');

    const query = `
      query GetOrdersWithProducts($filter: OrderFilterInput) {
        orders(first: 100, filter: $filter) {
          edges {
            node {
              lines {
                id
                productName
                quantity
                variant {
                  id
                  product {
                    id
                    name
                    category {
                      name
                    }
                  }
                }
                totalPrice {
                  gross {
                    amount
                  }
                }
              }
            }
          }
        }
      }
    `;

    const variables = {
      filter: {
        created: {
          gte: dateRange.start.toISOString(),
          lte: dateRange.end.toISOString()
        }
      }
    };

    const response = await executeGraphQL(query, variables);

    if (response.errors) {
      logger.error('[Executive] Saleor GraphQL errors:', response.errors);
      return [];
    }

    // Aggregate product sales
    const productSales: { [key: string]: any } = {};
    const orders = response.data?.orders?.edges || [];

    orders.forEach((edge: any) => {
      edge.node.lines?.forEach((line: any) => {
        const productId = line.variant?.product?.id || line.productName;
        const productName = line.variant?.product?.name || line.productName;
        const category = line.variant?.product?.category?.name || 'سایر';
        const revenue = line.totalPrice?.gross?.amount || 0;
        const quantity = line.quantity || 0;

        if (!productSales[productId]) {
          productSales[productId] = {
            id: productId,
            name: productName,
            category,
            sales: 0,
            units: 0,
          };
        }

        productSales[productId].sales += revenue;
        productSales[productId].units += quantity;
      });
    });

    // Convert to array and sort
    return Object.values(productSales)
      .sort((a: any, b: any) => b.sales - a.sales)
      .slice(0, limit);
  } catch (error) {
    logger.error('[Executive] Error fetching top performers:', error);
    return [];
  }
};

/**
 * Get performance alerts
 */
export const getPerformanceAlerts = async (): Promise<any[]> => {
  try {
    const alerts: any[] = [];
    const dateRange = analyticsService.getDateRange('7d');
    const previousDateRange = {
      start: new Date(dateRange.start.getTime() - 7 * 24 * 60 * 60 * 1000),
      end: dateRange.start,
    };

    // Check sales trends
    const [currentSales, previousSales] = await Promise.all([
      analyticsService.getTotalSales(dateRange),
      analyticsService.getTotalSales(previousDateRange),
    ]);

    const salesChange = previousSales > 0 ? ((currentSales - previousSales) / previousSales) * 100 : 0;

    if (salesChange < -10) {
      alerts.push({
        type: 'critical',
        title: 'کاهش قابل توجه فروش',
        description: `فروش هفته اخیر ${Math.abs(salesChange).toFixed(1)}% کاهش یافته است`,
        timestamp: new Date().toISOString(),
      });
    }

    // Check for low stock (if we have inventory data)
    // TODO: Add inventory check when schema is ready

    return alerts;
  } catch (error) {
    logger.error('[Executive] Error fetching alerts:', error);
    return [];
  }
};

/**
 * Get comparative metrics
 */
export const getComparativeMetrics = async (): Promise<any[]> => {
  try {
    const current = analyticsService.getDateRange('30d');
    const previous = {
      start: new Date(current.start.getTime() - 30 * 24 * 60 * 60 * 1000),
      end: current.start,
    };
    const yearAgo = {
      start: new Date(current.start.getTime() - 365 * 24 * 60 * 60 * 1000),
      end: new Date(current.end.getTime() - 365 * 24 * 60 * 60 * 1000),
    };

    const [currentSales, previousSales, yearAgoSales] = await Promise.all([
      analyticsService.getTotalSales(current),
      analyticsService.getTotalSales(previous),
      analyticsService.getTotalSales(yearAgo),
    ]);

    return [
      {
        metric: 'فروش ماهانه',
        current: currentSales,
        previous: previousSales,
        yearAgo: yearAgoSales,
        changeVsPrevious: previousSales > 0 ? ((currentSales - previousSales) / previousSales) * 100 : 0,
        changeVsYearAgo: yearAgoSales > 0 ? ((currentSales - yearAgoSales) / yearAgoSales) * 100 : 0,
      },
    ];
  } catch (error) {
    logger.error('[Executive] Error fetching comparative metrics:', error);
    return [];
  }
};

/**
 * Get customer segments
 */
export const getCustomerSegments = async (): Promise<any[]> => {
  // Mock data for now to satisfy frontend requirements
  return [
    {
      segment: "مشتریان وفادار",
      count: 450,
      percentage: 45,
      growth: 12.5,
      value: 1250000000
    },
    {
      segment: "مشتریان جدید",
      count: 280,
      percentage: 28,
      growth: 24.3,
      value: 450000000
    },
    {
      segment: "در معرض ریزش",
      count: 120,
      percentage: 12,
      growth: -5.2,
      value: 180000000
    },
    {
      segment: "غیرفعال",
      count: 150,
      percentage: 15,
      growth: 2.1,
      value: 85000000
    }
  ];
};

export default {
  getExecutiveKPIs,
  getRevenueBreakdown,
  getTopPerformers,
  getPerformanceAlerts,
  getComparativeMetrics,
  getCustomerSegments,
};
