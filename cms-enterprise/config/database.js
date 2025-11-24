// config/database.js
module.exports = ({ env }) => ({
  connection: {
    client: 'postgres',
    connection: {
      host: env('DATABASE_HOST', 'postgres-primary'),
      port: env.int('DATABASE_PORT', 5432),
      database: env('DATABASE_NAME', 'strapi_core_db'),
      user: env('DATABASE_USERNAME', 'ignitestack'),
      password: env('DATABASE_PASSWORD', 'ignitestack_secure_password_2025'),
      ssl: env.bool('DATABASE_SSL', false),
    },
    debug: false,
  },
});