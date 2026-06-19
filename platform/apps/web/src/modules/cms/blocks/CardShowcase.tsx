'use client';

import React, { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";

// ─── Types ────────────────────────────────────────────────────────────────
interface Media extends StrapiMedia {
  id: number;
}

interface CardProps {
  id: string | number;
  title: string;
  link: string;
  buttonText?: string;
  image?: Media | Media[] | null;
  backgroundColor?: string;
}

interface CardShowcaseProps {
  Card: CardProps[];
}

// ─── CategoryCard (Optimized & Mobile-First) ────────────────────────────
const CategoryCard = React.memo<CardProps>(({
  title,
  link,
  buttonText,
  image,
}) => {
  // 1. Normalize image once, using useMemo to prevent re-calc
  const media = useMemo(() => {
    if (Array.isArray(image) && image.length > 0) return image[0];
    if (image && !Array.isArray(image)) return image as Media;
    return null;
  }, [image]);

  // 2. Progressive Loading Hook (Medium quality for mobile bandwidth)
  const { src, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
    maxQuality: 'medium',
  });

  const altText = media?.alternativeText || title || 'Category';

  return (
    <Link
      href={link || "#"}
      className="
        group relative block w-full overflow-hidden rounded-2xl
        bg-neutral-100 dark:bg-neutral-800
        shadow-md hover:shadow-xl
        transition-shadow duration-300 ease-out
        hover:-translate-y-1 transition-transform duration-300 ease-out
        will-change-transform
        transform-gpu
      "
      style={{ aspectRatio: '4 / 3' }} // ثابت و سبک‌تر از کلاس‌های پویا
    >
      {/* Image Container */}
      <div
        ref={setRef as React.RefCallback<HTMLDivElement>}
        className="absolute inset-0"
      >
        <Image
          src={src}
          alt={altText}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          loading="lazy"
          decoding="async"
          style={imgStyle}
        />
      </div>

      {/* Gradient Overlay (Lightweight) */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

      {/* Content */}
      <div className="relative z-10 flex h-full w-full flex-col items-end justify-between p-4 text-right sm:p-5 md:p-6">
        <h3 className="text-base font-bold text-white drop-shadow-lg sm:text-lg md:text-xl [text-wrap:balance]">
          {title}
        </h3>

        <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-gray-800 transition-all duration-300 hover:bg-white hover:scale-105 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm">
          <span>{buttonText || "مشاهده همه"}</span>
          <ArrowLeft className="h-3 w-3 transition-transform duration-300 group-hover:-translate-x-1 sm:h-4 sm:w-4" />
        </div>
      </div>
    </Link>
  );
});

CategoryCard.displayName = 'CategoryCard';

// ─── CardShowcase (Enterprise Grid) ──────────────────────────────────────
const CardShowcase: React.FC<CardShowcaseProps> = ({ Card }) => {
  if (!Card || Card.length === 0) return null;

  return (
    <section className="w-full py-6 sm:py-8">
      <div className="container mx-auto px-3 sm:px-4">
        {/* 
          Mobile: 1 column (زیر هم) 
          Tablet: 2 columns
          Desktop: 3 columns
        */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5 lg:gap-6">
          {Card.map((card) => (
            <CategoryCard key={card.id} {...card} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default CardShowcase;