import React, { useState, useEffect, memo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
// 👇 اتصال به همون فایل کمکی هوشمند که دامین‌ها رو درست میکنه
import { getStrapiMediaUrl } from '../../lib/strapi'; 

// ============================================================================
// Types
// ============================================================================

interface StrapiImage {
  id: number;
  url: string;
  alternativeText?: string | null;
  name: string;
}

interface CategoryItem {
  id: number;
  title: string;
  link: string;
  // 👇 تغییر مهم: عکس ممکنه آرایه باشه (Strapi v5) یا آبجکت تکی یا نال
  image?: StrapiImage | StrapiImage[] | null;
}

interface CategoryShowcaseProps {
  title?: string;
  categories: CategoryItem[];
  fallbackImage?: string;
}

// ============================================================================
// Helper Components
// ============================================================================

const SkeletonLoader: React.FC<{ width?: string; height?: string }> = ({ width = 'w-28', height = 'h-28' }) => (
  <div className={`animate-pulse flex-shrink-0 ${width} ${height} rounded-2xl bg-gray-300 dark:bg-gray-700 flex flex-col items-center justify-center`}>
    <div className="w-full h-full bg-gray-400 dark:bg-gray-600 rounded-2xl" />
  </div>
);

// ============================================================================
// Main Component
// ============================================================================

const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({ title, categories, fallbackImage }) => {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // شبیه‌سازی لودینگ (میتونی کمترش کنی)
    const timer = setTimeout(() => setIsLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  if (!categories?.length) {
    // اگر کتگوری نبود، چیزی رندر نکن (یا پیام خالی بودن بذار)
    return (
      <section className="bg-white dark:bg-gray-950 py-6">
        <div className="mx-auto max-w-7xl px-4 text-center">
          <p className="text-gray-900 dark:text-gray-100 font-medium">هیچ دسته‌بندی‌ای یافت نشد.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-white dark:bg-gray-950 pt-2" aria-labelledby={title ? 'category-title' : undefined}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {title && (
          <header className="mb-5">
            <h2 id="category-title" className="text-lg font-bold text-gray-900 dark:text-gray-100">
              {title}
            </h2>
          </header>
        )}
        
        <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2">
          {isLoading
            ? Array.from({ length: categories.length }).map((_, index) => (
                <SkeletonLoader key={index} />
              ))
            : categories.map((category) => {
                
                // 🛠️ FIX: استخراج هوشمند عکس از آرایه یا آبجکت
                let imageObj: StrapiImage | null = null;

                if (Array.isArray(category.image) && category.image.length > 0) {
                  // اگر آرایه بود، اولی رو بردار
                  imageObj = category.image[0];
                } else if (category.image && !Array.isArray(category.image)) {
                  // اگر آبجکت بود، خودش رو بردار
                  imageObj = category.image as StrapiImage;
                }

                // گرفتن URL خام از استرپی یا فال‌بک
                const rawUrl = imageObj?.url || fallbackImage;

                // 🛑 گارد: اگه کلاً هیچی نبود، این آیتم رو نشون نده
                if (!rawUrl) return null;

                // 🚀 تبدیل نهایی آدرس با تابع کمکی (localhost -> pixelstack.cloud)
                const finalSrc = getStrapiMediaUrl(rawUrl);
                const altText = imageObj?.alternativeText || category.title;

                return (
                  <Link
                    key={category.id}
                    href={category.link || '/'}
                    aria-label={`مشاهده دسته‌بندی ${category.title}`}
                    className="flex-shrink-0 w-28 h-28 rounded-2xl bg-gray-100 dark:bg-gray-800 shadow-sm relative overflow-hidden hover:shadow-md hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400"
                  >
                    <Image
                      src={finalSrc}
                      alt={altText}
                      fill
                      sizes="112px"
                      className="object-cover"
                      loading="lazy"
                      // priority رو فالس میذاریم چون معمولا اسلایدر بالای صفحه اولویت داره
                      priority={false}
                    />
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                      <span className="text-xs font-medium text-white text-center line-clamp-2">
                        {category.title}
                      </span>
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>
      
      {/* استایل مخفی کردن اسکرول‌بار */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </section>
  );
};

export default memo(CategoryShowcase);