import React from 'react';
import { useDashboard } from '../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../components/LoadingStates';

/**
 * Higher Order Component برای wrap کردن dashboardها
 * مدیریت خودکار loading/error states
 * 
 * @param {Function} getDashboardApi - تابع API برای دریافت dashboard
 * @param {Function} DashboardComponent - کامپوننت dashboard
 * @param {Object} options - تنظیمات اضافی
 */
export function withDashboardData(getDashboardApi, DashboardComponent, options = {}) {
  return function DashboardWrapper(props) {
    const { data, loading, error, refetch } = useDashboard(getDashboardApi);

    // Loading State
    if (loading) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <LoadingSpinner 
            message={options.loadingMessage || 'در حال بارگذاری داشبورد...'} 
            size="lg" 
          />
        </div>
      );
    }

    // Error State
    if (error) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <ErrorDisplay error={error} onRetry={refetch} />
        </div>
      );
    }

    // Render dashboard با data
    return (
      <DashboardComponent 
        {...props} 
        dashboardData={data} 
        refetch={refetch}
      />
    );
  };
}
