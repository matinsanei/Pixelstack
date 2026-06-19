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
  backgroundClasses?: string;
  initialQuery?: string;
  showTitle?: boolean | null;
  showSubtitle?: boolean | null;
  banner?: StrapiMedia[];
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

    const thumbUrl = getQualityUrl(bannerMedia, 'thumbnail');
    setBgSrc(thumbUrl);
    setIsFullQuality(false);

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
    <div className="relative overflow-hidden rounded-2xl mb-6 shadow-xl">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        {bannerMedia && bgSrc ? (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center transition-opacity duration-700"
              style={{
                backgroundImage: `url(${bgSrc})`,
                opacity: isFullQuality ? 1 : 0.85,
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-br from-purple-900/30 via-purple-800/50 to-blue-900/60" />
          </>
        ) : (
          <div className={`absolute inset-0 bg-gradient-to-br ${backgroundClasses}`} />
        )}
      </div>

      {/* Content */}
      <div className="relative z-20 px-4 py-12 sm:py-20 lg:py-28 text-center">
        {showTitle && title && (
          <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black bg-gradient-to-r from-white via-purple-100 to-blue-100 bg-clip-text text-transparent drop-shadow-2xl mb-2 sm:mb-4">
            {title}
          </h1>
        )}

        {showSubtitle && subtitle && (
          <p className="text-white/90 text-sm sm:text-lg md:text-xl max-w-2xl mx-auto font-medium px-2">
            {subtitle}
          </p>
        )}

        <div className="mt-6 sm:mt-10 max-w-3xl mx-auto px-2 sm:px-0">
          <SearchBar initialQuery={initialQuery} onSearch={handleSearch} />
        </div>
      </div>
    </div>
  );
};

export default React.memo(SearchHeroBlock);