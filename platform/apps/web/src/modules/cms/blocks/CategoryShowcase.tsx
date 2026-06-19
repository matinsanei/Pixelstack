"use client";

import React, { memo, useRef, useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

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
}

// ============================================================================
// Shared ResizeObserver for overflow detection
// ============================================================================

const overflowCallbacks = new Map<Element, (overflow: boolean) => void>();
let resizeObserver: ResizeObserver | null = null;

function getResizeObserver() {
  if (!resizeObserver && typeof window !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const el = entry.target;
        const cb = overflowCallbacks.get(el);
        if (cb) {
          const isOverflow = el.scrollWidth > el.clientWidth;
          cb(isOverflow);
        }
      }
    });
  }
  return resizeObserver;
}

/** Ultra‑lightweight hook: observes overflow using a single shared observer */
function useOverflowDetector(ref: React.RefObject<HTMLElement | null>) {
  const [overflow, setOverflow] = useState(false);
  const observerRef = useRef(getResizeObserver());

  useEffect(() => {
    const el = ref.current;
    if (!el || !observerRef.current) return;
    const cb = (val: boolean) => setOverflow(val);
    overflowCallbacks.set(el, cb);
    observerRef.current.observe(el);
    // initial check
    setOverflow(el.scrollWidth > el.clientWidth);
    return () => {
      overflowCallbacks.delete(el);
      observerRef.current?.unobserve(el);
    };
  }, [ref]);

  return overflow;
}

// ============================================================================
// Skeleton Loader
// ============================================================================

const SkeletonLoader = memo(() => (
  <div className="flex-shrink-0 w-32 mr-6 last:mr-0">
    <div className="animate-pulse">
      <div className="w-32 h-32 rounded-lg bg-gray-200 dark:bg-gray-800" />
      <div className="mt-2 h-4 w-24 mx-auto rounded bg-gray-200 dark:bg-gray-800" />
    </div>
  </div>
));
SkeletonLoader.displayName = 'SkeletonLoader';

// ============================================================================
// Marquee Text – smooth GPU‑accelerated animation
// ============================================================================

interface MarqueeTextProps {
  text: string;
}

const MarqueeText = memo(({ text }: MarqueeTextProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isOverflowing = useOverflowDetector(containerRef);

  return (
    <div className="relative group/tooltip w-full">
      {/* Tooltip – pure CSS, no re‑renders */}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/tooltip:block z-10">
        <div className="bg-gray-900 text-white text-xs rounded-md px-3 py-1.5 shadow-lg max-w-[12rem] break-words whitespace-normal">
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
        </div>
      </div>

      {/* Text container */}
      <div
        ref={containerRef}
        className="overflow-hidden whitespace-nowrap rounded-md border-b-2 border-gray-300/70 dark:border-purple-500 bg-gray-50/70 dark:bg-white/5 backdrop-blur-md"
      >
        <div
          className={
            isOverflowing
              ? 'inline-block animate-marquee group-hover/tooltip:[animation-play-state:paused]'
              : 'inline-block w-full text-center'
          }
        >
          <span className="inline-block px-2 py-2 text-sm font-medium text-gray-900 dark:text-gray-100 will-change-transform backface-hidden">
            {text}
          </span>
          {isOverflowing && (
            <span className="inline-block px-2 py-2 text-sm font-medium text-gray-900 dark:text-gray-100 ml-4 will-change-transform backface-hidden">
              {text}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});
MarqueeText.displayName = 'MarqueeText';

// ============================================================================
// CategoryShowcaseItem – progressive image per item
// ============================================================================

const CategoryShowcaseItem = memo(({
  category,
  imageObj,
  fallbackImage,
  upgradeTrigger,
}: {
  category: CategoryItem;
  imageObj: StrapiImage | null;
  fallbackImage?: string;
  upgradeTrigger?: number;
}) => {
  const media: StrapiMedia | null = imageObj
    ? { url: imageObj.url, alternativeText: imageObj.alternativeText ?? undefined }
    : fallbackImage
    ? { url: fallbackImage }
    : null;

  const { src, setRef, imgStyle, forceUpgrade } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
    maxQuality: 'medium',
  });

  const prevTrigger = useRef(upgradeTrigger);
  useEffect(() => {
    if (upgradeTrigger !== undefined && upgradeTrigger !== prevTrigger.current) {
      prevTrigger.current = upgradeTrigger;
      forceUpgrade();
    }
  }, [upgradeTrigger, forceUpgrade]);

  const altText = imageObj?.alternativeText || category.title;

  return (
    <Link
      href={category.link || '/'}
      aria-label={category.title ? `View ${category.title}` : 'View category'}
      className="group flex-shrink-0 w-32 mr-6 last:mr-0 focus:outline-none focus:ring-2 focus:ring-purple-500 rounded-lg"
    >
      <div
        ref={setRef as React.RefCallback<HTMLDivElement>}
        className="relative w-32 h-32 rounded-lg overflow-hidden bg-gray-100 dark:bg-[#101015] border border-gray-300 dark:border-purple-400/30 group-hover:border-purple-500 transition-all duration-200 group-hover:shadow-lg"
      >
        <Image
          src={src}
          alt={altText}
          fill
          sizes="128px"
          className={`object-cover transition-all duration-700 group-hover:scale-110`}
          style={imgStyle}
        />
      </div>
      {category.title && (
        <div className="mt-2">
          <MarqueeText text={category.title} />
        </div>
      )}
    </Link>
  );
});
CategoryShowcaseItem.displayName = 'CategoryShowcaseItem';

// ============================================================================
// Main Component – Embla for smooth mouse & touch scrolling
// ============================================================================

const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({
  title,
  categories,
  fallbackImage,
  isLoading = false,
}) => {
  if (!categories?.length) return null;

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: 'start',
    dragFree: true,
    direction: 'ltr',
    containScroll: 'trimSnaps',
    skipSnaps: false,
  });

  const [upgradeMap, setUpgradeMap] = useState<Record<number, number>>({});

  const triggerUpgrade = useCallback((indices: number[]) => {
    setUpgradeMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const idx of indices) {
        const id = categories[idx]?.id;
        if (id != null) {
          next[id] = (next[id] || 0) + 1;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [categories]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSlidesInView = () => triggerUpgrade(emblaApi.slidesInView());
    emblaApi.on('slidesInView', onSlidesInView);
    emblaApi.on('reInit', onSlidesInView);
    onSlidesInView();
    return () => {
      emblaApi.off('slidesInView', onSlidesInView);
      emblaApi.off('reInit', onSlidesInView);
    };
  }, [emblaApi, triggerUpgrade]);

  return (
    <section className="py-4" aria-labelledby={title ? 'category-title' : undefined}>
      <div className="mx-auto max-w-[1700px] px-4 sm:px-6 lg:px-8">
        {title && (
          <header className="mb-6">
            <h2
              id="category-title"
              className="text-xl font-semibold text-gray-900 dark:text-gray-100"
            >
              {title}
            </h2>
          </header>
        )}

        {/* Embla viewport – replaces overflow-x-auto */}
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex py-2">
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

                  if (!imageObj?.url && !fallbackImage) return null;

                  return (
                    <CategoryShowcaseItem
                      key={category.id}
                      category={category}
                      imageObj={imageObj}
                      fallbackImage={fallbackImage}
                      upgradeTrigger={upgradeMap[category.id]}
                    />
                  );
                })}
          </div>
        </div>
      </div>

      {/* Hide scrollbar (Embla doesn't show one, but kept for safety) */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .backface-hidden {
          backface-visibility: hidden;
        }
      `}</style>
    </section>
  );
};

export default memo(CategoryShowcase);