export default ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  app: {
    keys: env.array('APP_KEYS'),
  },
  // Public URL where Strapi is accessible (with subpath)
  url: env('URL', 'http://localhost:1337'),
  
  // Enable proxy support - Strapi will trust X-Forwarded-* headers
  proxy: true,
  
  dirs: {
    public: './public',
  },
});
