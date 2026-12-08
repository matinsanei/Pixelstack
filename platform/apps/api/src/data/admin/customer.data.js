// Mock data for Customer Intelligence Dashboard

export const customerSegmentsData = [
  {
    id: 1,
    name: 'مشتریان VIP',
    count: 1250,
    percentage: 12,
    avgLifetimeValue: 45000000,
    avgOrderValue: 8500000,
    retentionRate: 92,
    color: '#9333ea',
    trend: 'up',
    trendValue: 8
  },
  {
    id: 2,
    name: 'مشتریان وفادار',
    count: 3400,
    percentage: 32,
    avgLifetimeValue: 18000000,
    avgOrderValue: 4200000,
    retentionRate: 78,
    color: '#3b82f6',
    trend: 'up',
    trendValue: 5
  },
  {
    id: 3,
    name: 'مشتریان فعال',
    count: 4200,
    percentage: 40,
    avgLifetimeValue: 6500000,
    avgOrderValue: 2100000,
    retentionRate: 45,
    color: '#10b981',
    trend: 'stable',
    trendValue: 0
  },
  {
    id: 4,
    name: 'مشتریان جدید',
    count: 1700,
    percentage: 16,
    avgLifetimeValue: 1200000,
    avgOrderValue: 1200000,
    retentionRate: 15,
    color: '#f59e0b',
    trend: 'up',
    trendValue: 12
  }
];

export const cohortAnalysisData = [
  {
    month: 'فروردین 1403',
    newCustomers: 450,
    month1Retention: 68,
    month2Retention: 52,
    month3Retention: 45,
    month4Retention: 38,
    month5Retention: 32,
    month6Retention: 28
  },
  {
    month: 'اردیبهشت 1403',
    newCustomers: 520,
    month1Retention: 72,
    month2Retention: 58,
    month3Retention: 48,
    month4Retention: 42,
    month5Retention: 35,
    month6Retention: null
  },
  {
    month: 'خرداد 1403',
    newCustomers: 480,
    month1Retention: 70,
    month2Retention: 55,
    month3Retention: 46,
    month4Retention: 40,
    month5Retention: null,
    month6Retention: null
  },
  {
    month: 'تیر 1403',
    newCustomers: 380,
    month1Retention: 65,
    month2Retention: 50,
    month3Retention: 43,
    month4Retention: null,
    month5Retention: null,
    month6Retention: null
  },
  {
    month: 'مرداد 1403',
    newCustomers: 410,
    month1Retention: 68,
    month2Retention: 53,
    month3Retention: null,
    month4Retention: null,
    month5Retention: null,
    month6Retention: null
  },
  {
    month: 'شهریور 1403',
    newCustomers: 550,
    month1Retention: 75,
    month2Retention: null,
    month3Retention: null,
    month4Retention: null,
    month5Retention: null,
    month6Retention: null
  }
];

export const behaviorPatternsData = [
  {
    pattern: 'خرید هفتگی',
    customerCount: 890,
    percentage: 8.5,
    avgFrequency: '5.2 روز',
    avgBasketSize: 3200000,
    conversionRate: 82,
    description: 'مشتریانی که هر هفته خرید می‌کنند'
  },
  {
    pattern: 'خرید ماهانه',
    customerCount: 4200,
    percentage: 40,
    avgFrequency: '28 روز',
    avgBasketSize: 5800000,
    conversionRate: 68,
    description: 'مشتریان با الگوی خرید منظم ماهانه'
  },
  {
    pattern: 'خرید فصلی',
    customerCount: 2100,
    percentage: 20,
    avgFrequency: '90 روز',
    avgBasketSize: 12000000,
    conversionRate: 45,
    description: 'خریداران فصلی با سبد خرید بالا'
  },
  {
    pattern: 'خرید موقعیتی',
    customerCount: 1800,
    percentage: 17,
    avgFrequency: '120 روز',
    avgBasketSize: 8500000,
    conversionRate: 38,
    description: 'خرید بر اساس نیاز یا تخفیف'
  },
  {
    pattern: 'تک خرید',
    customerCount: 1560,
    percentage: 14.5,
    avgFrequency: 'N/A',
    avgBasketSize: 2400000,
    conversionRate: 12,
    description: 'مشتریانی که فقط یک بار خرید کرده‌اند'
  }
];

