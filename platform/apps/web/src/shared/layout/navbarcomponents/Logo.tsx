"use client";

import React, { memo } from "react";
import { useRouter } from "@/i18n/navigation";
import Image from "next/image";
import { useLocale } from "next-intl";
import { branding } from "@/config/branding";
import { useShop } from "@/core/providers/ShopContext";

interface LogoProps {
  showText?: boolean;
  size?: number;
}

const Logo: React.FC<LogoProps> = ({ showText = true, size = 36 }) => {
  const router = useRouter();
  const locale = useLocale();
  // Fleet: per-shop brand overrides the build-time branding (single-shop
  // deployments see identical output — brand fields are empty there).
  const shop = useShop();
  const displayName =
    shop.brand.name ||
    (locale === "fa" ? branding.companyNameFa : branding.companyName);
  const logoSrc = shop.brand.logoUrl || "/images/1logo.webp";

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
        <Image
          src={logoSrc}
          alt={`${displayName} Logo`}
          width={size}
          height={size}
          sizes={`${size}px`}
          unoptimized
          className="object-contain"
        />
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
