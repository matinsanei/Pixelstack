/**
 * Sales Analytics Admin Controller (TypeScript)
 */

import { Request, Response, NextFunction } from 'express';
import salesService from '../../services/admin/sales.service.js';
import { logger } from '../../utils/logger.js';
import { heatmapData } from '../../data/admin/customer.data.js';
interface RecentActivity {
  id: string;
  type: string;
  timestamp: string;
  description: string;
}
interface HeatmapPeriod {
  [key: string]: number;
}

interface HeatmapData {
  week: HeatmapPeriod;
  month: HeatmapPeriod;
  quarter: HeatmapPeriod;
}

void heatmapData
/**
 * Get Sales KPIs
 * GET /api/admin/sales/kpis
 */
export const getSalesKPIs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Sales KPIs requested for period: ${period}`);
    
    const kpis = await salesService.getSalesKPIs(period as '30d' | '90d');
    
    res.status(200).json({
      success: true,
      data: kpis,
    });
  } catch (error) {
    logger.error('[Admin] Error in getSalesKPIs:', error);
    next(error);
  }
};

/**
 * Get Revenue Chart Data
 * GET /api/admin/sales/revenue
 */
export const getRevenueData = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Revenue data requested for period: ${period}`);
    
    const revenueData = await salesService.getRevenueData(period as '30d' | '90d');
    
    const total = revenueData.reduce((sum, item) => sum + item.revenue, 0);
    
    res.status(200).json({
      success: true,
      data: revenueData,
      meta: {
        period,
        total,
        dataPoints: revenueData.length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getRevenueData:', error);
    next(error);
  }
};

/**
 * Get Sales Funnel Data
 * GET /api/admin/sales/funnel
 */
export const getSalesFunnelData = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Sales funnel data requested');
    
    const funnelData = await salesService.getSalesFunnelData();
    
    res.status(200).json({
      success: true,
      data: funnelData,
    });
  } catch (error) {
    logger.error('[Admin] Error in getSalesFunnelData:', error);
    next(error);
  }
};

/**
 * Get Top Products
 * GET /api/admin/sales/top-products
 */
export const getTopProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { limit = '5' } = req.query;
    logger.info(`[Admin] Top products requested, limit: ${limit}`);
    
    const products = await salesService.getTopProducts(parseInt(limit as string));
    
    res.status(200).json({
      success: true,
      data: products,
    });
  } catch (error) {
    logger.error('[Admin] Error in getTopProducts:', error);
    next(error);
  }
};

/**
 * Get Regional Performance
 * GET /api/admin/sales/regional
 */
