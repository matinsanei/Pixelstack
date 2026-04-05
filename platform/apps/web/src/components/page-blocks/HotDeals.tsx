import React from "react";
import Link from "next/link";
import Image from "next/image";
import { getStrapiMediaUrl } from "../../lib/strapi";

/**
 * ------------------------------------------------------------
 * Hot Deals Section Component
 * PixelStack Store Frontend
 *
 * Renders a responsive list of promotional products enriched
 * by the backend service. The component supports:
 *
 * - Horizontal scroll layout for mobile/tablet
 * - Standard responsive grid for desktop
 * - Optimized image loading with blur placeholder
 *
 * All product media URLs are normalized through
 * `getStrapiMediaUrl` to ensure proper CDN/domain resolution.
 * ------------------------------------------------------------
 */

/* -------------------------------------------------------------------------- */
/*                                Data Types                                  */
/* -------------------------------------------------------------------------- */

interface ProductThumbnail {
  url: string;
  alt?: string;
}

interface EnrichedProduct {
  id: string | number;
  name: string;
  slug: string;
  thumbnail?: ProductThumbnail;
  subtitle?: string;
}

interface HotDealData {
  id: string | number;
  rank_text: string;
  enrichedProduct: EnrichedProduct;
  deal_info?: string;
}

interface HotDealsProps {
  title: string;
  deals?: HotDealData[];
}

/* -------------------------------------------------------------------------- */
/*                              Section Logo                                  */
/* -------------------------------------------------------------------------- */

const SectionLogo = () => (
  <div className="flex-shrink-0 w-8 h-8 md:w-10 md:h-10 relative">
    {/* Ensure the logo file exists inside /public/images/logo.png */}
    <Image
      src="/images/logo.png"
      alt="Hot Deals"
      fill
      priority
      sizes="40px"
      className="object-contain"
    />
  </div>
);

/* -------------------------------------------------------------------------- */
/*                         Individual Product Card                            */
/* -------------------------------------------------------------------------- */

const HotDealItem: React.FC<{ deal: HotDealData }> = React.memo(({ deal }) => {
  const { enrichedProduct: product, rank_text, deal_info } = deal;

  /**
   * Safety guard:
   * Prevent rendering if the product data is incomplete.
   */
  if (!product || !product.slug) {
    return null;
  }

  /**
   * Extract raw media URL from Strapi media object.
   */
  const rawUrl = product.thumbnail?.url;

  if (!rawUrl) return null;

  /**
   * Normalize the media URL using the helper function.
   * This replaces local URLs (e.g. localhost) with the
   * correct public or CDN domain.
   */
  const imageUrl = getStrapiMediaUrl(rawUrl);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="block h-full transition-transform duration-300 hover:-translate-y-2"
    >
      <div
        className="
        flex items-center justify-between
        p-3 border border-gray-200 dark:border-gray-700 rounded-2xl
        bg-white dark:bg-gray-900 shadow-sm dark:shadow-none
        hover:shadow-xl dark:hover:shadow-lg
        transition-shadow duration-300
    h-full
    "
      >

        {/* Product image container */}
        <div className="flex-shrink-0 w-20 h-20 relative bg-gray-50 rounded-lg p-1 overflow-hidden">
          <Image
            src={imageUrl}
            alt={product.thumbnail?.alt || product.name}
            className="object-contain hover:scale-110 transition-transform duration-500"
            fill
            sizes="96px"
            placeholder="blur"
            blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII="
          />
        </div>

        {/* Product content */}
        <div className="flex-grow min-w-0 mx-3 text-right flex flex-col h-full justify-center">
          <h3 className="text-sm md:text-base text-gray-800 dark:text-gray-100 font-bold line-clamp-2 leading-snug">
            {product.name}
          </h3>

          {product.subtitle && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
              {product.subtitle}
            </p>
          )}

          <div className="w-full flex flex-wrap items-center gap-2 mt-2">
            <span className="text-rose-600 dark:text-rose-400 text-sm font-black bg-rose-50 dark:bg-rose-900/40 px-2 py-0.5 rounded-md">
              {rank_text}
            </span>

            {deal_info && (
              <span className="text-indigo-600 dark:text-indigo-300 text-[10px] md:text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-700 rounded px-1.5 py-0.5 truncate max-w-[120px]">
                {deal_info}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
});

HotDealItem.displayName = "HotDealItem";

/* -------------------------------------------------------------------------- */
/*                          Hot Deals Section                                 */
/* -------------------------------------------------------------------------- */

const HotDeals: React.FC<HotDealsProps> = ({ title, deals = [] }) => {
  /**
   * Do not render the section if there are no deals.
   */
  if (!deals || deals.length === 0) {
    return null;
  }

  return (
    <section className="bg-transparent py-4 my-4">
      <div className="w-full max-w-[2000px] mx-auto px-4 sm:px-6 lg:px-8">

        {/* Section header */}
        <div className="flex items-center gap-3 mb-6 pr-2 border-r-4 border-rose-500 rounded-sm">
          <SectionLogo />

          <h2 className="text-xl md:text-2xl font-black text-gray-800 dark:text-gray-100 tracking-tight">
            {title}
          </h2>
        </div>

        {/* Mobile & Tablet Layout (Horizontal Scroll Grid) */}
        <div className="md:hidden w-full overflow-x-auto overflow-y-visible pb-4 scrollbar-hide">
          <div className="grid grid-rows-2 grid-flow-col gap-3 w-max px-1 overflow-visible">
            {deals.map((deal) => (
              <div key={deal.id} className="w-[85vw] sm:w-[300px]">
                <HotDealItem deal={deal} />
              </div>
            ))}
          </div>
        </div>

        {/* Desktop Layout (Standard Responsive Grid) */}
        <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
          {deals.map((deal) => (
            <HotDealItem key={deal.id} deal={deal} />
          ))}
        </div>
      </div>

      {/* Hide scrollbars for horizontal mobile scrolling */}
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

export default React.memo(HotDeals);