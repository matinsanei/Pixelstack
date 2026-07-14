module.exports = [
  'strapi::logger',
  'strapi::errors',
  {
    name: 'strapi::security',
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'connect-src': ["'self'", 'https:'],
          'img-src': [
            "'self'",
            'data:',
            'blob:',
            'https://market-assets.strapi.io',
            'http://media.pixelstack.cloud',
            'https://media.pixelstack.cloud',
            'http://localhost:9005',
          ],
          'media-src': [
            "'self'",
            'data:',
            'blob:',
            'http://media.pixelstack.cloud',
            'https://media.pixelstack.cloud',
            'http://localhost:9005',
          ],
          'frame-src': [
            "'self'",
            'https:',
            'http:',
          ],
          'frame-ancestors': ["'self'", 'https://pixelstack.cloud', 'http://pixelstack.cloud'],
          upgradeInsecureRequests: null,
        },
      },
    },
  },
  'strapi::cors',
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
