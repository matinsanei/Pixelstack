"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Sparkles, TrendingUp } from "lucide-react";
import { getStrapiMediaUrl } from "../../lib/strapi";

// =============================================================================
// TYPES
// =============================================================================

interface MediaObject {
  id?: number;
  url: string;
  alternativeText?: string | null;
}

interface PromoCardData {
  id: string | number;
  title: string;
  subtitle?: string;
  link?: string;
  tag?: string;
  image?: MediaObject[] | MediaObject | null;
}

interface HeroGridProps {
  main_title: string;
  main_subtitle?: string;
  main_button_text?: string;
  main_button_link?: string;
  main_image?: MediaObject[] | MediaObject | null;
  side_cards?: PromoCardData[];
  bottom_cards?: PromoCardData[];
}

// =============================================================================
// HELPERS
// =============================================================================

const extractMedia = (
  mediaInput?: MediaObject[] | MediaObject | null
): MediaObject | null => {
  if (!mediaInput) return null;
  if (Array.isArray(mediaInput)) return mediaInput[0] || null;
  return mediaInput;
};

// =============================================================================
// PROMO CARD
// =============================================================================

const PromoCard: React.FC<{
  card: PromoCardData;
  variant?: "side" | "bottom";
}> = ({ card, variant = "bottom" }) => {
  const media = extractMedia(card.image);

  const imageUrl = media?.url
    ? getStrapiMediaUrl(media.url)
    : "/fallback.jpg";

  const alt = media?.alternativeText || card.title || "Image";

  const aspect =
    variant === "side"
      ? "aspect-square"
      : "aspect-[4/3]";

  return (
    <Link
      href={card.link || "#"}
      className={`
      group relative overflow-hidden rounded-xl
      ${aspect}
      flex flex-col justify-between
      transition-all duration-300
      hover:-translate-y-1 hover:shadow-2xl
      `}
    >
      {/* IMAGE */}
      <div className="absolute inset-0">
        <Image
          src={imageUrl}
          alt={alt}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-110"
          sizes="(max-width:1024px) 50vw, 25vw"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />

      </div>

      {/* CONTENT */}
      <div className="relative h-full flex flex-col justify-between p-4">

        {card.tag && (
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white/20 backdrop-blur text-white text-xs w-fit">
            <Sparkles className="w-3 h-3" />
            {card.tag}
          </div>
        )}

        <div className="space-y-1 mt-auto">

          <h3 className="text-white font-bold text-sm sm:text-base leading-tight line-clamp-2 break-words">
            {card.title}
          </h3>

          {card.subtitle && (
            <p className="text-white/90 text-xs sm:text-sm line-clamp-1">
              {card.subtitle}
            </p>
          )}

          <div className="flex items-center gap-1 text-white text-xs font-semibold">
            Explore
            <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
          </div>

        </div>
      </div>
    </Link>
  );
};

// =============================================================================
// HERO PANEL
// =============================================================================

const MainHeroPanel: React.FC<{
  title: string;
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  image?: MediaObject[] | MediaObject | null;
}> = ({ title, subtitle, buttonText, buttonLink, image }) => {
  const media = extractMedia(image);

  const imageUrl = media?.url
    ? getStrapiMediaUrl(media.url)
    : "/fallback.jpg";

  const alt = media?.alternativeText || title;

  return (
    <div
      className="
      relative overflow-hidden rounded-2xl
      aspect-[4/5] sm:aspect-[4/3] lg:aspect-[3/2] xl:aspect-[16/9]
      flex flex-col justify-between
      shadow-lg hover:shadow-2xl
      transition-all duration-500
      group
      "
    >
      <Image
        src={imageUrl}
        alt={alt}
        fill
        priority
        className="object-cover transition-transform duration-700 group-hover:scale-105"
        sizes="(max-width:1024px)100vw,66vw"
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />

      <div className="relative h-full flex flex-col justify-between p-6 lg:p-8">

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white text-xs w-fit">
          <TrendingUp className="w-4 h-4" />
          Featured Collection
        </div>

        <div className="space-y-4 max-w-xl">

          <h1 className="text-3xl lg:text-4xl xl:text-5xl font-black text-white leading-tight">
            {title}
          </h1>

          {subtitle && (
            <p className="text-white/90 text-base lg:text-lg line-clamp-3">
              {subtitle}
            </p>
          )}

          {buttonText && buttonLink && (
            <Link href={buttonLink}>
              <button
                className="
                inline-flex items-center gap-2
                bg-white text-gray-900 font-bold
                px-6 py-3 rounded-full
                hover:bg-gray-100
                transition
                "
              >
                {buttonText}
                <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
          )}

        </div>
      </div>
    </div>
  );
};

// =============================================================================
// HERO GRID
// =============================================================================

const HeroGrid: React.FC<HeroGridProps> = ({
  main_title,
  main_subtitle,
  main_button_text,
  main_button_link,
  main_image,
  side_cards = [],
  bottom_cards = [],
}) => {

  const allCards = [...side_cards, ...bottom_cards];

  return (
    <section className="pt-[72px] lg:py-8">

      <div className="max-w-[1600px] mx-auto px-4 lg:px-6">

        {/* MOBILE */}

        <div className="lg:hidden space-y-4">

          <MainHeroPanel
            title={main_title}
            subtitle={main_subtitle}
            buttonText={main_button_text}
            buttonLink={main_button_link}
            image={main_image}
          />

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">

            {allCards.map((card) => (
              <PromoCard key={card.id} card={card} variant="side" />
            ))}
          </div>

        </div>

        {/* DESKTOP */}

        <div className="hidden lg:grid grid-cols-12 gap-6">

          {/* HERO */}

          <div className="col-span-8">
            <MainHeroPanel
              title={main_title}
              subtitle={main_subtitle}
              buttonText={main_button_text}
              buttonLink={main_button_link}
              image={main_image}
            />
          </div>

          {/* SIDE CARDS */}

          <div className="col-span-4 grid grid-cols-2 gap-6">

            {side_cards.slice(0,4).map((card) => (
              <PromoCard
                key={card.id}
                card={card}
                variant="side"
              />
            ))}

          </div>

          {/* BOTTOM CARDS */}

          <div className="col-span-12 grid grid-cols-4 gap-6">

            {bottom_cards.slice(0,4).map((card) => (
              <PromoCard
                key={card.id}
                card={card}
                variant="bottom"
              />
            ))}

          </div>

        </div>

      </div>

    </section>
  );
};

export default HeroGrid;
