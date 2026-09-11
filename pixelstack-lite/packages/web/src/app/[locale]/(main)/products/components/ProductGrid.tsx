// src/app/(main)/products/components/ProductGrid.tsx

"use client";

import React from "react";
import { useTranslations } from 'next-intl';
import AnimateOnView from "./AnimateOnView";
import LoadMoreTrigger from "./LoadMoreTrigger";
import ProductCardGrid from "./ProductCardGrid";
import ProductCardList from "./ProductCardList";
import ProductCardSkeleton from "./ProductCardSkeleton";
import ProductCardListSkeleton from "./ProductCardListSkeleton";
import { Product } from "@/shared/types/filters";

/**
 * ==========================================================
 *  PixelStack Store — ProductGrid Component
 *  Purpose: Responsive adaptive grid/list product renderer
 *  Handles loading states, skeleton rendering, and wishlist logic
 *
 *  isRestored: when true (back-navigation from PDP), all cards
 *  skip their fade-in animation so they appear instantly without
 *  the distracting "fan-out" sweep.
 * ==========================================================
 */

interface ProductGridProps {
  products: Product[];
  isLoading: boolean;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (productId: string) => void;
  wishlistItems: string[];
  hasMore: boolean;
  onLoadMore: () => void;
  viewMode: "grid" | "list";
  /** When true, cards restored from the module-level cache skip entry animations. */
  isRestored?: boolean;
}

const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  isLoading,
  onAddToCart,
  onToggleWishlist,
  wishlistItems,
  hasMore,
  onLoadMore,
  viewMode,
  isRestored = false,
}) => {
  const t = useTranslations('products');

  /** Check if a product exists in the wishlist */
  const isInWishlist = (productId: string): boolean =>
    wishlistItems.includes(productId);

  /** Dynamic component switching based on view mode */
  const ProductCardComponent =
    viewMode === "list" ? ProductCardList : ProductCardGrid;
  const ProductCardSkeletonComponent =
    viewMode === "list" ? ProductCardListSkeleton : ProductCardSkeleton;

  /** Unified layout configurations */
  const gridClasses =
    "grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 lg:gap-6 m-2";
  const listClasses = "flex flex-col gap-4 lg:gap-6";

  /**
   * Skip entry animations when:
   *  a) User is on Firefox (perf), or
   *  b) Products were restored from the module-level cache (back-navigation).
   *
   * Using `isRestored` prevents the distracting opacity-0 → opacity-100 sweep
   * for 60+ cards after pressing Back.
   */
  const skipAnimation =
    isRestored ||
    (typeof window !== "undefined" &&
      navigator.userAgent.toLowerCase().includes("firefox"));

  /** Initial load state (no products yet) */
  if (isLoading && products.length === 0) {
    return (
      <div className={viewMode === "list" ? listClasses : gridClasses}>
        {[...Array(viewMode === "list" ? 6 : 12)].map((_, index) => (
          <ProductCardSkeletonComponent key={index} />
        ))}
      </div>
    );
  }

  /** Empty dataset state */
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">
          {t('noProducts')}
        </h3>
        <p className="text-gray-600 dark:text-gray-400 max-w-md">
          Unfortunately, no products matched your selected filters. Please
          adjust your filtering criteria.
        </p>
      </div>
    );
  }

  /** Render products grid/list */
  return (
    <div className="space-y-6">
      <div
        className={viewMode === "list" ? listClasses : gridClasses}
        style={{ contain: "layout style paint" }}
      >
        {products.map((product) =>
          skipAnimation ? (
            // No animation: restored from cache or Firefox
            <div key={product.id}>
              <ProductCardComponent
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                isInWishlist={isInWishlist(product.id)}
              />
            </div>
          ) : (
            // Full entry animation for freshly fetched products
            <AnimateOnView key={product.id}>
              <ProductCardComponent
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                isInWishlist={isInWishlist(product.id)}
              />
            </AnimateOnView>
          )
        )}
      </div>

      {/* Loading skeletons appended below grid during pagination */}
      {isLoading && products.length > 0 && (
        <div className={viewMode === "list" ? listClasses : gridClasses}>
          {[...Array(viewMode === "list" ? 3 : 8)].map((_, index) => (
            <ProductCardSkeletonComponent key={`loading-${index}`} />
          ))}
        </div>
      )}

      {/* Infinite scroll trigger */}
      <LoadMoreTrigger
        onLoadMore={onLoadMore}
        hasMore={hasMore}
        isLoading={isLoading}
      />

      {/* Termination notice */}
      {!hasMore && products.length > 0 && (
        <div className="text-center py-8">
          <p className="text-gray-600 dark:text-gray-400">
            {t('allDisplayed')}
          </p>
        </div>
      )}
    </div>
  );
};

export default ProductGrid;
