// src/components/HotDeals.tsx
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';

// --- انواع داده‌ها (بدون تغییر) ---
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

// لوگوی اختصاصی برای این بخش از UI
const SectionLogo = () => (
  <div className="flex-shrink-0 w-8 h-8 md:w-10 md:h-10 relative">
    {/* از کامپوننت Image Next.js با priority استفاده می‌کنیم تا بلافاصله لود شود. */}
    <Image
      src="/images/logo.png" // مسیر لوگوی شما
      alt="Hot Deals Logo"
      fill
      priority
      sizes="40px"
      className="object-contain"
    />
  </div>
);

// --- کامپوننت آیتم محصول (با تغییرات ظاهری) ---
const HotDealItem: React.FC<{ deal: HotDealData }> = React.memo(({ deal }) => {
  const { enrichedProduct: product, rank_text, deal_info } = deal;

  if (!product || !product.slug || !product.thumbnail?.url) {
    return null;
  }

  return (
    <Link href={`/products/${product.slug}`} className="block">
      <div className="flex items-center justify-between p-2 border border-gray-200 rounded-2xl bg-white shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
        <div className="flex-shrink-0 w-18 h-18 relative bg-gray-100 rounded-sm p-1 overflow-hidden">
          {/* استفاده از placeholder برای جلوگیری از پرش محتوا در زمان لود */}
          <Image
            src={product.thumbnail.url}
            alt={product.thumbnail.alt || product.name}
            className="object-contain"
            fill
            sizes="96px"
            placeholder="blur"
            blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
          />
        </div>
        <div className="flex-grow min-w-0 mx-4 text-right">
          <h3 className="text-sm md:text-base text-gray-800 font-semibold line-clamp-2">
            {product.name}
          </h3>
          {product.subtitle && (
            <p className="text-xs text-gray-500 mt-1 line-clamp-1">{product.subtitle}</p>
          )}
          <div className="w-full flex flex-col items-center justify-center gap-1 mt-2">
            <span className="text-red-600 text-sm font-bold">{rank_text}</span>
            {deal_info && (
              <span className="text-blue-600 text-xs font-medium bg-blue-50 rounded px-2 py-0.5 mt-1" title="اطلاعات محصول">
                {deal_info}
              </span>
            )}
          </div>
        </div>

      </div>
    </Link>
  );
});

HotDealItem.displayName = 'HotDealItem';

// --- کامپوننت اصلی بازنویسی شده ---
const HotDeals: React.FC<HotDealsProps> = ({ title, deals = [] }) => {
  if (!deals || deals.length === 0) {
    return null;
  }

  return (
    <section className=" bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* هدر بخش با لوگو */}
        <div className="flex justify-center items-center gap-4 mb-8">
          <SectionLogo />
          <h2 className="text-2xl font-bold text-gray-800">
            {title}
          </h2>
        </div>

        {/* 1. Mobile & Tablet: Scrollable Grid */}
        <div className="overflow-x-auto custom-scrollbar md:hidden">
          <div className="grid grid-flow-col auto-cols-[80vw] gap-4 grid-rows-[repeat(4,minmax(0,1fr))] w-fit">
            {/*
               `auto-cols-[80vw]`: عرض هر ستون را به صورت خودکار و بر اساس 80% عرض ویوپورت تنظیم می‌کند.
               `grid-rows-[repeat(4,minmax(0,1fr))]`: تعداد ردیف‌ها را به 4 محدود می‌کند.
               `w-fit`: عرض کانتینر را به صورت پویا بر اساس محتوا تنظیم می‌کند تا اسکرول افقی فعال شود.
               */}
            {deals.map((deal) => (
              <HotDealItem key={deal.id} deal={deal} />
            ))}
          </div>
        </div>

        {/* 2. Desktop: Standard Grid */}
        <div className="hidden md:grid md:grid-cols-2 md:gap-x-2 md:gap-y-4 lg:grid-cols-3 lg:gap-x-4 lg:gap-y-2 xl:grid-cols-4">
          {deals.map((deal) => (
            <HotDealItem key={deal.id} deal={deal} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default React.memo(HotDeals);