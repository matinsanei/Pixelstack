'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRightCircle, ArrowLeftCircle } from 'lucide-react';
import { getStrapiMediaUrl } from '../../lib/strapi';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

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

// --- Slide Component (Optimized) ---
const SlideComponent: React.FC<{ slide: Slide; isVisible: boolean; isPriority: boolean }> = React.memo(
  ({ slide, isVisible, isPriority }) => {
    const [isDesktop, setIsDesktop] = useState(false);
    const [isLoaded, setIsLoaded] = useState(false);

    useEffect(() => {
      const handleResize = () => setIsDesktop(window.innerWidth >= 768);
      handleResize();
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);

    const mobileMedia = slide.image?.[0];
    const desktopMedia = slide.desktopImage?.[0] ?? mobileMedia;
    const media = isDesktop ? desktopMedia : mobileMedia;
    const altText = (isDesktop ? desktopMedia?.alternativeText : mobileMedia?.alternativeText) || slide.title || 'Hero slide';

    // Optimized image source selection
    const imageSrc = useMemo(() => {
      if (!media) return '/fallback.jpg';
      // Use medium quality for better balance between size and quality
      const size = isDesktop ? 'large' : 'medium';
      if (media.formats?.[size]?.url) {
        return getStrapiMediaUrl(media.formats[size].url) || '/fallback.jpg';
      }
      return getStrapiMediaUrl(media.url) || '/fallback.jpg';
    }, [media, isDesktop]);

    return (
      <div className="relative w-full h-full">
        <div className="relative w-full h-full overflow-hidden">
          <Link href={slide.link ?? '#'} className="block w-full h-full relative">
            <Image
              src={imageSrc}
              alt={altText}
              fill
              className={`object-cover transition-opacity duration-500 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
              priority={isPriority}
              sizes="100vw"
              quality={85}
              onLoad={() => setIsLoaded(true)}
            />
            <div className={`absolute inset-0 ${isDesktop ? 'bg-black/10' : 'bg-gradient-to-t from-black/70 via-black/30 to-transparent'}`} />

            {isDesktop ? (
              <div className="relative z-10 flex h-full w-full items-start justify-start text-white">
                <div 
                  className={`w-full lg:w-1/2 flex flex-col items-start text-right px-8 lg:px-16 xl:px-24 2xl:px-32 pt-12 transition-all duration-700 ${
                    isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
                  }`}
                >
                  {slide.title && (
                    <h2 className="text-4xl lg:text-5xl xl:text-6xl font-bold mb-4 [text-wrap:balance] animate-fade-in-up">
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

// --- Main Hero Section Component (Optimized with Embla) ---
const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { 
      loop: true, 
      direction: 'rtl',
      skipSnaps: false,
    },
    [Autoplay({ delay: 8000, stopOnInteraction: false })]
  );

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  const scrollTo = useCallback((index: number) => {
    if (emblaApi) emblaApi.scrollTo(index);
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;

    const onSelect = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
    };

    emblaApi.on('select', onSelect);
    onSelect();

    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  if (!slides.length) return null;

  return (
    <section className="relative w-full h-auto flex flex-col items-center pt-[56px] md:pt-0">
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

      {/* --- Navigation Buttons - Desktop Only --- */}
      <div className="hidden md:block">
        <div className="absolute top-1/2 -translate-y-1/2 right-6 z-10">
          <button
            onClick={scrollPrev}
            className="group flex h-14 w-14 items-center justify-center bg-white/10 backdrop-blur-md border border-white/20 text-white shadow-2xl transition-all duration-300 hover:bg-white/20 hover:border-white/30 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50"
            aria-label="Previous slide"
          >
            <ArrowRightCircle className="w-7 h-7 stroke-[2.5] transition-transform group-hover:scale-110" />
          </button>
        </div>
        <div className="absolute top-1/2 -translate-y-1/2 left-6 z-10">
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
      <div className="md:hidden absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-4 py-2.5 bg-black/30 backdrop-blur-md border border-white/10">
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