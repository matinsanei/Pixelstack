'use client';

import React, { useRef, useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { usePlainCarousel as useEmblaCarousel } from '@/shared/hooks/useBlockCarousel';
import { useTranslations, useLocale } from 'next-intl';
import { CaretLeft as ChevronLeft, CaretRight as ChevronRight } from '@/generated-icons';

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
  image?: StrapiImage | StrapiImage[] | null;
}

interface CategoryShowcaseProps {
  title?: string;
  categories: CategoryItem[];
  fallbackImage?: string;
  isLoading?: boolean;
  loop?: boolean; // support for infinite looping
}

// ============================================================================
// Skeleton Loader
// ============================================================================

const SkeletonLoader = () => (
  <div className="flex-shrink-0 w-32 me-6 last:me-0">
    <div className="animate-pulse">
      <div className="w-32 h-32 rounded-lg bg-gray-200 dark:bg-gray-800" />
      <div className="mt-2 h-4 w-24 mx-auto rounded bg-gray-200 dark:bg-gray-800" />
    </div>
  </div>
);

// ============================================================================
// MarqueeText - same logic as before, optimized
// ============================================================================

const MarqueeText = ({ text }: { text: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const checkOverflow = () => {
      setIsOverflowing(el.scrollWidth > el.clientWidth);
    };
    checkOverflow();
    const ro = new ResizeObserver(checkOverflow);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  return (
    <div className="relative group/tooltip w-full">
      {/* Tooltip */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/tooltip:block z-10">
        <div className="bg-gray-900 text-white text-xs rounded-md px-3 py-1.5 shadow-lg max-w-[12rem] break-words whitespace-normal">
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative overflow-hidden whitespace-nowrap rounded-md border border-black/10 dark:border-white/10 bg-white/90 dark:bg-neutral-800 shadow-sm"
      >
        <div
          className={
            isOverflowing
              ? 'inline-block animate-marquee group-hover/tooltip:[animation-play-state:paused]'
              : 'inline-block w-full text-center'
          }
        >
          <span className="inline-block px-2 py-2 text-sm font-medium text-gray-900 dark:text-gray-100">
            {text}
          </span>
          {isOverflowing && (
            <span className="inline-block px-2 py-2 text-sm font-medium text-forest-ink me-4">
              {text}
            </span>
          )}
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-zinc-900 dark:bg-white scale-x-0 origin-right group-hover:scale-x-100 group-hover:origin-left transition-transform duration-300" />
      </div>
    </div>
  );
};

// ============================================================================
// CategoryShowcaseItem - uses next/image without the extra useProgressiveImage hook
// (next/image handles lazy loading and optimization natively)
// ============================================================================

const CategoryShowcaseItem = React.memo(({
  category,
  imageUrl,
  altText,
}: {
  category: CategoryItem;
  imageUrl: string;
  altText: string;
}) => {
  const t = useTranslations();
  const [isVisible, setIsVisible] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = itemRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px', threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Link
      href={category.link || '/'}
      aria-label={`${t('product.filterByCategory')} ${category.title}`}
      className="group flex-shrink-0 w-32 me-6 last:me-0 focus:outline-none focus:ring-2 focus:ring-zinc-400 rounded-lg"
    >
      <div ref={itemRef} className="relative w-32 h-32 rounded-lg overflow-hidden bg-gray-100 dark:bg-[#101015] border border-gray-300 dark:border-white/15 md:group-hover:border-zinc-500 transition-colors duration-200 md:group-hover:shadow-lg">
        {isVisible && (
          <img
            src={imageUrl}
            alt={altText}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="absolute inset-0 w-full h-full object-cover md:group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              const el = e.currentTarget;
              if (!el.src.includes('/error.svg')) {
                el.src = '/error.svg';
              }
            }}
          />
        )}
      </div>
      {category.title && (
        <div className="mt-2">
          <MarqueeText text={category.title} />
        </div>
      )}
    </Link>
  );
});

