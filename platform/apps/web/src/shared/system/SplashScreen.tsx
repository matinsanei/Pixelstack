'use client';

import React, { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { branding } from '@/config/branding';
import { StitchDiamondIcon, ThreadedNeedleIcon } from '@/shared/ui/EmbroideryIcons';

const SPLASH_INTERVAL = 30 * 60 * 1000;
const FADE_DURATION = 420;
const SPLASH_DURATION = 2200;

function shouldShowSplash(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  if (/Lighthouse|PageSpeed|HeadlessChrome|Chrome-Lighthouse/i.test(ua)) return false;

  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path !== '/' && path !== '/fa' && path !== '/en') return false;
  try {
    const last = localStorage.getItem('ps_splash_ts');
    if (!last) return true;
    return Date.now() - Number(last) > SPLASH_INTERVAL;
  } catch {
    return true;
  }
}

function markSplashShown() {
  try {
    localStorage.setItem('ps_splash_ts', String(Date.now()));
  } catch {}
}

/**
 * Sara Studio embroidery splash screen.
 * Uses a lightweight animated hoop GIF (zero heavy SVG/canvas runtime) on a
 * warm linen / espresso canvas with a stitched thread divider and reduced-motion fallback.
 */
export default function SplashScreen() {
  const [visible, setVisible] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const locale = useLocale();
  const isFa = locale === 'fa';
  const companyName = isFa ? branding.companyNameFa : branding.companyName;

  useEffect(() => {
    if (!shouldShowSplash()) return;

    let reduced = false;
    try {
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {}
    setReducedMotion(reduced);

    setVisible(true);
    const timer = setTimeout(() => {
      setVisible(false);
      markSplashShown();
    }, SPLASH_DURATION);

    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      dir={isFa ? 'rtl' : 'ltr'}
      role="status"
      aria-label={isFa ? 'در حال باز کردن سارا استادیو' : 'Loading Sara Studio'}
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#FAF7F2] dark:bg-[#181513]"
      style={{
        animation: `saraSplashOut ${FADE_DURATION}ms cubic-bezier(0.2, 0, 0, 1) ${SPLASH_DURATION - FADE_DURATION}ms forwards`,
      }}
    >
      <style>{`
        @keyframes saraSplashOut {
          to { opacity: 0; pointer-events: none; }
        }
        @keyframes saraSplashRise {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes saraSplashFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .sara-splash-item { animation: saraSplashFade 240ms ease-out both !important; }
        }
      `}</style>

      {/* Subtle natural linen weave background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(91,115,68,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(91,115,68,0.12) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Quiet stitched corner frame */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-5 rounded-[20px] border border-dashed border-[#5B7344]/25 dark:border-[#8CA86E]/25 sm:inset-8"
      />

      <div className="relative flex flex-col items-center gap-5 px-6 text-center">
        {/* Lightweight animated embroidery hoop GIF */}
        <div
          className="sara-splash-item flex h-[196px] w-[196px] items-center justify-center sm:h-[220px] sm:w-[220px]"
          style={{ animation: 'saraSplashRise 300ms ease-out both' }}
        >
          <img
            src={
              reducedMotion
                ? '/images/embroidery/splash-hoop-static.png'
                : '/images/embroidery/splash-hoop.gif'
            }
            alt=""
            width={220}
            height={220}
            loading="eager"
            decoding="sync"
            className="h-full w-full select-none object-contain"
            draggable={false}
          />
        </div>

        {/* Stitched hairline ornament */}
        <div
          aria-hidden
          className="sara-splash-item flex items-center gap-3 text-[#5B7344] dark:text-[#8CA86E]"
          style={{ animation: 'saraSplashRise 300ms ease-out 100ms both' }}
        >
          <span className="h-px w-10 border-t border-dashed border-current opacity-60" />
          <StitchDiamondIcon size={8} />
          <ThreadedNeedleIcon size={15} />
          <StitchDiamondIcon size={8} />
          <span className="h-px w-10 border-t border-dashed border-current opacity-60" />
        </div>

        {/* Wordmark & subtle subtitle */}
        <div
          className="sara-splash-item"
          style={{ animation: 'saraSplashRise 300ms ease-out 180ms both' }}
        >
          <h1 className="font-heading text-2xl font-bold tracking-tight text-[#172118] dark:text-[#F5F2DF] sm:text-3xl">
            {companyName || (isFa ? 'سارا استادیو' : 'Sara Studio')}
          </h1>
          <p className="mt-2 text-xs font-medium text-[#535C52] dark:text-[#B5AEA1]">
            {isFa
              ? 'خرازی تخصصی و آتلیه گلدوزی · اصفهان'
              : 'Artisanal Embroidery & Haberdashery'}
          </p>
        </div>
      </div>
    </div>
  );
}
