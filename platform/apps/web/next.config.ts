import type { NextConfig } from 'next';

/** @type {import('next').NextConfig} */

// ===========================================================================
// NEXT.JS CONFIG - OPTIMIZED FOR 1M+ CONCURRENT USERS
// ===========================================================================

// Security Headers
const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

// Content Security Policy
const ContentSecurityPolicy = `
  default-src 'self';
  script-src 'self' 'unsafe-eval' 'unsafe-inline';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob: https: http: media.pixelstack.cloud api-saleor.pixelstack.cloud;
  font-src 'self' data:;
  connect-src 'self' http://api.pixelstack.cloud http://media.pixelstack.cloud;
  frame-ancestors 'self';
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
  serverActions: ServerActionsConfig;
  optimizePackageImports: string[];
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

interface WebpackModule {
  context: string;
}

interface CacheGroup {
  name?: string | ((module: WebpackModule) => string);
  chunks?: 'all' | 'async' | 'initial';
  test?: RegExp;
  priority?: number;
  enforce?: boolean;
  minChunks?: number;
  reuseExistingChunk?: boolean;
}

interface SplitChunksConfig {
  chunks: 'all' | 'async' | 'initial';
  cacheGroups: {
    [key: string]: CacheGroup | false;
  };
  maxInitialRequests: number;
  minSize: number;
}

interface WebpackConfig {
  optimization: {
    usedExports?: boolean;
    splitChunks?: SplitChunksConfig;
  };
}

interface WebpackContext {
  isServer: boolean;
  dev: boolean;
}

const nextConfig: NextConfig = {
  // ===========================================================================
  // ENVIRONMENT VARIABLES - INLINE AT BUILD TIME
  // ===========================================================================
  env: {
    API_BASE_URL: process.env.API_BASE_URL || 'http://custom-api:3000',
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud',
  },
  
  // ===========================================================================
  // OUTPUT & BUILD
  // ===========================================================================
  output: 'standalone',
  
  // Compression - فعال‌سازی compression برای production
  compress: true,
  
  // Power by header را حذف کن (امنیت)
  poweredByHeader: false,
  
  // ===========================================================================
  // OPTIMIZATION
  // ===========================================================================
  
  // Optimize packages
  modularizeImports: {
    'lucide-react': {
      transform: 'lucide-react/dist/esm/icons/{{member}}',
    },
  } as ModularizeImportsConfig,

  // ===========================================================================
  // EXPERIMENTAL FEATURES
  // ===========================================================================
  experimental: {
    // Server Actions
    serverActions: {
      allowedOrigins: ['pixelstack.cloud', 'www.pixelstack.cloud', 'localhost:3000'],
      bodySizeLimit: 2 * 1024 * 1024, // 2MB in bytes
    },
    
    // Optimized Package Imports
    optimizePackageImports: ['lucide-react', 'date-fns'],
  } as ExperimentalConfig,
  
  serverExternalPackages: ['@prisma/client'],
  
  typescript: {
    ignoreBuildErrors: false, // در production باید false باشه
  },
  
  eslint: {
    ignoreDuringBuilds: false,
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
          {
            key: 'Content-Security-Policy',
            value: ContentSecurityPolicy,
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
      
      // Static Assets - Long Cache با versioning
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      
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
      
      // Homepage - Short Cache با SWR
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
      
      // Product Pages - ISR با Stale-While-Revalidate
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
        hostname: 'media.pixelstack.cloud', 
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
        hostname: 'api.pixelstack.cloud',
        pathname: '/**'
      },
      { 
        protocol: 'https', 
        hostname: 'api.pixelstack.cloud',
        pathname: '/**'
      },
      // Saleor API - accessible through Traefik
      { 
        protocol: 'http', 
        hostname: 'api-saleor.pixelstack.cloud',
        pathname: '/**'
      },
      // CMS
      { 
        protocol: 'http', 
        hostname: 'cms.pixelstack.cloud', 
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
      }
    ],
    
    // Device Sizes برای Responsive Images
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    
    // Image Sizes برای تصاویر کوچک
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    
    // فرمت‌های بهینه (WebP و AVIF)
    formats: ['image/webp', 'image/avif'],
    
    // Cache TTL برای تصاویر optimize شده (30 روز)
    minimumCacheTTL: 2592000,
    
    // SVG Support
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    
    // Disable External Image Optimization در development
    unoptimized: process.env.NODE_ENV === 'development',
  },

  // ===========================================================================
  // WEBPACK OPTIMIZATION
  // ===========================================================================
  webpack: (config: WebpackConfig, { isServer, dev }: WebpackContext): WebpackConfig => {
    // Production Optimizations
    if (!dev && !isServer) {
      // Tree Shaking بهتر
      config.optimization.usedExports = true;
      
      // Code Splitting بهینه
      config.optimization.splitChunks = {
        chunks: 'all',
        cacheGroups: {
          default: false,
          vendors: false,
          // Framework (React, Next.js)
          framework: {
            name: 'framework',
            chunks: 'all',
            test: /[\\/]node_modules[\\/](react|react-dom|scheduler|prop-types|use-subscription)[\\/]/,
            priority: 40,
            enforce: true,
          },
          // Vendor libraries
          lib: {
            test: /[\\/]node_modules[\\/]/,
            name: (module: WebpackModule): string => {
              const packageName = module.context.match(
                /[\\/]node_modules[\\/](.*?)([\\/]|$)/
              )?.[1];
              return `npm.${packageName?.replace('@', '') || 'vendor'}`;
            },
            priority: 30,
            minChunks: 1,
            reuseExistingChunk: true,
          },
          // Common components
          commons: {
            name: 'commons',
            minChunks: 2,
            priority: 20,
          },
          // Shared code
          shared: {
            name: 'shared',
            minChunks: 2,
            priority: 10,
            reuseExistingChunk: true,
            enforce: true,
          },
        },
        maxInitialRequests: 25,
        minSize: 20000,
      };
    }
    
    return config;
  },
};

module.exports = nextConfig;
