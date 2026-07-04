"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { walkQualityLadder, LADDER_IN_VIEW, getQualityUrl } from "@/lib/progressive-image";
import type { StrapiMedia } from "@/lib/progressive-image";

interface MediaObject extends StrapiMedia {}

interface PromotionalBannerProps {
  title: string;
  subtitle: string;
  button_text?: string;
  button_link?: string;
  background_image?: MediaObject[];
}

const PromotionalBanner: React.FC<PromotionalBannerProps> = (props) => {
  const { title, subtitle, button_text, button_link, background_image } = props;
  const media = background_image?.[0];

  const [bgSrc, setBgSrc] = useState<string | null>(null);
  const [isHighQuality, setIsHighQuality] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!media || started.current) return;

    const thumbUrl = getQualityUrl(media, 'thumbnail');
    setBgSrc(thumbUrl);

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || started.current) return;
        started.current = true;
        observer.disconnect();

        walkQualityLadder(media, LADDER_IN_VIEW, (url, quality) => {
          setBgSrc(url);
          if (quality === 'large' || quality === 'original') setIsHighQuality(true);
        });
      },
      { rootMargin: '300px' }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [media]);

  if (!media) return null;

  return (
    <section
      ref={sectionRef}
      className="relative m-4 overflow-hidden rounded-2xl sm:rounded-3xl"
    >
      {/* Background image with progressive quality */}
      <div
        className={`absolute inset-0 bg-cover bg-center transition-all duration-1000 ${isHighQuality ? 'scale-100 blur-0' : 'scale-105 blur-sm'}`}
        style={{ backgroundImage: bgSrc ? `url(${bgSrc})` : undefined }}
        aria-hidden="true"
      />

      {/* Multi-layer overlay: gradient + subtle noise for depth */}
      <div className="absolute inset-0 bg-gradient-to-l from-black/70 via-black/40 to-black/20 dark:from-black/80 dark:via-black/50 dark:to-black/30" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/10" aria-hidden="true" />

      {/* Content */}
      <div className="relative z-10 flex items-center justify-center px-5 py-14 sm:px-8 sm:py-18 md:px-12 md:py-22 lg:justify-end lg:px-0">
        <div className="w-full max-w-lg lg:mr-8 xl:mr-16 2xl:mr-24">
          <div className="cms-card-glass px-6 py-8 sm:px-10 sm:py-10 md:px-14 md:py-12">
            <h2 className="font-heading text-2xl font-extrabold leading-tight text-white sm:text-3xl md:text-4xl lg:text-[2.75rem]">
              {title}
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base md:mt-4 md:text-lg">
              {subtitle}
            </p>

            {button_text && button_link && (
              <Link href={button_link}>
                <button
                  className="
                    mt-6 inline-flex items-center gap-2
                    rounded-full px-7 py-2.5 sm:px-8 sm:py-3
                    bg-white text-sm font-bold text-gray-900
                    shadow-lg shadow-black/20
                    transition-all duration-300
                    hover:bg-primary-50 hover:shadow-xl hover:shadow-primary/20 hover:scale-[1.03]
                    active:scale-[0.98]
                    sm:text-base
                    md:mt-8
                  "
                >
                  {button_text}
                  <svg className="h-4 w-4 rtl:rotate-180" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                  </svg>
                </button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PromotionalBanner;
