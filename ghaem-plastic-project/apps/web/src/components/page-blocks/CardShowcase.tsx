// src/components/page-blocks/CardShowcase.tsx

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

// --- تعریف تایپ‌ها بر اساس ساختار Strapi ---
interface Media {
  url: string;
  alternativeText?: string | null;
}

interface CardProps {
  id: string | number;
  title: string;
  link: string;
  buttonText?: string;
  image: Media;
  backgroundColor?: string;
}

interface CardShowcaseProps {
  Card: CardProps[];
}

// --- هلپر برای دریافت URL تصویر از Strapi ---
const getStrapiImageUrl = (media: Media): string => {
  if (!media?.url) {
    return '/fallback.jpg';
  }
  const baseUrl = process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://strapi:1337';
  const url = media.url;
  return url.startsWith('/') ? `${baseUrl}${url}` : url;
};

// --- کامپوننت برای یک کارت تکی ---
const CategoryCard: React.FC<CardProps> = ({ title, link, buttonText, image, backgroundColor }) => {
  const imageUrl = getStrapiImageUrl(image);
  const altText = image.alternativeText || title;

  return (
    <Link 
      href={link} 
      className={`
        block group relative w-full 
        // 1. عرض کارت‌ها باز هم کمتر شد (نسبت ابعاد بلندتر شد)
        aspect-[5/4] md:aspect-[4/3] 
        rounded-2xl overflow-hidden 
        shadow-sm hover:shadow-xl 
        transition-all duration-300 ease-in-out
        ${backgroundColor || 'bg-slate-200'}
      `}
    >
        {/* تصویر به عنوان پس‌زمینه کامل کارت */}
        <Image
            src={imageUrl}
            alt={altText}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 50vw, 33vw"
        />
        
        {/* لایه تیره (Overlay) برای خوانایی بهتر متن */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent"></div>

        {/* محتوای متنی که روی عکس و لایه تیره قرار می‌گیرد */}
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

// --- کامپوننت اصلی که در صفحه داینامیک استفاده می‌شود ---
const CardShowcase: React.FC<CardShowcaseProps> = ({ Card }) => {
  if (!Card || Card.length === 0) return null;

  return (
    <section className="w-full py-8">
      <div className="container mx-auto px-4">
        {/* 2. چینش در موبایل دو ستونی شد */}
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