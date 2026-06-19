'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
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

const BrandItem: React.FC<{ brand: BrandLogo; upgradeTrigger?: number }> = React.memo(({ brand, upgradeTrigger }) => {
  const media = extractMedia(brand.logo);
  const { src, setRef, imgStyle, forceUpgrade } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
    maxQuality: 'medium',
  });

  const prevTrigger = useRef(upgradeTrigger);
  useEffect(() => {
    if (upgradeTrigger !== undefined && upgradeTrigger !== prevTrigger.current) {
      prevTrigger.current = upgradeTrigger;
      forceUpgrade();
    }
  }, [upgradeTrigger, forceUpgrade]);

  return (
    <div className="embla__slide flex-[0_0_50%] sm:flex-[0_0_33.33%] md:flex-[0_0_25%] lg:flex-[0_0_20%] min-w-0 rounded-2xl shadow-md hover:shadow-xl transition-all duration-300">
      <Link
        href={brand.link || '#'}
        className="block h-16 relative rounded-lg transition-all duration-300 hover:scale-105 hover:shadow-xl"
      >
        <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0">
          <Image
            src={src}
            alt={brand.name || 'Brand logo'}
            className={`object-contain rounded-lg`}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
            style={imgStyle}
          />
        </div>
      </Link>
    </div>
  );
});
BrandItem.displayName = 'BrandItem';

const BrandSlider: React.FC<BrandSliderProps> = ({ title, BrandLogo: brands = [] }) => {
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, align: 'center', direction: 'rtl', slidesToScroll: 1, skipSnaps: false },
    [Autoplay({ delay: 3000, stopOnInteraction: false })]
  );

  const [upgradeMap, setUpgradeMap] = useState<Record<string | number, number>>({});

  const triggerUpgrade = useCallback((indices: number[]) => {
    setUpgradeMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const idx of indices) {
        const id = brands[idx]?.id;
        if (id != null) {
          next[id] = (next[id] || 0) + 1;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [brands]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSlidesInView = () => triggerUpgrade(emblaApi.slidesInView());
    emblaApi.on('slidesInView', onSlidesInView);
    emblaApi.on('reInit', onSlidesInView);
    onSlidesInView();
    return () => {
      emblaApi.off('slidesInView', onSlidesInView);
      emblaApi.off('reInit', onSlidesInView);
    };
  }, [emblaApi, triggerUpgrade]);

  if (!brands || brands.length === 0) return null;

  return (
    <section className="py-6 bg-white rounded-3xl shadow-md hover:shadow-xl transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-gray-800 text-center mb-8">{title}</h2>
        <div className="embla overflow-hidden rounded-3xl" ref={emblaRef}>
          <div className="embla__container flex gap-0">
            {brands.map((brand) => (
              <BrandItem key={brand.id} brand={brand} upgradeTrigger={upgradeMap[brand.id]} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default React.memo(BrandSlider);
