"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Swiper, SwiperSlide, SwiperClass } from "swiper/react";
import { Navigation, Thumbs, Keyboard, Pagination, Zoom } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/thumbs";
import "swiper/css/pagination";
import "swiper/css/zoom";
import { AnimatePresence, motion } from "framer-motion";

import Icon from "@/components/AppIcon";

// Helper hook for safe portal mounting
function usePortal() {
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);
  
  return mounted;
}

const FALLBACK = "/no_image.png";

type ImageType = string | { url?: string; src?: string } | null | undefined;

function getImageUrl(img: ImageType): string {
  if (!img) return FALLBACK;
  if (typeof img === "string") return img;
  const maybe = img as { url?: string; src?: string };
  return maybe.url ?? maybe.src ?? FALLBACK;
}

/* ═══════════════════════════════════════════════════════════════
   ENTERPRISE IMAGE GALLERY
   - Vertical desktop thumbnails
   - Swiper main gallery with smooth transitions
   - Premium lightbox with zoom, keyboard nav, pinch-zoom
   - Clean minimal SaaS design
   ═══════════════════════════════════════════════════════════════ */

export default function ProductImageGallery({
  images = [],
  productName,
}: {
  images?: ImageType[];
  productName: string;
}) {
  const [current, setCurrent] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [thumbsSwiper, setThumbsSwiper] = useState<SwiperClass | null>(null);
  const mainSwiperRef = useRef<SwiperClass | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const lightboxRef = useRef<HTMLDivElement>(null);
  const isPortalMounted = usePortal();

  const normalized = images.length ? images.map(getImageUrl).filter(Boolean) : [FALLBACK];
  const total = normalized.length;

  // ── Navigate ──
  const goTo = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(total - 1, idx));
      setCurrent(clamped);
      mainSwiperRef.current?.slideTo(clamped);
    },
    [total],
  );

  const prev = useCallback(() => goTo(current - 1), [current, goTo]);
  const next = useCallback(() => goTo(current + 1), [current, goTo]);

  // ── Lightbox ──
  const openLightbox = useCallback((idx: number) => {
    setCurrent(idx);
    setLightbox(true);
    setZoomLevel(1);
    document.body.style.overflow = "hidden";
  }, []);

  const closeLightbox = useCallback(() => {
    setLightbox(false);
    setZoomLevel(1);
    document.body.style.overflow = "";
  }, []);

  // ── Keyboard navigation ──
  useEffect(() => {
    if (!lightbox) return;
    const handler = (e: KeyboardEvent) => {
      switch (e.key) {
        case "Escape":
          closeLightbox();
          break;
        case "ArrowLeft":
        case "ArrowUp":
          next(); // RTL: left = next
          break;
        case "ArrowRight":
        case "ArrowDown":
          prev(); // RTL: right = prev
          break;
        case "+":
        case "=":
          setZoomLevel((z) => Math.min(4, z + 0.5));
          break;
        case "-":
          setZoomLevel((z) => Math.max(1, z - 0.5));
          break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [lightbox, closeLightbox, prev, next]);

  // ── Zoom mouse tracking ──
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (zoomLevel <= 1) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setZoomPos({ x, y });
    },
    [zoomLevel],
  );

  return (
    <div className="w-full flex flex-col-reverse lg:flex-row gap-4">
      {/* ── Vertical Thumbnails (Desktop) ── */}
      <div className="hidden lg:flex flex-col gap-2 w-[72px] flex-shrink-0">
        {normalized.map((src, idx) => (
          <button
            key={idx}
            onClick={() => goTo(idx)}
            aria-label={`تصویر ${idx + 1}`}
            className={`relative w-[72px] h-[72px] rounded-xl overflow-hidden border-2 transition-all duration-200 ${
              idx === current
                ? "border-gray-900 shadow-md"
                : "border-gray-200 hover:border-gray-400"
            }`}
          >
            <Image
              src={src}
              alt={`${productName} - ${idx + 1}`}
              fill
              sizes="72px"
              className="object-cover"
            />
            {idx === current && (
              <div className="absolute inset-0 ring-2 ring-inset ring-white/60 rounded-[10px]" />
            )}
          </button>
        ))}
      </div>

      {/* ── Main Image ── */}
      <div className="flex-1 relative group">
        {/* Image counter badge */}
        <div className="absolute top-3 left-3 z-20 bg-black/50 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded-full pointer-events-none">
          {current + 1} / {total}
        </div>

        {/* Expand button */}
        <button
          onClick={() => openLightbox(current)}
          className="absolute top-3 right-3 z-20 w-9 h-9 rounded-xl bg-white/90 backdrop-blur-sm border border-gray-200 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-white transition-all opacity-0 group-hover:opacity-100 shadow-sm"
          aria-label="بزرگنمایی تصویر"
        >
          <Icon name="Maximize2" size={16} />
        </button>

        {/* Swiper Gallery */}
        <div className="w-full aspect-square relative">
        <Swiper
          modules={[Navigation, Thumbs, Keyboard, Pagination, Zoom]}
          onSwiper={(s: SwiperClass) => {
            mainSwiperRef.current = s;
          }}
          onSlideChange={(s: SwiperClass) =>
            setCurrent(typeof s.realIndex === "number" ? s.realIndex : s.activeIndex || 0)
          }
          thumbs={{ swiper: thumbsSwiper && !thumbsSwiper.destroyed ? thumbsSwiper : null }}
          keyboard={{ enabled: !lightbox }}
          speed={400}
          className="rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 w-full h-full"
          slidesPerView={1}
        >
          {normalized.map((src, idx) => (
            <SwiperSlide key={idx} className="!h-auto">
              <div
                className="relative w-full h-full cursor-zoom-in flex items-center justify-center bg-white"
                onClick={() => openLightbox(idx)}
                style={{ aspectRatio: '1 / 1' }}
              >
                <Image
                  src={src}
                  alt={`${productName} - تصویر ${idx + 1}`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 768px) 100vw, 60vw"
                  className="object-contain p-3 sm:p-4"
                  loading={idx === 0 ? "eager" : "lazy"}
                  priority={idx === 0}
                />
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
        </div>

        {/* Navigation arrows (desktop only) */}
        {total > 1 && (
          <>
            <button
              onClick={next}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm border border-gray-200 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-white transition-all opacity-0 group-hover:opacity-100 shadow-md hidden sm:flex"
              aria-label="تصویر بعدی"
            >
              <Icon name="ChevronLeft" size={18} />
            </button>
            <button
              onClick={prev}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm border border-gray-200 flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-white transition-all opacity-0 group-hover:opacity-100 shadow-md hidden sm:flex"
              aria-label="تصویر قبلی"
            >
              <Icon name="ChevronRight" size={18} />
            </button>
          </>
        )}

        {/* ── Mobile Thumbnails ── */}
        {total > 1 && (
          <div className="mt-3 lg:hidden">
            <Swiper
              modules={[Thumbs]}
              onSwiper={(s: SwiperClass) => setThumbsSwiper(s)}
              spaceBetween={8}
              slidesPerView="auto"
              watchSlidesProgress
              className="!overflow-visible"
            >
              {normalized.map((src, idx) => (
                <SwiperSlide key={idx} style={{ width: "auto" }}>
                  <button
                    onClick={() => goTo(idx)}
                    className={`relative w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                      idx === current
                        ? "border-gray-900 shadow-sm"
                        : "border-gray-200"
                    }`}
                  >
                    <Image
                      src={src}
                      alt={`thumb ${idx + 1}`}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </button>
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════
         PREMIUM LIGHTBOX - با React Portal برای جلوگیری از مشکلات overflow
         ═══════════════════════════════════════ */}
      {isPortalMounted && createPortal(
        <AnimatePresence>
          {lightbox && (
            <motion.div
              ref={lightboxRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex flex-col"
              role="dialog"
              aria-modal="true"
              aria-label="نمایش بزرگ تصویر"
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                width: '100vw',
                height: '100vh',
                maxWidth: '100vw',
                maxHeight: '100vh',
              }}
            >
            {/* Lightbox Header */}
            <div className="flex items-center justify-between px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  onClick={closeLightbox}
                  className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                  aria-label="بستن"
                >
                  <Icon name="X" size={18} />
                </button>
                <span className="text-white/70 text-sm font-medium">
                  {current + 1} / {total}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Zoom controls */}
                <button
                  onClick={() => setZoomLevel((z) => Math.max(1, z - 0.5))}
                  disabled={zoomLevel <= 1}
                  className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center text-white transition-colors"
                  aria-label="کوچک‌نمایی"
                >
                  <Icon name="ZoomOut" size={16} />
                </button>
                <span className="text-white/60 text-xs font-mono min-w-[2.5rem] text-center">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  onClick={() => setZoomLevel((z) => Math.min(4, z + 0.5))}
                  disabled={zoomLevel >= 4}
                  className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center text-white transition-colors"
                  aria-label="بزرگنمایی"
                >
                  <Icon name="ZoomIn" size={16} />
                </button>
                <button
                  onClick={() => setZoomLevel(1)}
                  className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                  aria-label="بازنشانی زوم"
                >
                  <Icon name="Maximize2" size={16} />
                </button>
              </div>
            </div>

            {/* Lightbox Main Image */}
            <div className="flex-1 relative flex items-center justify-center overflow-hidden px-4">
              {/* Nav arrows */}
              {total > 1 && (
                <>
                  <button
                    onClick={next}
                    disabled={current >= total - 1}
                    className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 flex items-center justify-center text-white transition-colors"
                    aria-label="تصویر بعدی"
                  >
                    <Icon name="ChevronLeft" size={22} />
                  </button>
                  <button
                    onClick={prev}
                    disabled={current <= 0}
                    className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 flex items-center justify-center text-white transition-colors"
                    aria-label="تصویر قبلی"
                  >
                    <Icon name="ChevronRight" size={22} />
                  </button>
                </>
              )}

              {/* Image with zoom */}
              <motion.div
                key={current}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="relative w-full h-full max-w-5xl max-h-[75vh] mx-auto cursor-zoom-in"
                onMouseMove={handleMouseMove}
                onClick={() => setZoomLevel((z) => (z > 1 ? 1 : 2))}
                onWheel={(e) => {
                  e.preventDefault();
                  setZoomLevel((z) => {
                    const delta = e.deltaY > 0 ? -0.25 : 0.25;
                    return Math.max(1, Math.min(4, z + delta));
                  });
                }}
                style={{
                  overflow: zoomLevel > 1 ? "hidden" : "visible",
                }}
              >
                <Image
                  src={normalized[current]}
                  alt={`${productName} - تصویر ${current + 1}`}
                  fill
                  sizes="100vw"
                  className="object-contain transition-transform duration-200 ease-out"
                  style={{
                    transform: `scale(${zoomLevel})`,
                    transformOrigin: zoomLevel > 1 ? `${zoomPos.x}% ${zoomPos.y}%` : "center",
                  }}
                  priority
                  quality={95}
                />
              </motion.div>
            </div>

            {/* Lightbox Thumbnails */}
            {total > 1 && (
              <div className="px-4 py-3 sm:px-6">
                <div className="flex gap-2 justify-center overflow-x-auto pb-1 scrollbar-hide">
                  {normalized.map((src, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        goTo(idx);
                        setZoomLevel(1);
                      }}
                      className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden border-2 flex-shrink-0 transition-all ${
                        idx === current
                          ? "border-white shadow-lg shadow-white/20"
                          : "border-white/20 opacity-50 hover:opacity-80"
                      }`}
                    >
                      <Image
                        src={src}
                        alt={`thumbnail ${idx + 1}`}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Keyboard hints */}
            <div className="hidden sm:flex items-center justify-center gap-4 pb-3 text-white/30 text-[10px]">
              <span>← → ناوبری</span>
              <span>+ - زوم</span>
              <span>ESC بستن</span>
            </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
