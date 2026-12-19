// File: src/modules/cms/blocks/SearchHeroBlock.tsx
"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
  title,
  subtitle,
  backgroundClasses = "bg-gradient-to-br from-footer-bg via-[#233025] to-footer-bg",
  initialQuery = "",
  showTitle: rawShowTitle,
  showSubtitle: rawShowSubtitle,
  banner,
}) => {
  const t = useTranslations('searchHero');
  const showTitle = rawShowTitle !== false;
  const showSubtitle = rawShowSubtitle !== false;
  // CMS-authored content (English-only per project rule) takes precedence;
  // otherwise fall back to the localized default copy.
  const resolvedTitle = title || t('title');
  const resolvedSubtitle = subtitle || t('subtitle');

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
    <div className="relative rounded-2xl mb-6 shadow-xl overflow-visible isolate z-40 m-3">
      {/* Background - rounded+overflow-hidden stays here to clip bg, outer stays overflow-visible + high z for dropdown */}
      <div className="absolute inset-0 z-0 rounded-2xl overflow-hidden">
        {bannerMedia && bgSrc ? (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center transition-opacity duration-700"
              style={{
                backgroundImage: `url(${bgSrc})`,
                opacity: isFullQuality ? 1 : 0.85,
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-footer-bg/60 via-footer-bg/40 to-footer-bg/70" />
          </>
        ) : (
          <div className={`absolute inset-0 ${backgroundClasses}`} />
        )}
      </div>

      {/* Content */}
      <div className="relative z-20 px-4 py-12 sm:py-20 lg:py-28  text-center">
        {showTitle && resolvedTitle && (
          <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white drop-shadow-2xl mb-2 sm:mb-4">
            {resolvedTitle}
          </h1>
        )}

        {showSubtitle && resolvedSubtitle && (
          <p className="text-white/90 text-sm sm:text-lg md:text-xl max-w-2xl mx-auto font-medium px-2">
            {resolvedSubtitle}
          </p>
        )}

        <div className="mt-6 sm:mt-10 max-w-3xl mx-auto px-2 sm:px-0">
          <SearchBar initialQuery={initialQuery} onSearch={handleSearch} />
        </div>
      </div>
    </div>
  );
};

export default SearchHeroBlock;