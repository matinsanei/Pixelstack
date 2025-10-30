/**
 * Mock Data for Executive Overview Dashboard
 */

export const executiveKPIData = [
  {
    title: 'درآمد کل',
    value: 15847000000,
    change: 12.5,
    changeType: 'positive',
    trend: 'up',
    icon: 'DollarSign',
    sparklineData: [0.65, 0.70, 0.75, 0.72, 0.80, 0.85, 0.90, 1.0]
  },
  {
    title: 'حجم سفارش',
    value: 15847,
    change: 8.3,
    changeType: 'positive',
    trend: 'up',
    icon: 'ShoppingCart',
    sparklineData: [0.70, 0.75, 0.72, 0.78, 0.82, 0.88, 0.85, 0.95]
  },
  {
    title: 'حاشیه سود',
    value: 23.4,
    change: 2.1,
    changeType: 'negative',
    trend: 'down',
    icon: 'TrendingUp',
    sparklineData: [0.85, 0.88, 0.82, 0.80, 0.78, 0.75, 0.77, 0.74]
  },
  {
    title: 'هزینه جذب مشتری',
    value: 890000,
    change: 5.7,
    changeType: 'positive',
    trend: 'up',
    icon: 'Users',
    sparklineData: [0.60, 0.65, 0.70, 0.68, 0.75, 0.78, 0.82, 0.85]
  },
  {
    title: 'گردش موجودی',
    value: 6.8,
    change: 15.2,
    changeType: 'positive',
    trend: 'up',
    icon: 'Package',
    sparklineData: [0.55, 0.62, 0.68, 0.75, 0.80, 0.85, 0.88, 0.92]
  },
  {
    title: 'رضایت مشتری',
    value: 4.7,
    change: 3.2,
    changeType: 'positive',
    trend: 'up',
    icon: 'Star',
    sparklineData: [0.80, 0.82, 0.85, 0.83, 0.88, 0.90, 0.92, 0.94]
  }
];

export const comparativeMetricsData = [
  {
    id: 1,
    area: 'فروش آنلاین',
    currentPeriod: '۲.۸۵ میلیارد',
    previousPeriod: '۲.۵۴ میلیارد',
    change: '+12.2%',
    status: 'excellent',
    trend: 'up'
  },
  {
    id: 2,
    area: 'بازگشت سرمایه',
    currentPeriod: '34.5%',
    previousPeriod: '31.8%',
    change: '+2.7%',
    status: 'good',
    trend: 'up'
  },
  {
    id: 3,
    area: 'هزینه عملیاتی',
    currentPeriod: '۱.۲۳ میلیارد',
    previousPeriod: '۱.۱۵ میلیارد',
    change: '+6.9%',
    status: 'warning',
    trend: 'up'
  },
  {
    id: 4,
    area: 'نرخ ریزش',
    currentPeriod: '8.2%',
    previousPeriod: '6.5%',
    change: '+1.7%',
    status: 'critical',
    trend: 'up'
  },
  {
    id: 5,
    area: 'تعداد مشتری فعال',
    currentPeriod: '45,230',
    previousPeriod: '42,150',
    change: '+7.3%',
    status: 'excellent',
    trend: 'up'
  }
];

export const performanceAlertsData = [
  {
    id: 1,
    type: 'critical',
    title: 'کاهش شدید نرخ تبدیل',
    message: 'نرخ تبدیل در ۲۴ ساعت گذشته ۱۵٪ کاهش یافته است',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    metric: {
      current: '2.1%',
      threshold: '3.5%'
    }
  },
  {
    id: 2,
    type: 'warning',
    title: 'افزایش زمان پاسخگویی',
    message: 'میانگین زمان پاسخ سرور از حد مجاز فراتر رفته',
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    metric: {
      current: '450ms',
      threshold: '300ms'
    }
  },
  {
    id: 3,
    type: 'info',
    title: 'رکورد جدید فروش روزانه',
    message: 'فروش امروز به بالاترین میزان در این ماه رسید',
    timestamp: new Date(Date.now() - 1800000).toISOString(),
    metric: {
      current: '۱۲۵ میلیون',
      threshold: '۱۰۰ میلیون'
    }
  }
];

export const revenueBreakdownData = [
  { category: 'الکترونیک', value: 4500000000, percentage: 42, growth: 15.2 },
  { category: 'پوشاک', value: 2800000000, percentage: 26, growth: 8.7 },
  { category: 'خانه و آشپزخانه', value: 1900000000, percentage: 18, growth: -2.3 },
  { category: 'ورزش', value: 950000000, percentage: 9, growth: 22.5 },
  { category: 'سایر', value: 550000000, percentage: 5, growth: 5.1 }
];

export const topPerformersData = [
  {
    id: 1,
    name: 'محمد رضایی',
    role: 'مدیر فروش',
    performance: 156,
    target: 120,
    achievement: 130,
    avatar: null
  },
  {
    id: 2,
    name: 'فاطمه احمدی',
    role: 'کارشناس بازاریابی',
    performance: 142,
    target: 110,
    achievement: 129,
    avatar: null
  },
  {
    id: 3,
    name: 'علی کریمی',
    role: 'مدیر محصول',
    performance: 135,
    target: 100,
    achievement: 135,
    avatar: null
  }
];
