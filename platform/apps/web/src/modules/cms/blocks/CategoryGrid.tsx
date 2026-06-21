"use client";

import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiGrid } from "react-icons/fi";
import clsx from "clsx";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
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

const SkeletonCard = memo(({ layout }: { layout: "carousel" | "grid" }) => (
  <div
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
));
SkeletonCard.displayName = "SkeletonCard";

/* ===============================
   Category Card – Enterprise, Text‑Below, Indigo Accent
   =============================== */

const CategoryCard = memo(
  ({ item, layout, upgradeTrigger }: { item: CategoryItem; layout: "carousel" | "grid"; upgradeTrigger?: number }) => {
    const media = extractMedia(item.icon);
    const { src, setRef, imgStyle, forceUpgrade } = useProgressiveImage(media, {
      priority: false,
      rootMargin: "300px",
      maxQuality: 'medium',
    });

    const prevTrigger = useRef(upgradeTrigger);
    useEffect(() => {
      if (upgradeTrigger !== undefined && upgradeTrigger !== prevTrigger.current) {
        prevTrigger.current = upgradeTrigger;
        forceUpgrade();
      }
    }, [upgradeTrigger, forceUpgrade]);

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
      <div className={clsx("group flex-shrink-0", layout === "carousel" ? "w-[160px] sm:w-[180px] md:w-[240px]" : "w-full")}>
        <Link href={item.link || "#"} className="block focus:outline-none">
          <div ref={itemRef} className="relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-gray-200 dark:ring-neutral-800 group-hover:ring-2 group-hover:ring-indigo-500/60 shadow-sm group-hover:shadow-xl transition-all duration-300 bg-gray-100 dark:bg-neutral-900">
            {isVisible && (
              <img
                src={src}
                alt={item.label}
                loading="lazy"
                decoding="async"
                fetchPriority="low"
                draggable={false}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 rounded-2xl ring-2 ring-transparent group-hover:ring-indigo-500/40 transition-all duration-300 pointer-events-none" />
          </div>

          <div className="mt-2.5 sm:mt-3 px-1 space-y-1.5">
            <div className="h-0.5 w-full border-b-2 border-gray-300/70 dark:border-purple-500 bg-gray-50/70 dark:bg-white/5 backdrop-blur-md rounded-full mb-2" />
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm sm:text-[15px] font-semibold text-gray-900 dark:text-white leading-tight line-clamp-2 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                {item.label}
              </h3>
              {item.productCount != null && item.productCount > 0 && (
                <span className="flex-shrink-0 mt-0.5 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-[11px] px-1.5 py-0.5 rounded-full font-medium leading-none">
                  {item.productCount}
                </span>
              )}
            </div>
          </div>
        </Link>
      </div>
    );
  }
);
CategoryCard.displayName = "CategoryCard";

/* ===============================
   Main Showcase Component
   =============================== */

const CategoryGrid: React.FC<CategoryGridProps> = ({
  title,
  subtitle = "Discover trending collections curated just for you.",
  IconItem,
  categories,
  isLoading = false,
  layout = "carousel",
  viewAllLink = "/categories",
  autoplaySpeed = 0,
}) => {
  const items = categories ?? IconItem ?? [];
  const hasContent = items.length > 0;

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: true,
      align: "start",
      dragFree: true,
      direction: "ltr",
      skipSnaps: false,
    },
    autoplaySpeed > 0
      ? [
          Autoplay({
            delay: autoplaySpeed,
            stopOnInteraction: false,
            stopOnMouseEnter: true,
          }),
        ]
      : []
  );

  const [upgradeMap, setUpgradeMap] = useState<Record<string | number, number>>({});

  const triggerUpgrade = useCallback((indices: number[]) => {
    setUpgradeMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const idx of indices) {
        const id = items[idx]?.id;
        if (id != null) {
          next[id] = (next[id] || 0) + 1;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [items]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSlidesInView = () => triggerUpgrade(emblaApi.slidesInView());
    emblaApi.on("slidesInView", onSlidesInView);
    emblaApi.on("reInit", onSlidesInView);
    onSlidesInView();
    return () => {
      emblaApi.off("slidesInView", onSlidesInView);
      emblaApi.off("reInit", onSlidesInView);
    };
  }, [emblaApi, triggerUpgrade]);

  if (!hasContent && !isLoading) return null;

  return (
    <section className="w-full pb-3 lg:pb-5">
      <div className="mx-auto max-w-[1600px] w-full px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6 lg:mb-8">
          <div className="text-center sm:text-left m-5">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-2 text-gray-500 dark:text-neutral-400 max-w-xl text-sm sm:text-base leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          {hasContent && viewAllLink && (
            <Link
              href={viewAllLink}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-400 
                         hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors group self-center sm:self-end flex-shrink-0"
            >
              View All
              <FiArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </header>

        {/* Content */}
        {layout === "carousel" ? (
          <div className="overflow-hidden" ref={emblaRef}>
            <div className="flex gap-4 sm:gap-5 touch-pan-y select-none p-2">
              {isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <SkeletonCard key={i} layout="carousel" />
                  ))
                : items.map((item) => (
                    <CategoryCard
                      key={item.id}
                      item={item}
                      layout="carousel"
                      upgradeTrigger={upgradeMap[item.id]}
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

        {/* View All CTA – mobile only */}
        {hasContent && viewAllLink && (
          <div className="sm:hidden text-center mt-5">
            <Link
              href={viewAllLink}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 
                         transition-all duration-200 shadow-lg shadow-indigo-500/20 active:scale-95"
            >
              <FiGrid className="w-4 h-4" />
              View All Categories
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};

export default memo(CategoryGrid);