'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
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
    // Log the error to an error reporting service
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-background px-6 py-24 sm:py-32 lg:px-8">
      <div className="text-center">
        {/* Animated Error Icon */}
        <motion.div
          initial={{ rotate: -45, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          transition={{
            type: "spring",
            stiffness: 260,
            damping: 20
          }}
          className="flex justify-center"
        >
          <Icon name="XCircle" className="w-32 h-32 text-error-500" />
        </motion.div>

        {/* Error Content */}
        <motion.div
          initial={{ y: 50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-text-primary sm:text-4xl">
            متأسفانه مشکلی پیش آمده!
          </h1>
          <p className="mt-4 text-base leading-7 text-text-secondary max-w-[40ch] mx-auto">
            یک خطای غیرمنتظره رخ داده است. لطفاً دوباره تلاش کنید یا به صفحه اصلی بازگردید.
          </p>
          <div className="mt-8 flex items-center justify-center gap-x-6">
            <Button
              onClick={reset}
              variant="primary"
              className="transition-transform hover:scale-105"
              iconName="RefreshCw"
              iconPosition="right"
            >
              تلاش مجدد
            </Button>
            <Button
              as={Link}
              href="/"
              variant="outline"
              className="transition-transform hover:scale-105"
              iconName="Home"
              iconPosition="right"
            >
              صفحه اصلی
            </Button>
          </div>
        </motion.div>

        {/* Error Details (در محیط توسعه) */}
        {process.env.NODE_ENV === 'development' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="mt-8 text-left"
          >
            <details className="bg-error-50 rounded-lg p-4 text-sm text-error-900">
              <summary className="cursor-pointer font-medium">جزئیات خطا</summary>
              <pre className="mt-2 whitespace-pre-wrap">{error.message}</pre>
              {error.digest && (
                <p className="mt-2 text-xs text-error-700">Error ID: {error.digest}</p>
              )}
            </details>
          </motion.div>
        )}
      </div>
    </div>
  );
}
