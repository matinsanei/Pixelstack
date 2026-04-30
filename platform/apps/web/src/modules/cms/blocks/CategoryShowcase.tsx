import React, { useState, useEffect, memo, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { getStrapiMediaUrl } from '@/lib/strapi';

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
  /** Controls initial loading state (skeleton). Omit or set to false once data is ready. */
  isLoading?: boolean;
}

// ============================================================================
// Helper: custom hook to detect text overflow
// ============================================================================

function useOverflow(ref: React.RefObject<HTMLElement | null>) {
  const [isOverflowing, setIsOverflowing] = useState(false);

  const checkOverflow = useCallback(() => {
    const el = ref.current;
    if (el) {
      setIsOverflowing(el.scrollWidth > el.clientWidth);
    }
  }, [ref]);

  useEffect(() => {
    checkOverflow();
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [checkOverflow]);

  return isOverflowing;
}

// ============================================================================
// Skeleton Loader
// ============================================================================

const SkeletonLoader: React.FC = memo(() => (
  <div className="flex-shrink-0 w-32">
    <div className="animate-pulse">
      <div className="w-32 h-32 rounded-lg bg-gray-200 dark:bg-gray-800" />
      <div className="mt-2 h-4 w-24 mx-auto rounded bg-gray-200 dark:bg-gray-800" />
    </div>
  </div>
));
SkeletonLoader.displayName = 'SkeletonLoader';

// ============================================================================
// Marquee Text (with overflow detection and tooltip)
// ============================================================================

interface MarqueeTextProps {
  text: string;
}

const MarqueeText: React.FC<MarqueeTextProps> = memo(({ text }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isOverflowing = useOverflow(containerRef);

  return (
    <div className="relative group/tooltip w-full">
      {/* Tooltip – shows full text on hover, regardless of overflow */}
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
          <span className="inline-block px-2 py-2 text-sm font-medium text-gray-900 dark:text-gray-100">
            {text}
          </span>
          {/* Duplicate text for seamless looping */}
          {isOverflowing && (
            <span className="inline-block px-2 py-2 text-sm font-medium text-gray-900 dark:text-gray-100 ml-4">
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
// Main Component
// ============================================================================

const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({
  title,
  categories,
  fallbackImage,
  isLoading = false,
}) => {
  if (!categories?.length) {
    return null;
  }

  return (
    <section
      className="py-4"
      aria-labelledby={title ? 'category-title' : undefined}
    >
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

        <div className="relative">
          <div className="overflow-x-auto scrollbar-hide -mx-2 px-2">
            <div className="flex gap-6 py-2">
              {isLoading
                ? Array.from({ length: Math.min(categories.length, 8) }).map(
                    (_, index) => <SkeletonLoader key={index} />
                  )
                : categories.map((category) => {
                    let imageObj: StrapiImage | null = null;

                    if (Array.isArray(category.image) && category.image.length > 0) {
                      imageObj = category.image[0];
                    } else if (category.image && !Array.isArray(category.image)) {
                      imageObj = category.image as StrapiImage;
                    }

                    const rawUrl = imageObj?.url || fallbackImage;
                    if (!rawUrl) return null;

                    const finalSrc = getStrapiMediaUrl(rawUrl);
                    const altText = imageObj?.alternativeText || category.title;

                    return (
                      <Link
                        key={category.id}
                        href={category.link || '/'}
                        aria-label={category.title ? `View ${category.title}` : 'View category'}
                        className="group flex-shrink-0 w-32 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-purple-400 rounded-lg"
                      >
                        <div className="relative w-32 h-32 rounded-lg overflow-hidden bg-gray-100 dark:bg-[#101015] border border-gray-300 dark:border-purple-400/30 group-hover:border-purple-500 dark:group-hover:border-purple-400 transition-all duration-200 group-hover:shadow-lg">
                          <Image
                            src={finalSrc}
                            alt={altText}
                            fill
                            sizes="128px"
                            className="object-cover group-hover:scale-110 transition-transform duration-300"
                            loading="lazy"
                          />
                        </div>

                        {/* Show text block only when title exists */}
                        {category.title && (
                          <div className="mt-2">
                            <MarqueeText text={category.title} />
                          </div>
                        )}
                      </Link>
                    );
                  })}
            </div>
          </div>
        </div>
      </div>

      {/* Tailwind extension for hiding scrollbar */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* Global keyframes for marquee – can also be placed in global CSS */}
      <style jsx global>{`
        @keyframes marquee {
          0% {
            transform: translateX(0%);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-marquee {
          animation: marquee 8s linear infinite;
        }
      `}</style>
    </section>
  );
};

export default memo(CategoryShowcase);