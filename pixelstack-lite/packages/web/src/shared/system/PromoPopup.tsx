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
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[380px] z-[9999]"
      style={{ animation: 'promoSlideIn 0.5s ease-out' }}
    >
      <div className="bg-gradient-to-br from-indigo-600 via-blue-600 to-indigo-700 text-white rounded-2xl shadow-2xl shadow-indigo-500/20 p-5">
        <div className="flex items-start gap-4">
          <div className="shrink-0 w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-lg font-bold">
            PS
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-sm mb-1">PixelStack Lite</p>
            <p className="text-xs text-white/70 leading-relaxed mb-3">
              An early prototype built with care and dedication by{' '}
              <span className="text-white font-medium">Matin Sanei</span>.
              Created with love and respect for you.
            </p>
            <p className="text-[10px] text-white/40 uppercase tracking-wider">
              v1.0 — Early Access
            </p>
          </div>
          <button
            onClick={() => setShow(false)}
            className="shrink-0 text-white/40 hover:text-white/80 transition-colors text-xs"
          >
            Dismiss
          </button>
        </div>
      </div>

      <style>{`
        @keyframes promoSlideIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
