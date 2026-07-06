module.exports = ({ env }) => ({
  connection: {
    client: 'postgres',
    connection: {
      host: env('DATABASE_HOST', 'localhost'),
      port: env.int('DATABASE_PORT', 5432),
      database: env('STRAPI_DB_NAME', 'strapi_core_db'),
      user: env('POSTGRES_USER', 'pixelstack'),
      password: env('POSTGRES_PASSWORD', 'pixelstack'),
      ssl: false,
    },
  },
});
