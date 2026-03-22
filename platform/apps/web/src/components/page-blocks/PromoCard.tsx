// src/components/blog/PromoCard.tsx

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowRight } from 'react-icons/fi';
import { getStrapiMediaUrl } from '../../lib/strapi';

// -------------------------------------------------------------------------------------------------
// Media Types
// -------------------------------------------------------------------------------------------------

interface MediaObject {
  url: string;
  alternativeText?: string;
}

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

// -------------------------------------------------------------------------------------------------
// Media Helper (Enterprise-safe)
// Centralized in shared utils in production
// -------------------------------------------------------------------------------------------------

const getStrapiMedia = (mediaObject: MediaObject[] | undefined): string => {
  const image = mediaObject?.[0];
  if (!image?.url) return '/fallback/media-placeholder.jpg';

  return (
    getStrapiMediaUrl(image.url) ||
    '/fallback/media-placeholder.jpg'
  );
};

// -------------------------------------------------------------------------------------------------
// PromoCard Component
// -------------------------------------------------------------------------------------------------

const PromoCard: React.FC<PromoCardProps> = ({ card }) => {
  if (!card) return null;

  return (
    <div className="group relative bg-white/80 backdrop-blur-sm rounded-2xl shadow-md hover:shadow-xl overflow-hidden h-full transition-all duration-300 hover:-translate-y-1 hover:scale-[1.02]">
      <Link href={card.link || '#'} className="block h-full flex flex-col rounded-2xl">
        <div className="relative flex-grow rounded-2xl overflow-hidden">
          <Image
            src={getStrapiMedia(card.image)}
            alt={card.title || 'Promo Image'}
            className="object-cover rounded-2xl"
            fill
            sizes="(max-width: 768px) 100vw,
                   (max-width: 1200px) 50vw,
                   33vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent rounded-2xl" />
        </div>

        <div className="p-4 bg-white/60 rounded-b-2xl">
          {card.tag && (
            <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-1 rounded-full shadow-md transition-all duration-300">
              {card.tag}
            </span>
          )}

          <h3 className="text-lg font-semibold text-gray-800 mt-2">{card.title}</h3>

          {card.subtitle && (
            <p className="text-sm text-gray-600">{card.subtitle}</p>
          )}
        </div>

        <div className="absolute top-3 right-3 text-white opacity-70 group-hover:opacity-100 transition-opacity">
          <FiArrowRight size={20} />
        </div>
      </Link>
    </div>
  );
};

export default PromoCard;