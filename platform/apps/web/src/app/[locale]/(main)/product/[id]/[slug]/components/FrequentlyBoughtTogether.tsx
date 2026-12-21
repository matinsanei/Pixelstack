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

      <section className="py-10 w-full overflow-hidden bg-[var(--bg-canvas)] border-t border-[var(--border-subtle)] transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex items-center justify-between gap-3 mb-6 md:mb-8">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-1 h-6 sm:h-7 bg-[#5B7344] dark:bg-[#8CA86E] rounded-full shrink-0" />
              <h2 className="font-heading text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-[var(--text-primary)] truncate">
                {t('frequentlyBoughtTogether')}
              </h2>
              <span className="hidden sm:inline text-[11px] font-semibold text-[#425531] dark:text-[#A3BC88] bg-[var(--bg-accent-soft)] border border-[#5B7344]/20 dark:border-[#8CA86E]/25 px-2.5 py-0.5 rounded-full shrink-0">
                {t('bundleAndSave')}
              </span>
            </div>

            {/* Carousel Buttons – hidden on mobile, use swipe */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <button
                onClick={scrollPrev}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] hover:text-[#425531] dark:hover:text-[#A3BC88] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/40 enabled:active:scale-[0.96]"
                aria-label={t('carouselPrev')}
              >
                <AppIcon icon={direction === 'rtl' ? 'ChevronRight' : 'ChevronLeft'} size={18} />
              </button>
              <button
                onClick={scrollNext}
                className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] hover:text-[#425531] dark:hover:text-[#A3BC88] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/40 enabled:active:scale-[0.96]"
                aria-label={t('carouselNext')}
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
                  className="embla__slide flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%] relative"
                >
                  <div className="h-full rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden transition-colors duration-150 hover:border-[#5B7344] dark:hover:border-[#8CA86E]">
                    <ProductCard product={convertToProductCardProduct(product)} />
                  </div>

                  {/* Selection Checkbox */}
                  <button
                    onClick={() => toggleSelect(product.id)}
                    className={`absolute top-3 start-3 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors duration-150 z-10 enabled:active:scale-[0.96] ${
                      selectedIds.has(product.id)
                        ? 'bg-[#5B7344] border-[#5B7344] dark:bg-[#8CA86E] dark:border-[#8CA86E] text-[#FAF7F2] dark:text-[#172118]'
                        : 'bg-[var(--bg-canvas)]/90 border-[var(--border-strong)] hover:border-[#5B7344]'
                    }`}
                  >
                    {selectedIds.has(product.id) && (
                      <AppIcon icon="Check" size={14} />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Bundle Action Bar */}
          {selectedIds.size > 0 && (
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[var(--bg-accent-soft)] border border-[#5B7344]/25 dark:border-[#8CA86E]/25 rounded-xl px-5 py-4">
              <div className="flex items-center gap-2">
                <AppIcon icon="Package" size={18} className="text-[#5B7344] dark:text-[#8CA86E]" />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {t('bundleSelected', { count: selectedIds.size })}
                </span>
              </div>
              <Button
                variant="primary"
                size="md"
                iconName="ShoppingCart"
                iconPosition="right"
                className="!rounded-xl !bg-[#5B7344] hover:!bg-[#425531] dark:!bg-[#8CA86E] dark:hover:!bg-[#9EB881] !text-[#FAF7F2] dark:!text-[#172118] !border-0 transition-colors"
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