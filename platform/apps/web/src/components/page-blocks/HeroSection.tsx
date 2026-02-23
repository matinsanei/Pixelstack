'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, Variants } from 'framer-motion';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRightCircle, ArrowLeftCircle } from 'lucide-react';
import { getStrapiMediaUrl } from '../../lib/strapi';

// ✅ Import Swiper directly (not lazy) - fixes image display issue
import { Swiper, SwiperSlide } from 'swiper/react';
import { Pagination, Autoplay, Navigation } from 'swiper/modules';

// --- وارد کردن استایل‌های Swiper ---
import 'swiper/css';
import 'swiper/css/pagination';

// --- ثابت برای کنترل دکمه‌های کیفیت ---
const ENABLE_QUALITY_BUTTONS = false; // برای غیرفعال کردن دکمه‌ها، این مقدار را به false تغییر دهید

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

// --- HELPERS ---
const getStrapiMedia = (
  media: Media | undefined,
  size: 'small' | 'medium' | 'large' | 'thumbnail' | 'original' = 'original'
): string => {
  if (!media) {
    return '/fallback.jpg';
  }
  let imageUrl = media.url;
  if (size !== 'original' && media.formats?.[size]?.url) {
    imageUrl = media.formats[size].url;
  }
  return getStrapiMediaUrl(imageUrl) || '/fallback.jpg';
};

// --- Slide Component ---
const SlideComponent: React.FC<{ slide: Slide; isVisible: boolean; isPriority: boolean }> = React.memo(
  ({ slide, isVisible, isPriority }) => {
    const [isDesktop, setIsDesktop] = useState(false);
    const [currentImageSrc, setCurrentImageSrc] = useState<string | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [selectedQuality, setSelectedQuality] = useState<'thumbnail' | 'small' | 'medium' | 'large' | 'original'>('thumbnail');

    useEffect(() => {
      const handleResize = () => setIsDesktop(window.innerWidth >= 768);
      handleResize();
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);

    const mobileMedia = slide.image?.[0];
    const desktopMedia = slide.desktopImage?.[0] ?? mobileMedia;

    // --- تعریف کیفیت‌ها ---
    const qualityLevels = React.useMemo<('thumbnail' | 'small' | 'medium' | 'large' | 'original')[]>(() => ['thumbnail', 'small', 'medium', 'large', 'original'], []);
    const media = isDesktop ? desktopMedia : mobileMedia;
    const altText = (isDesktop ? desktopMedia?.alternativeText : mobileMedia?.alternativeText) || slide.title || 'تصویر اسلاید';

    // --- منطق Lazy Loading پیشرفته با preload همزمان ---
    useEffect(() => {
      let isMounted = true;
      const loadedImages: { [key: string]: boolean } = {};

      const loadImage = (quality: 'thumbnail' | 'small' | 'medium' | 'large' | 'original', index: number) => {
        const targetSrc = getStrapiMedia(media, quality);
        const img = new window.Image();
        img.src = targetSrc;

        img.onload = () => {
          if (isMounted) {
            loadedImages[quality] = true;
            setCurrentImageSrc(targetSrc);
            setIsLoaded(true);
            if (!ENABLE_QUALITY_BUTTONS && index < qualityLevels.length - 1) {
              setTimeout(() => {
                loadImage(qualityLevels[index + 1], index + 1);
              }, 20); // تأخیر کاهش‌یافته به 100 میلی‌ثانیه
            }
          }
        };

        img.onerror = () => {
          if (isMounted) {
            loadedImages[quality] = false;
          }
        };
      };

      // Preload تمام کیفیت‌ها به صورت همزمان
      qualityLevels.forEach((quality) => {
        const targetSrc = getStrapiMedia(media, quality);
        const img = new window.Image();
        img.src = targetSrc;
      });

      // اگر دکمه‌ها فعال باشن، فقط کیفیت انتخاب‌شده لود می‌شه
      if (ENABLE_QUALITY_BUTTONS) {
        loadImage(selectedQuality, qualityLevels.indexOf(selectedQuality));
      } else {
        // شروع خودکار از thumbnail
        loadImage('thumbnail', 0);
      }

      return () => {
        isMounted = false;
      };
    }, [selectedQuality, isDesktop, media, qualityLevels]);

    // --- انتخاب src نهایی ---
    const finalSrc = ENABLE_QUALITY_BUTTONS
      ? getStrapiMedia(media, selectedQuality)
      : (currentImageSrc || getStrapiMedia(media, 'thumbnail'));

    const contentVariants: Variants = {
      hidden: { opacity: 0, y: 20 },
      visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.6, ease: 'easeOut', staggerChildren: 0.1 },
      },
    };

    return (
      <div className="relative w-full h-full">
        {ENABLE_QUALITY_BUTTONS && (
          <div className="absolute top-2 left-2 z-20 flex gap-2">
            {qualityLevels.map((quality) => (
              <button
                key={quality}
                onClick={() => {
                  setSelectedQuality(quality);
                  setIsLoaded(false);
                }}
                className={`px-2 py-1 rounded text-xs text-white ${selectedQuality === quality ? 'bg-blue-500' : 'bg-gray-500'
                  }`}
              >
                {quality.charAt(0).toUpperCase() + quality.slice(1)}
              </button>
            ))}
          </div>
        )}

        <div className="relative w-full h-full overflow-hidden">
          <Link href={slide.link ?? '#'} className="block w-full h-full relative">
            <Image
              key={finalSrc}
              src={finalSrc}
              alt={altText}
              fill
              className={`object-cover transition-all duration-700 ease-in-out ${isLoaded ? 'opacity-100 blur-0' : 'opacity-80 blur-sm'
                }`}
              priority={isPriority}
              sizes="100vw"
              quality={isLoaded ? (isDesktop ? 80 : 75) : 20}
            />
            <div className={`absolute inset-0 ${isDesktop ? 'bg-black/10' : 'bg-gradient-to-t from-black/70 via-black/30 to-transparent'}`} />

            {isDesktop ? (
              <div className="relative z-10 flex h-full w-full items-start justify-start text-white">
                <motion.div
                  className="w-full lg:w-1/2 flex flex-col items-start text-right px-8 lg:px-16 xl:px-24 2xl:px-32 pt-12"
                  initial="hidden"
                  animate={isVisible ? 'visible' : 'hidden'}
                  variants={contentVariants}
                >
                  {slide.title && (
                    <motion.h2 variants={contentVariants} className="text-4xl lg:text-5xl xl:text-6xl font-bold mb-4 [text-wrap:balance]">
                      {slide.title}
                    </motion.h2>
                  )}
                  {slide.subtitle && (
                    <motion.p variants={contentVariants} className="max-w-xl mb-6 text-lg lg:text-xl xl:text-2xl">
                      {slide.subtitle}
                    </motion.p>
                  )}
                  {slide.ctaText && (
                    <motion.button
                      variants={contentVariants}
                      className="bg-white text-gray-900 font-semibold px-8 py-3 rounded-full transition-transform hover:scale-105 shadow-md hover:shadow-xl"
                    >
                      {slide.ctaText}
                    </motion.button>
                  )}
                </motion.div>
              </div>
            ) : (
              <motion.div
                className="absolute bottom-6 left-4 right-4 flex flex-col items-start text-right text-white p-4"
                initial="hidden"
                animate={isVisible ? 'visible' : 'hidden'}
                variants={contentVariants}
              >
                {slide.title && (
                  <motion.h2 variants={contentVariants} className="text-2xl sm:text-3xl font-bold text-white mb-2 [text-wrap:balance]">
                    {slide.title}
                  </motion.h2>
                )}
                {slide.subtitle && (
                  <motion.p variants={contentVariants} className="text-sm sm:text-base mb-4 max-w-xs sm:max-w-sm">
                    {slide.subtitle}
                  </motion.p>
                )}
                {slide.ctaText && (
                  <motion.button
                    variants={contentVariants}
                    className="bg-white text-gray-900 font-semibold px-4 py-1.5 sm:px-6 sm:py-2 rounded-full shadow-md hover:shadow-xl transition-all duration-300 hover:scale-105"
                  >
                    {slide.ctaText}
                  </motion.button>
                )}
              </motion.div>
            )}
          </Link>
        </div>
      </div>
    );
  }
);
SlideComponent.displayName = 'SlideComponent';

