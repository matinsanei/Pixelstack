'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRightCircle, ArrowLeftCircle } from 'lucide-react';
import { useKeenSlider } from 'keen-slider/react';
import 'keen-slider/keen-slider.min.css';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

// ─── Types ────────────────────────────────────────────────────────────────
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

// ─── Hook: useMediaQuery ────────────────────────────────────────────────
const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return matches;
};

// ─── Hook: useProgressiveSlide ──────────────────────────────────────────
const useProgressiveSlide = (
  media: Media | undefined,
  alt: string,
  priority: boolean,
  isActive: boolean
) => {
  const { src, setRef, imgStyle, forceUpgrade, isFullQuality } = useProgressiveImage(media, {
    priority,
    rootMargin: priority ? '0px' : '400px',
    maxQuality: 'large',
  });

  const hasUpgraded = useRef(false);

  useEffect(() => {
    if (isActive && !priority && !hasUpgraded.current) {
      hasUpgraded.current = true;
      forceUpgrade();
    }
  }, [isActive, priority, forceUpgrade]);

  return { src, setRef, imgStyle, isFullQuality };
};

// ─── SlideImage ───────────────────────────────────────────────────────────
const SlideImage: React.FC<{
  media: Media | undefined;
  alt: string;
  priority: boolean;
  isActive: boolean;
  className?: string;
  sizes?: string;
}> = ({ media, alt, priority, isActive, className = '', sizes = '100vw' }) => {
  const { src, setRef, imgStyle } = useProgressiveSlide(media, alt, priority, isActive);

  if (!src) return null;

  return (
    <div ref={setRef as React.RefCallback<HTMLDivElement>} className={`absolute inset-0 ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        className="object-cover"
        priority={priority}
        fetchPriority={priority ? 'high' : undefined}
        sizes={sizes}
        style={imgStyle}
      />
    </div>
  );
};

// ─── SlideContent ────────────────────────────────────────────────────────
const SlideContent: React.FC<{ slide: Slide; isVisible: boolean }> = React.memo(
  ({ slide, isVisible }) => {
    const baseClass = `transition-opacity duration-700 ${
      isVisible ? 'opacity-100' : 'opacity-0'
    }`;

    return (
      <>
        {/* Desktop */}
        <div
          className={`hidden md:flex relative z-10 h-full w-full items-start justify-start text-white ${baseClass}`}
        >
          <div className="w-full lg:w-1/2 flex flex-col items-start px-8 lg:px-16 xl:px-24 2xl:px-32 pt-12">
            {slide.title && (
              <h2 className="text-4xl lg:text-5xl xl:text-6xl font-bold mt-12 [text-wrap:balance]">
                {slide.title}
              </h2>
            )}
            {slide.subtitle && (
              <p className="max-w-xl mb-6 text-lg lg:text-xl xl:text-2xl">{slide.subtitle}</p>
            )}
            {slide.ctaText && (
              <button className="bg-white text-gray-900 font-semibold px-8 py-3 rounded-full transition-transform hover:scale-105 shadow-md hover:shadow-xl">
                {slide.ctaText}
              </button>
            )}
          </div>
        </div>

        {/* Mobile */}
        <div
          className={`md:hidden absolute bottom-6 left-4 right-4 flex flex-col items-start text-right text-white p-4 z-10 ${baseClass}`}
        >
          {slide.title && (
            <h2 className="text-2xl sm:text-3xl font-bold mb-2 [text-wrap:balance]">{slide.title}</h2>
          )}
          {slide.subtitle && (
            <p className="text-sm sm:text-base mb-4 max-w-xs sm:max-w-sm">{slide.subtitle}</p>
          )}
          {slide.ctaText && (
            <button className="bg-white text-gray-900 font-semibold px-4 py-1.5 sm:px-6 sm:py-2 rounded-full shadow-md transition-transform hover:scale-105">
              {slide.ctaText}
            </button>
          )}
        </div>
      </>
    );
  }
);
SlideContent.displayName = 'SlideContent';

// ─── Main Component ──────────────────────────────────────────────────────
const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showNav, setShowNav] = useState(false);
  const isMobile = useMediaQuery('(max-width: 768px)');
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sliderRef, instanceRef] = useKeenSlider({
    loop: true,
    mode: 'snap',
    slides: { perView: 1 },
    created: (s) => {
      s.on('slideChanged', (s) => setCurrentSlide(s.track.details.rel));
    },
  });

  const handleMouseEnter = useCallback(() => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setShowNav(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    hideTimeoutRef.current = setTimeout(() => setShowNav(false), 300);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  const scrollPrev = useCallback(() => instanceRef.current?.prev(), [instanceRef]);
  const scrollNext = useCallback(() => instanceRef.current?.next(), [instanceRef]);
  const scrollTo = useCallback((idx: number) => instanceRef.current?.moveToIdx(idx), [instanceRef]);

  if (!slides.length) return null;

  return (
    <section
      className="relative w-full flex flex-col items-center pt-[56px] lg:pt-0"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="w-full max-w-[2000px] mx-auto overflow-hidden">
        <div ref={sliderRef} className="keen-slider">
          {slides.map((slide, index) => {
            const isActive = currentSlide === index;
            const isPriority = index === 0;

            // ── Art‑direction: one image only ──
            const media = isMobile
              ? slide.image?.[0]
              : (slide.desktopImage?.[0] ?? slide.image?.[0]);

            const altText = media?.alternativeText || slide.title || 'Hero';

            return (
              <div
                key={slide.id ?? index}
                className="keen-slider__slide relative aspect-[16/9] md:aspect-[21/9] lg:aspect-[3/1] xl:aspect-[3.5/1] 2xl:aspect-[4/1]"
              >
                <Link href={slide.link ?? '#'} className="block w-full h-full relative">
                  <SlideImage
                    media={media}
                    alt={altText}
                    priority={isPriority}
                    isActive={isActive}
                    sizes="100vw"
                  />

                  <div className="absolute inset-0 md:bg-black/10 bg-gradient-to-t from-black/70 via-black/30 to-transparent z-[1]" />
                  <div className="absolute inset-0 z-[2]">
                    <SlideContent slide={slide} isVisible={isActive} />
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {/* Navigation Buttons (Desktop) */}
      <div className="hidden md:block">
        {[
          { pos: 'right-6', label: 'Previous', action: scrollPrev, Icon: ArrowRightCircle },
          { pos: 'left-6', label: 'Next', action: scrollNext, Icon: ArrowLeftCircle },
        ].map(({ pos, label, action, Icon }) => (
          <button
            key={label}
            onClick={action}
            className={`absolute top-1/2 -translate-y-1/2 ${pos} z-10 flex h-14 w-14 items-center justify-center bg-white/10 backdrop-blur-md border border-white/20 text-white shadow-2xl transition-all duration-300 hover:bg-white/20 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50 ${
              showNav ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            aria-label={label}
          >
            <Icon className="w-7 h-7 stroke-[2.5]" />
          </button>
        ))}
      </div>

      {/* Dots (Mobile) */}
      <div className="md:hidden absolute bottom-1 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-2 py-1.5 bg-black/30 backdrop-blur-md border border-white/10">
        {slides.map((_, idx) => (
          <button
            key={idx}
            onClick={() => scrollTo(idx)}
            className={`transition-all duration-300 ${
              currentSlide === idx ? 'w-8 h-2 bg-white' : 'w-2 h-2 bg-white/40 hover:bg-white/60'
            }`}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
};

export default React.memo(HeroSection);