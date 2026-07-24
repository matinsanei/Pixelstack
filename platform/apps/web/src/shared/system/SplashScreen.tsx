"use client";

import React, { useState, useEffect } from "react";

const SPLASH_INTERVAL = 30 * 60 * 1000; // 30 minutes
const SPLASH_DURATION = 2200; // 2.2s total
const FADE_IN = 400;
const FADE_OUT = 600;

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
  const [phase, setPhase] = useState<"hidden" | "in" | "show" | "out">("hidden");

  useEffect(() => {
    if (!shouldShowSplash()) return;

    // Determine dark/light from html class or system preference
    const isDark =
      document.documentElement.classList.contains("dark") ||
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    setPhase("in");
    setVisible(true);

    const showTimer = setTimeout(() => setPhase("show"), FADE_IN);
    const holdTimer = setTimeout(() => setPhase("out"), SPLASH_DURATION - FADE_OUT);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      setPhase("hidden");
      markSplashShown();
    }, SPLASH_DURATION);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(holdTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      style={{
        opacity: phase === "in" ? 0 : phase === "out" ? 0 : 1,
        transition: `opacity ${phase === "in" ? FADE_IN : FADE_OUT}ms ease-${phase === "in" ? "out" : "in"}`,
        backgroundColor: "var(--splash-bg)",
      }}
      role="presentation"
      aria-hidden="true"
    >
      <style>{`
        :root { --splash-bg: #ffffff; --splash-text: #0c0c0e; --splash-sub: #6b7280; --splash-line: #e5e7eb; --splash-accent: #4f46e5; }
        .dark { --splash-bg: #0c0c0e; --splash-text: #f5f5f5; --splash-sub: #9ca3af; --splash-line: #262626; --splash-accent: #818cf8; }
        @media (prefers-color-scheme: dark) { :root:not(.light) { --splash-bg: #0c0c0e; --splash-text: #f5f5f5; --splash-sub: #9ca3af; --splash-line: #262626; --splash-accent: #818cf8; } }
      `}</style>

      {/* Subtle grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(var(--splash-line) 1px, transparent 1px), linear-gradient(90deg, var(--splash-line) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Main content */}
      <div
        className="relative flex flex-col items-center gap-6"
        style={{
          opacity: phase === "in" ? 0 : 1,
          transform: phase === "in" ? "translateY(8px)" : "translateY(0)",
          transition: `all ${FADE_IN}ms cubic-bezier(0.16, 1, 0.3, 1)`,
        }}
      >
        {/* Logo mark */}
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{
            backgroundColor: "var(--splash-accent)",
            boxShadow: `0 0 0 1px var(--splash-line), 0 8px 32px color-mix(in srgb, var(--splash-accent) 20%, transparent)`,
          }}
        >
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
            <rect x="2" y="2" width="12" height="12" rx="2" fill="white" opacity="0.9" />
            <rect x="18" y="2" width="12" height="12" rx="2" fill="white" opacity="0.6" />
            <rect x="2" y="18" width="12" height="12" rx="2" fill="white" opacity="0.6" />
            <rect x="18" y="18" width="12" height="12" rx="2" fill="white" opacity="0.35" />
          </svg>
        </div>

        {/* Brand name */}
        <div className="text-center">
          <h1
            className="text-2xl font-bold tracking-tight"
            style={{ color: "var(--splash-text)" }}
          >
            PixelStack
          </h1>
          <p
            className="text-sm mt-1 tracking-wide uppercase"
            style={{ color: "var(--splash-sub)", letterSpacing: "0.2em" }}
          >
            Enterprise
          </p>
        </div>

        {/* Subtle line */}
        <div
          className="w-12 h-px"
          style={{
            backgroundColor: "var(--splash-line)",
            opacity: phase === "show" ? 1 : 0,
            transition: `opacity 800ms ease`,
          }}
        />

        {/* Loading indicator */}
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-1 h-1 rounded-full"
              style={{
                backgroundColor: "var(--splash-accent)",
                opacity: phase === "show" ? 1 : 0,
                transition: `opacity 600ms ease ${i * 150}ms`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
