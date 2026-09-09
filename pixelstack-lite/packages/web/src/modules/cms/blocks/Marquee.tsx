'use client';

/** ============================================================================
 * Enterprise Marquee Component
 * ========================================================================== */

import React from "react";
import Link from "next/link";
import clsx from "clsx";
import Marquee from "react-fast-marquee"; // 引入专用库

import {
  StarIcon as Star,
  ShieldIcon as Shield,
} from "@/shared/ui/Icons";

const Sparkles = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M239,114.77l-47.51-16L175.46,51.27a16,16,0,0,0-30.2,0l-16,47.46-47.51,16a16,16,0,0,0,0,30.34l47.51,16,16,47.46a16,16,0,0,0,30.2,0l16-47.46,47.51-16A16,16,0,0,0,239,114.77ZM160.36,134a8,8,0,0,0-4.94,4.94l-11.35,33.68-15.09-44.75a8,8,0,0,0-4.94-4.94L79.29,107.8l44.75-15.09a8,8,0,0,0,4.94-4.94l11.35-33.68,15.09,44.75a8,8,0,0,0,4.94,4.94l44.75,15.09Z" /></svg>);
const Zap = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M213.85,125.46l-112,120a8,8,0,0,1-13.69-7l14.66-73.33L56.45,134.3A8,8,0,0,1,50,121.54l112-120a8,8,0,0,1,13.69,7L160.66,101.87l46.37,31.83A8,8,0,0,1,213.85,125.46Z" /></svg>);
const TrendingUp = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M232,56V112a8,8,0,0,1-16,0V75.31L139.31,152a8,8,0,0,1-11.32,0L96,120,29.66,186.34a8,8,0,0,1-11.32-11.32l72-72a8,8,0,0,1,11.32,0L133.66,135,204.69,64H168a8,8,0,0,1,0-16h56A8,8,0,0,1,232,56Z" /></svg>);
const Award = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M192,24H64A16,16,0,0,0,48,40V80a48.05,48.05,0,0,0,48,48h.27l12.44,74.65a16,16,0,0,0,17.41,13.23l19.12-2.55L164,216l3.43-16H168a16,16,0,0,0,15.75-18.63L175.76,133,184,128a48.05,48.05,0,0,0,24-48V40A16,16,0,0,0,192,24Zm0,56A32,32,0,0,1,160,112H96A32,32,0,0,1,64,80V40H192Z" /></svg>);
const Crown = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M230.12,65.65a8,8,0,0,0-9,1.13L184,99.36l-48.4-69a8,8,0,0,0-13.11,0L74.1,99.36,36.93,66.78a8,8,0,0,0-11,1.15,8.1,8.1,0,0,0-.7,10L48.11,176.4a16,16,0,0,0,14.61,9.6H195.27a16,16,0,0,0,14.62-9.6L232.84,78A8.13,8.13,0,0,0,230.12,65.65ZM195.27,170H62.72l-18.47-75.14,24.4,21.43a8,8,0,0,0,11-1L128,45.92,178.4,114.3a8,8,0,0,0,11,1l22.36-19.64Z" /></svg>);
const Flame = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M211.39,121.75c-5.74,5.43-11.83,11.23-14.73,20L193.38,151c-3.1-4.22-6-8.91-8.52-14.07,0,0-8.24-17-23-30.82-19.46-18.23-34-45-34-60.91a8,8,0,0,0-15-4.21c-22.34,39-44.68,77.74-45,102.73-1.63,90.41,96.34,103.73,135.53,52A98.05,98.05,0,0,0,211.39,121.75Zm-28.79,61.94c-28.24,37.32-98.81,27.32-97.63-38.38,0-16.71,15.65-44.82,23.36-57.8,2,7.31,6,15.25,12.33,21.13,17.48,16.38,26.46,36.21,26.46,36.21a8,8,0,0,0,15,1c9-16.27,15.93-36.93,17.92-48.4C187.72,109.11,196,122.9,196,122.9C216,145.54,204,166.75,182.6,183.69Z" /></svg>);
const Rocket = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M228.87,144C236.19,89.5,185.34,35,126,38V32a8,8,0,0,0-16,0v5.5C53.79,38,6.86,85,16,146l3.52,24.11a16,16,0,0,0,16,13.5H58c28.3,0,51.81-19.92,57-46.7A82,82,0,0,0,141.22,137c5.11,26.74,28.61,46.61,56.88,46.61h22.38a16,16,0,0,0,16-13.43Zm-74.8,24H126a111.45,111.45,0,0,1-13.88-.86V144A144,144,0,0,0,154.07,168Zm-56,0A144,144,0,0,0,144,144v23.14a111.45,111.45,0,0,1-13.88.86H98.07ZM128,54c46.78-2.61,86.29,42.54,84,82H198c-20.73,0-38.35-14.8-43.2-34.9l-4-15a8,8,0,0,0-15.54,0l-4,15C126.47,121.27,108.85,136,88.16,136H60C57.65,96.34,97.16,51.35,144.11,54h-16c46.78-2.61,86.29,42.54,84,82H198Z" /></svg>);
const Target = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M224,128a96,96,0,1,1-96-96A96.11,96.11,0,0,1,224,128Zm-96,64a64,64,0,1,0-64-64A64.07,64.07,0,0,0,128,192Zm0-88a24,24,0,1,0,24,24A24,24,0,0,0,128,104Z" /></svg>);

