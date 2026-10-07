const getPreviewPathname = (uid, { document }) => {
  const { slug } = document;

  switch (uid) {
    case 'api::page.page': {
      if (!slug) return null;
      if (slug === 'homepage') return '/';
      return `/${slug}`;
    }

    case 'api::product-page.product-page': {
      if (!slug) return null;
      return `/product/${slug}`;
    }

    case 'api::information-page.information-page': {
      if (!slug) return null;
      return `/${slug}`;
    }

    case 'api::post.post': {
      if (!slug) return null;
      return `/blog/${slug}`;
    }

    default:
      return null;
  }
};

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
    domain: env('COOKIE_DOMAIN', 'cms.artemify.cloud'),
    maxAge: 86400000,
    secure: env.bool('COOKIE_SECURE', true),
    httpOnly: true,
    sameSite: 'lax',
  },
  preview: {
    enabled: true,
    config: {
      allowedOrigins: env('CLIENT_URL', 'https://www.artemify.cloud'),

      async handler(uid, { documentId }) {
        try {
          const document = await strapi.documents(uid).findOne({ documentId });

          if (!document) {
            strapi.log.error(`[Preview] Document not found: ${uid} ${documentId}`);
            return null;
          }

          const pathname = getPreviewPathname(uid, { document });

          if (!pathname) {
            strapi.log.warn(`[Preview] No pathname for uid=${uid} slug=${document.slug}`);
            return null;
          }

          const clientUrl = env('CLIENT_URL', 'https://www.artemify.cloud');
          const previewSecret = env('PREVIEW_SECRET');

          const urlSearchParams = new URLSearchParams({
            url: pathname,
            secret: previewSecret,
            status: 'draft',
          });

          const previewUrl = `${clientUrl}/api/preview?${urlSearchParams.toString()}`;
          strapi.log.info(`[Preview] Generated URL: ${previewUrl}`);
          return previewUrl;
        } catch (error) {
          strapi.log.error(`[Preview] Handler error: ${error.message}`, { stack: error.stack });
          return null;
        }
      },
    },
  },
});