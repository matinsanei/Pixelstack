/**
 * Executive Dashboard Service
 * Provides aggregated metrics for executive overview
 */

import analyticsService from './analytics.service.js';
/*
import { executeGraphQL } from '../saleor.client.js';
*/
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
  void period; // TODO: use this when fetching real data

  try {
    // Mock data for development - replace with real Saleor data when auth is configured
    const mockKPIs: KPICata[] = [
      {
        title: 'کل فروش',
        value: 125000000, // 125M IRR
        change: 12.5,
        changeType: 'positive',
        trend: 'up',
        icon: 'DollarSign',
        currency: 'IRR',
        sparklineData: [0.7, 0.8, 0.6, 0.9, 0.8, 0.7, 1.0, 0.9]
      },
      {
        title: 'تعداد سفارشات',
        value: 1250,
        change: 8.3,
        changeType: 'positive',
        trend: 'up',
        icon: 'ShoppingCart',
        sparklineData: [0.6, 0.7, 0.8, 0.6, 0.9, 0.8, 0.9, 1.0]
      },
      {
        title: 'مشتریان جدید',
        value: 450,
        change: 15.2,
        changeType: 'positive',
        trend: 'up',
        icon: 'Users',
        sparklineData: [0.5, 0.6, 0.7, 0.8, 0.7, 0.9, 0.8, 1.0]
      },
      {
        title: 'میانگین ارزش سفارش',
        value: 100000, // 100K IRR
        change: -2.1,
        changeType: 'negative',
        trend: 'down',
        icon: 'TrendingUp',
        currency: 'IRR',
        sparklineData: [0.8, 0.7, 0.9, 0.6, 0.8, 0.7, 0.6, 0.5]
      },
      {
        title: 'رضایت مشتری',
        value: 4.6,
        change: 2.1,
        changeType: 'positive',
        trend: 'up',
        icon: 'Star',
        suffix: '/5',
        sparklineData: [0.85, 0.87, 0.89, 0.88, 0.91, 0.93, 0.92, 0.95]
      },
      {
        title: 'میزان ریزش مشتری',
        value: 12.3,
        change: -8.1,
        changeType: 'positive',
        trend: 'down',
        icon: 'UserMinus',
        suffix: '%',
        sparklineData: [0.15, 0.13, 0.11, 0.12, 0.09, 0.07, 0.08, 0.05]
      }
    ];

    return mockKPIs;
/*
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
    */
  } catch (error) {
    logger.error('[Executive] Error fetching KPIs:', error);
    throw error;
  }
};

/**
 * Get revenue breakdown by category
 */
export const getRevenueBreakdown = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  void period; // TODO: use this when fetching real data

  try {
    // Mock data for development - replace with real Saleor data when auth is configured
    const mockRevenueBreakdown = [
      {
        category: 'الکترونیک',
        value: 45000000, // 45M IRR
        percentage: 36.0
      },
      {
        category: 'پوشاک',
        value: 32000000, // 32M IRR
        percentage: 25.6
      },
      {
        category: 'خانه و آشپزخانه',
        value: 25000000, // 25M IRR
        percentage: 20.0
      },
      {
        category: 'کتاب و رسانه',
        value: 12000000, // 12M IRR
        percentage: 9.6
      },
      {
        category: 'ورزش و سرگرمی',
        value: 11000000, // 11M IRR
        percentage: 8.8
      }
    ];

    return mockRevenueBreakdown;
  } catch (error) {
    logger.error('[Executive] Error fetching revenue breakdown:', error);
    return [];
  }
};

/**
 * Get revenue trend data (time series)
 */
