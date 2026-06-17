"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { walkQualityLadder, LADDER_IN_VIEW, getQualityUrl } from "@/lib/progressive-image";
import type { StrapiMedia } from "@/lib/progressive-image";

/**
 * PromotionalBanner
 *
 * Reusable marketing banner component rendered inside blog or landing layouts.
 * Content and background media are provided dynamically via Strapi CMS.
 * 
 * 📌 Note: Image URLs are now fully resolved by the backend.
 * No client-side Strapi URL helper is needed.
 */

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

    // Show thumbnail immediately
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
    <section ref={sectionRef} className="relative mt-8 overflow-hidden py-20 text-white">
      <div
        className={`absolute inset-0 bg-cover bg-center bg-fixed opacity-90 transition-all duration-700 ${isHighQuality ? 'blur-0' : 'blur-sm'}`}
        style={{ backgroundImage: bgSrc ? `url(${bgSrc})` : undefined }}
        aria-hidden="true"
      />

      {/* Dark overlay for contrast */}
      <div className="absolute inset-0 bg-black/40 dark:bg-black/60" aria-hidden="true" />

      <div className="relative z-10 flex items-center justify-center lg:items-end lg:justify-end">
        <div className="relative mx-4 w-full max-w-2xl text-center md:mx-auto lg:text-left 
                        lg:mr-12 lg:mb-12 lg:w-[32rem]">

          {/* Content container */}
          <div
            className="relative z-10 rounded-3xl border px-6 py-10 shadow-2xl md:px-12 md:py-14
            bg-white/35 dark:bg-white/10
            border-white/30 dark:border-white/10"
            style={{
              backdropFilter: "blur(30px) saturate(160%)",
              WebkitBackdropFilter: "blur(30px) saturate(160%)",
              boxShadow: "0 12px 50px rgba(0,0,0,0.28)",
            }}
          >
            <h2 className="animate-fade-in mb-4 text-3xl font-extrabold text-gray-100 dark:text-white opacity-0 md:text-5xl">
              {title}
            </h2>

            <p className="animate-fade-in animation-delay-100 mb-8 text-lg text-gray-200 dark:text-gray-200 opacity-0 md:text-xl">
              {subtitle}
            </p>

            {button_text && button_link && (
              <Link href={button_link}>
                <button
                  className="
                    animate-fade-in animation-delay-200 
                    rounded-xl px-8 py-3 text-lg font-bold shadow-lg 
                    transition-all duration-200 hover:scale-105 active:scale-95
                    bg-black/40 text-white dark:bg-white/25 dark:text-white
                    hover:bg-black/50 dark:hover:bg-white/30
                  "
                >
                  {button_text}
                </button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default React.memo(PromotionalBanner);