// File: src/modules/cms/blocks/SearchHeroBlock.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import SearchBar from "@/shared/layout/SearchBar";

const getStrapiMediaUrl = (url?: string) => {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  return `http://media.pixelstack.cloud${url}`; // اطمینان از مسیر کامل
};

interface StrapiMediaFormat {
  url: string;
  width: number;
  height: number;
  size?: number;
}

interface StrapiMedia {
  id: number;
  url: string;
  alternativeText?: string | null;
  width: number;
  height: number;
  formats?: {
    thumbnail?: StrapiMediaFormat;
    small?: StrapiMediaFormat;
    medium?: StrapiMediaFormat;
    large?: StrapiMediaFormat;
  };
}

interface SearchHeroBlockProps {
  title?: string;
  subtitle?: string;
  backgroundClasses?: string; // کلاس‌های Tailwind برای گرادیان (در صورت نبود بنر)
  initialQuery?: string;
  showTitle?: boolean | null; // ممکن است از CMS مقدار null دریافت کند
  showSubtitle?: boolean | null;
  banner?: StrapiMedia[]; // آرایه مدیا از Strapi
}

type QualityLevel = "thumbnail" | "small" | "medium" | "large" | "original";

const QUALITY_LEVELS: QualityLevel[] = [
  "thumbnail",
  "small",
  "medium",
  "large",
  "original",
];

const SearchHeroBlock: React.FC<SearchHeroBlockProps> = ({
  title = "Discover Products",
  subtitle = "Find exactly what you're looking for",
  backgroundClasses = "from-purple-600 via-purple-700 to-blue-700",
  initialQuery = "",
  showTitle: rawShowTitle,
  showSubtitle: rawShowSubtitle,
  banner,
}) => {
  // 🟢 تبدیل null/undefined به true (فقط وقتی صراحتاً false نباشد)
  const showTitle = rawShowTitle !== false;
  const showSubtitle = rawShowSubtitle !== false;

  const router = useRouter();
  const [currentBgSrc, setCurrentBgSrc] = useState<string | null>(null);
  const [isBgLoaded, setIsBgLoaded] = useState(false);

  const bannerMedia = useMemo(() => {
    if (!banner || banner.length === 0) return null;
    return banner[0];
  }, [banner]);

  // Progressive Background Image Loading (شبیه نمونه SlideComponent)
  useEffect(() => {
    if (!bannerMedia) {
      setCurrentBgSrc(null);
      setIsBgLoaded(false);
      return;
    }

    let isMounted = true;

    const getImageSrc = (quality: QualityLevel): string => {
      if (quality !== "original" && bannerMedia.formats?.[quality]?.url) {
        return getStrapiMediaUrl(bannerMedia.formats[quality]!.url);
      }
      return getStrapiMediaUrl(bannerMedia.url);
    };

    const loadImage = (quality: QualityLevel, index: number) => {
      const targetSrc = getImageSrc(quality);
      const img = new window.Image();
      img.src = targetSrc;

      img.onload = () => {
        if (!isMounted) return;
        setCurrentBgSrc(targetSrc);
        setIsBgLoaded(true);

        if (index < QUALITY_LEVELS.length - 1) {
          setTimeout(() => {
            loadImage(QUALITY_LEVELS[index + 1], index + 1);
          }, 100);
        }
      };

      img.onerror = () => {
        if (isMounted && index < QUALITY_LEVELS.length - 1) {
          loadImage(QUALITY_LEVELS[index + 1], index + 1);
        }
      };
    };

    // پیش‌بارگذاری همه کیفیت‌ها در پس‌زمینه
    QUALITY_LEVELS.forEach((quality) => {
      const img = new window.Image();
      img.src = getImageSrc(quality);
    });

    loadImage("thumbnail", 0);

    return () => {
      isMounted = false;
    };
  }, [bannerMedia]);

  // جستجو مستقیماً از طریق router پارامتر search را به‌روز می‌کند
  const handleSearch = useCallback(
    (query: string) => {
      const params = new URLSearchParams(window.location.search);
      if (query) {
        params.set("search", query);
      } else {
        params.delete("search");
      }
      router.push(`?${params.toString()}`, { scroll: false });
    },
    [router]
  );

  return (
    <div className="relative overflow-hidden rounded-2xl mb-8 shadow-2xl">
      {/* لایه پس‌زمینه */}
      <div className="absolute inset-0 z-0">
        {bannerMedia ? (
          <>
            {!isBgLoaded && (
              <div
                className="absolute inset-0 bg-cover bg-center blur-xl scale-110"
                style={{
                  backgroundImage: `url(${getStrapiMediaUrl(
                    bannerMedia.formats?.thumbnail?.url
                  )})`,
                }}
              />
            )}
            {currentBgSrc && (
              <div
                className={`absolute inset-0 bg-cover bg-center transition-all duration-1000 ${
                  isBgLoaded ? "opacity-100 blur-0" : "opacity-0 blur-md"
                }`}
                style={{ backgroundImage: `url(${currentBgSrc})` }}
              />
            )}
            {/* overlay برای خوانایی متن */}
            <div className="absolute inset-0 bg-gradient-to-br from-purple-900/10 via-purple-800/50 to-blue-900/60" />
          </>
        ) : (
          <div
            className={`absolute inset-0 bg-gradient-to-br ${backgroundClasses}`}
          />
        )}
      </div>

      {/* اورب‌های متحرک (اختیاری) */}
      <div className="absolute inset-0 z-10 opacity-30 pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-300/20 rounded-full blur-3xl animate-pulse delay-1000" />
      </div>

      {/* محتوای اصلی */}
      <div className="relative z-20 py-18 px-6 sm:py-24 sm:px-12 text-center">
        {showTitle && title && (
          <h1 className="text-4xl md:text-6xl font-black bg-gradient-to-r from-white via-purple-100 to-blue-100 bg-clip-text text-transparent drop-shadow-2xl mb-4">
            {title}
          </h1>
        )}

        {showSubtitle && subtitle && (
          <p className="text-white/90 text-lg md:text-xl max-w-2xl mx-auto font-medium">
            {subtitle}
          </p>
        )}

        <div className="mt-10 max-w-3xl mx-auto">
          <SearchBar initialQuery={initialQuery} onSearch={handleSearch} />
        </div>
      </div>
    </div>
  );
};

export default React.memo(SearchHeroBlock);