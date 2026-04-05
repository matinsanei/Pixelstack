import React, { FC, useMemo } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";
import { getStrapiMediaUrl } from "@/lib/strapi";

/* -------------------------------------------------------------------------- */
/*                               Type Definitions                             */
/*     Clean, safe data structures to avoid undefined traps and DX pitfalls   */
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
/*                                Deal Card                                   */
/*   Updated version: horizontal layout, cleaner UI, tighter padding,          */
/*   improved touch interactions, stable image box, smooth hover effects       */
/* -------------------------------------------------------------------------- */

const DealCard: FC<{ deal: DealData }> = ({ deal }) => {
  const p = deal.enrichedProduct;
  if (!p || !p.slug) return null;

  const img = p.thumbnail?.url ? getStrapiMediaUrl(p.thumbnail.url) : null;
  const price = p.pricing?.priceRange?.start?.gross;

  return (
    <Link
      href={`/products/${p.slug}`}
      className="group relative flex flex-col h-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 hover:-translate-y-1 p-3"
    >

      {/* lightweight GPU-accelerated hover gradient overlay */}
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-rose-500/5 via-transparent to-purple-500/5 pointer-events-none" />

      {/* small ranking badge with high visibility */}
      <div className="absolute top-2 left-2 z-10 text-[10px] font-black text-white bg-rose-600 px-2 py-0.5 rounded-md shadow">
        {deal.rank_text}
      </div>

      {/* main horizontal layout */}
      <div className="flex items-center gap-3 mt-4">

        {/* fixed-size image box to prevent layout shift */}
        <div className="flex-shrink-0 w-16 h-16 rounded-lg bg-gray-50 dark:bg-gray-800 overflow-hidden flex items-center justify-center border border-gray-200 dark:border-gray-700">
          {img && (
            <img
              src={img}
              alt={p.thumbnail?.alt || p.name}
              loading="lazy"
              className="object-contain w-full h-full p-2 transition-transform duration-500 group-hover:scale-105"
            />
          )}
        </div>

        {/* product text area – optimized for RTL */}
        <div className="flex flex-col flex-1 text-right">
          <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-100 line-clamp-2">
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
/*                              Daily Deals Section                           */
/*   Main structured renderer for the Deals section with featured main deal    */
/* -------------------------------------------------------------------------- */

const DailyDeals: FC<DailyDealProps> = ({ title, end_date, deals = [] }) => {
  const mainDeal = deals[0];
  const restDeals = useMemo(() => deals.slice(1), [deals]);

  return (
    <section className="w-full py-8 my-6">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8">

        {/* header with title and countdown indicator */}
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

        {/* responsive grid with equal-height rows using auto-rows-fr */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 auto-rows-fr">

          {/* main deal spanning wider grid columns */}
          {mainDeal && (
            <div className="col-span-2 md:col-span-3 lg:col-span-2">
              <DealCard deal={mainDeal} />
            </div>
          )}

          {/* render the rest of deals */}
          {restDeals.map((d) => (
            <DealCard key={d.id} deal={d} />
          ))}

        </div>
      </div>
    </section>
  );
};

export default React.memo(DailyDeals);
