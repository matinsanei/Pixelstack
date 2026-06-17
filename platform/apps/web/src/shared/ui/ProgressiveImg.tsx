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
// Blur progressively decreases as each quality step loads (not binary).
// isFullQuality is guaranteed true once the ladder completes.
// ─────────────────────────────────────────────────────────────────────────────
export function useProgressiveImage(
  media: StrapiMedia | null | undefined,
  { priority = false, rootMargin = '200px' } = {}
) {
  const mediaUrl = media?.url ?? null;
  const hasFormats = !!(media?.formats && Object.keys(media.formats).length > 0);

  const [src, setSrc] = useState<string>(() =>
    mediaUrl ? getQualityUrl(media!, priority ? 'small' : 'thumbnail') : '/fallback.jpg'
  );
  const [blurLevel, setBlurLevel] = useState<number>(() =>
    !mediaUrl || !hasFormats ? 0 : priority ? 1 : 4
  );

  const mediaRef = useRef(media);
  useEffect(() => { mediaRef.current = media; }, [media]);

  const cancelRef = useRef<(() => void) | null>(null);
  const fullStarted = useRef(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const mountedRef = useRef(false);

  const startFullLadder = useCallback(() => {
    if (fullStarted.current || !mediaRef.current) return;
    fullStarted.current = true;
    cancelRef.current?.();

    cancelRef.current = walkQualityLadder(
      mediaRef.current,
      LADDER_IN_VIEW,
      (url, _quality, stepIndex, totalSteps) => {
        setSrc(url);
        const remaining = totalSteps - stepIndex - 1;
        setBlurLevel(Math.min(remaining, 4));
      },
      80,
      () => {
        setBlurLevel(0);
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
      setBlurLevel(0);
      return;
    }

    setBlurLevel(4);

    if (priority) {
      setSrc(getQualityUrl(mediaRef.current!, 'thumbnail'));
      startFullLadder();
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

  const isFullQuality = blurLevel === 0;

  const imgStyle: React.CSSProperties = useMemo(() => ({
    filter: `blur(${blurLevel}px)`,
    opacity: blurLevel === 0 ? 1 : 0.92,
    transition: 'filter 0.6s ease-out, opacity 0.6s ease-out',
  }), [blurLevel]);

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
