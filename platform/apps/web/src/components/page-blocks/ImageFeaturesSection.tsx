"use client";

import React, { FC, useEffect, useState } from "react";
import { getStrapiMediaUrl } from "../../lib/strapi";

// ---------- ProgressiveImage Component ----------
const ProgressiveImage: FC<{
  media?: { url: string; formats?: any };
  alt: string;
  className?: string;
}> = ({ media, alt, className }) => {
  const [currentSrc, setCurrentSrc] = useState<string>("/fallback.jpg");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!media) return;

    let isMounted = true;

    const qualityLevels: ("thumbnail" | "small" | "medium" | "large" | "original")[] = [
      "thumbnail",
      "small",
      "medium",
      "large",
      "original",
    ];

    const getMediaSrc = (quality: string): string => {
      if (!media) return "/fallback.jpg";

      if (quality !== "original" && media.formats?.[quality]?.url) {
        return getStrapiMediaUrl(media.formats[quality].url);
      }

      return getStrapiMediaUrl(media.url);
    };

    const loadImage = (quality: string, index: number) => {
      const src = getMediaSrc(quality);
      const img = new window.Image();
      img.src = src;

      img.onload = () => {
        if (!isMounted) return;

        setCurrentSrc(src);
        setIsLoaded(true);

        if (index < qualityLevels.length - 1) {
          setTimeout(() => {
            loadImage(qualityLevels[index + 1], index + 1);
          }, 120);
        }
      };

      img.onerror = () => {
        if (isMounted && index < qualityLevels.length - 1) {
          loadImage(qualityLevels[index + 1], index + 1);
        }
      };
    };

    // Preload all levels
    qualityLevels.forEach((q) => {
      const img = new window.Image();
      img.src = getMediaSrc(q);
    });

    // start from "thumbnail"
    loadImage("thumbnail", 0);

    return () => {
      isMounted = false;
    };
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

// ---------- Main Section ----------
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

const ImageFeaturesSection: FC<ImageFeaturesProps> = ({ main_image, items }) => {
  return (
    <section className="w-full py-16 px-6">
      <div className="max-w-[1400px] mx-auto flex flex-col md:flex-row items-center gap-16 bg-white dark:bg-transparent rounded-xl p-10">
        
        {/* LEFT — Progressive Main Image */}
        <div className="flex-shrink-0 flex justify-center items-center w-full md:w-1/2">
          {main_image && (
            <ProgressiveImage
              media={main_image}
              alt="main-features"
              className="w-full max-w-[520px] object-contain"
            />
          )}
        </div>

        {/* RIGHT — features */}
        <div className="flex flex-col justify-center gap-10 w-full md:w-1/2">
          {items?.map((item) => (
            <div key={item.id} className="flex items-start gap-6">
              {item.icon && (
                <ProgressiveImage
                  media={item.icon}
                  alt={item.title}
                  className="w-32 h-32 object-contain"
                />
              )}

              <div>
                <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
                  {item.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400 text-base leading-relaxed mt-1">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default ImageFeaturesSection;
