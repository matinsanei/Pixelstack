"use client";

import React, { FC, useEffect, useState } from "react";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { useInView } from "react-intersection-observer";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";
import { EmbroideryHoopIcon } from "@/shared/ui/EmbroideryIcons";

const ProgressiveImage: FC<{
  media?: { url: string; formats?: StrapiMedia["formats"] };
  alt: string;
  className?: string;
  priority?: boolean;
  activate?: boolean;
  sizes?: string;
}> = ({ media, alt, className, priority = false, activate = false, sizes = "(max-width: 1024px) 100vw, 50vw" }) => {
  const strapiMedia: StrapiMedia | null = media?.url
    ? (media as StrapiMedia)
    : null;

  const { src, setRef, imgStyle, forceUpgrade } = useProgressiveImage(strapiMedia, {
    priority,
    rootMargin: "300px",
  });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (activate) forceUpgrade();
  }, [activate, forceUpgrade]);

  if (!activate) return null;

  const showImage = Boolean(media?.url && src && !src.includes('/error.svg') && !imgFailed);

  return (
    <div ref={setRef as React.RefCallback<HTMLDivElement>} className={`relative w-full h-full flex items-center justify-center ${className ?? ''}`}>
      {showImage ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          quality={75}
          loading={priority ? undefined : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "low"}
          className="object-cover"
          style={imgStyle}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <EmbroideryHoopIcon size={24} className="text-[var(--text-muted)]/45" />
      )}
    </div>
  );
};

// ================================
// Types
// ================================

type FeatureItemType = {
  id: number;
  title: string;
  description: string;
  icon?: {
    url: string;
    formats?: any;
  };
};

interface ImageFeaturesProps {
  main_image?: {
    url: string;
    formats?: any;
  };
  items?: FeatureItemType[];
}

// ================================
// Enterprise Feature Item
// ================================

const FeatureItem: FC<{
  item: FeatureItemType;
  index: number;
  inView: boolean;
}> = ({ item, index, inView }) => {
  return (
    <div
      className={`group relative flex items-start gap-4 sm:gap-5 p-4 sm:p-5 rounded-2xl
        transition-all duration-500
        hover:bg-gray-50 dark:hover:bg-white/[0.04]
        ${inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}
      `}
      style={{
        transitionDelay: inView ? `${index * 100 + 150}ms` : "0ms",
      }}
    >
      {/* Icon container */}
      <div
        className="flex-shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-xl
        bg-zinc-50 dark:bg-white/10
        border border-zinc-100 dark:border-white/15
        flex items-center justify-center
        group-hover:border-zinc-300 dark:group-hover:border-zinc-500/40
        transition-colors duration-300"
      >
        {item.icon ? (
          <ProgressiveImage
            media={item.icon}
            alt={item.title}
            className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
            activate={inView}
          />
        ) : (
          <div className="w-6 h-6 sm:w-7 sm:h-7 rounded bg-zinc-200 dark:bg-white/20" />
        )}
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0 pt-0.5">
        <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white leading-snug">
          {item.title}
        </h3>
        <p className="mt-1 text-sm sm:text-base text-gray-500 dark:text-neutral-400 leading-relaxed max-w-md">
          {item.description}
        </p>
      </div>
    </div>
  );
};

// ================================
// Main Section
// ================================

const ImageFeaturesSection: FC<ImageFeaturesProps> = ({ main_image, items }) => {
  const t = useTranslations();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';
  const { ref: sectionRef, inView } = useInView({
    triggerOnce: true,
    threshold: 0.1,
    rootMargin: "0px 0px -40px 0px",
  });

  if (!main_image && (!items || items.length === 0)) return null;

  return (
    <section dir={rtl ? "rtl" : "ltr"} className="w-full py-4 sm:py-6 lg:py-8 px-4 sm:px-6 lg:px-8 overflow-hidden">
      <div className="max-w-[1400px] mx-auto">
        {/* Outer container with subtle elevation */}
        <div
          ref={sectionRef}
          className={`
            relative rounded-3xl
            bg-white dark:bg-neutral-950
            ring-1 ring-gray-200 dark:ring-neutral-800
            shadow-sm
            transition-all duration-1000 ease-out
            ${inView ? "opacity-100" : "opacity-0"}
          `}
        >
          {/* Subtle dot-grid background (Linear/Vercel style) */}
          <div
            className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none opacity-[0.03] dark:opacity-[0.06]"
            aria-hidden="true"
          >
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
                backgroundSize: "24px 24px",
              }}
            />
          </div>

          {/* Inner content */}
          <div className="relative z-10 flex flex-col lg:flex-row items-stretch gap-0">
            {/* ── LEFT: Image panel ── */}
            {main_image && (
              <div className="flex-shrink-0 lg:w-1/2 p-6 sm:p-8 lg:p-10 flex items-center justify-center">
                <div
                  className="relative w-full max-w-[520px] aspect-[4/3] lg:aspect-[1/1]
                  rounded-2xl overflow-hidden
                  ring-1 ring-gray-200 dark:ring-neutral-800
                  shadow-lg dark:shadow-none
                  bg-gray-50 dark:bg-neutral-900"
                >
                  <ProgressiveImage
                    media={main_image}
                    alt={t('common.platformScreenshot')}
                    className="w-full h-full object-cover"
                    activate={inView}
                  />

                  {/* Subtle inner glow */}
                  <div
                    className="absolute inset-0 rounded-2xl ring-2 ring-transparent
                    transition-all duration-500 pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            )}

            {/* ── RIGHT: Feature items ── */}
            {items && items.length > 0 && (
              <div
                className={`flex flex-col justify-center p-6 sm:p-8 lg:p-10
                ${main_image ? "lg:w-1/2 lg:border-s border-gray-100 dark:border-neutral-800" : "w-full"}
                ${!main_image ? "lg:grid lg:grid-cols-2 lg:gap-2" : ""}`}
              >
                {/* Section label */}
                <div className="mb-6 sm:mb-8">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full
                    bg-zinc-50 dark:bg-white/10
                    border border-zinc-100 dark:border-white/15
                    text-zinc-900 dark:text-white
                    text-xs sm:text-sm font-medium"
                  >
                    {t('common.capabilities')}
                  </span>
                </div>

                {/* Feature list */}
                <div className={`space-y-1 sm:space-y-2 ${!main_image ? "lg:col-span-2" : ""}`}>
                  {items.map((item, index) => (
                    <FeatureItem
                      key={item.id}
                      item={item}
                      index={index}
                      inView={inView}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ImageFeaturesSection;