/**
 * Financial Performance Service
 * Financial metrics and reporting
 */

import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import analyticsService from './analytics.service.js';

// ===== Type Definitions =====
interface GraphQLResponse<T = any> {
  data?: T;
  errors?: Array<{ message: string; extensions?: any }>;
}

interface OrderLine {
  variant?: {
    product?: {
      category?: {
        name?: string;
      };
    };
  };
  totalPrice?: {
    gross?: {
      amount: number;
    };
  };
}

interface OrderEdge {
  node: {
    lines?: OrderLine[];
  };
}

interface OrdersData {
  orders: {
    edges: OrderEdge[];
  };
}

// ===== Service Functions =====

/**
 * Get financial KPIs
 */
export const getFinancialKPIs = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange(period);
    
    // Get revenue - fallback to mock data if no real data
    let totalRevenue = await analyticsService.getTotalSales(dateRange);
    if (totalRevenue === 0) {
      totalRevenue = 2850000000; // Mock revenue
    }
    
    let orderCount = await analyticsService.getOrderCount(dateRange);
    if (orderCount === 0) {
      orderCount = 150; // Mock order count
    }
    
    // Estimate costs (in production, get from actual cost data)
    const estimatedCosts = totalRevenue * 0.65; // 65% cost ratio
    const grossProfit = totalRevenue - estimatedCosts;
    const grossMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;
    
    // Operating expenses (estimate)
    const operatingExpenses = totalRevenue * 0.20; // 20% operating costs
    const netProfit = grossProfit - operatingExpenses;
    const netMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    // Calculate average order value
    const averageOrderValue = orderCount > 0 ? totalRevenue / orderCount : 0;

    return [
      {
        label: 'درآمد خالص',
        value: totalRevenue,
        change: 8.5,
        trend: 'up',
        unit: 'تومان',
        benchmark: totalRevenue * 1.15,
      },
      {
        label: 'حاشیه سود ناخالص',
        value: grossMargin,
        change: 2.3,
        trend: 'up',
        unit: '%',
        benchmark: 38,
      },
      {
        label: 'متوسط ارزش سفارش',
        value: averageOrderValue,
        change: 12.4,
        trend: 'up',
        unit: 'تومان',
        benchmark: averageOrderValue * 1.1,
      },
      {
        label: 'سود خالص',
        value: netProfit,
        change: 5.7,
        trend: 'up',
        unit: 'تومان',
      },
      {
        label: 'حاشیه سود خالص',
        value: netMargin,
        change: 1.2,
        trend: 'up',
        unit: '%',
        benchmark: 18,
      },
    ];
  } catch (error) {
    logger.error('[Financial] Error fetching KPIs:', error);
    return [];
  }
};

/**
 * Get profit margin trend
 */
export const getProfitMarginData = async (period: '30d' | '90d' = '30d'): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange(period);
    let revenueTrend = await analyticsService.getRevenueTrend(dateRange);
    
    // If no real data, create mock data
    if (!revenueTrend || revenueTrend.length === 0) {
      revenueTrend = [
        { date: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(), revenue: 450000000 },
        { date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), revenue: 520000000 },
        { date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(), revenue: 480000000 },
        { date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(), revenue: 610000000 },
        { date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), revenue: 580000000 },
        { date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), revenue: 650000000 },
        { date: new Date().toISOString(), revenue: 720000000 },
      ];
    }
    
    // Calculate profit margins for each day
    return revenueTrend.map((item: any) => ({
      date: item.date,
      revenue: item.revenue,
      cost: item.revenue * 0.65, // Estimated cost
      grossProfit: item.revenue * 0.35,
      grossMargin: 35,
      netProfit: item.revenue * 0.15,
      netMargin: 15,
    }));
  } catch (error) {
    logger.error('[Financial] Error fetching profit margin data:', error);
    return [];
  }
};

/**
 * Get cash flow projection
 */
