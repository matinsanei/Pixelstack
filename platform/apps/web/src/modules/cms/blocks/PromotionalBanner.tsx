"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { walkQualityLadder, LADDER_IN_VIEW, getQualityUrl } from "@/lib/progressive-image";
import type { StrapiMedia } from "@/lib/progressive-image";

interface MediaObject extends StrapiMedia {}

interface PromotionalBannerProps {
  title: string;
  subtitle: string;
  button_text?: string;
  button_link?: string;
  background_image?: MediaObject[];
  /** Optional Phase 2 extension fields (backward-compatible) */
  whatsappUrl?: string;
  leadTimeText?: string;
  steps?: string[];
}

const DEFAULT_STEPS = [
  "انتخاب ابعاد کارگاه و طرح دلخواه",
  "هماهنگی رنگ پارچه کتان و نخ دمسه",
  "تایید طرح نهایی و دوخت دست‌دوز",
];

const PromotionalBanner: React.FC<PromotionalBannerProps> = ({
  title,
  subtitle,
  button_text,
  button_link,
  background_image,
  whatsappUrl,
  leadTimeText,
  steps,
}) => {
  const media = background_image?.[0];

  const [bgSrc, setBgSrc] = useState<string | null>(null);
  const [isHighQuality, setIsHighQuality] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!media || started.current) return;

    const thumbUrl = getQualityUrl(media, "thumbnail");
    setBgSrc(thumbUrl);

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || started.current) return;
        started.current = true;
        observer.disconnect();

        walkQualityLadder(media, LADDER_IN_VIEW, (url, quality) => {
          setBgSrc(url);
          if (quality === "large" || quality === "original") setIsHighQuality(true);
        });
      },
      { rootMargin: "300px" }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [media]);

  const stepItems = steps && steps.length > 0 ? steps.slice(0, 3) : DEFAULT_STEPS;

  return (
    <section
      ref={sectionRef}
      className="relative mx-3 sm:mx-5 my-4 overflow-hidden rounded-[20px] bg-sage-core text-forest-ink"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 min-h-[420px] lg:min-h-[520px]">
        {/* Media half (graceful matte sage fallback when omitted) */}
        <div className="relative min-h-[300px] lg:min-h-full overflow-hidden rounded-[14px] lg:rounded-e-none bg-sage-core m-1.5 lg:m-0">
          {media && bgSrc ? (
            <>
              <div
                className={`absolute inset-0 bg-cover bg-center transition-all duration-700 ${
                  isHighQuality ? "scale-100 blur-0" : "scale-[1.03] blur-[2px]"
                }`}
                style={{ backgroundImage: `url(${bgSrc})` }}
                aria-hidden="true"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-footer-bg/30 via-transparent to-transparent"
                aria-hidden="true"
              />
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-10">
              <Image
                src="/images/sara-logo-cream.png"
                alt="Sara Studio"
                width={260}
                height={90}
                unoptimized
                className="opacity-35 object-contain"
                dir="ltr"
              />
            </div>
          )}
        </div>

        {/* Content half — STRICT WCAG AA: #172118 Forest Ink on #8CA86E Sage (6.27:1) */}
        <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 xl:px-20 text-start">
          <div className="max-w-lg">
            <h2 className="font-heading text-2xl sm:text-3xl lg:text-4xl font-medium leading-[1.35] rtl:leading-[1.45] tracking-normal text-[#172118]">
              {title}
            </h2>

            {subtitle && (
              <p className="mt-4 text-sm sm:text-base leading-[1.75] text-[#172118]/90">
                {subtitle}
              </p>
            )}

            <ol className="mt-6 space-y-2.5 border-t border-[#172118]/20 pt-5">
              {stepItems.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-baseline gap-3 text-sm sm:text-base text-[#172118]"
                >
                  <span className="text-xs font-semibold tabular-nums text-[#172118]/75 shrink-0">
                    {`0${idx + 1}`.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            {leadTimeText && (
              <p className="mt-4 text-xs sm:text-sm font-medium text-[#172118]/85">
                {leadTimeText}
              </p>
            )}

            {/* Phase 2 extension slot: 4-step Bottom Sheet custom commission builder */}
            <div className="mt-7 flex flex-wrap items-center gap-5">
              {button_text && button_link && (
                <Link
                  href={button_link}
                  className="inline-flex items-center gap-2 px-7 py-3 rounded-lg bg-[#5B7344] text-[#FAF7F2] text-sm sm:text-base font-medium hover:bg-[#425531] transition-[background-color,transform] duration-150 ease-out enabled:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172118]"
                >
                  <span>{button_text}</span>
                  <svg
                    className="h-4 w-4 rtl:-scale-x-100"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3"
                    />
                  </svg>
                </Link>
              )}

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center py-2 text-sm sm:text-base font-medium text-[#172118] border-b border-[#172118]/70 hover:border-[#172118] transition-colors duration-200"
                >
                  مشورت در واتساپ
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PromotionalBanner;
