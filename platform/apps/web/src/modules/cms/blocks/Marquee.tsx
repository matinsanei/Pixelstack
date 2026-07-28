'use client';

/** ============================================================================
 * Enterprise Marquee Component
 * ========================================================================== */

import React from "react";
import Link from "next/link";
import clsx from "clsx";
import Marquee from "react-fast-marquee"; // 引入专用库

import {
  Sparkle as Sparkles,
  Lightning as Zap,
  TrendUp as TrendingUp,
  Trophy as Award,
  Star,
  Crown,
  Flame,
  Rocket,
  Target,
  ShieldCheck as Shield,
} from "@phosphor-icons/react";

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
      dir="ltr"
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