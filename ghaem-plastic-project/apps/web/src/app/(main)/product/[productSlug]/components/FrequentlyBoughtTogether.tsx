"use client";

import React from 'react';
import { useProductRecommendations } from '@/hooks/useProductRecommendations';
import ProductCard from '@/components/ui/ProductCard';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import { Product } from '@/types/product';

// Helper function to convert global Product to ProductCard Product
const convertToProductCardProduct = (product: Product) => ({
  id: product.id,
  name: product.name,
  slug: product.slug,
  image: product.thumbnail?.url || product.media?.[0]?.url || product.image,
  price: product.price,
  originalPrice: product.originalPrice,
  rating: product.rating || undefined, // Convert null to undefined
  isAvailable: product.isAvailable,
  stock: product.stock,
});

interface FrequentlyBoughtTogetherProps {
  onAddToCart: (quantity: number) => void;
}

const FrequentlyBoughtTogether: React.FC<FrequentlyBoughtTogetherProps> = ({ onAddToCart }) => {
  const { products, isLoading } = useProductRecommendations('suggestions');

  if (isLoading) {
    return (
      <div className="py-6">
        <div className="h-6 w-1/3 bg-gray-200 rounded animate-pulse mb-4"></div>
        <div className="flex gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="w-64 h-80 bg-gray-200 rounded-lg animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (!products.length) {
    return null;
  }

  return (
    <div className="py-6">
      <h2 className="text-xl font-bold text-gray-900 mb-4">کالاهایی که دیگران خریده‌اند</h2>
      <Swiper
        spaceBetween={16}
        slidesPerView={2}
        breakpoints={{
          640: { slidesPerView: 3 },
          1024: { slidesPerView: 4 },
        }}
      >
        {products.map((product: Product) => (
          <SwiperSlide key={product.id}>
            <ProductCard product={convertToProductCardProduct(product)} onAddToCart={onAddToCart} />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
};

export default FrequentlyBoughtTogether;