export const lifetimeValueData = {
  overall: {
    avgLTV: 18500000,
    medianLTV: 12000000,
    topPercentile: 85000000,
    totalCustomers: 10550
  },
  distribution: [
    { range: '< 1M', count: 1850, percentage: 17.5, color: '#ef4444' },
    { range: '1M - 5M', count: 3200, percentage: 30.3, color: '#f59e0b' },
    { range: '5M - 10M', count: 2400, percentage: 22.7, color: '#eab308' },
    { range: '10M - 20M', count: 1680, percentage: 15.9, color: '#10b981' },
    { range: '20M - 50M', count: 980, percentage: 9.3, color: '#3b82f6' },
    { range: '> 50M', count: 440, percentage: 4.2, color: '#9333ea' }
  ],
  bySegment: [
    { segment: 'VIP', avgLTV: 45000000, count: 1250, contribution: 56250000000 },
    { segment: 'وفادار', avgLTV: 18000000, count: 3400, contribution: 61200000000 },
    { segment: 'فعال', avgLTV: 6500000, count: 4200, contribution: 27300000000 },
    { segment: 'جدید', avgLTV: 1200000, count: 1700, contribution: 2040000000 }
  ],
  predictedGrowth: [
    { month: 'مهر', predicted: 19200000, actual: null },
    { month: 'آبان', predicted: 19800000, actual: null },
    { month: 'آذر', predicted: 20500000, actual: null },
    { month: 'دی', predicted: 21200000, actual: null },
    { month: 'بهمن', predicted: 22000000, actual: null },
    { month: 'اسفند', predicted: 22800000, actual: null }
  ]
};

export const customerChurnData = [
  {
    period: '30 روز اخیر',
    churnRate: 4.2,
    atRiskCustomers: 320,
    churned: 180,
    saved: 85,
    trend: 'down',
    trendValue: 0.8
  },
  {
    period: '60 روز اخیر',
    churnRate: 8.5,
    atRiskCustomers: 580,
    churned: 365,
    saved: 142,
    trend: 'down',
    trendValue: 1.2
  },
  {
    period: '90 روز اخیر',
    churnRate: 12.8,
    atRiskCustomers: 890,
    churned: 520,
    saved: 198,
    trend: 'up',
    trendValue: 0.5
  }
];

export const customerEngagementData = [
  {
    metric: 'نرخ بازگشت',
    value: 68,
    benchmark: 55,
    status: 'excellent',
    description: 'درصد مشتریانی که بعد از اولین خرید برمی‌گردند'
  },
  {
    metric: 'تعداد خرید میانگین',
    value: 4.2,
    benchmark: 3.5,
    status: 'good',
    description: 'میانگین تعداد خریدهای هر مشتری'
  },
  {
    metric: 'زمان بین خریدها',
    value: 38,
    benchmark: 45,
    status: 'excellent',
    description: 'میانگین روزهای بین دو خرید (کمتر بهتر)'
  },
  {
    metric: 'نرخ تعامل با ایمیل',
    value: 24,
    benchmark: 18,
    status: 'good',
    description: 'درصد مشتریانی که با ایمیل‌ها تعامل دارند'
  }
];

export const heatmapData = {
  week: {
    purchases: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 10) % 50))),
    visits: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 20) % 100))),
    engagement: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 5) % 30))),
    support: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 2) % 10)))
  },
  month: {
    purchases: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 50) % 200))),
    visits: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 100) % 400))),
    engagement: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 30) % 120))),
    support: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 10) % 40)))
  },
  quarter: {
    purchases: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 200) % 800))),
    visits: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 400) % 1600))),
    engagement: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 120) % 480))),
    support: Array(7).fill().map((_, i) => Array(24).fill().map((_, j) => ((i * j + 40) % 160)))
  }
};

