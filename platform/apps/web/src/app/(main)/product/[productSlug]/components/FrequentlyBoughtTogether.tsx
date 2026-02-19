'use client';

import React, { useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import { useProductRecommendations } from '@/hooks/useProductRecommendations';
import { convertToProductCardProduct } from '@/utils/product-adapters';
import ProductCard from '@/components/product/ProductCard';
import { AppIcon } from '@/components/common/AppIcon';
import Button from '@/components/ui/Button';
import type { Product } from '@/types/product';

interface FrequentlyBoughtTogetherProps {
  productId: string;
}

const FrequentlyBoughtTogether: React.FC<FrequentlyBoughtTogetherProps> = ({ productId }) => {
  const { products, isLoading: loading } = useProductRecommendations('suggestions', productId);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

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

  if (!products || products.length === 0) return null;

  return (
    <section className="py-10 w-full overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-1 h-7 bg-emerald-500 rounded-full" />
          <h2 className="text-xl font-bold text-gray-900">اغلب با هم خریده می‌شوند</h2>
        </div>
        <div className="flex items-center gap-2">
          <button className="fbt-prev w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all">
            <AppIcon icon="ChevronRight" size={16} />
          </button>
          <button className="fbt-next w-9 h-9 rounded-xl border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all">
            <AppIcon icon="ChevronLeft" size={16} />
          </button>
        </div>
      </div>

      {/* Products Carousel */}
      <div className="w-full overflow-hidden -mx-2 sm:-mx-3">
      <Swiper
        modules={[Navigation]}
        navigation={{
          prevEl: '.fbt-prev',
          nextEl: '.fbt-next',
        }}
        spaceBetween={16}
        slidesPerView={2}
        breakpoints={{
          640: { slidesPerView: 3 },
          1024: { slidesPerView: 4 },
          1280: { slidesPerView: 5 },
        }}
        className="!overflow-hidden px-2 sm:px-3"
      >
        {products.map((product: Product) => (
          <SwiperSlide key={product.id}>
            <div className="relative">
              <ProductCard product={convertToProductCardProduct(product)} />
              {/* Selection Checkbox Overlay */}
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
          </SwiperSlide>
        ))}
      </Swiper>
      </div>

      {/* Bundle Action */}
      {selectedIds.size > 0 && (
        <div className="mt-5 flex items-center justify-between bg-emerald-50 border border-emerald-100 rounded-xl px-5 py-3">
          <span className="text-sm font-medium text-emerald-800">
            {selectedIds.size} محصول انتخاب شده
          </span>
          <Button
            variant="primary"
            size="sm"
            iconName="ShoppingCart"
            iconPosition="right"
            className="!rounded-lg !bg-emerald-600 hover:!bg-emerald-700"
          >
            افزودن همه به سبد
          </Button>
        </div>
      )}
      </div>
    </section>
  );
};

export default FrequentlyBoughtTogether;
