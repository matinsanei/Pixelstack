import React from 'react';
import { Metadata } from 'next';
import ShoppingCartClient from './ShoppingCartClient';

export const metadata: Metadata = {
  title: 'Shopping Cart | PixelStack',
  description: 'Review and manage items in your shopping cart',
};

export default function ShoppingCartPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
      <ShoppingCartClient />
    </div>
  );
}
