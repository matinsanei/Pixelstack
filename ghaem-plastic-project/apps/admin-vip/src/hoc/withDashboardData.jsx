import React from 'react';
import { useDashboard } from '../hooks/useAdminApi';
import { LoadingSpinner, ErrorDisplay } from '../components/LoadingStates';

/**
 * Higher Order Component to wrap dashboards
 * Automatically manages loading/error states
 * 
 * @param {Function} getDashboardApi - API function to fetch dashboard
 * @param {Function} DashboardComponent - Dashboard component
 * @param {Object} options - Additional options
 */
export function withDashboardData(getDashboardApi, DashboardComponent, options = {}) {
  return function DashboardWrapper(props) {
    const { data, loading, error, refetch } = useDashboard(getDashboardApi);

    // Loading State
    if (loading) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <LoadingSpinner 
            message={options.loadingMessage || 'Loading dashboard...'} 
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

    // Render dashboard with data
    return (
      <DashboardComponent 
        {...props} 
        dashboardData={data} 
        refetch={refetch}
      />
    );
  };
}
