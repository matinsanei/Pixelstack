// app/checkout/payment/page.tsx

"use client";
import React from "react";
import MainHeader from '@/components/ui/Mainheader';
import NavigationMenu from '@/components/ui/NavigationMenu';
import Icon from '@/components/AppIcon';
import CheckoutClient from './CheckoutClient';

export default function CheckoutPage() {
  return (
    <div className="min-h-screen bg-background">
      <MainHeader />
      <NavigationMenu />
      <React.Suspense fallback={
        <div className="flex justify-center items-center min-h-[calc(100vh-120px)]">
          <Icon name="Loader2" size={48} className="animate-spin text-primary-600" />
        </div>
      }>
        <CheckoutClient />
      </React.Suspense>
    </div>
  );
}