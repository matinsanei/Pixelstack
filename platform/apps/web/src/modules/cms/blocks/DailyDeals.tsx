import React, { FC, useMemo } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";
import { getStrapiMediaUrl } from "@/lib/strapi";

/* -------------------------------------------------------------------------- */
/*                             Type Definitions                               */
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
  pricing?: {
    priceRange?: {
      start?: {
        gross?: {
          amount: number;
          currency: string;
        };
      };
    };
  };
}

interface DealData {
  id: string | number;
  rank_text: string;
  enrichedProduct: EnrichedProduct;
}

interface DailyDealProps {
  title: string;
  end_date?: string | null;
  deals?: DealData[];
}

/* -------------------------------------------------------------------------- */
/*                         Deal Card (Unified Style)                          */
/* -------------------------------------------------------------------------- */

const DealCard: FC<{ deal: DealData }> = ({ deal }) => {
  const p = deal.enrichedProduct;
  if (!p || !p.slug) return null;

  const img = p.thumbnail?.url ? getStrapiMediaUrl(p.thumbnail.url) : null;
  const price = p.pricing?.priceRange?.start?.gross;

  return (
    <Link
      href={`/product/${p.slug}`}
      className="
        block h-full rounded-2xl
        border border-gray-200 dark:border-gray-700
        bg-white dark:bg-[#1e1e27]
        shadow-sm dark:shadow-none
        hover:shadow-xl dark:hover:shadow-lg
        transition-all duration-300 hover:-translate-y-2 p-4 relative
      "
    >
      {/* Hover gradient similar to HotDeals */}
      <div
        className="
        absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none
        bg-gradient-to-br from-rose-500/5 via-transparent to-indigo-500/5
        transition-opacity duration-500
        "
      />

      {/* Rank Badge */}
      <div
        className="
        absolute top-3 left-3 z-10 text-[10px] md:text-xs font-black
        text-rose-600 dark:text-rose-400
        bg-rose-50 dark:bg-rose-900/40
        px-2 py-0.5 rounded-md shadow
        "
      >
        {deal.rank_text}
      </div>

      <div className="flex items-center gap-4 mt-6">
        {/* Product image box – exact same style as HotDeals */}
        <div
          className="
            flex-shrink-0 w-20 h-20 relative
            bg-gray-50 
            rounded-lg p-1 overflow-hidden
            border border-gray-200 dark:border-gray-700
          "
        >
          {img && (
            <img
              src={img}
              alt={p.thumbnail?.alt || p.name}
              loading="lazy"
              className="object-contain w-full h-full p-2 transition-transform duration-500 hover:scale-110"
            />
          )}
        </div>

        <div className="flex flex-col flex-1 text-right">
          <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug">
            {p.name}
          </h4>

          {price && (
            <p className="mt-1 text-sm font-bold text-rose-600 dark:text-rose-400">
              {price.amount.toFixed(2)} {price.currency}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};

/* -------------------------------------------------------------------------- */
/*                         Daily Deals Section (Unified)                      */
/* -------------------------------------------------------------------------- */

const DailyDeals: FC<DailyDealProps> = ({ title, end_date, deals = [] }) => {
  const mainDeal = deals[0];
  const restDeals = useMemo(() => deals.slice(1), [deals]);

  return (
    <section className="w-full py-8 my-6 overflow-visible">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 overflow-visible">
        {/* Header (same border style as HotDeals) */}
        <div className="flex items-center justify-between mb-8 border-r-4 border-rose-500 pr-3">
          <h2 className="text-xl md:text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">
            {title}
          </h2>

          {end_date && (
            <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 gap-1">
              <Clock size={16} />
              <span>Ends soon</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6 auto-rows-fr overflow-visible pt-2 pb-4">
          {/* Main Deal (big) */}
          {mainDeal && (
            <div className="col-span-2 md:col-span-3 lg:col-span-2 relative z-20 hover:z-30 overflow-visible pt-2">
              <DealCard deal={mainDeal} />
            </div>
          )}

          {/* Other Deals */}
          {restDeals.map((d) => (
            <div key={d.id} className="relative z-10 hover:z-20 overflow-visible pt-2">
              <DealCard deal={d} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default React.memo(DailyDeals);