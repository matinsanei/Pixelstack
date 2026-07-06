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

    // Concatenate: external CSS first (so scoped rules can override if needed),
    // then our scoped CSS.
    const combinedCss = [...externalCss, scopedCss]
      .filter(Boolean)
      .join('\n');

    // Optionally, cache the combined result. For simplicity we skip caching here;
    // the scoped part is already cached, and external CSS rarely changes independently.
    return { css: combinedCss };
  }
}

export const cssExtractorService = CssExtractorService.getInstance();