const { mergeConfig } = require('vite');

module.exports = (config) => {
  return mergeConfig(config, {
    server: {
      allowedHosts: [
        'cms.ghaemplast.com', 
        'strapi',                 // برای ارتباط داخلی کانتینرها
        'localhost'
      ],
    },
  });
};
