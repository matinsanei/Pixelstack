import React, { useState, useEffect, memo } from 'react';
import Image from 'next/image';
import Link from 'next/link';

// Utility function for Strapi media URL
const getStrapiMedia = (url: string): string => {
  const STRAPI_URL = process.env.NEXT_PUBLIC_STRAPI_URL || 'http://strapi:1337';
  return url.startsWith('http') ? url : `${STRAPI_URL}${url}`;
};

interface StrapiImage {
  id: number;
  url: string;
  alternativeText?: string | null;
  name: string;
}

interface CategoryItem {
  id: number;
  title: string;
  link: string;
  image?: StrapiImage | null;
}

interface CategoryShowcaseProps {
  title?: string;
  categories: CategoryItem[];
  fallbackImage?: string;
}

const SkeletonLoader: React.FC<{ width?: string; height?: string }> = ({ width = 'w-28', height = 'h-28' }) => (
  <div className={`animate-pulse flex-shrink-0 ${width} ${height} rounded-2xl bg-gray-300 flex flex-col items-center justify-center`}>
    <div className="w-full h-full bg-gray-400 rounded-2xl" />
  </div>
);

const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({ title, categories, fallbackImage }) => {
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  if (!categories?.length) {
    return (
      <section className="bg-transparent py-6">
        <div className="mx-auto max-w-7xl px-4 text-center">
          <p className="text-gray-900 font-medium">هیچ دسته‌بندی‌ای یافت نشد.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-transparent pt-2" aria-labelledby={title ? 'category-title' : undefined}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {title && (
          <header className="mb-5">
            <h2 id="category-title" className="text-lg font-bold text-gray-900">
              {title}
            </h2>
          </header>
        )}
        <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2">
          {isLoading
            ? Array.from({ length: categories.length }).map((_, index) => (
                <SkeletonLoader key={index} />
              ))
            : categories.map((category) => {
                const imageUrl = category.image?.url || fallbackImage;
                if (!imageUrl) return null;

                return (
                  <Link
                    key={category.id}
                    href={category.link || '/'}
                    aria-label={`مشاهده دسته‌بندی ${category.title}`}
                    className="flex-shrink-0 w-28 h-28 rounded-2xl bg-gray-100 shadow-sm relative overflow-hidden hover:shadow-md hover:scale-105 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <Image
                      src={getStrapiMedia(imageUrl)}
                      alt={category.image?.alternativeText || category.title}
                      fill
                      sizes="112px"
                      className="object-cover"
                      loading="lazy"
                      priority={false}
                    />
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                      <span className="text-xs font-medium text-white text-center line-clamp-2">
                        {category.title}
                      </span>
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>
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

export default memo(CategoryShowcase);