export const getCashFlowData = async (): Promise<any> => {
  try {
    const dateRange = analyticsService.getDateRange('30d');
    let revenue = await analyticsService.getTotalSales(dateRange);
    if (revenue === 0) {
      revenue = 2850000000; // Mock revenue
    }
    
    // Simplified cash flow model
    const operatingCashFlow = revenue * 0.18; // 18% operating cash flow
    const investingCashFlow = -revenue * 0.05; // 5% investing (negative)
    const financingCashFlow = revenue * 0.02; // 2% financing
    const netCashFlow = operatingCashFlow + investingCashFlow + financingCashFlow;

    return {
      current: {
        operating: operatingCashFlow,
        investing: investingCashFlow,
        financing: financingCashFlow,
        net: netCashFlow,
      },
      projection: {
        next30Days: netCashFlow * 1.1,
        next60Days: netCashFlow * 1.18,
        next90Days: netCashFlow * 1.25,
      },
      trend: [
        { month: 'ماه 1', cashFlow: netCashFlow * 0.8 },
        { month: 'ماه 2', cashFlow: netCashFlow * 0.9 },
        { month: 'ماه 3', cashFlow: netCashFlow },
        { month: 'ماه 4 (پیش‌بینی)', cashFlow: netCashFlow * 1.1 },
        { month: 'ماه 5 (پیش‌بینی)', cashFlow: netCashFlow * 1.15 },
        { month: 'ماه 6 (پیش‌بینی)', cashFlow: netCashFlow * 1.2 },
      ],
    };
  } catch (error) {
    logger.error('[Financial] Error fetching cash flow data:', error);
    return {};
  }
};

/**
 * Get expense breakdown
 */
export const getExpenseBreakdown = async (): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange('30d');
    let revenue = await analyticsService.getTotalSales(dateRange);
    if (revenue === 0) {
      revenue = 2850000000; // Mock revenue
    }
    
    // Expense categories (simplified)
    return [
      {
        category: 'بهای تمام شده کالا',
        amount: revenue * 0.65,
        percentage: 65,
        change: -2.3,
        trend: 'down',
      },
      {
        category: 'حقوق و دستمزد',
        amount: revenue * 0.12,
        percentage: 12,
        change: 3.1,
        trend: 'up',
      },
      {
        category: 'بازاریابی و تبلیغات',
        amount: revenue * 0.08,
        percentage: 8,
        change: 15.2,
        trend: 'up',
      },
      {
        category: 'اجاره و تأسیسات',
        amount: revenue * 0.05,
        percentage: 5,
        change: 0,
        trend: 'stable',
      },
      {
        category: 'سایر هزینه‌ها',
        amount: revenue * 0.10,
        percentage: 10,
        change: -5.1,
        trend: 'down',
      },
    ];
  } catch (error) {
    logger.error('[Financial] Error fetching expense breakdown:', error);
    return [];
  }
};

/**
 * Get revenue streams
 */
