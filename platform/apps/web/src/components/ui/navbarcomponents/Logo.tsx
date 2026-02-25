"use client";

import React, { memo } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/AppIcon";

const Logo: React.FC = () => {
  const router = useRouter();

  return (
    <button
      onClick={() => router.push("/")}
      className="flex items-center gap-2 focus:outline-none opacity-0 animate-fade-in"
      aria-label="صفحه اصلی PixelStack"
    >
      <div className="rounded-lg bg-gradient-to-br from-blue-600 to-blue-900 flex items-center justify-center shadow-lg w-10 h-10 transition-transform hover:scale-105">
        <Icon name="Package" size={24} color="white" />
      </div>
      <span className="font-extrabold text-xl text-blue-900 dark:text-blue-200 tracking-tight">
        PixelStack
      </span>
    </button>
  );
};

export default memo(Logo);