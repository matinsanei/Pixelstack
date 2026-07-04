module.exports = ({ env }) => ({
  connection: {
    client: 'sqlite',
    connection: {
      filename: env('STRAPI_DATABASE_FILENAME', './data/strapi.db'),
    },
    useNullAsDefault: true,
  },
});
