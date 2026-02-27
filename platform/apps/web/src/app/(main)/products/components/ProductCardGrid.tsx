// src/app/(main)/products/components/ProductCardGrid.tsx

"use client";

import React, { useCallback, useMemo } from 'react';
import Link from 'next/link';
import SmartImage from '@/components/ui/SmartImage';
import Icon from '@/components/AppIcon';
import type { Product } from '@/types/filters';

interface ProductCardGridProps {
  product: Product;
  onAddToCart: (productId: string) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const SALEOR_URL = process.env.NEXT_PUBLIC_SALEOR_URL || 'http://saleor-api:8000';

const ProductCardGrid: React.FC<ProductCardGridProps> = ({ product, onToggleWishlist, isInWishlist }) => {
  const outOfStock = useMemo(() => 
    product.isAvailable === false || (product.stock != null && product.stock === 0), 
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
      return 'N/A';
    }
    return new Intl.NumberFormat('en-US').format(price);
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
      className="group relative flex flex-col h-full w-full bg-white rounded-xl overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-primary-500/10 dark:bg-gray-900 will-change-transform"
      aria-label={`View details for ${product.name || 'Unnamed Product'}`}
    >
      {/* Image Container */}
      <div className="relative w-full aspect-square min-h-[240px] max-h-[340px] overflow-hidden bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-700">
        <SmartImage
          src={imageUrl}
          alt={product.name || 'Unnamed Product'}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-110 will-change-transform"
          style={{ 
            backfaceVisibility: 'hidden', 
            transform: 'translateZ(0)',
            imageRendering: 'auto'
          }}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          loading="lazy"
        />

        {/* Gradient Overlay on Hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Badges Container */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between z-10">
          <div className="flex flex-col gap-2">
            {product.isNew && (
              <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg backdrop-blur-sm">
                <Icon name="Sparkles" size={12} />
                New
              </span>
            )}
            {discountPercentage > 0 && (
              <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-lg backdrop-blur-sm">
                <Icon name="Tag" size={12} />
                {discountPercentage}% OFF
              </span>
            )}
          </div>

          {/* Wishlist Button - Shows on Hover */}
          {onToggleWishlist && (
            <button
              onClick={handleWishlistToggle}
              className={`p-2.5 rounded-xl backdrop-blur-md transition-all duration-300 transform ${
                isInWishlist 
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/50 opacity-100 scale-100' 
                  : 'bg-white/90 text-gray-600 hover:bg-rose-500 hover:text-white hover:shadow-lg hover:shadow-rose-500/50 dark:bg-gray-800/90 dark:text-gray-300 opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100'
              }`}
              aria-label={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
            >
              <Icon name="Heart" size={18} className={isInWishlist ? 'fill-current' : ''} />
            </button>
          )}
        </div>

        {outOfStock && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-20">
            <div className="bg-white/95 dark:bg-gray-900/95 px-6 py-3 rounded-xl shadow-2xl">
              <span className="text-gray-900 dark:text-white font-bold text-sm">Out of Stock</span>
            </div>
          </div>
        )}
      </div>

      {/* Content Container */}
      <div className="flex flex-col flex-grow p-4 bg-white dark:bg-gray-900">
        {/* Product Name */}
        <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white line-clamp-2 leading-snug mb-3 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
          {product.name || 'Unnamed Product'}
        </h3>

        {/* Price & Rating Section */}
        <div className="mt-auto">
          <div className="flex items-end justify-between gap-3">
            {/* Price */}
            <div className="flex flex-col">
              {discountPercentage > 0 && (
                <span className="text-xs text-gray-400 dark:text-gray-500 line-through mb-1">
                  ${formatPrice(product.originalPrice)}
                </span>
              )}
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg sm:text-xl font-black text-gray-900 dark:text-white">
                  ${formatPrice(product.price)}
                </span>
              </div>
            </div>

            {/* Rating */}
            {product.rating != null && product.rating > 0 && (
              <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1.5 rounded-lg">
                <Icon name="Star" size={14} className="text-amber-400 fill-current" />
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  {product.rating.toFixed(1)}
                </span>
              </div>
            )}
          </div>

          {/* Quick View Button - Shows on Hover */}
          <div className="mt-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <div className="w-full bg-gradient-to-r from-primary-600 to-primary-500 text-white text-center text-sm font-bold py-2.5 rounded-lg shadow-lg shadow-primary-500/30">
              Quick View
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default React.memo(ProductCardGrid);