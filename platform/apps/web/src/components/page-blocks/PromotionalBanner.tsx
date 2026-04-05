// src/components/blog/PromotionalBanner.tsx

import React from "react";
import Link from "next/link";
import { getStrapiMediaUrl } from "../../lib/strapi";

/**
 * PromotionalBanner
 *
 * Reusable marketing banner component rendered inside blog or landing layouts.
 * Content and background media are provided dynamically via Strapi CMS.
 * The component resolves Strapi media URLs safely at runtime and renders
 * a glassmorphic promotional card over a background image.
 */

interface MediaObject {
  url: string;
}

interface PromotionalBannerProps {
  title: string;
  subtitle: string;
  button_text?: string;
  button_link?: string;
  background_image?: MediaObject[];
}

/**
 * Resolves a Strapi media object into a fully qualified URL.
 * Handles undefined media arrays and invalid entries safely.
 */
const resolveStrapiMedia = (
  mediaObject: MediaObject[] | undefined
): string | null => {
  const image = mediaObject?.[0];
  if (!image?.url) return null;
  return getStrapiMediaUrl(image.url) || null;
};

const PromotionalBanner: React.FC<PromotionalBannerProps> = (props) => {
  const { title, subtitle, button_text, button_link, background_image } = props;

  const backgroundImageUrl = resolveStrapiMedia(background_image);

  // If no background image is available, the banner should not render.
  if (!backgroundImageUrl) return null;

  return (
    <section className="relative mt-8 overflow-hidden py-20 text-white">
      {/* Background image layer */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-fixed opacity-90"
        style={{ backgroundImage: `url(${backgroundImageUrl})` }}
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
            bg-white/35 dark:bg-gray-900/35
            border-white/30 dark:border-white/10"
            style={{
              backdropFilter: "blur(30px) saturate(160%)",
              WebkitBackdropFilter: "blur(30px) saturate(160%)",
              boxShadow: "0 12px 50px rgba(0,0,0,0.28)",
            }}
          >
            <h2 className="animate-fade-in mb-4 text-3xl font-extrabold text-gray-900 dark:text-white opacity-0 md:text-5xl">
              {title}
            </h2>

            <p className="animate-fade-in animation-delay-100 mb-8 text-lg text-gray-700 dark:text-gray-200 opacity-0 md:text-xl">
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
