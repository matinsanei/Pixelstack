'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useProductRecommendations } from '@/shared/hooks/useProductRecommendations';
import { useAdaptiveCarousel } from '@/shared/hooks/useBlockCarousel';
import { convertToProductCardProduct } from '@/shared/utils/product-adapters';
import ProductCard from '@/features/products/components/ProductCard';
import { AppIcon } from '@/shared/ui/common/AppIcon';
import type { Product } from '@/shared/types/product';

interface RelatedProductsProps {
  productId: string;
}

const RelatedProducts: React.FC<RelatedProductsProps> = ({ productId }) => {
  const t = useTranslations('product');
  const locale = useLocale();
  const direction = locale === 'fa' ? 'rtl' : 'ltr';
  const { products, isLoading: loading } = useProductRecommendations('related', productId);

  const { emblaRef, scrollPrev, scrollNext, viewportClassName } = useAdaptiveCarousel({
    direction,
  });

  if (loading) {
    return (
      <section className="py-10 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-7 bg-[var(--bg-surface-muted)] rounded-lg w-48 mb-6" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-[var(--bg-surface)] rounded-xl h-72 border border-[var(--border-subtle)]" />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!products || products.length === 0) return null;

  return (
    <section className="py-10 w-full overflow-hidden bg-[var(--bg-canvas)] border-t border-[var(--border-subtle)] transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6 md:mb-8">
          <div className="flex items-center gap-3">
            <div className="w-1 h-7 bg-[#5B7344] dark:bg-[#8CA86E] rounded-full" />
            <h2 className="font-heading text-xl md:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {t('youMayAlsoLike')}
            </h2>
            <span className="text-[11px] font-semibold text-[#425531] dark:text-[#A3BC88] bg-[var(--bg-accent-soft)] border border-[#5B7344]/20 dark:border-[#8CA86E]/25 px-2.5 py-0.5 rounded-full">
              {t('related')}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <button
              onClick={scrollPrev}
              className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] hover:text-[#425531] dark:hover:text-[#A3BC88] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/40 enabled:active:scale-[0.96]"
              aria-label={t('previousRelated')}
            >
              <AppIcon icon={direction === 'rtl' ? 'ChevronRight' : 'ChevronLeft'} size={18} />
            </button>
            <button
              onClick={scrollNext}
              className="group w-9 h-9 md:w-10 md:h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-muted)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] hover:text-[#425531] dark:hover:text-[#A3BC88] transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/40 enabled:active:scale-[0.96]"
              aria-label={t('nextRelated')}
            >
              <AppIcon icon={direction === 'rtl' ? 'ChevronLeft' : 'ChevronRight'} size={18} />
            </button>
          </div>
        </div>

        {/* Adaptive slider: native 120Hz scroll on mobile, Embla drag on desktop */}
        <div
          ref={emblaRef}
          dir={direction}
          data-horizontal-scroll
          className={`${viewportClassName} -mx-2 sm:-mx-3 px-2 sm:px-3`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="flex gap-3 sm:gap-4">
            {products.map((product: Product) => (
              <div
                key={product.id}
                className="flex-[0_0_50%] min-w-0 sm:flex-[0_0_33.333%] lg:flex-[0_0_25%] xl:flex-[0_0_20%] snap-start shrink-0"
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
  );
};

export default RelatedProducts;
