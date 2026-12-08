/**
 * 
 */

import React, { useState } from 'react';
import Header from '../../components/ui/Header';
import { executiveApi } from '../../services/adminApi';
import { useDashboard } from '../../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../../components/LoadingStates';

// import YourComponents from './components/...'

const DashboardName = () => {
  const { data: dashboardData, loading, error, refetch } = useDashboard(executiveApi.getDashboard);

  const [filters, setFilters] = useState({});

  const kpiData = dashboardData?.kpis || [];
  const chartData = dashboardData?.chart || [];
  const tableData = dashboardData?.table || [];

  React.useEffect(() => {
    const interval = setInterval(() => {
      refetch();
    }, 600000);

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
