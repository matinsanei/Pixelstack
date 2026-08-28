"use client";

import React, { memo } from "react";
import SmartImage from "@/shared/ui/SmartImage";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

const PLACEHOLDER = "/images/placeholder-v4.webp";
const FALLBACK = PLACEHOLDER;

type ImageType = string | { url?: string; src?: string } | null | undefined;

function getImageUrl(img: ImageType): string {
  if (!img) return FALLBACK;
  if (typeof img === "string") return img;
  const maybe = img as { url?: string; src?: string };
  return maybe.url ?? maybe.src ?? FALLBACK;
}

interface ProductImageGalleryProps {
  images?: ImageType[];
  productName?: string;
  onImageClick?: (index: number) => void; // NEW: برای باز کردن لایت‌باکس
}

function ProductImageGallery({
  images = [],
  productName = "Product",
  onImageClick,
}: ProductImageGalleryProps) {
  const t = useTranslations("product");
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const imageList = images.length > 0 ? images : [FALLBACK];
  const currentImage = getImageUrl(imageList[selectedIndex]);

  const handleMainImageClick = () => {
    if (onImageClick) onImageClick(selectedIndex);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4">
      {/* Thumbnails */}
      <div className="order-2 lg:order-1 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:max-h-[600px] p-1 lg:pb-0">
        {imageList.map((img, idx) => (
          <button
            key={idx}
            onClick={() => setSelectedIndex(idx)}
            className={`flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-lg border-2 transition-all ${
              selectedIndex === idx
                ? "border-purple-500 ring-2 ring-purple-500/30 dark:border-purple-400"
                : "border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20"
            }`}
          >
            <SmartImage
              src={getImageUrl(img)}
              alt={`${productName} thumbnail ${idx + 1}`}
              width={80}
              height={80}
              className="w-full h-full object-cover rounded-md"
            />
          </button>
        ))}
      </div>

      {/* Main Image with click to open lightbox */}
      <div
        className="order-1 lg:order-2 flex-1 relative min-h-[300px] sm:min-h-[400px] lg:h-[600px] bg-gray-50 dark:bg-[#101015] rounded-2xl overflow-hidden cursor-pointer group"
        onClick={handleMainImageClick}
      >
        <SmartImage
          src={currentImage}
          alt={productName}
          fill
          className="object-contain p-4 transition-transform duration-300 group-hover:scale-105"
          priority
          fetchPriority="high"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 80vw, 600px"
        />

        {/* Navigation arrows */}
        {imageList.length > 1 && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIndex((prev) => (prev > 0 ? prev - 1 : imageList.length - 1));
              }}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 dark:bg-[#141419]/80 backdrop-blur shadow-lg flex items-center justify-center hover:bg-white dark:hover:bg-[#1e1e27] transition-all"
              aria-label={t('previousImage')}
            >
              <Icon name="ChevronLeft" size={20} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIndex((prev) => (prev < imageList.length - 1 ? prev + 1 : 0));
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 dark:bg-[#141419]/80 backdrop-blur shadow-lg flex items-center justify-center hover:bg-white dark:hover:bg-[#1e1e27] transition-all"
              aria-label={t('nextImage')}
            >
              <Icon name="ChevronRight" size={20} />
            </button>
          </>
        )}

        {/* Image counter */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-black/60 dark:bg-black/70 text-white text-xs sm:text-sm rounded-full backdrop-blur-sm">
          {selectedIndex + 1} / {imageList.length}
        </div>

        {/* Hint overlay on hover */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/10 dark:group-hover:bg-white/5 transition-all pointer-events-none">
          <Icon name="Maximize2" size={24} className="text-white/70 opacity-0 group-hover:opacity-100 transition" />
        </div>
      </div>
    </div>
  );
}

export default memo(ProductImageGallery);