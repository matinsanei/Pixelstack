"use client";

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Icon from '@/shared/ui/AppIcon';
import { formatMoney } from '@/lib/format-money';
import { productHref } from '@/shared/utils/product-url';
import api from '@/services/api';
import { useLocale, useTranslations } from 'next-intl';

interface RecommendedProduct {
  id: string;
  globalId?: string;
  name: string;
  slug: string;
  price: number | string;
  originalPrice?: number | string;
  currency?: string | null;
  image?: string;
  rating?: number;
  isAvailable: boolean;
}

// NOTE: Frontend should only connect to backend API, not directly to Saleor.
// This URL is kept for reference but should be accessed through the backend.

const CartRecommendations: React.FC = () => {
  const locale = useLocale();
  const t = useTranslations('cart');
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

  const calculateDiscount = useCallback((original?: number | string, current?: number | string) => {
    const orig = Number(original);
    const curr = Number(current);
    if (!orig || !curr || orig <= curr) return 0;
    return Math.round(((orig - curr) / orig) * 100);
  }, []);

  const getImageUrl = useCallback((image?: string) => {
    if (!image || image.trim() === '') return undefined;
    if (image.startsWith('http')) return image;
    const relativePath = image.startsWith('/media') ? image : `/media/${image}`;
    return relativePath;
  }, []);

  if (loading) {
    return (
      <section className="py-8 md:py-12 bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
        <div className="container mx-auto px-4">
          <div className="animate-pulse">
            <div className="h-6 md:h-8 bg-gray-200 dark:bg-[#1e1e27] rounded w-48 md:w-64 mb-6 md:mb-8" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-gray-100 dark:bg-[#141419] rounded-xl h-64 md:h-80 border border-gray-200 dark:border-white/5" />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (products.length === 0) return null;

  return (
    <section className="py-8 md:py-12 bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="p-1.5 md:p-2 bg-purple-100 dark:bg-purple-500/10 rounded-lg flex-shrink-0">
              <Icon name="Sparkles" size={20} className="md:w-6 md:h-6 text-purple-600 dark:text-[#C084FC]" />
            </div>
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-bold text-gray-900 dark:text-[#E6E6E6]">
                {t('youMayAlsoLike')}
              </h2>
              <p className="text-[11px] md:text-xs text-gray-500 dark:text-[#9CA3AF] mt-0.5">
                {t('recommendedForYou')}
              </p>
            </div>
          </div>
          <Link
            href="/products"
            className="hidden sm:flex items-center gap-2 text-sm font-semibold text-purple-600 dark:text-[#C084FC] hover:text-purple-700 dark:hover:text-[#D8B4FE] transition-colors flex-shrink-0"
          >
            {t('viewAll')}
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
                href={productHref(product, locale) || `/${locale}/product/${product.slug}`}
                className="group flex flex-col h-full bg-white dark:bg-[#141419] rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden hover:border-purple-300 dark:hover:border-purple-500/40 hover:shadow-xl hover:shadow-purple-500/5 dark:hover:shadow-purple-500/20 transition-all duration-300"
              >
                {/* Image Container — padding-bottom hack for bulletproof 1:1 */}
                <div className="relative w-full pb-[100%] overflow-hidden bg-gray-100 dark:bg-[#0c0c0e] flex-shrink-0">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={product.name}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Icon name="Package" size={40} className="text-gray-300 dark:text-gray-700" />
                    </div>
                  )}
                  
                  {discount > 0 && (
                    <div className="absolute top-2 left-2 bg-gradient-to-r from-red-500 to-rose-500 text-white text-[11px] md:text-xs font-bold px-1.5 md:px-2 py-0.5 md:py-1 rounded-md shadow-lg z-10">
                      {t('off', { discount })}
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex flex-col flex-1 p-3 md:p-4">
                  <h3 className="text-[13px] md:text-sm font-medium text-gray-900 dark:text-[#E6E6E6] line-clamp-2 mb-2 leading-snug group-hover:text-purple-600 dark:group-hover:text-[#C084FC] transition-colors min-h-[36px] md:min-h-[40px]">
                    {product.name}
                  </h3>

                  <div className="flex items-center justify-between gap-1 mt-auto pt-1">
                    <div className="flex flex-col">
                      {discount > 0 && (
                        <span className="text-[11px] font-normal text-gray-400 dark:text-[#6B7280] line-through">
                          {formatMoney(Number(product.originalPrice), product.currency, locale)}
                        </span>
                      )}
                      <span className="text-sm md:text-[15px] font-semibold text-gray-900 dark:text-[#E6E6E6]">
                        {formatMoney(Number(product.price), product.currency, locale)}
                      </span>
                    </div>

                    {product.rating && product.rating > 0 && (
                      <div className="flex items-center gap-0.5 bg-amber-50 dark:bg-amber-500/10 px-1.5 md:px-2 py-0.5 md:py-1 rounded-md">
                        <Icon name="Star" size={12} className="text-amber-400 fill-current" />
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-300">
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
            className="flex items-center justify-center gap-2 w-full py-3 bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-[#C084FC] rounded-xl font-bold hover:bg-purple-100 dark:hover:bg-purple-500/20 transition-colors text-sm border border-purple-200 dark:border-purple-500/20"
          >
            {t('viewAllProducts')}
            <Icon name="ArrowRight" size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default CartRecommendations;