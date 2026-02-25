// src/components/blog/PromotionalBanner.tsx

import React from 'react';
import Link from 'next/link'; // ✅ استفاده از Link کامپوننت Next.js

// تعریف نوع برای پراپ‌ها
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

import { getStrapiMediaUrl } from '../../lib/strapi';

// helper that resolves a strapi image URL in a runtime-safe way
const getStrapiMedia = (mediaObject: MediaObject[] | undefined): string | null => {
  const image = mediaObject?.[0];
  if (!image?.url) return null;
  return getStrapiMediaUrl(image.url) || null;
};

const PromotionalBanner: React.FC<PromotionalBannerProps> = (props) => {
  const { title, subtitle, button_text, button_link, background_image } = props;

  const bgImageUrl = getStrapiMedia(background_image);

  if (!bgImageUrl) return null;

  return (
    <section className="py-20 relative bg-gray-800 text-white mt-8 overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center bg-fixed opacity-80"
        style={{ backgroundImage: `url(${bgImageUrl})` }}
      ></div>
      <div className="absolute inset-0 bg-black/50"></div>

      <div className="relative z-10 flex justify-center items-center">
        <div className="w-full max-w-2xl mx-4 md:mx-auto text-center relative">
          {/* Glassmorphic gradient background */}
          <div
            className="absolute inset-0 rounded-3xl"
            style={{
              background: "linear-gradient(135deg, #ffe5ec 0%, #e0c3fc 40%, #f9f6e7 70%, #c1c8e4 100%)",
              opacity: 0.85,
              zIndex: 0,
            }}
            aria-hidden="true"
          ></div>
          {/* Glassmorphic card content */}
          <div
            className="relative z-10 rounded-3xl shadow-2xl px-6 py-10 md:px-12 md:py-14 border border-white/30"
            style={{
              background: "rgba(255,255,255,0.25)",
              backdropFilter: "blur(18px) saturate(180%)",
              WebkitBackdropFilter: "blur(18px) saturate(180%)",
              border: "1.5px solid rgba(255,255,255,0.3)",
              boxShadow: "0 8px 32px 0 rgba(31, 38, 135, 0.15)",
            }}
          >
            <h2
              className="text-3xl md:text-5xl font-extrabold mb-4 text-gray-900 opacity-0 animate-fade-in"
            >
              {title}
            </h2>
            <p
              className="text-lg md:text-xl text-gray-700 mb-8 opacity-0 animate-fade-in animation-delay-100"
            >
              {subtitle}
            </p>

            {button_text && button_link && (
              <Link href={button_link}>
                <button
                  className="bg-gradient-to-r from-pink-500 to-purple-500 text-white font-bold px-8 py-3 rounded-xl text-lg shadow-lg hover:from-pink-600 hover:to-purple-600 transition-all duration-200 hover:scale-105 active:scale-95 opacity-0 animate-fade-in animation-delay-200"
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