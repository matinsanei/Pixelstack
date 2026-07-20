// src/services/productDetails.service.js
// Lite version — fetches product details from Strapi REST API.

import axios from 'axios';
import { cacheService } from './cache.service.js';
import { logger } from '../utils/logger.js';

const STRAPI_URL = process.env.STRAPI_API_URL || 'http://localhost:1337';
const STRAPI_TOKEN = process.env.STRAPI_API_TOKEN || '';
const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud';

function getMediaUrl(media) {
  if (!media) return null;
  if (media.url) return media.url.startsWith('http') ? media.url : `${MEDIA_BASE_URL}${media.url}`;
  return null;
}

function transformProductDetail(item) {
  const a = item.attributes || item;
  const id = item.id;

  const mediaItems = [];
  if (a.thumbnail) {
    const thumbUrl = getMediaUrl(a.thumbnail);
    if (thumbUrl) mediaItems.push({ url: thumbUrl, alt: a.name || '', type: 'IMAGE' });
  }
  if (a.media && Array.isArray(a.media)) {
    a.media.forEach(m => {
      const url = getMediaUrl(m);
      if (url) mediaItems.push({ url, alt: m.alt || a.name || '', type: 'IMAGE' });
    });
  }

  const thumbnail = mediaItems[0] || { url: null, alt: a.name };

  const attributes = [];
  if (a.attributesList && Array.isArray(a.attributesList)) {
    a.attributesList.forEach(attr => {
      const attrData = attr.attributes || attr;
      if (attrData.name && attrData.value) {
        attributes.push({ name: attrData.name, value: attrData.value });
      }
    });
  }

  const variants = [];
  if (a.variants && Array.isArray(a.variants)) {
    a.variants.forEach((v, idx) => {
      const vData = v.attributes || v;
      variants.push({
        id: vData.sku || `${id}-v${idx}`,
        name: vData.name || a.name,
        stock: vData.stock || 0,
        price: vData.price || a.price || 0,
      });
    });
  }

  if (variants.length === 0) {
    variants.push({
      id: String(id),
      name: a.name,
      stock: a.stock || 0,
      price: a.price || 0,
    });
  }

  return {
    id,
    name: a.name,
    slug: a.slug,
    description: a.description || '',
    seoTitle: a.seoTitle || '',
    seoDescription: a.seoDescription || '',
    rating: a.rating || 0,
    isAvailable: a.isAvailable !== false,
    price: a.price || 0,
    originalPrice: a.originalPrice || a.price || 0,
    currency: a.currency || 'USD',
    thumbnail,
    media: mediaItems,
    attributes,
    variants,
    sku: a.sku || String(id),
    category: a.category ? {
      id: a.category.id,
      name: a.category.name || a.category.data?.attributes?.name,
      slug: a.category.slug || a.category.data?.attributes?.slug,
    } : null,
  };
}

export const fetchProductDetails = async (slug, channel = 'default-channel') => {
  const cacheKey = `product_details_v1_${slug}`;
  const cached = await cacheService.get(cacheKey);

  if (cached) {
    logger.info(`[CACHE HIT] Serving product details for: ${slug}`);
    return cached;
  }

  try {
    const response = await axios.get(`${STRAPI_URL}/api/products`, {
      params: {
        'filters[slug][$eq]': slug,
        'populate[0]': 'thumbnail',
        'populate[1]': 'media',
        'populate[2]': 'category',
        'populate[3]': 'variants',
        'populate[4]': 'attributesList',
        'pagination[pageSize]': 1,
      },
      headers: STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {},
      timeout: 10000,
    });

    const items = response.data?.data || [];
    if (items.length === 0) {
      logger.warn(`[FETCH] Product not found: ${slug}`);
      return null;
    }

    const product = transformProductDetail(items[0]);
    await cacheService.set(cacheKey, product, 300);
    return product;
  } catch (error) {
    logger.error(`[ERROR] fetchProductDetails for ${slug}:`, error.message);
    throw error;
  }
};

export const fetchProductsByVariantIds = async (variantIds) => {
  if (!variantIds || variantIds.length === 0) return {};
  return {};
};
