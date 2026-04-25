'use client';

import React, { useState, useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { useProductRecommendations } from '@/shared/hooks/useProductRecommendations';
import { convertToProductCardProduct } from '@/shared/utils/product-adapters';
import ProductCard from '@/features/products/components/ProductCard';
import { AppIcon } from '@/shared/ui/common/AppIcon';
import Button from '@/shared/ui/Button';
import type { Product } from '@/shared/types/product';

/**
 * FrequentlyBoughtTogether
 *
 * Enterprise-grade product recommendation carousel used on product pages.
 * Displays items commonly purchased together and allows the user to
 * select multiple products and add them to the cart as a bundle.
 *
 * Developed as part of the PixelStack Commerce Platform.
 */

interface FrequentlyBoughtTogetherProps {
  productId: string;
}

const FrequentlyBoughtTogether: React.FC<FrequentlyBoughtTogetherProps> = ({ productId }) => {
  const { products, isLoading: loading } = useProductRecommendations('suggestions', productId);

  // Tracks selected products for bundle purchase
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Embla carousel instance
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    direction: 'ltr',
    slidesToScroll: 1,
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  /**
   * Toggle product selection state
   */
  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);

      if (next.has(id)) next.delete(id);
      else next.add(id);

      return next;
    });
  };

  /**
   * Loading skeleton
   */
  if (loading) {
    return (
      <section className="py-10">
        <div className="animate-pulse">
          <div className="h-7 bg-gray-100 rounded-lg w-56 mb-6" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-gray-50 rounded-2xl h-72" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Do not render if no recommendations are available
  if (!products || products.length === 0) return null;

  return (
    <section className="py-10 w-full overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Section Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-1 h-7 bg-emerald-500 rounded-full" />
            <h2 className="text-xl font-bold text-gray-900">
              Frequently Bought Together
            </h2>
          </div>

          {/* Carousel Navigation */}
          <div className="flex items-center gap-2">
            <button
              onClick={scrollPrev}
              className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all"
            >
              <AppIcon icon="ChevronRight" size={16} />
            </button>

            <button
              onClick={scrollNext}
              className="w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all"
            >
              <AppIcon icon="ChevronLeft" size={16} />
            </button>
          </div>
        </div>

        {/* Product Carousel */}
        <div className="embla overflow-visible -mx-2 sm:-mx-3" ref={emblaRef}>
          <div className="embla__container flex gap-4 px-2 sm:px-3">

            {products.map((product: Product) => (
              <div
                key={product.id}
                className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%] relative"
              >
                <ProductCard product={convertToProductCardProduct(product)} />

                {/* Product Selection Toggle */}
                <button
                  onClick={() => toggleSelect(product.id)}
                  className={`absolute top-3 left-3 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all z-10 ${
                    selectedIds.has(product.id)
                      ? 'bg-emerald-500 border-emerald-500'
                      : 'bg-white/80 border-gray-300 hover:border-emerald-400'
                  }`}
                >
                  {selectedIds.has(product.id) && (
                    <AppIcon icon="Check" size={14} className="text-white" />
                  )}
                </button>
              </div>
            ))}

          </div>
        </div>

        {/* Bundle Action Bar */}
        {selectedIds.size > 0 && (
          <div className="mt-5 flex items-center justify-between bg-emerald-50 border border-emerald-100 rounded-xl px-5 py-3">
            <span className="text-sm font-medium text-emerald-800">
              {selectedIds.size} products selected
            </span>

            <Button
              variant="primary"
              size="sm"
              iconName="ShoppingCart"
              iconPosition="right"
              className="!rounded-lg !bg-emerald-600 hover:!bg-emerald-700"
            >
              Add All to Cart
            </Button>
          </div>
        )}

      </div>
    </section>
  );
};

export default FrequentlyBoughtTogether;