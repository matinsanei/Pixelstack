"use client";

import React, { useState } from "react";
import Image from "next/image";
import Icon from "@/components/AppIcon";

const FALLBACK = "/no_image.png";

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
}

export default function ProductImageGallery({
  images = [],
  productName = "Product",
}: ProductImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const imageList = images.length > 0 ? images : [FALLBACK];
  const currentImage = getImageUrl(imageList[selectedIndex]);

  return (
    <div className="flex flex-col lg:flex-row gap-4">
      {/* Thumbnails - Vertical on desktop, horizontal on mobile */}
      <div className="order-2 lg:order-1 flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto lg:max-h-[600px] pb-2 lg:pb-0">
        {imageList.map((img, idx) => (
          <button
            key={idx}
            onClick={() => setSelectedIndex(idx)}
            className={`flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-all ${
              selectedIndex === idx
                ? 'border-primary-600 ring-2 ring-primary-100'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <Image
              src={getImageUrl(img)}
              alt={`${productName} thumbnail ${idx + 1}`}
              width={80}
              height={80}
              className="w-full h-full object-cover"
            />
          </button>
        ))}
      </div>

      {/* Main Image */}
      <div className="order-1 lg:order-2 flex-1 relative aspect-square lg:aspect-auto lg:h-[600px] bg-gray-50 rounded-2xl overflow-hidden">
        <Image
          src={currentImage}
          alt={productName}
          fill
          className="object-contain p-4"
          priority
          sizes="(max-width: 1024px) 100vw, 600px"
        />
        
        {/* Navigation Arrows */}
        {imageList.length > 1 && (
          <>
            <button
              onClick={() => setSelectedIndex((prev) => (prev > 0 ? prev - 1 : imageList.length - 1))}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 shadow-lg flex items-center justify-center hover:bg-white transition-all"
            >
              <Icon name="ChevronLeft" size={20} />
            </button>
            <button
              onClick={() => setSelectedIndex((prev) => (prev < imageList.length - 1 ? prev + 1 : 0))}
              className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 shadow-lg flex items-center justify-center hover:bg-white transition-all"
            >
              <Icon name="ChevronRight" size={20} />
            </button>
          </>
        )}

        {/* Image Counter */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-black/60 text-white text-sm rounded-full">
          {selectedIndex + 1} / {imageList.length}
        </div>
      </div>
    </div>
  );
}
