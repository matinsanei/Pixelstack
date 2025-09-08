export default ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  app: {
    keys: env.array('APP_KEYS'),
  },
  // ===== CRITICAL FIX FOR SUBPATH DEPLOYMENT =====
  url: env('URL', 'http://localhost:1337'), // Public URL where Strapi will be accessible
  proxy: true, // Enable proxy support for proper header handling
  
  // تنظیمات مخصوص subpath deployment
  dirs: {
    public: './public',
  },
  
  // کانفیگ middleware برای subpath
  middleware: {
    settings: {
      // برای handling صحیح static files در subpath
      static: {
        maxAge: 60000,
      },
    },
  },
});
