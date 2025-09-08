export default ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET'),
  },
  apiToken: {
    salt: env('API_TOKEN_SALT'),
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT'),
    },
  },
  secrets: {
    encryptionKey: env('ENCRYPTION_KEY'),
  },
  flags: {
    nps: env.bool('FLAG_NPS', true),
    promoteEE: env.bool('FLAG_PROMOTE_EE', true),
  },
  // ===== CRITICAL FIX FOR SUBPATH DEPLOYMENT =====
  url: env('ADMIN_URL', '/admin'), // Admin panel path relative to the base URL
  path: '/admin', // Internal admin path - این باید همیشه /admin باشد
  serveAdminPanel: env.bool('SERVE_ADMIN', true),
  
  // اضافه کردن base path برای static assets
  build: {
    backend: env('STRAPI_ADMIN_BACKEND_URL', '/strapi'),
  },
});
