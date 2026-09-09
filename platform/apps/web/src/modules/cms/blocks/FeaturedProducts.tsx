"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Button from "@/shared/ui/Button";
import { productHref } from "@/shared/utils/product-url";
import { FiChevronLeft, FiChevronRight, FiEye } from "react-icons/fi";
import { useTranslations, useLocale } from "next-intl";
import { useProgressiveImage } from "@/shared/ui/ProgressiveImg";
import type { StrapiMedia } from "@/lib/progressive-image";
import { formatMoney } from "@/lib/format-money";

/**
 * =========================================================
 * FeaturedProducts Component
 * PixelStack Enterprise UI Component Library
 * ---------------------------------------------------------
 * Displays a horizontally scrollable list of featured
 * products with optimized navigation and card rendering.
 * =========================================================
 */

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

interface Price {
  amount: number;
  currency: string;
}

interface Pricing {
  priceRange?: {
    start?: {
      gross: Price;
    };
  };
}

interface Product {
  id: string;
  slug: string;
  name: string;
  seoTitle?: string | null;
  thumbnail?: {
    url: string;
    alt?: string;
  };
  pricing?: Pricing;
}

interface FeaturedProductsProps {
  title: string;
  subtitle?: string;
  products?: Product[];
  // Kept for block-renderer compatibility (every block receives it);
  // no longer used — the card has no variant context to add anything.
  onAddToCart?: (productId: string) => void;
}

/* -------------------------------------------------------------------------- */
/*                              Helper Functions                              */
/* -------------------------------------------------------------------------- */

/**
 * Formats price values using the configured display currency (Toman),
 * locale-aware. Conversion from the stored (source) currency is handled
 * inside `formatMoney`.
 */
const formatPrice = (amount: number, currency: string, locale?: string): string => {
  return formatMoney(amount, currency, locale);
};

/* -------------------------------------------------------------------------- */
/*                              Product Card UI                               */
/* -------------------------------------------------------------------------- */