export const getRevenueStreams = async (): Promise<any[]> => {
  try {
    const dateRange = analyticsService.getDateRange('30d');

    const query = `
      query GetOrdersWithProducts($filter: OrderFilterInput) {
        orders(first: 100, filter: $filter) {
          edges {
            node {
              lines {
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

    const response = await executeGraphQL(query, {
      filter: {
        created: {
          gte: dateRange.start.toISOString(),
          lte: dateRange.end.toISOString()
        }
      }
    }) as GraphQLResponse<OrdersData>;

    if (response.errors && response.errors.length > 0) {
      logger.error('[Financial] Saleor GraphQL errors:', response.errors);
      // Return mock data if GraphQL fails
      return [
        { stream: 'Electronics', amount: 950000000, percentage: 33.3, growth: 12.5 },
        { stream: 'Clothing', amount: 750000000, percentage: 26.3, growth: 8.7 },
        { stream: 'Home & Garden', amount: 600000000, percentage: 21.1, growth: 15.2 },
        { stream: 'Sports', amount: 450000000, percentage: 15.8, growth: 6.3 },
        { stream: 'Books', amount: 150000000, percentage: 5.3, growth: -2.1 },
      ];
    }

    const orders = response.data?.orders?.edges || [];
    
    // Aggregate by category
    const categoryRevenue: { [key: string]: number } = {};

    orders.forEach((edge: OrderEdge) => {
      if (edge.node && edge.node.lines) {
        edge.node.lines.forEach((line: OrderLine) => {
          const category = line.variant?.product?.category?.name || 'سایر';
          const amount = line.totalPrice?.gross?.amount || 0;

          if (!categoryRevenue[category]) {
            categoryRevenue[category] = 0;
          }
          categoryRevenue[category] += amount;
        });
      }
    });

    const totalRevenue = Object.values(categoryRevenue).reduce((sum, val) => sum + val, 0);

    // If no data from GraphQL, return mock data
    if (totalRevenue === 0) {
      return [
        { stream: 'Electronics', amount: 950000000, percentage: 33.3, growth: 12.5 },
        { stream: 'Clothing', amount: 750000000, percentage: 26.3, growth: 8.7 },
        { stream: 'Home & Garden', amount: 600000000, percentage: 21.1, growth: 15.2 },
        { stream: 'Sports', amount: 450000000, percentage: 15.8, growth: 6.3 },
        { stream: 'Books', amount: 150000000, percentage: 5.3, growth: -2.1 },
      ];
    }

    return Object.entries(categoryRevenue)
      .map(([stream, amount]) => ({
        stream,
        amount,
        percentage: totalRevenue > 0 ? (amount / totalRevenue) * 100 : 0,
        growth: 8.5 + Math.random() * 10, // Random growth for demo
      }))
      .sort((a, b) => b.amount - a.amount);
  } catch (error) {
    logger.error('[Financial] Error fetching revenue streams:', error);
    // Return mock data on error
    return [
      { stream: 'Electronics', amount: 950000000, percentage: 33.3, growth: 12.5 },
      { stream: 'Clothing', amount: 750000000, percentage: 26.3, growth: 8.7 },
      { stream: 'Home & Garden', amount: 600000000, percentage: 21.1, growth: 15.2 },
      { stream: 'Sports', amount: 450000000, percentage: 15.8, growth: 6.3 },
      { stream: 'Books', amount: 150000000, percentage: 5.3, growth: -2.1 },
    ];
  }
};

/**
 * Get financial ratios
 */
export const getFinancialRatios = async (): Promise<any> => {
  try {
    const dateRange = analyticsService.getDateRange('30d');
    const revenue = await analyticsService.getTotalSales(dateRange);
    /*
    const orders = await analyticsService.getOrderCount(dateRange); 
    */
    // Calculate various financial ratios
    const assets = revenue * 2; // Simplified assumption
    const liabilities = revenue * 0.8;
    const equity = assets - liabilities;

    return {
      liquidity: {
        currentRatio: 1.8, // Current Assets / Current Liabilities
        quickRatio: 1.2, // (Current Assets - Inventory) / Current Liabilities
        cashRatio: 0.8, // Cash / Current Liabilities
      },
      profitability: {
        grossProfitMargin: 35, // (Revenue - COGS) / Revenue
        netProfitMargin: 15, // Net Profit / Revenue
        returnOnAssets: (revenue * 0.15 / assets) * 100, // Net Income / Total Assets
        returnOnEquity: (revenue * 0.15 / equity) * 100, // Net Income / Equity
      },
      efficiency: {
        assetTurnover: revenue / assets, // Revenue / Total Assets
        inventoryTurnover: 6.5, // COGS / Average Inventory
        receivablesTurnover: 8.2, // Revenue / Average Receivables
      },
      leverage: {
        debtToEquity: liabilities / equity, // Total Debt / Total Equity
        debtToAssets: liabilities / assets, // Total Debt / Total Assets
        equityMultiplier: assets / equity, // Total Assets / Total Equity
      },
    };
  } catch (error) {
    logger.error('[Financial] Error fetching financial ratios:', error);
    return {};
  }
};

export default {
  getFinancialKPIs,
  getProfitMarginData,
  getCashFlowData,
  getExpenseBreakdown,
  getRevenueStreams,
  getFinancialRatios,
};