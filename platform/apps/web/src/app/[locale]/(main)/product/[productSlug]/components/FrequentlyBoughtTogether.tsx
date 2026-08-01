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
                <div key={i} className="bg-gray-100 dark:bg-[#141419] rounded-2xl h-72 border border-gray-200 dark:border-white/5" />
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

      <section className="py-10 w-full overflow-hidden bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex items-center justify-between gap-3 mb-6 md:mb-8">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-1 h-6 sm:h-7 bg-gradient-to-b from-purple-500 to-purple-600 dark:from-[#A855F7] dark:to-[#C084FC] rounded-full flex-shrink-0" />
              <h2 className="text-lg sm:text-xl md:text-2xl font-black tracking-tight text-gray-900 dark:text-[#E6E6E6] truncate">
                Frequently Bought Together
              </h2>
              <span className="hidden sm:inline text-[11px] font-semibold text-purple-700 dark:text-[#C084FC] bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 px-2.5 py-0.5 rounded-full flex-shrink-0">
                Bundle & Save
              </span>
            </div>

            {/* Carousel Buttons – hidden on mobile, use swipe */}
            <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
              <button
                onClick={scrollPrev}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-purple-300 dark:hover:border-purple-500/40 hover:bg-purple-50 dark:hover:bg-purple-500/10 hover:text-purple-600 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500/50 active:scale-95 shadow-sm"
                aria-label={t('carouselPrev')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronRight' : 'ChevronLeft'} size={18} />
              </button>
              <button
                onClick={scrollNext}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] flex items-center justify-center text-gray-500 dark:text-[#BDBDBD] hover:border-purple-300 dark:hover:border-purple-500/40 hover:bg-purple-50 dark:hover:bg-purple-500/10 hover:text-purple-600 dark:hover:text-[#C084FC] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500/50 active:scale-95 shadow-sm"
                aria-label={t('carouselNext')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronLeft' : 'ChevronRight'} size={18} />
              </button>
            </div>
          </div>

          {/* Carousel */}
          <div className="embla overflow-visible -mx-2 sm:-mx-3" ref={emblaRef}>
            <div className="embla__container flex gap-4 px-2 sm:px-3" style={{ transform: 'translateZ(0)' }}>
              {products.map((product: Product) => (
                <div
                  key={product.id}
                  className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%] relative transition-transform duration-200 hover:scale-[1.02]"
                >
                  <div className="h-full rounded-2xl bg-white dark:bg-[#141419] border border-gray-100 dark:border-white/5 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300">
                    <ProductCard product={convertToProductCardProduct(product)} />
                  </div>

                  {/* Selection Checkbox (purple themed) */}
                  <button
                    onClick={() => toggleSelect(product.id)}
                    className={`absolute top-3 left-3 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all duration-200 z-10 backdrop-blur-sm ${
                      selectedIds.has(product.id)
                        ? 'bg-purple-600 border-purple-600 dark:bg-[#A855F7] dark:border-[#A855F7]'
                        : 'bg-white/70 dark:bg-[#0c0c0e]/70 border-gray-300 dark:border-white/20 hover:border-purple-400 dark:hover:border-purple-500'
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
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 rounded-xl px-5 py-4 transition-all duration-200">
              <div className="flex items-center gap-2">
                <AppIcon icon="Package" size={18} className="text-purple-600 dark:text-[#C084FC]" />
                <span className="text-sm font-medium text-purple-800 dark:text-purple-300">
                  {selectedIds.size} product{selectedIds.size > 1 ? 's' : ''} selected for bundle
                </span>
              </div>
              <Button
                variant="primary"
                size="md"
                iconName="ShoppingCart"
                iconPosition="right"
                className="!rounded-xl !bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-700 hover:to-purple-600 dark:from-[#A855F7] dark:to-[#C084FC] dark:hover:from-[#9333EA] dark:hover:to-[#A855F7] !border-0 shadow-md shadow-purple-500/20 transition-all"
              >
                Add All to Cart
              </Button>
            </div>
          )}
        </div>
      </section>
    </>
  );
};

export default FrequentlyBoughtTogether;