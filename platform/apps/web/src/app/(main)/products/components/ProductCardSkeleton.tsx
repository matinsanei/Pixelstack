import React from 'react';

const ProductCardSkeleton = () => (
  <div className="flex flex-col w-full max-w-[360px] mx-auto bg-white rounded-2xl border border-gray-200 shadow-lg shadow-gray-500/5 overflow-hidden animate-pulse dark:bg-gray-800 dark:border-gray-700">
    <div className="aspect-square w-full bg-gray-200"></div>
    <div className="flex flex-col flex-grow p-7">
      <div className="space-y-3">
        <div className="h-7 bg-gray-200 rounded-md w-full"></div>
        <div className="h-7 bg-gray-200 rounded-md w-3/4"></div>
      </div>
      <div className="mt-auto pt-5">
        <div className="border-t border-gray-200 mb-5"></div>
        <div className="flex items-center justify-between">
          <div className="h-8 bg-gray-200 rounded-md w-28"></div>
          <div className="flex items-center gap-1.5">
            <div className="h-5 bg-gray-200 rounded-md w-8"></div>
            <div className="h-5 w-5 bg-gray-200 rounded-full"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default ProductCardSkeleton;