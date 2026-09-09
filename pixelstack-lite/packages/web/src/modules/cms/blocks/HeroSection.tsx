'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRightCircleIcon as ArrowRightCircle, ArrowLeftCircleIcon as ArrowLeftCircle } from '@/shared/ui/Icons';
import type { StrapiMedia } from '@/lib/progressive-image';

// ============================================================================
// Types
// ============================================================================

interface Media extends StrapiMedia { }

interface Slide {
  id?: string | number;
  title: string | null;
  subtitle: string | null;
  image?: Media[];
  desktopImage?: Media[];
  link?: string;
  ctaText?: string;
}

interface HeroSectionProps {
  heroslider: Slide[];
}

// ============================================================================
// Lazy Slide Image — only loads when slide is visible
// ============================================================================

// LazySlideImage — only renders image when the slide container enters viewport.
// Used for slide index ≥ 1 to avoid loading off-screen carousel images.
const LazySlideImage: React.FC<{
  src: string;
  alt: string;
  fetchPriority?: 'high' | 'low' | 'auto';
}> = ({ src, alt, fetchPriority }) => {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // If IntersectionObserver is not available (very old browsers), load immediately
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      // rootMargin 0px: load only when the slide is actually scrolled to
      { rootMargin: '0px', threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="absolute inset-0">
      {isVisible && (
        <Image
          src={src}
          alt={alt}
          fill
          fetchPriority={fetchPriority}
          // Mobile-first sizes: phone ~100vw, tablet ~100vw, desktop 1920px max
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 100vw, 1920px"
          className="object-cover"
          draggable={false}
        />
      )}
    </div>
  );
};

// ============================================================================
// Main Component — no autoplay, user-driven navigation
// ============================================================================

const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showNav, setShowNav] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveredRef = useRef(false);

  // No Autoplay plugin — user controls navigation
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    skipSnaps: false,
    duration: 30,
    align: 'center',
    containScroll: 'trimSnaps',
  });

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  const handleMouseEnter = useCallback(() => {
    hoveredRef.current = true;
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setShowNav(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    hoveredRef.current = false;
    hideTimeoutRef.current = setTimeout(() => setShowNav(false), 300);
  }, []);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on('select', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi, onSelect]);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  if (!slides.length) return null;

  return (
    <section
      className="relative w-full flex flex-col items-center pt-[56px] lg:pt-0"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="w-full max-w-[2000px] mx-auto overflow-hidden">
        <div className="relative aspect-[16/9] md:aspect-[21/9] lg:aspect-[3/1] xl:aspect-[3.5/1] 2xl:aspect-[4/1] overflow-hidden">
          <div className="w-full h-full" ref={emblaRef}>
            <div className="flex h-full">
              {slides.map((slide, index) => {
                const isFirst = index === 0;
                const mobileMedia = slide.image?.[0];
                const desktopMedia = slide.desktopImage?.[0] ?? mobileMedia;
                const imageUrl = desktopMedia?.url;
                const altText = desktopMedia?.alternativeText ?? slide.title ?? 'Hero';

                return (
                  <div
                    key={slide.id ?? index}
                    className="relative flex-[0_0_100%] min-w-0 h-full"
                  >
                    <Link
                      href={slide.link ?? '#'}
                      className="block w-full h-full relative"
                    >
                      {imageUrl && (
                        isFirst ? (
                          // First slide: eager, high-priority, no placeholder
                          // This is the LCP image — must start loading immediately.
                          // sizes: mobile gets 828px (414pt @2x), desktop 1920px
                          <Image
                            src={imageUrl}
                            alt={altText}
                            fill
                            priority
                            fetchPriority="high"
                            loading="eager"
                            sizes="(max-width: 640px) 100vw, (max-width: 1200px) 100vw, 1920px"
                            className="object-cover"
                            draggable={false}
                          />
                        ) : (
                          // Non-first slides: lazy load when slide comes into view
                          <LazySlideImage
                            src={imageUrl}
                            alt={altText}
                            fetchPriority="low"
                          />
                        )
                      )}

                      {/* Desktop text */}
                      <div className="hidden md:flex absolute inset-0 z-10 items-start justify-start text-white p-8 lg:p-16 xl:p-24 2xl:p-32 pt-12">
                        <div className="w-full lg:w-1/2 flex flex-col items-start">
                          {slide.title && (
                            <h2 className="text-4xl lg:text-5xl xl:text-6xl font-bold [text-wrap:balance]">
                              {slide.title}
                            </h2>
                          )}
                          {slide.subtitle && (
                            <p className="max-w-xl mt-4 mb-6 text-lg lg:text-xl xl:text-2xl">
                              {slide.subtitle}
                            </p>
                          )}
                          {slide.ctaText && slide.link && (
                            <span className="bg-white text-gray-900 font-semibold px-8 py-3 rounded-full transition-transform hover:scale-105 shadow-md hover:shadow-xl">
                              {slide.ctaText}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Mobile text */}
                      <div className="md:hidden absolute bottom-6 left-4 right-4 flex flex-col items-start text-right text-white p-4 z-10">
                        {slide.title && (
                          <h2 className="text-2xl sm:text-3xl font-bold mb-2 [text-wrap:balance]">
                            {slide.title}
                          </h2>
                        )}
                        {slide.subtitle && (
                          <p className="text-sm sm:text-base mb-4 max-w-xs sm:max-w-sm">
                            {slide.subtitle}
                          </p>
                        )}
                        {slide.ctaText && slide.link && (
                          <span className="bg-white text-gray-900 font-semibold px-4 py-1.5 sm:px-6 sm:py-2 rounded-full shadow-md transition-transform hover:scale-105">
                            {slide.ctaText}
                          </span>
                        )}
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Desktop nav buttons */}
      <div className="hidden md:block">
        {(
          [
            { pos: 'left-6', label: 'Previous', Icon: ArrowLeftCircle, action: scrollPrev },
            { pos: 'right-6', label: 'Next', Icon: ArrowRightCircle, action: scrollNext },
          ] as const
        ).map(({ pos, label, Icon, action }) => (
          <button
            key={label}
            onClick={action}
            className={`absolute top-1/2 -translate-y-1/2 ${pos} z-20 flex h-14 w-14 items-center justify-center bg-black/35 border border-white/25 text-white shadow-2xl transition-all duration-300 hover:bg-black/50 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50 rounded-full ${showNav ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
              }`}
            aria-label={label}
          >
            <Icon className="w-7 h-7 stroke-[2.5]" />
          </button>
        ))}
      </div>

      {/* Mobile dots */}
      <div className="md:hidden absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-2 bg-black/55 border border-white/10 rounded-full">
        {slides.map((_, idx) => (
          <button
            key={idx}
            onClick={() => emblaApi?.scrollTo(idx)}
            className={`transition-all duration-300 ${selectedIndex === idx ? 'w-8 h-2 bg-white' : 'w-2 h-2 bg-white/40 hover:bg-white/60'
              } rounded-full`}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
};

export default HeroSection;
