'use client';

import { useEffect } from 'react';
import Icon from '@/components/AppIcon';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to the console or an external error monitoring service
    console.error('Global error:', error);
  }, [error]);

  return (
    <html dir="rtl" lang="fa">
      <body>
        <div className="min-h-screen flex flex-col items-center justify-center bg-error-50 px-6">
          <Icon name="AlertOctagon" className="w-24 h-24 text-error-500 mb-8" />
          <h1 className="text-4xl font-bold text-error-900 mb-4">
            System Error
          </h1>
          <p className="text-error-600 mb-8 text-center max-w-md">
            An unexpected system error has occurred. Please refresh the page or try again.
          </p>
          <button
            onClick={reset}
            className="px-6 py-3 bg-error-600 text-white rounded-lg hover:bg-error-700 transition-colors duration-200 flex items-center gap-2"
          >
            <Icon name="RefreshCw" className="w-5 h-5" />
            Retry
          </button>

          {process.env.NODE_ENV === 'development' && (
            <div className="mt-8 p-4 bg-white rounded-lg shadow max-w-2xl w-full">
              <details className="text-sm">
                <summary className="cursor-pointer text-error-800 font-medium">
                  Error Details (Development Environment)
                </summary>
                <pre className="mt-2 p-4 bg-error-50 rounded text-error-900 overflow-auto">
                  {error.message}
                  {'\n'}
                  {error.stack}
                </pre>
              </details>
            </div>
          )}
        </div>
      </body>
    </html>
  );
}
