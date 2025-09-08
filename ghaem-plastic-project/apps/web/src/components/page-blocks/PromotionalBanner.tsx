// src/components/blog/PromotionalBanner.tsx

import React from 'react';
import Link from 'next/link'; // ✅ استفاده از Link کامپوننت Next.js
import { motion } from 'framer-motion';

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

// هلپر برای ساختن آدرس کامل عکس از استراپی
const getStrapiMedia = (mediaObject: MediaObject[] | undefined): string | null => {
  const image = mediaObject?.[0];
  if (!image?.url) return null;
  const apiUrl = process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://strapi:1337';
  return image.url.startsWith('/') ? `${apiUrl}${image.url}` : image.url;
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
            <motion.h2
              className="text-3xl md:text-5xl font-extrabold mb-4 text-gray-900"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              viewport={{ once: true }}
            >
              {title}
            </motion.h2>
            <motion.p
              className="text-lg md:text-xl text-gray-700 mb-8"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              viewport={{ once: true }}
            >
              {subtitle}
            </motion.p>

            {button_text && button_link && (
              <Link href={button_link}>
                <motion.button
                  className="bg-gradient-to-r from-pink-500 to-purple-500 text-white font-bold px-8 py-3 rounded-xl text-lg shadow-lg hover:from-pink-600 hover:to-purple-600 transition-all duration-200"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                  viewport={{ once: true }}
                >
                  {button_text}
                </motion.button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default React.memo(PromotionalBanner);