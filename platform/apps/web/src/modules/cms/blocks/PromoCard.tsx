'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowRight } from 'react-icons/fi';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

interface MediaObject extends StrapiMedia {}

interface CardData {
  title: string;
  subtitle?: string;
  link?: string;
  tag?: string;
  image?: MediaObject[];
}

interface PromoCardProps {
  card: CardData;
}

const PromoCard: React.FC<PromoCardProps> = ({ card }) => {
  if (!card) return null;

  const media = card.image?.[0] ?? null;
  const { src, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
    maxQuality: 'medium',
  });

  return (
    <div className="group relative rounded-[24px] p-2 bg-alabaster overflow-hidden h-full border border-hairline transition-colors duration-200">
      <Link href={card.link || '#'} className="h-full flex flex-col text-start">
        <div className="relative flex-grow overflow-hidden rounded-2xl outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 aspect-[4/5] bg-parchment">
          <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0">
            <Image
              src={src}
              alt={card.title || 'Promo Image'}
              className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              fetchPriority="low"
              style={imgStyle}
            />
          </div>
          <div
            className="absolute inset-0 bg-gradient-to-t from-footer-bg/35 via-transparent to-transparent"
            aria-hidden="true"
          />
        </div>

        <div className="pt-3 pb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {card.tag && (
              <span className="text-xs font-medium text-moss-ink">
                {card.tag}
              </span>
            )}
            <h3 className="text-base sm:text-lg font-medium text-forest-ink rtl:tracking-normal mt-1">
              {card.title}
            </h3>
            {card.subtitle && (
              <p className="text-sm text-muted-olive mt-0.5 leading-[1.6]">
                {card.subtitle}
              </p>
            )}
          </div>
          <FiArrowRight
            size={18}
            className="shrink-0 mt-1 text-moss-ink rtl:-scale-x-100 opacity-75 group-hover:opacity-100 transition-opacity"
            aria-hidden="true"
          />
        </div>
      </Link>
    </div>
  );
};

export default PromoCard;
