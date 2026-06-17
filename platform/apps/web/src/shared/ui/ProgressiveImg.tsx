'use client';

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import Image, { ImageProps } from 'next/image';
import {
  StrapiMedia,
  getQualityUrl,
  walkQualityLadder,
  LADDER_IN_VIEW,
  LADDER_OUT_OF_VIEW,
} from '@/lib/progressive-image';

// ─────────────────────────────────────────────────────────────────────────────
// useProgressiveImage
//
// LOD logic (game-engine style):
//   - Out of viewport  → thumbnail only
//   - Enters viewport  → full ladder: thumbnail → small → medium → large → original
//   - priority=true    → full ladder immediately on mount
//
// KEY FIX: dependencies are mediaUrl strings, not the media object itself.
// This prevents re-running the effect when the caller creates a new object
// literal on every render (e.g. `{ url: media.url, formats: media.formats }`).
// ─────────────────────────────────────────────────────────────────────────────
export function useProgressiveImage(
  media: StrapiMedia | null | undefined,
  { priority = false, rootMargin = '200px' } = {}
) {
  // Stable primitive keys — won't cause effect re-runs on identity change
  const mediaUrl = media?.url ?? null;
  const hasFormats = !!(media?.formats && Object.keys(media.formats).length > 0);

  const [src, setSrc] = useState<string>(() =>
    mediaUrl ? getQualityUrl(media!, 'thumbnail') : '/fallback.jpg'
  );
  const [isFullQuality, setIsFullQuality] = useState<boolean>(!mediaUrl || !hasFormats);

  // Keep latest media ref so callbacks always see current data without
  // being in dependency arrays
  const mediaRef = useRef(media);
  useEffect(() => { mediaRef.current = media; }, [media]);

  const cancelRef = useRef<(() => void) | null>(null);
  const fullStarted = useRef(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const startFullLadder = useCallback(() => {
    if (fullStarted.current || !mediaRef.current) return;
    fullStarted.current = true;
    cancelRef.current?.();

    const originalUrl = getQualityUrl(mediaRef.current, 'original');

    cancelRef.current = walkQualityLadder(
      mediaRef.current,
      LADDER_IN_VIEW,
      (url, quality) => {
        setSrc(url);
        if (quality === 'original' || quality === 'large' || url === originalUrl) {
          setIsFullQuality(true);
        }
      }
    );
  }, []); // no deps — reads from ref

  // Run when the actual URL changes (not on every object re-creation)
  useEffect(() => {
    cancelRef.current?.();
    observerRef.current?.disconnect();
    fullStarted.current = false;

    if (!mediaUrl) return;

    if (!hasFormats) {
      // No Strapi formats — the raw URL is already full quality
      setSrc(mediaUrl);
      setIsFullQuality(true);
      return;
    }

    setIsFullQuality(false);

    if (priority) {
      setSrc(getQualityUrl(mediaRef.current!, 'thumbnail'));
      startFullLadder();
      return;
    }

    // Show thumbnail, wait for IntersectionObserver
    cancelRef.current = walkQualityLadder(
      mediaRef.current!,
      LADDER_OUT_OF_VIEW,
      (url) => setSrc(url)
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaUrl, priority]); // ← stable primitives only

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
    filter: isFullQuality ? 'blur(0px)' : 'blur(4px)',
    opacity: isFullQuality ? 1 : 0.9,
    transition: 'filter 0.7s ease-in-out, opacity 0.7s ease-in-out',
  }), [isFullQuality]);

  return { src, isFullQuality, setRef, imgStyle };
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
