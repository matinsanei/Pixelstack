

'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

interface ButtonItem {
  text: string;
  link: string;
}

interface StaticHeroProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  main_image: {
    url: string;
    alternativeText?: string;
  };
  linked_buttons?: ButtonItem[];
}

const StaticHero: React.FC<StaticHeroProps> = ({
  title,
  subtitle,
  eyebrow,
  main_image,
  linked_buttons = [],
}) => {
  const media: StrapiMedia = { url: main_image.url, alternativeText: main_image.alternativeText };
  const { src, setRef, imgStyle } = useProgressiveImage(media, { priority: true });
  const validButtons = linked_buttons.filter((b) => b.text && b.link);

  return (
    <section className="relative w-full min-h-[78svh] sm:min-h-[82svh] flex items-end sm:items-center overflow-hidden bg-sage-core rounded-b-[28px]">
      <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0">
        <Image
          src={src}
          alt={main_image.alternativeText || title}
          fill
          priority
          fetchPriority="high"
          className="object-cover transition-opacity duration-700"
          style={imgStyle}
          sizes="100vw"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-footer-bg/85 via-footer-bg/35 to-footer-bg/10 sm:bg-gradient-to-l sm:from-footer-bg/75 sm:via-footer-bg/30 sm:to-transparent"
          aria-hidden="true"
        />
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pb-12 pt-28 sm:py-20 text-start">
        <div className="max-w-xl">
          {eyebrow && (
            <p className="text-xs sm:text-sm font-medium tracking-normal text-ivory/90 mb-3">
              {eyebrow}
            </p>
          )}
          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold leading-[1.2] rtl:leading-[1.45] rtl:tracking-normal text-ivory mb-4">
            {title}
          </h1>
          <p className="text-sm sm:text-base lg:text-lg leading-[1.7] text-ivory/90 mb-8">
            {subtitle}
          </p>
          {validButtons.length > 0 && (
            <div className="flex flex-wrap items-center gap-5">
              {validButtons.map((button, i) =>
                i === 0 ? (
                  <Link
                    key={i}
                    href={button.link}
                    className="inline-flex items-center justify-center px-7 py-3 rounded-xl bg-sage-cta text-alabaster text-sm sm:text-base font-medium border border-sage-cta hover:bg-moss-ink hover:border-moss-ink transition-[background-color,border-color,transform] duration-150 ease-out enabled:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ivory"
                  >
                    {button.text}
                  </Link>
                ) : (
                  <Link
                    key={i}
                    href={button.link}
                    className="inline-flex items-center py-2 text-sm sm:text-base font-medium text-ivory border-b border-ivory/70 hover:border-ivory transition-colors duration-200"
                  >
                    {button.text}
                  </Link>
                )
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default StaticHero;