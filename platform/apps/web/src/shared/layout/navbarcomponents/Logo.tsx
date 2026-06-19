"use client";

import React, { memo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

interface LogoProps {
  showText?: boolean;
  size?: number;
}

const Logo: React.FC<LogoProps> = ({ showText = true, size = 48 }) => {
  const router = useRouter();

  return (
    <button
      onClick={() => router.push("/")}
      className="flex items-center gap-2 focus:outline-none"
      aria-label="PixelStack Home"
    >
      <div
        className="rounded-lg bg-transparent flex items-center justify-center transition-transform hover:scale-105 overflow-hidden relative"
        style={{ width: size, height: size }}
      >
        <Image
          src="/images/1logo.webp"
          alt="PixelStack Logo"
          width={size}
          height={size}
          sizes={`${size}px`}
          priority
          fetchPriority="high"
          className="object-contain"
        />
      </div>
      {showText && (
        <span className="font-extrabold text-xl text-gray-900 dark:text-white tracking-tight">
          PixelStack
        </span>
      )}
    </button>
  );
};

export default memo(Logo);
