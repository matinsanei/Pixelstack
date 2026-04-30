"use client";

import React, { FC, memo, useEffect, useState } from "react";
import { useInView } from "react-intersection-observer";
import { getStrapiMediaUrl } from "@/lib/strapi";

// ================================
// ProgressiveImage (unchanged)
// ================================
const ProgressiveImage: FC<{
  media?: { url: string; formats?: any };
  alt: string;
  className?: string;
}> = ({ media, alt, className }) => {
  const [currentSrc, setCurrentSrc] = useState<string>("/fallback.jpg");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!media) return;
    const src = getStrapiMediaUrl(media.url);
    if (!src) return;

    const img = new window.Image();
    img.src = src;
    img.onload = () => {
      setCurrentSrc(src);
      setIsLoaded(true);
    };
    img.onerror = () => {};
  }, [media]);

  return (
    <img
      src={currentSrc}
      alt={alt}
      className={`${className} transition-all duration-700 ${
        isLoaded ? "opacity-100 blur-0" : "opacity-70 blur-sm"
      }`}
    />
  );
};

// ================================
// Types
// ================================
interface ImageFeaturesProps {
  main_image?: {
    url: string;
    formats?: any;
  };
  items?: {
    id: number;
    title: string;
    description: string;
    icon?: {
      url: string;
      formats?: any;
    };
  }[];
}

// –––––––––––––– no defaults ––––––––––––––

// ================================
// Floating 3D Icon Wrapper
// ================================
const FloatingIcon: FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    className="flex-shrink-0 w-24 h-24 md:w-28 md:h-28 rounded-2xl bg-gradient-to-br from-blue-600/20 to-purple-600/20 p-2.5 flex items-center justify-center border border-gray-200 dark:border-gray-700 shadow-lg dark:shadow-purple-900/20"
    style={{
      perspective: "600px",
      transformStyle: "preserve-3d",
      animation: "floatIcon 5s ease-in-out infinite",
    }}
  >
    <div
      style={{
        transform: "translateZ(20px) rotateY(-6deg) rotateX(3deg)",
        transformStyle: "preserve-3d",
      }}
    >
      {children}
    </div>
  </div>
);

// ================================
// Main Section
// ================================
const ImageFeaturesSection: FC<ImageFeaturesProps> = ({ main_image, items }) => {
  const { ref: sectionRef, inView } = useInView({
    triggerOnce: true,
    threshold: 0.1,
    rootMargin: "0px 0px -50px 0px",
  });

  // اگر نه عکس داریم نه آیتمی – چیزی نمایش نده
  if (!main_image && (!items || items.length === 0)) return null;

  return (
    <section className="w-full py-16 px-4 md:px-10 overflow-hidden">
      <div className="max-w-[1400px] mx-auto">
        {/* ============================================
           Animated conic‑gradient border card
        ============================================ */}
        <div
          ref={sectionRef}
          className={`relative rounded-2xl p-[2px] transition-all duration-1000 ease-out
            ${inView ? "opacity-100 blur-0" : "opacity-0 blur-[100px]"}
          `}
          style={{
            willChange: "filter, opacity",
            background: `
              conic-gradient(
                from 0deg,
                #6366f1,
                #a855f7,
                #ec4899,
                #6366f1
              )
            `,
            backgroundSize: "200% 200%",
            animation: "spinGradient 4s linear infinite",
          }}
        >
          {/* Inner card */}
          <div className="relative bg-[#f5f5ff] dark:bg-[#121215] rounded-2xl p-6 md:p-10 lg:p-14 overflow-hidden shadow-2xl">
            {/* Checkerboard pattern */}
            <div
              className="absolute inset-0 opacity-[0.02] dark:opacity-[0.05] pointer-events-none"
              style={{
                backgroundImage: `radial-gradient(circle, #000 1px, transparent 1px)`,
                backgroundSize: "20px 20px",
              }}
            />

            <div className="relative z-10 flex flex-col md:flex-row items-center gap-12 md:gap-16">
              {/* LEFT – Main image (only if exists) */}
              {main_image && (
                <div className="flex-shrink-0 w-full md:w-1/2 flex justify-center">
                  <div className="relative w-full max-w-[500px] aspect-square md:aspect-video rounded-xl overflow-hidden shadow-2xl border border-gray-200 dark:border-gray-800">
                    <ProgressiveImage
                      media={main_image}
                      alt="Platform Mockup"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              {/* RIGHT – Feature items */}
              {items && items.length > 0 && (
                <div className={`w-full ${main_image ? "md:w-1/2" : "md:w-full"} flex flex-col gap-8 md:gap-10`}>
                  {items.map((item, index) => (
                    <div
                      key={item.id}
                      className={`flex items-start gap-5 md:gap-6 p-5 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 transition-colors
                        ${inView ? "animate-fadeInUp" : "opacity-0 translate-y-5"}
                      `}
                      style={{
                        animationDelay: inView ? `${index * 0.1 + 0.2}s` : "0s",
                        animationFillMode: "backwards",
                      }}
                    >
                      <FloatingIcon>
                        {item.icon ? (
                          <ProgressiveImage
                            media={item.icon}
                            alt={item.title}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="w-10 h-10 bg-gray-200 dark:bg-gray-800 rounded-full" />
                        )}
                      </FloatingIcon>

                      <div>
                        <h3 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="text-sm md:text-base text-gray-600 dark:text-gray-300 leading-relaxed mt-1 max-w-sm">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===============================
         Global keyframes
      =============================== */}
      <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fadeInUp {
          animation: fadeInUp 0.6s ease-out forwards;
        }

        @keyframes spinGradient {
          0% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
          100% {
            background-position: 0% 50%;
          }
        }

        @keyframes floatIcon {
          0%, 100% {
            transform: translateY(0px);
          }
          25% {
            transform: translateY(-6px);
          }
          50% {
            transform: translateY(-3px);
          }
          75% {
            transform: translateY(-12px);
          }
        }
      `}</style>
    </section>
  );
};

export default memo(ImageFeaturesSection);