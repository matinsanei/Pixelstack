'use client';

import React, { useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { useProductRecommendations } from '@/shared/hooks/useProductRecommendations';
import { convertToProductCardProduct } from '@/shared/utils/product-adapters';
import ProductCard from '@/features/products/components/ProductCard';
import { AppIcon } from '@/shared/ui/common/AppIcon';
import type { Product } from '@/shared/types/product';

interface YouMayAlsoLikeProps {
  productId: string;
}

/**
 * YouMayAlsoLike
 *
 * Displays product recommendations related to the current product.
 * Data is retrieved from the recommendation service and rendered
 * inside a responsive carousel powered by Embla.
 *
 * Key Responsibilities:
 * - Fetch recommendation results based on the current product
 * - Convert API product objects to ProductCard-compatible format
 * - Provide responsive carousel navigation
 */
const YouMayAlsoLike: React.FC<YouMayAlsoLikeProps> = ({ productId }) => {
  const { products, isLoading: loading } = useProductRecommendations('suggestions', productId);

  /**
   * Development diagnostics
   *
   * Logs recommendation payloads and adapter results for debugging
   * during development. This effect does not affect production logic.
   */
  React.useEffect(() => {
    if (products && products.length > 0) {
      console.log('Recommendation results:', products);
      console.log('First product payload:', products[0]);
      console.log('Adapter output:', convertToProductCardProduct(products[0]));
    }
  }, [products]);

  /**
   * Embla carousel configuration
   *
   * - Align slides to the start
   * - Scroll one slide on mobile
   * - Scroll two slides on tablet and above
   */
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    slidesToScroll: 1,
    breakpoints: {
      '(min-width: 768px)': { slidesToScroll: 2 },
    },
  });

  /**
   * Navigate to previous slide
   */
  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  /**
   * Navigate to next slide
   */
  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  /**
   * Loading skeleton state
   *
   * Displays placeholder cards while recommendation
   * data is being fetched.
   */
  if (loading) {
    return (
      <section className="py-8 md:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-6 md:h-7 bg-gray-100 dark:bg-gray-800 rounded-lg w-40 md:w-48 mb-4 md:mb-6" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="bg-gray-50 dark:bg-gray-800 rounded-xl md:rounded-2xl h-64 md:h-72"
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  /**
   * If there are no recommendations available,
   * the component is not rendered.
   */
  if (!products || products.length === 0) return null;

  return (
    <section className="py-8 md:py-10 w-full overflow-hidden bg-white dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 md:gap-4 mb-4 md:mb-6">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-1 h-6 md:h-7 bg-primary-500 rounded-full flex-shrink-0" />
            <h2 className="text-lg md:text-xl font-black text-gray-900 dark:text-white">
              You May Also Like
            </h2>
            <span className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 md:py-1 rounded-lg whitespace-nowrap">
              Smart Pick
            </span>
          </div>

          {/* Carousel Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={scrollPrev}
              className="w-8 h-8 md:w-9 md:h-9 rounded-lg md:rounded-xl border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600 transition-all active:scale-95"
              aria-label="Previous"
            >
              <AppIcon icon="ChevronLeft" size={16} />
            </button>

            <button
              onClick={scrollNext}
              className="w-8 h-8 md:w-9 md:h-9 rounded-lg md:rounded-xl border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600 transition-all active:scale-95"
              aria-label="Next"
            >
              <AppIcon icon="ChevronRight" size={16} />
            </button>
          </div>
        </div>

        {/* Product Carousel */}
        <div className="embla overflow-visible -mx-2 sm:-mx-3" ref={emblaRef}>
          <div className="embla__container flex gap-3 md:gap-4 px-2 sm:px-3">
            {products.map((product: Product) => (
              <div
                key={product.id}
                className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%]"
              >
                <ProductCard product={convertToProductCardProduct(product)} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default YouMayAlsoLike;
