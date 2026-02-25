import React, { Suspense } from 'react';
import { Metadata } from 'next';
import ShoppingCartClient from './ShoppingCartClient';

export const metadata: Metadata = {
  title: 'Shopping Cart | PixelStack',
  description: 'Review and manage items in your shopping cart',
};

export default function ShoppingCartPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-20 md:pt-24">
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
        <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white dark:bg-gray-800 rounded-xl p-6 h-32" />
            ))}
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 h-64" />
        </div>
      </div>
    </div>
  );
}
