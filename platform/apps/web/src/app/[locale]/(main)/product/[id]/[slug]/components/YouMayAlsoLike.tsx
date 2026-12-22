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
   * Development diagnostics — stripped in production build.
   */
  React.useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    if (products && products.length > 0) {
      console.log('[YouMayAlsoLike] Recommendation results:', products.length);
    }
  }, [products]);

  /**
   * Embla carousel configuration — matches FrequentlyBoughtTogether for smooth momentum
   */
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    direction,
    slidesToScroll: 1,
    dragFree: true,
    containScroll: 'trimSnaps',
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
                  className="bg-gray-100 dark:bg-[#0a0a0a] rounded-xl md:rounded-2xl h-64 md:h-72 border border-gray-200 dark:border-white/5"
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
    <>
      <style jsx>{`
        .embla__container {
          transition-timing-function: cubic-bezier(0.2, 0.9, 0.4, 1.1);
          transition-duration: 300ms;
        }
      `}</style>

      <section className="py-8 md:py-12 w-full overflow-hidden bg-[var(--bg-canvas)] border-t border-[var(--border-subtle)] transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex items-center justify-between gap-3 mb-6 md:mb-8">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-1 h-6 sm:h-7 md:h-8 bg-[#5B7344] dark:bg-[#8CA86E] rounded-full shrink-0" />
              <h2 className="font-heading text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-[var(--text-primary)] truncate">
                {t('youMayAlsoLike')}
              </h2>
              <span className="hidden sm:inline text-[11px] md:text-xs font-semibold text-[#425531] dark:text-[#A3BC88] bg-[var(--bg-accent-soft)] border border-[#5B7344]/20 dark:border-[#8CA86E]/25 px-2.5 py-0.5 md:py-1 rounded-full whitespace-nowrap shrink-0">
                {t('aiPick')}
              </span>
            </div>

            {/* Carousel Controls – hidden on mobile */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                onClick={scrollPrev}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] hover:text-[#425531] dark:hover:text-[#A3BC88] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/40 enabled:active:scale-[0.96]"
                aria-label={t('previousRecommendations')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronRight' : 'ChevronLeft'} size={18} />
              </button>
              <button
                onClick={scrollNext}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] hover:text-[#425531] dark:hover:text-[#A3BC88] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/40 enabled:active:scale-[0.96]"
                aria-label={t('nextRecommendations')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronLeft' : 'ChevronRight'} size={18} />
              </button>
            </div>
          </div>

          {/* Product Carousel */}
          <div className="embla overflow-visible -mx-2 sm:-mx-3 touch-pan-y select-none" ref={emblaRef} data-horizontal-scroll>
            <div className="embla__container flex gap-4 px-2 sm:px-3">
              {products.map((product: Product) => (
                <div
                  key={product.id}
                  className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%]"
                >
                  <div className="h-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden transition-colors duration-150 hover:border-[#5B7344] dark:hover:border-[#8CA86E]">
                    <ProductCard product={convertToProductCardProduct(product)} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default YouMayAlsoLike;