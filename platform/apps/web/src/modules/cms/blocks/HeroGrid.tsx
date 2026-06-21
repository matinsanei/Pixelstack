"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Sparkles, TrendingUp } from "lucide-react";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";

// =============================================================================
// TYPES (UNCHANGED)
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
// PROMO CARD (ENTERPRISE REFACTORED — Shopify Hydrogen + shadcn/ui inspired)
// =============================================================================

const PromoCard: React.FC<{
  card: PromoCardData;
  variant?: "side" | "bottom";
}> = React.memo(({ card, variant = "bottom" }) => {
  const media = extractMedia(card.image);
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media as StrapiMedia | null, {
    priority: false,
    rootMargin: "200px",
    maxQuality: 'medium',
  });
  const alt = media?.alternativeText || card.title || "Image";
  const aspect = variant === "side" ? "aspect-square" : "aspect-[4/3]";

  const [isVisible, setIsVisible] = React.useState(false);
  const itemRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = itemRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px', threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Link
      href={card.link || "#"}
      className={`group relative overflow-hidden rounded-2xl bg-gray-100 dark:bg-neutral-900 ring-1 ring-gray-200 dark:ring-neutral-800 shadow-sm hover:shadow-lg transition-all duration-300 ${aspect}`}
    >
      <div ref={itemRef} className="absolute inset-0">
        {isVisible && (
          <Image
            src={src}
            alt={alt}
            fill
            className={`object-cover`}
            sizes="(max-width: 1024px) 50vw, 25vw"
            fetchPriority="low"
            style={imgStyle}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
      </div>
      <div className="relative h-full flex flex-col justify-between p-4 sm:p-5">
        {card.tag && (
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-white text-xs font-medium w-fit">
            <Sparkles className="w-3 h-3" />
            {card.tag}
          </div>
        )}
        <div className="space-y-1.5 mt-auto">
          <h3 className="text-white font-semibold text-sm sm:text-base leading-snug line-clamp-2 drop-shadow-md">{card.title}</h3>
          {card.subtitle && <p className="text-white/80 text-xs sm:text-sm line-clamp-1 drop-shadow-sm">{card.subtitle}</p>}
          <div className="flex items-center gap-1 text-white/90 text-xs font-medium pt-1">
            Explore
            <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
          </div>
        </div>
      </div>
    </Link>
  );
});

PromoCard.displayName = 'PromoCard';

// =============================================================================
// MAIN HERO PANEL (ENTERPRISE REFACTORED)
// =============================================================================

const MainHeroPanel: React.FC<{
  title: string;
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  image?: MediaObject[] | MediaObject | null;
}> = React.memo(({ title, subtitle, buttonText, buttonLink, image }) => {
  const media = extractMedia(image);
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media as StrapiMedia | null, { priority: true, maxQuality: 'medium' });
  const alt = media?.alternativeText || title;

  return (
    <div className="group relative overflow-hidden rounded-3xl aspect-[4/5] sm:aspect-[4/3] lg:aspect-[3/2] xl:aspect-[16/9] bg-gray-100 dark:bg-neutral-900 ring-1 ring-gray-200 dark:ring-neutral-800 shadow-md hover:shadow-xl transition-all duration-500">
      <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0">
        <Image
          src={src}
          alt={alt}
          fill
          priority
          fetchPriority="high"
          className={`object-cover`}
          sizes="(max-width: 1024px) 100vw, 66vw"
          style={imgStyle}
        />
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

      <div className="relative h-full flex flex-col justify-between p-6 sm:p-8 lg:p-10">
        {/* Featured badge */}
        <div
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full
                      bg-white/15 backdrop-blur-sm border border-white/20
                      text-white text-xs font-medium w-fit"
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Featured Collection
        </div>

        {/* Text + CTA */}
        <div className="space-y-4 max-w-xl">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-extrabold text-white leading-tight tracking-tight drop-shadow-lg">
            {title}
          </h1>

          {subtitle && (
            <p className="text-white/85 text-base sm:text-lg lg:text-xl leading-relaxed line-clamp-3 drop-shadow-sm">
              {subtitle}
            </p>
          )}

          {buttonText && buttonLink && (
            <Link
              href={buttonLink}
              className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3
                         bg-white text-gray-900 font-semibold text-sm sm:text-base
                         rounded-full shadow-md hover:bg-gray-100 hover:shadow-lg
                         transition-all duration-200"
            >
              {buttonText}
              <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
});

MainHeroPanel.displayName = 'MainHeroPanel';

// =============================================================================
// HERO GRID (GRID STRUCTURE UNCHANGED — ONLY UI REFINEMENT)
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
    <section className="pt-[72px] lg:py-10">
      <div className="max-w-[1600px] mx-auto px-4 lg:px-6">
        {/* ── MOBILE ── */}
        <div className="lg:hidden space-y-4">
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
          {/* Main hero — spans 8 cols */}
          <div className="col-span-8">
            <MainHeroPanel
              title={main_title}
              subtitle={main_subtitle}
              buttonText={main_button_text}
              buttonLink={main_button_link}
              image={main_image}
            />
          </div>

          {/* Side cards — 4 cols, 2×2 grid */}
          <div className="col-span-4 grid grid-cols-2 gap-4">
            {side_cards.slice(0, 4).map((card) => (
              <PromoCard key={card.id} card={card} variant="side" />
            ))}
          </div>

          {/* Bottom cards — 12 cols, 4‑column grid */}
          <div className="col-span-12 grid grid-cols-4 gap-4">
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