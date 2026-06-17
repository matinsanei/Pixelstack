'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRightCircle, ArrowLeftCircle } from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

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

// ─────────────────────────────────────────────────────────────────
// SlideContent — text overlay only
// ─────────────────────────────────────────────────────────────────
const SlideContent: React.FC<{ slide: Slide; isVisible: boolean }> = ({ slide, isVisible }) => (
  <>
    <div
      className={`hidden md:flex relative z-10 h-full w-full items-start justify-start text-white transition-all duration-700 ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
      }`}
    >
      <div className="w-full lg:w-1/2 flex flex-col items-start px-8 lg:px-16 xl:px-24 2xl:px-32 pt-12">
        {slide.title && (
          <h2 className="text-4xl lg:text-5xl xl:text-6xl font-bold mt-12 [text-wrap:balance] animate-fade-in-up">
            {slide.title}
          </h2>
        )}
        {slide.subtitle && (
          <p className="max-w-xl mb-6 text-lg lg:text-xl xl:text-2xl animate-fade-in-up animation-delay-100">
            {slide.subtitle}
          </p>
        )}
        {slide.ctaText && (
          <button className="bg-white text-gray-900 font-semibold px-8 py-3 rounded-full transition-transform hover:scale-105 shadow-md hover:shadow-xl animate-fade-in-up animation-delay-200">
            {slide.ctaText}
          </button>
        )}
      </div>
    </div>

    <div
      className={`md:hidden absolute bottom-6 left-4 right-4 flex flex-col items-start text-right text-white p-4 z-10 transition-all duration-700 ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
      }`}
    >
      {slide.title && (
        <h2 className="text-2xl sm:text-3xl font-bold mb-2 [text-wrap:balance]">{slide.title}</h2>
      )}
      {slide.subtitle && (
        <p className="text-sm sm:text-base mb-4 max-w-xs sm:max-w-sm">{slide.subtitle}</p>
      )}
      {slide.ctaText && (
        <button className="bg-white text-gray-900 font-semibold px-4 py-1.5 sm:px-6 sm:py-2 rounded-full shadow-md transition-all duration-300 hover:scale-105">
          {slide.ctaText}
        </button>
      )}
    </div>
  </>
);

