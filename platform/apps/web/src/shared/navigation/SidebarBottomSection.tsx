"use client";

import { useState } from "react";
// این خط نگه داشته شده است، همانطور که خواسته بودی
import { GlobalNav, Sidebar } from "@/shared/navigation"; 

interface SidebarBottomSectionProps {
  isMinimized: boolean;
}

// رنگ‌ها از پالت تم تیره/بنفش قبلی
const mockVoiceChannels = [
  { id: 1, name: "General Voice",   activeUsers: 3 },
  { id: 2, name: "Brainstorm Room", activeUsers: 0 },
  { id: 3, name: "Focus Session",   activeUsers: 1 },
];

// آیکون با رنگ خاکستری/سفید
const MicIcon = ({ className }: { className?: string }) => (
  <svg className={`h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500 ${className}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
    />
  </svg>
);

export default function SidebarBottomSection({ isMinimized }: SidebarBottomSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    // حاشیه بالا و پایین با رنگ تم تیره
    <div className="border-t border-white/10 dark:border-white/10"> 
      {/* Header button */}
      <button
        onClick={() => !isMinimized && setIsExpanded(!isExpanded)}
        title={isMinimized ? "Voice Channels" : undefined}
        className={`
          w-full flex items-center px-3 py-3
          // رنگ متن خاکستری/سفید
          text-gray-300 dark:text-gray-400 
          // رنگ هاور با تم تیره/بنفش
          hover:bg-white/5 dark:hover:bg-white/5 
          hover:text-purple-300 dark:hover:text-purple-300 
          transition-colors duration-200
          ${isMinimized ? "justify-center" : "justify-between"}
          group relative
        `}
      >
        <span className="flex items-center gap-2">
          <MicIcon />

          {/* ✅ متن Voice Channels - opacity transition */}
          <span
            className={`
              text-xs font-bold uppercase tracking-wider whitespace-nowrap
              transition-all duration-200
              ${isMinimized
                ? "opacity-0 w-0 overflow-hidden"
                : "opacity-100 w-auto"
              }
            `}
          >
            Voice Channels
          </span>
        </span>

        {/* Chevron - opacity transition */}
        <svg
          className={`
            h-4 w-4 shrink-0
            transition-all duration-200
            ${isMinimized
              ? "opacity-0 w-0"
              : `opacity-100 w-4 text-gray-400 ${isExpanded ? "rotate-180" : "rotate-0"}` // رنگ متن آیکون
            }
          `}
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>

        {/* Tooltip برای حالت minimized */}
        {isMinimized && (
          <span className="
            absolute left-full ml-4 px-3 py-1.5
            // رنگ تولتیپ مشکی/خاکستری تیره
            bg-gray-900 dark:bg-gray-800 text-white text-xs font-medium
            rounded-md whitespace-nowrap pointer-events-none
            opacity-0 invisible group-hover:opacity-100 group-hover:visible
            translate-x-2 group-hover:translate-x-0
            transition-all duration-200 z-[60] shadow-xl
            // رنگ حاشیه تولتیپ
            border-r-gray-900 dark:border-r-gray-800
          ">
            Voice Channels
            <span className="absolute right-full top-1/2 -translate-y-1/2 border-[5px] border-transparent border-r-gray-900 dark:border-r-gray-800" />
          </span>
        )}
      </button>

      {/* Channels list */}
      <div
        className={`
          overflow-hidden transition-all duration-300 ease-in-out
          ${isExpanded && !isMinimized ? "max-h-64 opacity-100" : "max-h-0 opacity-0"}
        `}
      >
        <div className="px-2 pb-2 space-y-1">
          {mockVoiceChannels.map((channel) => (
            <button
              key={channel.id}
              className="
                w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg
                // رنگ متن آیتم‌های کانال
                text-gray-300 dark:text-gray-300 
                // رنگ هاور آیتم‌های کانال
                hover:bg-white/5 dark:hover:bg-white/5 
                hover:text-purple-300 dark:hover:text-purple-300 
                transition-colors duration-200
              "
            >
              <span className="flex items-center gap-2 flex-1 min-w-0">
                {/* آیکون کانال - خاکستری */}
                <svg className="h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M12 9.5v5M8.464 8.464a5 5 0 000 7.072" />
                </svg>
                <span className="truncate text-sm">{channel.name}</span>
              </span>
              {channel.activeUsers > 0 && (
                // رنگ کاربر فعال - سبز
                <span className="shrink-0 px-1.5 py-0.5 text-[10px] font-bold bg-green-500/20 dark:bg-green-500/20 text-green-400 dark:text-green-400 rounded-full">
                  {channel.activeUsers}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
