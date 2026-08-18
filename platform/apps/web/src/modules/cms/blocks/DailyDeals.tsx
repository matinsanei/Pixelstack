import React, { FC } from "react";
import Link from "next/link";
import Image from "next/image";
import { getLocale } from "next-intl/server";
import { productHref } from "@/shared/utils/product-url";
import { formatMoney } from "@/lib/format-money";
import { Clock } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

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
  seoTitle?: string | null;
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
/*                         Deal Card (Optimized for Mobile)                    */
/* -------------------------------------------------------------------------- */

const DealCard: FC<{ deal: DealData }> = async ({ deal }) => {
  const p = deal.enrichedProduct;
  if (!p || !p.slug) return null;

  const locale = await getLocale();
  const img = p.thumbnail?.url || null;
  const price = p.pricing?.priceRange?.start?.gross;

  return (
    <Link
      href={productHref(p, locale) || '#'}
      className="
        block h-full rounded-2xl
        border border-gray-200 dark:border-gray-700
        bg-white dark:bg-[#1e1e27]
        shadow-sm dark:shadow-none
        hover:shadow-xl dark:hover:shadow-lg
        transition-[box-shadow,transform] duration-300 ease-out hover:-translate-y-1
        p-3 sm:p-4 relative
        transform-gpu
      "
    >
      {/* Rank Badge */}
      <div
        className="
          absolute top-2 start-2 z-10 text-[9px] sm:text-xs font-black
          text-rose-600 dark:text-rose-400
          bg-rose-50 dark:bg-rose-900/40
          px-1.5 py-0.5 rounded-md shadow
        "
      >
        {deal.rank_text}
      </div>

      <div className="flex items-center gap-3 sm:gap-4 mt-4 sm:mt-6">
        {/* Product image – responsive size */}
        <div
          className="
            flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 relative
            bg-gray-50 dark:bg-gray-800
            rounded-lg p-1 overflow-hidden
            border border-gray-200 dark:border-gray-700
          "
        >
          {img && (
            <Image
              src={img}
              alt={p.thumbnail?.alt || p.name}
              width={80}
              height={80}
              loading="lazy"
              decoding="async"
              fetchPriority="low"
              className="object-contain w-full h-full p-1 sm:p-2 transition-transform duration-500 hover:scale-110"
            />
          )}
        </div>

        <div className="flex flex-col flex-1 text-start min-w-0">
          <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug break-words">
            {p.name}
          </h4>

          {price && (
            <p className="mt-1 text-xs sm:text-sm font-bold text-rose-600 dark:text-rose-400">
              {formatMoney(price.amount, price.currency, locale)}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
};

/* -------------------------------------------------------------------------- */
/*                         Daily Deals Section (Mobile-First)                  */
/* -------------------------------------------------------------------------- */

const DailyDeals: FC<DailyDealProps> = ({ title, end_date, deals = [] }) => {
  const mainDeal = deals[0];
  const restDeals = deals.slice(1);
  const t = useTranslations("home");

  return (
    <section className="w-full py-4 sm:py-8 my-4 sm:my-6">
      <div className="max-w-[1800px] mx-auto px-3 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 sm:mb-8 border-s-4 border-rose-500 ps-2 sm:ps-3">
          <h2 className="text-base sm:text-xl md:text-2xl font-extrabold tracking-tight text-gray-900 dark:text-gray-100">
            {title}
          </h2>

          {end_date && (
            <div className="flex items-center text-[10px] sm:text-sm text-gray-500 dark:text-gray-400 gap-1">
              <Clock size={14} className="sm:w-4 sm:h-4" />
              <span>{t("endsSoon")}</span>
            </div>
          )}
        </div>

        {/* 
          Mobile: 1 column (full width) – solves text overflow
          Tablet: 2 columns
          Desktop: 5 columns
        */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-6 auto-rows-fr">
          {/* Main Deal (big on tablet/desktop) */}
          {mainDeal && (
            <div className="col-span-1 sm:col-span-2 lg:col-span-2">
              <DealCard deal={mainDeal} />
            </div>
          )}

          {/* Other Deals */}
          {restDeals.map((d) => (
            <DealCard key={d.id} deal={d} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default DailyDeals;