// --- Main Hero Section Component ---
const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  const [swiperInstance, setSwiperInstance] = useState<unknown | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const scrollPrev = useCallback(() => {
    const swiper = swiperInstance as { slidePrev?: () => void };
    swiper?.slidePrev?.();
  }, [swiperInstance]);

  const scrollNext = useCallback(() => {
    const swiper = swiperInstance as { slideNext?: () => void };
    swiper?.slideNext?.();
  }, [swiperInstance]);

  const scrollTo = useCallback((index: number) => {
    const swiper = swiperInstance as { slideToLoop?: (index: number) => void };
    swiper?.slideToLoop?.(index);
  }, [swiperInstance]);

  if (!slides.length) return null;

  return (
    <section className="relative w-full h-auto flex flex-col items-center">
      <div className="w-full max-w-[2000px] mx-auto overflow-hidden">
        <Swiper
          modules={[Autoplay, Pagination, Navigation]}
          onSwiper={setSwiperInstance}
          onSlideChange={(swiper: { realIndex: number }) => setSelectedIndex(swiper.realIndex)}
          loop={true}
          dir="rtl"
          autoplay={{ delay: 8000, disableOnInteraction: false }}
          slidesPerView={1}
          className="w-full aspect-[16/9] md:aspect-[21/9] lg:aspect-[3/1] xl:aspect-[3.5/1] 2xl:aspect-[4/1]"
        >
          {slides.map((slide, index) => (
            <SwiperSlide key={slide.id ?? index}>
              <SlideComponent
                slide={slide}
                isVisible={selectedIndex === index}
                isPriority={index === 0}
              />
            </SwiperSlide>
          ))}
        </Swiper>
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