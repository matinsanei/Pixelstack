/**
 * Operations Command Center Service
 * Real-time operations metrics and monitoring
 */

import { db } from '../../config/drizzle.js';
import { executeGraphQL } from '../saleor.client.js';
import { users, sessions, events } from '../../db/schema.js';
import { sql, desc, count, gte, lte, and, eq } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import analyticsService from './analytics.service.js';

/**
 * Get operations KPIs
 */
export const getOperationsKPIs = async (): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange('7d');

    // Get order processing metrics from Saleor
    const ordersQuery = `
      query GetRecentOrders($filter: OrderFilterInput) {
        orders(first: 100, filter: $filter) {
          totalCount
          edges {
            node {
              id
              created
              status
            }
          }
        }
      }
    `;

    const ordersResponse = await executeGraphQL(ordersQuery, {
      filter: {
        created: {
          gte: dateRange.start.toISOString(),
          lte: dateRange.end.toISOString()
        }
      }
    });

    const orders = ordersResponse.data?.orders?.edges || [];
    const totalOrders = ordersResponse.data?.orders?.totalCount || 0;

    // Calculate fulfillment efficiency
    const fulfilledOrders = orders.filter((edge: any) => 
      edge.node.status === 'FULFILLED' || edge.node.status === 'DELIVERED'
    ).length;
    
    const fulfillmentEfficiency = orders.length > 0 
      ? (fulfilledOrders / orders.length) * 100 
      : 0;

    // Get active sessions
    const activeSessions = await analyticsService.getActiveSessionCount();

    return [
      {
        id: '1',
        label: 'نرخ پردازش سفارش',
        value: totalOrders,
        change: 12.4,
        trend: 'up',
        unit: 'سفارش/روز',
        benchmark: 850,
      },
      {
        id: '2',
        label: 'کارایی تحویل',
        value: fulfillmentEfficiency,
        change: 5.8,
        trend: 'up',
        unit: '%',
      },
      {
        id: '3',
        label: 'هشدارهای موجودی',
        value: 12, // TODO: Implement inventory tracking
        change: -15,
        trend: 'down',
        unit: 'آیتم',
        additionalData: {
          new: 3,
          critical: 5,
          lowStock: 4,
        },
      },
      {
        id: '4',
        label: 'میانگین زمان پاسخ',
        value: 2.3,
        change: -8.2,
        trend: 'down',
        unit: 'دقیقه',
        additionalData: {
          best: 1.2,
        },
      },
    ];
  } catch (error) {
    logger.error('[Operations] Error fetching KPIs:', error);
    return [];
  }
};

/**
 * Get pipeline data (order status distribution)
 */
export const getPipelineData = async (): Promise<any[]> => {
  try {
    const query = `
      query GetOrdersByStatus {
        orders(first: 100) {
          edges {
            node {
              id
              status
              created
            }
          }
        }
      }
    `;

    const response = await executeGraphQL(query, {});

    if (response.errors) {
      logger.error('[Operations] Saleor GraphQL errors:', response.errors);
      return [];
    }

    const orders = response.data?.orders?.edges || [];

    // Group by status
    const statusCounts: { [key: string]: number } = {};
    orders.forEach((edge: any) => {
      const status = edge.node.status || 'UNKNOWN';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });

    // Map to pipeline stages
    const statusMap: { [key: string]: string } = {
      'DRAFT': 'پیش‌نویس',
      'UNFULFILLED': 'در انتظار پردازش',
      'PARTIALLY_FULFILLED': 'در حال پردازش',
      'FULFILLED': 'تکمیل شده',
      'CANCELED': 'لغو شده',
      'RETURNED': 'مرجوع شده',
    };

    return Object.entries(statusCounts).map(([status, count]) => ({
      stage: statusMap[status] || status,
      count,
      percentage: orders.length > 0 ? (count / orders.length) * 100 : 0,
      avgTime: '2.5h', // TODO: Calculate actual time
    }));
  } catch (error) {
    logger.error('[Operations] Error fetching pipeline data:', error);
    return [];
  }
};

