// src/app/(main)/product/[productSlug]/components/GallerySkeleton.tsx
import React from "react";

const GallerySkeleton: React.FC = () => (
  <div className="space-y-3">
    <div className="aspect-square bg-gray-100 dark:bg-[#1e1e27] rounded-2xl animate-pulse" />
    <div className="flex gap-2">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="w-16 h-16 bg-gray-100 dark:bg-[#1e1e27] rounded-lg animate-pulse" />
      ))}
    </div>
  </div>
);

export default GallerySkeleton;