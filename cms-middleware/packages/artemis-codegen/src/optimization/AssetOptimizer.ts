/**
 * Asset Optimizer - Automatic asset optimization and compression
 * Month 3 Week 1-2: Performance & Polish
 */

export interface AssetInfo {
  path: string;
  name: string;
  type: 'image' | 'font' | 'video' | 'audio' | 'document' | 'other';
  size: number;
  format: string;
  dimensions?: { width: number; height: number };
}

export interface OptimizationConfig {
  images?: ImageOptimizationConfig;
  fonts?: FontOptimizationConfig;
  compression?: CompressionConfig;
  caching?: CachingConfig;
}

export interface ImageOptimizationConfig {
  formats: ('webp' | 'avif' | 'jpeg' | 'png')[];
  quality: number; // 1-100
  maxWidth?: number;
  maxHeight?: number;
  responsive?: boolean;
  lazyLoad?: boolean;
  placeholder?: 'blur' | 'lqip' | 'none';
}

export interface FontOptimizationConfig {
  formats: ('woff2' | 'woff' | 'ttf' | 'eot')[];
  subset?: boolean;
  display?: 'swap' | 'fallback' | 'optional' | 'block' | 'auto';
  preload?: boolean;
}

export interface CompressionConfig {
  enabled: boolean;
  gzip?: boolean;
  brotli?: boolean;
  threshold?: number; // bytes
}

export interface CachingConfig {
  enabled: boolean;
  maxAge?: number; // seconds
  immutable?: boolean;
  staleWhileRevalidate?: boolean;
}

export interface OptimizationResult {
  original: AssetInfo;
  optimized: AssetInfo[];
  suggestions: AssetOptimizationSuggestion[];
  estimatedSavings: number; // bytes
  savingsPercentage: number;
}

export interface AssetOptimizationSuggestion {
  type: 'format' | 'compression' | 'lazy-load' | 'responsive' | 'preload' | 'cdn';
  message: string;
  impact: 'high' | 'medium' | 'low';
  implementation: string;
}

export interface GeneratedOptimization {
  webpack?: string;
  vite?: string;
  html?: string;
  css?: string;
  serviceWorker?: string;
}

export class AssetOptimizer {
  private config: Required<OptimizationConfig>;

  constructor(config: OptimizationConfig = {}) {
    this.config = {
      images: {
        formats: ['webp', 'avif'],
        quality: 80,
        responsive: true,
        lazyLoad: true,
        placeholder: 'blur',
        ...config.images,
      },
      fonts: {
        formats: ['woff2', 'woff'],
        subset: true,
        display: 'swap',
        preload: true,
        ...config.fonts,
      },
      compression: {
        enabled: true,
        gzip: true,
        brotli: true,
        threshold: 1024, // 1KB
        ...config.compression,
      },
      caching: {
        enabled: true,
        maxAge: 31536000, // 1 year
        immutable: true,
        staleWhileRevalidate: false,
        ...config.caching,
      },
    };
  }

  /**
   * Analyze asset and suggest optimizations
   */
  analyzeAsset(asset: AssetInfo): OptimizationResult {
    const suggestions: AssetOptimizationSuggestion[] = [];
    const optimized: AssetInfo[] = [];
    let estimatedSavings = 0;

    if (asset.type === 'image') {
      const imageSuggestions = this.analyzeImage(asset);
      suggestions.push(...imageSuggestions.suggestions);
      optimized.push(...imageSuggestions.optimized);
      estimatedSavings = imageSuggestions.savings;
    } else if (asset.type === 'font') {
      const fontSuggestions = this.analyzeFont(asset);
      suggestions.push(...fontSuggestions.suggestions);
      optimized.push(...fontSuggestions.optimized);
      estimatedSavings = fontSuggestions.savings;
    }

    // General compression suggestions
    if (
      this.config.compression?.enabled &&
      asset.size > (this.config.compression?.threshold ?? 1024)
    ) {
      suggestions.push({
        type: 'compression',
        message: `Enable compression for ${asset.name}`,
        impact: 'high',
        implementation: this.config.compression?.brotli
          ? 'Use Brotli compression (typically 15-20% better than gzip)'
          : 'Use gzip compression',
      });
      estimatedSavings += Math.floor(asset.size * 0.7); // ~70% compression
    }

    const savingsPercentage = asset.size > 0 ? (estimatedSavings / asset.size) * 100 : 0;

    return {
      original: asset,
      optimized,
      suggestions,
      estimatedSavings,
      savingsPercentage: Math.round(savingsPercentage),
    };
  }