const ProductCard: React.FC<{
  product: Product;
  onProductClick: (product: Product) => void;
}> = ({ product, onProductClick }) => {
  const { name, thumbnail, pricing } = product;
  const price = pricing?.priceRange?.start?.gross;
  const t = useTranslations("products");
  const locale = useLocale();

  const media: StrapiMedia | null = thumbnail?.url
    ? { url: thumbnail.url, alternativeText: thumbnail.alt }
    : null;
  const { src, setRef, imgStyle } = useProgressiveImage(media, {
    priority: false,
    rootMargin: '300px',
  });

  // Suppress the click when the pointer actually dragged (Embla moves the
  // track under the cursor, so compare press vs release coordinates locally)
  const pressPosRef = useRef<{ x: number; y: number } | null>(null);

  return (
    <div
      onPointerDown={(e: React.PointerEvent) => {
        pressPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onClick={(e: React.MouseEvent) => {
        const p = pressPosRef.current;
        pressPosRef.current = null;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) return;
        onProductClick(product);
      }}
      className="group bg-white dark:bg-[#141419] rounded-2xl border border-gray-100 dark:border-white/5 shadow-md dark:shadow-none hover:shadow-xl dark:hover:shadow-lg transition-[transform,box-shadow,border-color] duration-300 cursor-pointer flex flex-col hover:-translate-y-1 w-full h-full"
    >
      <div
        ref={setRef as React.RefCallback<HTMLDivElement>}
        className="relative h-56 overflow-hidden rounded-t-2xl"
      >
        <Image
          src={src}
          alt={thumbnail?.alt || name}
          fill
          sizes="(max-width: 640px) 160px, (max-width: 768px) 180px, 240px"
          quality={75}
          decoding="async"
          draggable={false}
          className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-105`}
          fetchPriority="low"
          style={imgStyle}
        />
      </div>

      <div className="p-4 flex flex-col flex-grow">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-2 group-hover:text-purple-600 dark:group-hover:text-[#C084FC] flex-grow">
          {name}
        </h3>

        <div className="flex items-center justify-between my-3">
          {price ? (
            <span className="text-lg font-bold text-gray-800 dark:text-gray-100">
              {formatPrice(price.amount, price.currency, locale)}
            </span>
          ) : (
            <span className="text-lg font-bold text-gray-500 dark:text-gray-400">
              {t("noProducts")}
            </span>
          )}
        </div>

        <Button
          variant="primary"
          size="sm"
          fullWidth
          onClick={(e: React.MouseEvent) => {
            e.stopPropagation();
            // Go to the product page so the shopper picks the variant
            // (e.g. color) there — the card has no variant context.
            onProductClick(product);
          }}
        >
          <span className="me-2">{t("viewProduct")}</span>
          <FiEye />
        </Button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                         Featured Products Component                        */
/* -------------------------------------------------------------------------- */

const FeaturedProducts: React.FC<FeaturedProductsProps> = ({
  title,
  subtitle,
  products = [],
}) => {
  const ft = useTranslations("products");
  const router = useRouter();
  const locale = useLocale();
  const rtl = locale === 'fa' || locale === 'ar';
  const direction = rtl ? 'rtl' : 'ltr';

  // Native scroll strip (same pattern as HotDeals): the browser scrolls on the
  // compositor thread with zero JS per frame — Embla's rAF physics loop was
  // the source of the jank on low-end phones. Arrows just call scrollBy().
  const scrollRef = useRef<HTMLDivElement>(null);

  // Mouse drag-to-scroll (desktop): native overflow strips only pan with
  // touch/wheel, so emulate drag with pointer events for mouse only.
  // Touch is left to the browser (early return) to keep native momentum.
  //
  // Click safety: the drag only *engages* after 5px of movement. Plain clicks
  // never touch scrollLeft and never capture the pointer, so the browser
  // dispatches click normally. Post-drag clicks are killed two ways:
  // container-level capture suppressor (below) + ProductCard's own guard.
  const DRAG_THRESHOLD_PX = 5;
  const dragRef = useRef<{
    startX: number;
    startLeft: number;
    pointerId: number;
    engaged: boolean;
    samples: { x: number; t: number }[]; // trailing 120ms window for release velocity
  } | null>(null);
  const suppressClickRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  // Inertial glide after a mouse flick: a tiny rAF loop that decays velocity
  // exponentially and writes scrollLeft. Same compositor-thread scrolling —
  // no physics engine, no transform hacks. Cancelled by any new gesture.
  const glideRafRef = useRef(0);
  const [gliding, setGliding] = useState(false);

  const cancelGlide = useCallback(() => {
    if (glideRafRef.current) {
      cancelAnimationFrame(glideRafRef.current);
      glideRafRef.current = 0;
      setGliding(false);
    }
  }, []);

  useEffect(
    () => () => {
      if (glideRafRef.current) cancelAnimationFrame(glideRafRef.current);
    },
    []
  );

  const onStripPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    cancelGlide(); // a new gesture always kills an in-flight glide
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (!scrollRef.current) return;
    // Armed but not engaged: no capture, no scroll writes, no re-render.
    dragRef.current = {
      startX: e.clientX,
      startLeft: scrollRef.current.scrollLeft,
      pointerId: e.pointerId,
      engaged: false,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
  }, [cancelGlide]);

  const onStripPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = scrollRef.current;
    if (!d || !el) return;
    const dx = e.clientX - d.startX;
    if (!d.engaged) {
      if (Math.abs(dx) < DRAG_THRESHOLD_PX) return;
      d.engaged = true;
      setDragging(true);
      try {
        el.setPointerCapture(d.pointerId);
      } catch {
        /* noop — capture unsupported */
      }
    }
    // Keep a trailing ~120ms position window: release velocity then reflects
    // the flick's peak, not a diluted average of the whole gesture.
    const now = performance.now();
    d.samples.push({ x: e.clientX, t: now });
    while (d.samples.length > 2 && now - d.samples[0].t > 120) d.samples.shift();
    // Relative delta math works in both LTR and RTL (scrollLeft sign-agnostic).
    el.scrollLeft = d.startLeft - dx;
  }, []);

  const endStripDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    if (!d.engaged) return; // plain click — nothing to clean up
    setDragging(false);
    // A real drag just happened: swallow the click the browser is about to dispatch.
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
    try {
      scrollRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    // Flick → glide. Scroll velocity is the opposite of pointer velocity,
    // measured over the trailing window so a sharp flick keeps its peak.
    const s = d.samples;
    const first = s[0];
    const lastSample = s[s.length - 1];
    const span = Math.max(lastSample.t - first.t, 1);
    const v0 = -((lastSample.x - first.x) / span);
    if (Math.abs(v0) < 0.12) return; // too slow — just settle via snap
    let v = v0;
    let last = performance.now();
    setGliding(true);
    const step = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const el = scrollRef.current;
      if (!el) {
        setGliding(false);
        glideRafRef.current = 0;
        return;
      }
      v *= Math.pow(0.975, dt / 16.7); // soft friction: long calm glide (~670ms time constant)
      if (Math.abs(v) < 0.02) {
        setGliding(false);
        glideRafRef.current = 0;
        return;
      }
      const before = el.scrollLeft;
      el.scrollLeft = before + v * dt;
      if (el.scrollLeft === before) {
        // Hit a scroll boundary — stop instead of pushing against the wall.
        setGliding(false);
        glideRafRef.current = 0;
        return;
      }
      glideRafRef.current = requestAnimationFrame(step);
    };
    glideRafRef.current = requestAnimationFrame(step);
  }, []);

  const onStripClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, []);

  const handleProductClick = useCallback(
    (product: Product) => {
      // Click-vs-drag is already filtered inside ProductCard
      // (press/release coordinates), so this only fires for real taps.
      const href = productHref(product, locale);
      router.push(href || `/${locale}/product/${product.slug}`);
    },
    [router, locale]
  );

  const scrollPrev = useCallback(() => {
    cancelGlide();
    const el = scrollRef.current;
    if (!el) return;
    // In RTL scrollLeft runs negative, so flip the sign to move visually backward.
    el.scrollBy({ left: (rtl ? 1 : -1) * el.clientWidth * 0.8, behavior: "smooth" });
  }, [rtl, cancelGlide]);

  const scrollNext = useCallback(() => {
    cancelGlide();
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: (rtl ? -1 : 1) * el.clientWidth * 0.8, behavior: "smooth" });
  }, [rtl, cancelGlide]);

  return (
    <section className="py-12 bg-gray-50/50 dark:bg-transparent overflow-hidden">
      <div className="w-full max-w-[2000px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold text-gray-800 dark:text-[#E6E6E6]">{title}</h2>

            {subtitle && (
              <p className="text-base text-gray-600 dark:text-gray-400 mt-2">{subtitle}</p>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2">
            <button
              onClick={scrollPrev}
              className="w-10 h-10 bg-white dark:bg-[#141419] hover:bg-gray-100 dark:hover:bg-white/10 rounded-full flex items-center justify-center border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300"
              aria-label={ft("prevSlide")}
            >
              {rtl ? <FiChevronRight size={20} /> : <FiChevronLeft size={20} />}
            </button>

            <button
              onClick={scrollNext}
              className="w-10 h-10 bg-white dark:bg-[#141419] hover:bg-gray-100 dark:hover:bg-white/10 rounded-full flex items-center justify-center border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300"
              aria-label={ft("nextSlide")}
            >
              {rtl ? <FiChevronLeft size={20} /> : <FiChevronRight size={20} />}
            </button>
          </div>
        </div>

        {/* Native scroll strip — compositor-thread scrolling, no JS engine.
            snap-proximity: gentle settle without fighting the user's finger.
            overscroll-x-contain: the strip never hijacks page scroll. */}
        <div
          ref={scrollRef}
          dir={direction}
          onPointerDown={onStripPointerDown}
          onPointerMove={onStripPointerMove}
          onPointerUp={endStripDrag}
          onPointerCancel={endStripDrag}
          onClickCapture={onStripClickCapture}
          onWheel={cancelGlide}
          // NOTE: no `scroll-smooth` class — it would animate every scrollLeft
          // write during mouse-drag (rubber-banding). Arrows still pass
          // behavior:"smooth" explicitly to scrollBy().
          // Snap stays off while dragging OR gliding: both write scrollLeft
          // programmatically and snap would yank it mid-motion (the jump).
          // Restored when fully idle for a gentle settle.
          className={`overflow-x-auto overscroll-x-contain pb-6 -mx-4 px-4 pt-4 scrollbar-hide ${
            dragging || gliding
              ? "snap-none cursor-grabbing select-none"
              : "snap-x snap-proximity cursor-grab"
          }`}
        >
          <div className="flex gap-4 sm:gap-6 w-max">
            {products.map((product) => (
              <div
                key={product.id}
                className="snap-start flex-[0_0_240px] min-w-0 sm:flex-[0_0_260px] lg:flex-[0_0_280px] xl:flex-[0_0_300px]"
              >
                <ProductCard
                  product={product}
                  onProductClick={handleProductClick}
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Hide scrollbars for the horizontal strip */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }

        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </section>
  );
};

export default FeaturedProducts;