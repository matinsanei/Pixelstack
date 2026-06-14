// app/checkout/payment/page.tsx

"use client";
import React from "react";
import MainHeader from '@/shared/layout/Mainheader';
import Icon from '@/shared/ui/AppIcon';
import CheckoutClient from './CheckoutClient';

export default function CheckoutPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top navigation bar */}
      <MainHeader />
      
      {/* Main Checkout Area - with appropriate spacing from header */}
      <main className="flex-1 w-full">
        <React.Suspense fallback={
          <div className="flex justify-center items-center min-h-[calc(100vh-100px)]">
            <Icon name="Loader2" className="w-12 h-12 animate-spin text-purple-600 dark:text-purple-400" />
          </div>
        }>
          <CheckoutClient />
        </React.Suspense>
      </main>
    </div>
  );
}