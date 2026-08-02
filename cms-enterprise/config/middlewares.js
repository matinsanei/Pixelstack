module.exports = ({ env }) => {
  const allowedOrigins = env('ALLOWED_ORIGINS', 'https://ghaemplast.com,https://www.ghaemplast.com').split(',').map((o) => o.trim());
  const mediaHostHttp = env('MINIO_PUBLIC_HTTP', 'http://media.ghaemplast.com');
  const mediaHostHttps = env('MINIO_PUBLIC_HTTPS', 'https://media.ghaemplast.com');

  return [
    'strapi::logger',
    'strapi::errors',
    {
      name: 'strapi::security',
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            'connect-src': ["'self'", 'https:', ...allowedOrigins],
            'img-src': [
              "'self'",
              'data:',
              'blob:',
              'https://market-assets.strapi.io',
              mediaHostHttp,
              mediaHostHttps,
              'http://localhost:9005',
            ],
            'media-src': [
              "'self'",
              'data:',
              'blob:',
              mediaHostHttp,
              mediaHostHttps,
              'http://localhost:9005',
            ],
            'frame-src': [
              "'self'",
              'https:',
              'http:',
            ],
            'frame-ancestors': ["'self'", ...allowedOrigins],
            upgradeInsecureRequests: null,
          },
        },
      },
    },
    {
      name: 'strapi::cors',
      config: {
        origin: allowedOrigins,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
        headers: ['Content-Type', 'Authorization', 'Origin', 'Accept', 'X-Requested-With'],
        keepHeadersOnError: false,
        credentials: true,
      },
    },
    'strapi::poweredBy',
    'strapi::query',
    'strapi::body',
    'strapi::session',
    'strapi::favicon',
    'strapi::public',
  ];
};