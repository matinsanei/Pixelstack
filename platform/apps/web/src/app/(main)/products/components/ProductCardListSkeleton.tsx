import React from 'react';

const ProductCardListSkeleton: React.FC = () => {
  return (
    <div className="flex flex-col h-full w-full bg-white rounded-xl overflow-hidden animate-pulse dark:bg-gray-900">
      {/* Image Skeleton */}
      <div className="relative w-full aspect-square min-h-[240px] max-h-[340px] bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-800 dark:to-gray-700">
        {/* Badges Skeleton */}
        <div className="absolute top-3 left-3 flex flex-col gap-2">
          <div className="h-7 w-16 bg-gray-300/50 dark:bg-gray-600/50 rounded-lg"></div>
        </div>
        <div className="absolute top-3 right-3">
          <div className="h-9 w-9 bg-gray-300/50 dark:bg-gray-600/50 rounded-xl"></div>
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="flex flex-col flex-grow p-4 bg-white dark:bg-gray-900">
        {/* Title Skeleton */}
        <div className="space-y-2 mb-3">
          <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-full"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-800 rounded w-3/4"></div>
        </div>

        {/* Price & Rating Skeleton */}
        <div className="mt-auto">
          <div className="flex items-end justify-between gap-3 mb-3">
            {/* Price Skeleton */}
            <div className="flex flex-col gap-1">
              <div className="h-3 bg-gray-200 dark:bg-gray-800 rounded w-16"></div>
              <div className="h-6 bg-gray-200 dark:bg-gray-800 rounded w-24"></div>
            </div>

            {/* Rating Skeleton */}
            <div className="h-7 w-14 bg-gray-200 dark:bg-gray-800 rounded-lg"></div>
          </div>

          {/* Quick View Button Skeleton */}
          <div className="h-10 bg-gray-200 dark:bg-gray-800 rounded-lg w-full"></div>
        </div>
      </div>
    </div>
  );
};

export default ProductCardListSkeleton;