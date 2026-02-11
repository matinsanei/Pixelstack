/**
 * Sales Analytics Service
 * Sales metrics and performance analysis
 */

import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import analyticsService from './analytics.service.js';

/**
 * Get sales KPIs
 */
export const getSalesKPIs = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange(period);
    const previousDateRange = {
      start: new Date(dateRange.start.getTime() - (dateRange.end.getTime() - dateRange.start.getTime())),
      end: dateRange.start,
    };

    // Get sales data
    const [currentSales, previousSales, currentOrders, previousOrders] = await Promise.all([
      analyticsService.getTotalSales(dateRange),
      analyticsService.getTotalSales(previousDateRange),
      analyticsService.getOrderCount(dateRange),
      analyticsService.getOrderCount(previousDateRange),
    ]);

    const salesChange = previousSales > 0 ? ((currentSales - previousSales) / previousSales) * 100 : 0;
    const ordersChange = previousOrders > 0 ? ((currentOrders - previousOrders) / previousOrders) * 100 : 0;

    const avgOrderValue = currentOrders > 0 ? currentSales / currentOrders : 0;
    const previousAvgOrderValue = previousOrders > 0 ? previousSales / previousOrders : 0;
    const avgOrderValueChange = previousAvgOrderValue > 0 
      ? ((avgOrderValue - previousAvgOrderValue) / previousAvgOrderValue) * 100 
      : 0;

    // Calculate conversion rate (simplified)
    const conversionRate = 3.5; // TODO: Calculate from actual traffic data
    const previousConversionRate = 3.2;
    const conversionChange = ((conversionRate - previousConversionRate) / previousConversionRate) * 100;

    return [
      {
        label: 'کل فروش',
        value: currentSales,
        change: salesChange,
        trend: salesChange > 0 ? 'up' : salesChange < 0 ? 'down' : 'stable',
        target: currentSales * 1.2,
        unit: 'تومان',
      },
      {
        label: 'تعداد سفارشات',
        value: currentOrders,
        change: ordersChange,
        trend: ordersChange > 0 ? 'up' : ordersChange < 0 ? 'down' : 'stable',
        target: currentOrders * 1.15,
        unit: 'سفارش',
      },
      {
        label: 'میانگین ارزش سفارش',
        value: avgOrderValue,
        change: avgOrderValueChange,
        trend: avgOrderValueChange > 0 ? 'up' : avgOrderValueChange < 0 ? 'down' : 'stable',
        unit: 'تومان',
      },
      {
        label: 'نرخ تبدیل',
        value: conversionRate,
        change: conversionChange,
        trend: conversionChange > 0 ? 'up' : conversionChange < 0 ? 'down' : 'stable',
        unit: '%',
      },
    ];
  } catch (error) {
    logger.error('[Sales] Error fetching KPIs:', error);
    return [];
  }
};

/**
 * Get revenue data for charts
 */
export const getRevenueData = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange(period);
    return await analyticsService.getRevenueTrend(dateRange, 'day');
  } catch (error) {
    logger.error('[Sales] Error fetching revenue data:', error);
    return [];
  }
};

/**
 * Get sales funnel data
 */
export const getSalesFunnelData = async (): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange('30d');

    // Get conversion metrics
    const orders = await analyticsService.getOrderCount(dateRange);
    
    // Simplified funnel - in production, calculate from actual analytics
    const visits = orders * 50; // Assuming 2% conversion
    const productViews = orders * 10;
    const addToCart = orders * 5;
    const checkout = orders * 2;

    return [
      {
        stage: 'بازدید سایت',
        value: visits,
        previousValue: null,
        conversionRate: null,
        color: '#3b82f6',
      },
      {
        stage: 'مشاهده محصول',
        value: productViews,
        previousValue: visits,
        conversionRate: (productViews / visits) * 100,
        color: '#8b5cf6',
      },
      {
        stage: 'افزودن به سبد',
        value: addToCart,
        previousValue: productViews,
        conversionRate: (addToCart / productViews) * 100,
        color: '#ec4899',
      },
      {
        stage: 'شروع پرداخت',
        value: checkout,
        previousValue: addToCart,
        conversionRate: (checkout / addToCart) * 100,
        color: '#f59e0b',
      },
      {
        stage: 'خرید موفق',
        value: orders,
        previousValue: checkout,
        conversionRate: (orders / checkout) * 100,
        color: '#10b981',
      },
    ];
  } catch (error) {
    logger.error('[Sales] Error fetching funnel data:', error);
    return [];
  }
};

/**
 * Get top products
 */
export const getTopProducts = async (limit: number = 5): Promise<any[]> => {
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
                    thumbnail {
                      url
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

    const response = await executeGraphQL(query, {
      filter: {
        created: {
          gte: dateRange.start.toISOString(),
          lte: dateRange.end.toISOString()
        }
      }
    });

    if (response.errors) {
      logger.error('[Sales] Saleor GraphQL errors:', response.errors);
      return [];
    }

    // Aggregate product sales
    const productSales: { [key: string]: any } = {};
    const orders = response.data?.orders?.edges || [];

    orders.forEach((edge: any) => {
      edge.node.lines?.forEach((line: any) => {
        const productId = line.variant?.product?.id || line.productName;
        const productName = line.variant?.product?.name || line.productName;
        const revenue = line.totalPrice?.gross?.amount || 0;
        const quantity = line.quantity || 0;

        if (!productSales[productId]) {
          productSales[productId] = {
            id: productId,
            name: productName,
            image: line.variant?.product?.thumbnail?.url,
            revenue: 0,
            units: 0,
            avgPrice: 0,
          };
        }

        productSales[productId].revenue += revenue;
        productSales[productId].units += quantity;
      });
    });

    // Calculate average price and sort
    return Object.values(productSales)
      .map((product: any) => ({
        ...product,
        avgPrice: product.units > 0 ? product.revenue / product.units : 0,
      }))
      .sort((a: any, b: any) => b.revenue - a.revenue)
      .slice(0, limit);
  } catch (error) {
    logger.error('[Sales] Error fetching top products:', error);
    return [];
  }
};

/**
 * Get regional performance (placeholder - requires geo data)
 */
export const getRegionalPerformance = async (): Promise<any[]> => {
  try {
    // TODO: Implement regional breakdown when shipping addresses are available
    return [
      { region: 'تهران', sales: 45000000, orders: 234, growth: 12.5 },
      { region: 'اصفهان', sales: 28000000, orders: 156, growth: 8.3 },
      { region: 'شیراز', sales: 22000000, orders: 128, growth: 15.2 },
      { region: 'مشهد', sales: 18000000, orders: 98, growth: 6.7 },
    ];
  } catch (error) {
    logger.error('[Sales] Error fetching regional performance:', error);
    return [];
  }
};

export default {
  getSalesKPIs,
  getRevenueData,
  getSalesFunnelData,
  getTopProducts,
  getRegionalPerformance,
};
