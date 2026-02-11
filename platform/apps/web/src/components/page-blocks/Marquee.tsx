import React, { memo } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { Terminal, Cpu, Hash } from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

interface TagData {
  id: string | number;
  text?: string;
  title?: string;
  link?: string | null;
  variant?: 'primary' | 'secondary' | null;
}

interface MarqueeProps {
  tags?: TagData[] | { data: TagData[] } | null;
  className?: string;
  gap?: number;
  speed?: number;
  items?: TagData[];
  data?: unknown;
  [key: string]: unknown;
}

// ============================================================================
// Helper: Normalize Tags
// ============================================================================
const normalizeTags = (inputTags: unknown): TagData[] => {
  if (!inputTags) return [];
  if (Array.isArray(inputTags)) return inputTags as TagData[];

  if (typeof inputTags === 'object' && inputTags !== null) {
    const wrapper = inputTags as { data?: unknown; tags?: unknown };
    if (Array.isArray(wrapper.data)) return wrapper.data as TagData[];
    if (Array.isArray(wrapper.tags)) return wrapper.tags as TagData[];
  }
  return [];
};

// ============================================================================
// Sub-Component: Tech Tag
// ============================================================================

const TechTag: React.FC<{ tag: TagData; index: number }> = ({ tag, index }) => {
  const displayText = tag.text || tag.title;
  if (!displayText) return null;

  // Random tech icon for visual variety
  const Icon = index % 3 === 0 ? Terminal : (index % 3 === 1 ? Cpu : Hash);

  return (
    <Link
      href={tag.link || '#'}
      className="block group relative"
    >
      <motion.div
        className={clsx(
          "flex items-center gap-2 px-4 py-2 sm:px-6 sm:py-3",
          "bg-gray-100 dark:bg-black/80 border border-gray-300 dark:border-green-500/30",
          "text-gray-700 dark:text-green-400 font-mono text-xs sm:text-sm tracking-wider uppercase",
          "transition-all duration-300",
          "hover:bg-green-500 hover:text-black hover:border-green-400 hover:shadow-[0_0_15px_rgba(34,197,94,0.6)]"
        )}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
      >
        {/* Decorative corner markers */}
        <span className="absolute top-0 left-0 w-1.5 h-1.5 border-t border-l border-gray-400 dark:border-green-500 opacity-50 group-hover:opacity-100 transition-opacity" />
        <span className="absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r border-gray-400 dark:border-green-500 opacity-50 group-hover:opacity-100 transition-opacity" />

        <Icon className="w-3 h-3 sm:w-4 sm:h-4 opacity-70 group-hover:opacity-100" />
        <span className="relative">
          <span className="opacity-50 mr-1 text-gray-500 dark:text-green-600 group-hover:text-black/60">&gt;_</span>
          {displayText}
        </span>
      </motion.div>
    </Link>
  );
};

// ============================================================================
// Main Component
// ============================================================================

const Marquee: React.FC<MarqueeProps> = ({ tags, items, className = '', gap = 16, speed = 3000, ...rest }) => {

  const [emblaRef] = useEmblaCarousel(
    {
      loop: true,
      align: 'center',
      dragFree: true,
      direction: 'rtl',
      skipSnaps: false,
    },
    [
      Autoplay({
        delay: speed,
        stopOnInteraction: false,
        stopOnMouseEnter: true
      })
    ]
  );

  const tagList = normalizeTags(tags || items || rest.data || rest.tags);

  if (tagList.length === 0) return null;

  return (
    <section className={clsx(
      'relative w-full py-6 bg-white dark:bg-black border-y border-gray-200 dark:border-green-900/30 overflow-hidden',
      className
    )}>
      {/* Background Grid Effect */}
      <div
        className="absolute inset-0 pointer-events-none opacity-5 dark:opacity-10"
        style={{
          backgroundImage: `linear-gradient(to right, #22c55e 1px, transparent 1px), linear-gradient(to bottom, #22c55e 1px, transparent 1px)`,
          backgroundSize: '40px 40px'
        }}
      />

      {/* Scanline Effect - using raw CSS pattern if image missing, or just subtle gradient */}
      <div
        className="absolute inset-0 pointer-events-none opacity-5 z-10"
        style={{
          background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.06), rgba(0, 255, 0, 0.02), rgba(0, 0, 255, 0.06))',
          backgroundSize: '100% 2px, 3px 100%'
        }}
      />

      {/* Side Fades */}
      <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-white dark:from-black to-transparent z-20 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-white dark:from-black to-transparent z-20 pointer-events-none" />

      <div className="relative z-0 max-w-[1920px] mx-auto">
        <div className="embla overflow-hidden" ref={emblaRef}>
          <div className="flex touch-pan-y" style={{ gap: `${gap}px` }}>
            {tagList.map((tag, index) => (
              <div
                key={tag.id || index}
                className="flex-[0_0_auto]"
              >
                <TechTag tag={tag} index={index} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default memo(Marquee);
