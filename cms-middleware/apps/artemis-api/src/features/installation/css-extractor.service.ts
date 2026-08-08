// src/features/installation/css-extractor.service.ts
import { createGenerator } from '@unocss/core';
import presetWind from '@unocss/preset-wind';
import { logger } from '../../config/logger';

export interface CssExtractionResult {
  css: string;
}

/**
 * CSS Extractor Service – Enterprise Edition
 *
 * Uses the UnoCSS engine to:
 *  1. Parse a bundled JavaScript string and extract all used Tailwind classes.
 *  2. Generate a minimal, scoped CSS stylesheet (double‑class specificity).
 *  3. Optionally prepend raw external CSS (e.g. from third‑party libraries like Swiper).
 *  4. Cache the result using an FNV‑1a content hash for instant re‑compilation.
 */
export class CssExtractorService {
  private static instance: CssExtractorService;

  // The UnoCSS generator is created once; its initialization is stored as a promise.
  private readonly generatorPromise: ReturnType<typeof createGenerator>;

  // In‑memory cache keyed by "pluginId‑hash".
  private cache = new Map<string, string>();

  private constructor() {
    this.generatorPromise = createGenerator({
      presets: [
        presetWind({
          preflight: false,                        // never pollute host globals
          important: '.artemis-root.artemis-root', // scoping via important prefix
        }),
      ],
      theme: {
        colors: {
          // ═══════════════════════════════════════════════
          // Map every standard Tailwind color to a dynamic
          // CSS custom property (var(--art-{color}-{shade})).
          // The actual values are injected by the host at
          // runtime to enable automatic dark/light inversion.
          // ═══════════════════════════════════════════════
          slate: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-slate-${s})`]),
          ),
          gray: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-gray-${s})`]),
          ),
          zinc: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-zinc-${s})`]),
          ),
          neutral: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-neutral-${s})`]),
          ),
          stone: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-stone-${s})`]),
          ),
          red: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-red-${s})`]),
          ),
          orange: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-orange-${s})`]),
          ),
          amber: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-amber-${s})`]),
          ),
          yellow: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-yellow-${s})`]),
          ),
          lime: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-lime-${s})`]),
          ),
          green: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-green-${s})`]),
          ),
          emerald: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-emerald-${s})`]),
          ),
          teal: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-teal-${s})`]),
          ),
          cyan: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-cyan-${s})`]),
          ),
          sky: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-sky-${s})`]),
          ),
          blue: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-blue-${s})`]),
          ),
          indigo: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-indigo-${s})`]),
          ),
          violet: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-violet-${s})`]),
          ),
          purple: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-purple-${s})`]),
          ),
          fuchsia: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-fuchsia-${s})`]),
          ),
          pink: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-pink-${s})`]),
          ),
          rose: Object.fromEntries(
            [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(s => [s, `var(--art-rose-${s})`]),
          ),
          white: 'var(--art-white)',
          black: 'var(--art-black)',
        },
      },
    });
  }

  private static fnv1a(str: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash;
  }

  public static getInstance(): CssExtractorService {
    if (!CssExtractorService.instance) {
      CssExtractorService.instance = new CssExtractorService();
    }
    return CssExtractorService.instance;
  }

  /**
   * Generate scoped, tokenized CSS for the given JavaScript bundle.
   * The result is cached under a key built from pluginId and a hash of the JS code.
   */
  async processBundle(jsCode: string, pluginId: string): Promise<CssExtractionResult> {
    logger.info({ pluginId }, '[CSS Extractor] Generating CSS with UnoCSS');

    const hash = CssExtractorService.fnv1a(jsCode).toString(36);
    const cacheKey = `${pluginId}-${hash}`;

    const cached = this.cache.get(cacheKey);
    if (cached) {
      logger.debug({ pluginId }, '[CSS Extractor] Cache hit');
      return { css: cached };
    }

    try {
      const generator = await this.generatorPromise;
      const { css } = await generator.generate(jsCode, {
        minify: true,
        preflights: false,
      });

      this.cache.set(cacheKey, css);
      logger.info({ pluginId, cssLength: css.length }, '[CSS Extractor] UnoCSS generated successfully');
      return { css };
    } catch (error) {
      logger.error({ error, pluginId }, '[CSS Extractor] UnoCSS generation failed');
      return { css: '' };
    }
  }

  /**
   * Enhanced bundle processing that also accepts raw external CSS (e.g. from
   * third‑party libraries like Swiper). The external CSS is prepended to the
   * scoped UnoCSS output, resulting in a single self‑contained stylesheet.
   *
   * @param jsCode      The bundled plugin JavaScript (for UnoCSS extraction).
   * @param pluginId    The plugin identifier.
   * @param externalCss Array of raw CSS strings to include before the scoped styles.
   */
  async processBundleWithExternal(
    jsCode: string,
    pluginId: string,
    externalCss: string[] = [],
  ): Promise<CssExtractionResult> {
    // Generate the scoped, tokenized UnoCSS portion.
    const { css: scopedCss } = await this.processBundle(jsCode, pluginId);

    // Self-contained CSS variable definitions
    // These ensure the plugin works even if the host doesn't have Tailwind/CSS variables
    const cssVariables = this.generateCSSVariables();

    // Concatenate: CSS variables first → external CSS → scoped CSS
    const combinedCss = [cssVariables, ...externalCss, scopedCss]
      .filter(Boolean)
      .join('\n');

    return { css: combinedCss };
  }

  /**
   * Generate self-contained CSS variable definitions.
   * This ensures the plugin works on ANY host, even without Tailwind.
   */
  private generateCSSVariables(): string {
    return `
/* Artemis Self-Contained Theme Variables */
.artemis-root {
  /* Grays */
  --art-gray-50: #f9fafb; --art-gray-100: #f3f4f6; --art-gray-200: #e5e7eb;
  --art-gray-300: #d1d5db; --art-gray-400: #9ca3af; --art-gray-500: #6b7280;
  --art-gray-600: #4b5563; --art-gray-700: #374151; --art-gray-800: #1f2937;
  --art-gray-900: #111827; --art-gray-950: #030712;
  --art-white: #ffffff; --art-black: #000000;

  /* Blues */
  --art-blue-50: #eff6ff; --art-blue-100: #dbeafe; --art-blue-200: #bfdbfe;
  --art-blue-300: #93c5fd; --art-blue-400: #60a5fa; --art-blue-500: #3b82f6;
  --art-blue-600: #2563eb; --art-blue-700: #1d4ed8; --art-blue-800: #1e40af;
  --art-blue-900: #1e3a8a; --art-blue-950: #172554;

  /* Greens */
  --art-green-50: #f0fdf4; --art-green-100: #dcfce7; --art-green-200: #bbf7d0;
  --art-green-300: #86efac; --art-green-400: #4ade80; --art-green-500: #22c55e;
  --art-green-600: #16a34a; --art-green-700: #15803d; --art-green-800: #166534;
  --art-green-900: #14532d; --art-green-950: #052e16;

  /* Reds */
  --art-red-50: #fef2f2; --art-red-100: #fee2e2; --art-red-200: #fecaca;
  --art-red-300: #fca5a5; --art-red-400: #f87171; --art-red-500: #ef4444;
  --art-red-600: #dc2626; --art-red-700: #b91c1c; --art-red-800: #991b1b;
  --art-red-900: #7f1d1d; --art-red-950: #450a0a;

  /* Yellows */
  --art-yellow-50: #fefce8; --art-yellow-100: #fef9c3; --art-yellow-200: #fef08a;
  --art-yellow-300: #fde047; --art-yellow-400: #facc15; --art-yellow-500: #eab308;
  --art-yellow-600: #ca8a04; --art-yellow-700: #a16207; --art-yellow-800: #854d0e;
  --art-yellow-900: #713f12; --art-yellow-950: #422006;

  /* Purples */
  --art-purple-50: #faf5ff; --art-purple-100: #f3e8ff; --art-purple-200: #e9d5ff;
  --art-purple-300: #d8b4fe; --art-purple-400: #c084fc; --art-purple-500: #a855f7;
  --art-purple-600: #9333ea; --art-purple-700: #7e22ce; --art-purple-800: #6b21a8;
  --art-purple-900: #581c87; --art-purple-950: #3b0764;

  /* Pinks */
  --art-pink-50: #fdf2f8; --art-pink-100: #fce7f3; --art-pink-200: #fbcfe8;
  --art-pink-300: #f9a8d4; --art-pink-400: #f472b6; --art-pink-500: #ec4899;
  --art-pink-600: #db2777; --art-pink-700: #be185d; --art-pink-800: #9d174d;
  --art-pink-900: #831843; --art-pink-950: #500724;

  /* Indigos */
  --art-indigo-50: #eef2ff; --art-indigo-100: #e0e7ff; --art-indigo-200: #c7d2fe;
  --art-indigo-300: #a5b4fc; --art-indigo-400: #818cf8; --art-indigo-500: #6366f1;
  --art-indigo-600: #4f46e5; --art-indigo-700: #4338ca; --art-indigo-800: #3730a3;
  --art-indigo-900: #312e81; --art-indigo-950: #1e1b4b;

  /* Teals */
  --art-teal-50: #f0fdfa; --art-teal-100: #ccfbf1; --art-teal-200: #99f6e4;
  --art-teal-300: #5eead4; --art-teal-400: #2dd4bf; --art-teal-500: #14b8a6;
  --art-teal-600: #0d9488; --art-teal-700: #0f766e; --art-teal-800: #115e59;
  --art-teal-900: #134e4a; --art-teal-950: #042f2e;

  /* Oranges */
  --art-orange-50: #fff7ed; --art-orange-100: #ffedd5; --art-orange-200: #fed7aa;
  --art-orange-300: #fdba74; --art-orange-400: #fb923c; --art-orange-500: #f97316;
  --art-orange-600: #ea580c; --art-orange-700: #c2410c; --art-orange-800: #9a3412;
  --art-orange-900: #7c2d12; --art-orange-950: #431407;
}
`.trim();
  }
}

export const cssExtractorService = CssExtractorService.getInstance();