// ─────────────────────────────────────────────────────────────────
// SlideImage — uses useProgressiveImage with LOD ladder
// ─────────────────────────────────────────────────────────────────
const SlideImage: React.FC<{
  media: Media | undefined;
  alt: string;
  priority: boolean;
  isActive: boolean;
  className?: string;
}> = ({ media, alt, priority, isActive, className = '' }) => {
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media, {
    priority,
    rootMargin: priority ? '0px' : '400px',
  });

  // For non-priority slides: start upgrading when slide becomes active
  const activeTriggered = useRef(false);
  useEffect(() => {
    if (isActive && !priority && !activeTriggered.current) {
      activeTriggered.current = true;
      // setRef triggers IntersectionObserver upgrade; for active slides force it
      const el = document.querySelector(`[data-slide-media="${alt}"]`);
      if (el) {
        const ev = new Event('forceupgrade');
        el.dispatchEvent(ev);
      }
    }
  }, [isActive, priority, alt]);

  return (
    <div
      ref={setRef as React.RefCallback<HTMLDivElement>}
      data-slide-media={alt}
      className={`absolute inset-0 ${className}`}
    >
      <Image
        src={src}
        alt={alt}
        fill
        className={`object-cover transition-all duration-700 ease-in-out`}
        priority={priority}
        sizes="100vw"
        style={imgStyle}
            quality={isFullQuality ? 85 : 30}
      />
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────
// SlideComponent — art-direction: mobile + desktop images
// ─────────────────────────────────────────────────────────────────
const SlideComponent: React.FC<{
  slide: Slide;
  isVisible: boolean;
  isPriority: boolean;
}> = React.memo(({ slide, isVisible, isPriority }) => {
  const mobileMedia = slide.image?.[0];
  const desktopMedia = slide.desktopImage?.[0] ?? mobileMedia;

  const mobileAlt = mobileMedia?.alternativeText || slide.title || 'Hero';
  const desktopAlt = desktopMedia?.alternativeText || slide.title || 'Hero';

  return (
    <div className="relative w-full h-full">
      <Link href={slide.link ?? '#'} className="block w-full h-full relative">
        {/* Mobile image */}
        <SlideImage
          media={mobileMedia}
          alt={mobileAlt}
          priority={isPriority}
          isActive={isVisible}
          className="md:hidden"
        />
        {/* Desktop image */}
        <SlideImage
          media={desktopMedia}
          alt={desktopAlt}
          priority={isPriority}
          isActive={isVisible}
          className="hidden md:block"
        />

        <div className="absolute inset-0 md:bg-black/10 bg-gradient-to-t from-black/70 via-black/30 to-transparent z-[1]" />
        <div className="absolute inset-0 z-[2]">
          <SlideContent slide={slide} isVisible={isVisible} />
        </div>
      </Link>
    </div>
  );
});
SlideComponent.displayName = 'SlideComponent';

// ─────────────────────────────────────────────────────────────────
// Main carousel
// ─────────────────────────────────────────────────────────────────
const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showNavigation, setShowNavigation] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, direction: 'ltr', skipSnaps: false },
    [Autoplay({ delay: 8000, stopOnInteraction: false })]
  );

  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleMouseEnter = useCallback(() => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setShowNavigation(true);
  }, []);
  const handleMouseLeave = useCallback(() => {
    hideTimeoutRef.current = setTimeout(() => setShowNavigation(false), 300);
  }, []);
  useEffect(() => () => { if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current); }, []);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);
  const scrollTo = useCallback((i: number) => emblaApi?.scrollTo(i), [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on('select', onSelect);
    onSelect();
    return () => { emblaApi.off('select', onSelect); };
  }, [emblaApi]);

  if (!slides.length) return null;

  return (
    <section
      className="relative w-full flex flex-col items-center pt-[56px] lg:pt-0"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="w-full max-w-[2000px] mx-auto overflow-hidden">
        <div className="embla" ref={emblaRef}>
          <div className="embla__container flex">
            {slides.map((slide, index) => (
              <div
                key={slide.id ?? index}
                className="embla__slide flex-[0_0_100%] min-w-0 aspect-[16/9] md:aspect-[21/9] lg:aspect-[3/1] xl:aspect-[3.5/1] 2xl:aspect-[4/1]"
              >
                <SlideComponent
                  slide={slide}
                  isVisible={selectedIndex === index}
                  isPriority={index === 0}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="hidden md:block">
        {[
          { pos: 'right-6', label: 'Previous slide', action: scrollPrev, Icon: ArrowRightCircle },
          { pos: 'left-6', label: 'Next slide', action: scrollNext, Icon: ArrowLeftCircle },
        ].map(({ pos, label, action, Icon }) => (
          <div
            key={label}
            className={`absolute top-1/2 -translate-y-1/2 ${pos} z-10 transition-all duration-500`}
            style={{
              opacity: showNavigation ? 1 : 0,
              transform: `translateY(-50%) scale(${showNavigation ? 1 : 0.9})`,
              pointerEvents: showNavigation ? 'auto' : 'none',
            }}
          >
            <button
              onClick={action}
              className="group flex h-14 w-14 items-center justify-center bg-white/10 backdrop-blur-md border border-white/20 text-white shadow-2xl transition-all duration-300 hover:bg-white/20 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50"
              aria-label={label}
            >
              <Icon className="w-7 h-7 stroke-[2.5] transition-transform group-hover:scale-110" />
            </button>
          </div>
        ))}
      </div>

      <div className="md:hidden absolute bottom-1 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-2 py-1.5 bg-black/30 backdrop-blur-md border border-white/10">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => scrollTo(i)}
            className={`transition-all duration-300 ${
              selectedIndex === i ? 'w-8 h-2 bg-white' : 'w-2 h-2 bg-white/40 hover:bg-white/60'
            }`}
            aria-label={`Go to slide ${i + 1}`}
          />
        ))}
      </div>
    </section>
  );
};

export default HeroSection;