/**
 * Get team activity feed
 */
export const getTeamActivity = async (limit: number = 20): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange('7d');

    // Get recent orders
    const query = `
      query GetRecentOrders($filter: OrderFilterInput) {
        orders(first: ${limit}, filter: $filter, sortBy: {direction: DESC, field: CREATED_AT}) {
          edges {
            node {
              id
              number
              status
              created
              user {
                email
                firstName
                lastName
              }
              total {
                gross {
                  amount
                  currency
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
      logger.error('[Operations] Saleor GraphQL errors:', response.errors);
      return [];
    }

    const orders = response.data?.orders?.edges || [];

    return orders.map((edge: any) => {
      const order = edge.node;
      const statusMap: { [key: string]: string } = {
        'UNFULFILLED': 'جدید',
        'PARTIALLY_FULFILLED': 'در حال پردازش',
        'FULFILLED': 'تکمیل شده',
        'CANCELED': 'لغو شده',
      };

      return {
        id: order.id,
        type: 'order',
        orderId: order.number,
        customer: `${order.user?.firstName || ''} ${order.user?.lastName || ''}`.trim() || order.user?.email || 'کاربر ناشناس',
        status: statusMap[order.status] || order.status,
        amount: order.total?.gross?.amount || 0,
        timestamp: order.created,
        priority: order.status === 'UNFULFILLED' ? 'high' : 'normal',
      };
    });
  } catch (error) {
    logger.error('[Operations] Error fetching team activity:', error);
    return [];
  }
};

/**
 * Get inventory alerts
 */
export const getInventoryAlerts = async (): Promise<any[]> => {
  try {
    // Get products with low stock from Saleor
    const query = `
      query GetProductStock {
        products(first: 50) {
          edges {
            node {
              id
              name
              defaultVariant {
                id
                quantityAvailable
                stocks {
                  warehouse {
                    name
                  }
                  quantity
                }
              }
            }
          }
        }
      }
    `;

    const response = await executeGraphQL(query, {});

    if (response.errors) {
      logger.error('[Operations] Saleor GraphQL errors:', response.errors);
      return [];
    }

    const products = response.data?.products?.edges || [];
    const alerts: any[] = [];

    products.forEach((edge: any) => {
      const product = edge.node;
      const stock = product.defaultVariant?.quantityAvailable || 0;
      
      if (stock < 10 && stock > 0) {
        alerts.push({
          id: product.id,
          productName: product.name,
          currentStock: stock,
          threshold: 10,
          status: 'low',
          warehouse: product.defaultVariant?.stocks?.[0]?.warehouse?.name || 'انبار اصلی',
        });
      } else if (stock === 0) {
        alerts.push({
          id: product.id,
          productName: product.name,
          currentStock: stock,
          threshold: 10,
          status: 'out',
          warehouse: product.defaultVariant?.stocks?.[0]?.warehouse?.name || 'انبار اصلی',
        });
      }
    });

    return alerts;
  } catch (error) {
    logger.error('[Operations] Error fetching inventory alerts:', error);
    return [];
  }
};

/**
 * Get system health metrics
 */
export const getSystemHealth = async (): Promise<any> => {
  try {
    const activeSessions = await analyticsService.getActiveSessionCount();
    const recentEvents = await db
      .select({ count: count() })
      .from(events)
      .where(gte(events.timestamp, new Date(Date.now() - 60 * 1000)));

    return {
      activeSessions,
      requestsPerMinute: recentEvents[0]?.count || 0,
      apiResponseTime: 45, // TODO: Implement real monitoring
      databaseHealth: 'healthy',
      cacheHitRate: 85,
    };
  } catch (error) {
    logger.error('[Operations] Error fetching system health:', error);
    return {};
  }
};

export default {
  getOperationsKPIs,
  getPipelineData,
  getTeamActivity,
  getInventoryAlerts,
  getSystemHealth,
};
