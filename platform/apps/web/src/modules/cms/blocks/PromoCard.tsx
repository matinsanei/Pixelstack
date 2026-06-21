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
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
    maxQuality: 'medium',
  });

  return (
    <div className="group relative bg-white/80 backdrop-blur-sm rounded-2xl shadow-md hover:shadow-xl overflow-hidden h-full transition-all duration-300 hover:-translate-y-1 hover:scale-[1.02]">
      <Link href={card.link || '#'} className="h-full flex flex-col rounded-2xl">
        <div className="relative flex-grow rounded-2xl overflow-hidden min-h-[200px]">
          <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0">
            <Image
              src={src}
              alt={card.title || 'Promo Image'}
              className={`object-cover rounded-2xl transition-all duration-700`}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              fetchPriority="low"
              style={imgStyle}
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent rounded-2xl" />
        </div>

        <div className="p-4 bg-white/60 rounded-b-2xl">
          {card.tag && (
            <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-1 rounded-full shadow-md">
              {card.tag}
            </span>
          )}
          <h3 className="text-lg font-semibold text-gray-800 mt-2">{card.title}</h3>
          {card.subtitle && <p className="text-sm text-gray-600">{card.subtitle}</p>}
        </div>

        <div className="absolute top-3 right-3 text-white opacity-70 group-hover:opacity-100 transition-opacity">
          <FiArrowRight size={20} />
        </div>
      </Link>
    </div>
  );
};

export default React.memo(PromoCard);
