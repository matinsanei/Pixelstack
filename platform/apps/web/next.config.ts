import type { NextConfig } from 'next';
import path from 'path';
import os from 'os';
import bundleAnalyzer from '@next/bundle-analyzer';
import createNextIntlPlugin from 'next-intl/plugin';

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
  openAnalyzer: true,
});

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

function getBaseDomain(): string {
  const domain = process.env.NEXT_PUBLIC_DOMAIN_NAME || process.env.DOMAIN_NAME;
  if (domain) return domain.replace(/^www\./, '');
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (apiUrl) {
    try {
      const hostname = new URL(apiUrl).hostname;
      const parts = hostname.split('.');
      if (parts.length >= 2) {
        if (parts[0] === 'api' || parts[0] === 'cms' || parts[0] === 'media' || parts[0] === 'admin' || parts[0] === 'dashboard' || parts[0] === 'artemis' || parts[0] === 'auth' || parts[0] === 'mail' || parts[0] === 'haproxy') {
          return parts.slice(1).join('.');
        }
      }
      return hostname;
    } catch { }
  }
  return '';
}

const BASE_DOMAIN = getBaseDomain();

// Immutable caching headers for hashed static assets are only meaningful in
// production; setting them in dev makes Next warn ("Custom Cache-Control
// headers detected for /_next/static"). Keep them production-only.
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

/** @type {import('next').NextConfig} */

// ===========================================================================
// NEXT.JS CONFIG - OPTIMIZED FOR 1M+ CONCURRENT USERS
// ===========================================================================

// Security Headers
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
];

