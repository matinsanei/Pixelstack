'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRightCircle, ArrowLeftCircle } from 'lucide-react';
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
// کامپوننت اصلی
// ============================================================================

const HeroSection: React.FC<HeroSectionProps> = ({ heroslider: slides = [] }) => {
  // ============================================================
  // State & Refs
  // ============================================================
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [showNav, setShowNav] = useState(false);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveredRef = useRef(false);

  // ============================================================
  // Embla Carousel تنظیمات
  // ============================================================
  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop: true,              // حلقه بی‌نهایت
      skipSnaps: false,        // اسنپ نرم
      duration: 30,            // سرعت حرکت (عدد کمتر = سریع‌تر)
      align: 'center',         // اسلایدها در مرکز قرار گیرند
      containScroll: 'trimSnaps', // اسنپ‌های اضافی حذف شوند
    },
    [
      Autoplay({
        delay: 4000,
        stopOnInteraction: true,  // با تعامل کاربر، اتوپلی متوقف شود
        stopOnMouseEnter: true,   // با ورود ماوس، اتوپلی متوقف شود (بهبود برای فایرفاکس)
      }),
    ]
  );

  // ============================================================
  // کنترل‌های ناوبری
  // ============================================================
  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  // ============================================================
  // مدیریت نمایش دکمه‌ها (هاور)
  // ============================================================
  const handleMouseEnter = useCallback(() => {
    hoveredRef.current = true;
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    setShowNav(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    hoveredRef.current = false;
    hideTimeoutRef.current = setTimeout(() => setShowNav(false), 300);
  }, []);

  // ============================================================
  // Effects
  // ============================================================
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

  // ============================================================
  // اگر اسلایدی وجود نداشته باشد
  // ============================================================
  if (!slides.length) return null;

  // ============================================================
  // رندر
  // ============================================================
  return (
    <section
      className="relative w-full flex flex-col items-center pt-[56px] lg:pt-0"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="w-full max-w-[2000px] mx-auto overflow-hidden">
        {/* ============================================================
            ویوپورت امبلا
            ============================================================ */}
        <div className="relative aspect-[16/9] md:aspect-[21/9] lg:aspect-[3/1] xl:aspect-[3.5/1] 2xl:aspect-[4/1] overflow-hidden">
          <div className="w-full h-full" ref={emblaRef}>
            <div className="flex h-full">
              {slides.map((slide, index) => {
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
                      {/* تصویر با next/image */}
                      {imageUrl && (
                        <Image
                          src={imageUrl}
                          alt={altText}
                          fill
                          priority={index === 0}
                          sizes="100vw"
                          className="object-cover"
                          draggable={false} // ⚡ رفع مشکل درگ در فایرفاکس
                        />
                      )}

                      {/* ============================================================
                          محتوای متنی (دسکتاپ)
                          ============================================================ */}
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

                      {/* ============================================================
                          محتوای متنی (موبایل)
                          ============================================================ */}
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

      {/* ============================================================
          دکمه‌های ناوبری (دسکتاپ)
          ============================================================ */}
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
            className={`absolute top-1/2 -translate-y-1/2 ${pos} z-20 flex h-14 w-14 items-center justify-center bg-black/35 border border-white/25 text-white shadow-2xl transition-all duration-300 hover:bg-black/50 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-white/50 rounded-full ${
              showNav ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            aria-label={label}
          >
            <Icon className="w-7 h-7 stroke-[2.5]" />
          </button>
        ))}
      </div>

      {/* ============================================================
          نقاط ناوبری (موبایل و دسکتاپ کوچک)
          ============================================================ */}
      <div className="md:hidden absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-2 bg-black/55 border border-white/10 rounded-full">
        {slides.map((_, idx) => (
          <button
            key={idx}
            onClick={() => emblaApi?.scrollTo(idx)}
            className={`transition-all duration-300 ${
              selectedIndex === idx ? 'w-8 h-2 bg-white' : 'w-2 h-2 bg-white/40 hover:bg-white/60'
            } rounded-full`}
            aria-label={`Go to slide ${idx + 1}`}
          />
        ))}
      </div>

      {/* ============================================================
          استایل مخفی‌سازی دکمه‌ها (در صورت نیاز)
          ============================================================ */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </section>
  );
};

export default React.memo(HeroSection);