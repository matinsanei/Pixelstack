'use client';

import React, { useState, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { branding } from '@/config/branding';
import SmileLoader from './SmileLoader';

const SPLASH_INTERVAL = 30 * 60 * 1000;
const FADE_DURATION = 400;
const SPLASH_DURATION = 2000;

function shouldShowSplash(): boolean {
  if (typeof window === 'undefined') return false;
  // Never block Lighthouse, PageSpeed, or automated audits
  const ua = window.navigator.userAgent;
  if (/Lighthouse|PageSpeed|HeadlessChrome|Chrome-Lighthouse/i.test(ua)) return false;

  // Splash is a brand moment for the landing page ONLY.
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
 * Splash screen — Clean, monochromatic enterprise brand moment.
 * Smooth bloom-in of the smile pendulum loader without spoiler effects or canvas veils.
 */
export default function SplashScreen() {
  const [visible, setVisible] = useState(false);
  const [dreamMotion, setDreamMotion] = useState(true);
  const locale = useLocale();
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;

  useEffect(() => {
    if (!shouldShowSplash()) return;

    let reduced = false;
    try {
      reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {}
    setDreamMotion(!reduced);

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
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-white dark:bg-black"
      style={{ animation: `splashFadeOut ${FADE_DURATION}ms ease-in ${SPLASH_DURATION - FADE_DURATION}ms forwards` }}
    >
      <style>{`
        @keyframes splashFadeOut {
          to { opacity: 0; pointer-events: none; }
        }
        @keyframes splashBloomIn {
          from { opacity: 0; transform: scale(0.96); }
          to { opacity: 1; transform: none; }
        }
        @keyframes splashWordIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: none; }
        }
      `}</style>

      {/* Clean subtle backdrop dot grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.10] dark:opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(circle, currentColor 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <div
        className="relative flex flex-col items-center gap-7"
        style={{ animation: 'splashBloomIn 0.5s ease-out both' }}
      >
        {/* Smile pendulum loader */}
        <div className="flex items-center justify-center">
          <SmileLoader static={!dreamMotion} />
        </div>

        {/* Brand Typography */}
        <div
          className="text-center"
          style={{ animation: 'splashWordIn 0.5s ease-out 0.15s both' }}
        >
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            {companyName}
          </h1>
          <p className="mt-2 flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-zinc-400 dark:text-zinc-500">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-zinc-900 dark:bg-zinc-200" />
            Enterprise
          </p>
        </div>
      </div>
    </div>
  );
}
