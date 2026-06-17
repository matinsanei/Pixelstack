// File: src/modules/cms/blocks/SearchHeroBlock.tsx
"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import SearchBar from "@/shared/layout/SearchBar";
import { walkQualityLadder, LADDER_IN_VIEW, getQualityUrl } from "@/lib/progressive-image";
import type { StrapiMedia as StrapiMediaType } from "@/lib/progressive-image";

interface StrapiMedia extends StrapiMediaType {
  id?: number;
  width?: number;
  height?: number;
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

const SearchHeroBlock: React.FC<SearchHeroBlockProps> = ({
  title = "Discover Products",
  subtitle = "Find exactly what you're looking for",
  backgroundClasses = "from-purple-600 via-purple-700 to-blue-700",
  initialQuery = "",
  showTitle: rawShowTitle,
  showSubtitle: rawShowSubtitle,
  banner,
}) => {
  const showTitle = rawShowTitle !== false;
  const showSubtitle = rawShowSubtitle !== false;

  const router = useRouter();
  const [bgSrc, setBgSrc] = useState<string | null>(null);
  const [isFullQuality, setIsFullQuality] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  const bannerMedia = useMemo(() => banner?.[0] ?? null, [banner]);

  useEffect(() => {
    cancelRef.current?.();
    if (!bannerMedia) {
      setBgSrc(null);
      setIsFullQuality(false);
      return;
    }

    // Show thumbnail immediately
    const thumbUrl = getQualityUrl(bannerMedia, 'thumbnail');
    setBgSrc(thumbUrl);
    setIsFullQuality(false);

    // Walk full ladder
    cancelRef.current = walkQualityLadder(
      bannerMedia,
      LADDER_IN_VIEW,
      (url, quality) => {
        setBgSrc(url);
        if (quality === 'large' || quality === 'original') setIsFullQuality(true);
      }
    );

    return () => { cancelRef.current?.(); };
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
        {bannerMedia && bgSrc ? (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center transition-[filter,opacity] duration-1000"
              style={{
                backgroundImage: `url(${bgSrc})`,
                filter: isFullQuality ? 'blur(0px)' : 'blur(8px)',
                opacity: isFullQuality ? 1 : 0.85,
                transform: isFullQuality ? 'scale(1)' : 'scale(1.05)',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-br from-purple-900/10 via-purple-800/50 to-blue-900/60" />
          </>
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-br ${backgroundClasses}`} />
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