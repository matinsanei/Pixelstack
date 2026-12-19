'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { usePlainCarousel as useEmblaCarousel } from '@/shared/hooks/useBlockCarousel';
import Link from 'next/link';
import Image from 'next/image';
import { useTranslations, useLocale } from 'next-intl';
import { ArrowCircleRight as ArrowRightCircle, ArrowCircleLeft as ArrowLeftCircle } from '@/generated-icons';
import type { StrapiMedia } from '@/lib/progressive-image';

// ============================================================================
// Types
// ============================================================================

interface Media extends StrapiMedia {}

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

const LazySlideImage: React.FC<{
  src: string;
  alt: string;
  priority?: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  quality?: number;
}> = ({ src, alt, priority, fetchPriority, quality = 85 }) => {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px', threshold: 0 }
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
          priority={priority}
          fetchPriority={fetchPriority}
          quality={quality}
          sizes="100vw"
          className="object-cover"
          draggable={false}
          onError={(e) => {
            const el = e.currentTarget;
            if (!el.src.includes('/error.svg')) {
              el.src = '/error.svg';
            }
          }}
        />
      )}
    </div>
  );
};

// ============================================================================
// Main Component — no autoplay, user-driven navigation
// ============================================================================

const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  const t = useTranslations();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showNav, setShowNav] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveredRef = useRef(false);

  // No Autoplay plugin — user controls navigation
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: true,
    skipSnaps: false,
    duration: 20,
    align: 'center',
    containScroll: 'trimSnaps',
    direction: rtl ? 'rtl' : 'ltr',
  });

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  // Only trigger nav visibility on fine-pointer devices (desktop mice), never on mobile touch
  const handleMouseEnter = useCallback(() => {
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(pointer: fine)').matches) return;
    hoveredRef.current = true;
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setShowNav(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(pointer: fine)').matches) return;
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
      dir={rtl ? 'rtl' : 'ltr'}
      className="relative w-full flex flex-col items-center pt-[56px] lg:pt-0"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="w-full max-w-[2000px] mx-auto overflow-hidden">
        <div className="relative aspect-[4/5] min-h-[440px] sm:aspect-[16/9] md:aspect-[21/9] lg:aspect-[3/1] xl:aspect-[3.5/1] 2xl:aspect-[4/1] overflow-hidden rounded-b-[20px]">
          <div className="w-full h-full touch-pan-y select-none" ref={emblaRef} data-horizontal-scroll>
            <div className="flex h-full" style={{ willChange: 'transform' }}>
              {slides.map((slide, index) => {
                const isFirst = index === 0;
                const mobileMedia = slide.image?.[0];
                const desktopMedia = slide.desktopImage?.[0] ?? mobileMedia;
                const mobileUrl = mobileMedia?.url ?? desktopMedia?.url;
                const desktopUrl = desktopMedia?.url ?? mobileMedia?.url;
                const altText = desktopMedia?.alternativeText ?? mobileMedia?.alternativeText ?? slide.title ?? t('common.heroImage');

                return (
                  <div
                    key={slide.id ?? index}
                    className="relative flex-[0_0_100%] min-w-0 h-full"
                  >
                    <Link
                      href={slide.link ?? '#'}
                      className="block w-full h-full relative"
                    >
                      {(mobileUrl || desktopUrl) && (
                        isFirst ? (
                          <>
                            {mobileUrl && (
                              <Image
                                src={mobileUrl}
                                alt={altText}
                                fill
                                priority
                                fetchPriority="high"
                                loading="eager"
                                quality={75}
                                sizes="100vw"
                                className="object-cover md:hidden"
                                draggable={false}
                                onError={(e) => {
                                  const el = e.currentTarget;
                                  if (!el.src.includes('/error.svg')) {
                                    el.src = '/error.svg';
                                  }
                                }}
                              />
                            )}
                            {desktopUrl && (
                              <Image
                                src={desktopUrl}
                                alt={altText}
                                fill
                                priority
                                fetchPriority="high"
                                loading="eager"
                                quality={75}
                                sizes="(max-width: 1200px) 100vw, 1920px"
                                className="object-cover hidden md:block"
                                draggable={false}
                                onError={(e) => {
                                  const el = e.currentTarget;
                                  if (!el.src.includes('/error.svg')) {
                                    el.src = '/error.svg';
                                  }
                                }}
                              />
                            )}
                          </>
                        ) : (
                          <LazySlideImage
                            src={(desktopUrl || mobileUrl)!}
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
                      <div className="md:hidden absolute bottom-6 left-4 right-4 flex flex-col items-start text-start text-white p-4 z-10">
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
            {
              pos: rtl ? 'right-6' : 'left-6',
              label: t('common.previous'),
              Icon: rtl ? ArrowRightCircle : ArrowLeftCircle,
              action: scrollPrev,
            },
            {
              pos: rtl ? 'left-6' : 'right-6',
              label: t('common.next'),
              Icon: rtl ? ArrowLeftCircle : ArrowRightCircle,
              action: scrollNext,
            },
          ] as const
        ).map(({ pos, label, Icon, action }) => (
          <button
            key={label}
            onClick={action}
            className={`absolute top-1/2 -translate-y-1/2 ${pos} z-20 flex h-14 w-14 items-center justify-center bg-black/35 border border-white/25 text-white shadow-2xl transition-all duration-300 hover:bg-black/50 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50 rounded-full ${
              showNav ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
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
            className={`transition-all duration-300 ${
              selectedIndex === idx ? 'w-8 h-2 bg-white' : 'w-2 h-2 bg-white/40 hover:bg-white/60'
            } rounded-full`}
            aria-label={`${t('product.goToSlide')} ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
};

export default React.memo(HeroSection);
