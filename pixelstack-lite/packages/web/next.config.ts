import type { NextConfig } from 'next';
import path from 'path';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// ===========================================================================
// NEXT.JS CONFIG - PERFORMANCE-HARDENED FOR LOW-END MOBILE (A10/A32)
// ===========================================================================

// Security Headers
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
];

// Content Security Policy
const ContentSecurityPolicy = `
  default-src 'self';
  script-src 'self' 'unsafe-eval' 'unsafe-inline';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https://media.pixelstack.cloud https://api-saleor.pixelstack.cloud https://media.ghaemplast.com;
  font-src 'self' data:;
  connect-src 'self' https://api.pixelstack.cloud https://media.pixelstack.cloud http://api.pixelstack.cloud http://media.pixelstack.cloud https://api.ghaemplast.com;
  frame-ancestors 'self';
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, ' ').trim();

interface HeaderConfig {
  key: string;
  value: string;
}

interface RouteHeaderConfig {
  source: string;
  headers: HeaderConfig[];
}

interface ImageRemotePattern {
  protocol: 'http' | 'https';
  hostname: string;
  port?: string;
  pathname: string;
}

const nextConfig: NextConfig = {
  // ===========================================================================
  // ENVIRONMENT VARIABLES - INLINE AT BUILD TIME
  // ===========================================================================
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost/api',
    NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL || 'http://localhost/media',
    NEXT_PUBLIC_STRAPI_API_URL: process.env.NEXT_PUBLIC_STRAPI_API_URL || 'http://localhost/cms',
  },

  // ===========================================================================
  // OUTPUT & BUILD
  // ===========================================================================
  output: 'standalone',
  compress: true,
  poweredByHeader: false,

  // Remove console.log in production to reduce bundle and execution overhead
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
      ? { exclude: ['error', 'warn'] }
      : false,
  },

  // ===========================================================================
  // WEBPACK — GRANULAR CHUNK SPLITTING
  // The previous config had a bug: a single "vendor" cacheGroup was bundling
  // ALL node_modules together into one 984 KB Long Task chunk.
  //
  // This config creates multiple smaller chunks:
  //  - framework: react, react-dom, next, scheduler (cached forever together)
  //  - ui-libs: radix, embla, phosphor, lucide (UI-specific, changes rarely)
  //  - commons: shared code used by ≥2 pages (dynamic splits get their own)
  // ===========================================================================
  webpack: (config, { isServer, dev }) => {
    if (!isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          maxInitialRequests: 25,
          maxAsyncRequests: 25,
          minSize: 20_000,
          maxSize: 200_000,  // Force chunks under 200KB to prevent Long Tasks
          cacheGroups: {
            // Next.js runtime + React — always cached together
            framework: {
              name: 'framework',
              test: /[\\/]node_modules[\\/](react|react-dom|next|scheduler|use-sync-external-store)[\\/]/,
              priority: 50,
              chunks: 'all',
              enforce: true,
            },
            // UI icon libraries — large but shared; separate from business logic
            icons: {
              name: 'icons',
              test: /[\\/]node_modules[\\/](@phosphor-icons|react-icons|lucide-react)[\\/]/,
              priority: 40,
              chunks: 'all',
              enforce: true,
            },
            // Carousel & animation libs
            uiLibs: {
              name: 'ui-libs',
              test: /[\\/]node_modules[\\/](embla-carousel|framer-motion|@radix-ui)[\\/]/,
              priority: 35,
              chunks: 'all',
              enforce: true,
            },
            // i18n
            i18n: {
              name: 'i18n',
              test: /[\\/]node_modules[\\/](next-intl|intl-messageformat|@formatjs)[\\/]/,
              priority: 30,
              chunks: 'all',
              enforce: true,
            },
            // Remaining node_modules — split into ≤200KB chunks
            vendors: {
              name: (module: { identifier: () => string }) => {
                const match = module.identifier().match(/[\\/]node_modules[\\/](.*?)([\\/]|$)/);
                if (!match) return 'vendors';
                const packageName = match[1].replace('@', '').replace('/', '-');
                return `vendor-${packageName}`;
              },
              test: /[\\/]node_modules[\\/]/,
              priority: 20,
              chunks: 'all',
              minChunks: 1,
              reuseExistingChunk: true,
            },
            // Shared app code used by ≥2 route chunks
            commons: {
              name: 'commons',
              minChunks: 2,
              priority: 10,
              chunks: 'all',
              reuseExistingChunk: true,
            },
            default: false,
          },
        },
      };
    }
    return config;
  },

  // ===========================================================================
  // TURBOPACK CONFIG
  // ===========================================================================
  turbopack: {
    root: path.resolve(process.cwd(), '../..'),
  },

  // ===========================================================================
  // EXPERIMENTAL FEATURES
  // ===========================================================================
  experimental: {
    serverActions: {
      allowedOrigins: ['pixelstack.cloud', 'www.pixelstack.cloud', 'localhost:3000', 'ghaemplast.com'],
      bodySizeLimit: 2 * 1024 * 1024,
    },

    // Tree-shake barrel files — prevents entire icon lib from being bundled
    optimizePackageImports: [
      'lucide-react',
      'date-fns',
      'react-icons',
      'embla-carousel-react',
      'embla-carousel-autoplay',
    ],

    // ===========================================================================
    // ROUTER CACHE (Client-side RSC payload cache)
    // ---------------------------------------------------------------------------
    // `static` pages (no searchParams dependency) are cached for 5 minutes.
    // `dynamic` pages (our products page uses searchParams) are cached for 30s.
    // This prevents Next.js from firing a full RSC flight-request on back-nav.
    // Without this, every PDP→PLP back fires: RSC flight + products query + skeleton.
    // ===========================================================================
    staleTimes: {
      static: 300,   // 5 min — static RSC payloads (homepage, category pages)
      dynamic: 30,   // 30 s  — dynamic RSC payloads (products page with searchParams)
    },
  },

  allowedDevOrigins: ['10.87.172.103'],
  serverExternalPackages: ['@prisma/client'],

  typescript: {
    ignoreBuildErrors: true,
  },

  // ===========================================================================
  // HEADERS - CACHING & SECURITY
  // ===========================================================================
  async headers(): Promise<RouteHeaderConfig[]> {
    return [
      // Security + CSP for all pages
      {
        source: '/:path*',
        headers: [
          ...securityHeaders,
          { key: 'Content-Security-Policy', value: ContentSecurityPolicy },
        ],
      },

      // Static Assets — immutable long cache (Next.js versioning via hashes)
      {
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },

      // Images — long cache
      {
        source: '/:path*.:ext(ico|png|jpg|jpeg|gif|webp|avif|svg)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },

      // Fonts — long cache
      {
        source: '/:path*.:ext(woff|woff2|ttf|eot|otf)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },

      // Homepage — short ISR cache
      {
        source: '/',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=60, stale-while-revalidate=300' },
          { key: 'CDN-Cache-Control', value: 'public, s-maxage=60' },
        ],
      },

      // Product Pages
      {
        source: '/product/:slug*',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=3600' },
          { key: 'CDN-Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=3600' },
          { key: 'Vary', value: 'Accept-Encoding' },
        ],
      },

      // Category Pages
      {
        source: '/category/:slug*',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=180, stale-while-revalidate=600' },
        ],
      },

      // Locale-prefixed pages (fa, en)
      {
        source: '/:locale(fa|en)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=60, stale-while-revalidate=300' },
        ],
      },

      // API Products — medium cache
      {
        source: '/api/products/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=180, stale-while-revalidate=600' },
          { key: 'Vary', value: 'Accept-Encoding' },
        ],
      },

      // API Static Data
      {
        source: '/api/(layout|filters|recommendations)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=1800' },
        ],
      },

      // No Cache — Dynamic/Personal
      {
        source: '/api/(cart|auth|me|sessions|checkout)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'private, no-cache, no-store, must-revalidate' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
        ],
      },
    ];
  },

  // ===========================================================================
  // IMAGE OPTIMIZATION
  // ===========================================================================
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', pathname: '/**' },
      { protocol: 'http', hostname: 'media.pixelstack.cloud', pathname: '/**' },
      { protocol: 'https', hostname: 'media.pixelstack.cloud', pathname: '/**' },
      { protocol: 'https', hostname: 'media.ghaemplast.com', pathname: '/**' },
      { protocol: 'http', hostname: 'api.pixelstack.cloud', pathname: '/**' },
      { protocol: 'https', hostname: 'api.pixelstack.cloud', pathname: '/**' },
      { protocol: 'http', hostname: 'cms.pixelstack.cloud', pathname: '/uploads/**' },
      { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
    ] satisfies ImageRemotePattern[],

    // Fewer device sizes = fewer variants cached on-disk = faster image delivery
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
    qualities: [75, 85],
    formats: ['image/webp', 'image/avif'],

    // 30 days — matches CDN Cache-Control: public, max-age=2592000
    // A longer TTL means the optimizer skips re-processing on CDN hit;
    // 30 days keeps cached variants on-disk so the browser never has to
    // re-download an image it has already seen within the month.
    minimumCacheTTL: 2592000,

    dangerouslyAllowSVG: true,
    // 'inline' (not 'attachment') — the Content-Disposition: attachment header
    // was being passed through to the browser for <img> tags, causing some
    // mobile browsers to treat the image as a download rather than a display
    // resource.  'inline' is the correct value for image optimization.
    contentDispositionType: 'inline',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",

    // Custom loader: bypasses Next.js SSRF check for private Docker IPs
    loaderFile: './src/lib/image-loader.ts',
  },
};

export default withNextIntl(nextConfig);