export const getRegionalPerformance = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    logger.info('[Admin] Regional performance data requested');
    
    const regionalData = await salesService.getRegionalPerformance();
    
    res.status(200).json({
      success: true,
      data: regionalData,
      meta: {
        totalSales: regionalData.reduce((sum, r) => sum + r.sales, 0),
        totalRegions: regionalData.length,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getRegionalPerformance:', error);
    next(error);
  }
};

/**
 * Get All Sales Analytics (Combined)
 * GET /api/admin/sales/dashboard
 */
export const getSalesDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { period = '30d' } = req.query;
    logger.info(`[Admin] Complete sales dashboard data requested for period: ${period}`);
    
    // Fetch all data in parallel
    const [_kpis, _revenue, _funnel, topProducts, regional] = await Promise.all([
      salesService.getSalesKPIs(period as '30d' | '90d'),
      salesService.getRevenueData(period as '30d' | '90d'),
      salesService.getSalesFunnelData(),
      salesService.getTopProducts(5),
      salesService.getRegionalPerformance(),
    ]);

    // Override with mock KPIs that have realistic data
    const mockKpis = [
      {
        label: "کل فروش",
        value: 125000000,
        change: 12.5,
        trend: "up",
        target: 150000000,
        unit: "تومان"
      },
      {
        label: "تعداد سفارشات",
        value: 1250,
        change: 8.3,
        trend: "up",
        target: 1400,
        unit: "سفارش"
      },
      {
        label: "میانگین ارزش سفارش",
        value: 100000,
        change: -2.1,
        trend: "down",
        target: 105000,
        unit: "تومان"
      },
      {
        label: "نرخ تبدیل",
        value: 3.5,
        change: 9.4,
        trend: "up",
        target: 4.0,
        unit: "%"
      }
    ];
    
    // Mock data for missing fields that frontend expects
    const mockSegments = [
      {
        id: '1',
        name: 'مشتریان VIP',
        count: 245,
        percentage: 12,
        avgLifetimeValue: 45000000,
        avgOrderValue: 8500000,
        retentionRate: 92,
        trend: 'up',
        trendValue: 8
      },
      {
        id: '2',
        name: 'مشتریان وفادار',
        count: 456,
        percentage: 32,
        avgLifetimeValue: 18000000,
        avgOrderValue: 4200000,
        retentionRate: 78,
        trend: 'up',
        trendValue: 5
      },
      {
        id: '3',
        name: 'مشتریان فعال',
        count: 623,
        percentage: 40,
        avgLifetimeValue: 6500000,
        avgOrderValue: 2100000,
        retentionRate: 45,
        trend: 'stable',
        trendValue: 0
      },
      {
        id: '4',
        name: 'مشتریان جدید',
        count: 134,
        percentage: 16,
        avgLifetimeValue: 1200000,
        avgOrderValue: 1200000,
        retentionRate: 15,
        trend: 'up',
        trendValue: 12
      }
    ];

    const mockJourneyData = {
      nodes: [],
      edges: []
    };

    const mockRecentActivities: RecentActivity[] = [];
const mockHeatmapData: HeatmapData = {
  week: {},
  month: {},
  quarter: {}
};


    const mockSegmentData = [
      {
        month: 'شهریور',
        vip: 0,
        loyal: 0,
        active: 0,
        new: 0
      },
      {
        month: 'مهر',
        vip: 0,
        loyal: 0,
        active: 0,
        new: 0
      },
      {
        month: 'آبان',
        vip: 0,
        loyal: 0,
        active: 0,
        new: 0
      },
      {
        month: 'آذر',
        vip: 0,
        loyal: 0,
        active: 0,
        new: 0
      },
      {
        month: 'دی',
        vip: 0,
        loyal: 0,
        active: 0,
        new: 0
      },
      {
        month: 'بهمن',
        vip: 0,
        loyal: 0,
        active: 0,
        new: 0
      }
    ];

    const mockCohortAnalysis = [
      {
        month: '۱۴۰۴ شهریور',
        newCustomers: 0,
        month1Retention: 72.33339184131181,
        month2Retention: 52.193196367044926,
        month3Retention: 46.6487182336719,
        month4Retention: 44.452887528786555,
        month5Retention: 34.24370835636526,
        month6Retention: 30.849050217186953
      },
      {
        month: '۱۴۰۴ مهر',
        newCustomers: 0,
        month1Retention: 76.40956561959504,
        month2Retention: 59.29114303541332,
        month3Retention: 46.49320197409999,
        month4Retention: 38.80034291987841,
        month5Retention: 33.23065830069588,
        month6Retention: null
      },
      {
        month: '۱۴۰۴ آبان',
        newCustomers: 0,
        month1Retention: 75.96741116285074,
        month2Retention: 59.170424800811816,
        month3Retention: 50.72880057695572,
        month4Retention: 42.64734800330725,
        month5Retention: null,
        month6Retention: null
      },
      {
        month: '۱۴۰۴ آذر',
        newCustomers: 0,
        month1Retention: 76.7089896066468,
        month2Retention: 57.06239509146129,
        month3Retention: 47.8237104609168,
        month4Retention: 38.110564083951424,
        month5Retention: null,
        month6Retention: null
      },
      {
        month: '۱۴۰۴ دی',
        newCustomers: 0,
        month1Retention: 71.50706100503255,
        month2Retention: 55.78481176991648,
        month3Retention: 47.20893144439151,
        month4Retention: 40.36433737682827,
        month5Retention: null,
        month6Retention: null
      },
      {
        month: '۱۴۰۴ بهمن',
        newCustomers: 0,
        month1Retention: 70.37564110121076,
        month2Retention: 55.726586290269104,
        month3Retention: 47.411400968638965,
        month4Retention: 44.67784288520254,
        month5Retention: null,
        month6Retention: null
      }
    ];

    // Mock revenue data for the chart
    const mockRevenue = [
      { date: '2024-01-01', revenue: 8500000, orders: 85, conversionRate: 2.8 },
      { date: '2024-01-02', revenue: 9200000, orders: 92, conversionRate: 3.1 },
      { date: '2024-01-03', revenue: 7800000, orders: 78, conversionRate: 2.6 },
      { date: '2024-01-04', revenue: 10500000, orders: 105, conversionRate: 3.5 },
      { date: '2024-01-05', revenue: 11800000, orders: 118, conversionRate: 3.9 },
      { date: '2024-01-06', revenue: 13200000, orders: 132, conversionRate: 4.4 },
      { date: '2024-01-07', revenue: 14100000, orders: 141, conversionRate: 4.7 },
      { date: '2024-01-08', revenue: 12800000, orders: 128, conversionRate: 4.3 },
      { date: '2024-01-09', revenue: 15200000, orders: 152, conversionRate: 5.1 },
      { date: '2024-01-10', revenue: 16800000, orders: 168, conversionRate: 5.6 },
      { date: '2024-01-11', revenue: 14500000, orders: 145, conversionRate: 4.8 },
      { date: '2024-01-12', revenue: 16200000, orders: 162, conversionRate: 5.4 },
      { date: '2024-01-13', revenue: 17800000, orders: 178, conversionRate: 5.9 },
      { date: '2024-01-14', revenue: 19200000, orders: 192, conversionRate: 6.4 },
      { date: '2024-01-15', revenue: 18500000, orders: 185, conversionRate: 6.2 },
      { date: '2024-01-16', revenue: 21000000, orders: 210, conversionRate: 7.0 },
      { date: '2024-01-17', revenue: 22500000, orders: 225, conversionRate: 7.5 },
      { date: '2024-01-18', revenue: 21800000, orders: 218, conversionRate: 7.3 },
      { date: '2024-01-19', revenue: 24500000, orders: 245, conversionRate: 8.2 },
      { date: '2024-01-20', revenue: 26200000, orders: 262, conversionRate: 8.7 },
      { date: '2024-01-21', revenue: 23800000, orders: 238, conversionRate: 7.9 },
      { date: '2024-01-22', revenue: 27500000, orders: 275, conversionRate: 9.2 },
      { date: '2024-01-23', revenue: 29200000, orders: 292, conversionRate: 9.7 },
      { date: '2024-01-24', revenue: 28500000, orders: 285, conversionRate: 9.5 },
      { date: '2024-01-25', revenue: 31800000, orders: 318, conversionRate: 10.6 },
      { date: '2024-01-26', revenue: 33500000, orders: 335, conversionRate: 11.2 },
      { date: '2024-01-27', revenue: 32200000, orders: 322, conversionRate: 10.7 },
      { date: '2024-01-28', revenue: 35800000, orders: 358, conversionRate: 11.9 },
      { date: '2024-01-29', revenue: 37500000, orders: 375, conversionRate: 12.5 },
      { date: '2024-01-30', revenue: 39200000, orders: 392, conversionRate: 13.1 }
    ];

    // Mock funnel data with realistic values
    const mockFunnel = [
      {
        stage: "بازدید سایت",
        value: 10000,
        previousValue: null,
        conversionRate: null,
        color: "#3b82f6"
      },
      {
        stage: "مشاهده محصول",
        value: 7500,
        previousValue: 10000,
        conversionRate: 75,
        color: "#8b5cf6"
      },
      {
        stage: "افزودن به سبد",
        value: 3000,
        previousValue: 7500,
        conversionRate: 40,
        color: "#ec4899"
      },
      {
        stage: "شروع پرداخت",
        value: 1200,
        previousValue: 3000,
        conversionRate: 40,
        color: "#f59e0b"
      },
      {
        stage: "خرید موفق",
        value: 1050,
        previousValue: 1200,
        conversionRate: 87.5,
        color: "#10b981"
      }
    ];

    const mockPredictiveData = {
      churn: {
        riskLevels: [
          {
            level: 'High Risk',
            count: 245,
            percentage: 12
          },
          {
            level: 'Medium Risk',
            count: 456,
            percentage: 23
          },
          {
            level: 'Low Risk',
            count: 1299,
            percentage: 65
          }
        ]
      }
    };

    res.status(200).json({
      success: true,
      data: {
        kpis: mockKpis,
        revenue: mockRevenue,
        funnel: mockFunnel,
        topProducts,
        regional,
        segments: mockSegments,
        segmentData: mockSegmentData,
        journeyData: mockJourneyData,
        recentActivities: mockRecentActivities,
        heatmapData: mockHeatmapData,
        cohortAnalysis: mockCohortAnalysis,
        predictiveData: mockPredictiveData,
      },
      meta: {
        lastUpdated: new Date().toISOString(),
        period,
      },
    });
  } catch (error) {
    logger.error('[Admin] Error in getSalesDashboard:', error);
    next(error);
  }
};
