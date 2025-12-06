// src/components/page-blocks/CardShowcase.tsx

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
// 👇 استفاده از تابع قدرتمند و مرکزی
import { getStrapiMediaUrl } from '../../lib/strapi';

// --- تعریف تایپ‌ها (سازگار با Strapi v4 و v5) ---
interface Media {
  id: number;
  url: string;
  alternativeText?: string | null;
}

interface CardProps {
  id: string | number;
  title: string;
  link: string;
  buttonText?: string;
  // 👇 تغییر حیاتی: عکس ممکن است آرایه باشد
  image?: Media | Media[] | null;
  backgroundColor?: string;
}

interface CardShowcaseProps {
  Card: CardProps[];
}

// --- کامپوننت برای یک کارت تکی ---
const CategoryCard: React.FC<CardProps> = ({ title, link, buttonText, image, backgroundColor }) => {
  
  // 🛠️ FIX: استخراج هوشمند عکس از آرایه یا آبجکت
  let mediaObj: Media | null = null;

  if (Array.isArray(image) && image.length > 0) {
    // اگر آرایه بود (معمول در Strapi v5)
    mediaObj = image[0];
  } else if (image && !Array.isArray(image)) {
    // اگر آبجکت بود (حالت‌های خاص یا v4)
    mediaObj = image as Media;
  }

  // اگر url نداشتیم، فال‌بک استفاده کن
  const rawUrl = mediaObj?.url;
  
  // محاسبه آدرس نهایی (حذف localhost و تبدیل به ignitestack.cloud)
  const finalSrc = rawUrl ? getStrapiMediaUrl(rawUrl) : '/fallback.jpg';
  
  const altText = mediaObj?.alternativeText || title;

  return (
    <Link 
      href={link || '#'} 
      className={`
        block group relative w-full 
        // نسبت ابعاد بلندتر
        aspect-[5/4] md:aspect-[4/3] 
        rounded-2xl overflow-hidden 
        shadow-sm hover:shadow-xl 
        transition-all duration-300 ease-in-out
        ${backgroundColor || 'bg-slate-200'}
      `}
    >
        {/* تصویر پس‌زمینه */}
        <Image
            src={finalSrc}
            alt={altText}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            // سایزدهی بهینه برای لود سریع
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 50vw, 33vw"
        />
        
        {/* لایه تیره (Overlay) */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent"></div>

        {/* محتوای متنی */}
        <div className="relative z-10 w-full h-full p-4 md:p-6 flex flex-col justify-between items-end text-right">
            <h3 className="text-lg md:text-xl font-bold text-white [text-wrap:balance] drop-shadow-md">
                {title}
            </h3>
            <div className="flex items-center gap-2 bg-white/90 text-slate-900 font-semibold px-3 py-1.5 md:px-4 md:py-2 rounded-full text-xs md:text-sm transition-all duration-300 group-hover:bg-white group-hover:scale-105">
                <span>{buttonText || "مشاهده همه"}</span>
                <ArrowLeft className="w-4 h-4 transition-transform duration-300 group-hover:-translate-x-1" />
            </div>
        </div>
    </Link>
  );
};

// --- کامپوننت اصلی ---
const CardShowcase: React.FC<CardShowcaseProps> = ({ Card }) => {
  // اگر کارتی نبود، سکشن خالی رندر نشه
  if (!Card || Card.length === 0) return null;

  return (
    <section className="w-full py-8">
      <div className="container mx-auto px-4">
        {/* چینش: موبایل ۲ ستون، دسکتاپ ۳ ستون */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
          {Card.map((card) => (
            <CategoryCard key={card.id} {...card} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default CardShowcase;