  /**
   * Analyze image asset
   */
  private analyzeImage(asset: AssetInfo): {
    suggestions: AssetOptimizationSuggestion[];
    optimized: AssetInfo[];
    savings: number;
  } {
    const suggestions: AssetOptimizationSuggestion[] = [];
    const optimized: AssetInfo[] = [];
    let savings = 0;

    // Format conversion
    if (!this.config.images.formats.includes(asset.format as any)) {
      // WebP conversion
      if (this.config.images.formats.includes('webp')) {
        const webpSize = Math.floor(asset.size * 0.75); // ~25% smaller
        optimized.push({
          ...asset,
          format: 'webp',
          size: webpSize,
        });
        savings += asset.size - webpSize;

        suggestions.push({
          type: 'format',
          message: `Convert ${asset.name} to WebP format`,
          impact: 'high',
          implementation: 'Use image-webpack-loader or sharp for automatic WebP generation',
        });
      }

      // AVIF conversion
      if (this.config.images.formats.includes('avif')) {
        const avifSize = Math.floor(asset.size * 0.5); // ~50% smaller
        optimized.push({
          ...asset,
          format: 'avif',
          size: avifSize,
        });
        savings += asset.size - avifSize;

        suggestions.push({
          type: 'format',
          message: `Convert ${asset.name} to AVIF format`,
          impact: 'high',
          implementation: 'AVIF provides better compression than WebP, but with less browser support',
        });
      }
    }

    // Responsive images
    if (this.config.images.responsive && asset.dimensions) {
      if (asset.dimensions.width > 1920 || asset.dimensions.height > 1080) {
        suggestions.push({
          type: 'responsive',
          message: `Create responsive image variants for ${asset.name}`,
          impact: 'high',
          implementation: 'Generate multiple sizes (320w, 640w, 1024w, 1920w) and use srcset',
        });
      }
    }

    // Lazy loading
    if (this.config.images.lazyLoad && asset.size > 50 * 1024) {
      suggestions.push({
        type: 'lazy-load',
        message: `Enable lazy loading for ${asset.name}`,
        impact: 'medium',
        implementation: 'Use loading="lazy" attribute or Intersection Observer',
      });
    }

    // CDN suggestion for large images
    if (asset.size > 500 * 1024) {
      suggestions.push({
        type: 'cdn',
        message: `Serve ${asset.name} from CDN`,
        impact: 'high',
        implementation: 'Use Cloudinary, imgix, or Cloudflare Images for automatic optimization',
      });
    }

    return { suggestions, optimized, savings };
  }

  /**
   * Analyze font asset
   */
  private analyzeFont(asset: AssetInfo): {
    suggestions: AssetOptimizationSuggestion[];
    optimized: AssetInfo[];
    savings: number;
  } {
    const suggestions: AssetOptimizationSuggestion[] = [];
    const optimized: AssetInfo[] = [];
    let savings = 0;

    // Format optimization
    if (asset.format !== 'woff2') {
      const woff2Size = Math.floor(asset.size * 0.7); // woff2 is ~30% smaller
      optimized.push({
        ...asset,
        format: 'woff2',
        size: woff2Size,
      });
      savings = asset.size - woff2Size;

      suggestions.push({
        type: 'format',
        message: `Convert ${asset.name} to WOFF2 format`,
        impact: 'high',
        implementation: 'WOFF2 provides best compression and is supported by all modern browsers',
      });
    }

    // Font subsetting
    if (this.config.fonts.subset && asset.size > 100 * 1024) {
      suggestions.push({
        type: 'compression',
        message: `Create subset of ${asset.name}`,
        impact: 'high',
        implementation: 'Use glyphhanger or fonttools to include only required characters',
      });
      savings += Math.floor(asset.size * 0.5); // Can save up to 50%
    }

    // Preload suggestion
    if (this.config.fonts.preload) {
      suggestions.push({
        type: 'preload',
        message: `Preload ${asset.name}`,
        impact: 'medium',
        implementation: '<link rel="preload" href="/fonts/font.woff2" as="font" type="font/woff2" crossorigin>',
      });
    }

    return { suggestions, optimized, savings };
  }

  /**
   * Generate webpack configuration
   */
  generateWebpackConfig(): string {
    const rules: string[] = [];

    // Image optimization
    if (this.config.images) {
      rules.push(`    // Image optimization
    {
      test: /\\.(png|jpe?g|gif|svg)$/i,
      type: 'asset',
      parser: {
        dataUrlCondition: {
          maxSize: 8 * 1024 // 8KB
        }
      },
      generator: {
        filename: 'images/[name].[hash:8][ext]'
      },
      use: [
        {
          loader: 'image-webpack-loader',
          options: {
            mozjpeg: {
              progressive: true,
              quality: ${this.config.images.quality}
            },
            optipng: {
              enabled: true,
            },
            pngquant: {
              quality: [${this.config.images.quality / 100 - 0.1}, ${this.config.images.quality / 100}],
              speed: 4
            },
            gifsicle: {
              interlaced: false,
            },
            webp: {
              quality: ${this.config.images.quality}
            }
          }
        }
      ]
    }`);
    }

    // Font optimization
    if (this.config.fonts) {
      rules.push(`    // Font optimization
    {
      test: /\\.(woff|woff2|eot|ttf|otf)$/i,
      type: 'asset/resource',
      generator: {
        filename: 'fonts/[name].[hash:8][ext]'
      }
    }`);
    }

    // Compression plugin
    const plugins: string[] = [];
    if (this.config.compression.enabled) {
      if (this.config.compression.brotli) {
        plugins.push(`    // Brotli compression
    new CompressionPlugin({
      filename: '[path][base].br',
      algorithm: 'brotliCompress',
      test: /\\.(js|css|html|svg)$/,
      threshold: ${this.config.compression.threshold},
      minRatio: 0.8,
      deleteOriginalAssets: false
    })`);
      }
      
      if (this.config.compression.gzip) {
        plugins.push(`    // Gzip compression
    new CompressionPlugin({
      filename: '[path][base].gz',
      algorithm: 'gzip',
      test: /\\.(js|css|html|svg)$/,
      threshold: ${this.config.compression.threshold},
      minRatio: 0.8,
      deleteOriginalAssets: false
    })`);
      }
    }

    return `// Webpack asset optimization configuration
const CompressionPlugin = require('compression-webpack-plugin');

module.exports = {
  module: {
    rules: [
${rules.join(',\n\n')}
    ]
  },
  plugins: [
${plugins.join(',\n\n')}
  ]
};`;
  }

  /**
   * Generate Vite configuration
   */
  generateViteConfig(): string {
    const plugins: string[] = [];

    // Image optimization
    if (this.config.images) {
      plugins.push(`    // Image optimization
    viteImageOptimizer({
      png: {
        quality: ${this.config.images.quality}
      },
      jpeg: {
        quality: ${this.config.images.quality}
      },
      webp: {
        quality: ${this.config.images.quality}
      },
      avif: {
        quality: ${this.config.images.quality}
      }
    })`);
    }

    // Compression
    if (this.config.compression.enabled) {
      if (this.config.compression.brotli) {
        plugins.push(`    // Brotli compression
    viteCompression({
      algorithm: 'brotliCompress',
      ext: '.br'
    })`);
      }
      
      if (this.config.compression.gzip) {
        plugins.push(`    // Gzip compression
    viteCompression({
      algorithm: 'gzip',
      ext: '.gz'
    })`);
      }
    }

    return `// Vite asset optimization configuration
import { defineConfig } from 'vite';
import viteImageOptimizer from 'vite-plugin-image-optimizer';
import viteCompression from 'vite-plugin-compression';

export default defineConfig({
  plugins: [
${plugins.join(',\n\n')}
  ],
  build: {
    assetsInlineLimit: 8192, // 8KB
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.');
          const ext = info[info.length - 1];
          
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(ext)) {
            return 'images/[name].[hash][extname]';
          }
          if (/woff|woff2|eot|ttf|otf/i.test(ext)) {
            return 'fonts/[name].[hash][extname]';
          }
          return 'assets/[name].[hash][extname]';
        }
      }
    }
  }
});`;
  }

