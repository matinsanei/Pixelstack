import React from 'react';

const ProductCardListSkeleton: React.FC = () => {
  return (
    <div className="flex w-full bg-white dark:bg-[#16161a] rounded-2xl overflow-hidden border border-gray-100 dark:border-white/[0.04]">
      {/* Image Skeleton */}
      <div className="relative w-1/3 sm:w-1/4 md:w-1/5 flex-shrink-0 aspect-square bg-gray-100 dark:bg-[#1a1a1f] overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-gray-100 via-gray-50 to-gray-100 dark:from-[#1a1a1f] dark:via-[#222228] dark:to-[#1a1a1f] animate-shimmer" />
        <div className="absolute top-2 left-2">
          <div className="h-4 w-10 bg-gray-200/60 dark:bg-white/[0.06] rounded-md" />
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="flex flex-col flex-grow p-4 sm:p-5 justify-between min-w-0">
        <div>
          {/* Title Skeleton */}
          <div className="space-y-2 mb-3">
            <div className="h-4 bg-gray-100 dark:bg-white/[0.06] rounded-md w-3/4" />
            <div className="h-3 bg-gray-100 dark:bg-white/[0.06] rounded-md w-1/2 hidden md:block" />
          </div>
        </div>

        {/* Price & Actions Skeleton */}
        <div className="flex items-end justify-between mt-3">
          <div className="flex flex-col gap-1.5">
            <div className="h-5 bg-gray-100 dark:bg-white/[0.06] rounded-md w-16" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-4 w-8 bg-gray-100 dark:bg-white/[0.06] rounded-md" />
            <div className="h-8 w-8 bg-gray-100 dark:bg-white/[0.06] rounded-full" />
            <div className="h-8 w-8 bg-gray-100 dark:bg-white/[0.06] rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCardListSkeleton;
