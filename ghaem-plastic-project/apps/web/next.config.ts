/** @type {import('next').NextConfig} */

// هدرهای امنیتی را جداگانه تعریف می‌کنیم
const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
];

const nextConfig = {
  // ✅ گزینه اصلی برای فعال‌سازی خروجی داکر
  output: 'standalone',

  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000']
    }
  },
  
  serverExternalPackages: ['@prisma/client'],
  
  typescript: {
    ignoreBuildErrors: true,
  },
  
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
  
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/:path*',
          has: [{ type: 'query', key: '_rsc' }],
          destination: '/_rsc/:path*',
        }
      ],
      fallback: [
        {
          source: '/:path*',
          destination: '/404',
        }
      ]
    };
  },
  
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/api/cart',
        headers: [
          { key: 'Cache-Control', value: 'no-store' },
          { key: 'Expires', value: '0' }
        ]
      },
      {
        source: '/api/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=60' }
        ]
      }
    ]
  },
  
  images: {
    domains: ['localhost'],
    unoptimized: process.env.NODE_ENV === 'development',
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'via.placeholder.com' },
      { protocol: 'http', hostname: 'localhost', port: '8000', pathname: '/media/**' },
      { protocol: 'http', hostname: 'localhost', port: '1337', pathname: '/uploads/**' },
    ],
  },
};

module.exports = nextConfig;
