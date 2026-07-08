'use client';

import { useEffect, useState } from 'react';

const KEY = 'pixelstack_promo_ts';
const INTERVAL = 20 * 60 * 1000;
const DURATION = 3 * 60 * 1000;

export function PromoPopup() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const lastShown = localStorage.getItem(KEY);
    if (lastShown && Date.now() - Number(lastShown) < INTERVAL) return;

    const timer = setTimeout(() => {
      setShow(true);
      localStorage.setItem(KEY, String(Date.now()));
      setTimeout(() => setShow(false), DURATION);
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  if (!show) return null;

  return (
    <div
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[360px] z-[9999]"
      style={{ animation: 'promoSlideIn 0.5s ease-out' }}
    >
      <div className="bg-white dark:bg-[#141414] border border-neutral-200 dark:border-white/[0.08] rounded-2xl shadow-xl shadow-black/5 dark:shadow-black/40 p-5">
        <div className="flex items-start gap-4">
          <div className="shrink-0 w-10 h-10 rounded-xl bg-indigo-500/10 dark:bg-indigo-500/15 flex items-center justify-center">
            <span className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">PS</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm text-neutral-900 dark:text-white mb-1">PixelStack Lite</p>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed mb-2">
              An early prototype built with care by{' '}
              <span className="text-neutral-700 dark:text-neutral-200 font-medium">Matin Sanei</span>.
              Created with love and respect for you.
            </p>
            <p className="text-[10px] text-neutral-400 dark:text-neutral-600 uppercase tracking-wider">
              v1.0 — Early Access
            </p>
          </div>
          <button
            onClick={() => setShow(false)}
            className="shrink-0 text-neutral-300 dark:text-neutral-600 hover:text-neutral-500 dark:hover:text-neutral-400 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>

      <style>{`
        @keyframes promoSlideIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