export const customerKPIs = [
  {
    title: 'تعداد کل مشتریان',
    value: '۱۲,۴۵۰',
    change: 12.5,
    trend: 'up',
    icon: 'Users',
    color: 'blue'
  },
  {
    title: 'نرخ بازگشت مشتری',
    value: '۶۸.۴٪',
    change: 5.2,
    trend: 'up',
    icon: 'RefreshCw',
    color: 'purple'
  },
  {
    title: 'ارزش طول عمر (LTV)',
    value: '۴۵,۰۰۰,۰۰۰ تومان',
    change: 8.7,
    trend: 'up',
    icon: 'DollarSign',
    color: 'emerald'
  },
  {
    title: 'میانگین سبد خرید',
    value: '۸,۵۰۰,۰۰۰ تومان',
    change: -2.3,
    trend: 'down',
    icon: 'ShoppingBag',
    color: 'amber'
  },
  {
    title: 'مشتریان فعال',
    value: '۸,۹۲۰',
    change: 15.3,
    trend: 'up',
    icon: 'UserCheck',
    color: 'indigo'
  },
  {
    title: 'شاخص رضایت (NPS)',
    value: '۷۴',
    change: 4.1,
    trend: 'up',
    icon: 'Smile',
    color: 'pink'
  }
];

export const predictiveData = {
  churn: {
    riskLevels: [
      { level: 'High Risk', count: 245, percentage: 12 },
      { level: 'Medium Risk', count: 456, percentage: 23 },
      { level: 'Low Risk', count: 1299, percentage: 65 }
    ],
    trend: [
      { month: 'Jan', churnRate: 8.5 },
      { month: 'Feb', churnRate: 7.2 },
      { month: 'Mar', churnRate: 9.1 },
      { month: 'Apr', churnRate: 6.8 },
      { month: 'May', churnRate: 8.9 },
      { month: 'Jun', churnRate: 7.5 }
    ],
    topFactors: [
      { factor: 'Low Engagement', impact: 35 },
      { factor: 'Price Sensitivity', impact: 28 },
      { factor: 'Competitor Offers', impact: 22 },
      { factor: 'Poor Support', impact: 15 }
    ],
    predictions: [
      { period: 'Next 30 days', predictedChurn: 185, confidence: 87 },
      { period: 'Next 90 days', predictedChurn: 420, confidence: 82 },
      { period: 'Next 6 months', predictedChurn: 890, confidence: 76 }
    ],
    highRiskCustomers: [
      { id: 1, name: 'Ali Ahmadi', churnProbability: 92, lastPurchase: '2024-01-15' },
      { id: 2, name: 'Fatima Rezaei', churnProbability: 89, lastPurchase: '2024-01-08' },
      { id: 3, name: 'Mohammad Karimi', churnProbability: 87, lastPurchase: '2024-01-12' },
      { id: 4, name: 'Zahra Mohammadi', churnProbability: 85, lastPurchase: '2024-01-10' },
      { id: 5, name: 'Hossein Abdi', churnProbability: 83, lastPurchase: '2024-01-05' }
    ]
  },
  ltv: {
    riskLevels: [],
    trend: [],
    topFactors: [],
    predictions: [],
    highRiskCustomers: []
  },
  purchase: {
    riskLevels: [],
    trend: [],
    topFactors: [],
    predictions: [],
    highRiskCustomers: []
  },
  segment: {
    riskLevels: [],
    trend: [],
    topFactors: [],
    predictions: [],
    highRiskCustomers: []
  }
};

// Segment Data for Chart Visualization
export const segmentData = [
  {
    month: 'فروردین',
    vip: 1150,
    loyal: 3200,
    active: 4000,
    new: 1500
  },
  {
    month: 'اردیبهشت',
    vip: 1180,
    loyal: 3300,
    active: 4100,
    new: 1600
  },
  {
    month: 'خرداد',
    vip: 1200,
    loyal: 3350,
    active: 4150,
    new: 1650
  },
  {
    month: 'تیر',
    vip: 1220,
    loyal: 3380,
    active: 4180,
    new: 1680
  },
  {
    month: 'مرداد',
    vip: 1240,
    loyal: 3400,
    active: 4200,
    new: 1700
  },
  {
    month: 'شهریور',
    vip: 1250,
    loyal: 3400,
    active: 4200,
    new: 1700
  }
];

