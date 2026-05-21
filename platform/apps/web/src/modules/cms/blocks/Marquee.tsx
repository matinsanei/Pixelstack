/** ============================================================================
 * Premium Hover-Expanding Marquee (Enterprise Edition)
 * Responsive – optimized for mobile & tablet
 * ========================================================================== */

import React, { memo } from "react";
import Link from "next/link";
import clsx from "clsx";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";

import {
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
} from "lucide-react";

/* ============================================================================
 * Types
 * ========================================================================== */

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

/* ============================================================================
 * Normalize Tags
 * ========================================================================== */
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

/* ============================================================================
 * Premium Tag (Hover-expanded container) – now with responsive sizing
 * ========================================================================== */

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
    <Link href={tag.link || "#"} className="inline-block group">
      <div
        className="
          relative overflow-hidden rounded-xl
          border border-black/10 dark:border-white/10
          bg-white/40 dark:bg-white/5
          shadow-sm

          /* Responsive hover scaling */
          transform transition-all duration-300
          group-hover:scale-[1.05] group-hover:shadow-xl
          group-hover:border-purple-500/40 dark:group-hover:border-purple-400/40
        "
      >
        {/* Subtle hover gradient overlay */}
        <div
          className="
            absolute inset-0 bg-gradient-to-r
            from-purple-400/10 to-purple-300/10
            dark:from-purple-500/10 dark:to-purple-400/10
            opacity-0 group-hover:opacity-100
            transition-opacity duration-300
          "
        />

        {/* Shine animation */}
        <div
          className="
            absolute inset-0 opacity-0 group-hover:opacity-100
            transition-opacity duration-700 overflow-hidden
          "
        >
          <div
            className="
              absolute inset-0 bg-gradient-to-r
              from-transparent via-white/20 dark:via-white/5 to-transparent
              -skew-x-12 animate-shine
            "
          />
        </div>

        {/* Content – responsive padding & typography */}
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

        {/* Bottom border highlight */}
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

/* ============================================================================
 * Main Marquee Component
 * ========================================================================== */

const Marquee: React.FC<MarqueeProps> = ({
  tags,
  items,
  className = "",
  speed = 3000,
  ...rest
}) => {
  const [emblaRef] = useEmblaCarousel(
    {
      loop: true,
      align: "center",
      dragFree: true,
      direction: "ltr",
      skipSnaps: false,
    },
    [
      Autoplay({
        delay: speed,
        stopOnInteraction: false,
        stopOnMouseEnter: true,
      }),
    ]
  );

  const tagList = normalizeTags(tags || items || rest.data || rest.tags);
  if (tagList.length === 0) return null;

  const duplicated = [...tagList, ...tagList];

  return (
    <section
      className={clsx(
        "relative w-full py-2 sm:py-3 lg:py-4 overflow-hidden",
        "bg-gradient-to-b from-white via-white/90 to-white dark:from-[#0c0c0e] dark:via-[#101015] dark:to-[#0c0c0e]",
        className
      )}
    >
      {/* Background grid */}
      <div className="absolute inset-0 opacity-[0.05] dark:opacity-[0.05]">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* Ambient glows */}
      <div className="absolute top-0 left-1/4 w-64 sm:w-80 lg:w-96 h-64 sm:h-80 lg:h-96 bg-purple-400/20 dark:bg-purple-500/5 rounded-full blur-3xl animate-pulse" />
      <div
        className="absolute bottom-0 right-1/4 w-64 sm:w-80 lg:w-96 h-64 sm:h-80 lg:h-96 bg-purple-300/20 dark:bg-purple-400/5 rounded-full blur-3xl animate-pulse"
        style={{ animationDelay: "1s" }}
      />

      {/* Top/Bottom subtle borders */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-black/10 dark:via-white/10 to-transparent" />

      {/* Fade edges – thinner on mobile */}
      <div className="absolute inset-y-0 left-0 w-12 sm:w-24 md:w-32 lg:w-48 bg-gradient-to-r from-white dark:from-[#0c0c0e] via-white/70 dark:via-[#0c0c0e]/80 to-transparent z-20 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-12 sm:w-24 md:w-32 lg:w-48 bg-gradient-to-l from-white dark:from-[#0c0c0e] via-white/70 dark:via-[#0c0c0e]/80 to-transparent z-20 pointer-events-none" />

      {/* Carousel */}
      <div className="relative z-10 max-w-[1920px] mx-auto">
        <div className="overflow-hidden" ref={emblaRef}>
          <div className="flex touch-pan-y py-1">
            {duplicated.map((tag, i) => (
              <div
                key={`${tag.id}-${i}`}
                className="flex-[0_0_auto] mr-2 sm:mr-3 lg:mr-5"
              >
                <PremiumTag tag={tag} index={i} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Floating particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="
              absolute w-1 h-1 bg-purple-500/40 dark:bg-purple-400/20
              rounded-full animate-float
            "
            style={{
              left: `${20 + i * 20}%`,
              top: "50%",
              animationDelay: `${i * 0.5}s`,
              animationDuration: `${3 + i}s`,
            }}
          />
        ))}
      </div>
    </section>
  );
};

export default memo(Marquee);