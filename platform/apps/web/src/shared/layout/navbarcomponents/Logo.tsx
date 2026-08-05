"use client";

import React, { memo } from "react";
import { useRouter } from "@/i18n/navigation";
import Image from "next/image";
import { branding } from "@/config/branding";

interface LogoProps {
  showText?: boolean;
  size?: number;
}

const Logo: React.FC<LogoProps> = ({ showText = true, size = 36 }) => {
  const router = useRouter();

  return (
    <button
      onClick={() => router.push("/")}
      className="flex items-center gap-2 focus:outline-none"
      aria-label={`${branding.companyName} Home`}
    >
      <div
        className="rounded-lg bg-transparent flex items-center justify-center transition-transform hover:scale-105 overflow-hidden relative"
        style={{ width: size, height: size }}
      >
        <Image
          src="/images/1logo.webp"
          alt={`${branding.companyName} Logo`}
          width={size}
          height={size}
          sizes={`${size}px`}
          className="object-contain"
        />
      </div>
      {showText && (
        <span className="font-extrabold text-xl text-gray-900 dark:text-white tracking-tight">
          {branding.companyName}
        </span>
      )}
    </button>
  );
};

export default memo(Logo);
