'use client';

import React, { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
const ArrowLeft = ({ className, size }: { className?: string, size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size || 24} height={size || 24} viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M224,128a8,8,0,0,1-8,8H59.31l58.35,58.34a8,8,0,0,1-11.32,11.32l-72-72a8,8,0,0,1,0-11.32l72-72a8,8,0,0,1,11.32,11.32L59.31,120H216A8,8,0,0,1,224,128Z" /></svg>
);
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";

interface Media extends StrapiMedia {
  id: number;
}

export interface CategoryCardProps {
  id: string | number;
  title: string;
  link: string;
  buttonText?: string;
  image?: Media | Media[] | null;
  backgroundColor?: string;
}

const CategoryCard: React.FC<CategoryCardProps> = ({
  title,
  link,
  buttonText,
  image,
}) => {
  const media = useMemo(() => {
    if (Array.isArray(image) && image.length > 0) return image[0];
    if (image && !Array.isArray(image)) return image as Media;
    return null;
  }, [image]);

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
        transition-[box-shadow,transform] duration-300 ease-out
        hover:-translate-y-1
        transform-gpu
      "
      style={{ aspectRatio: '4 / 3' }}
    >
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
          fetchPriority="low"
          style={imgStyle}
        />
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

      <div className="relative z-10 flex h-full w-full flex-col items-end justify-between p-4 text-right sm:p-5 md:p-6">
        <h3 className="text-base font-bold text-white drop-shadow-lg sm:text-lg md:text-xl [text-wrap:balance]">
          {title}
        </h3>

        <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-gray-800 transition-all duration-300 hover:bg-white hover:scale-105 sm:gap-2 sm:px-4 sm:py-2 sm:text-sm">
          <span>{buttonText || "View All"}</span>
          <ArrowLeft className="h-3 w-3 transition-transform duration-300 group-hover:-translate-x-1 sm:h-4 sm:w-4" />
        </div>
      </div>
    </Link>
  );
};

export default CategoryCard;
