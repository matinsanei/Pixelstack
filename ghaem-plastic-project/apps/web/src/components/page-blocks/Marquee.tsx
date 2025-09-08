import React from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

interface TagData {
  link?: string;
  text: string;
  id: string | number;
  variant?: 'primary' | 'secondary';
}

interface MarqueeProps {
  tags?: TagData[];
  className?: string;
  gap?: number;
  speed?: number;
}

const Tag: React.FC<{ tag: TagData; variant?: 'primary' | 'secondary' }> = ({ tag, variant = 'secondary' }) => {
  const tagClasses = clsx(
    'px-2 py-3 text-xs sm:px-4 sm:py-4 sm:text-base font-semibold rounded-lg cursor-grab select-none text-center',
    'border border-gray-300/50 dark:border-gray-600/50',
    'shadow-md hover:shadow-xl transition-all duration-300 whitespace-nowrap backdrop-blur-md',
    {
      'bg-gradient-to-r from-blue-800 to-purple-900 text-white': variant === 'primary',
      'bg-gray-800/60 dark:bg-gray-900/60 text-white dark:text-gray-200 hover:bg-blue-700/70 dark:hover:bg-blue-800/70':
        variant === 'secondary',
    }
  );

  return (
    <Link href={tag.link || '/'} aria-label={`مشاهده ${tag.text}`}>
      <motion.div
        className={tagClasses}
        whileHover={{ scale: 1.05, boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)' }}
        whileTap={{ scale: 0.95, cursor: 'grabbing' }}
        transition={{ duration: 0.2 }}
      >
        {tag.text}
      </motion.div>
    </Link>
  );
};

const Marquee: React.FC<MarqueeProps> = ({ tags = [], className = '', gap = 12, speed = 3000 }) => {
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

  if (!tags.length) {
    return null;
  }

  return (
    <section className={clsx('py-0 bg-transparent rounded-3xl shadow-md hover:shadow-xl transition-all duration-300', className)}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="embla overflow-hidden rounded-3xl" ref={emblaRef}>
          <div className="embla__container flex" style={{ gap: `${gap}px`, margin: `16px ${gap / 2}px` }}>
            {tags.map((tag) => (
              <div
                key={tag.id}
                className="embla__slide flex-[0_0_20%] sm:flex-[0_0_25%] md:flex-[0_0_20%] lg:flex-[0_0_16.66%] xl:flex-[0_0_14.28%] min-w-0 rounded-2xl shadow-md hover:shadow-xl transition-all duration-300"
                style={{ padding: `0 ${gap / 4}px` }}
              >
                <Tag tag={tag} variant={tag.variant} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <style jsx>{`
        .embla__container {
          touch-action: pan-y pinch-zoom;
          display: flex;
          align-items: center;
        }
        .embla__slide {
          flex: 0 0 auto;
          min-width: 0;
        }
      `}</style>
    </section>
  );
};

export default React.memo(Marquee);