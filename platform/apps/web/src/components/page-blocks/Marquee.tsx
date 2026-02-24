import React, { memo } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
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
  Shield
} from 'lucide-react';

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
// Sub-Component: Premium Tag
// ============================================================================

const PremiumTag: React.FC<{ tag: TagData; index: number }> = ({ tag, index }) => {
  const displayText = tag.text || tag.title;
  if (!displayText) return null;

  // Premium icons rotation
  const icons = [Sparkles, Zap, TrendingUp, Award, Star, Crown, Flame, Rocket, Target, Shield];
  const Icon = icons[index % icons.length];

  return (
    <Link
      href={tag.link || '#'}
      className="block group"
    >
      <motion.div
        className="relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm group-hover:shadow-md group-hover:border-blue-300 dark:group-hover:border-blue-700 transition-all duration-300"
        whileHover={{ scale: 1.02, y: -2 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 400, damping: 17 }}
      >
        {/* Subtle gradient overlay on hover */}
        <div className="absolute inset-0 bg-gradient-to-r from-blue-50/50 to-purple-50/50 dark:from-blue-950/20 dark:to-purple-950/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        
        {/* Shine effect on hover */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 dark:via-white/5 to-transparent -skew-x-12 animate-shine" />
        </div>

        {/* Content */}
        <div className="relative flex items-center gap-2.5 px-5 py-2.5 sm:px-6 sm:py-3">
          {/* Icon */}
          <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-gray-600 dark:text-gray-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />

          {/* Text */}
          <span className="relative text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white font-medium text-sm sm:text-base tracking-wide transition-colors">
            {displayText}
          </span>
        </div>

        {/* Bottom accent line */}
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-blue-500 to-purple-500 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
      </motion.div>
    </Link>
  );
};

// ============================================================================
// Main Component
// ============================================================================

const Marquee: React.FC<MarqueeProps> = ({ tags, items, className = '', gap = 20, speed = 3000, ...rest }) => {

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

  // Duplicate tags for seamless loop
  const duplicatedTags = [...tagList, ...tagList];

  return (
    <section className={clsx(
      'relative w-full py-4 sm:py-6 overflow-hidden',
      'bg-gradient-to-b from-gray-50 via-white to-gray-50 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950',
      className
    )}>
      {/* Animated background pattern */}
      <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]">
        <div 
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)`,
            backgroundSize: '40px 40px',
          }}
        />
      </div>

      {/* Animated gradient orbs */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-3xl animate-pulse" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/10 dark:bg-purple-500/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />

      {/* Top border with gradient */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gray-300 dark:via-gray-700 to-transparent" />
      
      {/* Bottom border with gradient */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gray-300 dark:via-gray-700 to-transparent" />

      {/* Side fade gradients - more pronounced */}
      <div className="absolute inset-y-0 left-0 w-32 sm:w-48 bg-gradient-to-r from-gray-50 dark:from-gray-950 via-gray-50/80 dark:via-gray-950/80 to-transparent z-20 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-32 sm:w-48 bg-gradient-to-l from-gray-50 dark:from-gray-950 via-gray-50/80 dark:via-gray-950/80 to-transparent z-20 pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 max-w-[1920px] mx-auto">
        <div className="embla overflow-hidden" ref={emblaRef}>
          <div className="flex touch-pan-y py-1">
            {duplicatedTags.map((tag, index) => (
              <div
                key={`${tag.id}-${index}`}
                className="flex-[0_0_auto] mr-5"
              >
                <PremiumTag tag={tag} index={index} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Floating particles effect */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[...Array(5)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-blue-500/30 dark:bg-blue-400/20 rounded-full"
            style={{
              left: `${20 + i * 20}%`,
              top: '50%',
            }}
            animate={{
              y: [-20, 20, -20],
              opacity: [0.2, 0.5, 0.2],
            }}
            transition={{
              duration: 3 + i,
              repeat: Infinity,
              ease: "easeInOut",
              delay: i * 0.5,
            }}
          />
        ))}
      </div>
    </section>
  );
};

export default memo(Marquee);
