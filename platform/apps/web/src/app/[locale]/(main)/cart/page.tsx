import React from 'react';
import { Metadata } from 'next';
import ShoppingCartClient from './ShoppingCartClient';
import { getShopProfile } from '@/lib/shop';
import { CatalogCartView } from '@/features/catalog/CatalogCartView';

export const metadata: Metadata = {
  title: 'Shopping Cart | PixelStack',
  description: 'Review and manage items in your shopping cart',
};

export default async function ShoppingCartPage() {
  // Catalog-mode shops: guest cart from the shop menu (no Saleor, no account).
  const shop = await getShopProfile().catch(() => null);
  if (shop?.mode === 'catalog') {
    return (
      <div className="min-h-screen bg-white dark:bg-[#000000] transition-colors duration-300">
        <CatalogCartView locale={shop.locales[0] ?? 'fa'} />
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-white dark:bg-[#000000] transition-colors duration-300">
      <ShoppingCartClient />
    </div>
  );
}