// Customer Journey Flow Data
export const journeyData = {
  nodes: [
    { id: 'awareness', label: 'آگاهی', value: 15000, type: 'source' },
    { id: 'interest', label: 'علاقه', value: 8500, type: 'middle' },
    { id: 'consideration', label: 'بررسی', value: 5200, type: 'middle' },
    { id: 'purchase', label: 'خرید', value: 3400, type: 'middle' },
    { id: 'retention', label: 'حفظ', value: 2800, type: 'middle' },
    { id: 'advocacy', label: 'وفاداری', value: 1250, type: 'end' }
  ],
  edges: [
    { source: 'awareness', target: 'interest', value: 8500, conversionRate: 56.7 },
    { source: 'interest', target: 'consideration', value: 5200, conversionRate: 61.2 },
    { source: 'consideration', target: 'purchase', value: 3400, conversionRate: 65.4 },
    { source: 'purchase', target: 'retention', value: 2800, conversionRate: 82.4 },
    { source: 'retention', target: 'advocacy', value: 1250, conversionRate: 44.6 }
  ],
  dropOffPoints: [
    { stage: 'awareness-interest', dropOffRate: 43.3, count: 6500 },
    { stage: 'interest-consideration', dropOffRate: 38.8, count: 3300 },
    { stage: 'consideration-purchase', dropOffRate: 34.6, count: 1800 }
  ]
};

// Recent Customer Activities Feed
export const recentActivities = [
  {
    id: 1,
    type: 'purchase',
    customer: 'علی احمدی',
    customerId: 'C-12345',
    action: 'خرید محصول جدید',
    amount: 4500000,
    product: 'ظرف پلاستیکی 500 عددی',
    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    status: 'completed',
    icon: 'shopping-cart'
  },
  {
    id: 2,
    type: 'registration',
    customer: 'فاطمه رضایی',
    customerId: 'C-12346',
    action: 'ثبت‌نام کاربر جدید',
    source: 'Instagram',
    timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    status: 'active',
    icon: 'user-plus'
  },
  {
    id: 3,
    type: 'support',
    customer: 'محمد کریمی',
    customerId: 'C-11234',
    action: 'درخواست پشتیبانی',
    subject: 'سوال درباره محصول',
    priority: 'high',
    timestamp: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    status: 'pending',
    icon: 'help-circle'
  },
  {
    id: 4,
    type: 'purchase',
    customer: 'زهرا محمدی',
    customerId: 'C-10567',
    action: 'خرید عمده',
    amount: 28500000,
    product: 'سفارش سفارشی',
    timestamp: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
    status: 'completed',
    icon: 'shopping-bag'
  },
  {
    id: 5,
    type: 'review',
    customer: 'حسین عبدی',
    customerId: 'C-10123',
    action: 'نظر جدید',
    rating: 5,
    product: 'ظرف یکبار مصرف',
    timestamp: new Date(Date.now() - 1000 * 60 * 32).toISOString(),
    status: 'published',
    icon: 'star'
  },
  {
    id: 6,
    type: 'churn-risk',
    customer: 'سارا نوری',
    customerId: 'C-9876',
    action: 'خطر از دست دادن مشتری',
    lastActivity: '45 روز پیش',
    riskLevel: 'high',
    timestamp: new Date(Date.now() - 1000 * 60 * 40).toISOString(),
    status: 'warning',
    icon: 'alert-triangle'
  },
  {
    id: 7,
    type: 'cart-abandon',
    customer: 'مهدی رستمی',
    customerId: 'C-11890',
    action: 'سبد خرید رها شده',
    amount: 3200000,
    items: 3,
    timestamp: new Date(Date.now() - 1000 * 60 * 48).toISOString(),
    status: 'abandoned',
    icon: 'shopping-cart'
  },
  {
    id: 8,
    type: 'subscription',
    customer: 'نرگس حسینی',
    customerId: 'C-12098',
    action: 'عضویت در خبرنامه',
    channel: 'Email',
    timestamp: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
    status: 'subscribed',
    icon: 'mail'
  },
  {
    id: 9,
    type: 'purchase',
    customer: 'رضا جعفری',
    customerId: 'C-10456',
    action: 'خرید مجدد',
    amount: 6700000,
    product: 'بسته محصولات متنوع',
    timestamp: new Date(Date.now() - 1000 * 60 * 65).toISOString(),
    status: 'completed',
    icon: 'repeat'
  },
  {
    id: 10,
    type: 'referral',
    customer: 'مریم صادقی',
    customerId: 'C-11567',
    action: 'معرفی مشتری جدید',
    referred: 'احمد احمدی',
    reward: 500000,
    timestamp: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
    status: 'rewarded',
    icon: 'users'
  }
];
