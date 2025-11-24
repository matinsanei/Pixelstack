module.exports = ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET'), // <--- این همون خطیه که استرپی دنبالشه
  },
  apiToken: {
    salt: env('API_TOKEN_SALT'),
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT'),
    },
  },
});