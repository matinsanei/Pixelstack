"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, Variants } from 'framer-motion';
import { ArrowRight, ExternalLink, Tag } from 'lucide-react';
// 👇 1. وارد کردن تابع قدرتمند گلوبال
import { getStrapiMediaUrl } from '../../lib/strapi';

// --- Types ---
interface MediaObject {
  id?: number;
  url: string;
  alternativeText?: string | null;
  formats?: {
    thumbnail?: { url: string };
  };
}

interface PromoCardData {
  id: string | number;
  title: string;
  subtitle?: string;
  link?: string;
  tag?: string;
  // 👇 پشتیبانی از هر دو حالت (آبجکت تکی یا آرایه) برای سازگاری کامل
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

// --- Animation variants ---
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.3, staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
};

// --- Helper Local (استخراج آبجکت مدیا) ---
const extractMedia = (mediaInput?: MediaObject[] | MediaObject | null): MediaObject | null => {
  if (!mediaInput) return null;
  if (Array.isArray(mediaInput)) return mediaInput[0] || null;
  return mediaInput as MediaObject;
};

// --- PromoCard Component ---
const PromoCard: React.FC<{ 
  card: PromoCardData; 
  size?: 'small' | 'medium';
  priority?: boolean;
}> = ({ card, size = 'medium', priority = false }) => {
  
  // 1. استخراج آبجکت مدیا
  const mediaObj = extractMedia(card.image);
  
  // 2. ساخت آدرس نهایی با Helper گلوبال
  // اگر عکس نبود، از فال‌بک استفاده کن
  const rawUrl = mediaObj?.url;
  const imageUrl = rawUrl ? getStrapiMediaUrl(rawUrl) : '/fallback.jpg';

  const altText = mediaObj?.alternativeText || card.title || 'تصویر';

  return (
    <motion.div
      variants={itemVariants}
      className={`
        group relative overflow-hidden bg-white dark:bg-gray-900
        ${size === 'small' ? 'rounded-lg' : 'rounded-xl'}
        ${size === 'medium' ? 'aspect-[4/3]' : ''}
        hover:shadow-lg transition-all duration-300 ease-out
        border border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700
      `}
    >
      {/* Image */}
      <div className="absolute inset-0">
        <Image 
          src={imageUrl} 
          alt={altText} 
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-102" 
          sizes={size === 'small' ? '(max-width: 640px) 50vw, 25vw' : '(max-width: 768px) 50vw, 33vw'}
          priority={priority}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      </div>

      {/* Content */}
      <div className="relative h-full flex flex-col justify-end p-3 sm:p-4">
        {card.tag && (
          <div className="inline-flex items-center gap-1 text-xs font-medium text-white/90 mb-2 w-fit">
            <Tag className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{card.tag}</span>
          </div>
        )}
        
        <h3 className={`
          text-white font-semibold leading-tight mb-1 line-clamp-2
          ${size === 'small' ? 'text-sm' : 'text-sm sm:text-base'}
        `}>
          {card.title}
        </h3>
        
        {card.subtitle && (
          <p className="text-white/80 text-xs line-clamp-2 mb-2">
            {card.subtitle}
          </p>
        )}

        {card.link && (
          <Link 
            href={card.link} 
            className="absolute inset-0 z-10"
            aria-label={`برو به ${card.title}`}
          />
        )}

        <ExternalLink className="absolute top-2 right-2 sm:top-3 sm:right-3 w-4 h-4 text-white/50 group-hover:text-white/80 transition-colors flex-shrink-0" />
      </div>

      {/* Hover effect */}
      <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
    </motion.div>
  );
};

// --- Main Hero Panel ---
const MainHeroPanel: React.FC<{
  title: string;
  subtitle?: string;
  buttonText?: string;
  buttonLink?: string;
  image?: MediaObject[] | MediaObject | null;
}> = ({ title, subtitle, buttonText, buttonLink, image }) => {
  
  // استخراج عکس اصلی با همون لاجیک
  const mediaObj = extractMedia(image);
  const rawUrl = mediaObj?.url;
  const imageUrl = rawUrl ? getStrapiMediaUrl(rawUrl) : '/fallback.jpg';
  const altText = mediaObj?.alternativeText || title || 'تصویر اصلی';

  return (
    <motion.div 
      variants={itemVariants}
      className="
        relative overflow-hidden bg-gray-900 dark:bg-black
        rounded-xl lg:rounded-2xl aspect-[4/3] sm:aspect-[3/2] lg:aspect-[5/3]
        shadow-lg hover:shadow-xl transition-all duration-300
        border border-transparent dark:border-gray-800
      "
    >
      {/* Background Image */}
      <div className="absolute inset-0">
        <Image
          src={imageUrl}
          alt={altText}
          fill
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 66vw"
          priority
        />
        <div className="absolute inset-0 bg-black/30" />
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

      {/* Content */}
      <div className="relative h-full flex flex-col justify-end p-4 sm:p-6 lg:p-8 text-white">
        <div className="space-y-2 sm:space-y-3 lg:space-y-4 max-w-2xl">
          <h1 className="text-xl sm:text-2xl lg:text-3xl xl:text-4xl font-bold leading-tight">
            {title}
          </h1>
          
          {subtitle && (
            <p className="text-white/90 text-sm sm:text-base lg:text-lg leading-relaxed line-clamp-3">
              {subtitle}
            </p>
          )}

          {buttonText && buttonLink && (
            <div className="pt-2">
              <Link href={buttonLink}>
                <motion.button 
                  className="
                    inline-flex items-center gap-2 z-20 relative
                    bg-white dark:bg-gray-100 text-gray-900 dark:text-black font-medium 
                    px-4 sm:px-6 py-2 sm:py-3 rounded-lg
                    hover:bg-gray-100 dark:hover:bg-white 
                    transition-all duration-200
                    text-sm sm:text-base
                    group
                  "
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {buttonText}
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </motion.button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};

// --- HeroGrid Component ---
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
    <section className="py-6 sm:py-6 lg:py-12 bg-white dark:bg-gray-950" role="region" aria-label="پنل قهرمان">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div 
          className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 lg:gap-6"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
        >
          {/* Main Hero */}
          <div className="lg:col-span-8">
            <MainHeroPanel
              title={main_title}
              subtitle={main_subtitle}
              buttonText={main_button_text}
              buttonLink={main_button_link}
              image={main_image}
            />
          </div>
          
          {/* Side Cards */}
          <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 lg:grid-rows-2 gap-3 sm:gap-4 lg:gap-6">
            {allCards.slice(0, 2).map((card) => (
              <PromoCard 
                key={card.id} 
                card={card}
                size="small"
              />
            ))}
          </div>
          
          {/* Bottom Cards */}
          {allCards.length > 2 && (
            <div className="lg:col-span-12 grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
              {allCards.slice(2).map((card) => (
                <PromoCard 
                  key={card.id} 
                  card={card}
                  size="medium"
                />
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}

export default HeroGrid;