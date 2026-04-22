import React, { useState, useEffect, memo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { getStrapiMediaUrl } from '@/lib/strapi';

// ============================================================================
// Types
// ============================================================================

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
  image?: StrapiImage | StrapiImage[] | null;
}

interface CategoryShowcaseProps {
  title?: string;
  categories: CategoryItem[];
  fallbackImage?: string;
}

// ============================================================================
// Helper Components
// ============================================================================

const SkeletonLoader: React.FC = () => (
  <div className="flex-shrink-0 w-32">
    <div className="animate-pulse">
      <div className="w-32 h-32 rounded-lg bg-gray-200 dark:bg-gray-800" />
      <div className="mt-2 h-4 w-24 mx-auto rounded bg-gray-200 dark:bg-gray-800" />
    </div>
  </div>
);

// ============================================================================
// Main Component
// ============================================================================

const CategoryShowcase: React.FC<CategoryShowcaseProps> = ({
  title,
  categories,
  fallbackImage,
}) => {
  const [isLoading, setIsLoading] = useState(true);

  // Simulated short loading state to display skeleton UI
  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  if (!categories?.length) {
    return null;
  }

  return (
    <section
      className="py-4"
      aria-labelledby={title ? 'category-title' : undefined}
    >
      <div className="mx-auto max-w-[1700px] px-4 sm:px-6 lg:px-8 "> 
        {title && (
          <header className="mb-6">
            <h2
              id="category-title"
              className="text-xl font-semibold text-gray-900 dark:text-gray-100"
            >
              {title}
            </h2>
          </header>
        )}

        <div className="relative">
          <div className="overflow-x-auto scrollbar-hide -mx-2 px-2">
            <div className="flex gap-6 py-2">
              {isLoading
                ? Array.from({ length: Math.min(categories.length, 8) }).map(
                    (_, index) => <SkeletonLoader key={index} />
                  )
                : categories.map((category) => {
                    let imageObj: StrapiImage | null = null;

                    // Handle both single image and image array responses from Strapi
                    if (Array.isArray(category.image) && category.image.length > 0) {
                      imageObj = category.image[0];
                    } else if (category.image && !Array.isArray(category.image)) {
                      imageObj = category.image as StrapiImage;
                    }

                    const rawUrl = imageObj?.url || fallbackImage;
                    if (!rawUrl) return null;

                    const finalSrc = getStrapiMediaUrl(rawUrl);
                    const altText = imageObj?.alternativeText || category.title;

                    return (
                      <Link
                        key={category.id}
                        href={category.link || '/'}
                        aria-label={`View category ${category.title}`}
                        className="group flex-shrink-0 w-32 focus:outline-none focus:ring-2 focus:ring-purple-500 dark:focus:ring-purple-400 rounded-lg"
                      >
                        <div className="relative w-32 h-32 rounded-lg overflow-hidden bg-gray-100 dark:bg-[#101015] border border-gray-300 dark:border-purple-400/30 group-hover:border-purple-500 dark:group-hover:border-purple-400 transition-all duration-200 group-hover:shadow-lg">
                          <Image
                            src={finalSrc}
                            alt={altText}
                            fill
                            sizes="128px"
                            className="object-cover group-hover:scale-110 transition-transform duration-300"
                            loading="lazy"
                            priority={false}
                          />
                        </div>

                        <div className="mt-2 rounded-md  border-gray-300/70 dark:border-white/15 bg-gray-50/70 dark:bg-white/5 backdrop-bur-md border-b-2 dark:border-purple-500">
                          <p className="p-2 text-sm font-medium text-gray-900 dark:text-gray-100 text-center line-clamp-2 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors duration-200">
                            {category.title}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        /* Hide scrollbar for horizontal category slider */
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
