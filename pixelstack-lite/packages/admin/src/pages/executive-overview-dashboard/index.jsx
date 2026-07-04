import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import KPICard from './components/KPICard';
import RevenueChart from './components/RevenueChart';
import RevenueChartDocumentation from './components/RevenueChartDocumentation';
import PerformanceAlerts from './components/PerformanceAlerts';
import TopProductsChart from './components/TopProductsChart';
import CustomerSegmentChart from './components/CustomerSegmentChart';
import ComparativeMetricsTable from './components/ComparativeMetricsTable';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';
import { useAdminApi } from '../../hooks/useAdminApi';
import { executiveApi } from '../../services/adminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const ExecutiveOverviewDashboard = () => {
  // 🔌 Connect to Worpen API
  console.log('📊 Executive Overview - Calling API...');
  const { data: dashboardData, loading, error, refetch } = useAdminApi(executiveApi.getDashboard);
  console.log('📈 Executive Dashboard Data:', { dashboardData, loading, error });

  const [lastRefresh, setLastRefresh] = useState(new Date());

  // Extract data from API without fallbacks
  const memoizedData = useMemo(
    () => ({
      kpiData: Array.isArray(dashboardData?.kpis) && dashboardData.kpis.length > 0
        ? dashboardData.kpis.map(kpi => ({
          title: kpi.title,
          value: kpi.value || 0,
          change: kpi.change || 0,
          changeType: kpi.changeType || (kpi.change >= 0 ? 'positive' : 'negative'),
          trend: kpi.sparklineData || [],
          icon: kpi.icon || 'TrendingUp',
          currency: kpi.currency,
          suffix: kpi.suffix || ''
        }))
        : [],
      revenueData: Array.isArray(dashboardData?.revenue) && dashboardData.revenue.length > 0
        ? dashboardData.revenue
        : [],
      revenueBreakdownData: Array.isArray(dashboardData?.revenueBreakdown) && dashboardData.revenueBreakdown.length > 0
        ? dashboardData.revenueBreakdown
        : [],
      alertsData: Array.isArray(dashboardData?.alerts) && dashboardData.alerts.length > 0
        ? dashboardData.alerts
        : [],
      topProductsData: Array.isArray(dashboardData?.topPerformers) && dashboardData.topPerformers.length > 0
        ? dashboardData.topPerformers.map(product => ({
          id: product.id,
          name: product.name || product.productName || product.title,
          category: product.category || 'عمومی',
          sales: product.sales || product.revenue || product.value || 0,
          units: product.units || product.quantity || product.count || 0
        }))
        : [],
      customerSegmentData: Array.isArray(dashboardData?.customerSegments) && dashboardData.customerSegments.length > 0
        ? dashboardData.customerSegments.map(segment => ({
            name: segment.segment,
            value: segment.count || 0,
            revenue: segment.value || 0,
            percentage: segment.percentage || 0
          }))
        : [],
      comparativeMetricsData: Array.isArray(dashboardData?.comparative) && dashboardData.comparative.length > 0 ? dashboardData.comparative : [],
    }),
    [dashboardData],
  );

  // Debug logging
  useEffect(() => {
    console.log('🔍 Executive Overview Data Breakdown:');
    console.log('  KPIs:', memoizedData.kpiData);
    console.log('  Revenue:', memoizedData.revenueData);
    console.log('  Alerts:', memoizedData.alertsData);
    console.log('  Top Products:', memoizedData.topProductsData);
    console.log('  Customer Segments:', memoizedData.customerSegmentData);
    console.log('  Comparative:', memoizedData.comparativeMetricsData);
  }, [memoizedData]);

  // Auto-refresh every 15 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      setLastRefresh(new Date());
      refetch();
    }, 900000);
    return () => clearInterval(interval);
  }, [refetch]);

  const handleRefresh = () => {
    setLastRefresh(new Date());
    refetch();
  };

  const handleExportPDF = () => {
    console.log('Exporting dashboard to PDF...');
  };

  const formatLastUpdate = (date) => {
    const diff = Math.floor((new Date() - date) / 1000);
    if (diff < 60) return `${diff} seconds ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)} minutes ago`;
    return `${Math.floor(diff / 3600)} hours ago`;
  };

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <LoadingSpinner message="Loading Executive Dashboard..." size="lg" />
          </div>
        </main>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <ErrorDisplay error={error} onRetry={refetch} />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col transition-colors duration-300">
      <Header />

      <main className="pt-16 flex-1 pb-8">
        <div className="max-w-7xl mx-auto px-6 py-8">
          {/* Header Section */}
          <div className="mb-8">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
              <div>
                <h1 className="text-3xl font-bold text-text-primary mb-2">
                  Executive Overview
                </h1>
                <p className="text-text-secondary">
                  Comprehensive business intelligence for strategic decision making
                </p>
              </div>
              <div className="flex items-center space-x-4 mt-4 lg:mt-0">
                <div className="flex items-center space-x-2 text-sm text-slate-500">
                  <Icon name="Clock" size={16} />
                  <span>Last updated: {formatLastUpdate(lastRefresh)}</span>
                </div>
                <Button
                  variant="ghost"
                  onClick={handleRefresh}
                  iconName="RefreshCw"
                  iconSize={16}
                >
                  Refresh
                </Button>
                <Button
                  variant="primary"
                  onClick={handleExportPDF}
                  iconName="Download"
                  iconSize={16}
                >
                  Export PDF
                </Button>
              </div>
            </div>
          </div>

          {/* KPI Cards Section */}
          {memoizedData.kpiData.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
              {memoizedData.kpiData.map((kpi) => (
                <KPICard
                  key={kpi.id || kpi.title}
                  title={kpi.title}
                  value={kpi.value}
                  change={kpi.change}
                  changeType={kpi.changeType}
                  icon={kpi.icon}
                  currency={kpi.currency}
                  suffix={kpi.suffix}
                  trend={kpi.trend}
                />
              ))}
            </div>
          )}

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 mb-8">
            <div className="xl:col-span-8">
              <RevenueChart
                data={memoizedData.revenueData}
              />
              <div className="mt-6">
                <RevenueChartDocumentation />
              </div>
            </div>
            <div className="xl:col-span-4 space-y-6">
              <PerformanceAlerts alerts={memoizedData.alertsData} />
              <TopProductsChart
                data={memoizedData.topProductsData}
              />
            </div>
          </div>

          {/* Secondary Content Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 mb-8">
            <div className="xl:col-span-4">
              <CustomerSegmentChart data={memoizedData.customerSegmentData} />
            </div>
            <div className="xl:col-span-8">
              <ComparativeMetricsTable
                data={memoizedData.comparativeMetricsData}
              />
            </div>
          </div>

          {/* Footer Section */}
          <div className="mt-12 pt-8 border-t border-slate-200">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between">
              <div className="text-sm text-slate-500 mb-4 md:mb-0">
                <p>© 2026 PixelStack Enterprise Dashboard. All rights reserved.</p>
                <p>Data refreshes every 15 minutes</p>
              </div>
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-sm text-slate-500">System Status: Operational</span>
                </div>
                <Button variant="ghost" size="sm">
                  <Icon name="HelpCircle" size={16} className="mr-2" />
                  Help
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ExecutiveOverviewDashboard;
