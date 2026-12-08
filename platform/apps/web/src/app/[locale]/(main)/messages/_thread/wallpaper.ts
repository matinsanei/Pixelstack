/* Chat wallpaper presets, styles and persistence. No React runtime
 * dependency (only a type import) — safe to import from anywhere.
 * Theme-aware: defaults read the app theme (html `.dark` class) so a light
 * visitor gets the light base + dark pattern dots, dark visitors keep the
 * original near-black base. User picks are stored as-is. */

import type { CSSProperties } from "react";

// Chat backgrounds (mono-doodle default; user can tint via the picker).
// Dark palette first (legacy order), light tints appended at the end.
export const WALLPAPER_COLORS = [
  "#000000", "#0a0a0a", "#17171a", "#0e1621", "#17212b", "#212121", "#1a2b3c", "#2b2140", "#0f2b22",
  "#ffffff", "#f4f4f5", "#ffeedd",
] as const;
export const WALLPAPER_PATTERNS = ["doodles", "dots", "grid", "diagonal", "none"] as const;
export interface Wallpaper { color: string; pattern: (typeof WALLPAPER_PATTERNS)[number] }
export const DEFAULT_WALLPAPER_DARK: Wallpaper = { color: "#000000", pattern: "doodles" };
export const DEFAULT_WALLPAPER_LIGHT: Wallpaper = { color: "#f4f4f5", pattern: "doodles" };

// Convenience alias kept for existing call sites (dark contract).
export const DEFAULT_WALLPAPER = DEFAULT_WALLPAPER_DARK;

export function isLightTheme(): boolean {
  try {
    return !document.documentElement.classList.contains("dark");
  } catch {
    return false;
  }
}

export function defaultWallpaper(): Wallpaper {
  return isLightTheme() ? DEFAULT_WALLPAPER_LIGHT : DEFAULT_WALLPAPER_DARK;
}

export function wallpaperStyle(w: Wallpaper): CSSProperties {
  const light = isLightTheme();
  const dot = light ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.13)";
  const images: Record<Wallpaper["pattern"], string | undefined> = {
    doodles: undefined,
    dots: `radial-gradient(${dot} 1px, transparent 1.4px)`,
    grid: `linear-gradient(${dot} 1px, transparent 1px), linear-gradient(90deg, ${dot} 1px, transparent 1px)`,
    diagonal: `repeating-linear-gradient(45deg, ${dot} 0 1px, transparent 1px 14px)`,
    none: undefined,
  };
  return { backgroundColor: w.color, backgroundImage: images[w.pattern], backgroundSize: "22px 22px" };
}

export function wallpaperClass(w: Wallpaper): string {
  return w.pattern === "doodles" ? "doodles" : "";
}

export function loadWallpaper(): Wallpaper {
  try {
    const raw = localStorage.getItem("dm-wallpaper");
    if (raw) {
      const p = JSON.parse(raw) as Partial<Wallpaper>;
      if (p.color && (WALLPAPER_PATTERNS as readonly string[]).includes(p.pattern ?? "")) {
        return { color: p.color, pattern: (p.pattern ?? "dots") as Wallpaper["pattern"] };
      }
    }
  } catch {
    /* ignore */
  }
  return defaultWallpaper();
}
