module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  app: {
    keys: env.array('APP_KEYS'),
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
  // Add Content Security Policy for MinIO
  csp: {
    directives: {
      'img-src': [
        "'self'",
        'data:',
        'blob:',
        'https://market-assets.strapi.io',
        'http://media.pixelstack.cloud',
        'http://localhost:9005', // For local development
      ],
    },
  },
});