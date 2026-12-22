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
 * PERFORMANCE OPTIMIZATION FOR 60+ BLOCKS:
 * - Offscreen autoplays are paused using IntersectionObserver so only visible
 *   carousels run timers, eliminating timer starvation and main-thread lag.
 * - Momentum carousels (dragFree: true, containScroll: 'trimSnaps') provide
 *   ultra-smooth touch/drag physics without heavy libraries like Swiper.
 *
 * USAGE:
 *   import { useAutoCarousel, usePlainCarousel, useMomentumCarousel, useSlidesInView } from '@/shared/hooks/useBlockCarousel';
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';

// ─── Types derived from the hook — no 'embla-carousel' peer dep needed ────────
export type EmblaOptions = NonNullable<Parameters<typeof useEmblaCarousel>[0]>;
export type EmblaApi     = ReturnType<typeof useEmblaCarousel>[1];

// ─── Re-exports for blocks that need direct access ───────────────────────────
export { useEmblaCarousel };
export { default as Autoplay } from 'embla-carousel-autoplay';

// ─── Options ─────────────────────────────────────────────────────────────────

export interface AutoCarouselOptions extends EmblaOptions {
  /** Enable or disable autoplay plugin. Default: true */
  enabled?: boolean;
  /** Autoplay delay in ms. Default: 3000 */
  delay?: number;
  /** Stop autoplay after user drags. Default: false */
  stopOnInteraction?: boolean;
  /** Pause autoplay while cursor is over the carousel. Default: false */
  stopOnMouseEnter?: boolean;
  /** Pause autoplay when carousel is not visible in viewport. Default: true */
  pauseOffscreen?: boolean;
}

// ─── useAutoCarousel ─────────────────────────────────────────────────────────
/**
 * Embla carousel with Autoplay plugin and automatic viewport pausing.
 * Used by: BrandSlider, CategoryGrid, Marquee
 */
export function useAutoCarousel(options: AutoCarouselOptions = {}) {
  const {
    enabled = true,
    delay = 3000,
    stopOnInteraction = false,
    stopOnMouseEnter = false,
    pauseOffscreen = true,
    ...emblaOptions
  } = options;

  const plugins = enabled
    ? [Autoplay({ delay, stopOnInteraction, stopOnMouseEnter })]
    : [];

  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, ...emblaOptions },
    plugins,
  );

  // Stop background timer thrashing: pause autoplay whenever carousel scrolls offscreen
  useEffect(() => {
    if (!pauseOffscreen || !emblaApi) return;
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const rootNode = emblaApi.rootNode();
    const plugins = emblaApi.plugins();
    const autoplay = plugins?.autoplay;
    if (!autoplay || !rootNode) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          autoplay.play();
        } else {
          autoplay.stop();
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(rootNode);
    return () => observer.disconnect();
  }, [emblaApi, pauseOffscreen]);

  return [emblaRef, emblaApi] as const;
}

// ─── usePlainCarousel ────────────────────────────────────────────────────────
/**
 * Standard Embla carousel without Autoplay.
 * Used by: CategoryShowcase, HeroSection
 */
export function usePlainCarousel(options: EmblaOptions = {}) {
  return useEmblaCarousel({ loop: true, ...options });
}

// ─── useMomentumCarousel ─────────────────────────────────────────────────────
/**
 * Embla carousel with fluid momentum scrolling (free-dragging, start-aligned,
 * trimmed edge snaps). High-performance replacement for Swiper FreeMode.
 * Used by: FeaturedProducts, HotDeals
 */
export function useMomentumCarousel(options: EmblaOptions = {}) {
  return useEmblaCarousel({
    loop: false,
    dragFree: true,
    containScroll: 'trimSnaps',
    align: 'start',
    duration: 24,
    ...options,
  });
}

// ─── useAdaptiveCarousel ─────────────────────────────────────────────────────
/**
 * Best of both worlds across all storefront sliders:
 * - Touch / mobile (`pointer: coarse`): pure native compositor-thread horizontal
 *   scroll (Digikala-style 120Hz OS momentum, zero JS touchmove interception).
 * - Desktop (`hover: hover` + `pointer: fine`): full Embla mouse-drag momentum.
 */
export function useAdaptiveCarousel(options: EmblaOptions = {}) {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    dragFree: true,
    containScroll: 'trimSnaps',
    align: 'start',
    duration: 24,
    ...options,
    active: isDesktop,
  });

  const scrollByNative = useCallback(
    (dir: -1 | 1) => {
      const el = emblaApi?.rootNode();
      if (!el) return;
      const isRtl = options.direction === 'rtl';
      const step = Math.max(240, Math.round(el.clientWidth * 0.72));
      el.scrollBy({ left: (isRtl ? -dir : dir) * step, behavior: 'smooth' });
    },
    [emblaApi, options.direction],
  );

  const scrollPrev = useCallback(() => {
    if (isDesktop && emblaApi) {
      emblaApi.scrollPrev();
      return;
    }
    scrollByNative(-1);
  }, [isDesktop, emblaApi, scrollByNative]);

  const scrollNext = useCallback(() => {
    if (isDesktop && emblaApi) {
      emblaApi.scrollNext();
      return;
    }
    scrollByNative(1);
  }, [isDesktop, emblaApi, scrollByNative]);

  const viewportClassName = isDesktop
    ? 'overflow-hidden select-none cursor-grab active:cursor-grabbing'
    : 'overflow-x-auto no-scrollbar overscroll-x-contain snap-x snap-proximity';

  return {
    emblaRef,
    emblaApi,
    isDesktop,
    scrollPrev,
    scrollNext,
    viewportClassName,
  };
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
