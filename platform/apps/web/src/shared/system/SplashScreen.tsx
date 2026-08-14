"use client";

import React, { useState, useEffect } from "react";
import { useLocale } from "next-intl";
import { branding } from "@/config/branding";
import SmileLoader, { SWING_PERIOD } from "./SmileLoader";

const SPLASH_INTERVAL = 30 * 60 * 1000;
const FADE_DURATION = 500;
// Always play at least one full swing before fading out, plus a small buffer.
const SPLASH_DURATION = SWING_PERIOD * 1000 + FADE_DURATION + 400;

function shouldShowSplash(): boolean {
  if (typeof window === "undefined") return false;
  // Splash is a brand moment for the landing page ONLY. A 2.5s full-screen
  // overlay on product/other pages destroys LCP (mobile Lighthouse was ~30)
  // and is bad UX for users arriving mid-funnel (e.g. from search engines).
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path !== "/" && path !== "/fa" && path !== "/en") return false;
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
  const locale = useLocale();
  const companyName = locale === "fa" ? branding.companyNameFa : branding.companyName;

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
        @keyframes splashBrandIn {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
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

      <div className="relative flex flex-col items-center gap-6">
        {/* Smile pendulum */}
        <SmileLoader />

        {/* Brand */}
        <div className="text-center" style={{ animation: "splashBrandIn 0.6s ease 0.2s both" }}>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
            {companyName}
          </h1>
          <p className="text-xs mt-1.5 tracking-[0.25em] uppercase text-gray-400 dark:text-gray-500 font-medium">
            Enterprise
          </p>
        </div>
      </div>
    </div>
  );
}