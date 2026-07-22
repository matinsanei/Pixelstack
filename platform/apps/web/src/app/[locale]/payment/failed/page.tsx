"use client";

import React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import MainHeader from '@/shared/layout/Mainheader';
import Icon from '@/shared/ui/AppIcon';
import Button from '@/shared/ui/Button';

const errorMessages: Record<string, string> = {
  missing_tx_id: 'Transaction reference is missing. Please try again.',
  verification_error: 'Payment verification failed. Please try again.',
  user_cancelled: 'You cancelled the payment.',
  insufficient_funds: 'Insufficient funds. Please try another payment method.',
  network_error: 'Network error. Please check your connection and try again.',
};

export default function PaymentFailedPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reason = searchParams.get('reason') || '';
  const txId = searchParams.get('txId');

  const displayMessage = errorMessages[reason] || reason || 'Your payment could not be processed. Please try again.';

  return (
    <div className="min-h-screen bg-white dark:bg-[#101015] flex flex-col transition-colors duration-300">
      <MainHeader />
      <main className="flex-1 flex items-center justify-center px-4 pt-20 pb-12">
        <div className="max-w-lg w-full">
          {/* Animated error icon */}
          <div className="text-center mb-8">
            <div className="relative inline-flex">
              <div className="absolute inset-0 rounded-full bg-red-400/20 dark:bg-red-500/10 animate-pulse"></div>
              <div className="relative w-24 h-24 bg-gradient-to-br from-red-400 to-red-600 dark:from-red-500 dark:to-red-700 rounded-full flex items-center justify-center shadow-lg shadow-red-500/25 dark:shadow-red-500/10">
                <Icon name="X" className="w-12 h-12 text-white" strokeWidth={3} />
              </div>
            </div>
          </div>

          {/* Card */}
          <div className="bg-white dark:bg-[#1c1c22] border border-gray-200/80 dark:border-white/5 rounded-3xl p-8 shadow-xl shadow-gray-200/50 dark:shadow-2xl dark:shadow-black/20">
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white text-center mb-2">
              Payment Failed
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-center mb-8">
              {displayMessage}
            </p>

            {/* Error Details Card */}
            <div className="bg-red-50 dark:bg-red-900/10 border border-red-200/50 dark:border-red-500/10 rounded-2xl p-5 mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Icon name="AlertTriangle" className="w-4 h-4 text-red-600 dark:text-red-400" />
                <span className="text-sm font-semibold text-red-700 dark:text-red-300">Error Details</span>
              </div>
              <div className="space-y-2 text-sm">
                {txId && (
                  <div className="flex justify-between">
                    <span className="text-red-500 dark:text-red-400">Reference</span>
                    <span className="font-mono text-red-700 dark:text-red-300 text-xs">{txId.slice(0, 16)}...</span>
                  </div>
                )}
                {reason && (
                  <div className="flex justify-between">
                    <span className="text-red-500 dark:text-red-400">Error Code</span>
                    <span className="font-mono text-red-700 dark:text-red-300 text-xs uppercase">{reason}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-red-500 dark:text-red-400">Time</span>
                  <span className="text-red-700 dark:text-red-300">
                    {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            </div>

            {/* Info banner */}
            <div className="flex items-start gap-3 p-4 bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-xl mb-8">
              <Icon name="ShieldCheck" className="w-5 h-5 text-gray-400 dark:text-gray-500 mt-0.5 shrink-0" />
              <p className="text-sm text-gray-600 dark:text-gray-400">
                No money has been charged from your account. You can safely try again.
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={() => router.push('/en/checkout/payment')}
                fullWidth
                className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/25 dark:shadow-purple-500/10 transition-all duration-200 hover:scale-[1.02] h-12 font-semibold"
              >
                <Icon name="RefreshCw" className="w-4 h-4 mr-2" />
                Try Again
              </Button>
              <Button
                onClick={() => router.push('/en/cart')}
                fullWidth
                variant="outline"
                className="rounded-xl border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-[#2a2a30] transition-all duration-200 h-12 font-semibold"
              >
                <Icon name="ArrowLeft" className="w-4 h-4 mr-2" />
                Back to Cart
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
