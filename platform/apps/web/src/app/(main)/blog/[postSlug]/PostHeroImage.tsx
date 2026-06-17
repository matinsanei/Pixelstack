'use client';

import React, { memo } from 'react';
import Image from 'next/image';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

const PostHeroImage: React.FC<{ src: string; alt: string }> = memo(({ src, alt }) => {
  const media: StrapiMedia | null = src ? { url: src } : null;
  const { src: imgSrc, setRef, imgStyle } = useProgressiveImage(media, {
    priority: true,
    rootMargin: '0px',
  });

  return (
    <div ref={setRef as React.RefCallback<HTMLDivElement>} className="relative w-full h-[55vh] max-h-[560px] overflow-hidden">
      <Image
        src={imgSrc}
        alt={alt}
        fill
        priority
        className="object-cover"
        sizes="100vw"
        style={imgStyle}
      />
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent" />
    </div>
  );
});
PostHeroImage.displayName = 'PostHeroImage';

export default PostHeroImage;