  /**
   * Generate optimized HTML for images
   */
  generateImageHTML(asset: AssetInfo, srcset?: string[]): string {
    const formats = this.config.images.formats;
    const lazyLoad = this.config.images.lazyLoad ? ' loading="lazy"' : '';
    const dimensions = asset.dimensions
      ? ` width="${asset.dimensions.width}" height="${asset.dimensions.height}"`
      : '';

    if (formats.length > 1) {
      // Generate picture element with multiple formats
      const sources = formats
        .filter(f => f !== asset.format)
        .map(format => {
          const srcsetAttr = srcset
            ? ` srcset="${srcset.map(s => s.replace(`.${asset.format}`, `.${format}`)).join(', ')}"`
            : ` srcset="${asset.path.replace(`.${asset.format}`, `.${format}`)}`;
          
          return `  <source type="image/${format}"${srcsetAttr} />`;
        })
        .join('\n');

      const imgSrcset = srcset ? ` srcset="${srcset.join(', ')}"` : '';

      return `<picture>
${sources}
  <img src="${asset.path}"${imgSrcset}${dimensions}${lazyLoad} alt="${asset.name}" />
</picture>`;
    } else {
      // Simple img tag
      const srcsetAttr = srcset ? ` srcset="${srcset.join(', ')}"` : '';
      return `<img src="${asset.path}"${srcsetAttr}${dimensions}${lazyLoad} alt="${asset.name}" />`;
    }
  }

  /**
   * Generate font face CSS
   */
  generateFontCSS(fontFamily: string, fontFiles: AssetInfo[]): string {
    const fontFaces: string[] = [];

    for (const font of fontFiles) {
      const format = this.getFontFormat(font.format);
      
      fontFaces.push(`@font-face {
  font-family: '${fontFamily}';
  src: url('${font.path}') format('${format}');
  font-display: ${this.config.fonts.display};
  font-weight: normal;
  font-style: normal;
}`);
    }

    return fontFaces.join('\n\n');
  }

  /**
   * Generate preload links for critical assets
   */
  generatePreloadLinks(assets: AssetInfo[]): string {
    const links: string[] = [];

    for (const asset of assets) {
      if (asset.type === 'font' && this.config.fonts.preload) {
        const format = this.getFontFormat(asset.format);
        links.push(
          `<link rel="preload" href="${asset.path}" as="font" type="font/${format}" crossorigin>`
        );
      } else if (asset.type === 'image' && asset.size > 100 * 1024) {
        links.push(`<link rel="preload" href="${asset.path}" as="image">`);
      }
    }

    return links.join('\n');
  }

  /**
   * Generate Service Worker for asset caching
   */
  generateServiceWorker(): string {
    const cacheConfig = this.config.caching;

    return `// Service Worker - Asset Caching
const CACHE_NAME = 'assets-v1';
const CACHE_MAX_AGE = ${cacheConfig.maxAge};

// Assets to cache on install
const PRECACHE_ASSETS = [
  // Add critical assets here
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Cache images, fonts, and other static assets
  if (
    url.pathname.match(/\\.(png|jpg|jpeg|gif|svg|webp|avif)$/i) ||
    url.pathname.match(/\\.(woff|woff2|ttf|eot)$/i) ||
    url.pathname.match(/\\.(css|js)$/i)
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          // Check if cache is still valid
          const cachedTime = parseInt(cachedResponse.headers.get('x-cached-time') || '0');
          const now = Date.now();
          
          if (now - cachedTime < CACHE_MAX_AGE * 1000) {
            return cachedResponse;
          }
        }

        // Fetch and cache
        return fetch(request).then((response) => {
          if (response.status === 200) {
            const responseToCache = response.clone();
            const headers = new Headers(responseToCache.headers);
            headers.append('x-cached-time', Date.now().toString());

            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, new Response(responseToCache.body, {
                status: responseToCache.status,
                statusText: responseToCache.statusText,
                headers: headers
              }));
            });
          }
          return response;
        });
      })
    );
  }
});

self.addEventListener('activate', (event) => {
  // Clean up old caches
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
});`;
  }

  /**
   * Helper: Get font format string
   */
  private getFontFormat(format: string): string {
    const formatMap: Record<string, string> = {
      woff2: 'woff2',
      woff: 'woff',
      ttf: 'truetype',
      otf: 'opentype',
      eot: 'embedded-opentype',
    };
    return formatMap[format] || format;
  }
}
