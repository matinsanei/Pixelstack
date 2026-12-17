'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useLocale } from 'next-intl';
import { useAutoCarousel, useSlidesInView } from '@/shared/hooks/useBlockCarousel';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

interface MediaObject extends StrapiMedia {}

interface BrandLogo {
  id: string | number;
  name?: string;
  logo: MediaObject[] | MediaObject;
  link?: string;
}

interface BrandSliderProps {
  title: string;
  BrandLogo?: BrandLogo[];
}

const extractMedia = (logo: MediaObject[] | MediaObject): MediaObject => {
  return Array.isArray(logo) ? logo[0] : logo;
};

const BrandItem = React.memo<{ brand: BrandLogo }>(({ brand }) => {
  const media = extractMedia(brand.logo);
  const { src, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
    maxQuality: 'medium',
  });

  return (
    <div className="embla__slide flex-[0_0_50%] sm:flex-[0_0_33.33%] md:flex-[0_0_25%] lg:flex-[0_0_20%] min-w-0">
      <Link
        href={brand.link || '#'}
        className="block h-16 relative"
      >
        <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0">
          <Image
            src={src}
            alt={brand.name || 'Brand logo'}
            className="object-contain"
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
            fetchPriority="low"
            style={imgStyle}
            onError={(e) => {
              const el = e.currentTarget;
              if (!el.src.includes('/error.svg')) {
                el.src = '/error.svg';
              }
            }}
          />
        </div>
      </Link>
    </div>
  );
});

const BrandSlider: React.FC<BrandSliderProps> = ({ title, BrandLogo: brands = [] }) => {
  const locale = useLocale();
  const [emblaRef] = useAutoCarousel({
    align: 'start',
    loop: true,
    direction: locale === 'fa' ? 'rtl' : 'ltr',
    slidesToScroll: 1,
    skipSnaps: false,
    delay: 2500,
    stopOnInteraction: false,
  });

  if (!brands || brands.length === 0) return null;

  return (
    <section className="w-full py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-gray-100 text-center mb-8">{title}</h2>
        <div className="embla overflow-hidden touch-pan-y select-none" ref={emblaRef} data-horizontal-scroll>
          <div className="embla__container flex gap-2 sm:gap-3" style={{ willChange: 'transform' }}>
            {brands.map((brand) => (
              <BrandItem key={brand.id} brand={brand} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default React.memo(BrandSlider);
