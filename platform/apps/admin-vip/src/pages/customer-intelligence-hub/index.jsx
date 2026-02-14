import React, { useState, useEffect } from 'react';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import Icon from '../../components/AppIcon';
import CustomerMetricsCard from './components/CustomerMetricsCard';
import CustomerSegmentChart from './components/CustomerSegmentChart';
import CustomerJourneyFlow from './components/CustomerJourneyFlow';
import CustomerActivityFeed from './components/CustomerActivityFeed';
import CustomerBehaviorHeatmap from './components/CustomerBehaviorHeatmap';
import PredictiveAnalytics from './components/PredictiveAnalytics';
import CohortAnalysis from './components/CohortAnalysis';
import { customerApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const CustomerIntelligenceHub = () => {
  // 🔌 Connect to API
  console.log('🎯 Customer Intelligence Hub - Calling API:', customerApi);
  const { data: dashboardData, loading, error, refetch } = useDashboard(customerApi.getDashboard);
  console.log('📊 Dashboard Data:', { dashboardData, loading, error });
  // 💡 --- پایان تغییرات ---

  const [selectedSegment, setSelectedSegment] = useState('all');
  const [selectedLifecycleStage, setSelectedLifecycleStage] = useState('all');
  const [selectedAcquisitionChannel, setSelectedAcquisitionChannel] = useState('all');
  const [selectedTimeframe, setSelectedTimeframe] = useState('30 days');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // Extract data from API
  const kpiData = dashboardData?.kpis || [];
  const customerMetrics = dashboardData?.segments || [];
  const segmentData = dashboardData?.segmentData || [];
  const journeyData = dashboardData?.journeyData || {
    nodes: [
      { id: '1', data: { label: 'آگاهی' } },
      { id: '2', data: { label: 'علاقه‌مندی' } },
      { id: '3', data: { label: 'بررسی' } },
      { id: '4', data: { label: 'خرید' } },
      { id: '5', data: { label: 'وفاداری' } }
    ],
    edges: [
      { source: '1', target: '2', label: '75%' },
      { source: '2', target: '3', label: '60%' },
      { source: '3', target: '4', label: '45%' },
      { source: '4', target: '5', label: '80%' }
    ]
  };
  const recentActivities = dashboardData?.recentActivities || [
    {
      id: 1,
      customer: 'احمد رضایی',
      action: 'خرید محصول انجام داد',
      type: 'purchase',
      timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      details: { page: 'checkout', duration: 120 }
    },
    {
      id: 2,
      customer: 'مریم احمدی',
      action: 'به سبد خرید اضافه کرد',
      type: 'click',
      timestamp: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
      details: { page: 'product', duration: 45 }
    },
    {
      id: 3,
      customer: 'علی محمدی',
      action: 'فرم تماس تکمیل کرد',
      type: 'form_submission',
      timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
      details: { page: 'contact' }
    },
    {
      id: 4,
      customer: 'فاطمه کریمی',
      action: 'صفحه محصول را مشاهده کرد',
      type: 'page_view',
      timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
      details: { page: 'product', duration: 180 }
    },
    {
      id: 5,
      customer: 'حسن نوری',
      action: 'ورود به سیستم',
      type: 'login',
      timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      details: { page: 'login' }
    },
    {
      id: 6,
      customer: 'زهرا حسینی',
      action: 'تیکت پشتیبانی ایجاد کرد',
      type: 'support',
      timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      details: { page: 'support' }
    }
  ];
  const heatmapData = dashboardData?.heatmapData || {
    week: {
      purchases: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 100) + (hour >= 9 && hour <= 17 ? 50 : 10))
      ),
      visits: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 200) + (hour >= 8 && hour <= 20 ? 100 : 20))
      ),
      engagement: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 150) + (hour >= 10 && hour <= 18 ? 75 : 15))
      ),
      support: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 50) + (hour >= 9 && hour <= 17 ? 25 : 5))
      )
    },
    month: {
      purchases: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 200) + (hour >= 9 && hour <= 17 ? 100 : 20))
      ),
      visits: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 400) + (hour >= 8 && hour <= 20 ? 200 : 40))
      ),
      engagement: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 300) + (hour >= 10 && hour <= 18 ? 150 : 30))
      ),
      support: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 100) + (hour >= 9 && hour <= 17 ? 50 : 10))
      )
    },
    quarter: {
      purchases: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 300) + (hour >= 9 && hour <= 17 ? 150 : 30))
      ),
      visits: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 600) + (hour >= 8 && hour <= 20 ? 300 : 60))
      ),
      engagement: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 450) + (hour >= 10 && hour <= 18 ? 225 : 45))
      ),
      support: Array.from({ length: 7 }, (_, day) => 
        Array.from({ length: 24 }, (_, hour) => Math.floor(Math.random() * 150) + (hour >= 9 && hour <= 17 ? 75 : 15))
      )
    }
  };
  const predictiveData = dashboardData?.predictiveData || {
    modelAccuracy: 87,
    lastUpdated: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    nextPurchase: {
      prediction: '۱۴ روز',
      confidence: '۸۵%',
      details: 'بر اساس الگوی خرید قبلی'
    },
    churnRisk: {
      prediction: '۱۲%',
      confidence: '۷۸%',
      details: 'فعالیت اخیر کاهش یافته'
    },
    ltvPrediction: {
      prediction: '۲,۵۰۰,۰۰۰ تومان',
      confidence: '۹۲%',
      details: 'بر اساس خریدهای گذشته'
    },
    productRecommendation: {
      products: ['گوشی سامسونگ', 'کیبورد مکانیکی', 'هدفون بلوتوثی'],
      confidence: '۸۳%'
    },
    seasonalTrend: {
      trend: 'افزایشی',
      percentage: '+۱۵%',
      details: 'فصل خرید نزدیک است'
    }
  };
  const cohortData = dashboardData?.cohortAnalysis || [
    {
      month: 'فروردین ۱۴۰۲',
      newCustomers: 1250,
      month1Retention: 85,
      month2Retention: 72,
      month3Retention: 65,
      month4Retention: 58,
      month5Retention: 52,
      month6Retention: 48,
      revenue: [4500000, 3800000, 3200000, 2800000, 2500000, 2200000],
      orders: [2.1, 1.8, 1.6, 1.4, 1.3, 1.2]
    },
    {
      month: 'اردیبهشت ۱۴۰۲',
      newCustomers: 1180,
      month1Retention: 82,
      month2Retention: 68,
      month3Retention: 61,
      month4Retention: 55,
      month5Retention: 49,
      month6Retention: 45,
      revenue: [4200000, 3500000, 2900000, 2600000, 2300000, 2000000],
      orders: [2.0, 1.7, 1.5, 1.3, 1.2, 1.1]
    },
    {
      month: 'خرداد ۱۴۰۲',
      newCustomers: 1320,
      month1Retention: 88,
      month2Retention: 75,
      month3Retention: 68,
      month4Retention: 62,
      month5Retention: 56,
      month6Retention: 51,
      revenue: [4800000, 4100000, 3500000, 3100000, 2800000, 2500000],
      orders: [2.2, 1.9, 1.7, 1.5, 1.4, 1.3]
    },
    {
      month: 'تیر ۱۴۰۲',
      newCustomers: 1450,
      month1Retention: 90,
      month2Retention: 78,
      month3Retention: 71,
      month4Retention: 65,
      month5Retention: 59,
      month6Retention: 54,
      revenue: [5200000, 4500000, 3800000, 3400000, 3100000, 2800000],
      orders: [2.3, 2.0, 1.8, 1.6, 1.5, 1.4]
    },
    {
      month: 'مرداد ۱۴۰۲',
      newCustomers: 1380,
      month1Retention: 87,
      month2Retention: 74,
      month3Retention: 67,
      month4Retention: 61,
      month5Retention: 55,
      month6Retention: 50,
      revenue: [4900000, 4200000, 3600000, 3200000, 2900000, 2600000],
      orders: [2.1, 1.8, 1.6, 1.4, 1.3, 1.2]
    },
    {
      month: 'شهریور ۱۴۰۲',
      newCustomers: 1520,
      month1Retention: 91,
      month2Retention: 79,
      month3Retention: 72,
      month4Retention: 66,
      month5Retention: 60,
      month6Retention: 55,
      revenue: [5500000, 4700000, 4000000, 3600000, 3300000, 3000000],
      orders: [2.4, 2.1, 1.9, 1.7, 1.6, 1.5]
    }
  ];

  // Transform data into metrics cards format - Use KPIs from backend if available
  const metricsCards = kpiData.length > 0 
    ? kpiData 
    : customerMetrics.map(segment => ({
        title: segment.name,
        value: segment.count.toLocaleString('fa-IR'),
        change: `${segment.trendValue}%`,
        changeType: segment.trend === 'up' ? 'positive' : segment.trend === 'down' ? 'negative' : 'neutral',
        icon: segment.name.includes('VIP') ? 'Crown' : segment.name.includes('وفادار') ? 'Heart' : segment.name.includes('فعال') ? 'Zap' : 'User',

        subtitle: `${segment.percentage}% از مشتریان`
      }));

  // Transform segments into chart data for CustomerSegmentChart
  const segmentChartData = customerMetrics.map((segment, index) => ({
    name: segment.name,
    value: segment.count,
    fill: ['#0066CC', '#00D4AA', '#ED8936', '#F56565'][index % 4]
  }));

  // Update last-updated when dashboardData changes
  useEffect(() => {
    if (dashboardData) {
      setLastUpdated(new Date());
    }
  }, [dashboardData]);

  // Define filter options
  const segments = [
    { key: 'all', label: 'All segments' },
    { key: 'vip', label: 'VIP' },
    { key: 'regular', label: 'Regular' },
    { key: 'new', label: 'New customers' }
  ];

  const lifecycleStages = [
    { key: 'all', label: 'All stages' },
    { key: 'awareness', label: 'Awareness' },
    { key: 'interest', label: 'Interest' },
    { key: 'purchase', label: 'Purchase' },
    { key: 'loyalty', label: 'Loyalty' }
  ];

  const acquisitionChannels = [
    { key: 'all', label: 'All channels' },
    { key: 'organic', label: 'Organic' },
    { key: 'ads', label: 'Paid ads' },
    { key: 'social', label: 'Social' },
    { key: 'email', label: 'Email' }
  ];

  const timeframes = [
    { key: '7d', label: 'Last 7 days' },
    { key: '30d', label: 'Last 30 days' },
    { key: '90d', label: 'Last 90 days' },
    { key: 'ytd', label: 'Year to date' }
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col transition-colors duration-300">
      <Header />

      <main className="pt-16 flex-1 pb-8">
        {loading ? (
          <div className="max-w-full mx-auto px-8 py-8">
            <LoadingSpinner />
          </div>
        ) : error ? (
          <div className="max-w-full mx-auto px-8 py-8">
            <ErrorDisplay error={error} onRetry={refetch} />
          </div>
        ) : (
          <div className="max-w-[1920px] mx-auto px-8 py-12">
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-text-primary mb-6 px-2">شاخص‌های کلیدی</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
                {metricsCards.map((metric, index) => (
                  <CustomerMetricsCard key={index} {...metric} />
                ))}
              </div>
            </div>

            {/* Main content grid */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-text-primary mb-6 px-2">مسیر و بخش‌بندی مشتری</h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left panel - 2 cols */}
                <div className="lg:col-span-2 space-y-6">
                  <CustomerJourneyFlow journeyData={journeyData} />
                  <div className="flex-1">
                    <CustomerBehaviorHeatmap heatmapData={heatmapData} />
                  </div>
                </div>

                {/* Right panel - 1 col */}
                <div className="lg:col-span-1 space-y-6 flex flex-col">
                  {/* Customer segmentation chart */}
                  <CustomerSegmentChart data={segmentChartData} />

                  {/* Customer activity feed */}
                  <div className="flex-1">
                    <CustomerActivityFeed activities={recentActivities} />
                  </div>
                </div>
              </div>
            </div>

            {/* Advanced analytics grid */}
            <div className="mb-12">
              <h2 className="text-2xl font-bold text-text-primary mb-6 px-2">تحلیل‌های پیشرفته</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Predictive analytics */}
                <PredictiveAnalytics predictiveData={predictiveData} />

                {/* Cohort analysis */}
                <CohortAnalysis cohortData={cohortData} />
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CustomerIntelligenceHub;
