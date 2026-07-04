'use client';

/**
 * Shared Embla Carousel hook hub for CMS blocks.
 *
 * WHY THIS EXISTS:
 * Each CMS block is loaded via next/dynamic() → separate JS chunk.
 * If every block imports directly from 'embla-carousel-react' and
 * 'embla-carousel-autoplay', the bundler may include those libraries
 * in multiple chunks instead of a single shared chunk.
 *
 * By routing all carousel imports through this single module, the bundler
 * sees one shared dependency and reliably emits one shared chunk that is
 * downloaded once, regardless of how many carousel blocks appear on the page.
 *
 * USAGE:
 *   import { useAutoCarousel, usePlainCarousel, useSlidesInView } from '@/shared/hooks/useBlockCarousel';
 */

import { useEffect, useRef } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

// ─── Types derived from the hook — no 'embla-carousel' peer dep needed ────────
// Avoids importing from the un-listed peer package, which can silently differ
// between environments (local node_modules vs Docker layer).
type EmblaOptions = NonNullable<Parameters<typeof useEmblaCarousel>[0]>;
type EmblaApi     = ReturnType<typeof useEmblaCarousel>[1];

// ─── Re-exports for blocks that need direct access ───────────────────────────
export { useEmblaCarousel };
export { default as Autoplay } from 'embla-carousel-autoplay';

// ─── Options ─────────────────────────────────────────────────────────────────

export interface AutoCarouselOptions extends EmblaOptions {
  /** Autoplay delay in ms. Default: 3000 */
  delay?: number;
  /** Stop autoplay after user drags. Default: false */
  stopOnInteraction?: boolean;
  /** Pause autoplay while cursor is over the carousel. Default: false */
  stopOnMouseEnter?: boolean;
}

// ─── useAutoCarousel ─────────────────────────────────────────────────────────
/**
 * Embla carousel with Autoplay plugin.
 * Used by: BrandSlider, CategoryGrid, Marquee
 */
export function useAutoCarousel(options: AutoCarouselOptions = {}) {
  const {
    delay = 3000,
    stopOnInteraction = false,
    stopOnMouseEnter = false,
    ...emblaOptions
  } = options;

  return useEmblaCarousel(
    { loop: true, ...emblaOptions },
    [Autoplay({ delay, stopOnInteraction, stopOnMouseEnter })],
  );
}

// ─── usePlainCarousel ────────────────────────────────────────────────────────
/**
 * Embla carousel without Autoplay.
 * Used by: CategoryShowcase
 */
export function usePlainCarousel(options: EmblaOptions = {}) {
  return useEmblaCarousel({ loop: true, ...options });
}

// ─── useSlidesInView ─────────────────────────────────────────────────────────
/**
 * Fires `onInView(indices)` whenever the set of visible slides changes.
 * Used by: BrandSlider, CategoryGrid, CategoryShowcase (progressive image upgrade).
 *
 * Callback-ref pattern: the effect never re-subscribes Embla events on render,
 * but always calls the latest version of the callback.
 */
export function useSlidesInView(
  emblaApi: EmblaApi,
  onInView: (indices: number[]) => void,
) {
  const callbackRef = useRef(onInView);
  useEffect(() => { callbackRef.current = onInView; }, [onInView]);

  useEffect(() => {
    if (!emblaApi) return;
    const handler = () => callbackRef.current(emblaApi.slidesInView());
    emblaApi.on('slidesInView', handler);
    emblaApi.on('reInit', handler);
    handler();
    return () => {
      emblaApi.off('slidesInView', handler);
      emblaApi.off('reInit', handler);
    };
  }, [emblaApi]);
}
