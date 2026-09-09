"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
const ArrowRight = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z" /></svg>);
const Sparkles = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M239,114.77l-47.51-16L175.46,51.27a16,16,0,0,0-30.2,0l-16,47.46-47.51,16a16,16,0,0,0,0,30.34l47.51,16,16,47.46a16,16,0,0,0,30.2,0l16-47.46,47.51-16A16,16,0,0,0,239,114.77ZM160.36,134a8,8,0,0,0-4.94,4.94l-11.35,33.68-15.09-44.75a8,8,0,0,0-4.94-4.94L79.29,107.8l44.75-15.09a8,8,0,0,0,4.94-4.94l11.35-33.68,15.09,44.75a8,8,0,0,0,4.94,4.94l44.75,15.09Z" /></svg>);
const TrendingUp = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M232,56V112a8,8,0,0,1-16,0V75.31L139.31,152a8,8,0,0,1-11.32,0L96,120,29.66,186.34a8,8,0,0,1-11.32-11.32l72-72a8,8,0,0,1,11.32,0L133.66,135,204.69,64H168a8,8,0,0,1,0-16h56A8,8,0,0,1,232,56Z" /></svg>);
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
  const media = extractMedia(card.image);
  const { src, setRef, imgStyle } = useProgressiveImage(media as StrapiMedia | null, {
    priority: false,
    rootMargin: "200px",
    maxQuality: 'medium',
  });
  const alt = media?.alternativeText || card.title || "Image";

  // نسبت ابعاد داینامیک بر اساس جایگاه کارت
  const aspect = variant === "side" ? "aspect-[4/3] sm:aspect-square lg:aspect-[4/3]" : "aspect-[4/3] md:aspect-[16/9] lg:aspect-[4/3]";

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
      className="group flex flex-col h-full rounded-2xl bg-white dark:bg-neutral-900 border border-gray-100 dark:border-neutral-800 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden"
    >
      {/* بخش بالایی: تصویر */}
      <div ref={itemRef} className={`relative overflow-hidden bg-gray-50 dark:bg-neutral-800 w-full ${aspect}`}>
        {isVisible && (
          <Image
            src={src}
            alt={alt}
            fill
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            sizes="(max-width: 1024px) 50vw, 25vw"
            fetchPriority="low"
            style={imgStyle}
          />
        )}
        {card.tag && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 dark:bg-black/60 backdrop-blur-md text-gray-800 dark:text-gray-100 text-[10px] sm:text-xs font-semibold shadow-sm border border-black/5 dark:border-white/10 z-10">
            <Sparkles className="w-3 h-3 text-amber-500" />
            {card.tag}
          </div>
        )}
      </div>

      {/* بخش پایینی: محتوا (روی پس‌زمینه ثابت و تمیز) */}
      <div className="flex flex-col flex-grow p-4 sm:p-5">
        <h3 className="text-gray-900 dark:text-white font-bold text-sm sm:text-base leading-snug line-clamp-2">
          {card.title}
        </h3>
        {card.subtitle && (
          <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm line-clamp-1 mt-1.5 font-medium">
            {card.subtitle}
          </p>
        )}
        <div className="mt-auto pt-4 flex items-center gap-1.5 text-blue-600 dark:text-blue-400 text-xs sm:text-sm font-semibold">
          Explore
          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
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

      {/* گرادیانت‌های تقویت‌شده برای خوانایی بهتر متن */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-transparent pointer-events-none sm:hidden lg:block" />

      <div className="relative h-full flex flex-col justify-end p-6 sm:p-8 lg:p-12 lg:w-3/4 xl:w-2/3">
        <div className="mb-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white text-xs font-semibold w-fit shadow-sm">
          <TrendingUp className="w-3.5 h-3.5" />
          Featured Collection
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