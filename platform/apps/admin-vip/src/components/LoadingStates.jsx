import React from 'react';
import { Loader2, RefreshCw, AlertTriangle, Inbox } from 'lucide-react';

/**
 * Loading Spinner Component
 */
export function LoadingSpinner({ message = 'Loading...', size = 'md' }) {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-10 h-10',
    lg: 'w-16 h-16',
  };

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Loader2 className={`${sizeClasses[size]} text-primary-600 animate-spin`} />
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
      <div className="bg-red-50 border border-red-200 rounded-xl p-8 max-w-md w-full shadow-sm dark:bg-red-900/20 dark:border-red-800">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0">
            <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center dark:bg-red-900/30">
              <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
            </div>
          </div>
          <div className="flex-1">
            <h3 className="text-red-900 font-semibold mb-2 text-lg">Unable to Load Data</h3>
            <p className="text-red-700 text-sm mb-6 leading-relaxed">{error}</p>
            {onRetry && (
              <button
                onClick={onRetry}
                className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-all duration-200 text-sm font-medium shadow-sm hover:shadow-md"
              >
                <RefreshCw className="w-4 h-4" />
                Try Again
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
export function EmptyState({ message = 'No data found', icon = Inbox }) {
  const IconComponent = icon;

  return (
    <div className="flex flex-col items-center justify-center py-16">
      <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-6">
        <IconComponent className="w-8 h-8 text-slate-400" />
      </div>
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
      <div style={{ minHeight }} className="flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ minHeight }} className="flex items-center justify-center">
        <ErrorDisplay error={error} onRetry={onRetry} />
      </div>
    );
  }

  return children;
}
