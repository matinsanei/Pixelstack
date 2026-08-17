// src/app/(main)/product/[productSlug]/components/GallerySkeleton.tsx
import React from "react";

const GallerySkeleton: React.FC = () => (
  // Heights must EXACTLY match the mounted gallery container
  // (ProductImageGallery main: min-h-[300px] sm:min-h-[400px] lg:h-[600px],
  // thumbnails: w-16 h-16 sm:w-20 sm:h-20, wrapper gap-4). Previously aspect-square
  // was ~24–78px taller on mobile → CLS when the gallery swapped in.
  <div className="space-y-4">
    <div className="min-h-[300px] sm:min-h-[400px] lg:h-[600px] bg-gray-100 dark:bg-[#1e1e27] rounded-2xl animate-pulse" />
    <div className="flex gap-2">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-100 dark:bg-[#1e1e27] rounded-lg animate-pulse" />
      ))}
    </div>
  </div>
);

export default GallerySkeleton;