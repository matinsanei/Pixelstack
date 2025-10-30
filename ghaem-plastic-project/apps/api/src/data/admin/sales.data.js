/**
 * Mock Data for Sales Analytics Dashboard
 */

export const salesKPIData = [
  {
    title: 'کل درآمد',
    value: 2850000000,
    change: 12.5,
    changeType: 'positive',
    icon: 'DollarSign',
    sparklineData: [0.65, 0.72, 0.68, 0.78, 0.85, 0.95, 0.88, 1.0],
    benchmark: 3000000000,
    unit: 'currency'
  },
  {
    title: 'نرخ تبدیل',
    value: 3.8,
    change: -0.3,
    changeType: 'negative',
    icon: 'TrendingUp',
    sparklineData: [0.95, 0.88, 0.98, 0.82, 0.85, 0.78, 0.92, 0.85],
    benchmark: 4.2,
    unit: 'percentage'
  },
  {
    title: 'متوسط ارزش سفارش',
    value: 1250000,
    change: 8.2,
    changeType: 'positive',
    icon: 'ShoppingCart',
    sparklineData: [0.75, 0.78, 0.82, 0.80, 0.84, 0.88, 0.86, 0.90],
    benchmark: 1300000,
    unit: 'currency'
  },
  {
    title: 'سرعت فروش',
    value: 156,
    change: 15.7,
    changeType: 'positive',
    icon: 'Zap',
    sparklineData: [0.70, 0.76, 0.80, 0.82, 0.85, 0.92, 0.88, 0.95],
    benchmark: 180,
    unit: ''
  }
];

export const revenueChartData = [
  { period: '۱ فروردین', revenue: 180000000, conversionRate: 3.2 },
  { period: '۸ فروردین', revenue: 220000000, conversionRate: 3.5 },
  { period: '۱۵ فروردین', revenue: 195000000, conversionRate: 3.1 },
  { period: '۲۲ فروردین', revenue: 240000000, conversionRate: 3.8 },
  { period: '۲۹ فروردین', revenue: 260000000, conversionRate: 4.1 },
  { period: '۶ اردیبهشت', revenue: 285000000, conversionRate: 4.3 },
  { period: '۱۳ اردیبهشت', revenue: 275000000, conversionRate: 3.9 },
  { period: '۲۰ اردیبهشت', revenue: 310000000, conversionRate: 4.5 },
  { period: '۲۷ اردیبهشت', revenue: 295000000, conversionRate: 4.2 },
  { period: '۴ خرداد', revenue: 320000000, conversionRate: 4.6 },
  { period: '۱۱ خرداد', revenue: 305000000, conversionRate: 4.1 },
  { period: '۱۸ خرداد', revenue: 335000000, conversionRate: 4.8 }
];

export const salesFunnelData = [
  { name: 'بازدیدکنندگان', value: 125000, previousValue: null },
  { name: 'علاقه‌مندان', value: 45000, previousValue: 125000, dropOff: 80000 },
  { name: 'سبد خرید', value: 18000, previousValue: 45000, dropOff: 27000 },
  { name: 'شروع پرداخت', value: 12000, previousValue: 18000, dropOff: 6000 },
  { name: 'خرید موفق', value: 8500, previousValue: 12000, dropOff: 3500 }
];

export const topProductsData = [
  { name: 'گوشی هوشمند سامسونگ', sales: 1250000000, growth: 15.2, category: 'electronics' },
  { name: 'لپ‌تاپ ایسوس', sales: 890000000, growth: 8.7, category: 'electronics' },
  { name: 'هدفون بی‌سیم', sales: 650000000, growth: -2.1, category: 'electronics' },
  { name: 'ساعت هوشمند', sales: 420000000, growth: 22.5, category: 'electronics' },
  { name: 'کیبورد مکانیکی', sales: 280000000, growth: 5.3, category: 'accessories' }
];

export const regionalPerformanceData = [
  { region: 'تهران', sales: 1850000000, growth: 18.5, marketShare: 42 },
  { region: 'اصفهان', sales: 720000000, growth: 12.3, marketShare: 16 },
  { region: 'مشهد', sales: 680000000, growth: 9.8, marketShare: 15 },
  { region: 'شیراز', sales: 450000000, growth: 7.2, marketShare: 10 },
  { region: 'تبریز', sales: 390000000, growth: 5.5, marketShare: 9 },
  { region: 'سایر', sales: 360000000, growth: 3.2, marketShare: 8 }
];
