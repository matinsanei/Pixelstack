"use client";

import React, { useState, useEffect } from "react";

const SPLASH_INTERVAL = 30 * 60 * 1000;
const SPLASH_DURATION = 1800;

function shouldShowSplash(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const last = localStorage.getItem("ps_splash_ts");
    if (!last) return true;
    return Date.now() - Number(last) > SPLASH_INTERVAL;
  } catch {
    return true;
  }
}

function markSplashShown() {
  try {
    localStorage.setItem("ps_splash_ts", String(Date.now()));
  } catch {}
}

export default function SplashScreen() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!shouldShowSplash()) return;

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
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-white dark:bg-[#0c0c0e]"
      style={{
        animation: `splashFadeOut 0.5s ease-in ${SPLASH_DURATION - 500}ms forwards`,
      }}
    >
      <style>{`
        @keyframes splashFadeOut {
          to { opacity: 0; pointer-events: none; }
        }
        @keyframes splashLogoIn {
          0% { opacity: 0; transform: scale(0.8); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes splashLineGrow {
          0% { width: 0; }
          100% { width: 48px; }
        }
        @keyframes splashDotPulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
      `}</style>

      {/* Subtle grid */}
      <div
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
        style={{
          backgroundImage:
            "linear-gradient(#e5e7eb 1px, transparent 1px), linear-gradient(90deg, #e5e7eb 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative flex flex-col items-center gap-5">
        {/* Logo */}
        <div
          className="w-16 h-16 rounded-2xl bg-[#6366f1] dark:bg-[#818cf8] flex items-center justify-center shadow-lg shadow-indigo-500/20"
          style={{ animation: "splashLogoIn 0.6s cubic-bezier(0.16, 1, 0.3, 1)" }}
        >
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <rect x="2" y="2" width="12" height="12" rx="3" fill="white" opacity="0.9" />
            <rect x="18" y="2" width="12" height="12" rx="3" fill="white" opacity="0.6" />
            <rect x="2" y="18" width="12" height="12" rx="3" fill="white" opacity="0.6" />
            <rect x="18" y="18" width="12" height="12" rx="3" fill="white" opacity="0.35" />
          </svg>
        </div>

        {/* Brand */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            PixelStack
          </h1>
          <p className="text-xs mt-1.5 tracking-[0.25em] uppercase text-gray-400 dark:text-gray-500 font-medium">
            Enterprise
          </p>
        </div>

        {/* Line */}
        <div
          className="h-px bg-gray-200 dark:bg-gray-800"
          style={{ animation: "splashLineGrow 0.8s ease 0.4s both" }}
        />

        {/* Dots */}
        <div className="flex gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-1.5 h-1.5 rounded-full bg-[#6366f1] dark:bg-[#818cf8]"
              style={{ animation: `splashDotPulse 1.2s ease ${i * 0.2}s infinite` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
