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

const Logo: React.FC<LogoProps> = ({ showText = true, size = 24 }) => {
  const router = useRouter();
  const locale = useLocale();
  // Fleet: per-shop brand overrides the build-time branding (single-shop
  // deployments see identical output — brand fields are empty there).
  const shop = useShop();
  const displayName =
    shop.brand.name || (locale === "fa" ? "فروشگاه اینترنتی" : "Online store");
  const logoSrc = shop.brand.logoUrl || "/images/logo.png";
  // House logo is a pure-white mark: invisible on light surfaces. Swap to
  // the pre-rendered black twin in light mode. Custom per-shop brand logos
  // are untouched (never inverted).
  const isHouseLogo = !shop.brand.logoUrl;

  return (
    <button
      onClick={() => router.push("/")}
      className="flex items-center gap-2 focus:outline-none"
      aria-label={`${displayName} Home`}
    >
      <div
        className="rounded-lg bg-transparent flex items-center justify-center transition-transform hover:scale-105 overflow-hidden relative"
        style={{ width: size, height: size }}
      >
        {isHouseLogo ? (
          <>
            <Image
              src="/images/logo.png"
              alt={`${displayName} Logo`}
              width={size}
              height={size}
              sizes={`${size}px`}
              priority
              loading="eager"
              fetchPriority="high"
              unoptimized
              className="object-contain hidden dark:block"
            />
            <Image
              src="/images/logo-dark.png"
              alt={`${displayName} Logo`}
              width={size}
              height={size}
              sizes={`${size}px`}
              priority
              loading="eager"
              fetchPriority="high"
              unoptimized
              className="object-contain dark:hidden"
            />
          </>
        ) : (
          <Image
            src={logoSrc}
            alt={`${displayName} Logo`}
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
      {showText && (
        <span className="font-extrabold text-xl text-gray-900 dark:text-white tracking-tight">
          {displayName}
        </span>
      )}
    </button>
  );
};

export default memo(Logo);
