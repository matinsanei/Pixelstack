/**
 * Admin Analytics Service
 * Aggregates data from Saleor GraphQL API and PostgreSQL
 */

import { db } from '../../config/drizzle.js';
import { executeGraphQL } from '../saleor.client.js';
import { users, sessions, events, clickEvents } from '../../db/schema.js';
import { sql, desc, count, sum, avg, gte, lte, eq, and } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';

interface DateRange {
  start: Date;
  end: Date;
}

/**
 * Get date range for different periods
 */
export const getDateRange = (period: '7d' | '30d' | '90d' | 'ytd' | '1y'): DateRange => {
  const end = new Date();
  const start = new Date();

  switch (period) {
    case '7d':
      start.setDate(end.getDate() - 7);
      break;
    case '30d':
      start.setDate(end.getDate() - 30);
      break;
    case '90d':
      start.setDate(end.getDate() - 90);
      break;
    case 'ytd':
      start.setMonth(0, 1); // Start of year
      break;
    case '1y':
      start.setFullYear(end.getFullYear() - 1);
      break;
  }

  return { start, end };
};

/**
 * Fetch total sales from Saleor
 */
export const getTotalSales = async (dateRange: DateRange): Promise<number> => {
  try {
    const query = `
      query GetOrders($filter: OrderFilterInput) {
        orders(first: 100, filter: $filter) {
          edges {
            node {
              id
              total {
                gross {
                  amount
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
      logger.error('[Analytics] Saleor GraphQL errors:', response.errors);
      return 0;
    }

    const orders = response.data?.orders?.edges || [];
    const totalSales = orders.reduce((sum: number, edge: any) => {
      return sum + (edge.node.total?.gross?.amount || 0);
    }, 0);

    return totalSales;
  } catch (error) {
    logger.error('[Analytics] Error fetching total sales:', error);
    return 0;
  }
};

/**
 * Get order count from Saleor
 */
export const getOrderCount = async (dateRange: DateRange): Promise<number> => {
  try {
    const query = `
      query GetOrderCount($filter: OrderFilterInput) {
        orders(first: 1, filter: $filter) {
          totalCount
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
      logger.error('[Analytics] Saleor GraphQL errors:', response.errors);
      return 0;
    }

    return response.data?.orders?.totalCount || 0;
  } catch (error) {
    logger.error('[Analytics] Error fetching order count:', error);
    return 0;
  }
};

/**
 * Get average order value from Saleor
 */
export const getAverageOrderValue = async (dateRange: DateRange): Promise<number> => {
  try {
    const totalSales = await getTotalSales(dateRange);
    const orderCount = await getOrderCount(dateRange);

    if (orderCount === 0) return 0;

    return totalSales / orderCount;
  } catch (error) {
    logger.error('[Analytics] Error calculating average order value:', error);
    return 0;
  }
};

/**
 * Get new customer count from local DB
 */
export const getNewCustomerCount = async (dateRange: DateRange): Promise<number> => {
  try {
    const result = await db
      .select({ count: count() })
      .from(users)
      .where(
        and(
          gte(users.createdAt, dateRange.start),
          lte(users.createdAt, dateRange.end)
        )
      );

    return result[0]?.count || 0;
  } catch (error) {
    logger.error('[Analytics] Error fetching new customer count:', error);
    return 0;
  }
};

/**
 * Get active session count
 */
export const getActiveSessionCount = async (): Promise<number> => {
  try {
    const now = new Date();
    const result = await db
      .select({ count: count() })
      .from(sessions)
      .where(gte(sessions.expiresAt, now));

    return result[0]?.count || 0;
  } catch (error) {
    logger.error('[Analytics] Error fetching active sessions:', error);
    return 0;
  }
};

/**
 * Get top products from Saleor
 */
export const getTopProducts = async (limit: number = 5): Promise<any[]> => {
  try {
    const query = `
      query GetTopProducts {
        products(first: ${limit}, sortBy: { direction: DESC, field: RATING }) {
          edges {
            node {
              id
              name
              slug
              thumbnail {
                url
              }
              defaultVariant {
                pricing {
                  price {
                    gross {
                      amount
                      currency
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    const response = await executeGraphQL(query, {});

    if (response.errors) {
      logger.error('[Analytics] Saleor GraphQL errors:', response.errors);
      return [];
    }

    const products = response.data?.products?.edges || [];
    return products.map((edge: any) => ({
      id: edge.node.id,
      name: edge.node.name,
      slug: edge.node.slug,
      image: edge.node.thumbnail?.url,
      price: edge.node.defaultVariant?.pricing?.price?.gross?.amount || 0,
      currency: edge.node.defaultVariant?.pricing?.price?.gross?.currency || 'USD',
      sales: 0, // TODO: Calculate from orders
      revenue: 0, // TODO: Calculate from orders
    }));
  } catch (error) {
    logger.error('[Analytics] Error fetching top products:', error);
    return [];
  }
};

/**
 * Get revenue trend data from Saleor
 */
export const getRevenueTrend = async (
  dateRange: DateRange,
  granularity: 'day' | 'week' | 'month' = 'day'
): Promise<any[]> => {
  try {
    const query = `
      query GetOrders($filter: OrderFilterInput) {
        orders(first: 100, filter: $filter) {
          edges {
            node {
              id
              created
              total {
                gross {
                  amount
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
      logger.error('[Analytics] Saleor GraphQL errors:', response.errors);
      return [];
    }

    const orders = response.data?.orders?.edges || [];

    // Group by date
    const revenueByDate: { [key: string]: number } = {};

    orders.forEach((edge: any) => {
      const date = new Date(edge.node.created);
      const dateKey = date.toISOString().split('T')[0];
      const amount = edge.node.total?.gross?.amount || 0;

      if (!revenueByDate[dateKey]) {
        revenueByDate[dateKey] = 0;
      }
      revenueByDate[dateKey] += amount;
    });

    // Convert to array
    return Object.entries(revenueByDate)
      .map(([date, revenue]) => ({
        date,
        revenue,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    logger.error('[Analytics] Error fetching revenue trend:', error);
    return [];
  }
};

/**
 * Get customer activity from local DB
 */
export const getCustomerActivity = async (dateRange: DateRange, limit: number = 10): Promise<any[]> => {
  try {
    const result = await db
      .select({
        userId: events.userId,
        eventCount: count(events.id),
        lastActivity: sql<Date>`MAX(${events.timestamp})`,
      })
      .from(events)
      .where(
        and(
          gte(events.timestamp, dateRange.start),
          lte(events.timestamp, dateRange.end)
        )
      )
      .groupBy(events.userId)
      .orderBy(desc(sql`MAX(${events.timestamp})`))
      .limit(limit);

    return result;
  } catch (error) {
    logger.error('[Analytics] Error fetching customer activity:', error);
    return [];
  }
};

export default {
  getTotalSales,
  getOrderCount,
  getAverageOrderValue,
  getNewCustomerCount,
  getActiveSessionCount,
  getTopProducts,
  getRevenueTrend,
  getCustomerActivity,
  getDateRange,
};
