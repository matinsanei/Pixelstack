'use client';

/**
 * Progressive Image Service
 *
 * Game-engine inspired: elements in the viewport get high-quality textures,
 * elements outside get the lowest quality (thumbnail) — exactly like LOD
 * (Level of Detail) in 3D engines.
 *
 * Quality ladder: thumbnail → small → medium → large → original
 *
 * Usage:
 *   const { src, isLoaded, quality } = useProgressiveImage({ media, inView, priority });
 */

export type QualityLevel = 'thumbnail' | 'small' | 'medium' | 'large' | 'original';

/** All quality levels in order */
const ALL_LEVELS: QualityLevel[] = ['thumbnail', 'small', 'medium', 'large', 'original'];

export interface StrapiMedia {
  url: string;
  alternativeText?: string | null;
  formats?: {
    thumbnail?: { url: string; width?: number; height?: number };
    small?: { url: string; width?: number; height?: number };
    medium?: { url: string; width?: number; height?: number };
    large?: { url: string; width?: number; height?: number };
  };
  width?: number;
  height?: number;
}

/** Extract URL for a given quality level from a Strapi media object */
export function getQualityUrl(
  media: StrapiMedia | null | undefined,
  quality: QualityLevel
): string {
  if (!media) return '/images/placeholder-v4.webp';
  if (quality !== 'original' && media.formats?.[quality]?.url) {
    return media.formats[quality]!.url;
  }
  return media.url || '/images/placeholder-v4.webp';
}

/** The full quality ladder: out-of-view gets thumbnail only */
export const LADDER_IN_VIEW: QualityLevel[] = ['thumbnail', 'small', 'medium', 'large', 'original'];
export const LADDER_OUT_OF_VIEW: QualityLevel[] = ['thumbnail'];

/**
 * Get quality ladder capped at a maximum level.
 * Prevents loading unnecessarily large images (e.g., original 2559x1439 for a 412x232 display).
 */
export function getCappedLadder(maxQuality: QualityLevel): QualityLevel[] {
  const maxIdx = ALL_LEVELS.indexOf(maxQuality);
  return ALL_LEVELS.slice(0, maxIdx + 1);
}

/**
 * Walk the quality ladder, loading each level in sequence.
 * Calls onStep(url, quality, stepIndex, totalSteps) after each level loads.
 * Calls onDone() when the ladder finishes (or is cancelled mid-way).
 * Returns a cancel function.
 */
export function walkQualityLadder(
  media: StrapiMedia,
  ladder: QualityLevel[],
  onStep: (url: string, quality: QualityLevel, stepIndex: number, totalSteps: number) => void,
  delayMs = 80,
  onDone?: () => void,
): () => void {
  let cancelled = false;
  let idx = 0;

  const loadNext = () => {
    if (cancelled || idx >= ladder.length) {
      if (!cancelled && onDone) onDone();
      return;
    }

    const quality = ladder[idx];
    const url = getQualityUrl(media, quality);
    const img = new window.Image();

    img.onload = () => {
      if (cancelled) return;
      onStep(url, quality, idx, ladder.length);
      idx++;
      if (idx < ladder.length) {
        setTimeout(loadNext, delayMs);
      } else {
        if (onDone) onDone();
      }
    };

    img.onerror = () => {
      if (cancelled) return;
      idx++;
      loadNext(); // skip broken quality, try next
    };

    img.src = url;
  };

  loadNext();
  return () => { cancelled = true; };
}
