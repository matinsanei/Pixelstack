import React from 'react';
import Link from 'next/link';
import Image from 'next/image'; // اضافه کردن برای بهینه‌سازی تصاویر
import { FiArrowLeft, FiGrid } from 'react-icons/fi';
import clsx from 'clsx';

// ============================================================================
// 1. تعریف تایپ‌ها (Interfaces) برای TypeScript
// ============================================================================
interface StrapiMedia {
  url: string;
  width?: number;
  height?: number;
}

interface CategoryItem {
  id: string | number;
  label: string;
  icon: StrapiMedia | StrapiMedia[];
  link?: string;
  productCount?: number;
}

interface CategoryGridProps {
  title: string;
  subtitle?: string;
  IconItem?: CategoryItem[];
  isLoading?: boolean;
  layout?: 'carousel' | 'grid';
  viewAllLink?: string;
}

// ============================================================================
// 2. هوک سفارشی برای مدیریت تصاویر Strapi با پشتیبانی از next/image
// ============================================================================
import { getStrapiMediaUrl } from '../../lib/strapi';

const useStrapiMedia = (mediaObject: CategoryItem['icon'] | undefined): { src: string } => {
  const fallbackImage = { src: '/fallback-category-image.svg' };

  const image = Array.isArray(mediaObject) ? mediaObject[0] : mediaObject;

  if (!image?.url) {
    return fallbackImage;
  }

  const src = getStrapiMediaUrl(image.url) || fallbackImage.src;
  return { src };
};

// ============================================================================
// 3. کامپوننت اسکلتون با رعایت نسبت ابعاد ثابت و بهینه‌سازی
// ============================================================================
const SkeletonCardComponent: React.FC<{ layout: 'carousel' | 'grid' }> = ({ layout }) => (
  <div
    className={clsx('flex-shrink-0', {
      'w-4/5 sm:w-72': layout === 'carousel',
      'w-full': layout === 'grid', // برای grid، عرض کامل برای مدیریت توسط parent grid
    })}
  >
    <div className="aspect-[3/4] w-full animate-pulse rounded-2xl bg-gray-200"></div>
  </div>
);

SkeletonCardComponent.displayName = 'SkeletonCard';
const SkeletonCard = React.memo(SkeletonCardComponent);

// ============================================================================
// 4. کامپوننت کارت با نسبت ابعاد ثابت، طراحی واکنش‌گرا، و بهینه‌سازی با next/image
// ============================================================================
const IconCardComponent: React.FC<{ item: CategoryItem; layout: 'carousel' | 'grid' }> = ({ item, layout }) => {
  const { src } = useStrapiMedia(item.icon);

  return (
    <div
      className={clsx('group relative flex-shrink-0 opacity-0 animate-fade-in', {
        'w-4/5 sm:w-72': layout === 'carousel',
        'w-full': layout === 'grid', // برای grid، عرض کامل برای مدیریت توسط parent
      })}
    >
      <Link
        href={item.link || '#'}
        aria-label={`کاوش در دسته‌بندی: ${item.label}`}
        className="block aspect-[3/4] w-full overflow-hidden rounded-2xl bg-gray-100 shadow-md transition-shadow duration-300 ease-in-out hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-100"
      >
        <div className="relative h-full w-full">
          <Image
            src={src}
            alt={item.label || 'تصویر دسته‌بندی'}
            fill // جایگزین absolute inset-0 برای بهینه‌سازی
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" // بهینه‌سازی سایزها
            loading="lazy"
            priority={false} // غیرفعال کردن priority برای لود lazy واقعی
            quality={75} // کاهش کیفیت برای سرعت بیشتر، قابل تنظیم
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300"
          />
          <div className="absolute inset-0 flex flex-col justify-end p-4 text-white sm:p-5">
            <h3
              className="text-lg font-bold tracking-tight drop-shadow-md sm:text-xl opacity-0 animate-fade-in"
            >
              {item.label}
            </h3>
            <div
              className="mt-2 flex items-center justify-between text-xs sm:mt-3 sm:text-sm opacity-0 animate-fade-in animation-delay-100"
            >
              {item.productCount !== undefined && (
                <p className="rounded-full bg-black/30 px-2.5 py-1 font-semibold backdrop-blur-sm">
                  {`${item.productCount} محصول`}
                </p>
              )}
              <div className="flex items-center gap-1.5 font-bold text-blue-300 transition-colors hover:text-white">
                <span>مشاهده</span>
                <FiArrowLeft className="transition-transform duration-300 group-hover:-translate-x-1" />
              </div>
            </div>
          </div>
        </div>
      </Link>
    </div>
  );
};

IconCardComponent.displayName = 'IconCard';
const IconCard = React.memo(IconCardComponent);

// ============================================================================
// 5. کامپوننت اصلی با چیدمان واکنش‌گرا، اسکرول افقی روان، و تمایز واقعی بین grid و carousel
// ============================================================================
const CategoryGridComponent: React.FC<CategoryGridProps> = ({
  title,
  subtitle = 'دسته‌بندی‌های محبوب ما را بررسی کنید و بهترین‌ها را بیابید.',
  IconItem: icons = [],
  isLoading = false,
  layout = 'carousel',
  viewAllLink = '/categories',
}) => {
  const hasContent = icons.length > 0;

  const containerClasses = clsx('mt-8', {
    // برای carousel: اسکرول افقی با snap
    'flex snap-x snap-mandatory scroll-p-4 flex-row items-stretch gap-4 overflow-x-auto pb-6 no-scrollbar sm:gap-6 sm:scroll-p-6': layout === 'carousel',
    // برای grid: استفاده از grid layout واقعی بدون اسکرول افقی
    'grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4': layout === 'grid',
  });

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-24 lg:px-8">
      <div className="text-center">
        <h2
          className="bg-gradient-to-br from-gray-900 to-gray-600 bg-clip-text text-3xl font-extrabold tracking-tighter text-transparent sm:text-4xl lg:text-5xl opacity-0 animate-fade-in"
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className="mx-auto mt-4 max-w-2xl text-base text-gray-600 sm:text-lg opacity-0 animate-fade-in animation-delay-100"
          >
            {subtitle}
          </p>
        )}
      </div>

      <div
        className={containerClasses}
      >
        {isLoading
          ? Array.from({ length: layout === 'grid' ? 8 : 4 }).map((_, index) => <SkeletonCard key={index} layout={layout} />) // بیشتر اسکلتون برای grid
          : hasContent
            ? icons.map((item) => (
              <IconCard key={item.id} item={item} layout={layout} />
            ))
            : (
              <div className="col-span-full py-12 text-center text-gray-500">
                <p>در حال حاضر دسته‌بندی برای نمایش وجود ندارد.</p>
              </div>
            )}
      </div>

      {hasContent && viewAllLink && (
        <div
          className="mt-12 text-center opacity-0 animate-fade-in animation-delay-200"
        >
          <Link href={viewAllLink} className="inline-flex items-center gap-2 rounded-full bg-gray-900 px-6 py-3 text-base font-semibold text-white shadow-lg transition-all duration-200 ease-in-out hover:scale-105 hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
            <FiGrid />
            <span>مشاهده همه</span>
          </Link>
        </div>
      )}
    </section>
  );
};

CategoryGridComponent.displayName = 'CategoryGrid';
const CategoryGrid = React.memo(CategoryGridComponent);

// اضافه کردن استایل برای حذف اسکرولبار در carousel
// لطفاً این استایل‌ها را به فایل CSS جهانی یا _app.js اضافه کنید:
/*
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }
*/

export default CategoryGrid;