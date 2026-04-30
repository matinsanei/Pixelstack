"use client";

import React, { memo } from "react";
import { useRouter } from "next/navigation";

const Logo: React.FC = () => {
  const router = useRouter();

  return (
    <button
      onClick={() => router.push("/")}
      className="flex items-center gap-2 focus:outline-none opacity-0 animate-fade-in " 
      aria-label="PixelStack Home"
    >
      {/* حالا از SVG استفاده می‌کنیم */}
      <div className="rounded-lg bg-transparent flex items-center justify-center bg-white  shadow-lg w-10 h-10 transition-transform hover:scale-105 overflow-hidden">
        <img
          src="/images/logo.svg"  // آدرس فایل SVG جدید
          alt="PixelStack Logo"
          className="w-full h-full object-contain"
        />
      </div>
      <span className="font-extrabold text-xl text-gray-900 dark:text-white tracking-tight">
        PixelStack
      </span>
    </button>
  );
};

export default memo(Logo);