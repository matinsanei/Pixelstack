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
    <section className="relative mt-8 overflow-hidden bg-gray-800 py-20 text-white">
      {/* Background image layer */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-fixed opacity-80"
        style={{ backgroundImage: `url(${backgroundImageUrl})` }}
        aria-hidden="true"
      />

      {/* Dark overlay for contrast */}
      <div className="absolute inset-0 bg-black/50" aria-hidden="true" />

      <div className="relative z-10 flex items-center justify-center">
        <div className="relative mx-4 w-full max-w-2xl text-center md:mx-auto">
          {/* Glass gradient backdrop */}
          <div
            className="absolute inset-0 rounded-3xl"
            style={{
              background:
                "linear-gradient(135deg, #ffe5ec 0%, #e0c3fc 40%, #f9f6e7 70%, #c1c8e4 100%)",
              opacity: 0.85,
              zIndex: 0,
            }}
            aria-hidden="true"
          />

          {/* Content container */}
          <div
            className="relative z-10 rounded-3xl border border-white/30 px-6 py-10 shadow-2xl md:px-12 md:py-14"
            style={{
              background: "rgba(255,255,255,0.25)",
              backdropFilter: "blur(18px) saturate(180%)",
              WebkitBackdropFilter: "blur(18px) saturate(180%)",
              border: "1.5px solid rgba(255,255,255,0.3)",
              boxShadow: "0 8px 32px rgba(31, 38, 135, 0.15)",
            }}
          >
            <h2 className="animate-fade-in mb-4 text-3xl font-extrabold text-gray-900 opacity-0 md:text-5xl">
              {title}
            </h2>

            <p className="animate-fade-in animation-delay-100 mb-8 text-lg text-gray-700 opacity-0 md:text-xl">
              {subtitle}
            </p>

            {button_text && button_link && (
              <Link href={button_link}>
                <button
                  className="animate-fade-in animation-delay-200 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 px-8 py-3 text-lg font-bold text-white shadow-lg transition-all duration-200 hover:scale-105 hover:from-pink-600 hover:to-purple-600 active:scale-95"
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