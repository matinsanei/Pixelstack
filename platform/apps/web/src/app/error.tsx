'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import Icon from '@/components/AppIcon';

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
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-background px-6 py-24 sm:py-32 lg:px-8">
      <div className="text-center">
        {/* Animated error icon */}
        <div className="flex justify-center opacity-0 animate-scale-in">
          <Icon name="XCircle" className="w-32 h-32 text-error-500" />
        </div>

        {/* Error content */}
        <div className="opacity-0 animate-fade-in animation-delay-200">
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
            Something went wrong
          </h1>
          <p className="mt-4 text-base leading-7 text-text-secondary max-w-[40ch] mx-auto">
            An unexpected error occurred. Please try again or return to the homepage.
          </p>
          <div className="mt-8 flex items-center justify-center gap-x-6">
            <Button
              onClick={reset}
              variant="primary"
              className="transition-transform hover:scale-105 active:scale-95"
              iconName="RefreshCw"
              iconPosition="right"
            >
              Try Again
            </Button>
            <Button
              as={Link}
              href="/"
              variant="outline"
              className="transition-transform hover:scale-105 active:scale-95"
              iconName="Home"
              iconPosition="right"
            >
              Back to Home
            </Button>
          </div>
        </div>

        {/* Error details (development environment only) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-8 text-left opacity-0 animate-fade-in animation-delay-400">
            <details className="bg-error-50 rounded-lg p-4 text-sm text-error-900">
              <summary className="cursor-pointer font-medium">Error Details</summary>
              <pre className="mt-2 whitespace-pre-wrap">{error.message}</pre>
              {error.digest && (
                <p className="mt-2 text-xs text-error-700">Error ID: {error.digest}</p>
              )}
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
