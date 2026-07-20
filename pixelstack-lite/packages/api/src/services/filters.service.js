import axios from 'axios';
import { STRAPI_API_URL, STRAPI_API_TOKEN } from '../config/index.js';
import { logger } from '../utils/logger.js';

const strapiClient = axios.create({
  baseURL: `${STRAPI_API_URL}/api`,
  headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : {},
  timeout: 10000,
});

export const fetchFiltersFromView = async () => {
  try {
    const [categoriesRes, minRes, maxRes] = await Promise.all([
      strapiClient.get('/categories', { params: { 'pagination[pageSize]': 100 } }).catch(() => ({ data: { data: [] } })),
      strapiClient.get('/products', { params: { 'sort': 'price:asc', 'pagination[pageSize]': 1, 'fields[0]': 'price' } }),
      strapiClient.get('/products', { params: { 'sort': 'price:desc', 'pagination[pageSize]': 1, 'fields[0]': 'price' } }),
    ]);

    const categories = (categoriesRes.data?.data || []).map(item => {
      const a = item.attributes || item;
      return { id: a.slug, name: a.name, slug: a.slug, count: 0 };
    }).filter(c => c.name);

    const minPrice = minRes.data?.data?.[0]?.attributes?.price || minRes.data?.data?.[0]?.price || 0;
    const maxPrice = maxRes.data?.data?.[0]?.attributes?.price || maxRes.data?.data?.[0]?.price || 10000000;

    return { success: true, data: { categories, priceRange: { min: minPrice, max: maxPrice }, dynamicAttributes: {} } };
  } catch (error) {
    logger.error('[Filters] Query failed:', error.message);
    return { success: false, data: { categories: [], priceRange: { min: 0, max: 0 }, dynamicAttributes: {} } };
  }
};
