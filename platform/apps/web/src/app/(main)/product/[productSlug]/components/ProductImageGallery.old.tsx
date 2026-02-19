"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import Image from "next/image";
import { Swiper, SwiperSlide, SwiperClass } from "swiper/react";
import { Navigation, Thumbs, Keyboard, EffectFade, Pagination, Zoom, Autoplay } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/thumbs";
import "swiper/css/effect-fade";
import "swiper/css/pagination";
import "swiper/css/zoom";
import { AnimatePresence, motion } from "framer-motion";

import Icon from "@/components/AppIcon";

const FALLBACK = "/no_image.png";

type ImageType = string | { url?: string; src?: string } | null | undefined;

function getImageUrl(img: ImageType): string {
  if (!img) return FALLBACK;
  if (typeof img === "string") return img;
  const maybe = img as { url?: string; src?: string };
  return maybe.url ?? maybe.src ?? FALLBACK;
}

export default function ProductImageGallery({ images = [], productName }: { images?: ImageType[]; productName: string }) {
  // Core state
  const [current, setCurrent] = useState<number>(0);
  const [modal, setModal] = useState<boolean>(false);
  const [thumbsSwiper, setThumbsSwiper] = useState<SwiperClass | null>(null);
  const mainSwiperRef = useRef<SwiperClass | null>(null);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);
  const [zoomRatio, setZoomRatio] = useState<number>(1);
  const [isHovering, setIsHovering] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [autoplayEnabled, setAutoplayEnabled] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [isMobile, setIsMobile] = useState<boolean>(true);
  
  // Check mobile vs desktop
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 640);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  
  // Process images
  const normalized = images.length ? images.map(getImageUrl).filter(Boolean) : [FALLBACK];

  // Loading effect
  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(timer);
  }, [images]);

  // Auto-hide controls in modal
  useEffect(() => {
    if (modal) {
      const timer = setTimeout(() => {
        if (!isHovering) setShowControls(false);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [modal, isHovering]);

  // Modal and navigation functions
  const openModal = (idx: number) => {
    setCurrent(idx);
    setModal(true);
    setShowControls(true);
    document.body.style.overflow = 'hidden';
  };
  
  const closeModal = () => {
    setModal(false);
    setIsZoomed(false);
    setZoomRatio(1);
    document.body.style.overflow = '';
  };

  // Advanced zoom functions
  const toggleZoom = () => {
    setIsZoomed(!isZoomed);
    setZoomRatio(isZoomed ? 1 : 2.5);
  };

  const handleZoomChange = (ratio: number) => {
    setZoomRatio(Math.max(1, Math.min(5, ratio)));
  };

  // Navigation with enhanced effects
  const goTo = useCallback(
    (idx: number) => {
      if (idx === current) return;
      
      setLoading(true);
      setCurrent(idx);
      
      if (mainSwiperRef.current && typeof mainSwiperRef.current.slideTo === "function") {
        mainSwiperRef.current.slideTo(idx);
      }
      
      setTimeout(() => setLoading(false), 300);
    },
    [mainSwiperRef, current]
  );

  return (
    <div className="w-full flex flex-col lg:flex-row gap-4 lg:gap-6">
      {/* Thumbnails (left on desktop) */}
      <div className="hidden lg:flex flex-col w-20 gap-3">
        {normalized.map((src, idx) => (
          <motion.button
            key={idx}
            onClick={() => goTo(idx)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            aria-label={`نمایش تصویر ${idx + 1}`}
            className={`relative rounded-md overflow-hidden border-2 ${
              idx === current 
                ? "ring-2 ring-emerald-500 border-emerald-500 shadow-lg shadow-emerald-500/20" 
                : "ring-0 border-gray-200 hover:border-emerald-200"
            } cursor-pointer h-20`}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent z-10" />
            <Image 
              src={src} 
              alt={`${productName} thumbnail ${idx + 1}`} 
              fill 
              sizes="80px" 
              className={`object-cover transition-all duration-500 ${idx === current ? 'scale-110' : 'scale-100'}`}
              style={{ objectPosition: "center" }} 
            />
          </motion.button>
        ))}
      </div>

      {/* Main image & gallery */}
      <div className="flex-1 relative">
        {/* Controls overlay - مرتب شده برای موبایل */}
        <div className="absolute top-4 right-4 z-30 flex flex-row items-center gap-3">
          <motion.button
            onClick={() => setAutoplayEnabled(!autoplayEnabled)}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className={`rounded-full p-2 backdrop-blur-md ${autoplayEnabled ? 'bg-emerald-500 text-white' : 'bg-white/80 text-gray-700'} shadow-lg`}
            aria-label={autoplayEnabled ? "توقف نمایش خودکار" : "نمایش خودکار"}
          >
            <Icon name={autoplayEnabled ? "Pause" : "Play"} size={16} />
          </motion.button>
          
          <span className="bg-black/60 text-white text-xs px-2 py-1 rounded-full backdrop-blur-md pointer-events-none">
            {current + 1} / {normalized.length}
          </span>
        </div>

        {/* Main swiper with advanced effects */}
        <Swiper
          modules={[Navigation, Thumbs, Keyboard, EffectFade, Pagination, Zoom, Autoplay]}
          effect="fade"
          onSwiper={(s: SwiperClass) => (mainSwiperRef.current = s)}
          onSlideChange={(s: SwiperClass) => setCurrent(typeof s.realIndex === 'number' ? s.realIndex : s.activeIndex || 0)}
          navigation={{
            nextEl: '.swiper-button-next',
            prevEl: '.swiper-button-prev',
            enabled: !isMobile, // فقط در دسکتاپ فعال باشد
          }}
          pagination={{
            clickable: true,
            dynamicBullets: true,
            type: 'progressbar',
          }}
          autoplay={(!modal && autoplayEnabled) ? {
            delay: 5000,
            disableOnInteraction: false,
          } : false}
          thumbs={{ swiper: thumbsSwiper && !thumbsSwiper.destroyed ? thumbsSwiper : null }}
          keyboard={{ enabled: true }}
          zoom={true}
           speed={800}
           className="rounded-xl overflow-hidden bg-gradient-to-br from-gray-50 to-gray-100 shadow-lg"
           slidesPerView={1}
         >
          {normalized.map((src, idx) => (
            <SwiperSlide key={idx} className="flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="relative w-full h-[400px] sm:h-[450px] lg:h-[500px] mx-auto group flex items-center justify-center"
                onMouseEnter={() => setIsHovering(true)}
                onMouseLeave={() => setIsHovering(false)}
              >
                {/* Loading overlay */}
                {loading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-20 backdrop-blur-sm">
                    <div className="w-12 h-12 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin"></div>
                  </div>
                )}

                {/* Image frame that always matches the image dimensions and prevents visual clipping */}
                <div className="w-full h-full flex items-center justify-center px-2">
                  <div className="relative w-full h-full rounded-xl overflow-hidden bg-white border border-gray-100 shadow-sm flex items-center justify-center">
                    <div className="swiper-zoom-container w-full h-full">
                      {/* Use Next/Image for better optimization and to satisfy linter */}
                      <Image
                        src={src}
                        alt={`${productName} - image ${idx + 1}`}
                        width={1200}
                        height={900}
                        className="object-contain max-w-full max-h-full transition-transform duration-500 ease-out group-hover:scale-105 cursor-pointer"
                        style={{ objectPosition: "center" }}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        onClick={() => openModal(idx)}
                      />
                    </div>
                  </div>
                </div>

                {/* Action button (expand) - moved slightly to avoid overlap on small widths */}
                <motion.div
                  className="absolute top-3 right-3 flex items-center"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                >
                  <motion.button
                    aria-label="باز کردن بزرگنمایی"
                    onClick={() => openModal(idx)}
                    className="bg-white/95 hover:bg-white text-gray-700 hover:text-emerald-600 p-2.5 rounded-full shadow-lg backdrop-blur-sm"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.96 }}
                  >
                    <Icon name="Expand" size={18} />
                  </motion.button>
                </motion.div>

                {/* Elegant caption */}
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent text-white p-4 text-center text-sm opacity-0 group-hover:opacity-100 transition-all duration-300">
                  <p className="font-medium">{productName} - تصویر {idx + 1}</p>
                </div>
              </motion.div>
            </SwiperSlide>
          ))}
          
          {/* Custom navigation buttons */}
          <div className="swiper-button-next after:content-[''] w-10 h-10 rounded-full bg-white/80 text-gray-800 hidden sm:flex items-center justify-center shadow-lg right-3">
            <Icon name="ChevronRight" size={24} />
          </div>
          <div className="swiper-button-prev after:content-[''] w-10 h-10 rounded-full bg-white/80 text-gray-800 hidden sm:flex items-center justify-center shadow-lg left-3">
            <Icon name="ChevronLeft" size={24} />
          </div>
        </Swiper>

        {/* Thumbnails for mobile - with elegant design */}
        <div className="mt-4 lg:hidden">
          <Swiper
            modules={[Thumbs, Pagination]}
            onSwiper={(s: SwiperClass) => setThumbsSwiper(s)}
            spaceBetween={8}
            slidesPerView="auto"
            centeredSlides={true}
            watchSlidesProgress
            pagination={{ dynamicBullets: true }}
            className="pb-8"
          >
            {normalized.map((src, idx) => (
              <SwiperSlide key={idx} className="rounded-lg overflow-hidden border-2 cursor-pointer h-20 w-20" style={{ width: 'auto' }}>
                <motion.button 
                  onClick={() => goTo(idx)} 
                  className="relative w-20 h-20 block overflow-hidden"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <div className={`absolute inset-0 ${idx === current ? 'ring-2 ring-emerald-500 border-emerald-500' : ''} z-10 transition-all duration-300`} />
                  <Image 
                    src={src} 
                    alt={`${productName} thumb ${idx + 1}`} 
                    fill 
                    sizes="80px" 
                    className={`object-cover transition-all duration-500 ${idx === current ? 'scale-110' : 'scale-100'}`}
                    style={{ objectPosition: "center" }} 
                  />
                </motion.button>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </div>

      {/* Premium Lightbox Modal with advanced features */}
      <AnimatePresence>
        {modal && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4" 
            role="dialog" 
            aria-modal="true"
            onMouseMove={() => setShowControls(true)}
            onMouseLeave={() => setTimeout(() => setShowControls(false), 2000)}
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative max-w-[1400px] w-full h-full max-h-[90vh] bg-transparent"
            >
              {/* Modal Controls */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: showControls ? 1 : 0 }}
                transition={{ duration: 0.3 }}
                className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between z-50"
              >
                <div className="flex items-center gap-4">
                  <motion.button 
                    onClick={closeModal} 
                    aria-label="بستن" 
                    className="bg-white/90 hover:bg-white p-3 rounded-full shadow-lg text-gray-800 hover:text-red-500"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    <Icon name="Close" size={18} />
                  </motion.button>
                  
                  <motion.button 
                    onClick={toggleZoom} 
                    aria-label={isZoomed ? "کوچکنمایی" : "بزرگنمایی"} 
                    className="bg-white/90 hover:bg-white p-3 rounded-full shadow-lg text-gray-800 hover:text-emerald-500"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    <Icon name={isZoomed ? "ZoomOut" : "ZoomIn"} size={18} />
                  </motion.button>
                </div>
                
                <div className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-white text-sm">
                  {current + 1} / {normalized.length}
                </div>
              </motion.div>

              {/* Navigation buttons */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: showControls ? 1 : 0 }}
                transition={{ duration: 0.3 }}
              >
                <motion.button 
                  onClick={() => goTo(Math.max(0, current - 1))} 
                  aria-label="تصویر قبلی" 
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-50 bg-white/90 hover:bg-white p-3 rounded-full shadow-lg text-gray-800 hover:text-emerald-500"
                  whileHover={{ scale: 1.1, x: -5 }}
                  whileTap={{ scale: 0.9 }}
                  disabled={current === 0}
                >
                  <Icon name="ChevronLeft" size={24} />
                </motion.button>
                
                <motion.button 
                  onClick={() => goTo(Math.min(normalized.length - 1, current + 1))} 
                  aria-label="تصویر بعدی" 
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-50 bg-white/90 hover:bg-white p-3 rounded-full shadow-lg text-gray-800 hover:text-emerald-500"
                  whileHover={{ scale: 1.1, x: 5 }}
                  whileTap={{ scale: 0.9 }}
                  disabled={current === normalized.length - 1}
                >
                  <Icon name="ChevronRight" size={24} />
                </motion.button>
              </motion.div>

              {/* Main image container */}
              <div className="w-full h-full flex items-center justify-center">
                <motion.div 
                  className="relative w-full h-full flex items-center justify-center cursor-zoom-in"
                  animate={{ 
                    scale: isZoomed ? zoomRatio : 1,
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  onClick={toggleZoom}
                  onWheel={(e) => {
                    if (isZoomed) {
                      const newZoom = zoomRatio + (e.deltaY > 0 ? -0.25 : 0.25);
                      handleZoomChange(newZoom);
                      e.preventDefault();
                    }
                  }}
                >
                  <Image
                    src={normalized[current]}
                    alt={`${productName} enlarged ${current + 1}`}
                    fill
                    sizes="100vw"
                    className="object-contain"
                    style={{ 
                      maxWidth: '100%', 
                      maxHeight: '100%', 
                      objectPosition: "center",
                    }}
                    priority
                    quality={90}
                    onLoadingComplete={() => setLoading(false)}
                  />
                </motion.div>
              </div>

              {/* Elegant thumbnails carousel in modal */}
              <motion.div 
                className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-4xl"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: showControls ? 1 : 0, y: showControls ? 0 : 10 }}
                transition={{ duration: 0.3 }}
              >
                <div className="flex gap-2 justify-center overflow-x-auto pb-2 px-2 scrollbar-thin scrollbar-thumb-white/30 scrollbar-track-transparent">
                  {normalized.map((src, idx) => (
                    <motion.button 
                      key={idx} 
                      onClick={() => goTo(idx)} 
                      className={`relative w-16 h-16 rounded-lg overflow-hidden border-2 ${
                        idx === current ? "ring-2 ring-emerald-500 border-emerald-500 shadow-lg shadow-emerald-500/20" : "border-white/30"
                      }`}
                      whileHover={{ scale: 1.1, y: -5 }}
                      whileTap={{ scale: 0.95 }}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                    >
                      <Image 
                        src={src} 
                        alt={`thumb modal ${idx + 1}`} 
                        fill 
                        sizes="64px" 
                        className="object-cover"
                        style={{ objectPosition: "center" }} 
                      />
                      {idx === current && (
                        <motion.div 
                          className="absolute inset-0 bg-emerald-500/20"
                          layoutId="activeThumb"
                          transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        />
                      )}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}