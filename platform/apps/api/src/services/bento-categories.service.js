import axios from 'axios';
import { logger } from '../utils/logger.js';
import { STRAPI_API_URL } from '../config/index.js';
import { getSecret } from './secret-store.service.js';
import { strapiCircuitBreaker } from './circuit-breaker.service.js';
import { isStrapiContentTypeMissing } from '../utils/strapi-errors.js';

const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  timeout: 5000,
});

// Token is read at request time from the DB-backed secret store, so a panel
// update takes effect on the very next request — no process restart needed.
strapiClient.interceptors.request.use((config) => {
  config.headers.Authorization = `Bearer ${getSecret('STRAPI_API_TOKEN')}`;
  return config;
});

/**
 * Fetches bento category page from Strapi.
 *
 * Collection Type "BentoCategory" (singularName: bento-category):
 *   - hero_title (string)
 *   - hero_subtitle (string)
 *   - hero_image (Media, single)
 *   - items (Component repeatable → bento.category-item)
 *     - image (Media, single, required)
 *     - title (string, required)
 *     - subtitle (string)
 *     - link (string)
 *     - icon (string)
 *     - order (integer)
 */
const FALLBACK = { data: [], heroImage: null, heroTitle: 'Browse Categories', heroSubtitle: '' };

export async function fetchBentoCategories() {
  try {
    const response = await strapiCircuitBreaker.execute(() =>
      strapiClient.get('/api/bento-categories', {
        params: {
          'populate': {
            'hero_image': true,
            'items': {
              'populate': { 'image': true },
            },
          },
          'pagination[pageSize]': 1,
        },
      }),
    );

    const entry = response.data?.data?.[0] || null;

    if (!entry) {
      return FALLBACK;
    }

    const items = (entry.items || [])
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((item) => ({
        id: item.id,
        title: item.title || '',
        subtitle: item.subtitle || '',
        link: item.link || '#',
        icon: item.icon || '',
        image: item.image?.url
          ? { url: item.image.url, alternativeText: item.image.alternativeText || null }
          : null,
      }));

    return {
      data: items,
      heroImage: entry.hero_image?.url || null,
      heroTitle: entry.hero_title || 'Browse Categories',
      heroSubtitle: entry.hero_subtitle || '',
    };
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) {
      logger.warn(
        `Strapi content type "bento-category" not created yet (HTTP ${error.response?.status} on /api/bento-categories). Returning fallback data.`
      );
      return FALLBACK;
    }
    logger.error('Failed to fetch bento categories', { error: error.message });
    throw new Error('Failed to fetch bento categories from Strapi');
  }
}
