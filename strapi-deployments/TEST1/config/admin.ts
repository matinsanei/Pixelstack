export default ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET', 'defaultAdminJWTSecret'),
  },
  apiToken: {
    salt: env('API_TOKEN_SALT', 'defaultApiTokenSalt'),
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT', 'defaultTransferTokenSalt'),
    },
  },
  flags: {
    nps: env.bool('FLAG_NPS', true),
    promoteEE: env.bool('FLAG_PROMOTE_EE', true),
  },
  // Admin panel URL (can be accessed via proxy)
  url: env('ADMIN_URL', '/admin'),
  path: env('ADMIN_PATH', '/admin'),
  serveAdminPanel: env.bool('SERVE_ADMIN', true),
});
