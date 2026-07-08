'use client';

import { useEffect, useState } from 'react';

const KEY = 'pixelstack_splash_ts';
const INTERVAL = 20 * 60 * 1000;

const squares = [
  { delay: 0, color: 'bg-indigo-500', size: 'w-8 h-8' },
  { delay: 0.1, color: 'bg-violet-500', size: 'w-8 h-8' },
  { delay: 0.2, color: 'bg-blue-500', size: 'w-8 h-8' },
  { delay: 0.3, color: 'bg-indigo-400', size: 'w-8 h-8' },
];

export function SplashScreen() {
  const [show, setShow] = useState(false);
  const [exit, setExit] = useState(false);

  useEffect(() => {
    const lastShown = localStorage.getItem(KEY);
    if (lastShown && Date.now() - Number(lastShown) < INTERVAL) return;

    setShow(true);
    localStorage.setItem(KEY, String(Date.now()));

    const exitTimer = setTimeout(() => setExit(true), 2200);
    const hideTimer = setTimeout(() => setShow(false), 2800);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white dark:bg-[#0a0a0b]"
      style={{
        opacity: exit ? 0 : 1,
        transition: 'opacity 0.6s ease-in-out',
      }}
    >
      <div className="grid grid-cols-2 gap-2 mb-8" style={{
        opacity: exit ? 0 : 1,
        transform: exit ? 'scale(0.95)' : 'scale(1)',
        transition: 'all 0.4s ease-in-out',
      }}>
        {squares.map((s, i) => (
          <div
            key={i}
            className={`${s.size} ${s.color} rounded-xl`}
            style={{
              opacity: 0,
              animation: `splashSquare 0.4s ease-out ${s.delay}s forwards`,
            }}
          />
        ))}
      </div>

      <p
        className="text-sm text-neutral-400 dark:text-neutral-600 font-medium tracking-wide"
        style={{
          opacity: 0,
          animation: 'splashText 0.4s ease-out 0.5s forwards',
        }}
      >
        PixelStack
      </p>

      <style>{`
        @keyframes splashSquare {
          from { opacity: 0; transform: scale(0); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes splashText {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
