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
    console.log('🚀 [HOT RELOAD WORKING] getOperationsKPIs called at', new Date().toISOString(), '- Changes are being applied automatically!');
    const dateRange = analyticsService.getDateRange('7d');

    // Get order processing metrics from Saleor
    const ordersQuery = `
      query GetRecentOrders($filter: OrderFilterInput) {
        orders(first: 100, filter: $filter, channel: "default-channel") {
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
    // Always return mock data for development
    console.log('Returning mock pipeline data');
    return [
      { id: 'placed', count: 25, avgTime: 30, issues: 2, isBottleneck: false },
      { id: 'confirmed', count: 20, avgTime: 45, issues: 1, isBottleneck: false },
      { id: 'processing', count: 15, avgTime: 120, issues: 5, isBottleneck: true },
      { id: 'shipped', count: 12, avgTime: 180, issues: 0, isBottleneck: false },
      { id: 'delivered', count: 10, avgTime: 240, issues: 0, isBottleneck: false },
    ];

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
    // Always return mock data for development
    console.log('Returning mock team activity data');
    return [
      {
        id: 'alert-1',
        severity: 'critical',
        title: 'سفارش جدید #1001',
        message: 'سفارش جدید از علی محمدی دریافت شد',
        timestamp: new Date().toISOString(),
        category: 'orders',
        source: 'e-commerce',
        priority: 'high',
        details: {
          affectedItems: 'گوشی موبایل سامسونگ',
          recommendedAction: 'تایید و پردازش سفارش',
          impact: 'افزایش فروش روزانه'
        }
      },
      {
        id: 'alert-2',
        severity: 'warning',
        title: 'موجودی کم لپ تاپ ایسوس',
        message: 'موجودی لپ تاپ ایسوس به کمتر از 10 رسیده',
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        category: 'inventory',
        source: 'warehouse',
        priority: 'medium',
        details: {
          affectedItems: 'لپ تاپ ایسوس مدل XYZ',
          recommendedAction: 'سفارش مجدد کالا',
          impact: 'خطر اتمام موجودی'
        }
      },
      {
        id: 'alert-3',
        severity: 'info',
        title: 'پردازش سفارش تکمیل شد',
        message: 'سفارش #999 توسط تیم لجستیک پردازش شد',
        timestamp: new Date(Date.now() - 7200000).toISOString(),
        category: 'fulfillment',
        source: 'logistics',
        priority: 'low',
        details: {
          affectedItems: 'کیبورد مکانیکی',
          recommendedAction: 'پیگیری ارسال',
          impact: 'رضایت مشتری بهبود یافت'
        }
      },
    ];
    if (orders.length === 0) {
      return [
        {
          id: 'mock-1',
          type: 'order',
          orderId: '#1001',
          customer: 'علی محمدی',
          status: 'جدید',
          amount: 150000,
          timestamp: new Date().toISOString(),
          priority: 'high',
        },
        {
          id: 'mock-2',
          type: 'order',
          orderId: '#1002',
          customer: 'مریم احمدی',
          status: 'در حال پردازش',
          amount: 250000,
          timestamp: new Date(Date.now() - 3600000).toISOString(),
          priority: 'normal',
        },
        {
          id: 'mock-3',
          type: 'order',
          orderId: '#1003',
          customer: 'حسن رضایی',
          status: 'تکمیل شده',
          amount: 75000,
          timestamp: new Date(Date.now() - 7200000).toISOString(),
          priority: 'normal',
        },
      ];
    }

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
    // Always return mock data for development
    console.log('Returning mock inventory alerts data');
    return [
      {
        id: 'mock-prod-1',
        productName: 'گوشی موبایل سامسونگ',
        currentStock: 5,
        threshold: 10,
        status: 'low',
        warehouse: 'انبار مرکزی',
      },
      {
        id: 'mock-prod-2',
        productName: 'لپ تاپ ایسوس',
        currentStock: 0,
        threshold: 10,
        status: 'out',
        warehouse: 'انبار مرکزی',
      },
      {
        id: 'mock-prod-3',
        productName: 'کیبورد مکانیکی',
        currentStock: 3,
        threshold: 10,
        status: 'low',
        warehouse: 'انبار جانبی',
      },
    ];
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
