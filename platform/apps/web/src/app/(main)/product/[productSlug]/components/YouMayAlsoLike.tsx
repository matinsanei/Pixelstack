'use client';

import React, { useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { useProductRecommendations } from '@/hooks/useProductRecommendations';
import { convertToProductCardProduct } from '@/utils/product-adapters';
import ProductCard from '@/components/product/ProductCard';
import { AppIcon } from '@/components/common/AppIcon';
import type { Product } from '@/types/product';

interface YouMayAlsoLikeProps {
  productId: string;
}

const YouMayAlsoLike: React.FC<YouMayAlsoLikeProps> = ({ productId }) => {
  const { products, isLoading: loading } = useProductRecommendations('suggestions', productId);
  
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    direction: 'rtl',
    slidesToScroll: 1,
  });

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  if (loading) {
    return (
      <section className="py-10">
        <div className="animate-pulse">
          <div className="h-7 bg-gray-100 rounded-lg w-48 mb-6" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-gray-50 rounded-2xl h-72" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!products || products.length === 0) return null;

  return (
    <section className="py-10 w-full overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-1 h-7 bg-amber-500 rounded-full" />
          <h2 className="text-xl font-bold text-gray-900">شاید بپسندید</h2>
          <span className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded-lg">پیشنهاد هوشمند</span>
        </div>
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

      {/* Products Carousel */}
      <div className="embla overflow-hidden -mx-2 sm:-mx-3" ref={emblaRef}>
        <div className="embla__container flex gap-4 px-2 sm:px-3">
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
