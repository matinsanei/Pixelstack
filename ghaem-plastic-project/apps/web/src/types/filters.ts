// مسیر: src/types/filters.ts

// تایپ برای آیتم‌های فیلتر (مانند دسته‌بندی‌ها، برندها)
export interface FilterItem {
  id: string; // سازگار با API که id را به‌صورت string برمی‌گرداند
  name: string;
  slug?: string; // اختیاری برای ساخت URL
  count?: number; // اختیاری برای تعداد آیتم‌ها
}

// تایپ برای داده‌های متادیتای فیلترها که از API دریافت می‌شود
export interface FilterData {
  categories: FilterItem[];
  brands: FilterItem[];
  materials: FilterItem[];
  priceRange: { min: number; max: number };
}

// تایپ برای فیلترهای فعال
export interface ActiveFilters {
  priceRange?: { min: number | null; max: number | null };
  categories?: FilterItem[];
  brands?: FilterItem[];
  materials?: FilterItem[];
  features?: FilterItem[];
}

// تایپ برای نوع فیلترهای آرایه‌ای
export type ArrayFilterType = keyof Omit<ActiveFilters, 'priceRange'>;

// تایپ برای گزینه‌های مرتب‌سازی
export type SortValue = 'newest' | 'oldest' | 'price-low' | 'price-high' | 'rating' | 'name-asc' | 'name-desc';

// مپ مرتب‌سازی
export const sortMap: Record<SortValue, { field: string; direction: 'ASC' | 'DESC' }> = {
  newest: { field: 'CREATED_AT', direction: 'DESC' },
  oldest: { field: 'CREATED_AT', direction: 'ASC' },
  'price-low': { field: 'MINIMAL_PRICE', direction: 'ASC' },
  'price-high': { field: 'MINIMAL_PRICE', direction: 'DESC' },
  rating: { field: 'RATING', direction: 'DESC' },
  'name-asc': { field: 'NAME', direction: 'ASC' },
  'name-desc': { field: 'NAME', direction: 'DESC' },
};

export const ALL_SORT_VALUES: SortValue[] = Object.keys(sortMap) as SortValue[];

// تایپ برای واریانت‌ها
export interface Variant {
  id: string;
  name: string;
  quantityAvailable?: number;
  price?: number; // اختیاری، زیرا در API استفاده نشده
}

// تایپ برای محصول
export interface Product {
  id: string;
  name: string;
  slug: string;
  price: number;
  originalPrice?: number; // سازگار با پاسخ API
  image?: string; // سازگار با پاسخ API
  rating?: number | null; // سازگار با پاسخ API
  isAvailable: boolean; // سازگار با پاسخ API
  stock?: number; // سازگار با پاسخ API
  cursor?: string; // برای صفحه‌بندی
  isNew?: boolean; // اختیاری
  description?: string; // اختیاری
  seoDescription?: string; // اختیاری
  reviewCount?: number; // اختیاری
  externalReference?: string; // اختیاری
  category?: { name: string; slug: string }; // اختیاری
  pricing?: {
    priceRange?: {
      start?: { gross?: { amount: number } };
      stop?: { gross?: { amount: number } };
    };
  }; // اختیاری
  media?: { url: string }[]; // اختیاری
  variants?: Variant[]; // اختیاری
}
