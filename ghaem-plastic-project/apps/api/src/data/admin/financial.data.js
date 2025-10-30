// Mock data for Financial Performance Dashboard

export const financialKPIData = [
  {
    id: 1,
    title: 'درآمد خالص',
    value: 145000000,
    unit: 'تومان',
    change: 12.5,
    trend: 'up',
    period: 'ماه جاری',
    icon: 'currency',
    color: '#10b981',
    target: 150000000,
    targetProgress: 96.7
  },
  {
    id: 2,
    title: 'حاشیه سود',
    value: 32.8,
    unit: '%',
    change: 2.3,
    trend: 'up',
    period: 'ماه جاری',
    icon: 'profit',
    color: '#3b82f6',
    target: 35,
    targetProgress: 93.7
  },
  {
    id: 3,
    title: 'جریان نقدی',
    value: 85000000,
    unit: 'تومان',
    change: -5.2,
    trend: 'down',
    period: 'ماه جاری',
    icon: 'cash-flow',
    color: '#f59e0b',
    target: 90000000,
    targetProgress: 94.4
  },
  {
    id: 4,
    title: 'هزینه‌های عملیاتی',
    value: 97500000,
    unit: 'تومان',
    change: -3.8,
    trend: 'down',
    period: 'ماه جاری',
    icon: 'expenses',
    color: '#ef4444',
    target: 95000000,
    targetProgress: 97.4
  },
  {
    id: 5,
    title: 'سود ناخالص',
    value: 52000000,
    unit: 'تومان',
    change: 8.9,
    trend: 'up',
    period: 'ماه جاری',
    icon: 'gross-profit',
    color: '#8b5cf6',
    target: 55000000,
    targetProgress: 94.5
  }
];

export const profitMarginData = [
  {
    period: 'فروردین',
    grossMargin: 28.5,
    netMargin: 18.2,
    operatingMargin: 22.8,
    revenue: 128000000,
    cogs: 91500000
  },
  {
    period: 'اردیبهشت',
    grossMargin: 30.2,
    netMargin: 19.5,
    operatingMargin: 24.1,
    revenue: 135000000,
    cogs: 94230000
  },
  {
    period: 'خرداد',
    grossMargin: 29.8,
    netMargin: 18.9,
    operatingMargin: 23.5,
    revenue: 142000000,
    cogs: 99684000
  },
  {
    period: 'تیر',
    grossMargin: 31.5,
    netMargin: 20.8,
    operatingMargin: 25.2,
    revenue: 138000000,
    cogs: 94530000
  },
  {
    period: 'مرداد',
    grossMargin: 30.8,
    netMargin: 20.1,
    operatingMargin: 24.8,
    revenue: 145000000,
    cogs: 100340000
  },
  {
    period: 'شهریور',
    grossMargin: 32.8,
    netMargin: 21.5,
    operatingMargin: 26.2,
    revenue: 152000000,
    cogs: 102144000
  }
];

export const cashFlowData = {
  summary: {
    operatingCashFlow: 85000000,
    investingCashFlow: -25000000,
    financingCashFlow: -8000000,
    netCashFlow: 52000000,
    cashBalance: 145000000
  },
  monthly: [
    {
      month: 'فروردین',
      operating: 72000000,
      investing: -15000000,
      financing: -5000000,
      net: 52000000,
      balance: 120000000
    },
    {
      month: 'اردیبهشت',
      operating: 78000000,
      investing: -18000000,
      financing: -6000000,
      net: 54000000,
      balance: 128000000
    },
    {
      month: 'خرداد',
      operating: 81000000,
      investing: -22000000,
      financing: -7000000,
      net: 52000000,
      balance: 132000000
    },
    {
      month: 'تیر',
      operating: 76000000,
      investing: -20000000,
      financing: -5500000,
      net: 50500000,
      balance: 135000000
    },
    {
      month: 'مرداد',
      operating: 83000000,
      investing: -24000000,
      financing: -8000000,
      net: 51000000,
      balance: 140000000
    },
    {
      month: 'شهریور',
      operating: 85000000,
      investing: -25000000,
      financing: -8000000,
      net: 52000000,
      balance: 145000000
    }
  ],
  forecast: [
    { month: 'مهر', predicted: 87000000, confidence: 85 },
    { month: 'آبان', predicted: 89000000, confidence: 78 },
    { month: 'آذر', predicted: 92000000, confidence: 72 },
    { month: 'دی', predicted: 95000000, confidence: 65 }
  ]
};

