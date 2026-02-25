"use client";

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Icon from '@/components/AppIcon';
import SmartImage from '@/components/ui/SmartImage';
import api from '@/services/api';

interface RecommendedProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  image?: string;
  rating?: number;
  isAvailable: boolean;
}

const SALEOR_URL = process.env.NEXT_PUBLIC_SALEOR_URL || 'http://saleor-api:8000';

const CartRecommendations: React.FC = () => {
  const [products, setProducts] = useState<RecommendedProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecommendations = async () => {
      try {
        const response = await api.post('/api/products', {
          first: 8,
          sortBy: { field: 'CREATED_AT', direction: 'DESC' },
          filter: {}
        });
        
        if (response.data?.data?.products) {
          setProducts(response.data.data.products.slice(0, 8));
        }
      } catch (error) {
        console.error('Failed to fetch recommendations:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, []);

  const formatPrice = useCallback((price: number) => {
    return new Intl.NumberFormat('en-US').format(price);
  }, []);

  const calculateDiscount = useCallback((original?: number, current?: number) => {
    if (!original || !current || original <= current) return 0;
    return Math.round(((original - current) / original) * 100);
  }, []);

  const getImageUrl = useCallback((image?: string) => {
    if (!image || image.trim() === '') return undefined;
    if (image.startsWith('http')) return image;
    const relativePath = image.startsWith('/media') ? image : `/media/${image}`;
    return `${SALEOR_URL}${relativePath}`;
  }, []);

  if (loading) {
    return (
      <section className="py-8 md:py-12 bg-white dark:bg-gray-900">
        <div className="container mx-auto px-4">
          <div className="animate-pulse">
            <div className="h-6 md:h-8 bg-gray-200 dark:bg-gray-700 rounded w-48 md:w-64 mb-6 md:mb-8" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-gray-100 dark:bg-gray-800 rounded-xl h-64 md:h-80" />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (products.length === 0) return null;

  return (
    <section className="py-8 md:py-12 bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 border-t border-gray-200 dark:border-gray-700">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="p-1.5 md:p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg flex-shrink-0">
              <Icon name="Sparkles" size={20} className="md:w-6 md:h-6 text-primary-600 dark:text-primary-400" />
            </div>
            <div>
              <h2 className="text-xl md:text-2xl lg:text-3xl font-black text-gray-900 dark:text-white">
                You May Also Like
              </h2>
              <p className="text-xs md:text-sm text-gray-600 dark:text-gray-400 mt-0.5 md:mt-1">
                Recommended for you
              </p>
            </div>
          </div>
          <Link
            href="/products"
            className="hidden sm:flex items-center gap-2 text-sm font-bold text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 transition-colors flex-shrink-0"
          >
            View All
            <Icon name="ArrowRight" size={16} />
          </Link>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4 lg:gap-6">
          {products.map((product) => {
            const discount = calculateDiscount(product.originalPrice, product.price);
            const imageUrl = getImageUrl(product.image);
            
            return (
              <Link
                key={product.id}
                href={`/product/${product.slug}`}
                className="group bg-white dark:bg-gray-800 rounded-lg md:rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-xl hover:shadow-primary-500/10 transition-all duration-300"
              >
                {/* Image */}
                <div className="relative aspect-square overflow-hidden bg-gray-100 dark:bg-gray-700">
                  <SmartImage
                    src={imageUrl}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    style={{ 
                      backfaceVisibility: 'hidden', 
                      transform: 'translateZ(0)',
                      imageRendering: 'auto'
                    }}
                    sizes="(max-width: 768px) 50vw, 25vw"
                    loading="lazy"
                  />
                  
                  {discount > 0 && (
                    <div className="absolute top-1.5 md:top-2 left-1.5 md:left-2 bg-gradient-to-r from-rose-500 to-pink-500 text-white text-[10px] md:text-xs font-bold px-1.5 md:px-2 py-0.5 md:py-1 rounded-md md:rounded-lg shadow-lg">
                      {discount}% OFF
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="p-2 md:p-3 lg:p-4">
                  <h3 className="text-xs md:text-sm font-bold text-gray-900 dark:text-white line-clamp-2 mb-1.5 md:mb-2 leading-tight group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors min-h-[32px] md:min-h-[40px]">
                    {product.name}
                  </h3>

                  <div className="flex items-center justify-between gap-1">
                    <div className="flex flex-col">
                      {discount > 0 && (
                        <span className="text-[10px] md:text-xs text-gray-400 line-through">
                          ${formatPrice(product.originalPrice!)}
                        </span>
                      )}
                      <span className="text-sm md:text-base lg:text-lg font-black text-gray-900 dark:text-white">
                        ${formatPrice(product.price)}
                      </span>
                    </div>

                    {product.rating && product.rating > 0 && (
                      <div className="flex items-center gap-0.5 md:gap-1 bg-amber-50 dark:bg-amber-900/20 px-1.5 md:px-2 py-0.5 md:py-1 rounded-md md:rounded-lg flex-shrink-0">
                        <Icon name="Star" size={10} className="md:w-3 md:h-3 text-amber-400 fill-current" />
                        <span className="text-[10px] md:text-xs font-bold text-amber-600 dark:text-amber-400">
                          {product.rating.toFixed(1)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Mobile View All Button */}
        <div className="mt-6 md:mt-8 sm:hidden">
          <Link
            href="/products"
            className="flex items-center justify-center gap-2 w-full py-3 bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 rounded-xl font-bold hover:bg-primary-100 dark:hover:bg-primary-900/30 transition-colors text-sm"
          >
            View All Products
            <Icon name="ArrowRight" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default CartRecommendations;
