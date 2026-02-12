
import React, { useState, useEffect, useCallback } from 'react';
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
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const CustomerIntelligenceHub = () => {
  const getCustomerDashboardFromWorpen = useCallback(async () => {
    const endpoint = '/api/admin/customer/dashboard';
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorMsg = `Worpen API Error: ${response.status} ${response.statusText}`;
      console.error('❌ API Response Error:', errorMsg);
      throw new Error(errorMsg);
    }

    const data = await response.json();
    
    if (!data.success) {
      const errorMsg = data.message || 'Worpen API call failed';
      console.error('❌ API Success Flag False:', errorMsg);
      throw new Error(errorMsg);
    }

    // Validate ALL required data exists - ALL OR NOTHING!
    const requiredFields = {
      'segments': Array.isArray(data.data?.segments), // Accept any array, even empty
      'segmentData': Array.isArray(data.data?.segmentData), // Accept any array, even empty
      'journeyData.nodes': Array.isArray(data.data?.journeyData?.nodes), // Accept any array, even empty
      'journeyData.edges': Array.isArray(data.data?.journeyData?.edges), // Accept any array, even empty
      'recentActivities': Array.isArray(data.data?.recentActivities), // Accept any array, even empty
      'heatmapData.week': data.data?.heatmapData?.week !== undefined, // Just check existence, not content
      'heatmapData.month': data.data?.heatmapData?.month !== undefined, // Just check existence, not content
      'heatmapData.quarter': data.data?.heatmapData?.quarter !== undefined, // Just check existence, not content
      'predictiveData': data.data?.predictiveData && typeof data.data.predictiveData === 'object', // Accept any object, even empty
      'cohortAnalysis': Array.isArray(data.data?.cohortAnalysis) // Accept any array, even empty
    };

    const missingFields = Object.entries(requiredFields)
      .filter(([_, isValid]) => !isValid)
      .map(([field]) => field);

    if (missingFields.length > 0) {
      console.error('❌ CRITICAL DATA VALIDATION ERROR - Missing or invalid fields:', missingFields);
      console.error('📋 Received data structure:', JSON.stringify(data.data, null, 2));
      throw new Error(`داده‌های ضروری موجود نیست یا معتبر نیست: ${missingFields.join(', ')}`);
    }

    console.log('✅ All data validated successfully');
    return data.data;
  }, []); // useCallback برای جلوگیری از re-render های غیرضروری

  // 🔌 Connect to API (حالا از تابع سفارشی خودمان استفاده می‌کنیم)
  const { data: dashboardData, loading, error, refetch } = useDashboard(getCustomerDashboardFromWorpen);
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
    <div className="min-h-screen bg-background">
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
          <div className="max-w-full mx-auto px-8 py-8">
          {/* Page header */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8 space-y-4 lg:space-y-0">
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                <div className="w-12 h-12 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
                  <Icon name="Users" size={24} color="#FFFFFF" />
                </div>
                <div>
                <h1 className="text-3xl font-bold text-text-primary font-heading">Customer Intelligence Hub</h1>
                <p className="text-text-secondary">Comprehensive customer analytics and behavioral insights</p>
                </div>
              </div>

              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                <div className="text-sm text-text-muted">
                  Last updated: {formatLastUpdate(lastUpdated)}
                </div>
                <Button
                  variant="ghost"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  iconName={refreshing ? "Loader2" : "RefreshCw"}
                  className={refreshing ? "animate-spin" : ""}
                >
                  {refreshing ? "Refreshing..." : "Refresh"}
                </Button>
              </div>
            </div>

          {/* Global controls */}
            <div className="grid grid-cols-1 lg:grid-cols-16 gap-6 mb-8">
              <div className="lg:col-span-16">
                <div className="card p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    {/* Customer segment selector */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-text-secondary">Customer Segment</label>
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <Icon name="Users" size={16} color="#A0AEC0" />
                        <select
                          value={selectedSegment}
                          onChange={(e) => setSelectedSegment(e.target.value)}
                          className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          {segments.map(segment => (
                            <option key={segment.key} value={segment.key}>{segment.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Lifecycle stage filter */}
                    <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Lifecycle Stage</label>
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <Icon name="RotateCcw" size={16} color="#A0AEC0" />
                        <select
                          value={selectedLifecycleStage}
                          onChange={(e) => setSelectedLifecycleStage(e.target.value)}
                          className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          {lifecycleStages.map(stage => (
                            <option key={stage.key} value={stage.key}>{stage.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Acquisition channel selector */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-text-secondary">Acquisition Channel</label>
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <Icon name="Globe" size={16} color="#A0AEC0" />
                        <select
                          value={selectedAcquisitionChannel}
                          onChange={(e) => setSelectedAcquisitionChannel(e.target.value)}
                          className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          {acquisitionChannels.map(channel => (
                            <option key={channel.key} value={channel.key}>{channel.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Timeframe selector */}
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-text-secondary">Timeframe</label>
                      <div className="flex items-center space-x-2 rtl:space-x-reverse">
                        <Icon name="Calendar" size={16} color="#A0AEC0" />
                        <select
                          value={selectedTimeframe}
                          onChange={(e) => setSelectedTimeframe(e.target.value)}
                          className="flex-1 bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          {timeframes.map(timeframe => (
                            <option key={timeframe.key} value={timeframe.key}>{timeframe.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Search */}
                    <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Search customers</label>
                    <div className="relative">
                      <Icon name="Search" size={16} color="#A0AEC0" className="absolute left-3 top-1/2 transform -translate-y-1/2" />
                      <Input
                        type="search"
                        placeholder="Search customers..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          {/* Key metrics section */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
              {metricsCards.map((metric, index) => (
                <CustomerMetricsCard key={index} {...metric} />
              ))}
            </div>

          {/* Main content grid */}
            <div className="grid grid-cols-1 lg:grid-cols-16 gap-6 mb-8">
            {/* Customer journey flow - 10 cols */}
            <div className="lg:col-span-10">
              <CustomerJourneyFlow journeyData={journeyData} />
            </div>

            {/* Right panel - 6 cols */}
              <div className="lg:col-span-6 space-y-6">
                {/* Customer segmentation chart */}
                <CustomerSegmentChart data={segmentChartData} />
                
                {/* Customer activity feed */}
                <CustomerActivityFeed activities={recentActivities} />
              </div>
            </div>

          {/* Customer behavior heatmap */}
          <div className="mb-8">
            <CustomerBehaviorHeatmap heatmapData={heatmapData} />
          </div>

          {/* Advanced analytics grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {/* Predictive analytics */}
              <PredictiveAnalytics predictiveData={predictiveData} />
              
              {/* Cohort analysis */}
              <CohortAnalysis cohortData={cohortData} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default CustomerIntelligenceHub;
