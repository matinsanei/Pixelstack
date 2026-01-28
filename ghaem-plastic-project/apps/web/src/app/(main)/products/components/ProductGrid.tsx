// src/app/(main)/products/components/ProductGrid.tsx

"use client";

import React from 'react';
import AnimateOnView from './AnimateOnView';
import LoadMoreTrigger from './LoadMoreTrigger';
import ProductCardGrid from './ProductCardGrid';
import ProductCardList from './ProductCardList';
import ProductCardSkeleton from './ProductCardSkeleton';
import ProductCardListSkeleton from './ProductCardListSkeleton';
import { Product } from '@/types/filters'; // تایپ Product از فایل اصلی ایمپورت شد

// اینترفیس پراپ‌های ورودی کامپوننت
interface ProductGridProps {
  products: Product[]; // از تایپ ایمپورت شده استفاده می‌شود
  isLoading: boolean;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (productId: string) => void;
  wishlistItems: string[];
  hasMore: boolean;
  onLoadMore: () => void;
  viewMode: 'grid' | 'list';
}

const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  isLoading,
  onAddToCart,
  onToggleWishlist,
  wishlistItems,
  hasMore,
  onLoadMore,
  viewMode
}) => {
  const isInWishlist = (productId: string): boolean => {
    return wishlistItems.includes(productId);
  };

  const ProductCardComponent = viewMode === 'list' ? ProductCardList : ProductCardGrid;
  const ProductCardSkeletonComponent = viewMode === 'list' ? ProductCardListSkeleton : ProductCardSkeleton;

  const gridClasses = "grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 lg:gap-6";
  const listClasses = "flex flex-col gap-4 lg:gap-6";

  // Disable animations on scroll for better Firefox performance
  const isFirefox = typeof window !== 'undefined' && navigator.userAgent.toLowerCase().indexOf('firefox') > -1;

  if (isLoading && products.length === 0) {
    return (
      <div className={viewMode === 'list' ? listClasses : gridClasses}>
        {[...Array(viewMode === 'list' ? 6 : 12)].map((_, index) => (
          <ProductCardSkeletonComponent key={index} />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        {/* SVG Icon for empty state */}
        <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">
          محصولی یافت نشد
        </h3>
        <p className="text-gray-600 dark:text-gray-400 max-w-md">
          متأسفانه محصولی با فیلترهای انتخابی شما پیدا نشد. لطفاً فیلترهای خود را تغییر دهید.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className={viewMode === 'list' ? listClasses : gridClasses} style={{ contain: 'layout style paint' }}>
        {products.map((product) => (
          isFirefox ? (
            // Firefox: No animation wrapper for better scroll performance
            <div key={product.id}>
              <ProductCardComponent
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                isInWishlist={isInWishlist(product.id)}
              />
            </div>
          ) : (
            // Chrome: Full animation
            <AnimateOnView key={product.id}>
              <ProductCardComponent
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                isInWishlist={isInWishlist(product.id)}
              />
            </AnimateOnView>
          )
        ))}
      </div>

      {isLoading && products.length > 0 && (
        <div className={viewMode === 'list' ? listClasses : gridClasses}>
          {[...Array(viewMode === 'list' ? 3 : 8)].map((_, index) => (
            <ProductCardSkeletonComponent key={`loading-${index}`} />
          ))}
        </div>
      )}

      <LoadMoreTrigger onLoadMore={onLoadMore} hasMore={hasMore} isLoading={isLoading} />

      {!hasMore && products.length > 0 && (
        <div className="text-center py-8">
          <p className="text-gray-600 dark:text-gray-400">
            همه محصولات نمایش داده شد.
          </p>
        </div>
      )}
    </div>
  );
};

export default ProductGrid;