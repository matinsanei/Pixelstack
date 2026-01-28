// src/app/(main)/products/components/ProductCardGrid.tsx

"use client";

import React, { useCallback, useMemo } from 'react';
import Link from 'next/link';
import SmartImage from '@/components/ui/SmartImage';
import Icon from '@/components/AppIcon';
import type { Product } from '@/types/filters'; // تایپ Product از فایل اصلی ایمپورت شد

interface ProductCardGridProps {
  product: Product; // از تایپ ایمپورت شده استفاده می‌شود
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const SALEOR_URL = process.env.NEXT_PUBLIC_SALEOR_URL || 'http://saleor-api:8000';

const ProductCardGrid: React.FC<ProductCardGridProps> = ({ product, onToggleWishlist, isInWishlist }) => {
  const outOfStock = useMemo(() => 
    product.isAvailable === false || product.stock === 0, 
    [product.isAvailable, product.stock]
  );

  const discountPercentage = useMemo(() => {
    if (product.originalPrice && product.price && product.originalPrice > product.price) {
      return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
    }
    return 0;
  }, [product.price, product.originalPrice]);

  const handleWishlistToggle = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleWishlist) {
      onToggleWishlist(product.id);
    }
  }, [onToggleWishlist, product.id]);

  const formatPrice = useCallback((price?: number | null) => {
    if (price === null || typeof price === 'undefined') {
      return 'نامشخص';
    }
    return new Intl.NumberFormat('fa-IR').format(price);
  }, []);

  const imageUrl = useMemo(() => {
    if (product.image && product.image.trim() !== '') {
      if (product.image.startsWith('http')) {
        return product.image;
      }
      const relativePath = product.image.startsWith('/media') ? product.image : `/media/${product.image}`;
      return `${SALEOR_URL}${relativePath}`;
    }
    return undefined;
  }, [product.image]);

  return (
    <Link
      href={`/product/${product.slug || ''}`}
      className="group flex flex-col h-full w-full max-w-[400px] bg-white rounded-2xl border border-gray-200 shadow-md shadow-gray-300/10 overflow-hidden cursor-pointer transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-gray-400/20 dark:bg-gray-800 dark:border-gray-700 dark:shadow-gray-900/20"
      aria-label={`مشاهده جزئیات ${product.name || 'محصول بدون نام'}`}
      style={{ transform: 'translateZ(0)' }}
    >
      <div className="relative w-full aspect-square min-h-[240px] max-h-[340px] overflow-hidden bg-gray-100 dark:bg-gray-700">
        <SmartImage
          src={imageUrl}
          alt={product.name || 'محصول بدون نام'}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
          style={{ 
            backfaceVisibility: 'hidden', 
            transform: 'translateZ(0)',
            imageRendering: 'auto'
          }}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />

        {product.isNew && (
          <div className="absolute top-3 right-3 z-10 bg-primary-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
            جدید
          </div>
        )}

        {discountPercentage > 0 && (
          <div className="absolute top-3 left-3 z-10 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
            %{discountPercentage} تخفیف
          </div>
        )}
        
        {onToggleWishlist && (
          <button
            onClick={handleWishlistToggle}
            className={`absolute bottom-3 right-3 z-10 p-2 rounded-full bg-white/80 backdrop-blur-sm shadow transition duration-300 hover:bg-white dark:bg-gray-900/80 dark:hover:bg-gray-900 ${isInWishlist ? 'text-red-500' : 'text-gray-500 hover:text-red-500 dark:text-gray-300 dark:hover:text-red-400'}`}
            aria-label={isInWishlist ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
          >
            <Icon name="Heart" size={22} className={isInWishlist ? 'fill-current' : ''} />
          </button>
        )}

        {outOfStock && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <span className="text-white font-semibold border border-white px-4 py-2 rounded-md">ناموجود</span>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-grow p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-bold text-gray-800 line-clamp-2 leading-tight group-hover:text-primary-600 transition-colors dark:text-gray-100">
          {product.name || 'محصول بدون نام'}
        </h3>

        <div className="mt-auto pt-4">
          <div className="border-t border-gray-100 mb-4 dark:border-gray-700"></div>
          <div className="flex items-center justify-between">
            <div className="flex flex-col items-start">
              <span className="text-sm sm:text-base font-bold text-gray-800 dark:text-gray-50">
                {formatPrice(product.price)}
                <span className="text-xs font-normal mr-1 text-gray-600 dark:text-gray-400">تومان</span>
              </span>
              {discountPercentage > 0 && (
                <span className="text-xs text-gray-400 line-through mt-1">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
            </div>

            {product.rating != null && product.rating > 0 && (
              <div className="flex items-center gap-1.5 text-sm text-gray-500">
                <span className="font-semibold">{product.rating.toFixed(1)}</span>
                <Icon name="Star" size={16} className="text-yellow-400 fill-current" />
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
};

export default React.memo(ProductCardGrid);