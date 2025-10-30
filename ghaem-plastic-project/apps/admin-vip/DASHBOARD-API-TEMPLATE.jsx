/**
 * نمونه Template برای اتصال سریع Dashboardها به API
 * 
 * استفاده:
 * 1. این فایل رو کپی کن
 * 2. نام dashboard و API رو عوض کن
 * 3. import ها رو تنظیم کن
 * 4. useMemo mock data رو حذف کن و از dashboardData استفاده کن
 */

import React, { useState } from 'react';
import Header from '../../components/ui/Header';
import { executiveApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

// Import کامپوننت‌های dashboard
// import YourComponents from './components/...'

const DashboardName = () => {
  // 🔌 اتصال به API - تنها چیزی که نیاز داری!
  const { data: dashboardData, loading, error, refetch } = useDashboard(executiveApi.getDashboard);

  // State های local dashboard (filters, etc.)
  const [filters, setFilters] = useState({});

  // 📊 استخراج data از API response
  const kpiData = dashboardData?.kpis || [];
  const chartData = dashboardData?.chart || [];
  const tableData = dashboardData?.table || [];
  // ... سایر dataها

  // 🔄 Auto-refresh (اختیاری)
  React.useEffect(() => {
    const interval = setInterval(() => {
      refetch();
    }, 600000); // 10 دقیقه

    return () => clearInterval(interval);
  }, [refetch]);

  // ⏳ Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="pt-16">
          <div className="max-w-[1600px] mx-auto px-6 py-8">
            <LoadingSpinner message="در حال بارگذاری داشبورد..." size="lg" />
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

  // ✅ Main Render
  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="pt-16">
        <div className="max-w-[1600px] mx-auto px-6 py-8">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-900 mb-2">
              عنوان Dashboard
            </h1>
            <p className="text-slate-600">
              توضیحات
            </p>
          </div>

          {/* Content - استفاده از data از API */}
          <div className="space-y-6">
            {/* KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {kpiData.map((kpi, index) => (
                <KPICard key={index} {...kpi} />
              ))}
            </div>

            {/* Charts */}
            <YourChart data={chartData} />

            {/* Tables */}
            <YourTable data={tableData} />
          </div>
        </div>
      </main>
    </div>
  );
};

export default DashboardName;
