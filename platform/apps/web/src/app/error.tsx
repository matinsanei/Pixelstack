'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Button from '@/shared/ui/Button';
import Icon from '@/shared/ui/AppIcon';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an external monitoring or reporting service
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-white dark:bg-[#101015] p-4 transition-colors duration-300">
      {/* Enterprise-grade error card */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-2xl shadow-purple-500/10 dark:shadow-purple-500/10 rounded-2xl p-8 md:p-12 max-w-lg w-full text-center animate-in fade-in zoom-in duration-300">
        
        {/* Branded Icon Placeholder */}
        <div className="bg-purple-100 dark:bg-purple-900/20 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner border border-purple-200 dark:border-purple-900/30">
          <Icon name="XCircle" className="w-10 h-10 text-purple-600 dark:text-purple-400" />
        </div>

        {/* Title & Description */}
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Something went wrong
        </h1>
        <p className="text-gray-500 dark:text-gray-400 text-sm md:text-base mb-8 max-w-[32ch] mx-auto leading-relaxed">
          An unexpected error occurred. Please try again or return to the homepage.
        </p>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            onClick={reset}
            className="w-full sm:w-auto bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/30 transition-all duration-200 hover:scale-[1.02]"
            iconName="RefreshCw"
            iconPosition="right"
          >
            Try Again
          </Button>
          <Button
            as={Link}
            href="/"
            className="w-full sm:w-auto bg-gray-100 dark:bg-[#2a2a30] hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl transition-all duration-200"
            iconName="Home"
            iconPosition="right"
          >
            Back to Home
          </Button>
        </div>

        {/* Error Details (Development Only) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-8 text-left">
            <details className="bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-xl p-4 text-sm text-gray-700 dark:text-gray-300 open:ring-1 open:ring-purple-500/20">
              <summary className="cursor-pointer font-medium hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
                Error Details
              </summary>
              <pre className="mt-3 whitespace-pre-wrap bg-white dark:bg-[#101015] p-3 rounded-lg border border-gray-200 dark:border-white/5 text-xs text-gray-800 dark:text-gray-200 overflow-x-auto">
                {error.message}
              </pre>
              {error.digest && (
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-500 font-mono">
                  Error ID: {error.digest}
                </p>
              )}
            </details>
          </div>
        )}
      </div>
    </div>
  );
}