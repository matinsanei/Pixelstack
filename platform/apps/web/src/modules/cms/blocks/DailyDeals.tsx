"use client";

import React, { FC } from "react";
import Link from "next/link";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { productHref } from "@/shared/utils/product-url";
import { formatMoney } from "@/lib/format-money";
import { Clock } from "@/generated-icons";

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

const DealCard = React.memo<{ deal: DealData }>(({ deal }) => {
  const p = deal.enrichedProduct;
  if (!p || !p.slug) return null;

  const locale = useLocale();
  const img = p.thumbnail?.url || null;
  const price = p.pricing?.priceRange?.start?.gross;

  return (
    <Link
      href={productHref(p, locale) || '#'}
      prefetch={false}
      className="
        group block h-full rounded-2xl overflow-hidden
        border border-gray-100 dark:border-white/5
        bg-white dark:bg-[#0a0a0a]
        shadow-sm dark:shadow-none
        md:hover:shadow-md dark:md:hover:shadow-sm
        transition-colors duration-200 md:hover:-translate-y-1
      "
    >
      {/* Big rounded product image — inset rounded box, not edge-to-edge */}
      <div className="p-3 pb-0">
        <div className="relative w-full aspect-[1/1] rounded-2xl bg-gray-50 dark:bg-white/5 overflow-hidden">
          {img && (
          <Image
            src={img}
            alt={p.thumbnail?.alt || p.name}
            fill
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 18vw"
            quality={75}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className="object-contain w-full h-full md:group-hover:scale-105 transition-transform duration-300"
            style={{ borderRadius: '1rem' }}
            onError={(e) => {
              const el = e.currentTarget;
              if (!el.src.includes('/error.svg')) {
                el.src = '/error.svg';
              }
            }}
          />
          )}

          {/* Rank Badge */}
          <div
            className="
              absolute top-2.5 start-2.5 z-10 text-[10px] sm:text-xs font-bold
              text-zinc-900 dark:text-zinc-100
              bg-zinc-100 dark:bg-zinc-800
              border border-zinc-200 dark:border-zinc-700
              px-2 py-0.5 rounded-full shadow-sm
            "
          >
            {deal.rank_text}
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-4 flex flex-col gap-1.5">
        <h4 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug min-h-[2rem] sm:min-h-[2.5rem] group-hover:text-zinc-900 dark:group-hover:text-white transition-colors">
          {p.name}
        </h4>

        {price && (
          <p className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
            {formatMoney(price.amount, price.currency, locale)}
          </p>
        )}
      </div>
    </Link>
  );
});

/* -------------------------------------------------------------------------- */
/*                         Daily Deals Section (Mobile-First)                  */
/* -------------------------------------------------------------------------- */

const DailyDeals: FC<DailyDealProps> = ({ title, end_date, deals = [] }) => {
  const t = useTranslations("home");

  if (!Array.isArray(deals) || deals.length === 0) return null;

  return (
    <section className="w-full py-8 sm:py-10 md:py-12 bg-white dark:bg-[#000000] transition-colors duration-300">
      <div className="max-w-[2000px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 sm:mb-8 ps-3 border-s-4 border-zinc-900 dark:border-white rounded-sm">
          <h2 className="text-lg sm:text-xl md:text-2xl font-extrabold tracking-tight text-gray-900 dark:text-[#E6E6E6]">
            {title}
          </h2>

          {end_date && (
            <div className="flex items-center text-[10px] sm:text-sm text-gray-500 dark:text-gray-400 gap-1 flex-shrink-0">
              <Clock size={14} className="sm:w-4 sm:h-4" />
              <span>{t("endsSoon")}</span>
            </div>
          )}
        </div>

        {/*
          Mobile: 2 columns of vertical cards (big rounded images)
          Tablet: 3 columns
          Desktop: 4–5 columns
        */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-6">
          {deals.map((d) => (
            <DealCard key={d.id} deal={d} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default React.memo(DailyDeals);