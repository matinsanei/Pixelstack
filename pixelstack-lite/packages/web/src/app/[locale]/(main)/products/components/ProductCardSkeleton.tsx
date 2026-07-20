import React from 'react';

const ProductCardSkeleton = () => (
  <div className="flex flex-col h-full w-full bg-white dark:bg-[#16161a] rounded-2xl overflow-hidden border border-gray-100 dark:border-white/[0.04]">
    {/* Image Skeleton */}
    <div className="relative w-full aspect-[4/5] min-h-[240px] max-h-[340px] bg-gray-100 dark:bg-[#1a1a1f] overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-gray-100 via-gray-50 to-gray-100 dark:from-[#1a1a1f] dark:via-[#222228] dark:to-[#1a1a1f] animate-shimmer" />
      <div className="absolute top-3 left-3">
        <div className="h-5 w-12 bg-gray-200/60 dark:bg-white/[0.06] rounded-md" />
      </div>
      <div className="absolute top-3 right-3">
        <div className="h-8 w-8 bg-gray-200/60 dark:bg-white/[0.06] rounded-full" />
      </div>
    </div>

    {/* Content Skeleton */}
    <div className="flex flex-col flex-grow p-4 sm:p-5">
      {/* Title Skeleton */}
      <div className="space-y-2 mb-3">
        <div className="h-3.5 bg-gray-100 dark:bg-white/[0.06] rounded-md w-full" />
        <div className="h-3.5 bg-gray-100 dark:bg-white/[0.06] rounded-md w-2/3" />
      </div>

      {/* Price & Rating Skeleton */}
      <div className="mt-auto pt-2">
        <div className="flex items-end justify-between">
          <div className="flex flex-col gap-1.5">
            <div className="h-5 bg-gray-100 dark:bg-white/[0.06] rounded-md w-20" />
          </div>
          <div className="flex items-center gap-1">
            <div className="h-3 w-3 bg-gray-100 dark:bg-white/[0.06] rounded-full" />
            <div className="h-3 w-6 bg-gray-100 dark:bg-white/[0.06] rounded-md" />
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default ProductCardSkeleton;
