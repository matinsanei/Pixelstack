"use client";

import React, { memo } from "react";
import { useRouter } from "@/i18n/navigation";
import Image from "next/image";
import { useLocale } from "next-intl";
import { useShop } from "@/core/providers/ShopContext";

interface LogoProps {
  showText?: boolean;
  size?: number;
}

const Logo: React.FC<LogoProps> = ({ showText = false, size = 34 }) => {
  const router = useRouter();
  const locale = useLocale();
  const shop = useShop();
  const displayName =
    shop.brand.name || (locale === "fa" ? "سارا استادیو" : "Sara Studio");
  const logoSrc = shop.brand.logoUrl || "/images/sara-logo-sage.png";
  const isHouseLogo = !shop.brand.logoUrl;
  const wordmarkWidth = Math.round(size * 2.85);

  return (
    <button
      onClick={() => router.push("/")}
      className="flex items-center gap-2 focus:outline-none shrink-0"
      aria-label={`${displayName} Home`}
      dir="ltr"
    >
      <div
        className="bg-transparent flex items-center justify-center transition-transform hover:scale-[1.03] relative"
        style={{ width: isHouseLogo ? wordmarkWidth : size, height: size }}
      >
        {isHouseLogo ? (
          <>
            <Image
              src="/images/sara-logo-cream.png"
              alt={displayName}
              width={wordmarkWidth}
              height={size}
              sizes={`${wordmarkWidth}px`}
              priority
              loading="eager"
              fetchPriority="high"
              unoptimized
              className="object-contain w-full h-full hidden dark:block"
            />
            <Image
              src="/images/sara-logo-sage.png"
              alt={displayName}
              width={wordmarkWidth}
              height={size}
              sizes={`${wordmarkWidth}px`}
              priority
              loading="eager"
              fetchPriority="high"
              unoptimized
              className="object-contain w-full h-full dark:hidden"
            />
          </>
        ) : (
          <Image
            src={logoSrc}
            alt={displayName}
            width={size}
            height={size}
            sizes={`${size}px`}
            priority
            loading="eager"
            fetchPriority="high"
            unoptimized
            className="object-contain"
          />
        )}
      </div>
      {showText && !isHouseLogo && (
        <span className="font-extrabold text-xl text-forest-ink dark:text-ivory tracking-normal">
          {displayName}
        </span>
      )}
    </button>
  );
};

export default memo(Logo);