// ============================================================================
// Types (保持不变)
// ============================================================================

interface TagData {
  id: string | number;
  text?: string;
  title?: string;
  link?: string | null;
  variant?: "primary" | "secondary" | null;
}

interface MarqueeProps {
  tags?: TagData[] | { data: TagData[] } | null;
  className?: string;
  speed?: number;
  items?: TagData[];
  data?: unknown;
  [key: string]: unknown;
}

// ============================================================================
// Normalize Tags (保持不变)
// ========================================================================== 
const normalizeTags = (input: unknown): TagData[] => {
  if (!input) return [];
  if (Array.isArray(input)) return input as TagData[];

  if (typeof input === "object" && input !== null) {
    const wrapper = input as { data?: unknown; tags?: unknown };
    if (Array.isArray(wrapper.data)) return wrapper.data as TagData[];
    if (Array.isArray(wrapper.tags)) return wrapper.tags as TagData[];
  }
  return [];
};

// ============================================================================
// Premium Tag Component (精简样式以提升性能)
// ============================================================================

const PremiumTag: React.FC<{ tag: TagData; index: number }> = ({
  tag,
  index,
}) => {
  const displayText = tag.text || tag.title;
  if (!displayText) return null;

  const icons = [
    Sparkles,
    Zap,
    TrendingUp,
    Award,
    Star,
    Crown,
    Flame,
    Rocket,
    Target,
    Shield,
  ];
  const Icon = icons[index % icons.length];

  return (
    <Link href={tag.link || "#"} className="inline-block group m-2">
      <div
        className="
          relative overflow-hidden rounded-xl
          border border-black/10 dark:border-white/10
          bg-white/40 dark:bg-white/5
          shadow-sm

          /* 使用 transform 确保 GPU 加速 */
          transform transition-all duration-300
          group-hover:scale-[1.05] group-hover:shadow-xl
          group-hover:border-purple-500/40 dark:group-hover:border-purple-400/40
        "
      >
        {/* 移除复杂的渐变和动画叠加层，仅保留核心交互 */}
        <div className="relative flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 px-3 py-1.5 sm:px-4 sm:py-2 lg:px-5 lg:py-2.5">
          <Icon
            className="
              w-3 h-3 sm:w-4 sm:h-4 lg:w-5 lg:h-5
              text-gray-600 dark:text-gray-400
              transition-colors
              group-hover:text-purple-500 dark:group-hover:text-purple-300
            "
          />
          <span
            className="
              relative text-gray-700 dark:text-gray-200
              group-hover:text-black dark:group-hover:text-white
              font-medium text-xs sm:text-sm lg:text-base tracking-wide
              transition-colors
            "
          >
            {displayText}
          </span>
        </div>

        {/* 底部高亮条保留 */}
        <div
          className="
            absolute bottom-0 left-0 right-0 h-0.5
            bg-gradient-to-r from-purple-500 to-purple-400
            scale-x-0 group-hover:scale-x-100
            transition-transform duration-300 origin-left
          "
        />
      </div>
    </Link>
  );
};

// ============================================================================
// Main Marquee Component (重构)
// ============================================================================

const MarqueeComponent: React.FC<MarqueeProps> = ({
  tags,
  items,
  className = "",
  speed = 30, // react-fast-marquee 的 speed 单位是 px/s
  ...rest
}) => {
  const tagList = normalizeTags(tags || items || rest.data || rest.tags);
  if (tagList.length === 0) return null;

  return (
    <section
      className={clsx(
        "relative w-full py-2 sm:py-3 lg:py-4 overflow-hidden",
        "bg-gradient-to-b from-white via-white/90 to-white dark:from-[#0c0c0e] dark:via-[#101015] dark:to-[#0c0c0e]",
        className
      )}
      style={{ contentVisibility: 'auto' }}
    >
      {/* 精简背景装饰，移除所有动画和模糊效果 */}
      <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.03]">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* Top/Bottom subtle borders */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />

      {/* Fade edges */}
      <div className="absolute inset-y-0 left-0 w-12 sm:w-24 md:w-32 lg:w-48 bg-gradient-to-r from-white dark:from-[#0c0c0e] via-white/70 dark:via-[#0c0c0e]/80 to-transparent z-20 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-12 sm:w-24 md:w-32 lg:w-48 bg-gradient-to-l from-white dark:from-[#0c0c0e] via-white/70 dark:via-[#0c0c0e]/80 to-transparent z-20 pointer-events-none" />

      {/* ============================================================
          使用 react-fast-marquee 替换 Embla Carousel
          ============================================================ */}
      <Marquee
        speed={speed}
        pauseOnHover={true}
        gradient={false}
        className="relative z-10 max-w-[1920px] mx-auto"
        style={{ contentVisibility: 'auto' }}
      >
        {/* 只渲染一份数据，库内部会智能处理克隆 */}
        {tagList.map((tag, index) => (
          <PremiumTag key={`${tag.id}-${index}`} tag={tag} index={index} />
        ))}
      </Marquee>
    </section>
  );
};

export default MarqueeComponent;