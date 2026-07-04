'use client';

import React from "react";
import Link from "next/link";
import Image from "next/image";
import Button from "@/shared/ui/Button";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";

/**
 * Represents a call-to-action button displayed inside the Hero Banner.
 */
interface HeroBannerButton {
  text: string;
  link: string;
}

/**
 * Props for the HeroBanner component.
 */
interface HeroBannerProps {
  title: string;
  subtitle: string;
  mainImage: string;
  linkedButtons?: HeroBannerButton[];
}

/**
 * HeroBanner Component
 *
 * Displays a full-width hero section with:
 * - Background image
 * - Title and subtitle
 * - Optional call-to-action buttons
 *
 * Designed for homepage marketing sections or campaign banners.
 */
const HeroBanner: React.FC<HeroBannerProps> = ({
  title,
  subtitle,
  mainImage,
  linkedButtons = [],
}) => {
  const media: StrapiMedia | null = mainImage ? { url: mainImage } : null;
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media, { priority: true });

  return (
    <div className="relative h-96 bg-gray-200">
      <div ref={setRef as React.RefCallback<HTMLDivElement>} className="absolute inset-0">
          <Image
            src={src}
            alt={title}
            className={`object-cover transition-all duration-700`}
            fill
            sizes="100vw"
            priority
            fetchPriority="high"
            style={imgStyle}
          />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 p-4 text-center text-white">
        <h1 className="text-3xl font-bold">{title}</h1>

        <p className="mt-2 text-lg text-gray-200">{subtitle}</p>

        <div className="mt-6 flex gap-4">
          {linkedButtons.map((button) => (
            <Button
              key={button.link}
              as={Link}
              href={button.link}
              variant="primary"
            >
              {button.text}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HeroBanner;