// Content Security Policy — tightened per security audit (drop wildcard
// `https:`/`http:` from connect-src/img-src). Keep in sync with proxy.ts.
// 'unsafe-eval' is required by Artemis (new Function()); 'unsafe-inline' stays
// until a nonce-based script-src migration (follow-up task).
const ContentSecurityPolicy = `
  default-src 'self';
  script-src 'self' 'unsafe-eval' 'unsafe-inline';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https://images.unsplash.com https://media.${BASE_DOMAIN} https://cms.${BASE_DOMAIN} https://api-saleor.${BASE_DOMAIN} https://*.googleusercontent.com;
  media-src 'self' blob: https://media.${BASE_DOMAIN};
  font-src 'self' data:;
  connect-src 'self' blob: https://api.${BASE_DOMAIN} https://media.${BASE_DOMAIN} https://api-saleor.${BASE_DOMAIN} wss://rt.${BASE_DOMAIN} https://rt.${BASE_DOMAIN};
  frame-ancestors 'self' https://cms.${BASE_DOMAIN} http://cms.${BASE_DOMAIN};
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, ' ').trim();

interface ModularizeImportsConfig {
  [packageName: string]: {
    transform: string;
  };
}

interface ServerActionsConfig {
  allowedOrigins: string[];
  bodySizeLimit: number;
}

interface ExperimentalConfig {
  optimizePackageImports: string[];
  agentUpgrade?: string;
}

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

interface ImagesConfig {
  remotePatterns: ImageRemotePattern[];
  deviceSizes: number[];
  imageSizes: number[];
  formats: ('image/avif' | 'image/webp')[];
  minimumCacheTTL: number;
  dangerouslyAllowSVG: boolean;
  contentDispositionType: string;
  contentSecurityPolicy: string;
  unoptimized: boolean;
}

// Dev access from the local network — zero manual configuration.
// allowedDevOrigins only supports subdomain-style wildcards with the
// wildcard at the pattern START (single `*` = one label, `**` may not be
// the whole pattern), so "any host" is impossible — and unnecessary:
// everyone who opens the app connects TO this machine, so the origin
// hostname is always one of the machine's own addresses. We therefore
// collect EVERY address this machine currently holds (all interfaces,
// IPv4 + IPv6) at config load time. The list re-computes on every
// `next dev` start, so whatever IP the machine gets this session is
// automatically allowed — `*.local` covers mDNS names on top.
// Entries are hostnames only — no scheme, no port (matched against the
// Origin/Referer hostname by Next's dev CSRF filter).
function lanDevOrigins(): string[] {
  const entries = new Set<string>(['*.local']);
  try {
    for (const addrs of Object.values(os.networkInterfaces())) {
      for (const a of addrs ?? []) {
        if (!a?.address || a.internal) continue;
        const addr = a.address.toLowerCase();
        entries.add(a.family === 'IPv6' ? `[${addr.split('%')[0]}]` : addr);
      }
    }
  } catch { /* dev-only nicety — ignore failures */ }
  return [...entries];
}

const nextConfig: NextConfig = {
  // ===========================================================================
  // ENVIRONMENT VARIABLES - INLINE AT BUILD TIME
  // ===========================================================================
  env: {
    // NOTE: API_BASE_URL is intentionally NOT here.
    // If added to `env`, Turbopack bakes it as a compile-time constant,
    // which breaks the !process.env.API_BASE_URL checks in generateStaticParams/sitemap.
    // Server-side code reads it directly from process.env at runtime (standalone mode).
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || `https://api.${BASE_DOMAIN}`,
    NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL || `https://media.${BASE_DOMAIN}`,
    NEXT_PUBLIC_STRAPI_API_URL: process.env.NEXT_PUBLIC_STRAPI_API_URL || `https://cms.${BASE_DOMAIN}`,
  },

  // ===========================================================================
  // OUTPUT & BUILD
  // ===========================================================================
  output: 'standalone',

  // Compression - enable compression for production
  compress: true,

  // Remove the "x-powered-by" header (security)
  poweredByHeader: false,

  // Strip console.* (except error/warn) from production client bundles —
  // less code to parse/compile on low-end phones.
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
      ? { exclude: ['error', 'warn'] }
      : false,
  },

  // ===========================================================================
  // OPTIMIZATION - WEBPACK CHUNK SPLITTING (GRANULAR)
  // A single "vendor" cacheGroup bundles ALL of node_modules into one ~1 MB
  // chunk = one Long Task on low-end phones. Split into small per-area chunks
  // (each ≤200 KB) so the browser can parse/compile them incrementally.
  // NOTE: Turbopack (next dev/build default) ignores splitChunks; this applies
  // to production webpack builds (`next build --webpack` / ANALYZE=true).
  // ===========================================================================
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          maxInitialRequests: 25,
          maxAsyncRequests: 25,
          minSize: 20_000,
          maxSize: 200_000, // Force chunks ≤200KB to prevent Long Tasks
          cacheGroups: {
            // Next.js runtime + React — always cached together
            framework: {
              name: 'framework',
              test: /[\\/]node_modules[\\/](react|react-dom|next|scheduler|use-sync-external-store)[\\/]/,
              priority: 50,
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
            // Remaining node_modules — one chunk per package (≤200KB each)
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
  // In a pnpm monorepo, root must point to the workspace root (where pnpm-workspace.yaml is)
  // platform/apps/web → platform/apps → platform (workspace root)
  turbopack: {
    root: path.resolve(process.cwd(), '../..'),
  },

  // ===========================================================================
  // EXPERIMENTAL FEATURES
  // ===========================================================================
  experimental: {
    agentUpgrade: 'security',
    // RSC prefetch amplification (Next 16): without inlining, every visible
    // <Link> fires SEPARATE per-segment `_rsc` requests (2-3× the load of
    // Next 15). A feed full of links + the tab bar prefetched on view
    // produced a burst that hammered the proxy chain — and the 502 RSC
    // flicker on mobile. Inlining bundles segment prefetches back into one
    // request per navigation (Vercel's production mitigation for the surge).
    prefetchInlining: true,
    // Back/forward navigation reuses the RSC payload instead of refetching
    // the server component. PLP <-> PDP round-trips land instantly with zero
    // flight requests and zero skeleton flash (Digikala-style back).
    // Safe: filter/sort interactions bypass the router (history.pushState +
    // manual fetch), so this only affects popstate + prefetch reuse.
    // Listing data itself stays fresh via the client session cache + API.
    staleTimes: {
      dynamic: 120,
      static: 300,
    },
    // Server Actions (still experimental in Next.js 16)
    serverActions: {
      allowedOrigins: [`${BASE_DOMAIN}`, `www.${BASE_DOMAIN}`, 'localhost:3000'],
      bodySizeLimit: 2 * 1024 * 1024, // 2MB in bytes
    },

    // Optimized Package Imports
    // Each entry transforms barrel-file imports into direct file imports so
    // only the used symbols are bundled — not the entire package.
    // Critical for react-icons: without this every block that imports even one
    // icon pulls in all ~700 icons from that sub-package into its own chunk.
    optimizePackageImports: [
      'lucide-react',
      'date-fns',
      'react-icons',
      'embla-carousel-react',
      'embla-carousel-autoplay',
    ],
  },

// Dev access from the local network — auto-detected, zero manual config.
  allowedDevOrigins: lanDevOrigins(),

  serverExternalPackages: ['@prisma/client'],

  typescript: {
    ignoreBuildErrors: false, // must be false in production
  },

  // ===========================================================================
  // HEADERS - CACHING & SECURITY
  // ===========================================================================
  async headers(): Promise<RouteHeaderConfig[]> {
    return [
      // Security + CSP for all pages (without HSTS for development)
      {
        source: '/:path*',
        headers: [
          ...securityHeaders,
          {
            key: 'Content-Security-Policy',
            value: ContentSecurityPolicy,
          },
        ],
      },

      // Static assets - long cache with versioning
      ...(IS_PRODUCTION
        ? [
          {
            source: '/_next/static/:path*',
            headers: [
              {
                key: 'Cache-Control',
                value: 'public, max-age=31536000, immutable',
              },
            ],
          },
        ]
        : []),

      // Images - Long Cache
      {
        source: '/(.*)\\.(ico|png|jpg|jpeg|gif|webp|avif|svg)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },

      // Fonts - Long Cache
      {
        source: '/(.*)\\.(woff|woff2|ttf|eot|otf)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },

      // Homepage - short cache with SWR
      {
        source: '/',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=60, stale-while-revalidate=300',
          },
          {
            key: 'CDN-Cache-Control',
            value: 'public, s-maxage=60',
          },
        ],
      },

      // Product pages - ISR with stale-while-revalidate
      {
        source: '/product/:slug*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=300, stale-while-revalidate=3600',
          },
          {
            key: 'CDN-Cache-Control',
            value: 'public, s-maxage=300, stale-while-revalidate=3600',
          },
          {
            key: 'Vary',
            value: 'Accept-Encoding',
          },
        ],
      },

      // Category Pages
      {
        source: '/category/:slug*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=180, stale-while-revalidate=600',
          },
        ],
      },

      // API Products - Medium Cache
      {
        source: '/api/products/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=180, stale-while-revalidate=600',
          },
          {
            key: 'Vary',
            value: 'Accept-Encoding',
          },
        ],
      },

      // API Static Data
      {
        source: '/api/(layout|filters|recommendations)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=300, stale-while-revalidate=1800',
          },
        ],
      },

      // No Cache - Dynamic/Personal Data
      {
        source: '/api/(cart|auth|me|sessions|checkout)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, must-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
          {
            key: 'Expires',
            value: '0',
          },
        ],
      },
    ];
  },

  // ===========================================================================
  // IMAGE OPTIMIZATION
  // ===========================================================================
  images: {
    remotePatterns: [
      // MinIO Media Server - Production Domain
      {
        protocol: 'http',
        hostname: `media.${BASE_DOMAIN}`,
        pathname: '/**'
      },
      // MinIO Load Balancer - Internal Direct Access
      {
        protocol: 'http',
        hostname: 'minio-lb',
        port: '9000',
        pathname: '/**'
      },
      // API Domain
      {
        protocol: 'http',
        hostname: `api.${BASE_DOMAIN}`,
        pathname: '/**'
      },
      {
        protocol: 'https',
        hostname: `api.${BASE_DOMAIN}`,
        pathname: '/**'
      },
      // Saleor API - accessible through Traefik
      {
        protocol: 'http',
        hostname: `api-saleor.${BASE_DOMAIN}`,
        pathname: '/**'
      },
      {
        protocol: 'https',
        hostname: `api-saleor.${BASE_DOMAIN}`,
        pathname: '/**'
      },
      // CMS
      {
        protocol: 'http',
        hostname: `cms.${BASE_DOMAIN}`,
        pathname: '/uploads/**'
      },
      {
        protocol: 'https',
        hostname: `cms.${BASE_DOMAIN}`,
        pathname: '/uploads/**'
      },
      {
        protocol: 'http',
        hostname: 'strapi',
        port: '1337',
        pathname: '/uploads/**'
      },
      // Unsplash - External Images
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**'
      },
      // Google User Avatar Images (OAuth profile pictures)
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
        pathname: '/**'
      },
      {
        protocol: 'https',
        hostname: `media.${BASE_DOMAIN}`,
        pathname: '/**'
      },
    ],

    // Device sizes for responsive images
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],

    // Image sizes for small images (16 removed in Next.js 16)
    imageSizes: [32, 48, 64, 96, 128, 256, 384],

    // Allowed optimizer qualities. Must cover every `quality` prop the app uses:
    // SmartImage default 92, Lightbox 90, shared/ui/ProductCard 95, others 75/85.
    // q outside this set → optimizer rejects with 400 (breaks all <img>).
    qualities: [60, 75, 85, 90, 92, 95],
    // WebP only: ~4-6x faster mobile decode than AVIF during carousel drag
    formats: ['image/webp'],

    // 30 days — kept in sync with CDN Cache-Control: public, max-age=2592000.
    // Longer TTL = the image optimizer does not reprocess and the browser never
    // has to re-download an image it already fetched this month.
    minimumCacheTTL: 2592000,

    // SVG Support
    dangerouslyAllowSVG: true,
    // 'inline' (not 'attachment') — a Content-Disposition: attachment header on
    // image-optimizer responses confused some mobile browsers
    // and treated images as downloads instead of rendering them.
    contentDispositionType: 'inline',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",

    // The server-side optimizer (/_next/image) must fetch the upstream image.
    // media.${BASE_DOMAIN} resolves to a private Docker IP (extra_hosts →
    // host-gateway), which Next 16 SSRF protection rejects by default. This is
    // safe here because `remotePatterns` above is a strict allowlist (only the
    // trusted media / internal-minio / cms / unsplash hosts), so the optimizer
    // can never be pointed at an arbitrary local/metadata address.
    dangerouslyAllowLocalIP: true,

    // Enterprise loader: routes every remote image through /_next/image so the
    // optimizer resizes + converts (webp/avif). See src/lib/image-loader.ts.
    loaderFile: './src/lib/image-loader.ts',
  },

  async rewrites() {
    if (process.env.NODE_ENV !== 'development') return [];
    const shopOrigin = `https://shop.${BASE_DOMAIN}`;
    return [
      {
        source: '/uploads/:path*',
        destination: `${shopOrigin}/uploads/:path*`,
      },
    ];
  },

};

// Workspace dual-version drift: @next/bundle-analyzer's .d.ts resolves the
// hoisted workspace-root next@15 types while web runs next@16 (runtime is
// compatible — next-intl already binds v16; the mismatch is types-only, on
// headers' sync/async shape). Cast at this single boundary instead of
// weakening the whole config's types. Revisit when the workspace hoists
// a single Next major.
type BundleAnalyzerConfig = Parameters<typeof withBundleAnalyzer>[0];
export default withBundleAnalyzer(
  withNextIntl(nextConfig) as unknown as BundleAnalyzerConfig,
);
