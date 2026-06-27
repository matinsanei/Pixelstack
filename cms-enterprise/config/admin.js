module.exports = ({ env }) => ({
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
  cookie: {
    domain: env('COOKIE_DOMAIN', 'cms.pixelstack.cloud'),
    maxAge: 86400000,
    secure: env.bool('COOKIE_SECURE', true),
    httpOnly: true,
    sameSite: 'lax',
  },
});