'use client';

import React, { useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import useEmblaCarousel from 'embla-carousel-react';
import { useProductRecommendations } from '@/shared/hooks/useProductRecommendations';
import { convertToProductCardProduct } from '@/shared/utils/product-adapters';
import ProductCard from '@/features/products/components/ProductCard';
import { AppIcon } from '@/shared/ui/common/AppIcon';
import type { Product } from '@/shared/types/product';

interface RelatedProductsProps {
  productId: string;
}

/**
 * RelatedProducts Component
 *
 * Displays related product recommendations in a smooth horizontal carousel.
 * Fully themed with enterprise dark/light mode and purple accents.
 */

const RelatedProducts: React.FC<RelatedProductsProps> = ({ productId }) => {
  const t = useTranslations('product');
  const locale = useLocale();
  const direction = locale === 'fa' ? 'rtl' : 'ltr';
  const { products, isLoading: loading } = useProductRecommendations('related', productId);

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

  if (loading) {
    return (
      <section className="py-10 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-7 bg-gray-200 dark:bg-[#1e1e27] rounded-lg w-48 mb-6" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-gray-100 dark:bg-[#0a0a0a] rounded-2xl h-72 border border-gray-200 dark:border-white/5" />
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
      {/* Custom CSS for smoother transition */}
      <style jsx>{`
        .embla__container {
          transition-timing-function: cubic-bezier(0.2, 0.9, 0.4, 1.1);
          transition-duration: 280ms;
        }
      `}</style>

      <section className="py-10 w-full overflow-hidden bg-white dark:bg-[#000000] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header with Purple Enterprise Accent */}
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <div className="flex items-center gap-3">
              <div className="w-1 h-7 from-purple-500 to-purple-600 dark:from-[#A855F7] dark:to-[#C084FC] rounded-full" />
              <h2 className="text-xl md:text-2xl font-black tracking-tight text-gray-900 dark:text-[#E6E6E6]">
                {t('youMayAlsoLike')}
              </h2>
              <span className="text-[11px] font-semibold text-zinc-900 dark:text-[#C084FC] bg-zinc-50 dark:bg-white/10 border border-zinc-200 dark:border-white/15 px-2.5 py-0.5 rounded-full">
                {t('related')}
              </span>
            </div>

            {/* Carousel Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={scrollPrev}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0a0a0a] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-zinc-300 dark:hover:border-white/15 hover:bg-zinc-50 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-zinc-400/50 active:scale-95 shadow-sm"
                aria-label={t('previousRelated')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronRight' : 'ChevronLeft'} size={18} />
              </button>
              <button
                onClick={scrollNext}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0a0a0a] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-zinc-300 dark:hover:border-white/15 hover:bg-zinc-50 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-zinc-400/50 active:scale-95 shadow-sm"
                aria-label={t('nextRelated')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronLeft' : 'ChevronRight'} size={18} />
              </button>
            </div>
          </div>

          {/* Carousel */}
          <div className="embla overflow-visible -mx-2 sm:-mx-3 touch-pan-y select-none" ref={emblaRef} data-horizontal-scroll>
            <div className="embla__container flex gap-4 px-2 sm:px-3">
              {products.map((product: Product) => (
                <div
                  key={product.id}
                  className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%] transition-transform duration-200 hover:scale-[1.02]"
                >
                  <div className="h-full rounded-2xl bg-white dark:bg-[#0a0a0a] border border-gray-100 dark:border-white/5 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300">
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

export default RelatedProducts;