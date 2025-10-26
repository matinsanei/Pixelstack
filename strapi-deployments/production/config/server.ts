export default ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  app: {
    keys: env.array('APP_KEYS', ['toBeModified1', 'toBeModified2']),
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
  // Public URL where Strapi is accessible (with subpath support)
  url: env('URL', 'http://localhost:1337'),
  
  // Enable proxy support - Strapi will trust X-Forwarded-* headers
  proxy: env.bool('IS_PROXIED', true),
  
  // Public directory for uploads
  dirs: {
    public: './public',
  },
});
