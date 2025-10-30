
  import React, { useState, useEffect, useMemo } from 'react';
  import Header from '../../components/ui/Header';
  import KPICard from './components/KPICard';
  import RevenueChart from './components/RevenueChart';
  import PerformanceAlerts from './components/PerformanceAlerts';
  import TopProductsChart from './components/TopProductsChart';
  import CustomerSegmentChart from './components/CustomerSegmentChart';
  import ComparativeMetricsTable from './components/ComparativeMetricsTable';
  import Icon from '../../components/AppIcon';
  import Button from '../../components/ui/Button';
  import { executiveApi } from '../../services/adminApi';
  import { useDashboard } from '../../hooks/useAdminApi';
  import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

  // CSS برای اعمال فونت استعداد و کنترل نمایش اعداد
  const styles = `
    .persian-font {
      font-family: 'Estedad', sans-serif;
      direction: ltr;
      unicode-bidi: embed;
    }

    .persian-font * {
      font-family: 'Estedad', sans-serif !important;
    }

    .persian-number {
      font-family: 'Estedad', sans-serif;
      direction: ltr;
      unicode-bidi: plaintext;
    }

    .number-fit {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 100%;
    }
  `;

  // اضافه کردن استایل به سند
  const styleSheet = document.createElement('style');
  styleSheet.textContent = styles;
  document.head.appendChild(styleSheet);

  const CONSTANTS = {
    periods: [
      { value: 'daily', label: 'روزانه' },
      { value: 'weekly', label: 'هفتگی' },
      { value: 'monthly', label: 'ماهانه' },
      { value: 'quarterly', label: 'فصلی' },
    ],
    currencies: [
      { value: 'IRR', label: 'ریال' },
      { value: 'USD', label: 'دلار' },
    ],
    calendars: [
      { value: 'persian', label: 'شمسی' },
      { value: 'gregorian', label: 'میلادی' },
    ],
    kpiData: [
      {
        title: 'کل درآمد',
        value: 2450000000,
        change: 12.5,
        changeType: 'positive',
        icon: 'DollarSign',
        currency: 'IRR',
        trend: [45, 52, 48, 61, 55, 67, 73, 69, 76, 82, 88, 95],
      },
      {
        title: 'حجم سفارش',
        value: 15847,
        change: 8.3,
        changeType: 'positive',
        icon: 'ShoppingCart',
        trend: [120, 135, 128, 145, 142, 158, 165, 162, 178, 185, 192, 205],
      },
      {
        title: 'حاشیه سود',
        value: 23.4,
        change: -2.1,
        changeType: 'negative',
        icon: 'TrendingUp',
        suffix: '%',
        trend: [28, 26, 29, 25, 27, 24, 23, 25, 22, 24, 23, 23],
      },
      {
        title: 'هزینه جذب مشتری',
        value: 125000,
        change: -5.7,
        changeType: 'positive',
        icon: 'Users',
        currency: 'IRR',
        trend: [150, 145, 140, 135, 130, 128, 125, 127, 124, 126, 125, 125],
      },
      {
        title: 'گردش موجودی',
        value: 6.8,
        change: 15.2,
        changeType: 'positive',
        icon: 'Package',
        suffix: 'x',
        trend: [5.2, 5.5, 5.8, 6.1, 6.3, 6.5, 6.7, 6.6, 6.8, 6.9, 6.8, 6.8],
      },
      {
        title: 'رضایت مشتری',
        value: 4.7,
        change: 3.2,
        changeType: 'positive',
        icon: 'Star',
        suffix: '/5',
        trend: [4.2, 4.3, 4.4, 4.5, 4.6, 4.6, 4.7, 4.7, 4.7, 4.8, 4.7, 4.7],
      },
    ],
    revenueData: [
      { date: 'فروردین', revenue: 1800000000, forecast: null },
      { date: 'اردیبهشت', revenue: 1950000000, forecast: null },
      { date: 'خرداد', revenue: 2100000000, forecast: null },
      { date: 'تیر', revenue: 2250000000, forecast: null },
      { date: 'مرداد', revenue: 2400000000, forecast: null },
      { date: 'شهریور', revenue: 2450000000, forecast: null },
      { date: 'مهر', revenue: null, forecast: 2600000000 },
      { date: 'آبان', revenue: null, forecast: 2750000000 },
      { date: 'آذر', revenue: null, forecast: 2900000000 },
      { date: 'دی', revenue: null, forecast: 3050000000 },
      { date: 'بهمن', revenue: null, forecast: 3200000000 },
      { date: 'اسفند', revenue: null, forecast: 3350000000 },
    ],
    alertsData: [
      {
        id: 1,
        type: 'critical',
        title: 'هشدار کمبود موجودی',
        message: 'چندین محصول با موجودی پایین نیاز به توجه فوری دارند.',
        timestamp: new Date('2025-07-12T18:48:00'),
        metric: { current: '15 محصول', threshold: '< 20 واحد' },
      },
      {
        id: 2,
        type: 'warning',
        title: 'تاخیر در پردازش پرداخت',
        message: 'زمان پردازش پرداخت‌ها بیشتر از حد معمول است. نظارت دقیق کنید.',
        timestamp: new Date('2025-07-12T18:38:00'),
        metric: { current: '45 ثانیه', threshold: '< 30 ثانیه' },
      },
      {
        id: 3,
        type: 'info',
        title: 'عملکرد کمپین بازاریابی',
        message: 'کمپین تابستانه 20% بالاتر از اهداف پیش‌بینی‌شده عمل کرده است.',
        timestamp: new Date('2025-07-12T18:23:00'),
        metric: { current: '120% هدف', threshold: '> 100%' },
      },
    ],
    topProductsData: [
      { id: 1, name: 'ظروف پلاستیکی', category: 'انبارداری', sales: 450000000, units: 2500 },
      { id: 2, name: 'بسته‌بندی مواد غذایی', category: 'بسته‌بندی', sales: 380000000, units: 1800 },
      { id: 3, name: 'لوله‌های صنعتی', category: 'صنعتی', sales: 320000000, units: 950 },
      { id: 4, name: 'لوازم خانگی', category: 'مصرفی', sales: 280000000, units: 3200 },
      { id: 5, name: 'تجهیزات پزشکی', category: 'بهداشتی', sales: 250000000, units: 1200 },
    ],
    customerSegmentData: [
      { name: 'سازمانی', value: 450, percentage: 25, revenue: 1200000000 },
      { name: 'کسب‌وکار کوچک', value: 720, percentage: 40, revenue: 800000000 },
      { name: 'فردی', value: 540, percentage: 30, revenue: 350000000 },
      { name: 'دولتی', value: 90, percentage: 5, revenue: 100000000 },
    ],
    comparativeMetricsData: [
      {
        id: 1,
        area: 'عملکرد فروش',
        description: 'کل درآمد فروش',
        icon: 'TrendingUp',
        current: 2450000000,
        previous: 2180000000,
        change: 12.4,
        type: 'currency',
        status: 'عالی',
      },
      {
        id: 2,
        area: 'جذب مشتری',
        description: 'مشتریان جدید جذب‌شده',
        icon: 'UserPlus',
        current: 1250,
        previous: 1180,
        change: 5.9,
        type: 'number',
        status: 'خوب',
      },
      {
        id: 3,
        area: 'تکمیل سفارش',
        description: 'میانگین زمان تکمیل',
        icon: 'Clock',
        current: 2.3,
        previous: 2.8,
        change: -17.9,
        type: 'number',
        status: 'عالی',
      },
      {
        id: 4,
        area: 'نرخ بازگشت',
        description: 'درصد بازگشت محصول',
        icon: 'RotateCcw',
        current: 3.2,
        previous: 2.8,
        change: 14.3,
        type: 'percentage',
        status: 'هشدار',
      },
      {
        id: 5,
        area: 'پشتیبانی مشتری',
        description: 'میانگین زمان پاسخگویی',
        icon: 'MessageCircle',
        current: 4.5,
        previous: 6.2,
        change: -27.4,
        type: 'number',
        status: 'عالی',
      },
      {
        id: 6,
        area: 'کارایی موجودی',
        description: 'نرخ گردش موجودی',
        icon: 'Package',
        current: 6.8,
        previous: 5.9,
        change: 15.3,
        type: 'number',
        status: 'خوب',
      },
    ],
  };

  // تابع برای فرمت اعداد بزرگ
  const formatNumber = (value, type = 'number') => {
    if (type === 'currency') {
      if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
      if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
      return value.toLocaleString('en-US');
    }
    return value.toLocaleString('en-US');
  };

  const ExecutiveOverviewDashboard = () => {
    // 🔌 اتصال به API
    const { data: dashboardData, loading, error, refetch } = useDashboard(executiveApi.getDashboard);
    
    const [dateRange, setDateRange] = useState('monthly');
    const [currency, setCurrency] = useState('IRR');
    const [calendarType, setCalendarType] = useState('persian');
    const [lastRefresh, setLastRefresh] = useState(new Date());

    // 📊 استخراج data از API
    const memoizedData = useMemo(
      () => ({
        kpiData: dashboardData?.kpis || CONSTANTS.kpiData,
        revenueData: dashboardData?.revenueBreakdown || CONSTANTS.revenueData,
        alertsData: dashboardData?.alerts || CONSTANTS.alertsData,
        topProductsData: dashboardData?.topPerformers || CONSTANTS.topProductsData,
        customerSegmentData: CONSTANTS.customerSegmentData,
        comparativeMetricsData: dashboardData?.comparative || CONSTANTS.comparativeMetricsData,
      }),
      [dashboardData],
    );

    useEffect(() => {
      const interval = setInterval(() => {
        setLastRefresh(new Date());
        refetch(); // Refresh data
      }, 900000); // هر 15 دقیقه
      return () => clearInterval(interval);
    }, [refetch]);

    const handleRefresh = () => {
      setLastRefresh(new Date());
      refetch();
    };
    const handleExportPDF = () => console.log('خروجی داشبورد به PDF...');

    const formatLastUpdate = (date) => {
      const diff = Math.floor((new Date() - date) / 1000);
      if (diff < 60) return `${diff} ثانیه پیش`;
      if (diff < 3600) return `${Math.floor(diff / 60)} دقیقه پیش`;
      return `${Math.floor(diff / 3600)} ساعت پیش`;
    };

    // ⏳ Loading State
    if (loading) {
      return (
        <div className="min-h-screen bg-background">
          <Header />
          <main className="pt-16">
            <div className="max-w-[1600px] mx-auto px-6 py-8">
              <LoadingSpinner message="در حال بارگذاری داشبورد مدیریتی..." size="lg" />
            </div>
          </main>
        </div>
      );
    }

    // ❌ Error State  
    if (error) {
      return (
        <div className="min-h-screen bg-background">
          <Header />
          <main className="pt-16">
            <div className="max-w-[1600px] mx-auto px-6 py-8">
              <ErrorDisplay error={error} onRetry={refetch} />
            </div>
          </main>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-background persian-font">
        <Header />
        <main className="pt-16">
          <div className="max-w-7xl mx-auto px-8 py-8">
            {/* Header Section */}
            <div className="mb-8">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
                <div>
                  <h1 className="text-3xl font-bold text-text-primary mb-2 persian-font">
                    داشبورد مرور اجرایی
                  </h1>
                  <p className="text-text-secondary persian-font">
                    هوش تجاری جامع برای تصمیم‌گیری استراتژیک
                  </p>
                </div>
                <div className="flex items-center space-x-4 mt-4 lg:mt-0">
                  <div className="flex items-center space-x-2 text-sm text-text-muted persian-font persian-number">
                    <Icon name="Clock" size={16} />
                    <span>آخرین به‌روزرسانی: {formatLastUpdate(lastRefresh)}</span>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={handleRefresh}
                    iconName="RefreshCw"
                    iconSize={16}
                  >
                    تازه‌سازی
                  </Button>
                  <Button
                    variant="primary"
                    onClick={handleExportPDF}
                    iconName="Download"
                    iconSize={16}
                  >
                    خروجی PDF
                  </Button>
                </div>
              </div>

              {/* Global Controls */}
              <div className="flex flex-wrap items-center gap-4 p-4 bg-surface rounded-lg border border-border">
                {[
                  { icon: 'Calendar', value: dateRange, onChange: setDateRange, options: CONSTANTS.periods, label: 'دوره زمانی' },
                  { icon: 'DollarSign', value: currency, onChange: setCurrency, options: CONSTANTS.currencies, label: 'واحد پول' },
                  { icon: 'Calendar', value: calendarType, onChange: setCalendarType, options: CONSTANTS.calendars, label: 'تقویم' },
                ].map(({ icon, value, onChange, options, label }, index) => (
                  <div key={index} className="flex items-center space-x-2">
                    <Icon name={icon} size={16} color="var(--color-text-secondary)" />
                    <label className="text-sm text-text-secondary persian-font">{label}:</label>
                    <select
                      value={value}
                      onChange={(e) => onChange(e.target.value)}
                      className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500 persian-font"
                    >
                      {options.map(({ value, label }) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* KPI Cards Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
              {memoizedData.kpiData.map((kpi, index) => (
                <KPICard
                  key={index}
                  title={kpi.title}
                  value={formatNumber(kpi.value, kpi.currency ? 'currency' : 'number')}
                  change={kpi.change}
                  changeType={kpi.changeType}
                  icon={kpi.icon}
                  currency={kpi.currency}
                  suffix={kpi.suffix}
                  trend={kpi.trend}
                  className="persian-font persian-number number-fit"
                />
              ))}
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 mb-8">
              <div className="xl:col-span-8">
                <RevenueChart
                  data={memoizedData.revenueData}
                  currency={currency}
                  period={dateRange}
                  className="persian-font persian-number number-fit"
                />
              </div>
              <div className="xl:col-span-4 space-y-6">
                <PerformanceAlerts alerts={memoizedData.alertsData} className="persian-font persian-number" />
                <TopProductsChart
                  data={memoizedData.topProductsData}
                  currency={currency}
                  className="persian-font persian-number number-fit"
                />
              </div>
            </div>

            {/* Secondary Content Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 mb-8">
              <div className="xl:col-span-4">
                <CustomerSegmentChart data={memoizedData.customerSegmentData} className="persian-font persian-number number-fit" />
              </div>
              <div className="xl:col-span-8">
                <ComparativeMetricsTable
                  data={memoizedData.comparativeMetricsData}
                  currency={currency}
                  className="persian-font persian-number number-fit"
                />
              </div>
            </div>

            {/* Footer Section */}
            <div className="mt-12 pt-8 border-t border-border">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                <div className="text-sm text-text-muted persian-font mb-4 md:mb-0">
                  <p>© 1404 مرکز فرماندهی IgniteStack. تمامی حقوق محفوظ است.</p>
                  <p>داده‌ها هر 15 دقیقه به‌روزرسانی می‌شوند</p>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2 persian-font persian-number">
                    <div className="w-2 h-2 bg-success rounded-full animate-pulse-subtle"></div>
                    <span className="text-sm text-text-muted">وضعیت سیستم: عملیاتی</span>
                  </div>
                  <Button variant="ghost" size="sm">
                    <Icon name="HelpCircle" size={16} className="mr-2" />
                    راهنما
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  };

  export default ExecutiveOverviewDashboard;
