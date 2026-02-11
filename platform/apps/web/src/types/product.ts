// src/types/product.ts

import type { Variant } from './variant'; // ✅ Import Variant from the canonical source

// تایپ برای آیتم‌های فیلتر (مثل دسته‌بندی‌ها، برندها و غیره)
export interface FilterItem {
  id: string;
  name: string;
}

// تایپ برای فیلترهای فعال
export interface ActiveFilters {
  priceRange?: { min: number | null; max: number | null };
  categories?: FilterItem[];
  brands?: FilterItem[];
  materials?: FilterItem[];
  features?: FilterItem[];
}

// تایپ برای گزینه‌های مرتب‌سازی
export type SortValue = 'newest' | 'price_low' | 'price_high' | 'rating';

// تایپ برای نوع فیلترهای آرایه‌ای
export type ArrayFilterType = 'categories' | 'brands' | 'materials' | 'features';

// تایپ پایه برای محصول
export interface BaseProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number;
  image?: string;
}

// تایپ کامل برای محصول
export interface Product extends BaseProduct {
  rating?: number | null;
  stock?: number;
  isAvailable: boolean;
  cursor?: string;
  description?: string;
  seoDescription?: string;
  reviewCount?: number;
  externalReference?: string;
  category?: { name: string; slug: string };
  pricing?: {
    priceRange?: {
      start?: { gross?: { amount: number } };
      stop?: { gross?: { amount: number } };
    };
  };
  media?: { url: string }[];
  thumbnail?: { url: string; alt?: string };
  variants?: Variant[];
}