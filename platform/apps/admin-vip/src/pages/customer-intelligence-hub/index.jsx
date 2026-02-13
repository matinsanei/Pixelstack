import React, { useState, useEffect } from 'react';
import Header from '../../components/ui/Header';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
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
  const customerMetrics = dashboardData?.segments || [];
  const segmentData = dashboardData?.segmentData || [];
  const journeyData = dashboardData?.journeyData || [];
  const recentActivities = dashboardData?.recentActivities || [];
  const heatmapData = dashboardData?.heatmapData || { week: {}, month: {}, quarter: {} };
  const predictiveData = dashboardData?.predictiveData || {};
  const cohortData = dashboardData?.cohortAnalysis || [];

  // Transform segments data into metrics cards format
  const metricsCards = customerMetrics.map(segment => ({
    title: segment.name,
    value: segment.count.toLocaleString('fa-IR'),
    change: `${segment.trendValue}%`,
    changeType: segment.trend === 'up' ? 'positive' : segment.trend === 'down' ? 'negative' : 'neutral',
    icon: segment.name.includes('VIP') ? 'Crown' : segment.name.includes('وفادار') ? 'Heart' : segment.name.includes('فعال') ? 'Zap' : 'User',
    color: segment.name.includes('VIP') ? 'bg-gradient-to-br from-yellow-400 to-orange-500' : segment.name.includes('وفادار') ? 'bg-gradient-to-br from-red-400 to-pink-500' : segment.name.includes('فعال') ? 'bg-gradient-to-br from-blue-400 to-indigo-500' : 'bg-gradient-to-br from-green-400 to-teal-500',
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

  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdated(new Date());
    }, 20 * 60 * 1000); // 20 minutes

    return () => clearInterval(interval);
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      // Refetch data from server
      await refetch();
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Refresh failed:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const formatLastUpdate = (date) => {
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);

    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
  };

  return (
    <div className="min-h-screen bg-background transition-colors duration-300">
      <Header />

      <main className="pt-16">
        {loading ? (
          <div className="max-w-full mx-auto px-8 py-8">
            <LoadingSpinner />
          </div>
        ) : error ? (
          <div className="max-w-full mx-auto px-8 py-8">
            <ErrorDisplay error={error} onRetry={refetch} />
          </div>
        ) : (
          <div className="max-w-[1920px] mx-auto px-6 py-8">
            <div className="mb-8">
              <div className="bg-surface rounded-2xl shadow-sm dark:shadow-2xl border border-border p-8 transition-all duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 rtl:space-x-reverse">
                    <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 dark:from-blue-600 dark:to-indigo-700 rounded-2xl flex items-center justify-center shadow-lg dark:shadow-blue-500/20">
                      <Icon name="Users" size={32} color="#FFFFFF" />
                    </div>
                    <div>
                      <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">مرکز هوش مشتری</h1>
                      <p className="text-gray-600 dark:text-gray-300">تحلیل جامع رفتار و بینش‌های مشتریان</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-4 rtl:space-x-reverse">
                    <div className="flex items-center space-x-2 rtl:space-x-reverse text-sm text-text-secondary bg-background px-4 py-2 rounded-lg">
                      <Icon name="Clock" size={16} />
                      <span>آخرین بروزرسانی: {formatLastUpdate(lastUpdated)}</span>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={handleRefresh}
                      disabled={refreshing}
                      iconName={refreshing ? "Loader2" : "RefreshCw"}
                      className={`${refreshing ? "animate-spin" : ""} hover:bg-gray-100 dark:hover:bg-gray-700`}
                    >
                      {refreshing ? "در حال بروزرسانی..." : "بروزرسانی"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-8">
              <div className="bg-surface rounded-xl shadow-sm dark:shadow-2xl border border-border p-6 transition-all duration-300">
                <div className="flex items-center mb-4">
                  <Icon name="Filter" size={20} className="text-gray-600 dark:text-gray-300 ml-2" />
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">فیلترها و جستجو</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                  {/* Customer segment selector */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">بخش مشتری</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="Users" size={16} color="#A0AEC0" />
                      <select
                        value={selectedSegment}
                        onChange={(e) => setSelectedSegment(e.target.value)}
                        className="flex-1 bg-background text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary transition-colors duration-200"
                      >
                        {segments.map(segment => (
                          <option key={segment.key} value={segment.key}>{segment.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Lifecycle stage filter */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">مرحله چرخه حیات</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="RotateCcw" size={16} color="#A0AEC0" />
                      <select
                        value={selectedLifecycleStage}
                        onChange={(e) => setSelectedLifecycleStage(e.target.value)}
                        className="flex-1 bg-background text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary transition-colors duration-200"
                      >
                        {lifecycleStages.map(stage => (
                          <option key={stage.key} value={stage.key}>{stage.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Acquisition channel selector */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">کانال جذب</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="Globe" size={16} color="#A0AEC0" />
                      <select
                        value={selectedAcquisitionChannel}
                        onChange={(e) => setSelectedAcquisitionChannel(e.target.value)}
                        className="flex-1 bg-background text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary transition-colors duration-200"
                      >
                        {acquisitionChannels.map(channel => (
                          <option key={channel.key} value={channel.key}>{channel.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Timeframe selector */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">بازه زمانی</label>
                    <div className="flex items-center space-x-2 rtl:space-x-reverse">
                      <Icon name="Calendar" size={16} color="#A0AEC0" />
                      <select
                        value={selectedTimeframe}
                        onChange={(e) => setSelectedTimeframe(e.target.value)}
                        className="flex-1 bg-background text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary transition-colors duration-200"
                      >
                        {timeframes.map(timeframe => (
                          <option key={timeframe.key} value={timeframe.key}>{timeframe.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Search */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">جستجو</label>
                    <div className="relative">
                      <Icon name="Search" size={16} color="#A0AEC0" className="absolute left-3 top-1/2 transform -translate-y-1/2" />
                      <Input
                        type="search"
                        placeholder="جستجوی مشتریان..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 bg-background text-text-primary border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary transition-colors duration-200"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 px-2">شاخص‌های کلیدی</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                {metricsCards.map((metric, index) => (
                  <CustomerMetricsCard key={index} {...metric} />
                ))}
              </div>
            </div>

            {/* Main content grid */}
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 px-2">مسیر و بخش‌بندی مشتری</h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Customer journey flow - 2 cols */}
                <div className="lg:col-span-2">
                  <CustomerJourneyFlow journeyData={journeyData} />
                </div>

                {/* Right panel - 1 col */}
                <div className="lg:col-span-1 space-y-6">
                  {/* Customer segmentation chart */}
                  <CustomerSegmentChart data={segmentChartData} />

                  {/* Customer activity feed */}
                  <CustomerActivityFeed activities={recentActivities} />
                </div>
              </div>
            </div>

            {/* Customer behavior heatmap */}
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 px-2">نقشه حرارتی رفتار مشتری</h2>
              <CustomerBehaviorHeatmap heatmapData={heatmapData} />
            </div>

            {/* Advanced analytics grid */}
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 px-2">تحلیل‌های پیشرفته</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Predictive analytics */}
                <PredictiveAnalytics predictiveData={predictiveData} />

                {/* Cohort analysis */}
                <CohortAnalysis cohortData={cohortData} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default CustomerIntelligenceHub;
