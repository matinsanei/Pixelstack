// src/components/blog/PromoCard.tsx

import React from 'react';
import Link from 'next/link'; // ✅ استفاده از Link کامپوننت Next.js
import Image from 'next/image';
import { motion } from 'framer-motion';
import { FiArrowRight } from 'react-icons/fi';

// تعریف نوع برای پراپ‌ها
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

// این هلپر را در یک فایل مشترک utils قرار دهید تا همه جا استفاده شود
const getStrapiMedia = (mediaObject: MediaObject[] | undefined): string => {
  const image = mediaObject?.[0];
  if (!image?.url) return '/path/to/fallback-image.jpg';
  // ✅ از متغیرهای محیطی Next.js استفاده می‌کنیم
  const apiUrl = process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://strapi:1337';
  return image.url.startsWith('/') ? `${apiUrl}${image.url}` : image.url;
};

const PromoCard: React.FC<PromoCardProps> = ({ card }) => {
  if (!card) return null;

  return (
    <motion.div
      className="group relative bg-white/80 backdrop-blur-sm rounded-2xl shadow-md hover:shadow-xl overflow-hidden h-full transition-all duration-300"
      whileHover={{ y: -5, scale: 1.02 }}
    >
      <Link href={card.link || '#'} className="block h-full flex flex-col rounded-2xl">
        <div className="relative flex-grow rounded-2xl overflow-hidden">
          <Image
            src={getStrapiMedia(card.image)}
            alt={card.title || 'تصویر تبلیغاتی'}
            className="object-cover rounded-2xl"
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent rounded-2xl"></div>
        </div>
        <div className="p-4 bg-white/60 rounded-b-2xl">
          {card.tag && (
            <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-1 rounded-full shadow-md hover:shadow-xl transition-all duration-300">{card.tag}</span>
          )}
          <h3 className="text-lg font-semibold text-gray-800 mt-2">{card.title}</h3>
          {card.subtitle && <p className="text-sm text-gray-600">{card.subtitle}</p>}
        </div>
        <div className="absolute top-3 right-3 text-white opacity-70 group-hover:opacity-100 transition-opacity">
          <FiArrowRight size={20} />
        </div>
      </Link>
    </motion.div>
  );
};

export default PromoCard;