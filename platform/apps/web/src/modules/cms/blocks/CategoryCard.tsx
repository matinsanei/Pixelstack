'use client';

import React, { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "@/generated-icons";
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
      className="group block w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-cta"
    >
      <div
        ref={setRef as React.RefCallback<HTMLDivElement>}
        className="relative w-full overflow-hidden rounded-2xl outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 bg-parchment aspect-[4/5]"
      >
        <Image
          src={src}
          alt={altText}
          fill
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 80vw, (max-width: 1024px) 50vw, 33vw"
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          style={imgStyle}
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-footer-bg/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          aria-hidden="true"
        />
      </div>

      <div className="pt-3 pb-2 border-b border-hairline flex items-baseline justify-between gap-3">
        <h3 className="text-base sm:text-lg font-medium text-forest-ink rtl:tracking-normal [text-wrap:balance]">
          {title}
        </h3>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-moss-ink shrink-0">
          <span>{buttonText || "مشاهده"}</span>
          <ArrowLeft className="h-3.5 w-3.5 ltr:-scale-x-100 transition-transform duration-200 group-hover:-translate-x-0.5 ltr:group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
};

export default CategoryCard;
