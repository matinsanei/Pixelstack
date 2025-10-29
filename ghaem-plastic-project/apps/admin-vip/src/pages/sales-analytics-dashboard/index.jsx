import React, { useState, useEffect, useMemo } from 'react';
import Header from '../../components/ui/Header';
import SalesKPICard from './components/SalesKPICard';
import RevenueChart from './components/RevenueChart';
import SalesFunnelChart from './components/SalesFunnelChart';
import FilterPanel from './components/FilterPanel';
import AdvancedFilters from './components/AdvancedFilters';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';

const SalesAnalyticsDashboard = () => {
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

  // Mock KPI data
  const kpiData = useMemo(() => [
    {
      title: 'کل درآمد',
      value: 2850000000,
      change: 12.5,
      changeType: 'positive',
      icon: 'DollarSign',
      sparklineData: [2100, 2300, 2150, 2400, 2600, 2850, 2750, 2850],
      benchmark: 3000000000,
      unit: 'currency'
    },
    {
      title: 'نرخ تبدیل',
      value: 3.8,
      change: -0.3,
      changeType: 'negative',
      icon: 'TrendingUp',
      sparklineData: [4.1, 3.9, 4.2, 3.7, 3.8, 3.6, 3.9, 3.8],
      benchmark: 4.2,
      unit: 'percentage'
    },
    {
      title: 'متوسط ارزش سفارش',
      value: 1250000,
      change: 8.2,
      changeType: 'positive',
      icon: 'ShoppingCart',
      sparklineData: [1100, 1150, 1200, 1180, 1220, 1250, 1230, 1250],
      benchmark: 1300000,
      unit: 'currency'
    },
    {
      title: 'سرعت فروش',
      value: 156,
      change: 15.7,
      changeType: 'positive',
      icon: 'Zap',
      sparklineData: [120, 135, 140, 145, 150, 156, 152, 156],
      benchmark: 180,
      unit: ''
    }
  ], []);

  // Mock revenue chart data
  const revenueData = useMemo(() => [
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
  ], []);

  // Mock funnel data
  const funnelData = useMemo(() => [
    { name: 'بازدیدکنندگان', value: 125000, previousValue: null },
    { name: 'علاقه‌مندان', value: 45000, previousValue: 125000, dropOff: 80000 },
    { name: 'سبد خرید', value: 18000, previousValue: 45000, dropOff: 27000 },
    { name: 'شروع پرداخت', value: 12000, previousValue: 18000, dropOff: 6000 },
    { name: 'خرید موفق', value: 8500, previousValue: 12000, dropOff: 3500 }
  ], []);

  // Auto-refresh data every 10 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdated(new Date());
    }, 600000); // 10 minutes

    return () => clearInterval(interval);
  }, []);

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
    const viewName = prompt('نام نما را وارد کنید:');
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
    return lastUpdated.toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-16">
        <div className="max-w-[1600px] mx-auto px-6 py-8">
          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 mb-2">
                داشبورد تحلیل فروش
              </h1>
              <p className="text-slate-600 font-medium">
                هوش درآمد و ردیابی عملکرد فروش با قابلیت‌های تحلیل تعاملی
              </p>
            </div>
            
            <div className="flex items-center space-x-4 rtl:space-x-reverse mt-4 lg:mt-0">
              <div className="text-sm text-slate-600 font-medium">
                آخرین به‌روزرسانی: {formatLastUpdated()}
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
                  <span>ذخیره نما</span>
                </Button>
                
                <Button
                  variant="outline"
                  onClick={exportData}
                  className="flex items-center space-x-2 rtl:space-x-reverse"
                >
                  <Icon name="Download" size={16} />
                  <span>خروجی</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Saved Views */}
          {savedViews.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center space-x-3 rtl:space-x-reverse">
                <Icon name="Eye" size={16} color="var(--color-text-secondary)" />
                <span className="text-sm text-text-secondary">نماهای ذخیره شده:</span>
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

          {/* Loading Overlay */}
          {isLoading && (
            <div className="fixed inset-0 bg-background bg-opacity-50 backdrop-blur-sm z-50 flex items-center justify-center">
              <div className="bg-surface rounded-lg p-6 flex items-center space-x-3 rtl:space-x-reverse">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                <span className="text-text-primary">در حال بارگذاری داده‌ها...</span>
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
                    title={kpi.title}
                    value={kpi.value}
                    change={kpi.change}
                    changeType={kpi.changeType}
                    icon={kpi.icon}
                    sparklineData={kpi.sparklineData}
                    benchmark={kpi.benchmark}
                    unit={kpi.unit}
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
                    <h3 className="text-lg font-semibold text-text-primary">محصولات پرفروش</h3>
                    <Button variant="ghost" className="p-2">
                      <Icon name="MoreHorizontal" size={16} />
                    </Button>
                  </div>
                  <div className="space-y-4">
                    {[
                      { name: 'گوشی هوشمند سامسونگ', sales: 1250000000, growth: 15.2 },
                      { name: 'لپ‌تاپ ایسوس', sales: 890000000, growth: 8.7 },
                      { name: 'هدفون بی‌سیم', sales: 650000000, growth: -2.1 },
                      { name: 'ساعت هوشمند', sales: 420000000, growth: 22.5 }
                    ].map((product, index) => (
                      <div key={index} className="flex items-center justify-between p-3 hover:bg-surface-700 rounded-lg transition-colors">
                        <div>
                          <div className="font-medium text-text-primary">{product.name}</div>
                          <div className="text-sm text-text-secondary">
                            {new Intl.NumberFormat('fa-IR', {
                              style: 'currency',
                              currency: 'IRR',
                              notation: 'compact'
                            }).format(product.sales)}
                          </div>
                        </div>
                        <div className={`text-sm font-medium ${product.growth > 0 ? 'text-success' : 'text-error'}`}>
                          {product.growth > 0 ? '+' : ''}{product.growth}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Regional Performance */}
                <div className="card p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-text-primary">عملکرد منطقه‌ای</h3>
                    <Button variant="ghost" className="p-2">
                      <Icon name="Map" size={16} />
                    </Button>
                  </div>
                  <div className="space-y-4">
                    {[
                      { region: 'تهران', sales: 45.2, growth: 12.3 },
                      { region: 'اصفهان', sales: 18.7, growth: 8.9 },
                      { region: 'مشهد', sales: 15.3, growth: 15.2 },
                      { region: 'شیراز', sales: 12.1, growth: 6.7 },
                      { region: 'سایر', sales: 8.7, growth: 4.2 }
                    ].map((region, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3 rtl:space-x-reverse">
                          <div className="w-3 h-3 bg-primary rounded-full" style={{ opacity: 1 - (index * 0.15) }}></div>
                          <span className="text-text-primary">{region.region}</span>
                        </div>
                        <div className="text-left rtl:text-right">
                          <div className="text-text-primary font-medium">{region.sales}%</div>
                          <div className={`text-xs ${region.growth > 0 ? 'text-success' : 'text-error'}`}>
                            {region.growth > 0 ? '+' : ''}{region.growth}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default SalesAnalyticsDashboard;