// ProductCard.tsx
"use client";

import React, { useCallback, useMemo } from 'react';
import { logger } from '@/lib/logger';
import { useRouter } from 'next/navigation';
import Icon from '@/components/AppIcon';
import SmartImage from '@/components/ui/SmartImage';

interface Product {
  id: string;
  name: string;
  slug?: string;
  image?: string;
  price?: number;
  originalPrice?: number;
  rating?: number;
  isAvailable?: boolean;
  stock?: number;
  brand?: string;
}

interface ProductCardProps {
  product: Product;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const SALEOR_URL = process.env.NEXT_PUBLIC_SALEOR_URL || 'http://saleor-api:8000';
const DEFAULT_IMAGE = '/images/placeholder.png';

const ProductCard: React.FC<ProductCardProps> = ({ product, onToggleWishlist, isInWishlist }) => {
  const router = useRouter();

  // لاگ اطلاعات محصول
  logger.log('[ProductCard] Rendered for product:', product);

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

  const hasValidPrice = useMemo(() => 
    product.price !== null && typeof product.price !== 'undefined' && product.price > 0, 
    [product.price]
  );

  // مدیریت URL تصویر با لاگ بیشتر
  const imageUrl = useMemo(() => {
    if (!product.image || typeof product.image !== 'string' || product.image.trim() === '') {
      logger.log(`[ProductCard] No image for product ${product.id}, using DEFAULT_IMAGE`);
      return DEFAULT_IMAGE;
    }
    if (product.image.startsWith('http')) {
      logger.log(`[ProductCard] Absolute image for product ${product.id}: ${product.image}`);
      return product.image;
    }
    let relative = product.image;
    if (!relative.startsWith('/media')) {
      relative = `/media/${relative.replace(/^\/+/, '')}`;
    }
    const fullUrl = `${SALEOR_URL}${relative}`;
    logger.log(`[ProductCard] Relative image for product ${product.id}: ${fullUrl}`);
    return fullUrl;
  }, [product.image, product.id]);

  // لاگ قبل از رندر تصویر
  logger.log(`[ProductCard] Will render Image for product ${product.id} with src: ${imageUrl}`);

  const handleWishlistToggle = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleWishlist) {
      onToggleWishlist(product.id);
    }
  }, [onToggleWishlist, product.id]);

  const handleCardClick = useCallback(() => {
    if (product.slug) {
      router.push(`/product/${product.slug}`);
    }
  }, [router, product.slug]);

  const formatPrice = useCallback((price?: number) => {
    if (typeof price !== 'number') return "";
    return new Intl.NumberFormat('fa-IR').format(price);
  }, []);

  return (
    <div
      onClick={handleCardClick}
      className="group flex flex-col h-full bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-xl hover:-translate-y-1 hover:border-primary-200 dark:hover:border-primary-500 overflow-hidden cursor-pointer transition-all duration-300"
      role="button"
      tabIndex={0}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCardClick();
        }
      }}
    >
      <div
        className="
          relative
          w-full
          aspect-square
          min-h-[180px]
          max-h-[260px]
          overflow-hidden
          bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800
          rounded-t-2xl
          flex
          items-center
          justify-center
        "
      >
        <SmartImage
          src={imageUrl}
          alt={product.name || 'محصول بدون نام'}
          className="object-cover object-center transition-all duration-500 group-hover:scale-110"
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          quality={75}
          priority={false}
        />

        {discountPercentage > 0 && (
          <div className="absolute top-3 left-3 z-10 bg-gradient-to-r from-red-500 to-red-600 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
            %{discountPercentage} تخفیف
          </div>
        )}

        {onToggleWishlist && (
          <button
            onClick={handleWishlistToggle}
            className={`absolute top-3 right-3 z-10 p-2.5 rounded-full bg-white/95 dark:bg-gray-800/95 shadow-lg transition-all duration-300 hover:bg-white dark:hover:bg-gray-700 hover:scale-110 opacity-0 group-hover:opacity-100 ${
              isInWishlist ? 'text-red-500 shadow-red-200 dark:shadow-red-900' : 'text-gray-500 dark:text-gray-300 hover:text-red-500'
            }`}
            aria-label={isInWishlist ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
          >
            <Icon name="Heart" size={18} className={isInWishlist ? 'fill-current' : ''} />
          </button>
        )}
        
        {outOfStock && (
          <div className="absolute inset-0 bg-black/40 dark:bg-black/60 flex items-center justify-center rounded-t-2xl">
            <div className="bg-white/95 dark:bg-gray-800/95 px-4 py-2 rounded-lg shadow-lg">
              <span className="text-gray-800 dark:text-gray-100 font-semibold text-sm">ناموجود</span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-3">
        {product.brand && (
          <span className="text-xs font-medium text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-1.5 py-0.5 rounded-full self-start mb-2">
            {product.brand}
          </span>
        )}
        <h3 className="text-sm font-bold text-gray-800 dark:text-gray-100 line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors flex-grow">
          {product.name || 'محصول بدون نام'}
        </h3>
        <div className="mt-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col items-end">
              {hasValidPrice ? (
                <span className="text-base font-bold text-gray-800 dark:text-gray-50">
                  {formatPrice(product.price)}
                  <span className="text-xs font-normal mr-1 text-gray-600 dark:text-gray-400">تومان</span>
                </span>
              ) : (
                <span className="text-sm font-normal text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-full">
                  برای قیمت تماس بگیرید
                </span>
              )}
              {discountPercentage > 0 && (
                <span className="text-xs font-normal text-gray-400 dark:text-gray-500 line-through">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
            </div>
            {product.rating != null && product.rating > 0 && (
              <div className="flex items-center gap-0.5">
                <span className="text-xs text-gray-700 dark:text-gray-200 font-medium">
                  {product.rating.toFixed(1)}
                </span>
                <Icon name="Star" size={14} className="text-yellow-400 fill-current" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(ProductCard);