import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowLeft, FiGrid } from 'react-icons/fi';
import clsx from 'clsx';

// ============================================================================
// 1. TypeScript Interfaces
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
// 2. Custom Hook for Strapi Media Management with next/image Support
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
// 3. Skeleton Component with Fixed Aspect Ratio
// ============================================================================
const SkeletonCardComponent: React.FC<{ layout: 'carousel' | 'grid' }> = ({ layout }) => (
  <div
    className={clsx('flex-shrink-0', {
      'w-4/5 sm:w-72': layout === 'carousel',
      'w-full': layout === 'grid',
    })}
  >
    <div className="aspect-[3/4] w-full animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-700"></div>
  </div>
);

SkeletonCardComponent.displayName = 'SkeletonCard';
const SkeletonCard = React.memo(SkeletonCardComponent);

// ============================================================================
// 4. Card Component with Fixed Aspect Ratio, Responsive Design, and next/image
// ============================================================================
const IconCardComponent: React.FC<{ item: CategoryItem; layout: 'carousel' | 'grid' }> = ({ item, layout }) => {
  const { src } = useStrapiMedia(item.icon);

  return (
    <div
      className={clsx('group relative flex-shrink-0 opacity-0 animate-fade-in', {
        'w-4/5 sm:w-72': layout === 'carousel',
        'w-full': layout === 'grid',
      })}
    >
      <Link
        href={item.link || '#'}
        aria-label={`Explore category: ${item.label}`}
        className="block aspect-[3/4] w-full overflow-hidden rounded-2xl bg-gray-100 dark:bg-gray-800 shadow-md transition-shadow duration-300 ease-in-out hover:shadow-xl focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-100 dark:focus-visible:ring-offset-gray-900"
      >
        <div className="relative h-full w-full">
          <Image
            src={src}
            alt={item.label || 'Category image'}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            loading="lazy"
            priority={false}
            quality={75}
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-300"
          />
          <div className="absolute inset-0 flex flex-col justify-end p-3 text-white sm:p-4">
            <h3
              className="text-base font-bold tracking-tight drop-shadow-md sm:text-lg opacity-0 animate-fade-in"
            >
              {item.label}
            </h3>
            <div
              className="mt-1.5 flex items-center justify-between text-xs sm:mt-2 sm:text-sm opacity-0 animate-fade-in animation-delay-100"
            >
              {item.productCount !== undefined && (
                <p className="rounded-full bg-black/30 px-2 py-0.5 font-semibold backdrop-blur-sm">
                  {`${item.productCount} products`}
                </p>
              )}
              <div className="flex items-center gap-1.5 font-bold text-blue-300 dark:text-blue-400 transition-colors hover:text-white">
                <span>View</span>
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
// 5. Main Component with Responsive Layout and Smooth Horizontal Scroll
// ============================================================================
const CategoryGridComponent: React.FC<CategoryGridProps> = ({
  title,
  subtitle = 'Explore our popular categories and find the best products.',
  IconItem: icons = [],
  isLoading = false,
  layout = 'carousel',
  viewAllLink = '/categories',
}) => {
  const hasContent = icons.length > 0;

  const containerClasses = clsx('mt-6', {
    // Carousel: horizontal scroll with snap
    'flex snap-x snap-mandatory scroll-p-3 flex-row items-stretch gap-3 overflow-x-auto pb-4 no-scrollbar sm:gap-4 sm:scroll-p-4': layout === 'carousel',
    // Grid: actual grid layout without horizontal scroll
    'grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 sm:gap-4': layout === 'grid',
  });

  return (
    <section className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-4 sm:py-8 lg:px-6 lg:py-12">
      <div className="text-center">
        <h2
          className="bg-gradient-to-br from-gray-900 to-gray-600 dark:from-gray-100 dark:to-gray-400 bg-clip-text text-2xl font-extrabold tracking-tighter text-transparent sm:text-3xl lg:text-4xl opacity-0 animate-fade-in"
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className="mx-auto mt-2 max-w-2xl text-sm text-gray-600 dark:text-gray-400 sm:text-base sm:mt-3 opacity-0 animate-fade-in animation-delay-100"
          >
            {subtitle}
          </p>
        )}
      </div>

      <div
        className={containerClasses}
      >
        {isLoading
          ? Array.from({ length: layout === 'grid' ? 8 : 4 }).map((_, index) => <SkeletonCard key={index} layout={layout} />)
          : hasContent
            ? icons.map((item) => (
              <IconCard key={item.id} item={item} layout={layout} />
            ))
            : (
              <div className="col-span-full py-8 text-center text-gray-500 dark:text-gray-400">
                <p>No categories available to display at this time.</p>
              </div>
            )}
      </div>

      {hasContent && viewAllLink && (
        <div
          className="mt-6 text-center sm:mt-8 opacity-0 animate-fade-in animation-delay-200"
        >
          <Link href={viewAllLink} className="inline-flex items-center gap-2 rounded-full bg-gray-900 dark:bg-gray-100 px-5 py-2.5 text-sm font-semibold text-white dark:text-gray-900 shadow-lg transition-all duration-200 ease-in-out hover:scale-105 hover:bg-gray-800 dark:hover:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 dark:focus-visible:ring-gray-100 focus-visible:ring-offset-2 sm:px-6 sm:py-3 sm:text-base">
            <FiGrid />
            <span>View All</span>
          </Link>
        </div>
      )}
    </section>
  );
};

CategoryGridComponent.displayName = 'CategoryGrid';
const CategoryGrid = React.memo(CategoryGridComponent);

// Add this style to your global CSS file or _app.js to hide scrollbar in carousel:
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