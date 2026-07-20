import React, { Suspense } from 'react';
import { Metadata } from 'next';
import ShoppingCartClient from './ShoppingCartClient';

export const metadata: Metadata = {
  title: 'Shopping Cart | PixelStack',
  description: 'Review and manage items in your shopping cart',
};

export default function ShoppingCartPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
      <Suspense fallback={<CartPageSkeleton />}>
        <ShoppingCartClient />
      </Suspense>
    </div>
  );
}

function CartPageSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="animate-pulse">
        {/* Header skeleton */}
        <div className="h-8 bg-gray-200 dark:bg-[#1e1e27] rounded w-48 mb-8" />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart items skeleton */}
          <div className="lg:col-span-2 space-y-4">
            {[1, 2, 3].map((i) => (
              <div 
                key={i} 
                className="bg-gray-50 dark:bg-[#141419] rounded-xl p-6 h-32 border border-gray-200 dark:border-white/5"
              />
            ))}
          </div>
          
          {/* Order summary skeleton */}
          <div className="bg-gray-50 dark:bg-[#141419] rounded-xl p-6 h-64 border border-gray-200 dark:border-white/5" />
        </div>
      </div>
    </div>
  );
}