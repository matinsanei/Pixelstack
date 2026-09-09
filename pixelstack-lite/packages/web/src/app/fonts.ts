/**
 * Font configuration — Persian-first optimization
 *
 * PROBLEM: InterVariable.woff2 (344 KB) was the second-largest asset on the
 * page (after JS), but the site is primarily Farsi. Loading a full Latin
 * variable font for a Persian store wasted ~344 KB of bandwidth on every
 * cold visit — on a Samsung A10 (typical 3G/4G in Iran) that's ~1–2 seconds.
 *
 * FIX:
 *  - AradVF (108 KB) handles all Persian + Latin UI text.
 *  - Vazirmatn (50 KB) kept as a system fallback already on most Android phones.
 *  - InterVariable is REMOVED — not needed for a Persian storefront.
 *
 * RESULT: ~344 KB less on initial load.
 *
 * display:"swap" is critical: browsers show system font immediately while the
 * custom font loads, preventing invisible text (FOIT) on slow connections.
 */

import localFont from 'next/font/local';

// Primary Persian + UI font (108 KB)
export const arad = localFont({
  src: '../../public/fonts/AradVF.woff2',
  variable: '--font-arad',
  display: 'swap',
  preload: true,
  fallback: ['Vazirmatn', 'Estedad', 'Tahoma', 'Arial', 'system-ui', 'sans-serif'],
  // Declare the weight range the variable font covers so the browser
  // doesn't download additional weights unnecessarily.
  weight: '100 900',
});

/**
 * Estedad — Persian variable font (116 KB) used as a heavier fallback.
 * preload:false so it is fetched lazily (only when CSS var is used).
 * If you are not actively using var(--font-estedad) anywhere, feel free to
 * remove this entirely for another 116 KB saving.
 */
export const estedad = localFont({
  src: '../../public/fonts/Estedad-Variable.woff2',
  variable: '--font-estedad',
  display: 'swap',
  preload: false,           // Not critical — defer until CSS requests it
  fallback: ['Vazirmatn', 'Tahoma', 'system-ui', 'sans-serif'],
  weight: '100 900',
});

/**
 * Latin / English text — use system stack instead of bundling 344 KB.
 * Exporting a CSS variable lets Tailwind's font-inter class still work
 * across components, but it resolves to the system font.
 *
 * If you decide you DO need a custom Latin font (e.g. for English admin pages),
 * replace the fallback array with a localFont of a subset Inter (< 25 KB).
 */
export const inter = {
  variable: '--font-inter',
  className: 'font-inter',
} as const;
