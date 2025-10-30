import React, { useState, useEffect, useMemo } from 'react';
import Header from '../../components/ui/Header';
import FinancialKPICard from './components/FinancialKPICard';
import ProfitLossChart from './components/ProfitLossChart';
import AccountsReceivableCard from './components/AccountsReceivableCard';
import CashFlowProjection from './components/CashFlowProjection';
import BudgetVarianceAlerts from './components/BudgetVarianceAlerts';
import TaxComplianceIndicator from './components/TaxComplianceIndicator';
import FinancialTable from './components/FinancialTable';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';
import { financialApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

// CSS برای اعمال فونت فارسی و اطمینان از اعداد انگلیسی
const styles = `
  @import url('https://cdn.jsdelivr.net/gh/rastikerdar/vazir-font@v30.1.0/dist/font-face.css');

  .persian-font {
    font-family: 'Vazir', sans-serif;
    direction: ltr;
    unicode-bidi: embed;
  }

  .persian-font * {
    font-family: 'Vazir', sans-serif !important;
  }

  .persian-number {
    font-family: 'Vazir', sans-serif;
    direction: ltr;
    unicode-bidi: plaintext;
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
    { value: 'yearly', label: 'سالانه' },
  ],
  departments: [
    { value: 'all', label: 'همه بخش‌ها' },
    { value: 'production', label: 'تولید' },
    { value: 'sales', label: 'فروش' },
    { value: 'marketing', label: 'بازاریابی' },
    { value: 'admin', label: 'اداری' },
  ],
  currencies: [
    { value: 'IRR', label: 'ریال' },
    { value: 'USD', label: 'دلار' },
    { value: 'EUR', label: 'یورو' },
  ],
  financialKPIs: [
    { title: 'کل درآمد', value: 2850000000, change: '+12.5%', changeType: 'positive', icon: 'TrendingUp', subtitle: 'ماه جاری' },
    { title: 'سود ناخالص', value: 1425000000, change: '+8.3%', changeType: 'positive', icon: 'DollarSign', subtitle: 'حاشیه 50%' },
    { title: 'هزینه‌های عملیاتی', value: 950000000, change: '+5.2%', changeType: 'negative', icon: 'TrendingDown', subtitle: 'کنترل هزینه' },
    { title: 'سود خالص', value: 475000000, change: '+15.7%', changeType: 'positive', icon: 'Target', subtitle: 'حاشیه 16.7%' },
    { title: 'جریان نقدی', value: 380000000, change: '+22.1%', changeType: 'positive', icon: 'Banknote', subtitle: 'موجودی نقد' },
  ],
  profitLossData: [
    { month: 'فروردین', revenue: 2200000000, expenses: 1650000000, profit: 550000000 },
    { month: 'اردیبهشت', revenue: 2400000000, expenses: 1800000000, profit: 600000000 },
    { month: 'خرداد', revenue: 2600000000, expenses: 1950000000, profit: 650000000 },
    { month: 'تیر', revenue: 2350000000, expenses: 1760000000, profit: 590000000 },
    { month: 'مرداد', revenue: 2750000000, expenses: 2060000000, profit: 690000000 },
    { month: 'شهریور', revenue: 2850000000, expenses: 2140000000, profit: 710000000 },
    { month: 'مهر', revenue: 2950000000, expenses: 2210000000, profit: 740000000 },
    { month: 'آبان', revenue: 3100000000, expenses: 2325000000, profit: 775000000 },
    { month: 'آذر', revenue: 2900000000, expenses: 2175000000, profit: 725000000 },
    { month: 'دی', revenue: 3200000000, expenses: 2400000000, profit: 800000000 },
    { month: 'بهمن', revenue: 3050000000, expenses: 2287500000, profit: 762500000 },
    { month: 'اسفند', revenue: 2850000000, expenses: 2137500000, profit: 712500000 },
  ],
  accountsReceivableData: [
    { period: '0-30 روز', amount: 450000000, count: 125, days: 15 },
    { period: '31-60 روز', amount: 280000000, count: 78, days: 45 },
    { period: '61-90 روز', amount: 150000000, count: 42, days: 75 },
    { period: 'بیش از 90 روز', amount: 95000000, count: 28, days: 120 },
  ],
  cashFlowData: [
    { month: 'مهر', inflow: 2800000000, outflow: 2100000000, balance: 700000000 },
    { month: 'آبان', inflow: 3100000000, outflow: 2300000000, balance: 800000000 },
    { month: 'آذر', inflow: 2900000000, outflow: 2200000000, balance: 700000000 },
    { month: 'دی', inflow: 3300000000, outflow: 2450000000, balance: 850000000 },
  ],
  budgetAlerts: [
    {
      category: 'هزینه‌های بازاریابی',
      description: 'هزینه‌های تبلیغات دیجیتال از بودجه مصوب فراتر رفته است',
      severity: 'high',
      budget: 180000000,
      actual: 225000000,
      variance: 45000000,
      variancePercent: 25,
      date: '2025-11-05',
    },
    {
      category: 'هزینه‌های پرسنل',
      description: 'پرداخت اضافه‌کار و پاداش عملکرد بالاتر از پیش‌بینی',
      severity: 'medium',
      budget: 850000000,
      actual: 920000000,
      variance: 70000000,
      variancePercent: 8.2,
      date: '2025-11-02',
    },
    {
      category: 'هزینه‌های حمل و نقل',
      description: 'افزایش قیمت سوخت و هزینه‌های لجستیک',
      severity: 'low',
      budget: 120000000,
      actual: 135000000,
      variance: 15000000,
      variancePercent: 12.5,
      date: '2025-10-31',
    },
  ],
  taxComplianceData: [
    {
      requirement: 'اظهارنامه مالیات بر ارزش افزوده',
      description: 'ارسال اظهارنامه ماهانه مالیات بر ارزش افزوده',
      status: 'compliant',
      dueDate: '2025-12-11',
    },
    {
      requirement: 'مالیات حقوق و دستمزد',
      description: 'کسر و واریز مالیات حقوق کارکنان',
      status: 'compliant',
      dueDate: '2025-12-06',
    },
    {
      requirement: 'مالیات عملکرد',
      description: 'پرداخت مالیات عملکرد فصلی',
      status: 'warning',
      dueDate: '2025-12-21',
    },
    {
      requirement: 'بیمه تامین اجتماعی',
      description: 'پرداخت حق بیمه کارکنان و کارفرما',
      status: 'compliant',
      dueDate: '2025-12-01',
    },
  ],
  financialTableData: [
    {
      category: 'فروش محصولات',
      type: 'revenue',
      currentPeriod: 2850000000,
      previousPeriod: 2535000000,
      change: 12.4,
      budget: 2700000000,
      subcategories: [
        { name: 'محصولات پلاستیکی', amount: 1710000000, change: 15.2 },
        { name: 'لوازم جانبی', amount: 855000000, change: 8.7 },
        { name: 'خدمات پس از فروش', amount: 285000000, change: 18.3 },
      ],
    },
    {
      category: 'بهای تمام شده کالای فروش رفته',
      type: 'expense',
      currentPeriod: 1425000000,
      previousPeriod: 1320000000,
      change: 8.0,
      budget: 1350000000,
      subcategories: [
        { name: 'مواد اولیه', amount: 997500000, change: 6.5 },
        { name: 'دستمزد مستقیم', amount: 285000000, change: 12.1 },
        { name: 'سربار تولید', amount: 142500000, change: 5.8 },
      ],
    },
    {
      category: 'هزینه‌های فروش و اداری',
      type: 'expense',
      currentPeriod: 950000000,
      previousPeriod: 890000000,
      change: 6.7,
      budget: 900000000,
      subcategories: [
        { name: 'حقوق و دستمزد', amount: 475000000, change: 8.2 },
        { name: 'بازاریابی و تبلیغات', amount: 190000000, change: 15.8 },
        { name: 'اجاره و امور اداری', amount: 142500000, change: 3.2 },
        { name: 'استهلاک', amount: 142500000, change: -2.1 },
      ],
    },
  ],
  chartTypes: [
    { type: 'line', icon: 'TrendingUp', title: 'نمودار خطی' },
    { type: 'bar', icon: 'BarChart3', title: 'نمودار ستونی' },
  ],
};

const FinancialPerformanceDashboard = () => {
  const { data: dashboardData, loading, error, refetch } = useDashboard(financialApi.getDashboard);
  
  const [selectedPeriod, setSelectedPeriod] = useState('monthly');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [currency, setCurrency] = useState('IRR');
  const [chartType, setChartType] = useState('line');
  const [refreshTime, setRefreshTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setRefreshTime(new Date());
      refetch();
    }, 60000);
    return () => clearInterval(interval);
  }, [refetch]);

  const memoizedData = useMemo(
    () => ({
      financialKPIs: dashboardData?.kpis || CONSTANTS.financialKPIs,
      profitLossData: dashboardData?.profitMargin || CONSTANTS.profitLossData,
      accountsReceivableData: dashboardData?.receivables || CONSTANTS.accountsReceivableData,
      cashFlowData: dashboardData?.cashFlow || CONSTANTS.cashFlowData,
      budgetAlerts: dashboardData?.budgetAlerts || CONSTANTS.budgetAlerts,
      taxComplianceData: dashboardData?.taxCompliance || CONSTANTS.taxComplianceData,
      financialTableData: dashboardData?.transactions || CONSTANTS.financialTableData,
    }),
    [dashboardData],
  );

  const handleRefresh = () => {
    setRefreshTime(new Date());
    refetch();
  };
  const handleExportReport = () => console.log('خروجی گزارش مالی...');

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-text-primary persian-font">
        <Header />
        <main className="pt-16">
          <LoadingSpinner />
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background text-text-primary persian-font">
        <Header />
        <main className="pt-16">
          <ErrorDisplay error={error} onRetry={refetch} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-text-primary persian-font">
      <Header />
      <main className="pt-16">
        <div className="max-w-7xl mx-auto px-8 py-8">
          {/* Dashboard Header */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-8">
            <div className="mb-4 lg:mb-0">
              <h1 className="text-3xl font-bold text-text-primary mb-2">داشبورد عملکرد مالی</h1>
              <p className="text-text-secondary">تحلیل جامع عملکرد مالی و انطباق</p>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-4 sm:space-y-0 sm:space-x-4">
              {[
                { icon: 'Calendar', value: selectedPeriod, onChange: setSelectedPeriod, options: CONSTANTS.periods },
                { icon: 'Building', value: selectedDepartment, onChange: setSelectedDepartment, options: CONSTANTS.departments },
                { icon: 'DollarSign', value: currency, onChange: setCurrency, options: CONSTANTS.currencies },
              ].map(({ icon, value, onChange, options }, index) => (
                <div key={index} className="flex items-center space-x-2">
                  <Icon name={icon} size={16} color="var(--color-text-secondary)" />
                  <select
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="bg-surface border border-border rounded-lg px-3 py-2 text-sm text-text-primary persian-font focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {options.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <div className="flex items-center space-x-2">
                <Button variant="ghost" onClick={handleRefresh} iconName="RefreshCw" className="p-2" title="تازه‌سازی داده‌ها" />
                <Button variant="primary" onClick={handleExportReport} iconName="Download" iconPosition="right">
                  خروجی گزارش
                </Button>
              </div>
            </div>
          </div>

          {/* Financial KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            {memoizedData.financialKPIs.map((kpi, index) => (
              <FinancialKPICard key={index} {...kpi} currency={currency} className="persian-font" />
            ))}
          </div>

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
            <div className="lg:col-span-8">
              <div className="card p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                      <Icon name="BarChart3" size={20} color="var(--color-primary)" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-text-primary persian-font">تحلیل سود و زیان</h3>
                      <p className="text-sm text-text-secondary persian-font">روند ماهانه عملکرد مالی</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {CONSTANTS.chartTypes.map(({ type, icon, title }) => (
                      <Button
                        key={type}
                        variant={chartType === type ? 'primary' : 'ghost'}
                        onClick={() => setChartType(type)}
                        className="p-2"
                        title={title}
                      >
                        <Icon name={icon} size={16} />
                      </Button>
                    ))}
                  </div>
                </div>
                <ProfitLossChart data={memoizedData.profitLossData} chartType={chartType} currency={currency} />
              </div>
            </div>
            <div className="lg:col-span-4 space-y-6">
              <AccountsReceivableCard data={memoizedData.accountsReceivableData} currency={currency} className="persian-font" />
              <CashFlowProjection data={memoizedData.cashFlowData} currency={currency} className="persian-font" />
            </div>
          </div>

          {/* Secondary Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            <BudgetVarianceAlerts alerts={memoizedData.budgetAlerts} currency={currency} className="persian-font" />
            <TaxComplianceIndicator complianceData={memoizedData.taxComplianceData} currency={currency} className="persian-font" />
          </div>

          {/* Financial Table */}
          <div className="mb-8">
            <FinancialTable data={memoizedData.financialTableData} currency={currency} className="persian-font" />
          </div>

          {/* Footer Info */}
          <div className="flex flex-col sm:flex-row items-center justify-between p-6 bg-surface rounded-lg border border-border">
            <div className="flex items-center space-x-3 mb-4 sm:mb-0">
              <div className="w-2 h-2 bg-success rounded-full animate-pulse-subtle" />
              <span className="text-sm text-text-secondary persian-font persian-number">
                آخرین به‌روزرسانی: {refreshTime.toLocaleTimeString('fa-IR', { numberingSystem: 'latn', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
            <div className="flex items-center space-x-4 text-sm text-text-muted persian-font">
              <span>داده‌ها هر ساعت به‌روزرسانی می‌شوند</span>
              <span>•</span>
              <span>منطبق با مقررات مالیاتی</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default FinancialPerformanceDashboard; 