export const expenseBreakdownData = {
  categories: [
    {
      category: 'هزینه‌های پرسنلی',
      amount: 42000000,
      percentage: 43.1,
      change: -2.1,
      trend: 'down',
      color: '#3b82f6',
      subcategories: [
        { name: 'حقوق و دستمزد', amount: 32000000 },
        { name: 'بیمه و مزایا', amount: 7000000 },
        { name: 'آموزش', amount: 3000000 }
      ]
    },
    {
      category: 'هزینه‌های بازاریابی',
      amount: 18500000,
      percentage: 19.0,
      change: 5.8,
      trend: 'up',
      color: '#10b981',
      subcategories: [
        { name: 'تبلیغات آنلاین', amount: 12000000 },
        { name: 'SEO و محتوا', amount: 4000000 },
        { name: 'شبکه‌های اجتماعی', amount: 2500000 }
      ]
    },
    {
      category: 'هزینه‌های عملیاتی',
      amount: 22000000,
      percentage: 22.6,
      change: -4.2,
      trend: 'down',
      color: '#f59e0b',
      subcategories: [
        { name: 'اجاره و آب و برق', amount: 8000000 },
        { name: 'لجستیک و حمل', amount: 10000000 },
        { name: 'نگهداری', amount: 4000000 }
      ]
    },
    {
      category: 'هزینه‌های فناوری',
      amount: 9500000,
      percentage: 9.7,
      change: 8.5,
      trend: 'up',
      color: '#8b5cf6',
      subcategories: [
        { name: 'سرورها و هاست', amount: 4000000 },
        { name: 'نرم‌افزارها', amount: 3500000 },
        { name: 'توسعه', amount: 2000000 }
      ]
    },
    {
      category: 'هزینه‌های اداری',
      amount: 5500000,
      percentage: 5.6,
      change: -1.5,
      trend: 'down',
      color: '#ec4899',
      subcategories: [
        { name: 'لوازم اداری', amount: 2000000 },
        { name: 'خدمات حقوقی', amount: 2500000 },
        { name: 'سایر', amount: 1000000 }
      ]
    }
  ],
  total: 97500000,
  budgetUtilization: 82.3,
  savings: 12500000,
  overspend: 3200000
};

export const revenueStreamsData = [
  {
    stream: 'فروش محصولات فیزیکی',
    revenue: 95000000,
    percentage: 65.5,
    growth: 8.2,
    margin: 28.5,
    color: '#3b82f6'
  },
  {
    stream: 'خدمات مشاوره',
    revenue: 28000000,
    percentage: 19.3,
    growth: 15.8,
    margin: 45.2,
    color: '#10b981'
  },
  {
    stream: 'اشتراک و عضویت',
    revenue: 12000000,
    percentage: 8.3,
    growth: 22.5,
    margin: 68.5,
    color: '#8b5cf6'
  },
  {
    stream: 'دوره‌های آموزشی',
    revenue: 7000000,
    percentage: 4.8,
    growth: 12.3,
    margin: 75.8,
    color: '#f59e0b'
  },
  {
    stream: 'سایر',
    revenue: 3000000,
    percentage: 2.1,
    growth: -5.2,
    margin: 18.5,
    color: '#6b7280'
  }
];

export const financialRatiosData = [
  {
    category: 'نسبت‌های نقدینگی',
    ratios: [
      { name: 'نسبت جاری', value: 2.8, benchmark: 2.0, status: 'good' },
      { name: 'نسبت آنی', value: 1.9, benchmark: 1.5, status: 'good' },
      { name: 'نسبت نقدی', value: 0.8, benchmark: 0.5, status: 'excellent' }
    ]
  },
  {
    category: 'نسبت‌های سودآوری',
    ratios: [
      { name: 'ROE', value: 18.5, benchmark: 15.0, status: 'excellent' },
      { name: 'ROA', value: 12.8, benchmark: 10.0, status: 'good' },
      { name: 'ROI', value: 22.5, benchmark: 18.0, status: 'excellent' }
    ]
  },
  {
    category: 'نسبت‌های کارایی',
    ratios: [
      { name: 'گردش موجودی', value: 8.2, benchmark: 6.0, status: 'excellent' },
      { name: 'گردش دارایی', value: 1.5, benchmark: 1.2, status: 'good' },
      { name: 'دوره وصول مطالبات', value: 32, benchmark: 45, status: 'excellent' }
    ]
  }
];
