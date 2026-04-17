// src/components/page-blocks/CardShowcase.tsx

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getStrapiMediaUrl } from "@/lib/strapi";

/**
 * CardShowcase Component
 * -------------------------------------------------------
 * Category showcase grid used for landing and listing pages.
 * Designed for compatibility with both Strapi v4 and v5 media formats.
 *
 * Key responsibilities:
 * - Normalize media structure (array vs object)
 * - Resolve media URLs via centralized Strapi helper
 * - Provide safe fallbacks for missing assets
 * - Render responsive category cards with optimized images
 *
 * Maintained by: PixelStack Development Group
 */

// -------------------------------------------------------
// Type Definitions
// Compatible with Strapi media structures (v4 & v5)
// -------------------------------------------------------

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

  /**
   * Media field from Strapi.
   * Can be either:
   * - Media object (v4 or custom response)
   * - Media array (v5 standard)
   * - null / undefined
   */
  image?: Media | Media[] | null;

  backgroundColor?: string;
}

interface CardShowcaseProps {
  Card: CardProps[];
}

// -------------------------------------------------------
// Category Card Component
// Renders a single card inside the showcase grid
// -------------------------------------------------------

const CategoryCard: React.FC<CardProps> = ({
  title,
  link,
  buttonText,
  image,
  backgroundColor,
}) => {
  /**
   * Normalize Strapi media response.
   *
   * Strapi v5 commonly returns media as an array,
   * while other contexts may return a single object.
   */
  let mediaObj: Media | null = null;

  if (Array.isArray(image) && image.length > 0) {
    mediaObj = image[0];
  } else if (image && !Array.isArray(image)) {
    mediaObj = image as Media;
  }

  /**
   * Resolve final image source.
   * The helper ensures domain normalization and removes
   * development hosts such as localhost.
   */
  const rawUrl = mediaObj?.url;
  const finalSrc = rawUrl ? getStrapiMediaUrl(rawUrl) : "/fallback.jpg";

  const altText = mediaObj?.alternativeText || title;

  return (
<Link
  href={link || "#"}
  className="
    block group relative w-full 
    aspect-[5/4] md:aspect-[4/3]

    rounded-3xl overflow-hidden isolate
    bg-neutral-900/5
    border border-white/10
    shadow-[0_8px_24px_rgba(0,0,0,0.35)]

    backdrop-blur-xl
    transition-all duration-300 ease-out
    hover:shadow-[0_12px_32px_rgba(0,0,0,0.45)]
    hover:border-white/20
    hover:-translate-y-1
  "
>

  {/* Image with perfect rounded masking — no white edges */}
  <Image
    src={finalSrc}
    alt={altText}
    fill
    className="
      object-cover will-change-transform
      transition-transform duration-500 group-hover:scale-105

      [mask-image:radial-gradient(circle,white_98%,transparent_102%)]
      pointer-events-none
    "
    sizes="
      (max-width: 768px) 50vw,
      (max-width: 1024px) 50vw,
      33vw
    "
  />

  {/* Better gradient for content readability */}
  <div className="
    absolute inset-0
    bg-gradient-to-t
    from-black/70 via-black/25 to-black/5
  " />

  {/* Content */}
  <div className="relative z-10 w-full h-full p-4 md:p-6 flex flex-col justify-between items-end text-right">

    <h3 className="
      text-lg md:text-xl font-bold text-white 
      [text-wrap:balance] drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]
    ">
      {title}
    </h3>

    <div className="
      flex items-center gap-2 
      bg-white/85 text-slate-400 font-semibold
      px-3 py-1.5 md:px-4 md:py-2
      rounded-full text-xs md:text-sm

      transition-all duration-300
      group-hover:bg-white
      group-hover:scale-105
    ">
      <span>{buttonText || "مشاهده همه"}</span>
      <ArrowLeft className="w-4 h-4 transition-transform duration-300 group-hover:-translate-x-1" />
    </div>

  </div>

</Link>

  );
};

// -------------------------------------------------------
// Card Showcase Container
// Renders responsive grid of category cards
// -------------------------------------------------------

const CardShowcase: React.FC<CardShowcaseProps> = ({ Card }) => {
  /**
   * Avoid rendering empty sections
   * when no cards are provided.
   */
  if (!Card || Card.length === 0) return null;

  return (
    <section className="w-full py-8">
      <div className="container mx-auto px-4">
        {/* Responsive Grid
            Mobile: 2 columns
            Desktop: 3 columns
        */}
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