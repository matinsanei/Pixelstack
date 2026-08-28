'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Image, { ImageProps } from 'next/image';
import {
  StrapiMedia,
  QualityLevel,
  getQualityUrl,
} from '@/lib/progressive-image';

export function useProgressiveImage(
  media: StrapiMedia | null | undefined,
  { priority = false, rootMargin = '200px', maxQuality = 'medium' as QualityLevel } = {}
) {
  const mediaUrl = media?.url ?? null;
  const hasFormats = !!(media?.formats && Object.keys(media.formats).length > 0);

  const [src, setSrc] = useState<string>(() => {
    if (!mediaUrl) return '/images/placeholder-v4.webp';
    if (!hasFormats) return mediaUrl;
    return getQualityUrl(media!, maxQuality);
  });

  const mediaRef = useRef(media);
  const maxQualityRef = useRef(maxQuality);

  useEffect(() => { mediaRef.current = media; }, [media]);
  useEffect(() => { maxQualityRef.current = maxQuality; }, [maxQuality]);

  const setRef = useCallback((el: Element | null) => {
    // No-op for now - just used to attach ref
  }, []);

  const imgStyle: React.CSSProperties = useMemo(() => ({
    opacity: 1,
  }), []);

  return { src, isFullQuality: true, setRef, imgStyle, forceUpgrade: () => {} };
}

interface ProgressiveImgProps extends Omit<ImageProps, 'src' | 'placeholder' | 'blurDataURL'> {
  media: StrapiMedia | null | undefined;
  priority?: boolean;
  rootMargin?: string;
  maxQuality?: QualityLevel;
}

const ProgressiveImg: React.FC<ProgressiveImgProps> = ({
  media,
  priority = false,
  rootMargin = '200px',
  maxQuality = 'medium',
  className = '',
  alt = '',
  ...rest
}) => {
  const { src, setRef, imgStyle } = useProgressiveImage(media, { priority, rootMargin, maxQuality });

  return (
    <div ref={setRef as React.RefCallback<HTMLDivElement>} className="relative w-full h-full">
      <Image
        src={src}
        alt={alt}
        style={imgStyle}
        className={className}
        priority={priority}
        {...rest}
      />
    </div>
  );
};

export default ProgressiveImg;