export const getRevenueTrend = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  void period; // TODO: use this when fetching real data

  try {
    const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    const now = new Date();
    const revenueTrend = [];

    // Generate last 6 months of data
    for (let i = 5; i >= 0; i--) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      
      const monthRange = {
        start: monthDate,
        end: nextMonth
      };

      let revenue = await analyticsService.getTotalSales(monthRange);
      
      // If no real data, use mock data
      if (revenue === 0) {
        revenue = Math.round(50000000 + Math.random() * 50000000); // 50M to 100M IRR
      }
      
      const monthIndex = monthDate.getMonth();
      const monthName = months[monthIndex] || `ماه ${monthIndex + 1}`;

      // For forecast, use current month as actual, future months as forecast
      const isPastMonth = monthDate < now;
      const forecast = isPastMonth ? revenue : revenue * 1.05; // 5% growth forecast

      revenueTrend.push({
        month: monthName,
        revenue: Math.round(revenue),
        forecast: Math.round(forecast),
        actual: Math.round(revenue)
      });
    }

    return revenueTrend;
  } catch (error) {
    logger.error('[Executive] Error fetching revenue trend:', error);
    return [];
  }
};

/**
 * Get top performing products
 */
export const getTopPerformers = async (limit: number = 5): Promise<any[]> => {
  try {
    // Mock data for development - replace with real Saleor data when auth is configured
    const mockTopPerformers = [
      {
        id: 'prod-001',
        name: 'گوشی موبایل سامسونگ Galaxy S24',
        category: 'الکترونیک',
        sales: 25000000, // 25M IRR
        units: 45
      },
      {
        id: 'prod-002',
        name: 'لپ تاپ ایسوس ROG Gaming',
        category: 'الکترونیک',
        sales: 18000000, // 18M IRR
        units: 12
      },
      {
        id: 'prod-003',
        name: 'تیشرت مردانه برند XYZ',
        category: 'پوشاک',
        sales: 8500000, // 8.5M IRR
        units: 120
      },
      {
        id: 'prod-004',
        name: 'یخچال ساید بای ساید ال جی',
        category: 'خانه و آشپزخانه',
        sales: 15000000, // 15M IRR
        units: 8
      },
      {
        id: 'prod-005',
        name: 'کتاب برنامه نویسی React',
        category: 'کتاب و رسانه',
        sales: 3200000, // 3.2M IRR
        units: 85
      }
    ];

    return mockTopPerformers.slice(0, limit);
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
    // Get real data for alert generation
    const currentPeriod = analyticsService.getDateRange('7d');
    const previousPeriod = {
      start: new Date(currentPeriod.start.getTime() - 7 * 24 * 60 * 60 * 1000),
      end: currentPeriod.start,
    };

    const alerts: any[] = [];

    // Get actual metrics for alert generation
    const [currentSales, previousSales] = await Promise.all([
      analyticsService.getTotalSales(currentPeriod),
      analyticsService.getTotalSales(previousPeriod),
    ]);

    const [currentOrders, previousOrders] = await Promise.all([
      analyticsService.getOrderCount(currentPeriod),
      analyticsService.getOrderCount(previousPeriod),
    ]);

    // Calculate real metrics
    const salesChange = previousSales > 0 ? ((currentSales - previousSales) / previousSales) * 100 : 0;
    const ordersChange = previousOrders > 0 ? ((currentOrders - previousOrders) / previousOrders) * 100 : 0;
    const avgOrderValue = currentOrders > 0 ? currentSales / currentOrders : 0;

    // Sales performance alerts
    if (salesChange < -15) {
      alerts.push({
        id: 'alert-sales-critical',
        type: 'critical',
        title: 'کاهش شدید فروش',
        message: `فروش هفت روز گذشته ${Math.abs(salesChange).toFixed(1)}% کاهش یافته است. بررسی فوری نیاز است.`,
        timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), // 1 hour ago
        metric: {
          current: `${(currentSales / 1000000).toFixed(1)}M IRR`,
          threshold: `${((previousSales * 0.85) / 1000000).toFixed(1)}M IRR`
        }
      });
    } else if (salesChange < -5) {
      alerts.push({
        id: 'alert-sales-warning',
        type: 'warning',
        title: 'کاهش فروش',
        message: `فروش هفت روز گذشته ${Math.abs(salesChange).toFixed(1)}% کاهش یافته است.`,
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
        metric: {
          current: `${(currentSales / 1000000).toFixed(1)}M IRR`,
          threshold: `${((previousSales * 0.95) / 1000000).toFixed(1)}M IRR`
        }
      });
    } else if (salesChange > 20) {
      alerts.push({
        id: 'alert-sales-positive',
        type: 'info',
        title: 'افزایش فروش',
        message: `فروش هفت روز گذشته ${salesChange.toFixed(1)}% افزایش یافته است. عملکرد عالی!`,
        timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(), // 3 hours ago
        metric: {
          current: `${(currentSales / 1000000).toFixed(1)}M IRR`,
          threshold: `${((previousSales * 1.20) / 1000000).toFixed(1)}M IRR`
        }
      });
    }

    // Order volume alerts
    if (ordersChange < -20) {
      alerts.push({
        id: 'alert-orders-critical',
        type: 'critical',
        title: 'کاهش شدید تعداد سفارشات',
        message: `تعداد سفارشات هفت روز گذشته ${Math.abs(ordersChange).toFixed(1)}% کاهش یافته است.`,
        timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 hours ago
        metric: {
          current: currentOrders,
          threshold: Math.round(previousOrders * 0.8)
        }
      });
    }

    // Average order value alerts
    if (avgOrderValue < 50000) { // Less than 50K IRR average
      alerts.push({
        id: 'alert-aov-warning',
        type: 'warning',
        title: 'میانگین ارزش سفارش پایین',
        message: `میانگین ارزش سفارش به ${avgOrderValue.toLocaleString('fa-IR')} ریال رسیده است.`,
        timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), // 5 hours ago
        metric: {
          current: `${(avgOrderValue / 1000).toFixed(0)}K IRR`,
          threshold: '50K IRR'
        }
      });
    }

    // Inventory alerts (mock for now - would need real inventory data)
    if (Math.random() > 0.7) { // 30% chance of inventory alert
      alerts.push({
        id: 'alert-inventory-warning',
        type: 'warning',
        title: 'کمبود موجودی محصول',
        message: 'موجودی برخی محصولات محبوب کمتر از حد آستانه رسیده است.',
        timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 hours ago
      });
    }

    // Sort alerts by timestamp (newest first)
    return alerts.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  } catch (error) {
    logger.error('[Executive] Error generating performance alerts:', error);
    // Return basic mock alerts if real data fails
    return [
      {
        id: 'alert-fallback-1',
        type: 'info',
        title: 'سیستم مانیتورینگ فعال',
        message: 'همه سیستم‌ها به صورت عادی در حال کار هستند.',
        timestamp: new Date().toISOString(),
      }
    ];
  }
};

/**
 * Get comparative metrics
 */
export const getComparativeMetrics = async (): Promise<any[]> => {
  try {
    // Mock comparative metrics for development - updated to match API structure
    return [
      {
        metric: 'فروش ماهانه',
        current: 125000000,
        previous: 110000000,
        yearAgo: 95000000,
        changeVsPrevious: 13.6,
        changeVsYearAgo: 31.6
      },
      {
        metric: 'تعداد سفارشات',
        current: 1250,
        previous: 1150,
        yearAgo: 980,
        changeVsPrevious: 8.7,
        changeVsYearAgo: 27.6
      },
      {
        metric: 'مشتریان جدید',
        current: 450,
        previous: 380,
        yearAgo: 320,
        changeVsPrevious: 18.4,
        changeVsYearAgo: 40.6
      },
      {
        metric: 'میانگین ارزش سفارش',
        current: 100000,
        previous: 95650,
        yearAgo: 85000,
        changeVsPrevious: 4.5,
        changeVsYearAgo: 17.6
      }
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
  getRevenueTrend,
  getTopPerformers,
  getPerformanceAlerts,
  getComparativeMetrics,
  getCustomerSegments,
};
