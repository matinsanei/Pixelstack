import React from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

/**
 * Loading Spinner Component
 */
export function LoadingSpinner({ message = 'در حال بارگذاری...', size = 'md' }) {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-10 h-10',
    lg: 'w-16 h-16',
  };

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Loader2 className={`${sizeClasses[size]} text-blue-600 animate-spin`} />
      <p className="mt-4 text-slate-600 text-sm font-medium">{message}</p>
    </div>
  );
}

/**
 * Error Display Component
 */
export function ErrorDisplay({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      <div className="bg-red-50 border-2 border-red-200 rounded-lg p-6 max-w-md w-full">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
              <span className="text-red-600 text-xl">⚠️</span>
            </div>
          </div>
          <div className="flex-1">
            <h3 className="text-red-800 font-semibold mb-1">خطا در دریافت اطلاعات</h3>
            <p className="text-red-700 text-sm mb-4">{error}</p>
            {onRetry && (
              <button
                onClick={onRetry}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
              >
                <RefreshCw className="w-4 h-4" />
                تلاش مجدد
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Empty State Component
 */
export function EmptyState({ message = 'اطلاعاتی یافت نشد', icon = '📭' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="text-6xl mb-4">{icon}</div>
      <p className="text-slate-500 text-sm font-medium">{message}</p>
    </div>
  );
}

/**
 * Dashboard Section Wrapper with Loading/Error handling
 */
export function DashboardSection({ loading, error, onRetry, children, minHeight = '200px' }) {
  if (loading) {
    return (
      <div style={{ minHeight }}>
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight }}>
        <ErrorDisplay error={error} onRetry={onRetry} />
      </div>
    );
  }

  return children;
}
