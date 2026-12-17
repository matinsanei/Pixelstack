"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import { FiArrowRight, FiArrowLeft } from "react-icons/fi";
import clsx from "clsx";
import { useAutoCarousel, useMomentumCarousel } from "@/shared/hooks/useBlockCarousel";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia as StrapiMediaType } from "@/lib/progressive-image";

/* ===============================
   Types
   =============================== */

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
  categories?: CategoryItem[];
  isLoading?: boolean;
  layout?: "carousel" | "grid";
  viewAllLink?: string;
  autoplaySpeed?: number;
}

const extractMedia = (icon: CategoryItem["icon"] | undefined): StrapiMediaType | null => {
  if (!icon) return null;
  return (Array.isArray(icon) ? icon[0] : icon) as StrapiMediaType ?? null;
};

/* ===============================
   Skeleton Card
   =============================== */

const SkeletonCard = ({ layout }: { layout: "carousel" | "grid" }) => (
  <div
    role="listitem"
    className={clsx(
      "flex-shrink-0 animate-pulse",
      layout === "carousel"
        ? "w-[160px] sm:w-[180px] md:w-[240px]"
        : "w-full"
    )}
  >
    <div className="aspect-[4/3] w-full rounded-2xl bg-gray-200 dark:bg-neutral-800 ring-3 ring-gray-300 dark:ring-neutral-700" />
    <div className="mt-3 space-y-2 px-1">
      <div className="h-4 w-3/4 rounded bg-gray-200 dark:bg-neutral-800" />
      <div className="h-3 w-1/2 rounded bg-gray-200 dark:bg-neutral-800" />
    </div>
  </div>
);

/* ===============================
   Category Card – Enterprise, Text‑Below, Indigo Accent
   =============================== */

const CategoryCard = React.memo(({ item, layout }: { item: CategoryItem; layout: "carousel" | "grid" }) => {
    const media = extractMedia(item.icon);
    const { src } = useProgressiveImage(media, {
      priority: false,
      rootMargin: "300px",
      maxQuality: 'medium',
    });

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
      <div role="listitem" className={clsx("group flex-shrink-0", layout === "carousel" ? "w-[160px] sm:w-[180px] md:w-[240px]" : "w-full")}>
        <Link href={item.link || "#"} className="block focus:outline-none">
          <div ref={itemRef} className="relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-gray-200 dark:ring-neutral-800 group-hover:ring-2 group-hover:ring-zinc-400/60 shadow-sm group-hover:shadow-md transition-all duration-300 bg-gray-100 dark:bg-neutral-900">
            {isVisible && (
              <img
                src={src}
                alt={item.label}
                loading="lazy"
                decoding="async"
                fetchPriority="low"
                draggable={false}
                onError={(e) => {
                  const el = e.currentTarget;
                  if (!el.src.includes('/error.svg')) {
                    el.src = '/error.svg';
                  }
                }}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 rounded-2xl ring-2 ring-transparent group-hover:ring-zinc-400/40 transition-all duration-300 pointer-events-none" />
          </div>

          <div className="mt-2.5 sm:mt-3 px-1 space-y-1.5">
            <div className="relative h-0.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/10 mb-2">
              <div className="absolute inset-0 bg-zinc-900 dark:bg-white scale-x-0 origin-right group-hover:scale-x-100 group-hover:origin-left transition-transform duration-300" />
            </div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm sm:text-[15px] font-semibold text-gray-900 dark:text-white leading-tight line-clamp-2 transition-colors group-hover:text-zinc-900 dark:group-hover:text-zinc-500">
                {item.label}
              </h3>
              {item.productCount != null && item.productCount > 0 && (
                <span className="flex-shrink-0 mt-0.5 bg-zinc-50 dark:bg-white/10 text-zinc-900 dark:text-zinc-300 text-[11px] px-1.5 py-0.5 rounded-full font-medium leading-none">
                  {item.productCount}
                </span>
              )}
            </div>
          </div>
        </Link>
      </div>
    );
});

/* ===============================
   Main Showcase Component
   =============================== */

const CategoryGrid: React.FC<CategoryGridProps> = ({
  title,
  subtitle,
  IconItem,
  categories,
  isLoading = false,
  layout = "carousel",
  viewAllLink = "/categories",
  autoplaySpeed = 0,
}) => {
  const t = useTranslations();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';
  const items = categories ?? IconItem ?? [];
  const hasContent = items.length > 0;

  const [emblaRef] = useAutoCarousel({
    loop: false,
    align: "start",
    dragFree: true,
    containScroll: "trimSnaps",
    direction: rtl ? "rtl" : "ltr",
    skipSnaps: false,
    enabled: autoplaySpeed > 0,
    delay: autoplaySpeed > 0 ? autoplaySpeed : 3000,
    stopOnInteraction: false,
    stopOnMouseEnter: true,
  });

  if (!hasContent && !isLoading) return null;

  return (
    <section dir={rtl ? "rtl" : "ltr"} className="w-full pb-3 lg:pb-5">
      <div className="mx-auto max-w-[1600px] w-full px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex items-center justify-between gap-x-6 gap-y-3 flex-wrap mb-6 lg:mb-8 pb-4 border-b border-gray-100 dark:border-neutral-800">
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1.5 text-sm sm:text-base text-gray-500 dark:text-neutral-400 max-w-xl leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          {hasContent && viewAllLink && (
            <Link
              href={viewAllLink}
              className="group inline-flex items-center gap-1.5 shrink-0 text-sm font-semibold text-zinc-900 dark:text-white 
                         hover:text-zinc-900 dark:hover:text-zinc-300 transition-colors"
            >
              {t('common.viewAllCategories')}
              {rtl ? (
                <FiArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
              ) : (
                <FiArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              )}
            </Link>
          )}
        </header>

        {/* Content */}
        {layout === "carousel" ? (
          <div className="overflow-hidden touch-pan-y select-none" ref={emblaRef} data-horizontal-scroll>
            <div className="flex gap-4 sm:gap-5 p-2" style={{ willChange: 'transform' }}>
              {isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <SkeletonCard key={i} layout="carousel" />
                  ))
                : items.map((item) => (
                    <CategoryCard
                      key={item.id}
                      item={item}
                      layout="carousel"
                    />
                  ))}
            </div>
          </div>
        ) : (
          <div
            role="list"
            aria-label={title}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6"
          >
            {isLoading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <SkeletonCard key={i} layout="grid" />
                ))
              : items.map((item) => (
                  <CategoryCard key={item.id} item={item} layout="grid" />
                ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default React.memo(CategoryGrid);