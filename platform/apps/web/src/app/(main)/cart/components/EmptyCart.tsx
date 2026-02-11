// components/cart/EmptyCart.tsx
"use client";

import React, { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Icon from '@/components/AppIcon';
import Button from '@/components/ui/Button';
import Image from 'next/image';

// --- تعریف تایپ‌ها ---
interface Category {
  name: string;
  icon: string;
  path: string;
  description: string;
}

interface PopularProduct {
  id: number;
  name: string;
  image: string;
  price: number;
  originalPrice?: number | null;
}

const categories: Category[] = [
  {
    name: 'ظروف پلاستیکی',
    icon: 'Package',
    path: '/products?category=containers',
    description: 'ظروف غذا و نگهداری'
  },
  {
    name: 'کیسه و نایلون',
    icon: 'ShoppingBag',
    path: '/products?category=bags',
    description: 'کیسه خرید و بسته‌بندی'
  },
  {
    name: 'بطری و قوطی',
    icon: 'Bottle',
    path: '/products?category=bottles',
    description: 'بطری آب و شوینده'
  },
  {
    name: 'لوازم خانگی',
    icon: 'Home',
    path: '/products?category=household',
    description: 'سطل و لوازم آشپزخانه'
  }
];

const popularProducts: PopularProduct[] = [
  {
    id: 1,
    name: 'ظرف نگهداری غذا ۱ لیتری',
    image: 'https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=300&h=300&fit=crop',
    price: 45000,
    originalPrice: 55000
  },
  {
    id: 2,
    name: 'کیسه خرید مقاوم',
    image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=300&h=300&fit=crop',
    price: 25000,
    originalPrice: null
  },
  {
    id: 3,
    name: 'بطری آب ۱ لیتری',
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=300&h=300&fit=crop',
    price: 35000,
    originalPrice: 40000
  }
];

const EmptyCart: React.FC = () => {
  const router = useRouter();

  const formatPrice = useCallback((price: number) => {
    return new Intl.NumberFormat('fa-IR').format(price);
  }, []);

  const formatPersianNumber = useCallback((num: number | string) => {
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    return num.toString().replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)]);
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Empty Cart Illustration */}
      <div className="text-center mb-8">
        <div className="w-32 h-32 mx-auto mb-6 bg-secondary-100 rounded-full flex items-center justify-center">
          <Icon name="ShoppingCart" size={64} className="text-secondary-400" />
        </div>
        
        <h1 className="text-2xl font-bold text-text-primary mb-2">
          سبد خرید شما خالی است
        </h1>
        
        <p className="text-secondary-600 mb-6 max-w-md mx-auto">
          هنوز محصولی به سبد خرید خود اضافه نکرده‌اید. از محصولات متنوع ما دیدن کنید و خرید خود را شروع کنید.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            variant="primary"
            size="lg"
            onClick={() => router.push('/products')}
            iconName="ArrowRight"
            iconPosition="right"
          >
            مشاهده همه محصولات
          </Button>
          
          <Button
            variant="outline"
            size="lg"
            onClick={() => router.push('/home-page')}
            iconName="Home"
            iconPosition="right"
          >
            بازگشت به صفحه اصلی
          </Button>
        </div>
      </div>

      {/* Product Categories */}
      <div className="mb-12">
        <h2 className="text-xl font-semibold text-text-primary mb-6 text-center">
          دسته‌بندی محصولات
        </h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((category, index) => (
            <Link
              key={index}
              href={category.path}
              className="p-6 bg-surface border border-border rounded-lg hover:shadow-elevation-2 hover:border-primary-200 transition-all duration-200 text-center group"
            >
              <div className="w-12 h-12 mx-auto mb-3 bg-primary-50 rounded-lg flex items-center justify-center group-hover:bg-primary-100 transition-colors duration-200">
                <Icon name={category.icon} size={24} className="text-primary-600" />
              </div>
              
              <h3 className="font-medium text-text-primary mb-1 group-hover:text-primary-700 transition-colors duration-200">
                {category.name}
              </h3>
              
              <p className="text-sm text-secondary-600">
                {category.description}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* Popular Products */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-text-primary mb-6 text-center">
          محصولات پرفروش
        </h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {popularProducts.map((product) => (
            <div
              key={product.id}
              className="bg-surface border border-border rounded-lg overflow-hidden hover:shadow-elevation-2 transition-all duration-200 group cursor-pointer"
              onClick={() => router.push(`/product-detail-page/${product.id}`)}
            >
              <div className="aspect-square relative overflow-hidden bg-secondary-50">
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  style={{ objectFit: 'cover' }}
                  className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              
              <div className="p-4">
                <h3 className="font-medium text-text-primary mb-2 line-clamp-2 group-hover:text-primary-700 transition-colors duration-200">
                  {product.name}
                </h3>
                
                <div className="flex items-center justify-between">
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
                  
                  <Button
                    variant="primary"
                    size="sm"
                    iconName="Plus"
                    className="opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                  >
                    افزودن
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Help Section */}
      <div className="bg-secondary-50 rounded-lg p-6 text-center">
        <Icon name="HelpCircle" size={32} className="text-secondary-500 mx-auto mb-3" />
        <h3 className="font-medium text-text-primary mb-2">
          نیاز به راهنمایی دارید؟
        </h3>
        <p className="text-secondary-600 mb-4">
          تیم پشتیبانی ما آماده کمک به شما است
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            variant="outline"
            size="md"
            iconName="Phone"
            iconPosition="right"
          >
            تماس با پشتیبانی
          </Button>
          <Button
            variant="ghost"
            size="md"
            iconName="MessageCircle"
            iconPosition="right"
          >
            چت آنلاین
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EmptyCart;