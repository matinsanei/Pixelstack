// src/api/services/blog.service.js

import { createClient } from 'redis';
import axios from 'axios';
import sanitizeHtml from 'sanitize-html';
import { logger } from '../utils/logger.js';
import { STRAPI_API_URL } from '../config/index.js';
import { getSecret } from './secret-store.service.js';
import { isStrapiContentTypeMissing } from '../utils/strapi-errors.js';
import qs from 'qs';

// ---------------------------------------------------------------------------
// Redis Client
// ---------------------------------------------------------------------------
const redisClient = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
});
redisClient.on('error', (err) => logger.error('Redis Client Error', err));
redisClient.connect().catch((err) =>
  logger.error('Failed to connect to Redis', err)
);

// ---------------------------------------------------------------------------
// Strapi API Client
// ---------------------------------------------------------------------------
const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
});

// Token is read at request time from the DB-backed secret store, so a panel
// update takes effect on the very next request — no process restart needed.
strapiClient.interceptors.request.use((config) => {
  config.headers.Authorization = `Bearer ${getSecret('STRAPI_API_TOKEN')}`;
  return config;
});

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const MEDIA_BASE_URL =
  process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.` : '');

const SANITIZE_OPTIONS = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'style']),
  allowVulnerableTags: true,
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    img: ['src', 'alt', 'width', 'height', 'class', 'style', 'id', 'align'],
    div: ['class', 'style', 'id', 'align'],
    span: ['class', 'style', 'id'],
    p: ['class', 'style', 'id', 'align'],
    h1: ['class', 'style', 'id', 'align'],
    h2: ['class', 'style', 'id', 'align'],
    h3: ['class', 'style', 'id', 'align'],
    h4: ['class', 'style', 'id', 'align'],
    h5: ['class', 'style', 'id', 'align'],
    h6: ['class', 'style', 'id', 'align'],
    a: ['href', 'class', 'style', 'target', 'rel'],
    code: ['class'],
    pre: ['class', 'style'],
    table: ['class', 'style', 'width', 'border'],
    td: ['class', 'style', 'colspan', 'rowspan'],
    th: ['class', 'style', 'colspan', 'rowspan'],
  },
  allowedStyles: {
    '*': {
      color: [/.*/],
      'background-color': [/.*/],
      'text-align': [/.*/],
      'font-size': [/.*/],
      'font-weight': [/.*/],
      'font-family': [/.*/],
      'line-height': [/.*/],
      width: [/.*/],
      height: [/.*/],
      margin: [/.*/],
      padding: [/.*/],
      border: [/.*/],
    },
  },
  allowedSchemes: ['http', 'https', 'data'],
  allowedSchemesByTag: {
    img: ['http', 'https', 'data'],
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Normalize a Strapi media field.
 * Strapi v5 commonly returns media as an array, but the frontend expects
 * a single object (or null). This helper guarantees a consistent shape.
 */
const normalizeMedia = (raw) => {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw[0];
  }
  if (raw && !Array.isArray(raw)) {
    return raw;
  }
  return null;
};

/**
 * Make a single media URL absolute.
 */
const absolutizeUrl = (url) => {
  if (!url) return url;
  return url.startsWith('/') ? `${MEDIA_BASE_URL}${url}` : url;
};

/**
 * Walk through a media object and absolutize every known image field.
 */
const absolutizeMedia = (media) => {
  if (!media) return media;

  // Original URL
  media.url = absolutizeUrl(media.url);

  // All format URLs (thumbnail, small, medium, large...)
  if (media.formats) {
    Object.keys(media.formats).forEach((key) => {
      if (media.formats[key]?.url) {
        media.formats[key].url = absolutizeUrl(media.formats[key].url);
      }
    });
  }
  return media;
};

/**
 * Enrich a raw Strapi post object:
 *  1. Normalize coverImage (array → single object).
 *  2. Replace relative media URLs with the public media domain.
 *  3. Sanitize the HTML content (strip XSS, allow safe tags only).
 */
const enrichPost = (rawPost) => {
  if (!rawPost) return null;

  const post = { ...rawPost };

  // 1. Normalize coverImage (Strapi v5 array → single object)
  post.coverImage = absolutizeMedia(normalizeMedia(post.coverImage));

  // 2. In‑content images and sanitization
  if (typeof post.content === 'string') {
    const withAbsoluteImages = post.content.replace(
      /(<img[^>]+src=["'])(\/[^"']+)(["'][^>]*>)/gi,
      (match, p1, p2, p3) => `${p1}${MEDIA_BASE_URL}${p2}${p3}`
    );
    post.content = sanitizeHtml(withAbsoluteImages, SANITIZE_OPTIONS);
  }

  return post;
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Return all blog posts, enriched and cached.
 */
export async function fetchBlogPosts() {
  const cacheKey = 'blog:all-posts:enriched';
  const cached = await redisClient.get(cacheKey);

  if (cached) {
    logger.info('[BLOG_SERVICE] Cache HIT for all posts.');
    return JSON.parse(cached);
  }

  const query = qs.stringify(
    {
      populate: ['coverImage', 'author'],
      sort: ['publishedDate:desc'],
    },
    { encodeValuesOnly: true }
  );

  let rawPosts;
  try {
    const { data } = await strapiClient.get(`/api/posts?${query}`);
    rawPosts = data?.data ?? [];
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) {
      logger.warn(
        `Strapi content type "post" not created yet (HTTP ${error.response?.status} on /api/posts). Returning empty post list.`
      );
      rawPosts = [];
    } else {
      throw error;
    }
  }

  const enrichedPosts = rawPosts.map(enrichPost).filter(Boolean);

  // Cache for 1 hour
  await redisClient.setEx(cacheKey, 3600, JSON.stringify(enrichedPosts));
  return enrichedPosts;
}

/**
 * Return a single post by slug, enriched and cached.
 */
export async function fetchPostBySlug(slug) {
  const cacheKey = `blog:post:${slug}:enriched`;
  const cached = await redisClient.get(cacheKey);

  if (cached) {
    logger.info(`[BLOG_SERVICE] Cache HIT for slug: ${slug}`);
    return JSON.parse(cached);
  }

  const query = qs.stringify(
    {
      filters: { slug: { $eq: slug } },
      populate: ['coverImage', 'author'],
    },
    { encodeValuesOnly: true }
  );

  let rawPost;
  try {
    const { data } = await strapiClient.get(`/api/posts?${query}`);
    rawPost = data?.data?.[0];
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) {
      logger.warn(
        `Strapi content type "post" not created yet (HTTP ${error.response?.status} on /api/posts). Post "${slug}" treated as not found.`
      );
      return null;
    }
    throw error;
  }

  if (!rawPost) {
    logger.warn(`[BLOG_SERVICE] Post with slug "${slug}" not found.`);
    return null;
  }

  const enriched = enrichPost(rawPost);

  // Cache for 1 hour
  await redisClient.setEx(cacheKey, 3600, JSON.stringify(enriched));
  return enriched;
}

/**
 * Fetches a draft blog post by slug directly from Strapi, bypassing cache.
 * Used exclusively for Strapi preview rendering.
 */
export async function fetchDraftPostBySlug(slug) {
  const query = qs.stringify(
    {
      filters: { slug: { $eq: slug } },
      populate: ['coverImage', 'author'],
      status: 'draft',
    },
    { encodeValuesOnly: true }
  );

  let rawPost;
  try {
    const { data } = await strapiClient.get(`/api/posts?${query}`);
    rawPost = data?.data?.[0];
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) {
      logger.warn(
        `Strapi content type "post" not created yet (HTTP ${error.response?.status} on /api/posts). Draft post "${slug}" treated as not found.`
      );
      return null;
    }
    throw error;
  }

  if (!rawPost) return null;

  return enrichPost(rawPost);
}