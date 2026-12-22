'use client';

import React, { useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useTranslations, useLocale } from 'next-intl';
import { CaretLeft as ChevronLeft, CaretRight as ChevronRight } from '@/generated-icons';
import { EmbroideryHoopIcon } from '@/shared/ui/EmbroideryIcons';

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
  loop?: boolean;
}

// ============================================================================
// Skeleton Loader
// ============================================================================

const SkeletonLoader = () => (
  <div className="shrink-0 w-32 me-4 sm:me-5 last:me-0">
    <div className="animate-pulse">
      <div className="w-32 h-32 rounded-xl bg-[var(--bg-surface-muted)]" />
      <div className="mt-2 h-4 w-24 mx-auto rounded bg-[var(--bg-surface-muted)]" />
    </div>
  </div>
);

// ============================================================================
// CategoryShowcaseItem — uses Next.js <Image> with exact `sizes="128px"`
// so 1800px uploads are resized to ~6KB WebP instead of decoding raw JPEGs mid-swipe.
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
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(imageUrl && !imageUrl.includes('/error.svg') && !imgFailed);

  return (
    <Link
      href={category.link || '/'}
      aria-label={`${t('product.filterByCategory')} ${category.title}`}
      className="group shrink-0 w-32 me-4 sm:me-5 last:me-0 focus:outline-none focus:ring-2 focus:ring-[#5B7344]/40 rounded-xl"
    >
      <div className="relative w-32 h-32 rounded-xl overflow-hidden bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] group-hover:border-[#5B7344] dark:group-hover:border-[#8CA86E] transition-colors duration-150 flex items-center justify-center">
        {showImage ? (
          <Image
            src={imageUrl}
            alt={altText}
            fill
            sizes="128px"
            quality={75}
            decoding="async"
            loading="lazy"
            draggable={false}
            className="object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <EmbroideryHoopIcon size={28} className="text-[var(--text-muted)]/45" />
        )}
      </div>
      {category.title && (
        <div className="mt-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-center">
          <span className="block truncate text-xs font-medium text-[var(--text-primary)] group-hover:text-[#425531] dark:group-hover:text-[#A3BC88] transition-colors duration-150">
            {category.title}
          </span>
        </div>
      )}
    </Link>
  );
});

CategoryShowcaseItem.displayName = 'CategoryShowcaseItem';

// ============================================================================
// Main component - Embla momentum carousel with crisp optimized images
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

  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollByDir = useCallback((dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: (rtl ? -dir : dir) * step, behavior: 'smooth' });
  }, [rtl]);

  const scrollPrev = useCallback(() => scrollByDir(-1), [scrollByDir]);
  const scrollNext = useCallback(() => scrollByDir(1), [scrollByDir]);

  if (!categories?.length) return null;

  return (
    <section dir={rtl ? 'rtl' : 'ltr'} className="py-5 bg-[var(--bg-canvas)]" aria-labelledby={title ? 'category-title' : undefined}>
      <div className="mx-auto max-w-[1700px] px-4 sm:px-6 lg:px-8">
        {title && (
          <header className="mb-4 sm:mb-5 flex items-center justify-between gap-3">
            <h2
              id="category-title"
              className="font-heading text-lg sm:text-xl font-bold text-[var(--text-primary)]"
            >
              {title}
            </h2>
            <div className="hidden md:flex gap-2 shrink-0">
              <button
                onClick={scrollPrev}
                className="p-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] transition-colors duration-150 enabled:active:scale-[0.96]"
                aria-label={t('common.previous')}
              >
                <ChevronRight className="w-4 h-4 ltr:-scale-x-100" />
              </button>
              <button
                onClick={scrollNext}
                className="p-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] transition-colors duration-150 enabled:active:scale-[0.96]"
                aria-label={t('common.next')}
              >
                <ChevronLeft className="w-4 h-4 ltr:-scale-x-100" />
              </button>
            </div>
          </header>
        )}

        {/* Native compositor-thread horizontal scroll */}
        <div
          ref={scrollRef}
          data-horizontal-scroll
          className="flex py-1 overflow-x-auto no-scrollbar overscroll-x-contain snap-x snap-proximity"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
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
    </section>
  );
};

export default React.memo(CategoryShowcase);
