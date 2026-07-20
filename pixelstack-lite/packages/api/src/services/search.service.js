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

export const fetchSearchSuggestions = async (query) => {
  const searchTerm = query?.trim();
  if (!searchTerm || searchTerm.length < 2) return [];

  try {
    const [productRes, categoryRes] = await Promise.all([
      strapiClient.get('/products', {
        params: { 'filters[$or][0][name][$containsi]': searchTerm, 'filters[$or][1][description][$containsi]': searchTerm, 'filters[$or][2][tags][$containsi]': searchTerm, 'populate[0]': 'thumbnail', 'pagination[pageSize]': 7 },
      }).catch(() => ({ data: { data: [] } })),
      strapiClient.get('/categories', {
        params: { 'filters[name][$containsi]': searchTerm, 'populate[0]': 'image', 'pagination[pageSize]': 3 },
      }).catch(() => ({ data: { data: [] } })),
    ]);

    const products = (productRes.data?.data || []).map(item => {
      const a = item.attributes || item;
      return { id: item.id, name: a.name, slug: a.slug, price: a.price || 0, image: getMediaUrl(a.thumbnail), type: 'product' };
    });
    const categories = (categoryRes.data?.data || []).map(item => {
      const a = item.attributes || item;
      return { id: item.id, name: a.name, slug: a.slug, price: 0, image: null, type: 'category' };
    });

    return [...products, ...categories];
  } catch (error) {
    logger.error('[Search] Search failed:', error.message);
    return [];
  }
};

export const initializeSearchIndex = async () => {
  logger.info('[Search] Using Strapi REST API — no index warm-up needed.');
};