// ============================================================================
// Main component - Embla carousel with navigation controls
// ============================================================================

const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({
  title,
  categories,
  fallbackImage,
  isLoading = false,
  loop = false,
}) => {
  const t = useTranslations();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';
  if (!categories?.length) return null;

  // ============================================================
  // Embla carousel options
  // ============================================================
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop,
    align: 'start',
    dragFree: true,
    direction: rtl ? 'rtl' : 'ltr',
    containScroll: 'trimSnaps',
    skipSnaps: false,
    duration: 30, // scroll speed
  });

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [scrollSnaps, setScrollSnaps] = useState<number[]>([]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);
  const scrollTo = useCallback((index: number) => emblaApi?.scrollTo(index), [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    setScrollSnaps(emblaApi.scrollSnapList());
    emblaApi.on('select', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi, onSelect]);

  // ============================================================
  // Support prefers-reduced-motion
  // ============================================================
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // When reduced motion is requested, zero the duration so it scrolls without animation
  useEffect(() => {
    if (emblaApi && reducedMotion) {
      emblaApi.reInit({ duration: 0 });
    }
  }, [emblaApi, reducedMotion]);

  // ============================================================
  // Render
  // ============================================================
  return (
    <section dir={rtl ? 'rtl' : 'ltr'} className="py-4" aria-labelledby={title ? 'category-title' : undefined}>
      <div className="mx-auto max-w-[1700px] px-4 sm:px-6 lg:px-8">
        {title && (
          <header className="mb-6 flex items-center justify-between">
            <h2
              id="category-title"
              className="text-xl font-semibold text-gray-900 dark:text-gray-100"
            >
              {title}
            </h2>
            <div className="hidden md:flex gap-2">
              <button
                onClick={scrollPrev}
                className="p-2 rounded-full bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('common.previous')}
                disabled={!emblaApi?.canScrollPrev()}
              >
                <ChevronRight className="w-5 h-5 ltr:-scale-x-100" />
              </button>
              <button
                onClick={scrollNext}
                className="p-2 rounded-full bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label={t('common.next')}
                disabled={!emblaApi?.canScrollNext()}
              >
                <ChevronLeft className="w-5 h-5 ltr:-scale-x-100" />
              </button>
            </div>
          </header>
        )}

        {/* Embla Viewport */}
        <div className="overflow-hidden touch-pan-y select-none" ref={emblaRef} data-horizontal-scroll>
          <div className="flex py-2" style={{ willChange: 'transform' }}>
            {isLoading
              ? Array.from({ length: Math.min(categories.length, 8) }).map((_, i) => (
                  <SkeletonLoader key={i} />
                ))
              : categories.map((category) => {
                  let imageObj: StrapiImage | null = null;
                  if (Array.isArray(category.image) && category.image.length > 0) {
                    imageObj = category.image[0];
                  } else if (category.image && !Array.isArray(category.image)) {
                    imageObj = category.image as StrapiImage;
                  }

                  const imageUrl = imageObj?.url || fallbackImage;
                  if (!imageUrl) return null;

                  const altText = imageObj?.alternativeText || category.title;

                  return (
                    <CategoryShowcaseItem
                      key={category.id}
                      category={category}
                      imageUrl={imageUrl}
                      altText={altText}
                    />
                  );
                })}
          </div>
        </div>

        {scrollSnaps.length > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            {scrollSnaps.map((_, index) => (
              <button
                key={index}
                onClick={() => scrollTo(index)}
                className={`w-2 h-2 rounded-full transition-all ${
                  index === selectedIndex
                    ? 'bg-zinc-900 dark:bg-zinc-700 w-6'
                    : 'bg-gray-300 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500'
                }`}
                aria-label={`${t('product.goToSlide')} ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 8s linear infinite;
          transform: translateZ(0);
        }
      `}</style>
    </section>
  );
};

export default React.memo(CategoryShowcase);
