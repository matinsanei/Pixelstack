'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRightCircle, ArrowLeftCircle } from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

/**
 * =================================================================================
 * ART DIRECTION & IMAGE GUIDELINES for the Hero Slider
 * =================================================================================
 * This component handles drastically different aspect ratios, from vertical mobile
 * (9:16) to ultra-wide desktop (4:1). To ensure images look great everywhere,
 * we use a two-image strategy.
 *
 * ---------------------------------------------------------------------------------
 * 1. DESKTOP IMAGE (`desktopImage` field in Strapi)
 * ---------------------------------------------------------------------------------
 * - Purpose: A single master image for all tablet and desktop viewports.
 * - MASTER DIMENSIONS: 3840 x 960 pixels (4:1 aspect ratio).
 *
 * - **THE SAFE ZONE (CRITICAL CONCEPT):**
 *   The component uses `object-cover` to fill the container. This means on
 *   narrower desktop screens (e.g., a 21:9 laptop), the 4:1 image is zoomed
 *   in to fit the height, and the **SIDES ARE CROPPED**.
 *
 *   Therefore, all critical visual elements (e.g., faces, products, logos,
 *   or any important focal point) MUST be placed within the **CENTRAL 1920px**
 *   of the 3840px wide master image.
 *
 *   VISUAL MAP:
 *   [ 960px (Bleed) | 1920px (SAFE ZONE) | 960px (Bleed) ]
 *
 * ---------------------------------------------------------------------------------
 * 2. MOBILE IMAGE (`image` field in Strapi)
 * ---------------------------------------------------------------------------------
 * - Purpose: A dedicated, vertically-composed image for the best mobile experience.
 * - RECOMMENDED DIMENSIONS: 1080 x 1920 pixels (9:16 aspect ratio).
 * - This avoids awkward automatic cropping of the wide desktop image and allows
 *   for a composition that perfectly fits mobile screens.
 * =================================================================================
 */

// --- INTERFACES ---
interface Media {
  url: string;
  alternativeText?: string | null;
  formats?: {
    thumbnail?: { url: string; width: number; height: number };
    small?: { url: string; width: number; height: number };
    medium?: { url: string; width: number; height: number };
    large?: { url: string; width: number; height: number };
  };
  width?: number;
  height?: number;
}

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

// --- Helper: Extract a fully‑qualified URL from a media object ---
const getMediaUrl = (
  media: Media | undefined,
  quality: 'thumbnail' | 'small' | 'medium' | 'large' | 'original' = 'original'
): string => {
  if (!media) return '/fallback.jpg';
  if (quality !== 'original' && media.formats?.[quality]?.url) {
    return media.formats[quality]!.url;   // backend already full URL
  }
  return media.url;                       // backend already full URL
};

