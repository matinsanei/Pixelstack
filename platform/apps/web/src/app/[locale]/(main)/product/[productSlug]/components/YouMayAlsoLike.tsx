'use client';

import React, { useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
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
  const t = useTranslations('product');
  const locale = useLocale();
  const direction = locale === 'fa' ? 'rtl' : 'ltr';
  const { products, isLoading: loading } = useProductRecommendations('suggestions', productId);

  /**
   * Development diagnostics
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
   */
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    direction,
    slidesToScroll: 1,
    breakpoints: {
      '(min-width: 768px)': { slidesToScroll: 2 },
    },
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  /**
   * Loading skeleton state – themed for both light and dark
   */
  if (loading) {
    return (
      <section className="py-8 md:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-6 md:h-7 bg-gray-200 dark:bg-[#1e1e27] rounded-lg w-40 md:w-48 mb-4 md:mb-6" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="bg-gray-100 dark:bg-[#141419] rounded-xl md:rounded-2xl h-64 md:h-72 border border-gray-200 dark:border-white/5"
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!products || products.length === 0) return null;

  return (
    <section className="py-8 md:py-12 w-full overflow-hidden bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex items-center justify-between gap-3 mb-6 md:mb-8">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-1 h-6 sm:h-7 md:h-8 bg-gradient-to-b from-purple-500 to-purple-600 dark:from-[#A855F7] dark:to-[#C084FC] rounded-full flex-shrink-0" />
            <h2 className="text-lg sm:text-xl md:text-2xl font-black tracking-tight text-gray-900 dark:text-[#E6E6E6] truncate">
              {t('youMayAlsoLike')}
            </h2>
            <span className="hidden sm:inline text-[11px] md:text-xs font-semibold text-purple-700 dark:text-[#C084FC] bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 px-2.5 py-0.5 md:py-1 rounded-full whitespace-nowrap flex-shrink-0">
              {t('aiPick')}
            </span>
          </div>

          {/* Carousel Controls – hidden on mobile */}
          <div className="hidden sm:flex items-center gap-3 flex-shrink-0">
            <button
              onClick={scrollPrev}
              className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-purple-300 dark:hover:border-purple-500/40 hover:bg-purple-50 dark:hover:bg-purple-500/10 hover:text-purple-600 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500/50 active:scale-95 shadow-sm"
              aria-label={t('previousRecommendations')}
            >
              <AppIcon icon={direction === 'rtl' ? 'ChevronRight' : 'ChevronLeft'} size={18} />
            </button>
            <button
              onClick={scrollNext}
              className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-purple-300 dark:hover:border-purple-500/40 hover:bg-purple-50 dark:hover:bg-purple-500/10 hover:text-purple-600 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500/50 active:scale-95 shadow-sm"
              aria-label={t('nextRecommendations')}
            >
              <AppIcon icon={direction === 'rtl' ? 'ChevronLeft' : 'ChevronRight'} size={18} />
            </button>
          </div>
        </div>

        {/* Product Carousel */}
        <div className="embla overflow-visible -mx-2 sm:-mx-3" ref={emblaRef}>
          <div className="embla__container flex gap-3 md:gap-5 px-2 sm:px-3" style={{ transform: 'translateZ(0)' }}>
            {products.map((product: Product) => (
              <div
                key={product.id}
                className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%] transition-transform duration-200 hover:scale-[1.02]"
              >
                {/* ProductCard should inherit theme; we add consistent border-radius and background fallback */}
                <div className="h-full rounded-2xl bg-white dark:bg-[#141419] border border-gray-100 dark:border-white/5 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300">
                  <ProductCard product={convertToProductCardProduct(product)} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default YouMayAlsoLike;