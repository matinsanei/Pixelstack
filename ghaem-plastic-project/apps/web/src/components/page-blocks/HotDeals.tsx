import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
// 👇 1. وارد کردن همون ابزار نجات‌بخش
import { getStrapiMediaUrl } from '../../lib/strapi';

// --- انواع داده‌ها ---
interface ProductThumbnail {
  url: string;
  alt?: string;
}

interface EnrichedProduct {
  id: string | number;
  name: string;
  slug: string;
  thumbnail?: ProductThumbnail; // ممکنه توی Strapi v5 این آرایه باشه، ولی اینجا فرض می‌کنیم بک‌ند درستش کرده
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

// --- کامپوننت لوگو ---
const SectionLogo = () => (
  <div className="flex-shrink-0 w-8 h-8 md:w-10 md:h-10 relative">
    {/* اطمینان حاصل کن فایل logo.png توی پوشه public وجود داره */}
    <Image
      src="/images/logo.png" 
      alt="Hot Deals Logo"
      fill
      priority
      sizes="40px"
      className="object-contain"
    />
  </div>
);

// --- کامپوننت آیتم محصول تکی ---
const HotDealItem: React.FC<{ deal: HotDealData }> = React.memo(({ deal }) => {
  const { enrichedProduct: product, rank_text, deal_info } = deal;

  // گارد ایمنی: اگر محصول نبود یا ناقص بود، رندر نکن
  if (!product || !product.slug) {
    return null;
  }

  // 👇 2. حل مشکل آدرس عکس: دریافت آدرس خام از آبجکت
  const rawUrl = product.thumbnail?.url;
  
  if (!rawUrl) return null; // عکس نداشت نشون نده

  // 👇 3. تصفیه آدرس با تابع کمکی (حذف localhost و گذاشتن دامنه ابری)
  const imageUrl = getStrapiMediaUrl(rawUrl);

  return (
    <Link href={`/products/${product.slug}`} className="block h-full">
      <div className="flex items-center justify-between p-3 border border-gray-200 rounded-2xl bg-white shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 h-full">
        
        {/* باکس عکس */}
        {/* نکته: کلاس w-18 در Tailwind پیش‌فرض نیست. به w-20 تغییرش دادم */}
        <div className="flex-shrink-0 w-20 h-20 relative bg-gray-50 rounded-lg p-1 overflow-hidden">
          <Image
            src={imageUrl}
            alt={product.thumbnail?.alt || product.name}
            className="object-contain hover:scale-110 transition-transform duration-500"
            fill
            sizes="96px"
            placeholder="blur"
            // یک بلور طوسی ساده برای سرعت بالاتر
            blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII="
          />
        </div>

        {/* محتوا */}
        <div className="flex-grow min-w-0 mx-3 text-right flex flex-col h-full justify-center">
          <h3 className="text-sm md:text-base text-gray-800 font-bold line-clamp-2 leading-snug">
            {product.name}
          </h3>
          {product.subtitle && (
            <p className="text-xs text-gray-500 mt-1 line-clamp-1">{product.subtitle}</p>
          )}
          
          <div className="w-full flex flex-wrap items-center gap-2 mt-2">
            <span className="text-rose-600 text-sm font-black bg-rose-50 px-2 py-0.5 rounded-md">
                {rank_text}
            </span>
            {deal_info && (
              <span className="text-indigo-600 text-[10px] md:text-xs font-semibold bg-indigo-50 border border-indigo-100 rounded px-1.5 py-0.5 truncate max-w-[120px]">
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

// --- کامپوننت لیست اصلی ---
const HotDeals: React.FC<HotDealsProps> = ({ title, deals = [] }) => {
  // اگر دیتایی نیومد، سکشن خالی رندر نشه
  if (!deals || deals.length === 0) {
    return null;
  }

  return (
    <section className="bg-transparent py-4 my-4">
      <div className="w-full max-w-[2000px] mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* هدر سکشن */}
        <div className="flex items-center gap-3 mb-6 pr-2 border-r-4 border-rose-500 rounded-sm">
          <SectionLogo />
          <h2 className="text-xl md:text-2xl font-black text-gray-800 tracking-tight">
            {title}
          </h2>
        </div>

        {/* 1. Mobile & Tablet: Horizontal Scroll Grid (طراحی موبایل دیجیکالا طور) */}
        <div className="md:hidden w-full overflow-x-auto pb-4 scrollbar-hide">
          <div className="grid grid-rows-2 grid-flow-col gap-3 w-max px-1">
             {/* ردیف‌ها و ستون‌ها در حالت موبایل */}
            {deals.map((deal) => (
              <div key={deal.id} className="w-[85vw] sm:w-[300px]">
                 <HotDealItem deal={deal} />
              </div>
            ))}
          </div>
        </div>

        {/* 2. Desktop: Standard Grid */}
        <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-6">
          {deals.map((deal) => (
            <HotDealItem key={deal.id} deal={deal} />
          ))}
        </div>
      </div>
      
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