// --- Slide Component (Progressive Loading Restored) ---
const SlideComponent: React.FC<{ slide: Slide; isVisible: boolean; isPriority: boolean }> = React.memo(
  ({ slide, isVisible, isPriority }) => {
    const [isDesktop, setIsDesktop] = useState(false);
    const [currentImageSrc, setCurrentImageSrc] = useState<string | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const cancelRef = useRef<boolean>(false);

    useEffect(() => {
      const handleResize = () => setIsDesktop(window.innerWidth >= 768);
      handleResize();
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);

    const mobileMedia = slide.image?.[0];
    const desktopMedia = slide.desktopImage?.[0] ?? mobileMedia;
    const media = isDesktop ? desktopMedia : mobileMedia;
    const altText =
      (isDesktop ? desktopMedia?.alternativeText : mobileMedia?.alternativeText) ||
      slide.title ||
      'Hero slide';

    // Progressive chain: thumbnail → small → medium → large → original
    useEffect(() => {
      if (!media) {
        setCurrentImageSrc('/fallback.jpg');
        setIsLoaded(true);
        return;
      }

      cancelRef.current = false;
      let isCancelled = false;

      const qualityLevels: ('thumbnail' | 'small' | 'medium' | 'large' | 'original')[] =
        isDesktop
          ? ['thumbnail', 'small', 'medium', 'large', 'original']
          : ['thumbnail', 'small', 'medium'];

      let currentIdx = 0;

      const loadNext = () => {
        if (isCancelled || cancelRef.current) return;
        if (currentIdx >= qualityLevels.length) return;

        const quality = qualityLevels[currentIdx];
        const url = getMediaUrl(media, quality);
        const img = new window.Image();

        img.onload = () => {
          if (!isCancelled && !cancelRef.current) {
            setCurrentImageSrc(url);
            setIsLoaded(true);
            currentIdx++;
            if (currentIdx < qualityLevels.length) {
              setTimeout(loadNext, 80); // تأخیر کوتاه برای انتقال روان
            }
          }
        };

        img.onerror = () => {
          // اگر کیفیت فعلی لود نشد، بی‌خیال شو و برو بعدی
          if (!isCancelled && !cancelRef.current) {
            currentIdx++;
            loadNext();
          }
        };

        img.src = url;
      };

      loadNext();

      return () => {
        isCancelled = true;
        cancelRef.current = true;
      };
    }, [media, isDesktop]);

    const imageSrc = currentImageSrc || '/fallback.jpg';

    return (
      <div className="relative w-full h-full">
        <div className="relative w-full h-full overflow-hidden">
          <Link href={slide.link ?? '#'} className="block w-full h-full relative">
            <Image
              key={imageSrc}
              src={imageSrc}
              alt={altText}
              fill
              className={`object-cover transition-all duration-700 ease-in-out ${
                isLoaded ? 'opacity-100 blur-0' : 'opacity-80 blur-sm'
              }`}
              priority={isPriority}
              sizes="100vw"
              quality={isLoaded ? (isDesktop ? 85 : 80) : 30}
            />
            <div
              className={`absolute inset-0 ${
                isDesktop
                  ? 'bg-black/10'
                  : 'bg-gradient-to-t from-black/70 via-black/30 to-transparent'
              }`}
            />

            {isDesktop ? (
              <div className="relative z-10 flex h-full w-full items-start justify-start text-white">
                <div
                  className={`w-full lg:w-1/2 flex flex-col items-start px-8 lg:px-16 xl:px-24 2xl:px-32 pt-12 transition-all duration-700 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
                  }`}
                >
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
            ) : (
              <div
                className={`absolute bottom-6 left-4 right-4 flex flex-col items-start text-right text-white p-4 transition-all duration-700 ${
                  isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
                }`}
              >
                {slide.title && (
                  <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2 [text-wrap:balance]">
                    {slide.title}
                  </h2>
                )}
                {slide.subtitle && (
                  <p className="text-sm sm:text-base mb-4 max-w-xs sm:max-w-sm">
                    {slide.subtitle}
                  </p>
                )}
                {slide.ctaText && (
                  <button className="bg-white text-gray-900 font-semibold px-4 py-1.5 sm:px-6 sm:py-2 rounded-full shadow-md hover:shadow-xl transition-all duration-300 hover:scale-105">
                    {slide.ctaText}
                  </button>
                )}
              </div>
            )}
          </Link>
        </div>
      </div>
    );
  }
);
SlideComponent.displayName = 'SlideComponent';

// --- Main Hero Section Component (بدون تغییر) ---
const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showNavigation, setShowNavigation] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, direction: 'ltr', skipSnaps: false },
    [Autoplay({ delay: 8000, stopOnInteraction: false })]
  );

  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleMouseEnter = useCallback(() => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    setShowNavigation(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    hideTimeoutRef.current = setTimeout(() => {
      setShowNavigation(false);
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const scrollTo = useCallback(
    (index: number) => {
      if (emblaApi) emblaApi.scrollTo(index);
    },
    [emblaApi]
  );

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on('select', onSelect);
    onSelect();
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  if (!slides.length) return null;

  return (
    <section
      className="relative w-full h-auto flex flex-col items-center pt-[56px] lg:pt-0"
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

      {/* --- Navigation Buttons - Desktop Only (Show on Hover with Animation) --- */}
      <div className="hidden md:block">
        <div
          className="absolute top-1/2 -translate-y-1/2 right-6 z-10 transition-all duration-500 ease-out"
          style={{
            opacity: showNavigation ? 1 : 0,
            transform: `translateY(-50%) scale(${showNavigation ? 1 : 0.9})`,
            pointerEvents: showNavigation ? 'auto' : 'none',
          }}
        >
          <button
            onClick={scrollPrev}
            className="group flex h-14 w-14 items-center justify-center bg-white/10 backdrop-blur-md border border-white/20 text-white shadow-2xl transition-all duration-300 hover:bg-white/20 hover:border-white/30 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50"
            aria-label="Previous slide"
          >
            <ArrowRightCircle className="w-7 h-7 stroke-[2.5] transition-transform group-hover:scale-110" />
          </button>
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 left-6 z-10 transition-all duration-500 ease-out"
          style={{
            opacity: showNavigation ? 1 : 0,
            transform: `translateY(-50%) scale(${showNavigation ? 1 : 0.9})`,
            pointerEvents: showNavigation ? 'auto' : 'none',
          }}
        >
          <button
            onClick={scrollNext}
            className="group flex h-14 w-14 items-center justify-center bg-white/10 backdrop-blur-md border border-white/20 text-white shadow-2xl transition-all duration-300 hover:bg-white/20 hover:border-white/30 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50"
            aria-label="Next slide"
          >
            <ArrowLeftCircle className="w-7 h-7 stroke-[2.5] transition-transform group-hover:scale-110" />
          </button>
        </div>
      </div>

      {/* --- Modern Pagination Dots - Mobile Only --- */}
      <div className="md:hidden absolute bottom-1 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-2 py-1.5 bg-black/30 backdrop-blur-md border border-white/10">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => scrollTo(index)}
            className={`transition-all duration-300 ${
              selectedIndex === index
                ? 'w-8 h-2 bg-white'
                : 'w-2 h-2 bg-white/40 hover:bg-white/60'
            }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </section>
  );
};

export default HeroSection;