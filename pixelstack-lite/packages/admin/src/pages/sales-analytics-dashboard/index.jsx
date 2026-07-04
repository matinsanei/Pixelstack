import React, { useState, useEffect, useMemo } from 'react';
import Header from '../../components/ui/Header';
import Footer from '../../components/ui/Footer';
import SalesKPICard from './components/SalesKPICard';
import RevenueChart from './components/RevenueChart';
import SalesFunnelChart from './components/SalesFunnelChart';
import FilterPanel from './components/FilterPanel';
import AdvancedFilters from './components/AdvancedFilters';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';
import { salesApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

const SalesAnalyticsDashboard = () => {
  // Fetch dashboard data from API
  // Fetch dashboard data from API
  console.log('📊 Sales Analytics - Calling API...');
  const { data: dashboardData, loading, error, refetch } = useDashboard(salesApi.getDashboard);
  console.log('📈 Sales Dashboard Data:', { dashboardData, loading, error });

  const [activeFilters, setActiveFilters] = useState({
    dateRange: '30d',
    categories: [],
    channels: [],
    regions: [],
    segments: [],
    comparison: 'mom'
  });
  const [selectedSegment, setSelectedSegment] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);
  const [savedViews, setSavedViews] = useState([]);

  // Extract data from API response with proper field mapping
  const kpiData = Array.isArray(dashboardData?.kpis)
    ? dashboardData.kpis.map(kpi => ({
        label: kpi.label,
        value: kpi.value || 0,
        change: kpi.change || 0,
        trend: kpi.trend || 'stable',
        target: kpi.target,
        unit: kpi.unit
      }))
    : [];
  
  const revenueData = Array.isArray(dashboardData?.revenue) && dashboardData.revenue.length > 0
    ? dashboardData.revenue
    : [
        { date: '2026-01-01', revenue: 125000000, target: 120000000 },
        { date: '2026-01-08', revenue: 145000000, target: 130000000 },
        { date: '2026-01-15', revenue: 132000000, target: 135000000 },
        { date: '2026-01-22', revenue: 158000000, target: 140000000 },
        { date: '2026-01-29', revenue: 172000000, target: 150000000 },
        { date: '2026-02-05', revenue: 165000000, target: 155000000 }
      ];
  
  const funnelData = Array.isArray(dashboardData?.funnel) && dashboardData.funnel.length > 0
    ? dashboardData.funnel
    : [
        { name: 'Visitors', value: 10000, dropOff: 0 },
        { name: 'Leads', value: 7500, dropOff: 2500 },
        { name: 'Cart', value: 4500, dropOff: 3000 },
        { name: 'Checkout', value: 3200, dropOff: 1300 },
        { name: 'Completed', value: 2800, dropOff: 400 }
      ];
  
  const topProducts = Array.isArray(dashboardData?.topProducts) && dashboardData.topProducts.length > 0
    ? dashboardData.topProducts
    : [
        { id: 1, name: 'Samsung Mobile Phone', sales: 245000000, units: 450, growth: 15.3 },
        { id: 2, name: 'Asus Laptop', sales: 198000000, units: 120, growth: 12.8 },
        { id: 3, name: 'Bluetooth Headphones', sales: 156000000, units: 890, growth: 8.5 },
        { id: 4, name: 'Mechanical Keyboard', sales: 134000000, units: 670, growth: 6.2 },
        { id: 5, name: 'Gaming Mouse', sales: 112000000, units: 1200, growth: 4.1 }
      ];
  
  const regionalPerformance = dashboardData?.regional || [];

  // Debug logging
  useEffect(() => {
    console.log('🔍 Sales Analytics Data Breakdown:');
    console.log('  KPIs:', kpiData);
    console.log('  Revenue:', revenueData);
    console.log('  Funnel:', funnelData);
    console.log('  Top Products:', topProducts);
    console.log('  Regional:', regionalPerformance);
  }, [dashboardData]);

  // Helper function to get appropriate icon for KPI
  const getKPIcon = (label) => {
    switch (label) {
      case 'کل فروش':
        return 'DollarSign';
      case 'تعداد سفارشات':
        return 'ShoppingCart';
      case 'میانگین ارزش سفارش':
        return 'TrendingUp';
      case 'نرخ تبدیل':
        return 'Target';
      default:
        return 'BarChart3';
    }
  };

  // Auto-refresh data every 10 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdated(new Date());
      refetch(); // Refetch data from API
    }, 600000); // 10 minutes

    return () => clearInterval(interval);
  }, [refetch]);

  const handleFiltersChange = (newFilters) => {
    setIsLoading(true);
    setActiveFilters(newFilters);

    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
    }, 1000);
  };

  const handleAdvancedFiltersApply = (advancedFilters) => {
    setIsLoading(true);
    console.log('Advanced filters applied:', advancedFilters);

    // Simulate API call
    setTimeout(() => {
      setIsLoading(false);
    }, 1500);
  };

  const handleChartDrillDown = (data) => {
    setSelectedSegment(data.period);
    console.log('Drill down to:', data);
  };

  const handleFunnelStageClick = (stage) => {
    console.log('Funnel stage clicked:', stage);
  };

  const saveCurrentView = () => {
    const viewName = prompt('Enter view name:');
    if (viewName) {
      const newView = {
        id: Date.now(),
        name: viewName,
        filters: activeFilters,
        createdAt: new Date()
      };
      setSavedViews([...savedViews, newView]);
    }
  };

  const loadSavedView = (view) => {
    setActiveFilters(view.filters);
    setSelectedSegment(null);
  };

  const exportData = () => {
    // Simulate data export
    const exportData = {
      kpis: kpiData,
      revenue: revenueData,
      funnel: funnelData,
      filters: activeFilters,
      exportedAt: new Date()
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-analytics-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const formatLastUpdated = () => {
    return lastUpdated.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />

      <main className="pt-16 flex-1 pb-8">
        <div className="max-w-[1600px] mx-auto px-6 py-8">
          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-text-primary mb-2">
                Sales Analytics Dashboard
              </h1>
              <p className="text-text-secondary font-medium">
                Revenue intelligence and sales performance tracking with interactive analytics capabilities
              </p>
            </div>

            <div className="flex items-center space-x-4 rtl:space-x-reverse mt-4 lg:mt-0">
              <div className="text-sm text-text-secondary font-medium">
                Last updated: {formatLastUpdated()}
              </div>

              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <AdvancedFilters
                  onFiltersApply={handleAdvancedFiltersApply}
                  onReset={() => handleFiltersChange({
                    dateRange: '30d',
                    categories: [],
                    channels: [],
                    regions: [],
                    segments: [],
                    comparison: 'mom'
                  })}
                />

                <Button
                  variant="outline"
                  onClick={saveCurrentView}
                  className="flex items-center space-x-2 rtl:space-x-reverse"
                >
                  <Icon name="Bookmark" size={16} />
                  <span>Save View</span>
                </Button>

                <Button
                  variant="outline"
                  onClick={exportData}
                  className="flex items-center space-x-2 rtl:space-x-reverse"
                >
                  <Icon name="Download" size={16} />
                  <span>Export</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Saved Views */}
          {savedViews.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <Icon name="Eye" size={16} color="var(--color-text-secondary)" />
                <span className="text-sm text-text-secondary">Saved views:</span>
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  {savedViews.map(view => (
                    <Button
                      key={view.id}
                      variant="ghost"
                      onClick={() => loadSavedView(view)}
                      className="text-xs px-3 py-1"
                    >
                      {view.name}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="py-12">
              <LoadingSpinner message="Loading sales dashboard..." size="lg" />
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <ErrorDisplay error={error} onRetry={refetch} />
          )}

          {/* Main Content - Only show when data is loaded */}
          {!loading && !error && dashboardData && (
            <>
              {/* Loading Overlay for filters */}
              {isLoading && (
                <div className="fixed inset-0 bg-background bg-opacity-50 backdrop-blur-sm z-50 flex items-center justify-center">
                  <div className="bg-surface rounded-lg p-6 flex items-center space-x-3 rtl:space-x-reverse">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                    <span className="text-text-primary">Loading data...</span>
                  </div>
                </div>
              )}

              {/* Main Content Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
                {/* Filter Panel - Left Sidebar */}
                <div className="lg:col-span-3 order-2 lg:order-1">
                  <FilterPanel
                    onFiltersChange={handleFiltersChange}
                    activeFilters={activeFilters}
                  />
                </div>

                {/* Main Analytics Area */}
                <div className="lg:col-span-9 order-1 lg:order-2 space-y-7">
                  {/* KPI Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
                    {kpiData.map((kpi, index) => (
                      <SalesKPICard
                        key={index}
                        title={kpi.label}
                        value={kpi.value}
                        change={kpi.change}
                        changeType={kpi.trend === 'up' ? 'positive' : kpi.trend === 'down' ? 'negative' : 'neutral'}
                        icon={getKPIcon(kpi.label)}
                        sparklineData={[]} // Empty for now, can be added later
                        benchmark={kpi.target}
                        unit={kpi.unit === 'تومان' ? 'currency' : kpi.unit === '%' ? 'percentage' : ''}
                      />
                    ))}
                  </div>

                  {/* Revenue Chart */}
                  <RevenueChart
                    data={revenueData}
                    onDrillDown={handleChartDrillDown}
                    selectedSegment={selectedSegment}
                  />

                  {/* Sales Funnel */}
                  <SalesFunnelChart
                    data={funnelData}
                    onStageClick={handleFunnelStageClick}
                  />

                  {/* Additional Analytics Cards */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Top Products */}
                    <div className="card p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-text-primary">Top Products</h3>
                        <Button variant="ghost" className="p-2">
                          <Icon name="MoreHorizontal" size={16} />
                        </Button>
                      </div>
                      <div className="space-y-4">
                        {topProducts.length > 0 ? topProducts.slice(0, 4).map((product, index) => (
                          <div key={index} className="flex items-center justify-between p-3 hover:bg-background rounded-lg transition-colors">
                            <div>
                              <div className="font-medium text-text-primary">{product.name || product.productName || product.title}</div>
                              <div className="text-sm text-text-secondary">
                                {new Intl.NumberFormat('en-US', {
                                  style: 'currency',
                                  currency: 'IRR',
                                  notation: 'compact'
                                }).format(product.sales || product.revenue || product.value || 0)}
                              </div>
                            </div>
                            <div className={`text-sm font-medium ${product.growth > 0 ? 'text-success' : 'text-error'}`}>
                              {product.growth > 0 ? '+' : ''}{product.growth || 0}%
                            </div>
                          </div>
                        )) : (
                          <div className="text-center py-4 text-text-secondary">
                            <Icon name="Package" size={24} className="mx-auto mb-2 opacity-50" />
                            <p>No data to display</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Regional Performance */}
                    <div className="card p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-text-primary">Regional Performance</h3>
                        <Button variant="ghost" className="p-2">
                          <Icon name="Map" size={16} />
                        </Button>
                      </div>
                      <div className="space-y-4">
                        {regionalPerformance.length > 0 ? regionalPerformance.slice(0, 5).map((region, index) => (
                          <div key={index} className="flex items-center justify-between">
                            <div className="flex items-center space-x-3 rtl:space-x-reverse">
                              <div className="w-3 h-3 bg-primary rounded-full" style={{ opacity: 1 - (index * 0.15) }}></div>
                              <span className="text-text-primary">{region.name || region.region || region.city}</span>
                            </div>
                            <div className="text-left rtl:text-right">
                              <div className="text-text-primary font-medium">{region.percentage || region.sales || 0}%</div>
                              <div className={`text-xs ${region.growth > 0 ? 'text-success' : 'text-error'}`}>
                                {region.growth > 0 ? '+' : ''}{region.growth || 0}%
                              </div>
                            </div>
                          </div>
                        )) : (
                          <div className="text-center py-4 text-text-secondary">
                            <Icon name="Map" size={24} className="mx-auto mb-2 opacity-50" />
                            <p>Regional performance data not available</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default SalesAnalyticsDashboard;