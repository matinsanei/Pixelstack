// components/cart/CrossSellRecommendations.tsx
"use client";

import React, { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Icon from '@/components/AppIcon';
import Button from '@/components/ui/Button';

// --- Type Definitions ---
interface Product {
  id: number;
  name: string;
  image: string;
  price: number;
  originalPrice?: number | null;
  rating: number;
  reviewCount: number;
  features: string[];
  badge?: 'پرفروش' | 'جدید' | 'تخفیف ویژه' | null;
}

interface CrossSellRecommendationsProps {
  onAddToCart: (productId: string, quantity: number) => Promise<void>;
}

const recommendedProducts: Product[] = [
  {
    id: 101,
    name: 'ظرف نگهداری غذا ۵۰۰ میلی‌لیتری',
    image: 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=400&h=400&fit=crop',
    price: 35000,
    originalPrice: 42000,
    rating: 4.5,
    reviewCount: 128,
    features: ['ضد نشت', 'قابل شستشو در ماشین ظرفشویی', 'مقاوم در برابر حرارت'],
    badge: 'پرفروش'
  },
  {
    id: 102,
    name: 'کیسه خرید تاشو مقاوم',
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400&h=400&fit=crop',
    price: 28000,
    originalPrice: null,
    rating: 4.8,
    reviewCount: 95,
    features: ['قابل تا شدن', 'ظرفیت ۲۰ کیلوگرم', 'ضد آب'],
    badge: 'جدید'
  },
  {
    id: 103,
    name: 'بطری آب ورزشی ۷۵۰ میلی‌لیتر',
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop',
    price: 45000,
    originalPrice: 55000,
    rating: 4.3,
    reviewCount: 76,
    features: ['درپوش ضد نشت', 'مناسب ورزش', 'بدون BPA'],
    badge: 'تخفیف ویژه'
  },
  {
    id: 104,
    name: 'سطل زباله پدالی ۱۰ لیتری',
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=400&fit=crop',
    price: 125000,
    originalPrice: null,
    rating: 4.6,
    reviewCount: 203,
    features: ['پدال فلزی', 'درپوش آرام بسته شو', 'ضد بو'],
    badge: null
  }
];

const CrossSellRecommendations: React.FC<CrossSellRecommendationsProps> = ({ onAddToCart }) => {
  const router = useRouter();

  const formatPrice = useCallback((price: number): string => {
    return new Intl.NumberFormat('fa-IR').format(price);
  }, []);

  const formatPersianNumber = useCallback((num: number | string): string => {
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    return num.toString().replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)]);
  }, []);

  const renderStars = useCallback((rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

    return (
      <div className="flex items-center gap-0.5">
        {[...Array(fullStars)].map((_, i) => (
          <Icon key={i} name="Star" size={14} className="text-accent fill-current" />
        ))}
        {hasHalfStar && (
          <Icon name="StarHalf" size={14} className="text-accent fill-current" />
        )}
        {[...Array(emptyStars)].map((_, i) => (
          <Icon key={i} name="Star" size={14} className="text-secondary-300" />
        ))}
      </div>
    );
  }, []);

  const getBadgeColor = useCallback((badge: Product['badge']): string => {
    switch (badge) {
      case 'پرفروش':
        return 'bg-success-100 text-success-700';
      case 'جدید':
        return 'bg-primary-100 text-primary-700';
      case 'تخفیف ویژه':
        return 'bg-accent-100 text-accent-700';
      default:
        return 'bg-secondary-100 text-secondary-700';
    }
  }, []);

  const handleProductAddToCart = async (product: Product) => {
    try {
      // ✅ تبدیل id به string قبل از ارسال به تابع onAddToCart
      await onAddToCart(product.id.toString(), 1);
    } catch (error) {
      console.error('Error adding to cart:', error);
    }
  };

  return (
    <div className="mt-12 pt-8 border-t border-border">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-text-primary mb-1">
            محصولات پیشنهادی
          </h2>
          <p className="text-sm text-secondary-600">
            محصولاتی که ممکن است مورد علاقه شما باشد
          </p>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/products')}
          iconName="ArrowLeft"
          iconPosition="left"
          className="hidden sm:flex"
        >
          مشاهده همه
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {recommendedProducts.map((product) => (
          <div
            key={product.id}
            className="bg-surface border border-border rounded-lg overflow-hidden hover:shadow-elevation-2 transition-all duration-200 group"
          >
            {/* Product Image */}
            <div className="relative aspect-square overflow-hidden bg-secondary-50">
              <Image
                src={product.image}
                alt={product.name}
                width={400}
                height={400}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              
              {/* Badge */}
              {product.badge && (
                <div className={`absolute top-2 right-2 px-2 py-1 rounded-md text-xs font-medium ${getBadgeColor(product.badge)}`}>
                  {product.badge}
                </div>
              )}

              {/* Quick View Button */}
              <button
                onClick={() => router.push(`/product/${product.id}`)}
                className="absolute inset-0 bg-black/0 hover:bg-black/20 transition-colors duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100"
              >
                <div className="bg-white rounded-full p-2 shadow-elevation-2">
                  <Icon name="Eye" size={20} className="text-text-primary" />
                </div>
              </button>
            </div>

            {/* Product Info */}
            <div className="p-4">
              <h3 className="font-medium text-text-primary mb-2 line-clamp-2 group-hover:text-primary-700 transition-colors duration-200">
                {product.name}
              </h3>

              {/* Rating */}
              <div className="flex items-center gap-2 mb-2">
                {renderStars(product.rating)}
                <span className="text-xs text-secondary-500">
                  ({formatPersianNumber(product.reviewCount)})
                </span>
              </div>

              {/* Features */}
              <div className="mb-3">
                {product.features.slice(0, 2).map((feature, index) => (
                  <div key={index} className="flex items-center gap-1 text-xs text-secondary-600 mb-1">
                    <Icon name="Check" size={12} className="text-success-600 flex-shrink-0" />
                    <span>{feature}</span>
                  </div>
                ))}
              </div>

              {/* Price */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex flex-col">
                  <span className="text-lg font-semibold text-primary-700">
                    {formatPersianNumber(formatPrice(product.price))} ﷼
                  </span>
                  {product.originalPrice && (
                    <span className="text-sm text-secondary-500 line-through">
                      {formatPersianNumber(formatPrice(product.originalPrice))} ﷼
                    </span>
                  )}
                </div>
                
                {product.originalPrice && product.originalPrice > product.price && (
                  <div className="bg-error-100 text-error-700 text-xs font-medium px-2 py-1 rounded-md">
                    {formatPersianNumber(Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100))}%
                  </div>
                )}
              </div>

              {/* Add to Cart Button */}
              <Button
                variant="primary"
                size="sm"
                fullWidth
                onClick={() => handleProductAddToCart(product)}
                iconName="ShoppingCart"
                iconPosition="right"
                className="group-hover:shadow-elevation-1 transition-shadow duration-200"
              >
                افزودن به سبد
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Mobile View All Button */}
      <div className="mt-6 text-center sm:hidden">
        <Button
          variant="outline"
          size="md"
          onClick={() => router.push('/products')}
          iconName="ArrowLeft"
          iconPosition="left"
        >
          مشاهده همه محصولات
        </Button>
      </div>
    </div>
  );
};

export default CrossSellRecommendations;