"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Sparkles, TrendingUp } from 'lucide-react';
import { getStrapiMediaUrl } from '../../lib/strapi';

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
const extractMedia = (mediaInput?: MediaObject[] | MediaObject | null): MediaObject | null => {
  if (!mediaInput) return null;
  if (Array.isArray(mediaInput)) return mediaInput[0] || null;
  return mediaInput as MediaObject;
};

// =============================================================================
// PROMO CARD - Mobile Optimized
// =============================================================================
const PromoCard: React.FC<{ 
  card: PromoCardData; 
  variant?: 'side' | 'bottom';
  priority?: boolean;
}> = ({ card, variant = 'bottom', priority = false }) => {
  
  const mediaObj = extractMedia(card.image);
  const imageUrl = mediaObj?.url ? getStrapiMediaUrl(mediaObj.url) : '/fallback.jpg';
  const altText = mediaObj?.alternativeText || card.title || 'Image';

  return (
    <Link 
      href={card.link || '#'}
      className={`
        group relative overflow-hidden rounded-xl
        ${variant === 'side' ? 'aspect-square' : 'aspect-[4/3]'}
        hover:shadow-2xl transition-all duration-300
        transform hover:-translate-y-1
      `}
    >
      {/* Image with Overlay */}
      <div className="absolute inset-0">
        <Image 
          src={imageUrl} 
          alt={altText} 
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-110" 
          sizes={variant === 'side' ? '(max-width: 768px) 50vw, 25vw' : '(max-width: 768px) 100vw, 33vw'}
          priority={priority}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      </div>

      {/* Content */}
      <div className="relative h-full flex flex-col justify-between p-3 sm:p-4">
        {/* Top: Tag */}
        {card.tag && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-medium w-fit">
            <Sparkles className="w-3 h-3" />
            <span>{card.tag}</span>
          </div>
        )}
        
        {/* Bottom: Title & CTA */}
        <div className="space-y-2">
          <h3 className="text-white font-bold text-sm sm:text-base leading-tight line-clamp-2">
            {card.title}
          </h3>
          
          {card.subtitle && (
            <p className="text-white/90 text-xs sm:text-sm line-clamp-1">
              {card.subtitle}
            </p>
          )}

          <div className="flex items-center gap-1.5 text-white text-xs font-semibold">
            <span>Explore</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
          </div>
        </div>
      </div>

      {/* Shine Effect on Hover */}
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
      </div>
    </Link>
  );
};

// =============================================================================
// MAIN HERO - Mobile First Design
// =============================================================================
const MainHeroPanel: React.FC<{
  title: string;
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  image?: MediaObject[] | MediaObject | null;
}> = ({ title, subtitle, buttonText, buttonLink, image }) => {
  
  const mediaObj = extractMedia(image);
  const imageUrl = mediaObj?.url ? getStrapiMediaUrl(mediaObj.url) : '/fallback.jpg';
  const altText = mediaObj?.alternativeText || title || 'Hero Image';

  return (
    <div 
      className="
        relative overflow-hidden rounded-2xl
        aspect-[3/4] sm:aspect-[4/3] lg:aspect-[16/9]
        shadow-xl hover:shadow-2xl transition-all duration-500
        group
      "
    >
      {/* Background Image */}
      <div className="absolute inset-0">
        <Image
          src={imageUrl}
          alt={altText}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, 66vw"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      </div>

      {/* Content */}
      <div className="relative h-full flex flex-col justify-between p-4 sm:p-6 lg:p-8">
        {/* Top: Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white text-xs sm:text-sm font-medium w-fit">
          <TrendingUp className="w-4 h-4" />
          <span>Featured Collection</span>
        </div>

        {/* Bottom: Title & CTA */}
        <div className="space-y-3 sm:space-y-4 max-w-xl">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl xl:text-5xl font-black text-white leading-tight">
            {title}
          </h1>
          
          {subtitle && (
            <p className="text-white/90 text-sm sm:text-base lg:text-lg leading-relaxed line-clamp-2 sm:line-clamp-3">
              {subtitle}
            </p>
          )}

          {buttonText && buttonLink && (
            <div className="pt-1">
              <Link href={buttonLink}>
                <button 
                  className="
                    inline-flex items-center gap-2
                    bg-white text-gray-900 font-bold
                    px-5 sm:px-7 py-2.5 sm:py-3 rounded-full
                    hover:bg-gray-100 hover:scale-105
                    active:scale-95
                    transition-all duration-200
                    text-sm sm:text-base
                    shadow-lg hover:shadow-xl
                    group/btn
                  "
                >
                  {buttonText}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-1" />
                </button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Decorative Elements */}
      <div className="absolute top-4 right-4 w-20 h-20 bg-white/5 rounded-full blur-2xl" />
      <div className="absolute bottom-20 left-4 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl" />
    </div>
  );
};

// =============================================================================
// HERO GRID - Mobile Optimized Layout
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
  const allCards = [...(side_cards || []), ...(bottom_cards || [])];

  return (
    <section className="pt-[72px] md:pt-4 sm:py-6 lg:py-8 bg-gradient-to-b from-gray-50 to-white dark:from-gray-950 dark:to-gray-900">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
        {/* Mobile: Stack Layout */}
        <div className="lg:hidden space-y-3">
          {/* Main Hero */}
          <MainHeroPanel
            title={main_title}
            subtitle={main_subtitle}
            buttonText={main_button_text}
            buttonLink={main_button_link}
            image={main_image}
          />
          
          {/* Cards Grid - 2 columns on mobile */}
          {allCards.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {allCards.map((card) => (
                <PromoCard 
                  key={card.id} 
                  card={card}
                  variant="side"
                />
              ))}
            </div>
          )}
        </div>

        {/* Desktop: Advanced Grid Layout */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-4 xl:gap-6">
          {/* Main Hero - Takes 8 columns */}
          <div className="lg:col-span-8">
            <MainHeroPanel
              title={main_title}
              subtitle={main_subtitle}
              buttonText={main_button_text}
              buttonLink={main_button_link}
              image={main_image}
            />
          </div>
          
          {/* Side Cards - 4 columns, stacked */}
          <div className="lg:col-span-4 space-y-4 xl:space-y-6">
            {allCards.slice(0, 2).map((card) => (
              <PromoCard 
                key={card.id} 
                card={card}
                variant="side"
              />
            ))}
          </div>
          
          {/* Bottom Cards - Full width */}
          {allCards.length > 2 && (
            <div className="lg:col-span-12 grid grid-cols-4 gap-4 xl:gap-6">
              {allCards.slice(2).map((card) => (
                <PromoCard 
                  key={card.id} 
                  card={card}
                  variant="bottom"
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default HeroGrid;