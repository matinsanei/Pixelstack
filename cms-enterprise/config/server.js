module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  url: env('PUBLIC_URL', 'https://cms.ghaemplast.com'),
  app: {
    keys: env.array('APP_KEYS'),
  },
  proxy: {
    enabled: env.bool('PROXY_ENABLED', true),
    ip: {
      enabled: true,
      children: 2,
    },
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
  csp: {
    directives: {
      'img-src': [
        "'self'",
        'data:',
        'blob:',
        'https://market-assets.strapi.io',
        'http://media.ghaemplast.com',
        'https://media.ghaemplast.com',
        'http://localhost:9005',
      ],
    },
  },
});