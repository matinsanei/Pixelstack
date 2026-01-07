import React, { memo } from 'react';
import { logger } from '@/lib/logger';
import Link from 'next/link';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

// ============================================================================
// Types
// ============================================================================

interface TagData {
  id: string | number;
  text?: string; // اختیاری (برای نسخه قدیمی)
  title?: string; // برای Strapi 5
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
// Helper: استخراج لیست تگ‌ها (Safe Type + LOGGING)
// ============================================================================
const normalizeTags = (inputTags: unknown): TagData[] => {
  // 🔍 لاگ دیباگ داخلی برای دیدن دیتای خام
  logger.log('[Marquee-Helper] 📦 Normalizing input:', inputTags);
  logger.log('[Marquee-Helper] 📦 Input type:', typeof inputTags, 'Is Array:', Array.isArray(inputTags));

  if (!inputTags) {
    console.warn('[Marquee-Helper] ⚠️ Input is null or undefined');
    return [];
  }

  // 1. اگر آرایه بود
  if (Array.isArray(inputTags)) {
    logger.log('[Marquee-Helper] ✅ Input is Array. Length:', inputTags.length);
    return inputTags as TagData[];
  }

  // 2. اگر ساختار { data: [...] } بود
  if (typeof inputTags === 'object' && inputTags !== null && 'data' in inputTags) {
    const wrapper = inputTags as { data: TagData[] };
    if (Array.isArray(wrapper.data)) {
      logger.log('[Marquee-Helper] ✅ Found data array. Length:', wrapper.data.length);
      return wrapper.data;
    }
  }

  // 3. اگر ساختار { tags: [...] } بود (بعضی وقتا اینجوری میاد)
  if (typeof inputTags === 'object' && inputTags !== null && 'tags' in inputTags) {
     const wrapper = inputTags as { tags: TagData[] };
     if (Array.isArray(wrapper.tags)) {
       logger.log('[Marquee-Helper] ✅ Found tags array. Length:', wrapper.tags.length);
       return wrapper.tags;
     }
  }

  console.warn('[Marquee-Helper] ❌ Could not extract tags. Input:', inputTags);
  return [];
};

// ============================================================================
// Sub-Component: Tag Item
// ============================================================================

const Tag: React.FC<{ tag: TagData; variant?: 'primary' | 'secondary' }> = ({ tag, variant = 'secondary' }) => {
  // 🔍 لاگ: دیدن محتوای تگ
  logger.log('[Tag] 🏷️ Rendering tag:', { id: tag.id, text: tag.text, title: tag.title });
  
  // 👇 تغییر حیاتی: هم text رو چک کن، هم title رو (برای Strapi 5)
  const displayText = tag.text || tag.title;

  if (!displayText) {
    console.warn('[Tag] ⚠️ No text or title found for tag:', tag.id);
    return null;
  }

  const tagClasses = clsx(
    'block w-full h-full px-2 py-3 text-xs sm:px-4 sm:py-4 sm:text-base font-semibold rounded-lg cursor-grab text-center',
    'border border-gray-300/50 dark:border-gray-600/50',
    'shadow-md hover:shadow-xl transition-all duration-300 whitespace-nowrap backdrop-blur-md',
    {
      'bg-gradient-to-r from-blue-800 to-purple-900 text-white': variant === 'primary',
      'bg-gray-800/60 dark:bg-gray-900/60 text-white dark:text-gray-200 hover:bg-blue-700/70 dark:hover:bg-blue-800/70':
        variant === 'secondary' || !variant,
    }
  );

  return (
    <Link 
      href={tag.link || '#'} 
      aria-label={`مشاهده ${tag.text}`} 
      className="block w-full"
      prefetch={false}
    >
      <motion.div
        className={tagClasses}
        whileHover={{ scale: 1.05, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)' }}
        whileTap={{ scale: 0.95, cursor: 'grabbing' }}
        transition={{ duration: 0.2 }}
      >
        {displayText}
      </motion.div>
    </Link>
  );
};

// ============================================================================
// Main Component
// ============================================================================

const Marquee: React.FC<MarqueeProps> = ({ tags, items, className = '', gap = 12, speed = 3000, ...rest }) => {
  
  // 🔍 لاگ ۱: ببینیم اصلاً پراپ‌ها چی میان؟
  logger.log('[Marquee] 🚀 Initial Props Received:', { tags, items, rest });

  const [emblaRef] = useEmblaCarousel(
    {
      loop: true,
      align: 'center',
      direction: 'rtl',
      slidesToScroll: 1,
      skipSnaps: false,
      dragFree: true,
      containScroll: 'trimSnaps',
    },
    [Autoplay({ delay: speed, stopOnInteraction: false })]
  );

  // استخراج هوشمند تگ‌ها (شامل tags داخل rest هم میشه)
  const tagList = normalizeTags(tags || items || rest.data || rest.tags);

  // 🔍 لاگ ۲: ببینیم نتیجه نرمال‌سازی چی شد؟
  logger.log('[Marquee] ✅ Normalized List Length:', tagList.length);
  if(tagList.length > 0) logger.log('[Marquee] List Sample:', tagList[0]);

  if (tagList.length === 0) {
    console.warn('[Marquee] ⚠️ Warning: Render aborted because tagList is empty!');
    return null;
  }

  return (
    <section className={clsx('py-2 bg-transparent rounded-3xl overflow-hidden', className)}>
      <div className="w-full mx-auto px-4 sm:px-6 lg:px-8 max-w-[1920px]">
        <div className="embla w-full rounded-3xl" ref={emblaRef} dir="rtl">
          <div 
            className="embla__container flex w-full" 
            style={{ 
              gap: `${gap}px`, 
              padding: '16px 0' 
            }}
          >
            {tagList.map((tag, index) => (
              <div
                key={tag.id || index}
                className="embla__slide flex-[0_0_auto] min-w-[140px] sm:min-w-[180px] max-w-[250px]"
              >
                <Tag tag={tag} variant={tag.variant || 'secondary'} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <style jsx global>{`
        .embla__container {
          touch-action: pan-y pinch-zoom;
          flex-wrap: nowrap; 
        }
      `}</style>
    </section>
  );
};

export default memo(Marquee);
