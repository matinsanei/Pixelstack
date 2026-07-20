import axios from 'axios';
import { STRAPI_API_URL, STRAPI_API_TOKEN } from '../config/index.js';
import { logger } from '../utils/logger.js';

const strapiClient = axios.create({
  baseURL: `${STRAPI_API_URL}/api`,
  headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : {},
  timeout: 10000,
});

function getMediaUrl(media) {
  if (!media) return null;
  if (media.url) return media.url.startsWith('http') ? media.url : `https://media.pixelstack.cloud${media.url}`;
  return null;
}

export const getProductForSeo = async (productId) => {
  try {
    const response = await strapiClient.get('/products', {
      params: { 'filters[slug][$eq]': productId, 'populate[0]': 'thumbnail', 'pagination[pageSize]': 1 },
    });
    const item = response.data?.data?.[0];
    if (!item) return null;
    const a = item.attributes || item;
    return { id: item.id, name: a.name, slug: a.slug, description: a.seoDescription || a.description || '', imageUrl: getMediaUrl(a.thumbnail), price: a.price || 0, currency: a.currency || 'USD' };
  } catch (error) {
    logger.error(`[SEO] Query failed: ${error.message}`);
    return null;
  }
};
