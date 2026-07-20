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
  if (media.data?.attributes?.url) {
    const url = media.data.attributes.url;
    return url.startsWith('http') ? url : `https://media.pixelstack.cloud${url}`;
  }
  return null;
}

function transformProduct(item) {
  const a = item.attributes || item;
  const id = item.id;
  const thumbnail = getMediaUrl(a.thumbnail) || getMediaUrl(a.media?.[0]);
  return {
    id: String(id),
    name: a.name,
    slug: a.slug,
    rating: a.rating || 0,
    price: a.price || 0,
    originalPrice: a.originalPrice || a.price || 0,
    image: thumbnail,
    thumbnail: { url: thumbnail, alt: a.name },
    stock: a.stock || 0,
    isAvailable: a.isAvailable !== false,
    cursor: `${new Date(a.publishedAt || a.createdAt || Date.now()).toISOString()}_${id}`,
  };
}

export async function searchProducts(params) {
  const { search = '', categorySlug = null, categories = null, minPrice = null, maxPrice = null, sortBy = 'createdAt', sortDir = 'desc', first = 20, after = null } = params;

  try {
    const queryParams = {
      'pagination[pageSize]': first,
      'populate[0]': 'thumbnail', 'populate[1]': 'media', 'populate[2]': 'category',
      'populate[3]': 'variants', 'populate[4]': 'attributesList',
    };

    if (after) {
      const page = Math.ceil((parseInt(after) || 0) / first) + 1;
      queryParams['pagination[page]'] = page;
    } else {
      queryParams['pagination[page]'] = 1;
    }

    if (search) {
      queryParams['filters[$or][0][name][$containsi]'] = search;
      queryParams['filters[$or][1][description][$containsi]'] = search;
      queryParams['filters[$or][2][tags][$containsi]'] = search;
    }

    if (categorySlug) queryParams['filters[category][slug][$eq]'] = categorySlug;
    else if (categories && categories.length === 1) queryParams['filters[category][slug][$eq]'] = categories[0];

    if (minPrice != null) queryParams['filters[price][$gte]'] = minPrice;
    if (maxPrice != null) queryParams['filters[price][$lte]'] = maxPrice;

    const sortMap = { created_at: 'createdAt', min_price: 'price', rating: 'rating', name: 'name' };
    queryParams['sort'] = `${sortMap[sortBy] || 'createdAt'}:${sortDir === 'ASC' || sortDir === 'asc' ? 'asc' : 'desc'}`;

    const response = await strapiClient.get('/products', { params: queryParams });
    const data = response.data;
    const products = (data.data || []).map(transformProduct);
    const total = data.meta?.pagination?.total || products.length;
    const pageInfo = { hasNextPage: data.meta?.pagination?.page < data.meta?.pagination?.pageCount, endCursor: products.length > 0 ? String(products.length) : null };

    return { success: true, data: { products, pageInfo, total } };
  } catch (error) {
    logger.error('[ProductsSearch] Strapi query failed:', error.message);
    return { success: true, data: { products: [], pageInfo: { hasNextPage: false, endCursor: null }, total: 0 } };
  }
}
