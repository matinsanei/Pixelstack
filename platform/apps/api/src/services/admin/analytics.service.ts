/**
 * Admin Analytics Service
 * Aggregates data from Saleor GraphQL API and PostgreSQL
 */

import { db } from '../../config/drizzle.js';
import { executeGraphQL } from '../saleor.client.js';
import { users, sessions, events } from '../../db/schema.js';
import { sql, desc, count, gte, lte, and } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';

// Define a general type for GraphQL responses
interface GraphQLResponse<T = any> {
  errors?: Array<{ message: string; locations?: any[]; path?: any[] }>;
  data?: T;
}

// Define specific types for Saleor responses
interface SaleorOrder {
  id: string;
  created: string;
  total: {
    gross: {
      amount: number;
      currency: string;
    };
  };
}

interface SaleorOrderEdge {
  node: SaleorOrder;
}

interface SaleorOrdersData {
  orders: {
    edges: SaleorOrderEdge[];
    totalCount?: number;
  };
}

interface SaleorProduct {
  id: string;
  name: string;
  slug: string;
  thumbnail?: { url: string };
  defaultVariant?: {
    pricing?: {
      price?: {
        gross?: {
          amount: number;
          currency: string;
        };
      };
    };
  };
}

interface SaleorProductEdge {
  node: SaleorProduct;
}

interface SaleorProductsData {
  products: {
    edges: SaleorProductEdge[];
  };
}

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

  // Ensure start date is not after end date
  if (start > end) {
    logger.warn('[Analytics] Calculated start date is after end date, adjusting...');
    start.setTime(end.getTime()); // Set start to end if calculation is wrong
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

    const response: GraphQLResponse<SaleorOrdersData> = await executeGraphQL(query, variables);

    if (response.errors && response.errors.length > 0) {
      logger.error('[Analytics] Saleor GraphQL errors fetching total sales:', response.errors);
      return 0;
    }

    const orders = response.data?.orders?.edges || [];
    const totalSales = orders.reduce((sum: number, edge: SaleorOrderEdge) => {
      return sum + (edge.node.total?.gross?.amount || 0);
    }, 0);

    return totalSales;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error fetching total sales:', message);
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

    const response: GraphQLResponse<SaleorOrdersData> = await executeGraphQL(query, variables);

    if (response.errors && response.errors.length > 0) {
      logger.error('[Analytics] Saleor GraphQL errors fetching order count:', response.errors);
      return 0;
    }

    return response.data?.orders?.totalCount || 0;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error fetching order count:', message);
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

    // Use floating point division
    return totalSales / orderCount;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error calculating average order value:', message);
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
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error fetching new customer count:', message);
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
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error fetching active sessions:', message);
    return 0;
  }
};

/**
 * Get top products from Saleor
 */
export const getTopProducts = async (limit: number = 5): Promise<any[]> => {
  try {
    // Ensure limit is a positive integer
    const effectiveLimit = Math.max(1, Math.min(limit, 100)); // Cap limit between 1 and 100

    const query = `
      query GetTopProducts($limit: Int) {
        products(first: $limit, sortBy: { direction: DESC, field: RATING }) {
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

    const variables = { limit: effectiveLimit };
    const response: GraphQLResponse<SaleorProductsData> = await executeGraphQL(query, variables);

    if (response.errors && response.errors.length > 0) {
      logger.error('[Analytics] Saleor GraphQL errors fetching top products:', response.errors);
      return [];
    }

    const products = response.data?.products?.edges || [];
    return products.map((edge: SaleorProductEdge) => ({
      id: edge.node.id,
      name: edge.node.name,
      slug: edge.node.slug,
      image: edge.node.thumbnail?.url,
      price: edge.node.defaultVariant?.pricing?.price?.gross?.amount || 0,
      currency: edge.node.defaultVariant?.pricing?.price?.gross?.currency || 'USD',
      // TODO: Calculate actual sales and revenue from orders data
      sales: 0,
      revenue: 0,
    }));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error fetching top products:', message);
    return [];
  }
};

/**
 * Get revenue trend data from Saleor
 */
export const getRevenueTrend = async (dateRange: DateRange): Promise<any[]> => {
  try {
    // NOTE: Saleor GraphQL API currently supports filtering by date, but not grouping by week/month directly.
    // We fetch daily data and group it here if needed.
    const query = `
      query GetOrders($filter: OrderFilterInput) {
        orders(first: 1000, filter: $filter) { # Increased limit for better data aggregation
          edges {
            node {
              id
              created # Use 'created' field for filtering and grouping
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

    const response: GraphQLResponse<SaleorOrdersData> = await executeGraphQL(query, variables);

    if (response.errors && response.errors.length > 0) {
      logger.error('[Analytics] Saleor GraphQL errors fetching revenue trend:', response.errors);
      return [];
    }

    const orders = response.data?.orders?.edges || [];

    // Group by date (daily aggregation)
    const revenueByDate: { [key: string]: number } = {};

    orders.forEach((edge: SaleorOrderEdge) => {
      // Ensure edge.node and edge.node.created exist and are valid
      if (!edge.node || !edge.node.created) {
        logger.warn('[Analytics] Skipping order with missing data in revenue trend.');
        return;
      }

      try {
        const orderDate = new Date(edge.node.created);
        // Validate date object
        if (isNaN(orderDate.getTime())) {
           logger.warn(`[Analytics] Invalid date format for order: ${edge.node.created}`);
           return;
        }

        // Format date to YYYY-MM-DD for consistent grouping
        const dateKey = orderDate.toISOString().split('T')[0];

        // Ensure dateKey is a valid string before using it as an index
        if (!dateKey) {
            logger.warn(`[Analytics] Could not generate valid date key for order created at: ${edge.node.created}`);
            return;
        }

        const amount = edge.node.total?.gross?.amount || 0;

        if (!revenueByDate[dateKey]) {
          revenueByDate[dateKey] = 0;
        }
        revenueByDate[dateKey] += amount;

      } catch (parseError: unknown) {
        const message = parseError instanceof Error ? parseError.message : String(parseError);
        logger.error(`[Analytics] Error processing order date ${edge.node.created}: ${message}`);
      }
    });

    // Convert to array and sort by date
    const sortedRevenue = Object.entries(revenueByDate)
      .map(([date, revenue]) => ({
        date,
        revenue,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // TODO: Implement grouping by week/month if Saleor API doesn't support it directly
    // For now, we return daily data.

    return sortedRevenue;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error fetching revenue trend:', message);
    return [];
  }
};

/**
 * Get customer activity from local DB
 */
export const getCustomerActivity = async (dateRange: DateRange, limit: number = 10): Promise<any[]> => {
  try {
    // Ensure limit is a positive integer
    const effectiveLimit = Math.max(1, Math.min(limit, 100));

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
      .limit(effectiveLimit);

    // Map result to a more user-friendly format if needed
    return result.map(row => ({
        userId: row.userId,
        eventCount: Number(row.eventCount), // Ensure count is a number
        lastActivity: row.lastActivity
    }));
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[Analytics] Error fetching customer activity:', message);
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
