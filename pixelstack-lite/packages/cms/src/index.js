'use strict';

module.exports = {
  register(/* { strapi }: */) {},

  async bootstrap({ strapi }) {
    // Grant public read access to content types needed by the Custom API
    const publicRole = await strapi.db.query('plugin::users-permissions.role').findOne({
      where: { type: 'public' },
    });

    if (!publicRole) {
      strapi.log.warn('Public role not found — skipping permission bootstrap');
      return;
    }

    const publicApis = [
      'api::page.page',
      'api::product-page.product-page',
      'api::animated-badge.animated-badge',
      'api::post.post',
      'api::information-page.information-page',
      'api::bento-category.bento-category',
      'api::author.author',
    ];

    for (const api of publicApis) {
      const existing = await strapi.db.query('plugin::users-permissions.permission').findMany({
        where: { role: publicRole.id, action: { $startsWith: api } },
      });

      if (existing.length === 0) {
        const actions = [
          `${api}.find`,
          `${api}.findOne`,
        ];

        for (const action of actions) {
          await strapi.db.query('plugin::users-permissions.permission').create({
            data: {
              action,
              role: publicRole.id,
            },
          });
          strapi.log.info(`[BOOTSTRAP] Granted public access: ${action}`);
        }
      }
    }
  },

  async destroy(/* { strapi }: */) {},
};
