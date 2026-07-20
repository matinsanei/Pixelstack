import axios from 'axios';
import { STRAPI_API_URL, STRAPI_API_TOKEN } from '../config/index.js';
import { logger } from '../utils/logger.js';

const strapiClient = axios.create({
  baseURL: `${STRAPI_API_URL}/api`,
  headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : {},
  timeout: 10000,
});

/**
 * Strapi REST API client — replaces saleor.client.js
 * All commerce data now flows through Strapi CMS.
 */

export { strapiClient };

/**
 * Execute a Strapi REST query (replaces executeGraphQL).
 * Maps old Saleor GraphQL calls to Strapi REST endpoints.
 */
export const executeGraphQL = async (query, variables) => {
  logger.warn('[Strapi] executeGraphQL called — this is a Saleor legacy function. Use Strapi REST instead.');
  return { data: null, errors: [{ message: 'Saleor not available in Lite mode' }] };
};

/**
 * Get product for SEO (replaces Saleor GraphQL product query).
 */
export const getProductByIdForSeo = async (productId) => {
  try {
    const response = await strapiClient.get('/products', {
      params: {
        'filters[slug][$eq]': productId,
        'populate[0]': 'thumbnail',
        'pagination[pageSize]': 1,
      },
    });

    const item = response.data?.data?.[0];
    if (!item) return null;

    const a = item.attributes || item;
    return {
      id: item.id,
      name: a.name,
      slug: a.slug,
      description: a.seoDescription || a.description || '',
      imageUrl: null,
      price: a.price || 0,
      currency: a.currency || 'USD',
    };
  } catch (error) {
    logger.error(`Error fetching product from Strapi: ${error.message}`);
    return null;
  }
};

/**
 * Get article for SEO (placeholder).
 */
export const getArticleBySlugForSeo = async (articleSlug) => {
  return {
    slug: articleSlug,
    title: articleSlug,
    imageUrl: '/images/fallback-article.jpg',
    publishedAt: new Date().toISOString(),
    author: 'PixelStack',
  };
};

/**
 * Register user — no-op in Lite (users managed locally).
 */
export const saleorRegisterUser = async ({ email, firstName, lastName }) => {
  logger.info(`[Strapi] saleorRegisterUser called (no-op in Lite): ${email}`);
  return { user: { id: null, email } };
};

/**
 * Update user metadata — no-op in Lite.
 */
export const saleorUpdateUserMetadata = async (userId, metadata) => {
  logger.info(`[Strapi] saleorUpdateUserMetadata called (no-op in Lite): ${userId}`);
  return true;
};

/**
 * Get or create Saleor customer — returns local user ID in Lite.
 */
export const getOrCreateSaleorCustomer = async (userId) => {
  logger.info(`[Strapi] getOrCreateSaleorCustomer called (no-op in Lite): ${userId}`);
  return userId;
};
