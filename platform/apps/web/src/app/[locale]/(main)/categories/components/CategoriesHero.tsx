"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

interface HeroProps {
  backgroundImage?: string;
  title?: string;
  subtitle?: string;
  itemCount: number;
}

export default function CategoriesHero({
  backgroundImage,
  title,
  subtitle,
  itemCount,
}: HeroProps) {
  const t = useTranslations("common");
  const [searchQuery, setSearchQuery] = useState("");

  const stats = useMemo(
    () => [
      { value: itemCount, label: t("statCategories") },
      { value: "450+", label: t("statProducts") },
      { value: "50+", label: t("statBrands") },
      { value: "24/7", label: t("statSupport") },
    ],
    [itemCount, t]
  );

  return (
    <>
      {/* Hero */}
      <div className="relative h-[240px] sm:h-[300px] lg:h-[380px]">
        {backgroundImage ? (
          <Image
            src={backgroundImage}
            alt="Categories"
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-purple-900 via-gray-900 to-gray-950" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/50" />

        <div className="relative h-full flex items-end pb-6 sm:pb-8 lg:pb-10">
          <div className="max-w-6xl mx-auto px-4 w-full">
            <div className="max-w-2xl">
              <h1 className="text-2xl sm:text-3xl lg:text-5xl font-bold text-white drop-shadow-lg mb-1.5 sm:mb-2">
                {title ?? t("browseCategories")}
              </h1>
              {subtitle ? (
                <p className="text-white/70 text-xs sm:text-sm lg:text-base mb-4 sm:mb-5">
                  {subtitle}
                </p>
              ) : (
                <p className="text-white/70 text-xs sm:text-sm lg:text-base mb-4 sm:mb-5">
                  {t("browseCategoriesSubtitle")}
                </p>
              )}

              {/* Search */}
              <div className="relative max-w-md sm:max-w-xl">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("searchCategories")}
                  className="w-full h-11 sm:h-12 ps-11 pe-4 bg-white/15 backdrop-blur-md border border-white/25 rounded-xl text-white placeholder:text-white/50 focus:outline-none focus:border-white/50 focus:bg-white/20 transition-all duration-200 text-sm sm:text-base"
                />
                <Icon
                  name="Search"
                  size={18}
                  className="absolute start-3.5 top-1/2 -translate-y-1/2 text-white/50 pointer-events-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stats bar */}
      <div className="bg-white dark:bg-[#1c1c22] border-b border-gray-100 dark:border-white/[0.04]">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid grid-cols-4 py-3 sm:py-4">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-base sm:text-lg lg:text-xl font-bold text-gray-900 dark:text-white">
                  {stat.value}
                </div>
                <div className="text-[9px] sm:text-[10px] lg:text-xs text-gray-400 dark:text-gray-500">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
