const { mergeConfig } = require('vite');

module.exports = (config) => {
  return mergeConfig(config, {
    server: {
      allowedHosts: [
        'cms.ignitestack.cloud', 
        'strapi',                 // برای ارتباط داخلی کانتینرها
        'localhost'
      ],
    },
  });
};
