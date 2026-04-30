import React, { memo, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { FiArrowLeft, FiGrid } from "react-icons/fi";
import clsx from "clsx";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { getStrapiMediaUrl } from "@/lib/strapi";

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

interface CategoryShowcaseProps {
  title: string;
  subtitle?: string;
  IconItem?: CategoryItem[];
  categories?: CategoryItem[];
  isLoading?: boolean;
  layout?: "carousel" | "grid";
  viewAllLink?: string;
  /** Autoplay speed in ms (0 = disabled) */
  autoplaySpeed?: number;
}

/* ===============================
   Strapi Media Hook
   =============================== */

const useStrapiMedia = (mediaObject: CategoryItem["icon"] | undefined) => {
  const fallback = "/fallback-category-image.svg";
  return useMemo(() => {
    const image = Array.isArray(mediaObject) ? mediaObject[0] : mediaObject;
    if (!image?.url) return fallback;
    return getStrapiMediaUrl(image.url) || fallback;
  }, [mediaObject, fallback]);
};

/* ===============================
   Skeleton Card
   =============================== */

const SkeletonCard = memo(({ layout }: { layout: "carousel" | "grid" }) => (
  <div
    className={clsx(
      "flex-shrink-0 animate-pulse",
      layout === "carousel"
        ? "w-[150px] sm:w-[170px] md:w-[220px]"
        : "w-full max-w-[180px] mx-auto"
    )}
  >
    <div className="aspect-[1/1] w-full rounded-2xl bg-gray-200 dark:bg-gray-700 ring-1 ring-gray-300 dark:ring-gray-600" />
  </div>
));
SkeletonCard.displayName = "SkeletonCard";

/* ===============================
   Category Card (single-line title + tooltip)
   =============================== */

const CategoryCard = memo(
  ({ item, layout }: { item: CategoryItem; layout: "carousel" | "grid" }) => {
    const src = useStrapiMedia(item.icon);

    return (
      <div
        className={clsx(
          "group relative flex-shrink-0",
          layout === "carousel"
            ? "w-[150px] sm:w-[170px] md:w-[220px] pt-2"
            : "w-full max-w-[180px] mx-auto"
        )}
      >
        <Link
          href={item.link || "#"}
          className="block aspect-[1/1] overflow-hidden rounded-2xl bg-gray-100 dark:bg-gray-800 
                     ring-1 ring-gray-200 dark:ring-gray-800 
                     group-hover:ring-purple-500/50 dark:group-hover:ring-purple-400/60
                     shadow-md group-hover:shadow-lg transition-all duration-300"
        >
          <div className="relative w-full h-full">
            <Image
              src={src}
              alt={item.label}
              fill
              className="object-cover"
              sizes="(max-width:768px) 160px,(max-width:1200px) 200px,220px"
              draggable={false}
            />

            {/* Gradient: bottom‑heavy */}
            <div
              className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 via-[30%] to-transparent to-[70%]"
              aria-hidden="true"
            />

            {/* Bottom info bar */}
            <div className="absolute bottom-0 left-0 right-0 p-2 backdrop-blur-[2px]">
              <div className="flex items-center justify-between gap-2 min-w-0">
                {/* Title – single line, truncate with tooltip */}
                <div className="relative flex-1 min-w-0 group/tip">
                  <h3 className="text-sm font-semibold text-white drop-shadow-md truncate">
                    {item.label}
                  </h3>
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover/tip:block z-20 pointer-events-none">
                    <div className="bg-gray-900 text-white text-xs rounded-md px-3 py-1.5 shadow-lg max-w-[12rem] break-words whitespace-normal">
                      {item.label}
                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
                    </div>
                  </div>
                </div>

                {item.productCount != null && item.productCount > 0 && (
                  <span className="flex-shrink-0 bg-black/40 backdrop-blur-md text-white/90 text-xs px-2 py-0.5 rounded-full">
                    {item.productCount}
                  </span>
                )}
                <span className="flex-shrink-0 flex items-center gap-0.5 text-[#BFDBFE] text-xs opacity-0 group-hover:opacity-100 transition-opacity duration-200 ml-1">
                  View <FiArrowLeft className="w-3 h-3" />
                </span>
              </div>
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

const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({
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

  // Embla carousel setup – no custom drag hook needed
  const [emblaRef] = useEmblaCarousel(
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

  if (!hasContent && !isLoading) return null;

  return (
    <section className="w-full py-3 lg:py-4">
      <div className="mx-auto max-w-[1600px] w-full px-4 lg:px-6">
        {/* Header */}
        <header className="text-center mb-8 lg:mb-10">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            {title}
          </h2>
          <div className="mt-4 w-16 h-1 bg-gradient-to-r from-purple-500 to-blue-500 mx-auto rounded-full" />
          {subtitle && (
            <p className="mt-4 text-gray-600 dark:text-gray-400 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
              {subtitle}
            </p>
          )}
        </header>

        {/* Content */}
        {layout === "carousel" ? (
          <div className="overflow-hidden" ref={emblaRef}>
            <div className="flex gap-4 touch-pan-y select-none pb-4">
              {isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <SkeletonCard key={i} layout="carousel" />
                  ))
                : items.map((item) => (
                    <CategoryCard key={item.id} item={item} layout="carousel" />
                  ))}
            </div>
          </div>
        ) : (
          <div
            role="list"
            aria-label={title}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5"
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

        {/* View All CTA */}
        {hasContent && viewAllLink && (
          <div className="text-center mt-6">
            <Link
              href={viewAllLink}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium text-white bg-gray-900 hover:bg-gray-800 
                         dark:bg-[#1e1e27] dark:hover:bg-[#2a2a36] border border-purple-500/30 dark:border-purple-400/50 
                         transition-all duration-200 hover:scale-[1.02] shadow-lg hover:shadow-xl"
            >
              <FiGrid className="w-4 h-4" />
              View All
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};

export default memo(CategoryShowcase);