"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import useWeakDevice from "@/shared/hooks/useWeakDevice";

interface MediaLike {
  url: string;
  alternativeText?: string;
}

interface Hotspot {
  id?: string | number;
  x: number; // 0..100 percent
  y: number; // 0..100 percent
  label?: string;
}

export interface MacroStitchSpotlightProps {
  title?: string;
  subtitle?: string;
  image?: MediaLike | MediaLike[];
  macroImage?: MediaLike | MediaLike[];
  backImage?: MediaLike | MediaLike[];
  stitchHours?: string;
  dimensions?: string;
  threadType?: string;
  ctaText?: string;
  ctaLink?: string;
  hotspots?: Hotspot[];
}

const pickMedia = (m?: MediaLike | MediaLike[]): MediaLike | null => {
  if (!m) return null;
  return Array.isArray(m) ? m[0] ?? null : m;
};

/**
 * MacroStitchSpotlight — Zero-WebGL interactive stitch loupe (~2.5x CSS transform)
 * + optional Front / Back-of-Hoop reveal. Gracefully degrades on weak devices
 * and prefers-reduced-motion, and hides optional controls when photos/metadata are absent.
 */
const MacroStitchSpotlight: React.FC<MacroStitchSpotlightProps> = ({
  title = "ظرافتِ کوک از نزدیک",
  subtitle = "نشانگر یا انگشت را روی اثر بکشید تا برجستگی نخ و تراکم دوخت دستی را لمس کنید.",
  image,
  macroImage,
  backImage,
  stitchHours,
  dimensions,
  threadType,
  ctaText = "مشاهده جزئیات اثر",
  ctaLink = "/products",
  hotspots,
}) => {
  const mainMedia = pickMedia(image);
  const macroMedia = pickMedia(macroImage) ?? mainMedia;
  const backMedia = pickMedia(backImage);

  const isWeakDevice = useWeakDevice();
  const [view, setView] = useState<"front" | "back">("front");
  const [loupeActive, setLoupeActive] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [isTouch, setIsTouch] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const updatePos = useCallback((clientX: number, clientY: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    setPos({ x, y });
  }, []);

  if (!mainMedia) return null;

  const hasMeta = Boolean(stitchHours || dimensions || threadType);
  const canShowBack = Boolean(backMedia);
  const showLoupe = !isWeakDevice && view === "front" && loupeActive;
  const lensOffsetY = isTouch ? -64 : 0;

  return (
    <section className="w-full bg-mist-sage py-14 sm:py-20 border-y border-hairline">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        {/* Interactive Stitch Frame */}
        <div className="relative">
          <div
            ref={frameRef}
            className="relative w-full aspect-[4/5] rounded-[20px] outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10 bg-[#F4F2EC] overflow-hidden select-none touch-none cursor-crosshair"
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse" && !isWeakDevice && view === "front") {
                setIsTouch(false);
                setLoupeActive(true);
                updatePos(e.clientX, e.clientY);
              }
            }}
            onPointerLeave={() => setLoupeActive(false)}
            onPointerDown={(e) => {
              if (isWeakDevice || view !== "front") return;
              setIsTouch(e.pointerType !== "mouse");
              setLoupeActive(true);
              updatePos(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!loupeActive || view !== "front") return;
              updatePos(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.pointerType !== "mouse") setLoupeActive(false);
            }}
            onPointerCancel={() => setLoupeActive(false)}
          >
            {/* Front image */}
            <Image
              src={mainMedia.url}
              alt={mainMedia.alternativeText || title}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className={`object-cover transition-opacity duration-300 ${
                view === "front" ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
              draggable={false}
            />

            {/* Back-of-hoop image (only rendered when provided) */}
            {backMedia && (
              <Image
                src={backMedia.url}
                alt={backMedia.alternativeText || "پشت کارگاه گلدوزی"}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className={`object-cover transition-opacity duration-300 ${
                  view === "back" ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
                draggable={false}
              />
            )}

            {/* Optional pinned static hotspots for instant mobile discovery */}
            {view === "front" &&
              !loupeActive &&
              !isWeakDevice &&
              hotspots?.slice(0, 2).map((spot, i) => (
                <button
                  key={spot.id ?? i}
                  type="button"
                  onClick={() => {
                    setPos({ x: spot.x, y: spot.y });
                    setLoupeActive(true);
                  }}
                  aria-label={spot.label || "بزرگ‌نمایی بافت"}
                  className="absolute w-7 h-7 -ms-3.5 -mt-3.5 rounded-full bg-alabaster/90 border border-brass flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-cta"
                  style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                >
                  <span className="w-2 h-2 rounded-full bg-moss-ink" />
                </button>
              ))}

            {/* 2.5x Circular Stitch Loupe (CSS transform/background — zero WebGL) */}
            {showLoupe && macroMedia && (
              <div
                aria-hidden="true"
                inert={true}
                className="pointer-events-none absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 border-alabaster shadow-[0_10px_30px_rgba(23,33,24,0.35)] bg-no-repeat"
                style={{
                  left: `calc(${pos.x}% - ${isTouch ? 72 : 88}px)`,
                  top: `calc(${pos.y}% - ${isTouch ? 72 : 88}px + ${lensOffsetY}px)`,
                  backgroundImage: `url(${macroMedia.url})`,
                  backgroundSize: "250%",
                  backgroundPosition: `${pos.x}% ${pos.y}%`,
                }}
              />
            )}
          </div>

          {/* Front / Back toggle (hidden when backImage is absent) */}
          {canShowBack && (
            <div className="mt-4 flex items-center justify-center gap-3" dir="rtl">
              <button
                type="button"
                onClick={() => {
                  setView("front");
                  setLoupeActive(false);
                }}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-[background-color,color,border-color,transform] duration-150 ease-out enabled:active:scale-[0.96] ${
                  view === "front"
                    ? "bg-sage-cta text-alabaster border-sage-cta"
                    : "bg-transparent text-forest-ink border-hairline hover:border-moss-ink"
                }`}
              >
                روی دوخت
              </button>
              <button
                type="button"
                onClick={() => {
                  setView("back");
                  setLoupeActive(false);
                }}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium border transition-[background-color,color,border-color,transform] duration-150 ease-out enabled:active:scale-[0.96] ${
                  view === "back"
                    ? "bg-sage-cta text-alabaster border-sage-cta"
                    : "bg-transparent text-forest-ink border-hairline hover:border-moss-ink"
                }`}
              >
                پشت کارگاه
              </button>
            </div>
          )}
        </div>

        {/* Narrative & Craft Specs */}
        <div className="text-start max-w-lg">
          <p className="text-xs sm:text-sm font-medium text-moss-ink mb-2">
            بررسی نزدیک بافت و دوخت
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-bold leading-[1.2] rtl:leading-[1.4] rtl:tracking-normal text-forest-ink">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-4 text-sm sm:text-base leading-[1.8] text-muted-olive">
              {subtitle}
            </p>
          )}

          {hasMeta && (
            <dl className="mt-8 divide-y divide-hairline border-y border-hairline">
              {stitchHours && (
                <div className="py-3.5 flex items-baseline justify-between gap-4">
                  <dt className="text-xs sm:text-sm text-muted-olive">زمان دوخت دستی</dt>
                  <dd className="text-sm sm:text-base font-medium text-forest-ink">{stitchHours}</dd>
                </div>
              )}
              {dimensions && (
                <div className="py-3.5 flex items-baseline justify-between gap-4">
                  <dt className="text-xs sm:text-sm text-muted-olive">ابعاد / قطر کارگاه</dt>
                  <dd className="text-sm sm:text-base font-medium text-forest-ink">{dimensions}</dd>
                </div>
              )}
              {threadType && (
                <div className="py-3.5 flex items-baseline justify-between gap-4">
                  <dt className="text-xs sm:text-sm text-muted-olive">جنس نخ و پارچه</dt>
                  <dd className="text-sm sm:text-base font-medium text-forest-ink">{threadType}</dd>
                </div>
              )}
            </dl>
          )}

          {ctaText && ctaLink && (
            <div className="mt-8">
              <Link
                href={ctaLink}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-lg bg-sage-cta text-alabaster text-sm sm:text-base font-medium hover:bg-moss-ink transition-[background-color,transform] duration-150 ease-out enabled:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-ink"
              >
                <span>{ctaText}</span>
                <span aria-hidden="true" className="inline-block rtl:-scale-x-100">→</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default MacroStitchSpotlight;
