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

function transformProduct(item) {
  const a = item.attributes || item;
  return { id: String(item.id), name: a.name, slug: a.slug, price: a.price || 0, originalPrice: a.originalPrice || a.price || 0, image: getMediaUrl(a.thumbnail), stock: a.stock || 0, isAvailable: a.isAvailable !== false, category: a.category?.name || '', rating: a.rating || 0, reviewCount: a.reviewCount || 0 };
}

export const fetchRelatedProducts = async (productId) => {
  try {
    const productRes = await strapiClient.get('/products', { params: { 'filters[slug][$eq]': productId, 'populate[0]': 'category', 'pagination[pageSize]': 1 } });
    const product = productRes.data?.data?.[0];
    if (!product) return [];
    const a = product.attributes || product;
    const categorySlug = a.category?.slug || a.category?.data?.attributes?.slug;
    if (!categorySlug) return [];
    const relatedRes = await strapiClient.get('/products', { params: { 'filters[category][slug][$eq]': categorySlug, 'filters[id][$ne]': product.id, 'populate[0]': 'thumbnail', 'populate[1]': 'category', 'sort': 'createdAt:desc', 'pagination[pageSize]': 10 } });
    return (relatedRes.data?.data || []).map(transformProduct);
  } catch (error) { logger.error('[Recommendations] fetchRelatedProducts failed:', error.message); return []; }
};

export const fetchSuggestedProducts = async () => {
  try {
    const response = await strapiClient.get('/products', { params: { 'populate[0]': 'thumbnail', 'populate[1]': 'category', 'sort': 'createdAt:desc', 'pagination[pageSize]': 10 } });
    return (response.data?.data || []).map(transformProduct);
  } catch (error) { logger.error('[Recommendations] fetchSuggestedProducts failed:', error.message); return []; }
};
