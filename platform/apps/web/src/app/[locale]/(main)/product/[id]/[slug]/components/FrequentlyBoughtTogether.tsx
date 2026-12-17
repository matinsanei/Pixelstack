'use client';

import React, { useState, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import useEmblaCarousel from 'embla-carousel-react';
import { useProductRecommendations } from '@/shared/hooks/useProductRecommendations';
import { convertToProductCardProduct } from '@/shared/utils/product-adapters';
import ProductCard from '@/features/products/components/ProductCard';
import { AppIcon } from '@/shared/ui/common/AppIcon';
import Button from '@/shared/ui/Button';
import type { Product } from '@/shared/types/product';

interface FrequentlyBoughtTogetherProps {
  productId: string;
}

const FrequentlyBoughtTogether: React.FC<FrequentlyBoughtTogetherProps> = ({ productId }) => {
  const t = useTranslations('product');
  const locale = useLocale();
  const direction = locale === 'fa' ? 'rtl' : 'ltr';
  const { products, isLoading: loading } = useProductRecommendations('suggestions', productId);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Embla carousel configuration – smooth & responsive
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    direction,
    slidesToScroll: 1,
    dragFree: true,          // enables natural momentum scrolling
    containScroll: 'trimSnaps',
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (loading) {
    return (
      <section className="py-10 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-7 bg-gray-200 dark:bg-[#1e1e27] rounded-lg w-56 mb-6" />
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
      {/* Custom CSS to override Embla’s default timing for a snappier feel */}
      <style jsx>{`
        .embla__container {
          transition-timing-function: cubic-bezier(0.2, 0.9, 0.4, 1.1);
          transition-duration: 300ms;
        }
      `}</style>

      <section className="py-10 w-full overflow-hidden bg-white dark:bg-[#000000] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex items-center justify-between gap-3 mb-6 md:mb-8">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-1 h-6 sm:h-7 from-purple-500 to-purple-600 dark:from-[#A855F7] dark:to-[#C084FC] rounded-full flex-shrink-0" />
              <h2 className="text-lg sm:text-xl md:text-2xl font-black tracking-tight text-gray-900 dark:text-[#E6E6E6] truncate">
                {t('frequentlyBoughtTogether')}
              </h2>
              <span className="hidden sm:inline text-[11px] font-semibold text-zinc-900 dark:text-[#C084FC] bg-zinc-50 dark:bg-white/10 border border-zinc-200 dark:border-white/15 px-2.5 py-0.5 rounded-full flex-shrink-0">
                {t('bundleAndSave')}
              </span>
            </div>

            {/* Carousel Buttons – hidden on mobile, use swipe */}
            <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
              <button
                onClick={scrollPrev}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0a0a0a] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-zinc-300 dark:hover:border-white/15 hover:bg-zinc-50 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-zinc-400/50 active:scale-95 shadow-sm"
                aria-label={t('carouselPrev')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronRight' : 'ChevronLeft'} size={18} />
              </button>
              <button
                onClick={scrollNext}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0a0a0a] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-zinc-300 dark:hover:border-white/15 hover:bg-zinc-50 dark:hover:bg-white/10 hover:text-zinc-900 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-zinc-400/50 active:scale-95 shadow-sm"
                aria-label={t('carouselNext')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronLeft' : 'ChevronRight'} size={18} />
              </button>
            </div>
          </div>

          {/* Carousel */}
          <div className="embla overflow-visible -mx-2 sm:-mx-3 touch-pan-y select-none" ref={emblaRef} data-horizontal-scroll>
            <div className="embla__container flex gap-4 px-2 sm:px-3" style={{ transform: 'translateZ(0)' }}>
              {products.map((product: Product) => (
                <div
                  key={product.id}
                  className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%] relative transition-transform duration-200 hover:scale-[1.02]"
                >
                  <div className="h-full rounded-2xl bg-white dark:bg-[#0a0a0a] border border-gray-100 dark:border-white/5 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300">
                    <ProductCard product={convertToProductCardProduct(product)} />
                  </div>

                  {/* Selection Checkbox (purple themed) */}
                  <button
                    onClick={() => toggleSelect(product.id)}
                    className={`absolute top-3 left-3 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all duration-200 z-10 backdrop-blur-sm ${
                      selectedIds.has(product.id)
                        ? 'bg-zinc-900 border-zinc-600 dark:bg-[#A855F7] dark:border-[#A855F7]'
                        : 'bg-white/70 dark:bg-[#000000]/70 border-gray-300 dark:border-white/20 hover:border-zinc-400 dark:hover:border-zinc-500'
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
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-zinc-50 dark:bg-white/10 border border-zinc-200 dark:border-white/15 rounded-xl px-5 py-4 transition-all duration-200">
              <div className="flex items-center gap-2">
                <AppIcon icon="Package" size={18} className="text-zinc-900 dark:text-[#C084FC]" />
                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-300">
                  {t('bundleSelected', { count: selectedIds.size })}
                </span>
              </div>
              <Button
                variant="primary"
                size="md"
                iconName="ShoppingCart"
                iconPosition="right"
                className="!rounded-xl ! from-purple-600 to-purple-500 hover:from-purple-700 hover:to-purple-600 dark:from-[#A855F7] dark:to-[#C084FC] dark:hover:from-[#9333EA] dark:hover:to-[#A855F7] !border-0 shadow-md shadow-sm transition-all"
              >
                {t('addAllToCart')}
              </Button>
            </div>
          )}
        </div>
      </section>
    </>
  );
};

export default FrequentlyBoughtTogether;