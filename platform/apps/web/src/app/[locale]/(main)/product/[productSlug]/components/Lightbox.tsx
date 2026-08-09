// src/app/(main)/product/[productSlug]/components/Lightbox.tsx
"use client";

import React, { useState, useCallback, useEffect } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

interface LightboxProps {
  images: string[];
  initialIndex: number;
  onClose: () => void;
}

const Lightbox: React.FC<LightboxProps> = ({ images, initialIndex, onClose }) => {
  const t = useTranslations("product");
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isClosing, setIsClosing] = useState(false);
  const [isOpening, setIsOpening] = useState(true);
  const [isImageTransitioning, setIsImageTransitioning] = useState(false);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setIsOpening(false));
    return () => cancelAnimationFrame(raf);
  }, []);

  const closeWithAnimation = useCallback(() => {
    setIsClosing(true);
    setTimeout(onClose, 300);
  }, [onClose]);

  const goPrev = useCallback(() => {
    if (isImageTransitioning) return;
    setIsImageTransitioning(true);
    setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
    setTimeout(() => setIsImageTransitioning(false), 250);
  }, [images.length, isImageTransitioning]);

  const goNext = useCallback(() => {
    if (isImageTransitioning) return;
    setIsImageTransitioning(true);
    setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
    setTimeout(() => setIsImageTransitioning(false), 250);
  }, [images.length, isImageTransitioning]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeWithAnimation();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeWithAnimation, goPrev, goNext]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    document.body.style.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`;
    return () => {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    };
  }, []);

  // Preload current + adjacent images so next/prev is instant, never a spinner.
  useEffect(() => {
    if (!images.length) return;
    const indices = [
      currentIndex,
      (currentIndex + 1) % images.length,
      (currentIndex - 1 + images.length) % images.length,
    ];
    for (const idx of indices) {
      const src = images[idx];
      if (typeof src === "string" && src) {
        const img = new window.Image();
        img.src = src;
      }
    }
  }, [currentIndex, images]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) return;
    const deltaX = e.changedTouches[0].clientX - touchStart.x;
    const deltaY = e.changedTouches[0].clientY - touchStart.y;
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 50) {
      if (deltaX > 0) goPrev();
      else goNext();
    }
    setTouchStart(null);
  };

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center will-change-transform ${
        isClosing ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={t('imageLightbox')}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Backdrop - dark with blur */}
      <div
        className={`absolute inset-0 bg-black/85 dark:bg-black/90 backdrop-blur-lg transition-all duration-300 ease-out ${
          isOpening || isClosing ? "opacity-0" : "opacity-100"
        }`}
        onClick={closeWithAnimation}
      />

      <div
        className={`relative w-[90vw] h-[90vh] transition-all duration-300 ease-[cubic-bezier(0.2,0.9,0.4,1.1)] will-change-transform ${
          isOpening || isClosing ? "scale-95 opacity-0" : "scale-100 opacity-100"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="absolute top-12 right-0 text-white p-2 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-purple-500 z-20"
          onClick={closeWithAnimation}
          aria-label={t('close')}
        >
          <Icon name="X" size={24} />
        </button>

        {images.length > 1 && (
          <>
            <button
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white p-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-purple-500 hidden sm:flex items-center justify-center z-20"
              onClick={(e) => { e.stopPropagation(); goPrev(); }}
              aria-label={t('previousImage')}
            >
              <Icon name="ChevronLeft" size={28} />
            </button>
            <button
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white p-3 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all duration-200 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-purple-500 hidden sm:flex items-center justify-center z-20"
              onClick={(e) => { e.stopPropagation(); goNext(); }}
              aria-label={t('nextImage')}
            >
              <Icon name="ChevronRight" size={28} />
            </button>
          </>
        )}

        <div className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-2xl">
          {images.map((img, idx) => (
            <div
              key={idx}
              className={`absolute inset-0 flex items-center justify-center transition-all duration-250 ease-in-out will-change-transform ${
                idx === currentIndex
                  ? "opacity-100 scale-100 z-10"
                  : "opacity-0 scale-95 z-0 pointer-events-none"
              }`}
            >
              <Image
                src={img}
                alt={`Product image ${idx + 1}`}
                width={1200}
                height={1200}
                className="object-contain w-full h-full drop-shadow-2xl"
                priority={idx === currentIndex}
                quality={90}
              />
            </div>
          ))}
        </div>

        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 bg-black/60 dark:bg-black/80 backdrop-blur-md text-white text-sm font-medium rounded-full border border-white/20 shadow-lg">
          {currentIndex + 1} / {images.length}
        </div>

        {isImageTransitioning && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm z-20 rounded-2xl">
            <div className="w-8 h-8 border-2 border-white/30 border-t-purple-500 rounded-full animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
};

export default Lightbox;