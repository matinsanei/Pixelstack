"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Sparkle as Sparkles, TrendUp as TrendingUp } from "@/generated-icons";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";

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
// PROMO CARD (ENTERPRISE REFACTORED — Split Layout)
// =============================================================================

const PromoCard: React.FC<{
  card: PromoCardData;
  variant?: "side" | "bottom";
}> = ({ card, variant = "bottom" }) => {
  const pt = useTranslations();
  const media = extractMedia(card.image);
  const { src, setRef, imgStyle } = useProgressiveImage(media as StrapiMedia | null, {
    priority: false,
    rootMargin: "200px",
    maxQuality: 'medium',
  });
  const alt = media?.alternativeText || card.title || pt('common.heroImage');
  
  // Dynamic aspect ratio based on card position
  const aspect = variant === "side" ? "aspect-[4/3] sm:aspect-[1/1] lg:aspect-[4/3]" : "aspect-[4/3] md:aspect-[16/9] lg:aspect-[4/3]";

  return (
    <Link
      href={card.link || "#"}
      className="group flex flex-col h-full rounded-[24px] p-2 bg-alabaster border border-hairline transition-colors duration-200 overflow-hidden"
    >
      <div ref={setRef as React.RefCallback<HTMLDivElement>} className={`relative overflow-hidden rounded-2xl outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 bg-parchment w-full ${aspect}`}>
        <Image
          src={src}
          alt={alt}
          fill
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          sizes="(max-width: 1024px) 50vw, 25vw"
          fetchPriority="low"
          style={imgStyle}
        />
        {card.tag && (
          <div className="absolute top-3 start-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-alabaster/75 backdrop-blur-md text-forest-ink text-[11px] font-medium border border-alabaster/40 z-10">
            <Sparkles className="w-3 h-3 text-brass" />
            {card.tag}
          </div>
        )}
      </div>

      <div className="flex flex-col flex-grow py-3.5 px-1 text-start">
        <h3 className="text-forest-ink font-medium text-sm sm:text-base leading-snug line-clamp-2 rtl:tracking-normal">
          {card.title}
        </h3>
        {card.subtitle && (
          <p className="text-muted-olive text-xs sm:text-sm line-clamp-1 mt-1">
            {card.subtitle}
          </p>
        )}
        <div className="mt-auto pt-3 flex items-center gap-1.5 text-moss-ink text-xs sm:text-sm font-medium">
          {pt('common.explore')}
          <ArrowRight className="w-3.5 h-3.5 rtl:-scale-x-100 transition-transform duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
};

// =============================================================================
// MAIN HERO PANEL
// =============================================================================

const MainHeroPanel: React.FC<{
  title: string;
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  image?: MediaObject[] | MediaObject | null;
}> = ({ title, subtitle, buttonText, buttonLink, image }) => {
  const mt = useTranslations();
  const media = extractMedia(image);
  const { src, setRef, imgStyle } = useProgressiveImage(media as StrapiMedia | null, { priority: true, maxQuality: 'original' });
  const alt = media?.alternativeText || title;

  return (
    <div className="group relative overflow-hidden rounded-3xl aspect-[4/5] sm:aspect-[4/3] lg:aspect-[3/2] xl:aspect-[16/9] bg-neutral-900 shadow-md hover:shadow-2xl transition-all duration-500">
      <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0 overflow-hidden">
        <Image
          src={src}
          alt={alt}
          fill
          priority
          fetchPriority="high"
          className="object-cover transition-transform duration-1000 ease-out group-hover:scale-105 opacity-90"
          sizes="(max-width: 1024px) 100vw, 66vw"
          style={imgStyle}
        />
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-footer-bg/85 via-footer-bg/35 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-tr from-footer-bg/55 via-transparent to-transparent pointer-events-none sm:hidden lg:block" />

      <div className="relative h-full flex flex-col justify-end p-6 sm:p-8 lg:p-12 lg:w-3/4 xl:w-2/3">
        <div className="mb-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white text-xs font-semibold w-fit shadow-sm">
          <TrendingUp className="w-3.5 h-3.5" />
          {mt('common.featuredCollection')}
        </div>

        <div className="space-y-4">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-black text-white leading-[1.1] tracking-tight drop-shadow-lg">
            {title}
          </h1>

          {subtitle && (
            <p className="text-white/80 text-sm sm:text-base lg:text-lg leading-relaxed line-clamp-2 drop-shadow-sm font-medium max-w-xl">
              {subtitle}
            </p>
          )}

          {buttonText && buttonLink && (
            <div className="pt-2">
              <Link
                href={buttonLink}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-gray-900 font-bold text-sm sm:text-base rounded-full shadow-lg hover:bg-gray-100 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
              >
                {buttonText}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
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
  const t = useTranslations();
  const allCards = [...side_cards, ...bottom_cards];

  return (
    <section className="pt-[72px] lg:py-10">
      <div className="max-w-[1600px] mx-auto px-4 lg:px-6">
        {/* ── MOBILE ── */}
        <div className="lg:hidden space-y-6">
          <MainHeroPanel
            title={main_title}
            subtitle={main_subtitle}
            buttonText={main_button_text}
            buttonLink={main_button_link}
            image={main_image}
          />

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {allCards.map((card) => (
              <PromoCard key={card.id} card={card} variant="side" />
            ))}
          </div>
        </div>

        {/* ── DESKTOP ── */}
        <div className="hidden lg:grid grid-cols-12 gap-6">
          <div className="col-span-8">
            <MainHeroPanel
              title={main_title}
              subtitle={main_subtitle}
              buttonText={main_button_text}
              buttonLink={main_button_link}
              image={main_image}
            />
          </div>

          <div className="col-span-4 grid grid-cols-2 gap-4">
            {side_cards.slice(0, 4).map((card) => (
              <PromoCard key={card.id} card={card} variant="side" />
            ))}
          </div>

          <div className="col-span-12 grid grid-cols-4 gap-6">
            {bottom_cards.slice(0, 4).map((card) => (
              <PromoCard key={card.id} card={card} variant="bottom" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroGrid;
