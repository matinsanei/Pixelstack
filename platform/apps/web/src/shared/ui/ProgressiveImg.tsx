'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Image, { ImageProps } from 'next/image';
import {
  StrapiMedia,
  QualityLevel,
  getQualityUrl,
  walkQualityLadder,
  LADDER_IN_VIEW,
  LADDER_OUT_OF_VIEW,
  getCappedLadder,
} from '@/lib/progressive-image';

// ─────────────────────────────────────────────────────────────────────────────
// useProgressiveImage
//
// LOD logic (game-engine style):
//   - Out of viewport  → thumbnail only
//   - Enters viewport  → full ladder: thumbnail → small → medium → large → original
//   - priority=true    → full ladder immediately on mount
//
// No CSS filter:blur — uses opacity fade instead (zero GPU recomposition cost).
// The quality ladder itself provides smooth visual improvement.
// ─────────────────────────────────────────────────────────────────────────────
export function useProgressiveImage(
  media: StrapiMedia | null | undefined,
  { priority = false, rootMargin = '200px', maxQuality = 'original' as QualityLevel } = {}
) {
  const mediaUrl = media?.url ?? null;
  const hasFormats = !!(media?.formats && Object.keys(media.formats).length > 0);

  // Priority images: load final quality directly (1 request, not 4)
  const [src, setSrc] = useState<string>(() => {
    if (!mediaUrl) return '/fallback.jpg';
    if (!hasFormats) return mediaUrl;
    if (priority) {
      const targetQuality = maxQuality === 'original' ? 'large' : maxQuality;
      return getQualityUrl(media!, targetQuality);
    }
    return getQualityUrl(media!, 'thumbnail');
  });
  const [isFullQuality, setIsFullQuality] = useState<boolean>(() =>
    !mediaUrl || !hasFormats ? true : priority ? true : false
  );

  const mediaRef = useRef(media);
  useEffect(() => { mediaRef.current = media; }, [media]);

  const cancelRef = useRef<(() => void) | null>(null);
  const fullStarted = useRef(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const mountedRef = useRef(false);
  const maxQualityRef = useRef(maxQuality);
  useEffect(() => { maxQualityRef.current = maxQuality; }, [maxQuality]);

  const startFullLadder = useCallback(() => {
    if (fullStarted.current || !mediaRef.current) return;
    fullStarted.current = true;
    cancelRef.current?.();

    const ladder = maxQualityRef.current === 'original'
      ? LADDER_IN_VIEW
      : getCappedLadder(maxQualityRef.current);

    cancelRef.current = walkQualityLadder(
      mediaRef.current,
      ladder,
      (url) => {
        setSrc(url);
      },
      80,
      () => {
        setIsFullQuality(true);
      }
    );
  }, []);

  const forceUpgrade = useCallback(() => {
    if (fullStarted.current) return;
    startFullLadder();
  }, [startFullLadder]);

  useEffect(() => {
    if (mountedRef.current) {
      cancelRef.current?.();
      observerRef.current?.disconnect();
      fullStarted.current = false;
    }
    mountedRef.current = true;

    if (!mediaUrl) return;

    if (!hasFormats) {
      setSrc(mediaUrl);
      setIsFullQuality(true);
      return;
    }

    setIsFullQuality(false);

    if (priority) {
      // Priority: load final quality directly, no progressive ladder
      const targetQuality = maxQualityRef.current === 'original' ? 'large' : maxQualityRef.current;
      setSrc(getQualityUrl(mediaRef.current!, targetQuality));
      setIsFullQuality(true);
      return;
    }

    cancelRef.current = walkQualityLadder(
      mediaRef.current!,
      LADDER_OUT_OF_VIEW,
      (url) => setSrc(url)
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaUrl, priority]);

  useEffect(() => {
    return () => {
      cancelRef.current?.();
      observerRef.current?.disconnect();
    };
  }, []);

  const setRef = useCallback(
    (el: Element | null) => {
      observerRef.current?.disconnect();
      if (!el || priority) return;

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            startFullLadder();
            observer.disconnect();
          }
        },
        { rootMargin }
      );
      observer.observe(el);
      observerRef.current = observer;
    },
    [priority, rootMargin, startFullLadder]
  );

  const imgStyle: React.CSSProperties = useMemo(() => ({
    opacity: isFullQuality ? 1 : 0.92,
    transition: 'opacity 0.4s ease-out',
  }), [isFullQuality]);

  return { src, isFullQuality, setRef, imgStyle, forceUpgrade };
}

// ─────────────────────────────────────────────────────────────────────────────
// ProgressiveImg — drop-in next/image wrapper
// ─────────────────────────────────────────────────────────────────────────────
interface ProgressiveImgProps extends Omit<ImageProps, 'src' | 'placeholder' | 'blurDataURL'> {
  media: StrapiMedia | null | undefined;
  priority?: boolean;
  rootMargin?: string;
  loadingClassName?: string;
}

const ProgressiveImg: React.FC<ProgressiveImgProps> = ({
  media,
  priority = false,
  rootMargin = '200px',
  className = '',
  alt = '',
  ...rest
}) => {
  const { src, setRef, imgStyle } = useProgressiveImage(media, { priority, rootMargin });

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
